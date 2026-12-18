import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';
import {
  buildTtluDiscordInviteUrl,
  getAllMonitoredUsernames,
  getAllTargetChannelIds,
  getEffectiveLiveAlertUsernames,
  loadConfigFromEnv,
  loadPersistedPublicPatch,
  mergeConfigPatch,
  normalizeTikTokUsername,
  refreshRuntimeSecretsFromEnv,
  resolveChannelIdForStreamer,
  resolveLiveChannelIdForStreamer,
  resolveTtluDiscordClientId,
  sanitizePublicConfig,
  savePersistedPublicConfig,
  validateRuntimeConfig,
  type TtluRuntimeConfig,
} from './config.ts';
import { TeamLevelUpDetector, type DetectedLevelUpEvent } from './detector.ts';
import { DiscordService } from './discordService.ts';
import { TikTokPoolService, type TikTokLiveSessionInfo } from './tiktokService.ts';
import {
  buildDiscordMessagePayload,
  buildLiveAlertMessagePayload,
  type LiveAlertEventData,
} from './templateEngine.ts';
import {
  loadTtluAnnouncedRoomsFromMysql,
  loadTtluConfigFromMysql,
  saveTtluAnnouncedRoomsToMysql,
  saveTtluConfigToMysql,
  type AnnouncedLiveRoomRecord,
} from './storage.ts';

const MAX_LOG_ENTRIES = 120;
const ANNOUNCED_ROOMS_FILE = path.resolve(process.cwd(), '.relay_data', 'ttlu_live_rooms.json');

function loadLocalAnnouncedRooms(): Record<string, AnnouncedLiveRoomRecord> {
  try {
    if (!fs.existsSync(ANNOUNCED_ROOMS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(ANNOUNCED_ROOMS_FILE, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: Record<string, AnnouncedLiveRoomRecord> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const announcedAt = Number(rec.announcedAt) || 0;
      if (k && announcedAt > 0) {
        cleaned[k.toLowerCase()] = {
          roomId: typeof rec.roomId === 'string' ? rec.roomId.slice(0, 64) : '',
          announcedAt,
          streamTitle:
            typeof rec.streamTitle === 'string' ? rec.streamTitle.slice(0, 200) : undefined,
        };
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function saveLocalAnnouncedRooms(rooms: Record<string, AnnouncedLiveRoomRecord>): void {
  try {
    const dir = path.dirname(ANNOUNCED_ROOMS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(ANNOUNCED_ROOMS_FILE, JSON.stringify(rooms, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

export interface TtluLogEntry {
  id: string;
  timestamp: string;
  level: string;
  source: string;
  message: string;
  meta: unknown;
}

export interface LastAlertRecord {
  event: DetectedLevelUpEvent;
  payload: ReturnType<typeof buildDiscordMessagePayload>;
  targetChannelId: string;
  dispatchedToDiscord: boolean;
  simulated: boolean;
  channelName?: string | null;
  messageId?: string;
}

export interface LastLiveAlertRecord {
  event: LiveAlertEventData;
  payload: ReturnType<typeof buildLiveAlertMessagePayload>;
  targetChannelId: string;
  dispatchedToDiscord: boolean;
  simulated: boolean;
  channelName?: string | null;
  messageId?: string;
}

export interface AutoRestartStatus {
  enabled: boolean;
  state: 'idle' | 'scheduled' | 'restarted' | 'skipped' | 'failed';
  lastAttemptAt: string | null;
  message: string | null;
}

export function createMockLevelUpEvent(
  config: TtluRuntimeConfig,
  overrides: Partial<DetectedLevelUpEvent> = {}
): DetectedLevelUpEvent {
  const level = Math.max(1, Number(overrides.level) || 5);
  const oldLevel =
    overrides.oldLevel !== undefined ? Number(overrides.oldLevel) : Math.max(0, level - 1);
  const defaultStreamer =
    (Array.isArray(config.tiktokUsernames) && config.tiktokUsernames[0]) ||
    config.tiktokUsername ||
    'creator_live';

  const username = overrides.username || 'fancyfrog99';
  const nickname = overrides.nickname !== undefined ? overrides.nickname : 'Fancy Frog';
  const accentHex = (config.embedColor || '#FE2C55').replace(/^#/, '') || 'FE2C55';
  const defaultMockAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    nickname || username
  )}&background=${encodeURIComponent(accentHex)}&color=ffffff&size=256&bold=true&format=png`;

  return {
    userId: overrides.userId || '9001884210',
    username,
    nickname,
    avatarUrl: overrides.avatarUrl || defaultMockAvatar,
    level,
    oldLevel,
    streamer: overrides.streamer || defaultStreamer,
    sourceEvent: overrides.sourceEvent || 'test-alert',
    sourceLayer: overrides.sourceLayer || 'CLI / Studio Test Mode',
    displayType: overrides.displayType || 'pm_mt_guidance_viewer_level_up',
    detectedAt: new Date().toISOString(),
  };
}

export function createMockLiveAlertEvent(
  config: TtluRuntimeConfig,
  overrides: Partial<LiveAlertEventData> = {}
): LiveAlertEventData {
  const liveTargets = getEffectiveLiveAlertUsernames(config);
  const defaultStreamer =
    liveTargets[0] ||
    (Array.isArray(config.tiktokUsernames) && config.tiktokUsernames[0]) ||
    config.tiktokUsername ||
    'creator_live';
  const streamer = normalizeTikTokUsername(overrides.streamer || defaultStreamer) || 'creator_live';
  const savedNick = String(config.liveCreatorNicknames?.[streamer.toLowerCase()] || '').trim();
  const streamerNickname =
    (overrides.streamerNickname !== undefined ? overrides.streamerNickname : '').trim() ||
    savedNick ||
    streamer;

  return {
    streamer,
    streamerNickname,
    streamTitle:
      (overrides.streamTitle !== undefined ? overrides.streamTitle : '').trim() ||
      'Chill stream & team hangout! Come say hi ✨',
    avatarUrl: overrides.avatarUrl || '',
    coverUrl: overrides.coverUrl || '',
    roomId: overrides.roomId || `test-${Date.now()}`,
    viewerCount:
      typeof overrides.viewerCount === 'number' && Number.isFinite(overrides.viewerCount)
        ? Math.max(0, Math.floor(overrides.viewerCount))
        : 128,
    detectedAt: new Date().toISOString(),
  };
}

export class BotController extends EventEmitter {
  config: TtluRuntimeConfig;
  logToConsole: boolean;
  logs: TtluLogEntry[] = [];
  alertsSent = 0;
  liveAlertsSent = 0;
  lastAlert: LastAlertRecord | null = null;
  lastLiveAlert: LastLiveAlertRecord | null = null;
  announcedLiveRooms: Record<string, AnnouncedLiveRoomRecord> = loadLocalAnnouncedRooms();
  detector: TeamLevelUpDetector;
  discord: DiscordService;
  tiktok: TikTokPoolService;
  private dbHydrated = false;
  private dbHydratePromise: Promise<void> | null = null;
  private hasManualSave = false;
  private autoRestartBootstrapped = false;
  storageMode: 'mysql' | 'file-fallback' = 'file-fallback';
  lastSavedAt: number | null = null;
  autoRestartStatus: AutoRestartStatus = {
    enabled: true,
    state: 'idle',
    lastAttemptAt: null,
    message: null,
  };

  constructor(
    initialConfig: TtluRuntimeConfig = loadConfigFromEnv(),
    { logToConsole = true } = {}
  ) {
    super();
    this.config = initialConfig;
    this.logToConsole = logToConsole;
    this.autoRestartStatus.enabled = Boolean(initialConfig.autoRestartMonitoring);

    this.detector = new TeamLevelUpDetector({
      dedupTtlSeconds: this.config.dedupTtlSeconds,
      minNotifyLevel: this.config.minNotifyLevel,
      streamer: this.config.tiktokUsername,
      debugEvents: this.config.debugEvents,
    });

    this.discord = new DiscordService({
      onLog: (level, message, meta) => this.recordLog(level, 'discord', message, meta),
    });

    this.tiktok = new TikTokPoolService({
      onEvent: (eventType, payload, streamer) => {
        void this.handleIncomingTikTokEvent(eventType, payload, { streamer });
      },
      onLiveConnected: (info) => {
        void this.handleStreamerWentLive(info);
      },
      onStatusChange: () => this.emit('state'),
      onLog: (level, message, meta) => this.recordLog(level, 'tiktok', message, meta),
    });
  }

  recordLog(level: string, source: string, message: string, meta: unknown = null): TtluLogEntry {
    const entry: TtluLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
      meta,
    };
    this.logs.unshift(entry);
    if (this.logs.length > MAX_LOG_ENTRIES) {
      this.logs.length = MAX_LOG_ENTRIES;
    }

    if (this.logToConsole) {
      const ts = entry.timestamp.slice(11, 19);
      const tag = `[TTLU ${ts}] [${source.toUpperCase()}]`;
      if (level === 'error') {
        console.error(`${tag} ${message}`);
      } else if (level === 'warn') {
        console.warn(`${tag} ${message}`);
      } else {
        console.log(`${tag} ${message}`);
      }
    }

    this.emit('log', entry);
    return entry;
  }

  async ensureLoadedFromDatabase(): Promise<void> {
    if (this.dbHydrated) return;
    if (this.dbHydratePromise) return this.dbHydratePromise;

    this.dbHydratePromise = (async () => {
      const loaded = await loadTtluConfigFromMysql();
      if (loaded.source !== 'mysql') {
        return;
      }

      this.storageMode = 'mysql';

      if (loaded.patch && !this.hasManualSave) {
        this.config = refreshRuntimeSecretsFromEnv(mergeConfigPatch(this.config, loaded.patch));
        this.autoRestartStatus.enabled = Boolean(this.config.autoRestartMonitoring);
        this.detector.updateOptions({
          dedupTtlSeconds: this.config.dedupTtlSeconds,
          minNotifyLevel: this.config.minNotifyLevel,
          streamer: this.config.tiktokUsername,
          debugEvents: this.config.debugEvents,
        });
        this.lastSavedAt = loaded.updatedAt;
        savePersistedPublicConfig(this.config);
        this.recordLog('info', 'system', 'Loaded saved TTLU settings from Hostinger MySQL.');
        this.emit('state');
      } else if (!loaded.patch && !this.hasManualSave) {
        // First time using Hostinger MySQL: migrate any existing local config or configured env settings
        const hadLocalFile = Boolean(loadPersistedPublicPatch());
        if (
          hadLocalFile ||
          this.config.hasConfiguredTiktokUsername ||
          this.config.discordChannelId ||
          this.config.liveUsernames.length > 0
        ) {
          const seeded = await saveTtluConfigToMysql(this.config);
          if (seeded.saved) {
            this.lastSavedAt = seeded.updatedAt;
          }
        }
      }

      const dbRooms = await loadTtluAnnouncedRoomsFromMysql();
      if (dbRooms) {
        this.announcedLiveRooms = {
          ...this.announcedLiveRooms,
          ...dbRooms,
        };
        saveLocalAnnouncedRooms(this.announcedLiveRooms);
      }

      this.dbHydrated = true;
    })().finally(() => {
      this.dbHydratePromise = null;
    });

    return this.dbHydratePromise;
  }

  /**
   * Called once during server startup to hydrate persisted Hostinger MySQL settings
   * and automatically restart monitoring whenever TTLU was active before server reboot.
   */
  async bootstrapAutoRestart(): Promise<void> {
    if (this.autoRestartBootstrapped) return;
    this.autoRestartBootstrapped = true;

    this.autoRestartStatus = {
      enabled: Boolean(this.config.autoRestartMonitoring),
      state: 'scheduled',
      lastAttemptAt: new Date().toISOString(),
      message: 'Checking saved TTLU settings for automatic restart...',
    };

    // Wait briefly so MySQL pool initialization on server boot settles cleanly
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await this.ensureLoadedFromDatabase();
      if (this.dbHydrated) break;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    this.config = refreshRuntimeSecretsFromEnv(this.config);
    this.autoRestartStatus.enabled = Boolean(this.config.autoRestartMonitoring);

    if (!this.config.autoRestartMonitoring) {
      this.autoRestartStatus = {
        enabled: false,
        state: 'skipped',
        lastAttemptAt: new Date().toISOString(),
        message: 'Auto-restart on server reboot is turned off.',
      };
      this.emit('state');
      return;
    }

    if (this.config.monitoringStoppedByUser) {
      this.autoRestartStatus = {
        enabled: true,
        state: 'skipped',
        lastAttemptAt: new Date().toISOString(),
        message: 'Monitoring was manually stopped before server restart.',
      };
      this.recordLog(
        'info',
        'system',
        'Skipped auto-restart because monitoring was manually stopped. Click Start Monitor to resume.'
      );
      this.emit('state');
      return;
    }

    const hasRealCreators =
      this.config.hasConfiguredTiktokUsername ||
      (this.config.liveAlertsEnabled && this.config.liveUsernames.length > 0);
    if (!hasRealCreators) {
      this.autoRestartStatus = {
        enabled: true,
        state: 'skipped',
        lastAttemptAt: new Date().toISOString(),
        message: 'No TikTok creators configured yet.',
      };
      this.emit('state');
      return;
    }

    const validation = validateRuntimeConfig(this.config, {
      requireTikTok: true,
      requireDiscord: true,
    });
    if (!validation.valid) {
      this.autoRestartStatus = {
        enabled: true,
        state: 'skipped',
        lastAttemptAt: new Date().toISOString(),
        message: validation.errors[0] || 'Missing Discord token or Channel ID.',
      };
      this.recordLog(
        'warn',
        'system',
        `Auto-restart skipped on server boot: ${validation.errors.join(' ')}`
      );
      this.emit('state');
      return;
    }

    if (this.tiktok.running) {
      this.autoRestartStatus = {
        enabled: true,
        state: 'restarted',
        lastAttemptAt: new Date().toISOString(),
        message: 'Monitoring is already running.',
      };
      this.emit('state');
      return;
    }

    try {
      this.recordLog(
        'info',
        'system',
        'Server restarted — automatically resuming TTLU monitoring from saved settings...'
      );
      await this.start({ isAutoRestart: true });
      this.autoRestartStatus = {
        enabled: true,
        state: 'restarted',
        lastAttemptAt: new Date().toISOString(),
        message: `Automatically restarted monitoring at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`,
      };
      this.emit('state');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.autoRestartStatus = {
        enabled: true,
        state: 'failed',
        lastAttemptAt: new Date().toISOString(),
        message: msg,
      };
      this.recordLog('error', 'system', `Automatic restart failed: ${msg}`);
      this.emit('state');
    }
  }

  updateConfig(patch: Record<string, unknown>) {
    this.hasManualSave = true;
    this.dbHydrated = true;
    this.config = refreshRuntimeSecretsFromEnv(mergeConfigPatch(this.config, patch));
    this.autoRestartStatus.enabled = Boolean(this.config.autoRestartMonitoring);
    savePersistedPublicConfig(this.config);
    this.detector.updateOptions({
      dedupTtlSeconds: this.config.dedupTtlSeconds,
      minNotifyLevel: this.config.minNotifyLevel,
      streamer: this.config.tiktokUsername,
      debugEvents: this.config.debugEvents,
    });
    this.emit('state');
    return sanitizePublicConfig(this.config);
  }

  async updateConfigAsync(patch: Record<string, unknown>) {
    await this.ensureLoadedFromDatabase();
    const prevTargetsKey = getAllMonitoredUsernames(this.config)
      .map((u) => u.toLowerCase())
      .sort()
      .join(',');
    const prevChannelsKey = getAllTargetChannelIds(this.config).sort().join(',');

    const safe = this.updateConfig(patch);
    const persisted = await saveTtluConfigToMysql(this.config);
    if (persisted.saved) {
      this.storageMode = 'mysql';
      this.lastSavedAt = persisted.updatedAt;
      this.emit('state');
    }

    // If monitoring is currently active and monitored targets or Discord channels changed, re-sync smoothly
    if (this.tiktok.running) {
      const nextTargetsKey = getAllMonitoredUsernames(this.config)
        .map((u) => u.toLowerCase())
        .sort()
        .join(',');
      const nextChannelsKey = getAllTargetChannelIds(this.config).sort().join(',');
      if (nextTargetsKey !== prevTargetsKey || nextChannelsKey !== prevChannelsKey) {
        const validation = validateRuntimeConfig(this.config, {
          requireTikTok: true,
          requireDiscord: true,
        });
        if (validation.valid) {
          this.recordLog(
            'info',
            'system',
            'Monitored creators or Discord channels updated — refreshing active monitor...'
          );
          void this.start({ isAutoRestart: true }).catch((err) => {
            this.recordLog(
              'error',
              'system',
              `Failed to refresh active monitor after config update: ${err instanceof Error ? err.message : String(err)}`
            );
          });
        }
      }
    }

    return safe;
  }

  async start({ isAutoRestart = false }: { isAutoRestart?: boolean } = {}) {
    await this.ensureLoadedFromDatabase();
    this.config = refreshRuntimeSecretsFromEnv(this.config);
    const validation = validateRuntimeConfig(this.config, {
      requireTikTok: true,
      requireDiscord: true,
    });
    if (!validation.valid) {
      for (const err of validation.errors) {
        this.recordLog('error', 'system', err);
      }
      const error = new Error(validation.errors.join(' ')) as Error & {
        validationErrors?: string[];
      };
      error.validationErrors = validation.errors;
      throw error;
    }

    const targets = getAllMonitoredUsernames(this.config);
    const channelIds = getAllTargetChannelIds(this.config);
    const liveTargets = getEffectiveLiveAlertUsernames(this.config);
    this.recordLog(
      'info',
      'system',
      `${isAutoRestart ? '[Auto-Restart] ' : ''}Starting monitor for ${targets.length} TikTok creator${targets.length === 1 ? '' : 's'} across ${channelIds.length} Discord channel${channelIds.length === 1 ? '' : 's'} (${liveTargets.length} Go-Live enabled): ${targets.map((u) => `@${u}`).join(', ')}`
    );

    await this.discord.connect(this.config.discordBotToken, channelIds);
    await this.tiktok.startAll(targets, {
      reconnectIntervalMs: this.config.reconnectIntervalMs,
      signApiKey: this.config.tiktokSignApiKey,
    });

    if (!isAutoRestart && this.config.monitoringStoppedByUser) {
      this.config.monitoringStoppedByUser = false;
      savePersistedPublicConfig(this.config);
      const persisted = await saveTtluConfigToMysql(this.config);
      if (persisted.saved) {
        this.storageMode = 'mysql';
        this.lastSavedAt = persisted.updatedAt;
      }
    }

    this.emit('state');
    return this.getSnapshot();
  }

  async stop({ persistStopped = false }: { persistStopped?: boolean } = {}) {
    await this.tiktok.stopAll();
    await this.discord.disconnect();
    if (persistStopped) {
      this.config.monitoringStoppedByUser = true;
      savePersistedPublicConfig(this.config);
      const persisted = await saveTtluConfigToMysql(this.config);
      if (persisted.saved) {
        this.storageMode = 'mysql';
        this.lastSavedAt = persisted.updatedAt;
      }
    }
    this.recordLog(
      'info',
      'system',
      persistStopped
        ? 'All monitors stopped cleanly by user.'
        : 'All monitors stopped for server shutdown (auto-restart preserved).'
    );
    this.emit('state');
    return this.getSnapshot();
  }

  async handleStreamerWentLive(info: TikTokLiveSessionInfo) {
    if (!this.config.liveAlertsEnabled) return;
    const streamerKey = normalizeTikTokUsername(info.streamer).toLowerCase();
    if (!streamerKey) return;

    const liveWatchSet = new Set(
      getEffectiveLiveAlertUsernames(this.config).map((u) => u.toLowerCase())
    );
    if (!liveWatchSet.has(streamerKey)) return;

    const now = Date.now();
    const prev = this.announcedLiveRooms[streamerKey];
    const cooldownMs = Math.max(0, Number(this.config.liveAlertCooldownMinutes) || 0) * 60_000;

    if (info.roomId && prev?.roomId && prev.roomId === info.roomId) {
      this.recordLog(
        'info',
        'tiktok',
        `Go-Live alert already sent for @${info.streamer} (Room ${info.roomId}) — skipping duplicate after reconnect/restart.`
      );
      return;
    }

    if (prev?.announcedAt && cooldownMs > 0 && now - prev.announcedAt < cooldownMs) {
      const remainingMin = Math.ceil((cooldownMs - (now - prev.announcedAt)) / 60_000);
      this.recordLog(
        'info',
        'tiktok',
        `Go-Live alert for @${info.streamer} suppressed by ${this.config.liveAlertCooldownMinutes}m cooldown (${remainingMin}m remaining).`
      );
      return;
    }

    // Record immediately before async Discord send to prevent concurrent double-posts
    this.announcedLiveRooms[streamerKey] = {
      roomId: info.roomId || `live-${now}`,
      announcedAt: now,
      streamTitle: info.streamTitle || undefined,
    };
    saveLocalAnnouncedRooms(this.announcedLiveRooms);
    void saveTtluAnnouncedRoomsToMysql(this.announcedLiveRooms);

    const renderedPayload = buildLiveAlertMessagePayload(info, this.config);
    const routedChannelId = resolveLiveChannelIdForStreamer(this.config, info.streamer);

    this.lastLiveAlert = {
      event: info,
      payload: renderedPayload,
      targetChannelId: routedChannelId,
      dispatchedToDiscord: false,
      simulated: false,
    };

    this.recordLog(
      'alert',
      'tiktok',
      `Go-Live detected for @${info.streamer}${info.streamTitle ? ` ("${info.streamTitle}")` : ''} -> channel ${routedChannelId || 'unset'}`,
      {
        event: info,
        targetChannelId: routedChannelId,
        payload: renderedPayload,
      }
    );

    if (this.discord.ready) {
      try {
        const sent = await this.discord.sendGoLiveAlert(info, this.config);
        this.liveAlertsSent += 1;
        this.lastLiveAlert.dispatchedToDiscord = true;
        this.lastLiveAlert.channelName = sent.channelName;
        this.lastLiveAlert.messageId = sent.messageId;
      } catch (err: any) {
        this.recordLog(
          'error',
          'discord',
          `Failed to send Go-Live Discord alert for @${info.streamer}: ${err?.message || err}`
        );
      }
    }

    this.emit('state');
  }

  async handleIncomingTikTokEvent(
    eventType: string,
    payload: Record<string, any>,
    { isSimulated = false, streamer = '' } = {}
  ) {
    const targetStreamer = streamer || this.config.tiktokUsername;

    // For real live events, only run Level-Up detection for creators configured in Message Studio
    if (!isSimulated && streamer) {
      const mainSet = new Set(this.config.tiktokUsernames.map((u) => u.toLowerCase()));
      if (!mainSet.has(normalizeTikTokUsername(streamer).toLowerCase())) {
        return { detected: false, deduplicated: false, eventType };
      }
    }

    if (eventType === 'rawData') {
      if (this.config.debugEvents) {
        this.recordLog(
          'debug',
          isSimulated ? 'simulator' : 'tiktok',
          `[DEBUG rawData @${targetStreamer}] type=${payload?.displayType} bytes=${payload?.byteLength || 0}`,
          payload
        );
      }
      return { detected: false, deduplicated: false, eventType };
    }

    const result = this.detector.processEvent(eventType, payload, targetStreamer);

    if (
      this.config.debugEvents &&
      (eventType === 'member' ||
        eventType === 'social' ||
        eventType === 'barrage' ||
        eventType.startsWith('decoded:'))
    ) {
      this.recordLog(
        'debug',
        isSimulated ? 'simulator' : 'detector',
        `[DEBUG ${eventType} @${targetStreamer}] displayType="${result.debugInfo?.displayType}" label="${result.debugInfo?.label}" fansClubLevel=${result.debugInfo?.fansClubLevel ?? 'none'} user=@${result.debugInfo?.username}`,
        result.debugInfo
      );
    }

    if (result.deduplicated) {
      this.recordLog('warn', isSimulated ? 'simulator' : 'detector', result.reason, {
        sourceLayer: result.sourceLayer,
        event: result.event,
      });
      this.emit('state');
      return result;
    }

    if (result.suppressedByMinLevel) {
      this.recordLog('info', isSimulated ? 'simulator' : 'detector', result.reason, {
        sourceLayer: result.sourceLayer,
        event: result.event,
      });
      this.emit('state');
      return result;
    }

    if (!result.detected || !result.event) {
      if (isSimulated) {
        this.recordLog('info', 'simulator', result.reason, result.debugInfo);
      }
      this.emit('state');
      return result;
    }

    const renderedPayload = buildDiscordMessagePayload(result.event, this.config);
    const routedChannelId = resolveChannelIdForStreamer(this.config, result.event.streamer);
    this.lastAlert = {
      event: result.event,
      payload: renderedPayload,
      targetChannelId: routedChannelId,
      dispatchedToDiscord: false,
      simulated: isSimulated,
    };

    this.recordLog(
      'alert',
      isSimulated ? 'simulator' : 'detector',
      `Team Level-Up on @${result.event.streamer} (channel ${routedChannelId || 'unset'}): @${result.event.username} reached Level ${result.event.level} (was ${result.event.oldLevel}) via ${result.sourceLayer}`,
      {
        event: result.event,
        targetChannelId: routedChannelId,
        payload: renderedPayload,
      }
    );

    if (this.discord.ready) {
      try {
        const sent = await this.discord.sendLevelUpAlert(result.event, this.config);
        this.alertsSent += 1;
        this.lastAlert.dispatchedToDiscord = true;
        this.lastAlert.channelName = sent.channelName;
        this.lastAlert.messageId = sent.messageId;
      } catch (err: any) {
        this.recordLog('error', 'discord', `Failed to send Discord alert: ${err?.message || err}`);
      }
    } else if (isSimulated) {
      this.alertsSent += 1;
    }

    this.emit('state');
    return {
      ...result,
      targetChannelId: routedChannelId,
      payload: renderedPayload,
      dispatchedToDiscord: this.lastAlert.dispatchedToDiscord,
    };
  }

  async dispatchTestAlert(
    overrides: Partial<DetectedLevelUpEvent> = {},
    { dryRun = false } = {}
  ) {
    this.config = refreshRuntimeSecretsFromEnv(this.config);
    const mockEvent = createMockLevelUpEvent(this.config, overrides);
    const renderedPayload = buildDiscordMessagePayload(mockEvent, this.config);
    const targetChannelId = resolveChannelIdForStreamer(this.config, mockEvent.streamer);
    const validation = validateRuntimeConfig(this.config, {
      requireTikTok: false,
      requireDiscord: true,
      targetStreamer: mockEvent.streamer,
      channelMode: 'levelup',
    });

    if (dryRun || !validation.valid) {
      this.lastAlert = {
        event: mockEvent,
        payload: renderedPayload,
        targetChannelId,
        dispatchedToDiscord: false,
        simulated: true,
      };
      this.recordLog(
        'alert',
        'system',
        dryRun
          ? `Dry-run test alert formatted for @${mockEvent.username} (Level ${mockEvent.level} on @${mockEvent.streamer} -> channel ${targetChannelId || 'unset'})`
          : `Offline preview test alert formatted for @${mockEvent.username} (Level ${mockEvent.level} on @${mockEvent.streamer} -> channel ${targetChannelId || 'unset'}). ${validation.errors.join(' ')}`,
        { event: mockEvent, targetChannelId, payload: renderedPayload }
      );
      this.emit('state');
      return {
        dispatchedToDiscord: false,
        targetChannelId,
        reason: dryRun ? 'Dry-run mode' : validation.errors.join(' '),
        event: mockEvent,
        payload: renderedPayload,
      };
    }

    const wasConnected = this.discord.ready;
    try {
      if (!wasConnected) {
        await this.discord.connect(this.config.discordBotToken, [targetChannelId]);
      }
      const delivery = await this.discord.sendLevelUpAlert(mockEvent, this.config);
      this.alertsSent += 1;
      this.lastAlert = {
        event: mockEvent,
        payload: delivery.payload,
        targetChannelId: delivery.channelId,
        dispatchedToDiscord: true,
        messageId: delivery.messageId,
        channelName: delivery.channelName,
        simulated: false,
      };
      this.emit('state');
      return {
        dispatchedToDiscord: true,
        targetChannelId: delivery.channelId,
        messageId: delivery.messageId,
        channelName: delivery.channelName,
        event: mockEvent,
        payload: delivery.payload,
      };
    } finally {
      if (!wasConnected && !this.tiktok.running) {
        await this.discord.disconnect();
      }
    }
  }

  async dispatchTestLiveAlert(
    overrides: Partial<LiveAlertEventData> = {},
    { dryRun = false } = {}
  ) {
    this.config = refreshRuntimeSecretsFromEnv(this.config);
    const mockEvent = createMockLiveAlertEvent(this.config, overrides);
    const renderedPayload = buildLiveAlertMessagePayload(mockEvent, this.config);
    const targetChannelId = resolveLiveChannelIdForStreamer(this.config, mockEvent.streamer);
    const validation = validateRuntimeConfig(this.config, {
      requireTikTok: false,
      requireDiscord: true,
      targetStreamer: mockEvent.streamer,
      channelMode: 'golive',
    });

    if (dryRun || !validation.valid) {
      this.lastLiveAlert = {
        event: mockEvent,
        payload: renderedPayload,
        targetChannelId,
        dispatchedToDiscord: false,
        simulated: true,
      };
      this.recordLog(
        'alert',
        'system',
        dryRun
          ? `Dry-run Go-Live test alert formatted for @${mockEvent.streamer} -> channel ${targetChannelId || 'unset'}`
          : `Offline Go-Live test preview formatted for @${mockEvent.streamer} -> channel ${targetChannelId || 'unset'}. ${validation.errors.join(' ')}`,
        { event: mockEvent, targetChannelId, payload: renderedPayload }
      );
      this.emit('state');
      return {
        dispatchedToDiscord: false,
        targetChannelId,
        reason: dryRun ? 'Dry-run mode' : validation.errors.join(' '),
        event: mockEvent,
        payload: renderedPayload,
      };
    }

    const wasConnected = this.discord.ready;
    try {
      if (!wasConnected) {
        await this.discord.connect(this.config.discordBotToken, [targetChannelId]);
      }
      const delivery = await this.discord.sendGoLiveAlert(mockEvent, this.config);
      this.liveAlertsSent += 1;
      this.lastLiveAlert = {
        event: mockEvent,
        payload: delivery.payload,
        targetChannelId: delivery.channelId,
        dispatchedToDiscord: true,
        messageId: delivery.messageId,
        channelName: delivery.channelName,
        simulated: false,
      };
      this.emit('state');
      return {
        dispatchedToDiscord: true,
        targetChannelId: delivery.channelId,
        messageId: delivery.messageId,
        channelName: delivery.channelName,
        event: mockEvent,
        payload: delivery.payload,
      };
    } finally {
      if (!wasConnected && !this.tiktok.running) {
        await this.discord.disconnect();
      }
    }
  }

  clearLogsAndCaches() {
    this.logs = [];
    this.detector.clearState();
    this.alertsSent = 0;
    this.liveAlertsSent = 0;
    this.lastAlert = null;
    this.lastLiveAlert = null;
    this.emit('state');
  }

  getSnapshot() {
    this.config = refreshRuntimeSecretsFromEnv(this.config);
    const discordStatus = this.discord.getStatus();
    const runtimeClientId =
      this.discord.client?.application?.id || this.discord.client?.user?.id || null;
    const clientId = resolveTtluDiscordClientId(this.config.discordBotToken, runtimeClientId);
    const inviteUrl = clientId ? buildTtluDiscordInviteUrl(clientId) : null;

    return {
      config: sanitizePublicConfig(this.config),
      discord: {
        ...discordStatus,
        clientId,
        inviteUrl,
      },
      tiktok: this.tiktok.getStatus(),
      stats: {
        ...this.detector.stats,
        alertsSent: this.alertsSent,
        liveAlertsSent: this.liveAlertsSent,
        trackedUsersCount: this.detector.userLevelMap.size,
        activeDedupCount: this.detector.getActiveDedupSnapshot().length,
      },
      trackedUsers: this.detector.getTrackedUsersSnapshot(),
      activeDedup: this.detector.getActiveDedupSnapshot(),
      lastAlert: this.lastAlert,
      lastLiveAlert: this.lastLiveAlert,
      announcedLiveRooms: this.announcedLiveRooms,
      autoRestart: this.autoRestartStatus,
      logs: this.logs,
      storage: {
        mode: this.storageMode,
        savedAt: this.lastSavedAt,
      },
    };
  }
}
