import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

export type NameDisplayMode = 'nickname' | 'username' | 'both' | 'linked';

export const VALID_NAME_DISPLAY_MODES: readonly NameDisplayMode[] = [
  'nickname',
  'username',
  'both',
  'linked',
];

export interface TtluRuntimeConfig {
  tiktokUsernames: string[];
  tiktokUsername: string;
  hasConfiguredTiktokUsername: boolean;
  discordBotToken: string;
  discordChannelId: string;
  creatorChannels: Record<string, string>;
  tiktokSignApiKey: string;
  nameDisplayMode: NameDisplayMode;
  discordPingContent: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedAuthorName: string;
  embedFooterText: string;
  embedShowThumbnail: boolean;
  embedShowTimestamp: boolean;
  embedShowFields: boolean;
  embedFieldLevelLabel: string;
  embedFieldLevelValue: string;
  embedFieldViewerLabel: string;
  embedFieldViewerValue: string;
  embedFieldStreamLabel: string;
  embedFieldStreamValue: string;
  embedBannerUrl: string;
  minNotifyLevel: number;
  dedupTtlSeconds: number;
  reconnectIntervalMs: number;
  debugEvents: boolean;
  // Auto-restart persistence
  autoRestartMonitoring: boolean;
  monitoringStoppedByUser: boolean;
  // Go-Live notification settings
  liveAlertsEnabled: boolean;
  liveUseMainCreators: boolean;
  liveUsernames: string[];
  liveUseSeparateChannel: boolean;
  liveDiscordChannelId: string;
  liveCreatorChannels: Record<string, string>;
  liveNameDisplayMode: NameDisplayMode;
  liveCreatorNicknames: Record<string, string>;
  livePingContent: string;
  liveEmbedTitle: string;
  liveEmbedDescription: string;
  liveEmbedColor: string;
  liveEmbedAuthorName: string;
  liveEmbedFooterText: string;
  liveEmbedShowThumbnail: boolean;
  liveEmbedShowTimestamp: boolean;
  liveEmbedShowFields: boolean;
  liveEmbedFieldStatusLabel: string;
  liveEmbedFieldStatusValue: string;
  liveEmbedFieldTitleLabel: string;
  liveEmbedFieldTitleValue: string;
  liveEmbedFieldStreamLabel: string;
  liveEmbedFieldStreamValue: string;
  liveEmbedBannerUrl: string;
  liveEmbedUseStreamCover: boolean;
  liveAlertCooldownMinutes: number;
}

export interface TtluPublicConfig
  extends Omit<TtluRuntimeConfig, 'discordBotToken' | 'tiktokSignApiKey'> {
  hasDiscordToken: boolean;
  hasSignApiKey: boolean;
}

export const DEFAULT_CONFIG: Omit<
  TtluRuntimeConfig,
  'hasConfiguredTiktokUsername' | 'discordBotToken' | 'tiktokSignApiKey'
> = {
  tiktokUsernames: ['creator_live'],
  tiktokUsername: 'creator_live',
  discordChannelId: '',
  creatorChannels: {},
  nameDisplayMode: 'both',
  discordPingContent: '🎉 {displayName} just leveled up the team!',
  embedTitle: 'Team Level Up! {displayName} reached Level {level}',
  embedDescription:
    "{displayName} upgraded their Team Membership from **Level {oldLevel}** to **Level {level}** on **{streamer}**'s live stream!\n\nWatch live: {streamUrl}",
  embedColor: '#FE2C55',
  embedAuthorName: 'TikTok Live · @{streamer}',
  embedFooterText: 'Team Membership Alert · {streamer}',
  embedShowThumbnail: true,
  embedShowTimestamp: true,
  embedShowFields: true,
  embedFieldLevelLabel: 'Team Level',
  embedFieldLevelValue: 'Level {oldLevel} → **Level {level}**',
  embedFieldViewerLabel: 'Member',
  embedFieldViewerValue: '{displayName}',
  embedFieldStreamLabel: 'Live Stream',
  embedFieldStreamValue: '[Watch @{streamer} Live]({streamUrl})',
  embedBannerUrl: '',
  minNotifyLevel: 1,
  dedupTtlSeconds: 30,
  reconnectIntervalMs: 15000,
  debugEvents: false,
  autoRestartMonitoring: true,
  monitoringStoppedByUser: false,
  liveAlertsEnabled: true,
  liveUseMainCreators: true,
  liveUsernames: [],
  liveUseSeparateChannel: false,
  liveDiscordChannelId: '',
  liveCreatorChannels: {},
  liveNameDisplayMode: 'both',
  liveCreatorNicknames: {},
  livePingContent: '🔴 **{streamerName}** just went LIVE on TikTok!',
  liveEmbedTitle: '🔴 {streamerName} is LIVE on TikTok!',
  liveEmbedDescription:
    "{streamTitle}\n\nCome hang out on **{streamerName}**'s live stream!\nWatch live: {streamUrl}",
  liveEmbedColor: '#FE2C55',
  liveEmbedAuthorName: 'TikTok Live · @{streamer}',
  liveEmbedFooterText: 'Go-Live Alert · {streamer}',
  liveEmbedShowThumbnail: true,
  liveEmbedShowTimestamp: true,
  liveEmbedShowFields: true,
  liveEmbedFieldStatusLabel: 'Status',
  liveEmbedFieldStatusValue: '🔴 **LIVE NOW**',
  liveEmbedFieldTitleLabel: 'Stream Title',
  liveEmbedFieldTitleValue: '{streamTitle}',
  liveEmbedFieldStreamLabel: 'Live Stream',
  liveEmbedFieldStreamValue: '[Watch @{streamer} Live]({streamUrl})',
  liveEmbedBannerUrl: '',
  liveEmbedUseStreamCover: false,
  liveAlertCooldownMinutes: 15,
};

function parseBool(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

function parseIntSafe(
  value: unknown,
  fallback: number,
  min = 0,
  max = 3600000
): number {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number.parseInt(String(value), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function normalizeHexColor(value: unknown, fallback = '#FE2C55'): string {
  if (!value || typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const match = trimmed.match(/^#?([0-9a-fA-F]{6})$/);
  return match ? `#${match[1].toUpperCase()}` : fallback;
}

function stripWrappingQuotes(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  if (
    (s.startsWith('"') && s.endsWith('"') && s.length >= 2) ||
    (s.startsWith("'") && s.endsWith("'") && s.length >= 2)
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

const DISCORD_SNOWFLAKE_RE = /^\d{17,22}$/;
// View Channels (1024) + Send Messages (2048) + Embed Links (16384) + Attach Files (32768)
// + Read Message History (65536) + Mention Everyone (131072) = 248832
export const TTLU_DISCORD_INVITE_PERMISSIONS = '248832';

function readDotEnvFallback(): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const filename of ['.env', '.env.local']) {
    try {
      const fullPath = path.resolve(process.cwd(), filename);
      if (fs.existsSync(fullPath)) {
        const parsed = dotenv.parse(fs.readFileSync(fullPath, 'utf8'));
        Object.assign(merged, parsed);
      }
    } catch {
      // Ignore unreadable env files
    }
  }
  return merged;
}

export function getConfiguredTtluDiscordBotToken(
  env: Record<string, string | undefined> = process.env
): string {
  // Strictly isolated from CakePing's DISCORD_BOT_TOKEN
  let candidate = stripWrappingQuotes(
    env.TTLU_DISCORD_BOT_TOKEN ||
      env.TTLU_BOT_TOKEN ||
      env.TTLU_DISCORD_TOKEN ||
      env.TEAMLEVEL_DISCORD_BOT_TOKEN ||
      ''
  );
  if (!candidate && env === process.env) {
    const fileEnv = readDotEnvFallback();
    candidate = stripWrappingQuotes(
      fileEnv.TTLU_DISCORD_BOT_TOKEN ||
        fileEnv.TTLU_BOT_TOKEN ||
        fileEnv.TTLU_DISCORD_TOKEN ||
        fileEnv.TEAMLEVEL_DISCORD_BOT_TOKEN ||
        ''
    );
  }
  if (!candidate || candidate.includes('YOUR_DISCORD_BOT_TOKEN')) return '';
  return candidate;
}

export function getConfiguredTtluSignApiKey(
  env: Record<string, string | undefined> = process.env
): string {
  let candidate = stripWrappingQuotes(
    env.TTLU_SIGN_API_KEY ||
      env.TIKTOK_SIGN_API_KEY ||
      env.SIGN_API_KEY ||
      env.EULER_API_KEY ||
      env.EULERSTREAM_API_KEY ||
      ''
  );
  if (!candidate && env === process.env) {
    const fileEnv = readDotEnvFallback();
    candidate = stripWrappingQuotes(
      fileEnv.TTLU_SIGN_API_KEY ||
        fileEnv.TIKTOK_SIGN_API_KEY ||
        fileEnv.SIGN_API_KEY ||
        fileEnv.EULER_API_KEY ||
        fileEnv.EULERSTREAM_API_KEY ||
        ''
    );
  }
  return candidate;
}

export function getConfiguredTtluSignApiUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const DEFAULT_URL = 'https://tiktok.eulerstream.com';
  let raw = stripWrappingQuotes(
    env.TTLU_SIGN_API_URL ||
      env.SIGN_API_URL ||
      env.EULER_API_URL ||
      env.TIKTOK_SIGN_SERVER_URL ||
      ''
  );
  if (!raw && env === process.env) {
    const fileEnv = readDotEnvFallback();
    raw = stripWrappingQuotes(
      fileEnv.TTLU_SIGN_API_URL ||
        fileEnv.SIGN_API_URL ||
        fileEnv.EULER_API_URL ||
        fileEnv.TIKTOK_SIGN_SERVER_URL ||
        ''
    );
  }
  if (!raw) return DEFAULT_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return DEFAULT_URL;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('missingpiecepuzzles.fun') ||
      host.endsWith('.run.app')
    ) {
      return DEFAULT_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_URL;
  }
}

/**
 * Safely decodes the public Discord Application/Bot User ID (snowflake)
 * from the first base64 segment of a Discord bot token. Never exposes the token.
 */
export function deriveDiscordClientIdFromToken(token: string): string | null {
  const clean = stripWrappingQuotes(token);
  if (!clean) return null;
  const firstSegment = clean.split('.')[0];
  if (!firstSegment || firstSegment.length < 10) return null;
  try {
    const padded = firstSegment.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = Buffer.from(padded, 'base64').toString('utf8').trim();
    return DISCORD_SNOWFLAKE_RE.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export function resolveTtluDiscordClientId(
  token: string,
  runtimeClientId?: string | null,
  env: Record<string, string | undefined> = process.env
): string | null {
  let explicit = stripWrappingQuotes(
    env.TTLU_DISCORD_CLIENT_ID ||
      env.TTLU_DISCORD_APPLICATION_ID ||
      env.TTLU_DISCORD_APP_ID ||
      ''
  );
  if (!explicit && env === process.env) {
    const fileEnv = readDotEnvFallback();
    explicit = stripWrappingQuotes(
      fileEnv.TTLU_DISCORD_CLIENT_ID ||
        fileEnv.TTLU_DISCORD_APPLICATION_ID ||
        fileEnv.TTLU_DISCORD_APP_ID ||
        ''
    );
  }
  if (DISCORD_SNOWFLAKE_RE.test(explicit)) return explicit;
  if (runtimeClientId && DISCORD_SNOWFLAKE_RE.test(runtimeClientId)) return runtimeClientId;
  return deriveDiscordClientIdFromToken(token);
}

export function buildTtluDiscordInviteUrl(clientId: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: TTLU_DISCORD_INVITE_PERMISSIONS,
    scope: 'bot',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export function refreshRuntimeSecretsFromEnv(
  config: TtluRuntimeConfig,
  env: Record<string, string | undefined> = process.env
): TtluRuntimeConfig {
  const nextToken = getConfiguredTtluDiscordBotToken(env);
  const nextSignKey = getConfiguredTtluSignApiKey(env);
  if (nextToken === config.discordBotToken && nextSignKey === config.tiktokSignApiKey) {
    return config;
  }
  return {
    ...config,
    discordBotToken: nextToken,
    tiktokSignApiKey: nextSignKey,
  };
}

export function normalizeDiscordChannelId(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/[^\d]/g, '').slice(0, 22);
}

export function isValidDiscordChannelId(id: unknown): boolean {
  return /^\d{16,22}$/.test(String(id || '').trim());
}

export function normalizeTikTokUsername(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '')
    .split(/[/?#]/)[0]
    .trim();
}

export function parseTikTokUserEntries(input: unknown): {
  usernames: string[];
  inlineChannels: Record<string, string>;
} {
  const rawItems = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[\n,;]+/)
      : [];
  const seen = new Set<string>();
  const usernames: string[] = [];
  const inlineChannels: Record<string, string> = {};

  for (const item of rawItems) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;

    let handlePart = trimmed;
    let channelPart = '';
    const inlineMatch = trimmed.match(/^(.+?)\s*[:=]\s*(\d{16,22})$/);
    if (inlineMatch) {
      handlePart = inlineMatch[1];
      channelPart = inlineMatch[2];
    }

    const cleaned = normalizeTikTokUsername(handlePart);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (channelPart) {
      inlineChannels[key] = normalizeDiscordChannelId(channelPart);
    }
    if (seen.has(key)) continue;
    seen.add(key);
    usernames.push(cleaned);
    if (usernames.length >= 25) break;
  }

  return { usernames, inlineChannels };
}

export function parseTikTokUsernames(input: unknown): string[] {
  return parseTikTokUserEntries(input).usernames;
}

export function parseCreatorChannelOverrides(input: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (!input) return map;

  if (typeof input === 'object' && !Array.isArray(input)) {
    for (const [rawUser, rawChannel] of Object.entries(input as Record<string, unknown>)) {
      const user = normalizeTikTokUsername(String(rawUser || '')).toLowerCase();
      const channel = normalizeDiscordChannelId(String(rawChannel || ''));
      if (user && channel) {
        map[user] = channel;
      }
    }
    return map;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return map;
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        return parseCreatorChannelOverrides(parsed);
      } catch {
        // Fall through to key=value parser
      }
    }
    for (const part of trimmed.split(/[\n,;]+/)) {
      const match = part.trim().match(/^(.+?)\s*[:=]\s*(\d{1,22})$/);
      if (!match) continue;
      const user = normalizeTikTokUsername(match[1]).toLowerCase();
      const channel = normalizeDiscordChannelId(match[2]);
      if (user && channel) {
        map[user] = channel;
      }
    }
  }

  return map;
}

export function resolveChannelIdForStreamer(
  config: Pick<TtluRuntimeConfig, 'creatorChannels' | 'discordChannelId'>,
  streamer: string
): string {
  const key = normalizeTikTokUsername(streamer || '').toLowerCase();
  const overrides = config?.creatorChannels || {};
  if (key && overrides[key]) {
    return normalizeDiscordChannelId(overrides[key]);
  }
  return normalizeDiscordChannelId(config?.discordChannelId || '');
}

export function resolveLiveChannelIdForStreamer(
  config: Pick<
    TtluRuntimeConfig,
    | 'liveUseSeparateChannel'
    | 'liveCreatorChannels'
    | 'liveDiscordChannelId'
    | 'creatorChannels'
    | 'discordChannelId'
  >,
  streamer: string
): string {
  if (config?.liveUseSeparateChannel) {
    const key = normalizeTikTokUsername(streamer || '').toLowerCase();
    const liveOverrides = config?.liveCreatorChannels || {};
    if (key && liveOverrides[key]) {
      return normalizeDiscordChannelId(liveOverrides[key]);
    }
    if (config?.liveDiscordChannelId) {
      return normalizeDiscordChannelId(config.liveDiscordChannelId);
    }
  }
  return resolveChannelIdForStreamer(config, streamer);
}

export function getEffectiveLiveAlertUsernames(
  config: Pick<
    TtluRuntimeConfig,
    | 'liveAlertsEnabled'
    | 'liveUseMainCreators'
    | 'liveUsernames'
    | 'tiktokUsernames'
    | 'tiktokUsername'
    | 'hasConfiguredTiktokUsername'
  >
): string[] {
  if (!config.liveAlertsEnabled) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  const pushUnique = (list: string[]) => {
    for (const raw of list) {
      const clean = normalizeTikTokUsername(raw);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
      if (result.length >= 25) break;
    }
  };

  if (config.liveUseMainCreators) {
    const mainUsers =
      Array.isArray(config.tiktokUsernames) && config.tiktokUsernames.length > 0
        ? config.tiktokUsernames
        : [config.tiktokUsername].filter(Boolean);
    const filteredMain = config.hasConfiguredTiktokUsername
      ? mainUsers
      : mainUsers.filter((u) => u.toLowerCase() !== 'creator_live');
    pushUnique(filteredMain);
  }

  if (Array.isArray(config.liveUsernames) && config.liveUsernames.length > 0) {
    pushUnique(config.liveUsernames);
  }

  return result;
}

export function getAllMonitoredUsernames(
  config: Pick<
    TtluRuntimeConfig,
    | 'tiktokUsernames'
    | 'tiktokUsername'
    | 'hasConfiguredTiktokUsername'
    | 'liveAlertsEnabled'
    | 'liveUseMainCreators'
    | 'liveUsernames'
  >
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushUnique = (list: string[]) => {
    for (const raw of list) {
      const clean = normalizeTikTokUsername(raw);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
      if (result.length >= 25) break;
    }
  };

  const mainUsers =
    Array.isArray(config.tiktokUsernames) && config.tiktokUsernames.length > 0
      ? config.tiktokUsernames
      : [config.tiktokUsername].filter(Boolean);
  const liveUsers = getEffectiveLiveAlertUsernames(config);

  if (config.hasConfiguredTiktokUsername || liveUsers.length === 0) {
    pushUnique(mainUsers);
  }
  pushUnique(liveUsers);

  return result;
}

export function getAllTargetChannelIds(
  config: Pick<
    TtluRuntimeConfig,
    | 'tiktokUsernames'
    | 'tiktokUsername'
    | 'hasConfiguredTiktokUsername'
    | 'creatorChannels'
    | 'discordChannelId'
    | 'liveAlertsEnabled'
    | 'liveUseMainCreators'
    | 'liveUsernames'
    | 'liveUseSeparateChannel'
    | 'liveCreatorChannels'
    | 'liveDiscordChannelId'
  >
): string[] {
  const ids = new Set<string>();
  const users =
    Array.isArray(config.tiktokUsernames) && config.tiktokUsernames.length > 0
      ? config.tiktokUsernames
      : [config.tiktokUsername].filter(Boolean);

  if (config.hasConfiguredTiktokUsername || getEffectiveLiveAlertUsernames(config).length === 0) {
    for (const user of users) {
      const resolved = resolveChannelIdForStreamer(config, user);
      if (resolved) ids.add(resolved);
    }
  }

  if (config.liveAlertsEnabled) {
    for (const user of getEffectiveLiveAlertUsernames(config)) {
      const resolved = resolveLiveChannelIdForStreamer(config, user);
      if (resolved) ids.add(resolved);
    }
    if (config.liveUseSeparateChannel && config.liveDiscordChannelId) {
      ids.add(normalizeDiscordChannelId(config.liveDiscordChannelId));
    }
  }

  if (ids.size === 0 && config.discordChannelId) {
    ids.add(normalizeDiscordChannelId(config.discordChannelId));
  }
  return Array.from(ids);
}

export function normalizeHttpUrl(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const PERSISTED_CONFIG_PATH = path.resolve(process.cwd(), '.relay_data', 'ttlu_config.json');

export function loadPersistedPublicPatch(): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(PERSISTED_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(PERSISTED_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function savePersistedPublicConfig(config: TtluRuntimeConfig): void {
  try {
    const dir = path.dirname(PERSISTED_CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const safe = sanitizePublicConfig(config);
    fs.writeFileSync(PERSISTED_CONFIG_PATH, JSON.stringify(safe, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

export function loadConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): TtluRuntimeConfig {
  const rawMode = (env.TTLU_NAME_DISPLAY_MODE || env.NAME_DISPLAY_MODE || DEFAULT_CONFIG.nameDisplayMode)
    .trim()
    .toLowerCase();
  const nameDisplayMode: NameDisplayMode = VALID_NAME_DISPLAY_MODES.includes(
    rawMode as NameDisplayMode
  )
    ? (rawMode as NameDisplayMode)
    : DEFAULT_CONFIG.nameDisplayMode;

  const rawList =
    env.TTLU_TIKTOK_USERNAMES || env.TIKTOK_USERNAMES || env.TIKTOK_USERNAME || '';
  const { usernames: rawUsers, inlineChannels } = parseTikTokUserEntries(rawList);
  const parsedUsers = rawUsers.filter((u) => u.toLowerCase() !== 'your_tiktok_username_here');
  const tiktokUsernames =
    parsedUsers.length > 0 ? parsedUsers : [...DEFAULT_CONFIG.tiktokUsernames];

  const explicitOverrides = parseCreatorChannelOverrides(
    env.TTLU_DISCORD_CHANNEL_OVERRIDES || env.DISCORD_CHANNEL_OVERRIDES || ''
  );
  const creatorChannels = {
    ...inlineChannels,
    ...explicitOverrides,
  };

  const { usernames: liveUsernames, inlineChannels: liveInlineChannels } = parseTikTokUserEntries(
    env.TTLU_LIVE_USERNAMES || env.LIVE_ALERT_USERNAMES || ''
  );
  const liveExplicitOverrides = parseCreatorChannelOverrides(
    env.TTLU_LIVE_CHANNEL_OVERRIDES || env.LIVE_CHANNEL_OVERRIDES || ''
  );

  const baseConfig: TtluRuntimeConfig = {
    tiktokUsernames,
    tiktokUsername: tiktokUsernames[0],
    hasConfiguredTiktokUsername: parsedUsers.length > 0,
    // Dedicated env var so TTLU never reuses CakePing's DISCORD_BOT_TOKEN
    discordBotToken: getConfiguredTtluDiscordBotToken(env),
    discordChannelId: normalizeDiscordChannelId(
      env.TTLU_DISCORD_CHANNEL_ID || env.DISCORD_CHANNEL_ID || ''
    ),
    creatorChannels,
    tiktokSignApiKey: getConfiguredTtluSignApiKey(env),
    nameDisplayMode,
    discordPingContent:
      env.TTLU_DISCORD_PING_CONTENT !== undefined
        ? env.TTLU_DISCORD_PING_CONTENT
        : env.DISCORD_PING_CONTENT !== undefined
          ? env.DISCORD_PING_CONTENT
          : DEFAULT_CONFIG.discordPingContent,
    embedTitle: env.TTLU_EMBED_TITLE || env.EMBED_TITLE || DEFAULT_CONFIG.embedTitle,
    embedDescription: (
      env.TTLU_EMBED_DESCRIPTION ||
      env.EMBED_DESCRIPTION ||
      DEFAULT_CONFIG.embedDescription
    ).replace(/\\n/g, '\n'),
    embedColor: normalizeHexColor(
      env.TTLU_EMBED_COLOR || env.EMBED_COLOR,
      DEFAULT_CONFIG.embedColor
    ),
    embedAuthorName:
      env.TTLU_EMBED_AUTHOR_NAME !== undefined
        ? env.TTLU_EMBED_AUTHOR_NAME
        : env.EMBED_AUTHOR_NAME !== undefined
          ? env.EMBED_AUTHOR_NAME
          : DEFAULT_CONFIG.embedAuthorName,
    embedFooterText:
      env.TTLU_EMBED_FOOTER_TEXT !== undefined
        ? env.TTLU_EMBED_FOOTER_TEXT
        : env.EMBED_FOOTER_TEXT !== undefined
          ? env.EMBED_FOOTER_TEXT
          : DEFAULT_CONFIG.embedFooterText,
    embedShowThumbnail: parseBool(
      env.TTLU_EMBED_SHOW_THUMBNAIL ?? env.EMBED_SHOW_THUMBNAIL,
      DEFAULT_CONFIG.embedShowThumbnail
    ),
    embedShowTimestamp: parseBool(
      env.TTLU_EMBED_SHOW_TIMESTAMP ?? env.EMBED_SHOW_TIMESTAMP,
      DEFAULT_CONFIG.embedShowTimestamp
    ),
    embedShowFields: parseBool(
      env.TTLU_EMBED_SHOW_FIELDS ?? env.EMBED_SHOW_FIELDS,
      DEFAULT_CONFIG.embedShowFields
    ),
    embedFieldLevelLabel:
      env.TTLU_EMBED_FIELD_LEVEL_LABEL ||
      env.EMBED_FIELD_LEVEL_LABEL ||
      DEFAULT_CONFIG.embedFieldLevelLabel,
    embedFieldLevelValue:
      env.TTLU_EMBED_FIELD_LEVEL_VALUE ||
      env.EMBED_FIELD_LEVEL_VALUE ||
      DEFAULT_CONFIG.embedFieldLevelValue,
    embedFieldViewerLabel:
      env.TTLU_EMBED_FIELD_VIEWER_LABEL ||
      env.EMBED_FIELD_VIEWER_LABEL ||
      DEFAULT_CONFIG.embedFieldViewerLabel,
    embedFieldViewerValue:
      env.TTLU_EMBED_FIELD_VIEWER_VALUE ||
      env.EMBED_FIELD_VIEWER_VALUE ||
      DEFAULT_CONFIG.embedFieldViewerValue,
    embedFieldStreamLabel:
      env.TTLU_EMBED_FIELD_STREAM_LABEL ||
      env.EMBED_FIELD_STREAM_LABEL ||
      DEFAULT_CONFIG.embedFieldStreamLabel,
    embedFieldStreamValue:
      env.TTLU_EMBED_FIELD_STREAM_VALUE ||
      env.EMBED_FIELD_STREAM_VALUE ||
      DEFAULT_CONFIG.embedFieldStreamValue,
    embedBannerUrl: normalizeHttpUrl(env.TTLU_EMBED_BANNER_URL || env.EMBED_BANNER_URL || ''),
    minNotifyLevel: parseIntSafe(
      env.TTLU_MIN_NOTIFY_LEVEL ?? env.MIN_NOTIFY_LEVEL,
      DEFAULT_CONFIG.minNotifyLevel,
      1,
      100
    ),
    dedupTtlSeconds: parseIntSafe(
      env.TTLU_DEDUP_TTL_SECONDS ?? env.DEDUP_TTL_SECONDS,
      DEFAULT_CONFIG.dedupTtlSeconds,
      5,
      600
    ),
    reconnectIntervalMs: parseIntSafe(
      env.TTLU_RECONNECT_INTERVAL_MS ?? env.RECONNECT_INTERVAL_MS,
      DEFAULT_CONFIG.reconnectIntervalMs,
      3000,
      300000
    ),
    debugEvents: parseBool(
      env.TTLU_DEBUG_EVENTS ?? env.DEBUG_EVENTS,
      DEFAULT_CONFIG.debugEvents
    ),
    autoRestartMonitoring: parseBool(
      env.TTLU_AUTO_RESTART_MONITORING ?? env.AUTO_RESTART_MONITORING,
      DEFAULT_CONFIG.autoRestartMonitoring
    ),
    monitoringStoppedByUser: false,
    liveAlertsEnabled: parseBool(
      env.TTLU_LIVE_ALERTS_ENABLED ?? env.LIVE_ALERTS_ENABLED,
      DEFAULT_CONFIG.liveAlertsEnabled
    ),
    liveUseMainCreators: parseBool(
      env.TTLU_LIVE_USE_MAIN_CREATORS ?? env.LIVE_USE_MAIN_CREATORS,
      DEFAULT_CONFIG.liveUseMainCreators
    ),
    liveUsernames,
    liveUseSeparateChannel: parseBool(
      env.TTLU_LIVE_USE_SEPARATE_CHANNEL,
      Boolean(
        normalizeDiscordChannelId(
          env.TTLU_LIVE_DISCORD_CHANNEL_ID || env.LIVE_DISCORD_CHANNEL_ID || ''
        ) ||
          Object.keys(liveInlineChannels).length > 0 ||
          Object.keys(liveExplicitOverrides).length > 0
      )
    ),
    liveDiscordChannelId: normalizeDiscordChannelId(
      env.TTLU_LIVE_DISCORD_CHANNEL_ID || env.LIVE_DISCORD_CHANNEL_ID || ''
    ),
    liveCreatorChannels: {
      ...liveInlineChannels,
      ...liveExplicitOverrides,
    },
    liveNameDisplayMode: VALID_NAME_DISPLAY_MODES.includes(
      (env.TTLU_LIVE_NAME_DISPLAY_MODE || '').trim().toLowerCase() as NameDisplayMode
    )
      ? ((env.TTLU_LIVE_NAME_DISPLAY_MODE || '').trim().toLowerCase() as NameDisplayMode)
      : DEFAULT_CONFIG.liveNameDisplayMode,
    liveCreatorNicknames: {},
    livePingContent:
      env.TTLU_LIVE_PING_CONTENT !== undefined
        ? env.TTLU_LIVE_PING_CONTENT
        : DEFAULT_CONFIG.livePingContent,
    liveEmbedTitle: env.TTLU_LIVE_EMBED_TITLE || DEFAULT_CONFIG.liveEmbedTitle,
    liveEmbedDescription: (
      env.TTLU_LIVE_EMBED_DESCRIPTION || DEFAULT_CONFIG.liveEmbedDescription
    ).replace(/\\n/g, '\n'),
    liveEmbedColor: normalizeHexColor(env.TTLU_LIVE_EMBED_COLOR, DEFAULT_CONFIG.liveEmbedColor),
    liveEmbedAuthorName:
      env.TTLU_LIVE_EMBED_AUTHOR_NAME !== undefined
        ? env.TTLU_LIVE_EMBED_AUTHOR_NAME
        : DEFAULT_CONFIG.liveEmbedAuthorName,
    liveEmbedFooterText:
      env.TTLU_LIVE_EMBED_FOOTER_TEXT !== undefined
        ? env.TTLU_LIVE_EMBED_FOOTER_TEXT
        : DEFAULT_CONFIG.liveEmbedFooterText,
    liveEmbedShowThumbnail: parseBool(
      env.TTLU_LIVE_EMBED_SHOW_THUMBNAIL,
      DEFAULT_CONFIG.liveEmbedShowThumbnail
    ),
    liveEmbedShowTimestamp: parseBool(
      env.TTLU_LIVE_EMBED_SHOW_TIMESTAMP,
      DEFAULT_CONFIG.liveEmbedShowTimestamp
    ),
    liveEmbedShowFields: parseBool(
      env.TTLU_LIVE_EMBED_SHOW_FIELDS,
      DEFAULT_CONFIG.liveEmbedShowFields
    ),
    liveEmbedFieldStatusLabel:
      env.TTLU_LIVE_EMBED_FIELD_STATUS_LABEL || DEFAULT_CONFIG.liveEmbedFieldStatusLabel,
    liveEmbedFieldStatusValue:
      env.TTLU_LIVE_EMBED_FIELD_STATUS_VALUE || DEFAULT_CONFIG.liveEmbedFieldStatusValue,
    liveEmbedFieldTitleLabel:
      env.TTLU_LIVE_EMBED_FIELD_TITLE_LABEL || DEFAULT_CONFIG.liveEmbedFieldTitleLabel,
    liveEmbedFieldTitleValue:
      env.TTLU_LIVE_EMBED_FIELD_TITLE_VALUE || DEFAULT_CONFIG.liveEmbedFieldTitleValue,
    liveEmbedFieldStreamLabel:
      env.TTLU_LIVE_EMBED_FIELD_STREAM_LABEL || DEFAULT_CONFIG.liveEmbedFieldStreamLabel,
    liveEmbedFieldStreamValue:
      env.TTLU_LIVE_EMBED_FIELD_STREAM_VALUE || DEFAULT_CONFIG.liveEmbedFieldStreamValue,
    liveEmbedBannerUrl: normalizeHttpUrl(env.TTLU_LIVE_EMBED_BANNER_URL || ''),
    liveEmbedUseStreamCover: parseBool(
      env.TTLU_LIVE_EMBED_USE_STREAM_COVER,
      DEFAULT_CONFIG.liveEmbedUseStreamCover
    ),
    liveAlertCooldownMinutes: parseIntSafe(
      env.TTLU_LIVE_ALERT_COOLDOWN_MINUTES,
      DEFAULT_CONFIG.liveAlertCooldownMinutes,
      0,
      720
    ),
  };

  const persistedPatch = loadPersistedPublicPatch();
  return persistedPatch ? mergeConfigPatch(baseConfig, persistedPatch) : baseConfig;
}

export function validateRuntimeConfig(
  config: TtluRuntimeConfig,
  {
    requireTikTok = true,
    requireDiscord = true,
    targetStreamer = null,
    channelMode = 'all',
  }: {
    requireTikTok?: boolean;
    requireDiscord?: boolean;
    targetStreamer?: string | null;
    channelMode?: 'levelup' | 'golive' | 'all';
  } = {}
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const mainUsers = parseTikTokUsernames(
    config.tiktokUsernames && config.tiktokUsernames.length > 0
      ? config.tiktokUsernames
      : config.tiktokUsername
  ).filter((u) => u.toLowerCase() !== 'your_tiktok_username_here');
  const liveUsers = getEffectiveLiveAlertUsernames(config);
  const allMonitored = getAllMonitoredUsernames(config).filter(
    (u) => u.toLowerCase() !== 'your_tiktok_username_here'
  );

  if (requireTikTok && allMonitored.length === 0) {
    errors.push(
      'Missing TIKTOK_USERNAMES: Provide one or more comma-separated TikTok creator handles (without the @ symbol).'
    );
  }

  if (requireDiscord) {
    if (!config.discordBotToken || config.discordBotToken.includes('YOUR_DISCORD_BOT_TOKEN')) {
      errors.push(
        'Missing TTLU_DISCORD_BOT_TOKEN: Add your dedicated TTLU Discord Bot token in server environment variables (separate from CakePing).'
      );
    }

    if (targetStreamer) {
      const resolvedId =
        channelMode === 'golive'
          ? resolveLiveChannelIdForStreamer(config, targetStreamer)
          : resolveChannelIdForStreamer(config, targetStreamer);
      if (!isValidDiscordChannelId(resolvedId)) {
        errors.push(
          channelMode === 'golive'
            ? `Invalid or missing Go-Live Discord Channel ID for @${targetStreamer}: Set a Go-Live channel or a valid default DISCORD_CHANNEL_ID.`
            : `Invalid or missing Discord Channel ID for @${targetStreamer}: Set a dedicated channel for @${targetStreamer} or a valid default DISCORD_CHANNEL_ID.`
        );
      }
    } else {
      const checkMain = channelMode === 'all' || channelMode === 'levelup';
      const checkLive = (channelMode === 'all' || channelMode === 'golive') && config.liveAlertsEnabled;

      if (checkMain && (config.hasConfiguredTiktokUsername || liveUsers.length === 0) && mainUsers.length > 0) {
        const missingCreators = mainUsers.filter(
          (u) => !isValidDiscordChannelId(resolveChannelIdForStreamer(config, u))
        );
        if (missingCreators.length > 0) {
          errors.push(
            `Missing or invalid Discord Channel ID for: ${missingCreators.map((u) => `@${u}`).join(', ')}. Set a default DISCORD_CHANNEL_ID or assign a valid 16–22 digit Channel ID per creator.`
          );
        }
      }

      if (checkLive && liveUsers.length > 0) {
        const missingLiveCreators = liveUsers.filter(
          (u) => !isValidDiscordChannelId(resolveLiveChannelIdForStreamer(config, u))
        );
        if (missingLiveCreators.length > 0) {
          errors.push(
            `Missing or invalid Go-Live Discord Channel ID for: ${missingLiveCreators.map((u) => `@${u}`).join(', ')}. Set a Go-Live Channel ID or default DISCORD_CHANNEL_ID.`
          );
        }
      }

      if (
        mainUsers.length === 0 &&
        liveUsers.length === 0 &&
        !isValidDiscordChannelId(config.discordChannelId) &&
        !isValidDiscordChannelId(config.liveDiscordChannelId)
      ) {
        errors.push(
          'Invalid or missing DISCORD_CHANNEL_ID: Right-click your target Discord channel with Developer Mode enabled and copy its numeric Channel ID.'
        );
      }
    }
  }

  if (!VALID_NAME_DISPLAY_MODES.includes(config.nameDisplayMode)) {
    errors.push(
      `Invalid NAME_DISPLAY_MODE "${config.nameDisplayMode}": Must be one of ${VALID_NAME_DISPLAY_MODES.join(', ')}.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function sanitizePublicConfig(config: TtluRuntimeConfig): TtluPublicConfig {
  const { discordBotToken, tiktokSignApiKey, ...safe } = config;
  return {
    ...safe,
    hasDiscordToken: Boolean(
      discordBotToken && !discordBotToken.includes('YOUR_DISCORD_BOT_TOKEN')
    ),
    hasSignApiKey: Boolean(tiktokSignApiKey),
  };
}

export function mergeConfigPatch(
  current: TtluRuntimeConfig,
  patch: Record<string, unknown>
): TtluRuntimeConfig {
  if (!patch || typeof patch !== 'object') return current;
  const next: TtluRuntimeConfig = {
    ...current,
    creatorChannels: { ...(current.creatorChannels || {}) },
    liveUsernames: [...(current.liveUsernames || [])],
    liveCreatorChannels: { ...(current.liveCreatorChannels || {}) },
    liveCreatorNicknames: { ...(current.liveCreatorNicknames || {}) },
  };

  if (Array.isArray(patch.tiktokUsernames) || typeof patch.tiktokUsernames === 'string') {
    const { usernames, inlineChannels } = parseTikTokUserEntries(patch.tiktokUsernames);
    if (usernames.length > 0) {
      next.tiktokUsernames = usernames;
      next.tiktokUsername = usernames[0];
      next.hasConfiguredTiktokUsername =
        typeof patch.hasConfiguredTiktokUsername === 'boolean'
          ? patch.hasConfiguredTiktokUsername
          : true;
      Object.assign(next.creatorChannels, inlineChannels);
    }
  } else if (typeof patch.tiktokUsername === 'string') {
    const { usernames, inlineChannels } = parseTikTokUserEntries(patch.tiktokUsername);
    if (usernames.length > 0) {
      next.tiktokUsernames = usernames;
      next.tiktokUsername = usernames[0];
      next.hasConfiguredTiktokUsername =
        typeof patch.hasConfiguredTiktokUsername === 'boolean'
          ? patch.hasConfiguredTiktokUsername
          : true;
      Object.assign(next.creatorChannels, inlineChannels);
    }
  }

  if (patch.creatorChannels && typeof patch.creatorChannels === 'object') {
    const cleanedOverrides: Record<string, string> = {};
    const activeKeys = new Set(next.tiktokUsernames.map((u) => u.toLowerCase()));
    for (const [rawUser, rawChannel] of Object.entries(
      patch.creatorChannels as Record<string, unknown>
    )) {
      const key = normalizeTikTokUsername(rawUser).toLowerCase();
      const channelId = normalizeDiscordChannelId(String(rawChannel || ''));
      if (key && channelId && (activeKeys.size === 0 || activeKeys.has(key))) {
        cleanedOverrides[key] = channelId;
      }
    }
    next.creatorChannels = cleanedOverrides;
  } else {
    const activeKeys = new Set(next.tiktokUsernames.map((u) => u.toLowerCase()));
    for (const key of Object.keys(next.creatorChannels)) {
      if (!activeKeys.has(key)) {
        delete next.creatorChannels[key];
      }
    }
  }

  if (typeof patch.discordChannelId === 'string') {
    next.discordChannelId = normalizeDiscordChannelId(patch.discordChannelId);
  }
  if (
    typeof patch.nameDisplayMode === 'string' &&
    VALID_NAME_DISPLAY_MODES.includes(patch.nameDisplayMode as NameDisplayMode)
  ) {
    next.nameDisplayMode = patch.nameDisplayMode as NameDisplayMode;
  }
  if (typeof patch.discordPingContent === 'string') {
    next.discordPingContent = patch.discordPingContent.slice(0, 1000);
  }
  if (typeof patch.embedTitle === 'string') {
    next.embedTitle = patch.embedTitle.slice(0, 256);
  }
  if (typeof patch.embedDescription === 'string') {
    next.embedDescription = patch.embedDescription.slice(0, 2000);
  }
  if (typeof patch.embedColor === 'string') {
    next.embedColor = normalizeHexColor(patch.embedColor, next.embedColor);
  }
  if (typeof patch.embedAuthorName === 'string') {
    next.embedAuthorName = patch.embedAuthorName.slice(0, 256);
  }
  if (typeof patch.embedFooterText === 'string') {
    next.embedFooterText = patch.embedFooterText.slice(0, 512);
  }
  if (typeof patch.embedShowThumbnail === 'boolean') {
    next.embedShowThumbnail = patch.embedShowThumbnail;
  }
  if (typeof patch.embedShowTimestamp === 'boolean') {
    next.embedShowTimestamp = patch.embedShowTimestamp;
  }
  if (typeof patch.embedShowFields === 'boolean') {
    next.embedShowFields = patch.embedShowFields;
  }
  if (typeof patch.embedFieldLevelLabel === 'string') {
    next.embedFieldLevelLabel = patch.embedFieldLevelLabel.slice(0, 128);
  }
  if (typeof patch.embedFieldLevelValue === 'string') {
    next.embedFieldLevelValue = patch.embedFieldLevelValue.slice(0, 512);
  }
  if (typeof patch.embedFieldViewerLabel === 'string') {
    next.embedFieldViewerLabel = patch.embedFieldViewerLabel.slice(0, 128);
  }
  if (typeof patch.embedFieldViewerValue === 'string') {
    next.embedFieldViewerValue = patch.embedFieldViewerValue.slice(0, 512);
  }
  if (typeof patch.embedFieldStreamLabel === 'string') {
    next.embedFieldStreamLabel = patch.embedFieldStreamLabel.slice(0, 128);
  }
  if (typeof patch.embedFieldStreamValue === 'string') {
    next.embedFieldStreamValue = patch.embedFieldStreamValue.slice(0, 512);
  }
  if (typeof patch.embedBannerUrl === 'string') {
    next.embedBannerUrl = patch.embedBannerUrl.trim()
      ? normalizeHttpUrl(patch.embedBannerUrl)
      : '';
  }
  if (patch.minNotifyLevel !== undefined) {
    next.minNotifyLevel = parseIntSafe(patch.minNotifyLevel, next.minNotifyLevel, 1, 100);
  }
  if (patch.dedupTtlSeconds !== undefined) {
    next.dedupTtlSeconds = parseIntSafe(patch.dedupTtlSeconds, next.dedupTtlSeconds, 5, 600);
  }
  if (patch.reconnectIntervalMs !== undefined) {
    next.reconnectIntervalMs = parseIntSafe(
      patch.reconnectIntervalMs,
      next.reconnectIntervalMs,
      3000,
      300000
    );
  }
  if (typeof patch.debugEvents === 'boolean') {
    next.debugEvents = patch.debugEvents;
  }

  // Auto-restart settings
  if (typeof patch.autoRestartMonitoring === 'boolean') {
    next.autoRestartMonitoring = patch.autoRestartMonitoring;
  }
  if (typeof patch.monitoringStoppedByUser === 'boolean') {
    next.monitoringStoppedByUser = patch.monitoringStoppedByUser;
  }

  // Go-Live notification settings
  if (typeof patch.liveAlertsEnabled === 'boolean') {
    next.liveAlertsEnabled = patch.liveAlertsEnabled;
  }
  if (typeof patch.liveUseMainCreators === 'boolean') {
    next.liveUseMainCreators = patch.liveUseMainCreators;
  }
  if (Array.isArray(patch.liveUsernames) || typeof patch.liveUsernames === 'string') {
    const { usernames, inlineChannels } = parseTikTokUserEntries(patch.liveUsernames);
    next.liveUsernames = usernames;
    Object.assign(next.liveCreatorChannels, inlineChannels);
    if (Object.keys(inlineChannels).length > 0 && patch.liveUseSeparateChannel === undefined) {
      next.liveUseSeparateChannel = true;
    }
  }
  if (typeof patch.liveUseSeparateChannel === 'boolean') {
    next.liveUseSeparateChannel = patch.liveUseSeparateChannel;
  }
  if (typeof patch.liveDiscordChannelId === 'string') {
    next.liveDiscordChannelId = normalizeDiscordChannelId(patch.liveDiscordChannelId);
    if (next.liveDiscordChannelId && patch.liveUseSeparateChannel === undefined) {
      next.liveUseSeparateChannel = true;
    }
  }
  if (patch.liveCreatorChannels && typeof patch.liveCreatorChannels === 'object') {
    const cleanedLiveOverrides: Record<string, string> = {};
    const validLiveKeys = new Set([
      ...next.tiktokUsernames.map((u) => u.toLowerCase()),
      ...next.liveUsernames.map((u) => u.toLowerCase()),
    ]);
    for (const [rawUser, rawChannel] of Object.entries(
      patch.liveCreatorChannels as Record<string, unknown>
    )) {
      const key = normalizeTikTokUsername(rawUser).toLowerCase();
      const channelId = normalizeDiscordChannelId(String(rawChannel || ''));
      if (key && channelId && (validLiveKeys.size === 0 || validLiveKeys.has(key))) {
        cleanedLiveOverrides[key] = channelId;
      }
    }
    next.liveCreatorChannels = cleanedLiveOverrides;
    if (Object.keys(cleanedLiveOverrides).length > 0 && patch.liveUseSeparateChannel === undefined) {
      next.liveUseSeparateChannel = true;
    }
  }
  if (
    typeof patch.liveNameDisplayMode === 'string' &&
    VALID_NAME_DISPLAY_MODES.includes(patch.liveNameDisplayMode as NameDisplayMode)
  ) {
    next.liveNameDisplayMode = patch.liveNameDisplayMode as NameDisplayMode;
  }
  if (patch.liveCreatorNicknames && typeof patch.liveCreatorNicknames === 'object') {
    const cleanedNicknames: Record<string, string> = {};
    const validLiveKeys = new Set([
      ...next.tiktokUsernames.map((u) => u.toLowerCase()),
      ...next.liveUsernames.map((u) => u.toLowerCase()),
    ]);
    for (const [rawUser, rawNick] of Object.entries(
      patch.liveCreatorNicknames as Record<string, unknown>
    )) {
      const key = normalizeTikTokUsername(rawUser).toLowerCase();
      const nick = String(rawNick || '').trim().slice(0, 80);
      if (key && nick && (validLiveKeys.size === 0 || validLiveKeys.has(key))) {
        cleanedNicknames[key] = nick;
      }
    }
    next.liveCreatorNicknames = cleanedNicknames;
  }
  if (typeof patch.livePingContent === 'string') {
    next.livePingContent = patch.livePingContent.slice(0, 1000);
  }
  if (typeof patch.liveEmbedTitle === 'string') {
    next.liveEmbedTitle = patch.liveEmbedTitle.slice(0, 256);
  }
  if (typeof patch.liveEmbedDescription === 'string') {
    next.liveEmbedDescription = patch.liveEmbedDescription.slice(0, 2000);
  }
  if (typeof patch.liveEmbedColor === 'string') {
    next.liveEmbedColor = normalizeHexColor(patch.liveEmbedColor, next.liveEmbedColor);
  }
  if (typeof patch.liveEmbedAuthorName === 'string') {
    next.liveEmbedAuthorName = patch.liveEmbedAuthorName.slice(0, 256);
  }
  if (typeof patch.liveEmbedFooterText === 'string') {
    next.liveEmbedFooterText = patch.liveEmbedFooterText.slice(0, 512);
  }
  if (typeof patch.liveEmbedShowThumbnail === 'boolean') {
    next.liveEmbedShowThumbnail = patch.liveEmbedShowThumbnail;
  }
  if (typeof patch.liveEmbedShowTimestamp === 'boolean') {
    next.liveEmbedShowTimestamp = patch.liveEmbedShowTimestamp;
  }
  if (typeof patch.liveEmbedShowFields === 'boolean') {
    next.liveEmbedShowFields = patch.liveEmbedShowFields;
  }
  if (typeof patch.liveEmbedFieldStatusLabel === 'string') {
    next.liveEmbedFieldStatusLabel = patch.liveEmbedFieldStatusLabel.slice(0, 128);
  }
  if (typeof patch.liveEmbedFieldStatusValue === 'string') {
    next.liveEmbedFieldStatusValue = patch.liveEmbedFieldStatusValue.slice(0, 512);
  }
  if (typeof patch.liveEmbedFieldTitleLabel === 'string') {
    next.liveEmbedFieldTitleLabel = patch.liveEmbedFieldTitleLabel.slice(0, 128);
  }
  if (typeof patch.liveEmbedFieldTitleValue === 'string') {
    next.liveEmbedFieldTitleValue = patch.liveEmbedFieldTitleValue.slice(0, 512);
  }
  if (typeof patch.liveEmbedFieldStreamLabel === 'string') {
    next.liveEmbedFieldStreamLabel = patch.liveEmbedFieldStreamLabel.slice(0, 128);
  }
  if (typeof patch.liveEmbedFieldStreamValue === 'string') {
    next.liveEmbedFieldStreamValue = patch.liveEmbedFieldStreamValue.slice(0, 512);
  }
  if (typeof patch.liveEmbedBannerUrl === 'string') {
    next.liveEmbedBannerUrl = patch.liveEmbedBannerUrl.trim()
      ? normalizeHttpUrl(patch.liveEmbedBannerUrl)
      : '';
  }
  if (typeof patch.liveEmbedUseStreamCover === 'boolean') {
    next.liveEmbedUseStreamCover = patch.liveEmbedUseStreamCover;
  }
  if (patch.liveAlertCooldownMinutes !== undefined) {
    next.liveAlertCooldownMinutes = parseIntSafe(
      patch.liveAlertCooldownMinutes,
      next.liveAlertCooldownMinutes,
      0,
      720
    );
  }

  return next;
}

function escapeEnvValue(val: unknown): string {
  const str = String(val ?? '')
    .replace(/\r?\n/g, '\\n')
    .replace(/"/g, '\\"');
  return `"${str}"`;
}

export function generateEnvFileContent(config: TtluPublicConfig): string {
  const usernames =
    Array.isArray(config.tiktokUsernames) && config.tiktokUsernames.length > 0
      ? config.tiktokUsernames
      : [config.tiktokUsername || 'creator_one'];
  const overridePairs = usernames
    .map((u) => {
      const ch = config.creatorChannels?.[u.toLowerCase()];
      return ch ? `${u}=${ch}` : null;
    })
    .filter(Boolean)
    .join(',');

  const liveOverridePairs = Object.entries(config.liveCreatorChannels || {})
    .map(([u, ch]) => (ch ? `${u}=${ch}` : null))
    .filter(Boolean)
    .join(',');

  return `# ==============================================================================
# TikTok Live Team Level-Up & Go-Live Discord Bot — Configuration (.env)
# ==============================================================================

# --- Core Connection Settings ---
# Comma-separated list of TikTok creator handles to monitor simultaneously (without @)
# You can also attach channels inline as "creator_one:111...,creator_two:222..."
TIKTOK_USERNAMES=${escapeEnvValue(usernames.join(','))}

# Discord Bot Token from https://discord.com/developers/applications
# NEVER share this token or commit your .env file to Git!
DISCORD_BOT_TOKEN="YOUR_DISCORD_BOT_TOKEN_HERE"

# Default Discord Channel ID (used for any creator without a dedicated channel override)
DISCORD_CHANNEL_ID=${escapeEnvValue(config.discordChannelId || '123456789012345678')}

# Optional: Route specific creators to separate Discord channels (format: "creator1=CHANNEL_ID,creator2=CHANNEL_ID")
# Leave blank ("") to post all creators to DISCORD_CHANNEL_ID.
DISCORD_CHANNEL_OVERRIDES=${escapeEnvValue(overridePairs)}

# Optional: EulerStream Sign API Key for high-concurrency or multi-stream monitoring
TIKTOK_SIGN_API_KEY=""

# Automatically restart monitoring when the server reboots
TTLU_AUTO_RESTART_MONITORING=${config.autoRestartMonitoring ? 'true' : 'false'}

# --- Viewer Name & Ping Customization ---
# Options: nickname | username | both | linked
NAME_DISPLAY_MODE=${escapeEnvValue(config.nameDisplayMode)}

# Optional plain-text message sent ABOVE the embed (triggers Discord pings like @here or <@&ROLE_ID>).
DISCORD_PING_CONTENT=${escapeEnvValue(config.discordPingContent)}

# --- Team Level-Up Discord Embed Customization ---
EMBED_TITLE=${escapeEnvValue(config.embedTitle)}
EMBED_DESCRIPTION=${escapeEnvValue(config.embedDescription)}
EMBED_COLOR=${escapeEnvValue(config.embedColor)}
EMBED_AUTHOR_NAME=${escapeEnvValue(config.embedAuthorName)}
EMBED_FOOTER_TEXT=${escapeEnvValue(config.embedFooterText)}
EMBED_SHOW_THUMBNAIL=${config.embedShowThumbnail ? 'true' : 'false'}
EMBED_SHOW_TIMESTAMP=${config.embedShowTimestamp ? 'true' : 'false'}
EMBED_SHOW_FIELDS=${config.embedShowFields ? 'true' : 'false'}
EMBED_FIELD_LEVEL_LABEL=${escapeEnvValue(config.embedFieldLevelLabel)}
EMBED_FIELD_LEVEL_VALUE=${escapeEnvValue(config.embedFieldLevelValue)}
EMBED_FIELD_VIEWER_LABEL=${escapeEnvValue(config.embedFieldViewerLabel)}
EMBED_FIELD_VIEWER_VALUE=${escapeEnvValue(config.embedFieldViewerValue)}
EMBED_FIELD_STREAM_LABEL=${escapeEnvValue(config.embedFieldStreamLabel)}
EMBED_FIELD_STREAM_VALUE=${escapeEnvValue(config.embedFieldStreamValue)}
EMBED_BANNER_URL=${escapeEnvValue(config.embedBannerUrl || '')}

# --- Go-Live Streamer Alert Settings ---
TTLU_LIVE_ALERTS_ENABLED=${config.liveAlertsEnabled ? 'true' : 'false'}
TTLU_LIVE_USE_MAIN_CREATORS=${config.liveUseMainCreators ? 'true' : 'false'}
TTLU_LIVE_USERNAMES=${escapeEnvValue((config.liveUsernames || []).join(','))}
TTLU_LIVE_USE_SEPARATE_CHANNEL=${config.liveUseSeparateChannel ? 'true' : 'false'}
TTLU_LIVE_DISCORD_CHANNEL_ID=${escapeEnvValue(config.liveDiscordChannelId || '')}
TTLU_LIVE_CHANNEL_OVERRIDES=${escapeEnvValue(liveOverridePairs)}
TTLU_LIVE_NAME_DISPLAY_MODE=${escapeEnvValue(config.liveNameDisplayMode)}
TTLU_LIVE_PING_CONTENT=${escapeEnvValue(config.livePingContent)}
TTLU_LIVE_EMBED_TITLE=${escapeEnvValue(config.liveEmbedTitle)}
TTLU_LIVE_EMBED_DESCRIPTION=${escapeEnvValue(config.liveEmbedDescription)}
TTLU_LIVE_EMBED_COLOR=${escapeEnvValue(config.liveEmbedColor)}
TTLU_LIVE_EMBED_AUTHOR_NAME=${escapeEnvValue(config.liveEmbedAuthorName)}
TTLU_LIVE_EMBED_FOOTER_TEXT=${escapeEnvValue(config.liveEmbedFooterText)}
TTLU_LIVE_EMBED_SHOW_THUMBNAIL=${config.liveEmbedShowThumbnail ? 'true' : 'false'}
TTLU_LIVE_EMBED_SHOW_TIMESTAMP=${config.liveEmbedShowTimestamp ? 'true' : 'false'}
TTLU_LIVE_EMBED_SHOW_FIELDS=${config.liveEmbedShowFields ? 'true' : 'false'}
TTLU_LIVE_EMBED_FIELD_STATUS_LABEL=${escapeEnvValue(config.liveEmbedFieldStatusLabel)}
TTLU_LIVE_EMBED_FIELD_STATUS_VALUE=${escapeEnvValue(config.liveEmbedFieldStatusValue)}
TTLU_LIVE_EMBED_FIELD_TITLE_LABEL=${escapeEnvValue(config.liveEmbedFieldTitleLabel)}
TTLU_LIVE_EMBED_FIELD_TITLE_VALUE=${escapeEnvValue(config.liveEmbedFieldTitleValue)}
TTLU_LIVE_EMBED_FIELD_STREAM_LABEL=${escapeEnvValue(config.liveEmbedFieldStreamLabel)}
TTLU_LIVE_EMBED_FIELD_STREAM_VALUE=${escapeEnvValue(config.liveEmbedFieldStreamValue)}
TTLU_LIVE_EMBED_BANNER_URL=${escapeEnvValue(config.liveEmbedBannerUrl || '')}
TTLU_LIVE_EMBED_USE_STREAM_COVER=${config.liveEmbedUseStreamCover ? 'true' : 'false'}
TTLU_LIVE_ALERT_COOLDOWN_MINUTES=${config.liveAlertCooldownMinutes}

# --- Detection, Anti-Spam & Debugging ---
MIN_NOTIFY_LEVEL=${config.minNotifyLevel}
DEDUP_TTL_SECONDS=${config.dedupTtlSeconds}
RECONNECT_INTERVAL_MS=${config.reconnectIntervalMs}
DEBUG_EVENTS=${config.debugEvents ? 'true' : 'false'}
`;
}
