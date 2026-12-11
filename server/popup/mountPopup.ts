import type express from 'express';
import fs from 'fs';
import path from 'path';
import type { Namespace, Server as SocketIOServer, Socket } from 'socket.io';
import * as tiktokLiveConnector from 'tiktok-live-connector';
import type { TikTokLiveConnection as TikTokLiveConnectionInstance } from 'tiktok-live-connector';
import { resolveTikTokSignConfig } from '../tiktok-live-pool.ts';

const tlc = tiktokLiveConnector as unknown as Record<string, any>;
const TikTokLiveConnectionCtor = (tlc.TikTokLiveConnection ??
  tlc.WebcastPushConnection) as typeof import('tiktok-live-connector').TikTokLiveConnection;
const WebcastEvent = (tlc.WebcastEvent ?? {
  CHAT: 'chat',
  GIFT: 'gift',
  ROOM_USER: 'roomUser',
  STREAM_END: 'streamEnd',
}) as typeof import('tiktok-live-connector').WebcastEvent;
const ControlEvent = (tlc.ControlEvent ?? {
  DISCONNECTED: 'disconnected',
  ERROR: 'error',
}) as typeof import('tiktok-live-connector').ControlEvent;
const SignConfig = tlc.SignConfig as Record<string, any> | undefined;
const createEulerClientFn =
  typeof tlc.createEulerClient === 'function'
    ? (tlc.createEulerClient as () => any)
    : null;
const UserOfflineErrorCtor =
  typeof tlc.UserOfflineError === 'function' ? tlc.UserOfflineError : null;
const SignatureRateLimitErrorCtor =
  typeof tlc.SignatureRateLimitError === 'function' ? tlc.SignatureRateLimitError : null;
const PremiumFeatureErrorCtor =
  typeof tlc.PremiumFeatureError === 'function' ? tlc.PremiumFeatureError : null;
const SignAPIErrorCtor =
  typeof tlc.SignAPIError === 'function' ? tlc.SignAPIError : null;
import { DEFAULT_OVERLAY_SETTINGS, DEFAULT_RULES } from '../../src/popup/data/presets.ts';
import { KeywordEngine } from '../../src/popup/lib/keywordEngine.ts';
import type {
  ActivePopup,
  CanvasOrientation,
  ChatConnectionConfig,
  ChatConnectionStatus,
  ChatMessage,
  ColorThemeId,
  DesignStyleId,
  KeywordRule,
  OverlaySettings,
} from '../../src/popup/types/overlay.ts';

interface PersistedConfigFile {
  settings: OverlaySettings;
  chat: ChatConnectionConfig;
  rules: KeywordRule[];
  updatedAt?: number;
}

const CONFIG_DIR = path.resolve(process.cwd(), 'config');
const CONFIG_FILE_NAME = 'popup-keywords.json';
const CONFIG_FILE_PATH = path.join(CONFIG_DIR, CONFIG_FILE_NAME);
const CONFIG_PUBLIC_PATH = `config/${CONFIG_FILE_NAME}`;
const TIKTOK_USERNAME_REGEX = /^[a-zA-Z0-9._]{2,24}$/;

interface KeypopEulerConfig {
  apiKey?: string;
  basePath: string;
  dedicated: boolean;
  keySource: string;
}

function cleanEnvValue(raw: string | undefined): string {
  return String(raw ?? '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

const DEFAULT_EULER_BASE_PATH = 'https://tiktok.eulerstream.com';

function resolveValidSignServerUrl(raw: string | undefined): string {
  const cleaned = cleanEnvValue(raw);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.toLowerCase();
    // Guard against accidentally pasting the website/app URL into the sign server URL env var
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('missingpiecepuzzles.fun') ||
      host.endsWith('.run.app')
    ) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

function resolveKeypopEulerConfig(): KeypopEulerConfig {
  const dedicatedCandidates: Array<[string, string | undefined]> = [
    ['KEYPOP_EULERSTREAM_API_KEY', process.env.KEYPOP_EULERSTREAM_API_KEY],
    ['KEYPOP_EULER_API_KEY', process.env.KEYPOP_EULER_API_KEY],
    ['KEYPOP_SIGN_API_KEY', process.env.KEYPOP_SIGN_API_KEY],
    ['TIKTOK_SIGN_API_KEY', process.env.TIKTOK_SIGN_API_KEY],
  ];

  let dedicatedKey = '';
  let dedicatedSource = 'none';
  for (const [name, val] of dedicatedCandidates) {
    const cleaned = cleanEnvValue(val);
    if (cleaned) {
      dedicatedKey = cleaned;
      dedicatedSource = name;
      break;
    }
  }

  const dedicatedUrl =
    resolveValidSignServerUrl(process.env.KEYPOP_EULERSTREAM_API_URL) ||
    resolveValidSignServerUrl(process.env.KEYPOP_EULER_API_URL) ||
    resolveValidSignServerUrl(process.env.KEYPOP_SIGN_API_URL) ||
    resolveValidSignServerUrl(process.env.TIKTOK_SIGN_SERVER_URL);

  if (dedicatedKey) {
    return {
      apiKey: dedicatedKey,
      basePath: dedicatedUrl || DEFAULT_EULER_BASE_PATH,
      dedicated: true,
      keySource: dedicatedSource,
    };
  }

  const shared = resolveTikTokSignConfig();
  const sharedKey = cleanEnvValue(shared.apiKey);
  const sharedUrl = resolveValidSignServerUrl(shared.signServerUrl);
  return {
    apiKey: sharedKey || undefined,
    basePath: dedicatedUrl || sharedUrl || DEFAULT_EULER_BASE_PATH,
    dedicated: false,
    keySource: sharedKey ? 'SIGN_API_KEY (shared)' : 'none',
  };
}

let cachedKeypopEulerSignature = '';
let cachedKeypopEulerClient: any = undefined;

/**
 * Builds an isolated EulerStream client dedicated to Keypop with its own deep-cloned
 * baseOptions/headers so buildConfig() never mutates the main site's SignConfig headers.
 * Returns undefined gracefully on older tiktok-live-connector versions without createEulerClient.
 */
function getIsolatedKeypopEulerClient(cfg: KeypopEulerConfig): any {
  if (!createEulerClientFn || !SignConfig) {
    return undefined;
  }

  const signature = `${cfg.apiKey ?? ''}|${cfg.basePath}`;
  if (cachedKeypopEulerClient && cachedKeypopEulerSignature === signature) {
    return cachedKeypopEulerClient;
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

    SignConfig.apiKey = cfg.apiKey;
    SignConfig.basePath = cfg.basePath;
    SignConfig.baseOptions = {
      ...prevBaseOptions,
      headers: baseHeaders,
    };
    SignConfig.cachedInstance = undefined;
    cachedKeypopEulerClient = createEulerClientFn();
    cachedKeypopEulerSignature = signature;
    return cachedKeypopEulerClient;
  } finally {
    SignConfig.apiKey = prevApiKey;
    SignConfig.basePath = prevBasePath;
    SignConfig.baseOptions = prevBaseOptions;
    SignConfig.cachedInstance = prevCached;
  }
}

function extractCleanEulerMessage(rawMessage: string): string {
  const lines = rawMessage
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^\+[-+]+\+$/.test(line) && !/^\|\s*\|$/.test(line) && !/^\+-+\s*SIGN SERVER MESSAGE\s*-+\+$/.test(line))
    .map((line) => line.replace(/^\|\s*/, '').replace(/\s*\|$/, '').trim())
    .filter(Boolean);
  return lines.join(' — ').slice(0, 220);
}

const VALID_STYLES = new Set<DesignStyleId>([
  'random',
  'bold',
  'graffiti',
  'comic',
  'chrome',
  'sticker',
  'minimal',
]);

const VALID_COLORS = new Set<ColorThemeId>([
  'vermilion',
  'acid-lime',
  'solar-gold',
  'cobalt',
  'hot-coral',
  'monochrome',
]);

const FALLBACK_COLORS = [
  '#FE2C55',
  '#25F4EE',
  '#A3E635',
  '#FBBF24',
  '#F472B6',
  '#C084FC',
  '#38BDF8',
];

function colorForUsername(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

function sanitizeRule(input: unknown): KeywordRule | null {
  if (!input || typeof input !== 'object') return null;
  const r = input as Record<string, unknown>;
  const rawTerms = Array.isArray(r.terms) ? r.terms : [];
  const terms = rawTerms
    .map((t) => String(t ?? '').trim().slice(0, 64))
    .filter(Boolean)
    .slice(0, 20);
  if (terms.length === 0) return null;

  const kind =
    r.kind === 'combo-all' || r.kind === 'combo-burst' ? r.kind : 'keyword';
  const id =
    typeof r.id === 'string' && r.id.trim()
      ? r.id.trim().slice(0, 64)
      : `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const displayText =
    typeof r.displayText === 'string' && r.displayText.trim()
      ? r.displayText.trim().slice(0, 48)
      : terms[0].toUpperCase();
  const sublabel =
    typeof r.sublabel === 'string' && r.sublabel.trim()
      ? r.sublabel.trim().slice(0, 36)
      : undefined;
  const styleOverride =
    typeof r.styleOverride === 'string' && VALID_STYLES.has(r.styleOverride as DesignStyleId)
      ? (r.styleOverride as DesignStyleId)
      : undefined;
  const colorOverride =
    typeof r.colorOverride === 'string' && VALID_COLORS.has(r.colorOverride as ColorThemeId)
      ? (r.colorOverride as ColorThemeId)
      : undefined;

  return {
    id,
    kind,
    terms,
    displayText,
    sublabel,
    enabled: r.enabled !== false,
    exactWord: r.exactWord !== false,
    caseSensitive: Boolean(r.caseSensitive),
    cooldownSec: Math.max(0, Math.min(300, Number(r.cooldownSec ?? 2) || 0)),
    burstCount:
      kind === 'combo-burst'
        ? Math.max(2, Math.min(50, Math.round(Number(r.burstCount ?? 3) || 3)))
        : undefined,
    burstWindowSec:
      kind === 'combo-burst'
        ? Math.max(3, Math.min(120, Math.round(Number(r.burstWindowSec ?? 12) || 12)))
        : undefined,
    styleOverride,
    colorOverride,
    emphasis: Math.max(0.75, Math.min(1.6, Number(r.emphasis ?? 1) || 1)),
    hitCount: Math.max(0, Math.round(Number(r.hitCount ?? 0) || 0)),
  };
}

function sanitizeSettings(
  current: OverlaySettings,
  patch: Record<string, unknown>
): OverlaySettings {
  const next: OverlaySettings = { ...current };
  if (typeof patch.style === 'string' && VALID_STYLES.has(patch.style as DesignStyleId)) {
    next.style = patch.style as DesignStyleId;
  }
  if (typeof patch.colorTheme === 'string' && VALID_COLORS.has(patch.colorTheme as ColorThemeId)) {
    next.colorTheme = patch.colorTheme as ColorThemeId;
  }
  if (
    patch.animation === 'slam' ||
    patch.animation === 'spring' ||
    patch.animation === 'float' ||
    patch.animation === 'glitch' ||
    patch.animation === 'peel'
  ) {
    next.animation = patch.animation;
  }
  if (
    patch.spawnZone === 'center-stage' ||
    patch.spawnZone === 'tiktok-safe' ||
    patch.spawnZone === 'safe-random' ||
    patch.spawnZone === 'top-banner' ||
    patch.spawnZone === 'bottom-third'
  ) {
    next.spawnZone = patch.spawnZone;
  }
  if (patch.orientation === 'portrait' || patch.orientation === 'landscape') {
    next.orientation = patch.orientation as CanvasOrientation;
  }
  if (patch.durationSec !== undefined) {
    next.durationSec = Math.max(1.2, Math.min(12, Number(patch.durationSec) || 3.4));
  }
  if (patch.scale !== undefined) {
    next.scale = Math.max(0.55, Math.min(1.6, Number(patch.scale) || 0.95));
  }
  if (patch.maxOnScreen !== undefined) {
    next.maxOnScreen = Math.max(1, Math.min(12, Math.round(Number(patch.maxOnScreen) || 3)));
  }
  if (patch.rotationVariance !== undefined) {
    next.rotationVariance = Math.max(
      0,
      Math.min(20, Math.round(Number(patch.rotationVariance) || 0))
    );
  }
  if (typeof patch.showUsername === 'boolean') next.showUsername = patch.showUsername;
  if (typeof patch.showComboBadge === 'boolean') next.showComboBadge = patch.showComboBadge;
  if (typeof patch.showExcerpt === 'boolean') next.showExcerpt = patch.showExcerpt;
  if (typeof patch.soundEnabled === 'boolean') next.soundEnabled = patch.soundEnabled;
  return next;
}

function loadConfigFromDisk(): PersistedConfigFile {
  const fallback: PersistedConfigFile = {
    settings: { ...DEFAULT_OVERLAY_SETTINGS },
    chat: {
      tiktokUsername: '',
      includeGifts: true,
      autoConnect: false,
    },
    rules: DEFAULT_RULES.map((r) => ({ ...r, hitCount: 0 })),
    updatedAt: 0,
  };
  try {
    if (!fs.existsSync(CONFIG_FILE_PATH)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(fallback, null, 2), 'utf-8');
      return fallback;
    }
    const raw = fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedConfigFile>;
    const settings = sanitizeSettings(
      fallback.settings,
      (parsed.settings ?? {}) as Record<string, unknown>
    );
    const rules = Array.isArray(parsed.rules)
      ? parsed.rules.map(sanitizeRule).filter((r): r is KeywordRule => r !== null)
      : fallback.rules;
    const chat: ChatConnectionConfig = {
      tiktokUsername: String(parsed.chat?.tiktokUsername ?? '')
        .trim()
        .replace(/^@/, '')
        .slice(0, 24),
      includeGifts: parsed.chat?.includeGifts !== false,
      autoConnect: Boolean(parsed.chat?.autoConnect),
    };
    const rawUpdatedAt = Number(parsed.updatedAt);
    const updatedAt =
      Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0 ? Math.floor(rawUpdatedAt) : 0;
    return { settings, chat, rules, updatedAt };
  } catch (err) {
    console.error(`[keypop] Failed to load ${CONFIG_PUBLIC_PATH}, using defaults:`, err);
    return fallback;
  }
}

class PopupTikTokBridgeService {
  private state: PersistedConfigFile;
  private engine = new KeywordEngine();
  private recentMessages: ChatMessage[] = [];
  private chatStatus: ChatConnectionStatus = 'disconnected';
  private chatStatusDetail = 'Enter a live TikTok @username to start monitoring chat.';
  private viewerCount = 0;
  private tiktokConnection: TikTokLiveConnectionInstance | null = null;
  private clients = new Set<Socket>();
  private ignoreNextFileWatch = false;
  private watcherDebounce: NodeJS.Timeout | null = null;

  constructor(private readonly nsp: Namespace) {
    this.state = loadConfigFromDisk();
    this.startConfigWatcher();
    if (this.state.chat.autoConnect && this.state.chat.tiktokUsername) {
      this.connectTikTok(this.state.chat).catch(() => {});
    }
  }

  private startConfigWatcher() {
    try {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.watch(CONFIG_DIR, (_eventType, filename) => {
        if (filename !== CONFIG_FILE_NAME) return;
        if (this.ignoreNextFileWatch) {
          this.ignoreNextFileWatch = false;
          return;
        }
        if (this.watcherDebounce) clearTimeout(this.watcherDebounce);
        this.watcherDebounce = setTimeout(() => {
          const reloaded = loadConfigFromDisk();
          const prevHits = new Map(this.state.rules.map((r) => [r.id, r.hitCount ?? 0]));
          reloaded.rules = reloaded.rules.map((r) => ({
            ...r,
            hitCount: prevHits.get(r.id) ?? 0,
          }));
          this.state = reloaded;
          this.broadcast({
            type: 'config:updated',
            settings: this.state.settings,
            rules: this.state.rules,
            chat: this.state.chat,
          });
        }, 180);
      });
    } catch {
      // Optional in read-only filesystems
    }
  }

  private saveConfigToDisk(explicitUpdatedAt?: number) {
    try {
      this.state.updatedAt =
        typeof explicitUpdatedAt === 'number' && explicitUpdatedAt > 0
          ? Math.floor(explicitUpdatedAt)
          : Date.now();
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
      this.ignoreNextFileWatch = true;
      const diskPayload = {
        settings: this.state.settings,
        chat: this.state.chat,
        rules: this.state.rules.map(({ hitCount: _omit, ...rest }) => rest),
        updatedAt: this.state.updatedAt,
      };
      fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(diskPayload, null, 2), 'utf-8');
    } catch (err) {
      this.ignoreNextFileWatch = false;
      console.error(`[keypop] Could not write ${CONFIG_PUBLIC_PATH}:`, err);
    }
  }

  addClient(socket: Socket) {
    this.clients.add(socket);
    socket.emit('popup:event', {
      type: 'state:init',
      ...this.getPublicState(),
    });
    this.broadcast({
      type: 'clients:count',
      connectedOverlays: this.clients.size,
    });
  }

  removeClient(socket: Socket) {
    this.clients.delete(socket);
    this.broadcast({
      type: 'clients:count',
      connectedOverlays: this.clients.size,
    });
  }

  getPublicState() {
    const eulerCfg = resolveKeypopEulerConfig();
    return {
      settings: this.state.settings,
      rules: this.state.rules,
      chat: this.state.chat,
      status: this.chatStatus,
      statusDetail: this.chatStatusDetail,
      viewerCount: this.viewerCount,
      messages: this.recentMessages,
      signKeyConfigured: Boolean(eulerCfg.apiKey),
      dedicatedSignKeyConfigured: eulerCfg.dedicated,
      signKeySource: eulerCfg.keySource,
      connectedOverlays: this.clients.size,
      configPath: CONFIG_PUBLIC_PATH,
      updatedAt: this.state.updatedAt ?? 0,
    };
  }

  getRawConfigJson(): string {
    try {
      if (fs.existsSync(CONFIG_FILE_PATH)) {
        return fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
      }
    } catch {
      // fallback
    }
    return JSON.stringify(this.state, null, 2);
  }

  private broadcast(payload: Record<string, unknown>) {
    this.nsp.emit('popup:event', payload);
  }

  private setStatus(status: ChatConnectionStatus, detail: string) {
    this.chatStatus = status;
    this.chatStatusDetail = detail;
    this.broadcast({
      type: 'chat:status',
      status,
      statusDetail: detail,
      viewerCount: this.viewerCount,
    });
  }

  private broadcastConfigUpdated() {
    this.broadcast({
      type: 'config:updated',
      settings: this.state.settings,
      rules: this.state.rules,
      chat: this.state.chat,
      updatedAt: this.state.updatedAt ?? Date.now(),
    });
  }

  updateSettings(patch: Record<string, unknown>) {
    this.state.settings = sanitizeSettings(this.state.settings, patch);
    this.saveConfigToDisk();
    this.broadcastConfigUpdated();
    return this.state.settings;
  }

  updateChatConfig(patch: Partial<ChatConnectionConfig>) {
    this.state.chat = {
      tiktokUsername:
        patch.tiktokUsername !== undefined
          ? String(patch.tiktokUsername ?? '')
              .trim()
              .replace(/^@/, '')
              .slice(0, 24)
          : this.state.chat.tiktokUsername,
      includeGifts:
        patch.includeGifts !== undefined
          ? Boolean(patch.includeGifts)
          : this.state.chat.includeGifts,
      autoConnect:
        patch.autoConnect !== undefined
          ? Boolean(patch.autoConnect)
          : this.state.chat.autoConnect,
    };
    this.saveConfigToDisk();
    this.broadcastConfigUpdated();
    return { chat: this.state.chat, updatedAt: this.state.updatedAt ?? Date.now() };
  }

  replaceFullConfig(payload: {
    settings?: Record<string, unknown>;
    rules?: unknown[];
    chat?: Partial<ChatConnectionConfig>;
    updatedAt?: number;
  }) {
    if (payload.settings && typeof payload.settings === 'object') {
      this.state.settings = sanitizeSettings(this.state.settings, payload.settings);
    }
    if (Array.isArray(payload.rules)) {
      const prevHits = new Map(this.state.rules.map((r) => [r.id, r.hitCount ?? 0]));
      this.state.rules = payload.rules
        .map(sanitizeRule)
        .filter((r): r is KeywordRule => r !== null)
        .map((r) => ({ ...r, hitCount: prevHits.get(r.id) ?? 0 }));
      this.engine.reset();
    }
    if (payload.chat && typeof payload.chat === 'object') {
      this.state.chat = {
        tiktokUsername:
          payload.chat.tiktokUsername !== undefined
            ? String(payload.chat.tiktokUsername ?? '')
                .trim()
                .replace(/^@/, '')
                .slice(0, 24)
            : this.state.chat.tiktokUsername,
        includeGifts:
          payload.chat.includeGifts !== undefined
            ? Boolean(payload.chat.includeGifts)
            : this.state.chat.includeGifts,
        autoConnect:
          payload.chat.autoConnect !== undefined
            ? Boolean(payload.chat.autoConnect)
            : this.state.chat.autoConnect,
      };
    }
    this.saveConfigToDisk(payload.updatedAt);
    this.broadcastConfigUpdated();
    return {
      settings: this.state.settings,
      rules: this.state.rules,
      chat: this.state.chat,
      updatedAt: this.state.updatedAt ?? Date.now(),
    };
  }

  replaceRules(rawRules: unknown[]) {
    const valid = rawRules
      .map(sanitizeRule)
      .filter((r): r is KeywordRule => r !== null);
    this.state.rules = valid;
    this.engine.reset();
    this.saveConfigToDisk();
    this.broadcastConfigUpdated();
    return this.state.rules;
  }

  addRule(rawRule: unknown): KeywordRule | null {
    const sanitized = sanitizeRule(rawRule);
    if (!sanitized) return null;
    this.state.rules = [sanitized, ...this.state.rules];
    this.saveConfigToDisk();
    this.broadcastConfigUpdated();
    return sanitized;
  }

  updateRule(id: string, rawRule: unknown): KeywordRule | null {
    const existing = this.state.rules.find((r) => r.id === id);
    if (!existing) return null;
    const sanitized = sanitizeRule({ ...existing, ...(rawRule as Record<string, unknown>), id });
    if (!sanitized) return null;
    this.state.rules = this.state.rules.map((r) => (r.id === id ? sanitized : r));
    this.saveConfigToDisk();
    this.broadcastConfigUpdated();
    return sanitized;
  }

  deleteRule(id: string): boolean {
    const before = this.state.rules.length;
    this.state.rules = this.state.rules.filter((r) => r.id !== id);
    if (this.state.rules.length === before) return false;
    this.saveConfigToDisk();
    this.broadcastConfigUpdated();
    return true;
  }

  processIncomingMessage(msg: ChatMessage): { message: ChatMessage; popup: ActivePopup | null } {
    const match = this.engine.evaluateMessage(msg, this.state.rules, msg.timestamp);
    let enrichedMessage = msg;
    let popup: ActivePopup | null = null;

    if (match) {
      enrichedMessage = {
        ...msg,
        matchedRuleId: match.rule.id,
        matchedLabel: match.displayText,
      };
      popup = this.engine.createPopup(match, enrichedMessage, this.state.settings, msg.timestamp);
      this.state.rules = this.state.rules.map((r) =>
        r.id === match.rule.id ? { ...r, hitCount: (r.hitCount ?? 0) + 1 } : r
      );
    }

    this.recentMessages = [enrichedMessage, ...this.recentMessages].slice(0, 80);
    this.broadcast({
      type: 'chat:message',
      message: enrichedMessage,
    });

    if (popup && match) {
      this.broadcast({
        type: 'popup:trigger',
        popup,
        ruleId: match.rule.id,
        hitCount: this.state.rules.find((r) => r.id === match.rule.id)?.hitCount ?? 1,
      });
    }

    return { message: enrichedMessage, popup };
  }

  triggerTestPopup(options: {
    ruleId?: string;
    styleOverride?: DesignStyleId;
    text?: string;
    username?: string;
  }): ActivePopup {
    const rule = options.ruleId
      ? this.state.rules.find((r) => r.id === options.ruleId)
      : undefined;
    const now = Date.now();
    const fakeMsg: ChatMessage = {
      id: `test-${now}-${Math.random().toString(36).slice(2, 6)}`,
      username: (options.username || 'tiktok_viewer').slice(0, 32),
      text: rule ? rule.terms.join(' ') : options.text || 'TAP TAP!',
      color: '#FE2C55',
      timestamp: now,
      source: 'test',
    };
    const effectiveRule: KeywordRule = rule ?? {
      id: 'preview-rule',
      kind: 'keyword',
      terms: [options.text || 'TAP TAP!'],
      displayText: (options.text || 'TAP TAP!').slice(0, 40),
      enabled: true,
      exactWord: false,
      caseSensitive: false,
      cooldownSec: 0,
      emphasis: 1.1,
      styleOverride: options.styleOverride,
    };

    const popup = this.engine.createPopup(
      {
        rule: {
          ...effectiveRule,
          styleOverride: options.styleOverride ?? effectiveRule.styleOverride,
        },
        displayText: effectiveRule.displayText,
        isCombo: effectiveRule.kind !== 'keyword',
        comboCount:
          effectiveRule.kind === 'combo-burst'
            ? (effectiveRule.burstCount ?? 3)
            : effectiveRule.kind === 'combo-all'
              ? effectiveRule.terms.length
              : undefined,
      },
      fakeMsg,
      this.state.settings,
      now
    );

    this.broadcast({
      type: 'popup:trigger',
      popup,
      ruleId: rule?.id,
    });
    return popup;
  }

  clearOverlays() {
    this.broadcast({ type: 'popup:clear' });
  }

  disconnectTikTok(silent = false) {
    if (this.tiktokConnection) {
      try {
        this.tiktokConnection.removeAllListeners();
        this.tiktokConnection.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.tiktokConnection = null;
    }
    this.viewerCount = 0;
    if (!silent) {
      this.setStatus('disconnected', 'Disconnected from TikTok LIVE.');
    }
  }

  async connectTikTok(
    input: Partial<ChatConnectionConfig>
  ): Promise<{ ok: boolean; error?: string }> {
    this.disconnectTikTok(true);
    const rawHandle = String(input.tiktokUsername ?? this.state.chat.tiktokUsername)
      .trim()
      .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '')
      .split(/[/?]/)[0]
      .replace(/^@/, '')
      .trim();

    const includeGifts =
      typeof input.includeGifts === 'boolean'
        ? input.includeGifts
        : this.state.chat.includeGifts;

    this.state.chat = {
      tiktokUsername: rawHandle.slice(0, 24),
      includeGifts,
      autoConnect: Boolean(input.autoConnect ?? this.state.chat.autoConnect),
    };
    this.saveConfigToDisk();
    this.broadcast({
      type: 'config:updated',
      settings: this.state.settings,
      rules: this.state.rules,
      chat: this.state.chat,
    });

    if (!TIKTOK_USERNAME_REGEX.test(rawHandle)) {
      const msg =
        'Enter a valid TikTok @username (2–24 letters, numbers, dots, or underscores).';
      this.setStatus('error', msg);
      return { ok: false, error: msg };
    }

    this.setStatus('connecting', `Connecting backend to TikTok LIVE @${rawHandle}...`);

    try {
      const eulerCfg = resolveKeypopEulerConfig();
      const eulerApiInstance = getIsolatedKeypopEulerClient(eulerCfg);
      const connectionOptions: Record<string, any> = {
        processInitialData: false,
        enableExtendedGiftInfo: false,
        fetchRoomInfoOnConnect: true,
      };
      if (eulerApiInstance) {
        connectionOptions.eulerApiInstance = eulerApiInstance;
      } else if (eulerCfg.apiKey) {
        connectionOptions.signApiKey = eulerCfg.apiKey;
        if (SignConfig) {
          SignConfig.apiKey = eulerCfg.apiKey;
          if (eulerCfg.basePath) SignConfig.basePath = eulerCfg.basePath;
        }
      }
      const connection = new TikTokLiveConnectionCtor(rawHandle, connectionOptions);
      this.tiktokConnection = connection;

      connection.on(WebcastEvent.CHAT, (event) => {
        const rawEvent = event as unknown as {
          comment?: string;
          content?: string;
          user?: { uniqueId?: string; nickname?: string; displayId?: string };
          common?: { msgId?: string };
        };
        const text = String(rawEvent.comment ?? rawEvent.content ?? '').trim().slice(0, 500);
        if (!text) return;
        const username = String(
          rawEvent.user?.uniqueId ??
            rawEvent.user?.displayId ??
            rawEvent.user?.nickname ??
            'tiktok_viewer'
        ).slice(0, 40);
        this.processIncomingMessage({
          id: rawEvent.common?.msgId || `tt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          username,
          text,
          color: colorForUsername(username),
          timestamp: Date.now(),
          source: 'tiktok',
        });
      });

      connection.on(WebcastEvent.GIFT, (event) => {
        if (!this.state.chat.includeGifts) return;
        const rawGift = event as unknown as {
          giftType?: number;
          repeatEnd?: boolean;
          repeatCount?: number;
          giftName?: string;
          giftDetails?: { giftName?: string };
          user?: { uniqueId?: string; nickname?: string; displayId?: string };
          common?: { msgId?: string };
        };
        if (rawGift.giftType === 1 && !rawGift.repeatEnd) return;
        const giftName = String(
          rawGift.giftName ?? rawGift.giftDetails?.giftName ?? ''
        ).trim();
        if (!giftName) return;
        const count = Math.max(1, Number(rawGift.repeatCount ?? 1) || 1);
        const username = String(
          rawGift.user?.uniqueId ??
            rawGift.user?.displayId ??
            rawGift.user?.nickname ??
            'tiktok_gifter'
        ).slice(0, 40);
        const text = count > 1 ? `sent ${count}x ${giftName}` : `sent ${giftName}`;
        this.processIncomingMessage({
          id: rawGift.common?.msgId || `ttg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          username,
          text,
          color: '#FFC700',
          timestamp: Date.now(),
          source: 'gift',
        });
      });

      connection.on(WebcastEvent.ROOM_USER, (event) => {
        const rawRoom = event as unknown as { viewerCount?: number };
        if (typeof rawRoom.viewerCount === 'number' && rawRoom.viewerCount >= 0) {
          this.viewerCount = rawRoom.viewerCount;
          if (this.chatStatus === 'connected') {
            this.broadcast({
              type: 'chat:status',
              status: this.chatStatus,
              statusDetail: this.chatStatusDetail,
              viewerCount: this.viewerCount,
            });
          }
        }
      });

      connection.on(WebcastEvent.STREAM_END, () => {
        this.disconnectTikTok(true);
        this.setStatus('disconnected', `TikTok LIVE @${rawHandle} ended.`);
      });

      connection.on(ControlEvent.DISCONNECTED, () => {
        if (this.tiktokConnection === connection) {
          this.tiktokConnection = null;
          this.viewerCount = 0;
          this.setStatus('disconnected', `Disconnected from TikTok LIVE @${rawHandle}.`);
        }
      });

      connection.on(ControlEvent.ERROR, (err) => {
        if (this.tiktokConnection === connection) {
          const reason = err instanceof Error ? err.message : 'TikTok LIVE connection error.';
          this.setStatus('error', reason.slice(0, 140));
        }
      });

      const roomState = await connection.connect();
      if (this.tiktokConnection !== connection) {
        connection.disconnect();
        return { ok: false, error: 'Connection superseded' };
      }

      const roomId = roomState?.roomId ? ` (Room ${roomState.roomId})` : '';
      this.setStatus('connected', `Listening to TikTok LIVE @${rawHandle}${roomId}`);
      return { ok: true };
    } catch (err) {
      this.disconnectTikTok(true);
      const eulerCfg = resolveKeypopEulerConfig();
      const rawMessage = err instanceof Error ? err.message : String(err);
      const cleanDetail = extractCleanEulerMessage(rawMessage);
      console.error(
        `[keypop] TikTok LIVE connect failed for @${rawHandle} (keySource=${eulerCfg.keySource}, basePath=${eulerCfg.basePath}):`,
        cleanDetail
      );

      let friendly = `Could not connect to @${rawHandle}. Make sure the creator is currently LIVE on TikTok.`;
      if (
        (UserOfflineErrorCtor && err instanceof UserOfflineErrorCtor) ||
        /offline|not live|isn't online|room id/i.test(rawMessage)
      ) {
        friendly = `@${rawHandle} does not appear to be LIVE right now.`;
      } else if (
        (SignatureRateLimitErrorCtor && err instanceof SignatureRateLimitErrorCtor) ||
        /rate[\s_-]?limit|429|too many connections/i.test(rawMessage)
      ) {
        if (eulerCfg.apiKey) {
          friendly = `EulerStream rate limit hit (${eulerCfg.keySource}): ${cleanDetail}`;
        } else {
          friendly =
            'TikTok LIVE signing rate limit reached. Add KEYPOP_EULERSTREAM_API_KEY in server environment variables or retry shortly.';
        }
      } else if (PremiumFeatureErrorCtor && err instanceof PremiumFeatureErrorCtor) {
        friendly = `EulerStream plan limit (${eulerCfg.keySource}): ${cleanDetail}`;
      } else if (
        (SignAPIErrorCtor && err instanceof SignAPIErrorCtor) ||
        /sign|euler|401|403|unauthorized|forbidden|captcha/i.test(rawMessage)
      ) {
        if (eulerCfg.apiKey) {
          friendly = `EulerStream signing error (${eulerCfg.keySource}): ${cleanDetail}`;
        } else {
          friendly = `TikTok LIVE sign server error: ${cleanDetail}. Add KEYPOP_EULERSTREAM_API_KEY in server environment variables.`;
        }
      } else if (cleanDetail) {
        friendly = `Could not connect to @${rawHandle}: ${cleanDetail}`;
      }
      this.setStatus('error', friendly);
      return { ok: false, error: friendly };
    }
  }
}

export function mountPopup(app: express.Express, io: SocketIOServer) {
  const popupIo = io.of('/popup');
  const bridge = new PopupTikTokBridgeService(popupIo);

  popupIo.on('connection', (socket) => {
    bridge.addClient(socket);
    socket.on('disconnect', () => {
      bridge.removeClient(socket);
    });
  });

  app.get('/api/popup/state', (_req, res) => {
    res.json(bridge.getPublicState());
  });

  app.get('/api/popup/euler-check', async (_req, res) => {
    const eulerCfg = resolveKeypopEulerConfig();
    const client = getIsolatedKeypopEulerClient(eulerCfg);
    try {
      if (client?.accounts?.getRateLimits) {
        const rl = await client.accounts.getRateLimits();
        res.json({
          keySource: eulerCfg.keySource,
          dedicated: eulerCfg.dedicated,
          keyConfigured: Boolean(eulerCfg.apiKey),
          basePath: eulerCfg.basePath,
          httpStatus: rl.status,
          data: rl.data,
        });
        return;
      }

      const headers: Record<string, string> = {};
      if (eulerCfg.apiKey) headers['x-api-key'] = eulerCfg.apiKey;
      const resp = await fetch(`${eulerCfg.basePath.replace(/\/+$/, '')}/webcast/rate_limits`, {
        headers,
      });
      const data = await resp.json().catch(() => null);
      res.json({
        keySource: eulerCfg.keySource,
        dedicated: eulerCfg.dedicated,
        keyConfigured: Boolean(eulerCfg.apiKey),
        basePath: eulerCfg.basePath,
        httpStatus: resp.status,
        data,
      });
    } catch (err) {
      res.json({
        keySource: eulerCfg.keySource,
        dedicated: eulerCfg.dedicated,
        keyConfigured: Boolean(eulerCfg.apiKey),
        basePath: eulerCfg.basePath,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.get('/api/popup/config/raw', (_req, res) => {
    res.type('application/json').send(bridge.getRawConfigJson());
  });

  app.put('/api/popup/settings', (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Invalid settings payload' });
      return;
    }
    const updated = bridge.updateSettings(req.body as Record<string, unknown>);
    res.json({ settings: updated });
  });

  app.put('/api/popup/rules', (req, res) => {
    const body = req.body as { rules?: unknown[] };
    if (!Array.isArray(body?.rules)) {
      res.status(400).json({ error: 'Expected rules array' });
      return;
    }
    const rules = bridge.replaceRules(body.rules);
    res.json({ rules });
  });

  app.post('/api/popup/rules', (req, res) => {
    const created = bridge.addRule(req.body);
    if (!created) {
      res.status(400).json({ error: 'Rule requires at least one keyword term' });
      return;
    }
    res.status(201).json({ rule: created });
  });

  app.patch('/api/popup/rules/:id', (req, res) => {
    const updated = bridge.updateRule(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Rule not found or invalid' });
      return;
    }
    res.json({ rule: updated });
  });

  app.delete('/api/popup/rules/:id', (req, res) => {
    const deleted = bridge.deleteRule(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.put('/api/popup/config', (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Invalid config payload' });
      return;
    }
    const body = req.body as {
      settings?: Record<string, unknown>;
      rules?: unknown[];
      chat?: Partial<ChatConnectionConfig>;
      updatedAt?: number;
    };
    const updated = bridge.replaceFullConfig(body);
    res.json(updated);
  });

  app.put('/api/popup/chat/config', (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Invalid chat config payload' });
      return;
    }
    const updated = bridge.updateChatConfig(req.body as Partial<ChatConnectionConfig>);
    res.json(updated);
  });

  app.post('/api/popup/chat/connect', async (req, res) => {
    const result = await bridge.connectTikTok((req.body ?? {}) as Partial<ChatConnectionConfig>);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, state: bridge.getPublicState() });
  });

  app.post('/api/popup/chat/disconnect', (_req, res) => {
    bridge.disconnectTikTok();
    res.json({ ok: true });
  });

  app.post('/api/popup/chat/inject', (req, res) => {
    const body = req.body as { username?: unknown; text?: unknown; source?: unknown };
    const text = String(body?.text ?? '').trim().slice(0, 500);
    if (!text) {
      res.status(400).json({ error: 'Message text is required' });
      return;
    }
    const username =
      String(body?.username ?? 'tiktok_viewer')
        .trim()
        .slice(0, 40) || 'tiktok_viewer';
    const source = body?.source === 'gift' ? 'gift' : 'test';
    const result = bridge.processIncomingMessage({
      id: `test-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username,
      text,
      color: source === 'gift' ? '#FFC700' : colorForUsername(username),
      timestamp: Date.now(),
      source,
    });
    res.json(result);
  });

  app.post('/api/popup/overlay/trigger', (req, res) => {
    const body = (req.body ?? {}) as {
      ruleId?: string;
      styleOverride?: DesignStyleId;
      text?: string;
      username?: string;
    };
    const popup = bridge.triggerTestPopup(body);
    res.json({ popup });
  });

  app.post('/api/popup/overlay/clear', (_req, res) => {
    bridge.clearOverlays();
    res.json({ ok: true });
  });

  return {
    disconnect: () => bridge.disconnectTikTok(true),
  };
}
