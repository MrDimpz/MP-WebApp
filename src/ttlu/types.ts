export type NameDisplayMode = 'nickname' | 'username' | 'both' | 'linked';

export interface PublicBotConfig {
  tiktokUsernames: string[];
  tiktokUsername: string;
  hasConfiguredTiktokUsername: boolean;
  discordChannelId: string;
  creatorChannels: Record<string, string>;
  hasDiscordToken: boolean;
  hasSignApiKey: boolean;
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

export interface DiscordChannelSummary {
  id: string;
  name: string;
  guildName: string | null;
}

export interface DiscordStatus {
  connected: boolean;
  botTag: string | null;
  channelName: string | null;
  guildName: string | null;
  clientId?: string | null;
  inviteUrl?: string | null;
  channels?: DiscordChannelSummary[];
}

export interface TikTokStreamStatus {
  running: boolean;
  state: 'disconnected' | 'connecting' | 'connected' | 'waiting_live' | 'error';
  username: string | null;
  roomId: string | null;
  streamTitle?: string | null;
  lastLiveAt?: string | null;
  lastError: string | null;
}

export interface TikTokStatus {
  running: boolean;
  state: 'disconnected' | 'connecting' | 'connected' | 'waiting_live' | 'error';
  username: string | null;
  usernames: string[];
  connectedCount: number;
  totalCount: number;
  roomId: string | null;
  lastError: string | null;
  streams: TikTokStreamStatus[];
}

export interface BotStats {
  eventsScanned: number;
  levelUpsDetected: number;
  duplicatesBlocked: number;
  suppressedByMinLevel: number;
  alertsSent: number;
  liveAlertsSent?: number;
  trackedUsersCount: number;
  activeDedupCount: number;
}

export interface TrackedUser {
  userId: string;
  streamer: string;
  level: number;
  username: string;
  nickname: string;
  updatedAt: number;
}

export interface DedupEntry {
  key: string;
  streamer: string;
  username: string;
  level: number;
  remainingSeconds: number;
  expiresAt: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error' | 'debug' | 'alert';
  source: 'system' | 'tiktok' | 'discord' | 'detector' | 'simulator';
  message: string;
  meta?: Record<string, unknown> | null;
}

export interface AnnouncedLiveRoomRecord {
  roomId: string;
  announcedAt: number;
  streamTitle?: string;
}

export interface AutoRestartStatus {
  enabled: boolean;
  state: 'idle' | 'scheduled' | 'restarted' | 'skipped' | 'failed';
  lastAttemptAt: string | null;
  message: string | null;
}

export interface BotSnapshot {
  config: PublicBotConfig;
  discord: DiscordStatus;
  tiktok: TikTokStatus;
  stats: BotStats;
  trackedUsers: TrackedUser[];
  activeDedup: DedupEntry[];
  lastAlert: {
    event: SampleViewer & { streamer: string; sourceLayer?: string; detectedAt?: string };
    dispatchedToDiscord: boolean;
    simulated?: boolean;
    messageId?: string;
    channelName?: string;
  } | null;
  lastLiveAlert?: {
    event: {
      streamer: string;
      streamerNickname?: string;
      streamTitle?: string;
      roomId?: string | null;
      viewerCount?: number | null;
      detectedAt?: string;
    };
    targetChannelId: string;
    dispatchedToDiscord: boolean;
    simulated?: boolean;
    messageId?: string;
    channelName?: string | null;
  } | null;
  announcedLiveRooms?: Record<string, AnnouncedLiveRoomRecord>;
  autoRestart?: AutoRestartStatus;
  logs: LogEntry[];
  storage?: {
    mode: 'mysql' | 'file-fallback';
    savedAt: number | null;
  };
}

export interface SampleViewer {
  id: string;
  label: string;
  nickname: string;
  username: string;
  level: number;
  oldLevel: number;
  avatarBg: string;
  initials: string;
}

export interface LocalFilesInfo {
  startBat: string;
  envExample: string;
  generatedEnv: string;
  cliCommands: {
    startBot: string;
    npmBot: string;
    testAlert: string;
    testAlertCli: string;
    testAlertDry: string;
  };
}
