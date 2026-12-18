import * as tiktokLiveConnector from 'tiktok-live-connector';
import type { TikTokLiveConnection as TikTokLiveConnectionInstance } from 'tiktok-live-connector';
import {
  getConfiguredTtluSignApiUrl,
  normalizeTikTokUsername,
  parseTikTokUsernames,
} from './config.ts';

const tlc = tiktokLiveConnector as unknown as Record<string, any>;
const TikTokLiveConnectionCtor = (tlc.TikTokLiveConnection ??
  tlc.WebcastPushConnection) as typeof import('tiktok-live-connector').TikTokLiveConnection;
const ControlEvent = (tlc.ControlEvent ?? {
  WEBSOCKET_CONNECTED: 'websocketConnected',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ERROR: 'error',
  DECODED_DATA: 'decodedData',
  RAW_DATA: 'rawData',
}) as typeof import('tiktok-live-connector').ControlEvent;
const WebcastEvent = (tlc.WebcastEvent ?? {
  STREAM_END: 'streamEnd',
  MEMBER: 'member',
  SOCIAL: 'social',
  GIFT: 'gift',
  BARRAGE: 'barrage',
  CHAT: 'chat',
  ROOM_USER: 'roomUser',
  SUPER_FAN: 'superFan',
  SUPER_FAN_JOIN: 'superFanJoin',
}) as typeof import('tiktok-live-connector').WebcastEvent;
const SignConfig = tlc.SignConfig as Record<string, any> | undefined;
const createEulerClientFn =
  typeof tlc.createEulerClient === 'function' ? (tlc.createEulerClient as () => any) : null;
const UserOfflineErrorCtor =
  typeof tlc.UserOfflineError === 'function' ? tlc.UserOfflineError : null;
const SignatureRateLimitErrorCtor =
  typeof tlc.SignatureRateLimitError === 'function' ? tlc.SignatureRateLimitError : null;

let cachedTtluEulerSignature = '';
let cachedTtluEulerClient: any = undefined;

/**
 * Builds an isolated EulerStream client for TTLU using createEulerClient() so
 * tiktok-live-connector v2.5+ properly sends the API key without mutating the main site's SignConfig.
 */
function getIsolatedTtluEulerClient(apiKey: string, basePath: string): any {
  if (!createEulerClientFn || !SignConfig) {
    return undefined;
  }

  const signature = `${apiKey}|${basePath}`;
  if (cachedTtluEulerClient && cachedTtluEulerSignature === signature) {
    return cachedTtluEulerClient;
  }

  const prevApiKey = SignConfig.apiKey;
  const prevBasePath = SignConfig.basePath;
  const prevBaseOptions = SignConfig.baseOptions;
  const prevCached = SignConfig.cachedInstance;
  try {
    const baseHeaders: Record<string, string> = {
      ...((prevBaseOptions?.headers as Record<string, string> | undefined) ?? {}),
    };
    delete baseHeaders['X-Api-Key'];
    delete baseHeaders['x-api-key'];

    SignConfig.apiKey = apiKey || undefined;
    SignConfig.basePath = basePath;
    SignConfig.baseOptions = {
      ...prevBaseOptions,
      headers: baseHeaders,
    };
    SignConfig.cachedInstance = undefined;
    cachedTtluEulerClient = createEulerClientFn();
    cachedTtluEulerSignature = signature;
    return cachedTtluEulerClient;
  } finally {
    SignConfig.apiKey = prevApiKey;
    SignConfig.basePath = prevBasePath;
    SignConfig.baseOptions = prevBaseOptions;
    SignConfig.cachedInstance = prevCached;
  }
}

function extractReadableError(err: any): string {
  if (!err) return 'Unknown connection error';
  if (typeof err === 'string') return err.split('\n')[0].trim().slice(0, 220);
  const candidate =
    err?.exception?.message ||
    err?.info ||
    err?.message ||
    (typeof err?.toString === 'function' && err.toString() !== '[object Object]'
      ? err.toString()
      : '');
  return String(candidate || 'Unknown connection error')
    .split('\n')[0]
    .trim()
    .slice(0, 220);
}

export type TikTokMonitorState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'waiting_live'
  | 'error';

export interface TikTokLiveSessionInfo {
  streamer: string;
  roomId: string | null;
  streamTitle: string;
  streamerNickname: string;
  avatarUrl: string;
  coverUrl: string;
  viewerCount: number | null;
  detectedAt: string;
}

function firstHttpUrlFromList(list: unknown): string {
  if (!Array.isArray(list)) return '';
  for (const item of list) {
    if (typeof item === 'string' && /^https?:\/\//i.test(item.trim())) {
      return item.trim();
    }
  }
  return '';
}

function extractLiveSessionInfo(username: string, state: any): TikTokLiveSessionInfo {
  const roomInfo = state?.roomInfo || state?.room_info || {};
  const owner = roomInfo?.owner || {};
  const rawRoomId = state?.roomId || roomInfo?.id_str || roomInfo?.id || null;
  const roomId = rawRoomId ? String(rawRoomId) : null;
  const streamTitle = String(roomInfo?.title || '').trim();
  const streamerNickname =
    String(owner?.nickname || owner?.display_id || username || '').trim() || username;

  const avatarUrl =
    firstHttpUrlFromList(owner?.avatar_thumb?.url_list) ||
    firstHttpUrlFromList(owner?.avatar_medium?.url_list) ||
    firstHttpUrlFromList(owner?.avatar_large?.url_list) ||
    (typeof owner?.avatarThumb === 'string' ? owner.avatarThumb : '') ||
    '';

  const coverUrl =
    firstHttpUrlFromList(roomInfo?.cover?.url_list) ||
    firstHttpUrlFromList(roomInfo?.stream_url?.live_core_sdk_data?.pull_data?.cover?.url_list) ||
    '';

  const rawViewers = Number(roomInfo?.user_count ?? state?.viewerCount);
  const viewerCount = Number.isFinite(rawViewers) && rawViewers >= 0 ? rawViewers : null;

  return {
    streamer: username,
    roomId,
    streamTitle,
    streamerNickname,
    avatarUrl,
    coverUrl,
    viewerCount,
    detectedAt: new Date().toISOString(),
  };
}

export interface TikTokStreamStatus {
  running: boolean;
  state: TikTokMonitorState;
  username: string | null;
  roomId: string | null;
  streamTitle: string | null;
  lastLiveAt: string | null;
  lastError: string | null;
}

export class TikTokService {
  connection: TikTokLiveConnectionInstance | null = null;
  username: string | null = null;
  running = false;
  state: TikTokMonitorState = 'disconnected';
  roomId: string | null = null;
  streamTitle: string | null = null;
  lastLiveAt: string | null = null;
  lastError: string | null = null;
  reconnectIntervalMs = 15000;
  signApiKey = '';
  reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private notifiedConnection: unknown = null;
  onEvent: (eventType: string, payload: Record<string, any>, streamer: string) => void;
  onLiveConnected: (info: TikTokLiveSessionInfo) => void;
  onStatusChange: (status: TikTokStreamStatus) => void;
  onLog: (level: string, message: string, meta?: unknown) => void;

  constructor({
    onEvent,
    onLiveConnected,
    onStatusChange,
    onLog,
  }: {
    onEvent?: (eventType: string, payload: Record<string, any>, streamer: string) => void;
    onLiveConnected?: (info: TikTokLiveSessionInfo) => void;
    onStatusChange?: (status: TikTokStreamStatus) => void;
    onLog?: (level: string, message: string, meta?: unknown) => void;
  } = {}) {
    this.onEvent = onEvent || (() => {});
    this.onLiveConnected = onLiveConnected || (() => {});
    this.onStatusChange = onStatusChange || (() => {});
    this.onLog = onLog || (() => {});
  }

  setState(nextState: TikTokMonitorState, detail: string | null = null) {
    this.state = nextState;
    if (nextState === 'error') {
      this.lastError = detail ?? this.lastError;
    } else {
      this.lastError = null;
    }
    this.onStatusChange(this.getStatus());
  }

  async start(
    username: string,
    {
      reconnectIntervalMs = 15000,
      signApiKey = '',
    }: { reconnectIntervalMs?: number; signApiKey?: string } = {}
  ) {
    const cleanUsername = normalizeTikTokUsername(username);
    if (!cleanUsername) {
      throw new Error('A TikTok username is required to monitor a live stream.');
    }
    await this.stop();
    this.username = cleanUsername;
    this.reconnectIntervalMs = Math.max(3000, Number(reconnectIntervalMs) || 15000);
    this.signApiKey = signApiKey || '';
    this.running = true;
    this.lastError = null;
    await this.connectOnce();
  }

  async connectOnce() {
    if (!this.running || !this.username) return;
    this.clearReconnectTimer();
    this.setState('connecting');

    const signBasePath = getConfiguredTtluSignApiUrl();
    const eulerApiInstance = getIsolatedTtluEulerClient(this.signApiKey, signBasePath);

    const options: Record<string, any> = {
      processInitialData: true,
      enableExtendedGiftInfo: false,
      fetchRoomInfoOnConnect: true,
    };

    if (eulerApiInstance) {
      options.eulerApiInstance = eulerApiInstance;
    } else if (this.signApiKey) {
      options.signApiKey = this.signApiKey;
      if (SignConfig) {
        SignConfig.apiKey = this.signApiKey;
        SignConfig.basePath = signBasePath;
      }
    }

    if (process.env.TIKTOK_SESSION_ID && process.env.TIKTOK_TT_TARGET_IDC) {
      options.session = {
        cookie: {
          sessionId: String(process.env.TIKTOK_SESSION_ID).trim(),
          ttTargetIdc: String(process.env.TIKTOK_TT_TARGET_IDC).trim(),
        },
      };
    }

    const activeUsername = this.username;
    const conn = new TikTokLiveConnectionCtor(activeUsername, options);
    this.connection = conn;

    conn.on(ControlEvent.WEBSOCKET_CONNECTED, () => {
      this.onLog('info', `TikTok WebSocket established for @${activeUsername}`);
    });

    const handleLiveState = (state: any) => {
      if (!this.running || this.connection !== conn) return;
      const info = extractLiveSessionInfo(activeUsername, state);
      this.roomId = info.roomId || this.roomId;
      if (info.streamTitle) {
        this.streamTitle = info.streamTitle;
      }
      this.lastLiveAt = info.detectedAt;
      this.lastError = null;
      this.setState('connected');
      if (this.notifiedConnection !== conn) {
        this.notifiedConnection = conn;
        this.onLiveConnected(info);
      }
    };

    conn.on(ControlEvent.CONNECTED, (state: any) => {
      handleLiveState(state);
      this.onLog(
        'success',
        `Connected to @${activeUsername}'s TikTok Live stream${this.roomId ? ` (Room ${this.roomId})` : ''}`
      );
    });

    conn.on(ControlEvent.DISCONNECTED, (info: any) => {
      if (!this.running || this.connection !== conn) return;
      this.roomId = null;
      this.streamTitle = null;
      this.setState('waiting_live');
      this.onLog(
        'warn',
        `@${activeUsername} disconnected (${info?.reason || info?.code || 'connection closed'}). Retrying in ${Math.round(this.reconnectIntervalMs / 1000)}s...`
      );
      this.scheduleReconnect();
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      if (!this.running || this.connection !== conn) return;
      this.roomId = null;
      this.streamTitle = null;
      this.setState('waiting_live');
      this.onLog(
        'warn',
        `@${activeUsername}'s live stream ended. Watching for next broadcast every ${Math.round(this.reconnectIntervalMs / 1000)}s...`
      );
      this.scheduleReconnect();
    });

    conn.on(ControlEvent.ERROR, (err: any) => {
      const msg = extractReadableError(err);
      this.onLog('error', `@${activeUsername} connection error: ${msg}`);
    });

    conn.on(WebcastEvent.MEMBER, (data: any) => this.onEvent('member', data, activeUsername));
    conn.on(WebcastEvent.SOCIAL, (data: any) => this.onEvent('social', data, activeUsername));
    conn.on(WebcastEvent.GIFT, (data: any) => this.onEvent('gift', data, activeUsername));
    conn.on(WebcastEvent.BARRAGE, (data: any) => this.onEvent('barrage', data, activeUsername));
    conn.on(WebcastEvent.CHAT, (data: any) => this.onEvent('chat', data, activeUsername));
    conn.on(WebcastEvent.ROOM_USER, (data: any) => this.onEvent('roomUser', data, activeUsername));
    conn.on(WebcastEvent.SUPER_FAN, (data: any) => this.onEvent('superFan', data, activeUsername));
    conn.on(WebcastEvent.SUPER_FAN_JOIN, (data: any) =>
      this.onEvent('superFanJoin', data, activeUsername)
    );

    conn.on(ControlEvent.DECODED_DATA, (schemaType: string, decodedPayload: any) => {
      if (
        schemaType === 'WebcastMemberMessage' ||
        schemaType === 'WebcastSocialMessage' ||
        schemaType === 'WebcastBarrageMessage' ||
        schemaType === 'WebcastRoomMessage'
      ) {
        this.onEvent(`decoded:${schemaType}`, decodedPayload, activeUsername);
      }
    });

    conn.on(ControlEvent.RAW_DATA, (messageTypeName: string, binary: any) => {
      if (/Member|Social|Barrage|Fan|Team/i.test(String(messageTypeName))) {
        this.onEvent(
          'rawData',
          {
            displayType: String(messageTypeName),
            byteLength: binary?.byteLength || 0,
          },
          activeUsername
        );
      }
    });

    try {
      const state: any = await conn.connect();
      if (!this.running || this.connection !== conn) return;
      handleLiveState(state);
    } catch (err: any) {
      if (!this.running || this.connection !== conn) return;
      const rawMessage = extractReadableError(err);
      const lower = rawMessage.toLowerCase();

      const isOffline =
        (UserOfflineErrorCtor && err instanceof UserOfflineErrorCtor) ||
        lower.includes("isn't online") ||
        lower.includes('is not online') ||
        lower.includes('user offline') ||
        lower.includes('offline') ||
        lower.includes('not live') ||
        lower.includes('live has ended') ||
        lower.includes('not currently live') ||
        lower.includes('failed to retrieve room_id') ||
        lower.includes('room id');

      if (isOffline) {
        const retryMs = Math.max(this.reconnectIntervalMs, 20_000);
        this.setState('waiting_live');
        this.onLog(
          'info',
          `@${activeUsername} is currently offline on TikTok. Checking again in ${Math.round(retryMs / 1000)}s...`
        );
        this.scheduleReconnect(retryMs);
        return;
      }

      const isRateLimited =
        (SignatureRateLimitErrorCtor && err instanceof SignatureRateLimitErrorCtor) ||
        lower.includes('rate limit') ||
        lower.includes('rate_limit') ||
        lower.includes('too many connections') ||
        lower.includes('status 429') ||
        /\b429\b/.test(lower);

      if (isRateLimited) {
        const resetSec = Number(err?.retryAfter);
        const retryMs =
          Number.isFinite(resetSec) && resetSec > 0
            ? Math.min(15 * 60_000, Math.max(60_000, resetSec * 1000))
            : this.signApiKey
              ? 120_000
              : 300_000;
        const friendly = this.signApiKey
          ? `EulerStream rate limit reached — retrying automatically in ${Math.round(retryMs / 1000)}s.`
          : `EulerStream free quota rate limit reached — add SIGN_API_KEY or TTLU_SIGN_API_KEY on the server.`;
        this.setState('error', friendly);
        this.onLog('error', `Failed to connect to @${activeUsername}: ${friendly}`);
        this.scheduleReconnect(retryMs);
        return;
      }

      const isSignError =
        lower.includes('sign') ||
        lower.includes('euler') ||
        lower.includes('permission') ||
        lower.includes('401') ||
        lower.includes('402') ||
        lower.includes('403');

      if (isSignError) {
        const retryMs = Math.max(this.reconnectIntervalMs, 60_000);
        const friendly = this.signApiKey
          ? `TikTok sign server rejected the request (${rawMessage}). Verify SIGN_API_KEY / TTLU_SIGN_API_KEY.`
          : `TikTok sign server blocked this server IP (${rawMessage}). Add SIGN_API_KEY or TTLU_SIGN_API_KEY on the server.`;
        this.setState('error', friendly);
        this.onLog('error', `Failed to connect to @${activeUsername}: ${friendly}`);
        this.scheduleReconnect(retryMs);
        return;
      }

      this.setState('error', rawMessage);
      this.onLog('error', `Failed to connect to @${activeUsername}: ${rawMessage}`);
      this.scheduleReconnect();
    }
  }

  scheduleReconnect(delayMs?: number) {
    if (!this.running) return;
    this.clearReconnectTimer();
    const waitMs = Math.max(3000, delayMs ?? this.reconnectIntervalMs);
    this.reconnectTimer = setTimeout(() => {
      if (this.running) {
        void this.connectOnce();
      }
    }, waitMs);
  }

  clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  async stop() {
    this.running = false;
    this.clearReconnectTimer();
    if (this.connection) {
      const prev = this.connection;
      this.connection = null;
      try {
        await prev.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.roomId = null;
    this.streamTitle = null;
    this.notifiedConnection = null;
    this.setState('disconnected');
  }

  getStatus(): TikTokStreamStatus {
    return {
      running: this.running,
      state: this.state,
      username: this.username,
      roomId: this.roomId,
      streamTitle: this.streamTitle,
      lastLiveAt: this.lastLiveAt,
      lastError: this.lastError,
    };
  }
}

export class TikTokPoolService {
  monitors: Map<string, TikTokService> = new Map();
  running = false;
  onEvent: (eventType: string, payload: Record<string, any>, streamer: string) => void;
  onLiveConnected: (info: TikTokLiveSessionInfo) => void;
  onStatusChange: (status: ReturnType<TikTokPoolService['getStatus']>) => void;
  onLog: (level: string, message: string, meta?: unknown) => void;

  constructor({
    onEvent,
    onLiveConnected,
    onStatusChange,
    onLog,
  }: {
    onEvent?: (eventType: string, payload: Record<string, any>, streamer: string) => void;
    onLiveConnected?: (info: TikTokLiveSessionInfo) => void;
    onStatusChange?: (status: ReturnType<TikTokPoolService['getStatus']>) => void;
    onLog?: (level: string, message: string, meta?: unknown) => void;
  } = {}) {
    this.onEvent = onEvent || (() => {});
    this.onLiveConnected = onLiveConnected || (() => {});
    this.onStatusChange = onStatusChange || (() => {});
    this.onLog = onLog || (() => {});
  }

  async startAll(
    usernamesInput: string | string[],
    {
      reconnectIntervalMs = 15000,
      signApiKey = '',
    }: { reconnectIntervalMs?: number; signApiKey?: string } = {}
  ) {
    const usernames = parseTikTokUsernames(usernamesInput);
    if (usernames.length === 0) {
      throw new Error('At least one TikTok username is required to start monitoring.');
    }

    await this.stopAll();
    this.running = true;

    await Promise.all(
      usernames.map(async (handle, idx) => {
        if (idx > 0) {
          await new Promise((r) => setTimeout(r, idx * 350));
        }
        if (!this.running) return;
        const service = new TikTokService({
          onEvent: (eventType, payload, streamer) => this.onEvent(eventType, payload, streamer),
          onLiveConnected: (info) => this.onLiveConnected(info),
          onStatusChange: () => this.onStatusChange(this.getStatus()),
          onLog: (level, message, meta) => this.onLog(level, message, meta),
        });
        this.monitors.set(handle.toLowerCase(), service);
        await service.start(handle, { reconnectIntervalMs, signApiKey });
      })
    );

    this.onStatusChange(this.getStatus());
  }

  async stopAll() {
    this.running = false;
    const stops = Array.from(this.monitors.values()).map((svc) => svc.stop());
    await Promise.allSettled(stops);
    this.monitors.clear();
    this.onStatusChange(this.getStatus());
  }

  getStatus() {
    const streams = Array.from(this.monitors.values()).map((svc) => svc.getStatus());
    const connectedCount = streams.filter((s) => s.state === 'connected').length;
    const waitingCount = streams.filter((s) => s.state === 'waiting_live').length;
    const connectingCount = streams.filter((s) => s.state === 'connecting').length;

    let state: TikTokMonitorState = 'disconnected';
    if (this.running) {
      if (connectedCount > 0) state = 'connected';
      else if (connectingCount > 0) state = 'connecting';
      else if (waitingCount > 0) state = 'waiting_live';
      else if (streams.some((s) => s.state === 'error')) state = 'error';
    }

    return {
      running: this.running,
      state,
      username: streams[0]?.username || null,
      usernames: streams.map((s) => s.username).filter(Boolean) as string[],
      connectedCount,
      totalCount: streams.length,
      roomId: streams[0]?.roomId || null,
      lastError: streams.find((s) => s.lastError)?.lastError || null,
      streams,
    };
  }
}
