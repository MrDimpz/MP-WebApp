import type { NameDisplayMode, PublicBotConfig, SampleViewer } from '../types';

export const PLACEHOLDER_DOCS = [
  { token: '{displayName}', desc: 'Resolved viewer name from NAME_DISPLAY_MODE' },
  { token: '{nickname}', desc: 'TikTok display nickname' },
  { token: '{username}', desc: 'TikTok handle without @' },
  { token: '{handle}', desc: 'TikTok handle with @' },
  { token: '{level}', desc: 'New Team Level reached' },
  { token: '{oldLevel}', desc: 'Previous level (or level - 1)' },
  { token: '{streamer}', desc: 'Monitored creator handle' },
  { token: '{streamUrl}', desc: 'Direct TikTok Live URL' },
  { token: '{profileUrl}', desc: 'Viewer TikTok profile URL' },
] as const;

export const SAMPLE_VIEWERS: SampleViewer[] = [
  {
    id: 'fancyfrog',
    label: 'Fancy Frog (Lv. 5)',
    nickname: 'Fancy Frog',
    username: 'fancyfrog99',
    level: 5,
    oldLevel: 4,
    avatarBg: '#10B981',
    initials: 'FF',
  },
  {
    id: 'identical',
    label: 'Identical Handle (Lv. 8)',
    nickname: 'skylar_beats',
    username: 'skylar_beats',
    level: 8,
    oldLevel: 7,
    avatarBg: '#6366F1',
    initials: 'SB',
  },
  {
    id: 'empty_nick',
    label: 'No Nickname (Lv. 10)',
    nickname: '',
    username: 'cobalt_drift',
    level: 10,
    oldLevel: 9,
    avatarBg: '#0EA5E9',
    initials: 'CD',
  },
  {
    id: 'vip_member',
    label: 'Luna VIP (Lv. 15)',
    nickname: 'Luna ✨',
    username: 'luna_vibes',
    level: 15,
    oldLevel: 14,
    avatarBg: '#E11D48',
    initials: 'LV',
  },
];

function cleanUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '')
    .split(/[/?#]/)[0]
    .trim();
}

function escapeMarkdownLinkLabel(text: string): string {
  return text.replace(/[\[\]()]/g, '\\$&');
}

export function resolveDisplayName(
  viewer: { nickname: string; username: string },
  mode: NameDisplayMode
): string {
  const username = cleanUsername(viewer.username) || 'unknown_viewer';
  const nickname = String(viewer.nickname || '').trim();
  const handle = `@${username}`;
  const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(username)}`;

  if (mode === 'username') return handle;
  if (mode === 'nickname') return nickname || handle;

  const isIdentical =
    Boolean(nickname) &&
    nickname.replace(/^@+/, '').toLowerCase() === username.toLowerCase();

  const bothLabel = !nickname
    ? handle
    : isIdentical
      ? nickname
      : `${nickname} (${handle})`;

  if (mode === 'linked') {
    return `[${escapeMarkdownLinkLabel(bothLabel)}](${profileUrl})`;
  }

  return bothLabel;
}

export interface TemplateContext {
  displayName: string;
  plainDisplayName: string;
  nickname: string;
  username: string;
  handle: string;
  level: string;
  oldLevel: string;
  streamer: string;
  streamUrl: string;
  profileUrl: string;
}

export function buildTemplateContext(
  viewer: { nickname: string; username: string; level: number; oldLevel: number },
  config: PublicBotConfig,
  streamerOverride?: string
): TemplateContext {
  const username = cleanUsername(viewer.username) || 'viewer';
  const nickname = String(viewer.nickname || '').trim() || username;
  const handle = `@${username}`;
  const streamer =
    cleanUsername(streamerOverride || config.tiktokUsernames?.[0] || config.tiktokUsername) ||
    'creator_live';
  const level = Math.max(1, Number(viewer.level) || 1);
  const oldLevel = Math.max(0, Number(viewer.oldLevel ?? level - 1));
  const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(username)}`;
  const streamUrl = `https://www.tiktok.com/@${encodeURIComponent(streamer)}/live`;
  const displayName = resolveDisplayName({ nickname: viewer.nickname, username }, config.nameDisplayMode);
  const plainDisplayName =
    config.nameDisplayMode === 'linked'
      ? resolveDisplayName({ nickname: viewer.nickname, username }, 'both')
      : displayName;

  return {
    displayName,
    plainDisplayName,
    nickname,
    username,
    handle,
    level: String(level),
    oldLevel: String(oldLevel),
    streamer,
    streamUrl,
    profileUrl,
  };
}

export function formatTemplate(
  template: string,
  ctx: TemplateContext,
  options: { plainDisplayName?: boolean } = {}
): string {
  if (!template) return '';
  const lookup: Record<string, string> = {
    displayName: options.plainDisplayName ? ctx.plainDisplayName : ctx.displayName,
    nickname: ctx.nickname,
    username: ctx.username,
    handle: ctx.handle,
    level: ctx.level,
    oldLevel: ctx.oldLevel,
    streamer: ctx.streamer,
    streamUrl: ctx.streamUrl,
    profileUrl: ctx.profileUrl,
  };

  return template.replace(
    /\{(displayName|nickname|username|handle|level|oldLevel|streamer|streamUrl|profileUrl)\}/g,
    (match, key) => (lookup[key] !== undefined ? lookup[key] : match)
  );
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface RenderedEmbedPreview {
  content: string;
  context: TemplateContext;
  authorName: string;
  title: string;
  url: string;
  description: string;
  colorHex: string;
  fields: Array<{ name: string; value: string }>;
  showThumbnail: boolean;
  bannerUrl: string;
  footerText: string;
  showTimestamp: boolean;
}

export function buildDiscordPreview(
  viewer: { nickname: string; username: string; level: number; oldLevel: number },
  config: PublicBotConfig,
  streamerOverride?: string
): RenderedEmbedPreview {
  const ctx = buildTemplateContext(viewer, config, streamerOverride);
  const content = formatTemplate(config.discordPingContent || '', ctx, {
    plainDisplayName: true,
  }).trim();

  const fields: Array<{ name: string; value: string }> = [];
  if (config.embedShowFields) {
    const f1Name = formatTemplate(config.embedFieldLevelLabel, ctx, { plainDisplayName: true });
    const f1Val = formatTemplate(config.embedFieldLevelValue, ctx);
    if (f1Name && f1Val) fields.push({ name: f1Name, value: f1Val });

    const f2Name = formatTemplate(config.embedFieldViewerLabel, ctx, { plainDisplayName: true });
    const f2Val = formatTemplate(config.embedFieldViewerValue, ctx);
    if (f2Name && f2Val) fields.push({ name: f2Name, value: f2Val });

    const f3Name = formatTemplate(config.embedFieldStreamLabel, ctx, { plainDisplayName: true });
    const f3Val = formatTemplate(config.embedFieldStreamValue, ctx);
    if (f3Name && f3Val) fields.push({ name: f3Name, value: f3Val });
  }

  return {
    content,
    context: ctx,
    authorName: formatTemplate(config.embedAuthorName, ctx, { plainDisplayName: true }),
    title: formatTemplate(config.embedTitle, ctx, { plainDisplayName: true }),
    url: ctx.streamUrl,
    description: formatTemplate(config.embedDescription, ctx),
    colorHex: /^#[0-9A-Fa-f]{6}$/.test(config.embedColor) ? config.embedColor : '#FE2C55',
    fields,
    showThumbnail: config.embedShowThumbnail,
    bannerUrl: isSafeHttpUrl(config.embedBannerUrl) ? config.embedBannerUrl : '',
    footerText: formatTemplate(config.embedFooterText, ctx, { plainDisplayName: true }),
    showTimestamp: config.embedShowTimestamp,
  };
}

export const LIVE_PLACEHOLDER_DOCS = [
  { token: '{streamerName}', desc: 'Formatted creator name from Creator Name Display Format' },
  { token: '{nickname}', desc: 'Creator TikTok display nickname' },
  { token: '{streamer}', desc: 'TikTok creator handle without @' },
  { token: '{handle}', desc: 'TikTok creator handle with @' },
  { token: '{streamTitle}', desc: 'Live stream title from TikTok' },
  { token: '{streamUrl}', desc: 'Direct TikTok Live URL' },
  { token: '{profileUrl}', desc: 'Creator TikTok profile URL' },
  { token: '{viewerCount}', desc: 'Current live viewer count' },
  { token: '{roomId}', desc: 'TikTok Live Room ID' },
] as const;

export interface LiveTemplateContext {
  streamer: string;
  streamerName: string;
  plainStreamerName: string;
  displayName: string;
  nickname: string;
  username: string;
  handle: string;
  streamTitle: string;
  streamUrl: string;
  profileUrl: string;
  viewerCount: string;
  roomId: string;
}

export interface RenderedLiveEmbedPreview {
  content: string;
  context: LiveTemplateContext;
  authorName: string;
  title: string;
  url: string;
  description: string;
  colorHex: string;
  fields: Array<{ name: string; value: string }>;
  showThumbnail: boolean;
  bannerUrl: string;
  footerText: string;
  showTimestamp: boolean;
}

export function formatLiveTemplate(
  template: string,
  ctx: LiveTemplateContext,
  options: { plainStreamerName?: boolean } = {}
): string {
  if (!template) return '';
  const resolvedName = options.plainStreamerName ? ctx.plainStreamerName : ctx.streamerName;
  const lookup: Record<string, string> = {
    streamer: ctx.streamer,
    streamerName: resolvedName,
    displayName: resolvedName,
    nickname: ctx.nickname,
    username: ctx.username,
    handle: ctx.handle,
    streamTitle: ctx.streamTitle,
    streamUrl: ctx.streamUrl,
    profileUrl: ctx.profileUrl,
    viewerCount: ctx.viewerCount,
    roomId: ctx.roomId,
  };
  return template.replace(
    /\{(streamer|streamerName|displayName|nickname|username|handle|streamTitle|streamUrl|profileUrl|viewerCount|roomId)\}/g,
    (match, key) => (lookup[key] !== undefined ? lookup[key] : match)
  );
}

export function buildLiveDiscordPreview(
  sample: {
    streamer: string;
    streamerNickname?: string;
    streamTitle?: string;
    viewerCount?: number;
    roomId?: string;
  },
  config: PublicBotConfig
): RenderedLiveEmbedPreview {
  const streamer = cleanUsername(sample.streamer) || 'creator_live';
  const configuredNick = String(config.liveCreatorNicknames?.[streamer.toLowerCase()] || '').trim();
  const rawNick = configuredNick || (sample.streamerNickname || '').trim();
  const nickname = rawNick || streamer;
  const displayMode = config.liveNameDisplayMode || 'both';
  const streamerName = resolveDisplayName({ nickname: rawNick, username: streamer }, displayMode);
  const plainStreamerName =
    displayMode === 'linked'
      ? resolveDisplayName({ nickname: rawNick, username: streamer }, 'both')
      : streamerName;

  const ctx: LiveTemplateContext = {
    streamer,
    streamerName,
    plainStreamerName,
    displayName: streamerName,
    nickname,
    username: streamer,
    handle: `@${streamer}`,
    streamTitle: (sample.streamTitle || '').trim() || 'Chill stream & team hangout! Come say hi ✨',
    streamUrl: `https://www.tiktok.com/@${encodeURIComponent(streamer)}/live`,
    profileUrl: `https://www.tiktok.com/@${encodeURIComponent(streamer)}`,
    viewerCount:
      typeof sample.viewerCount === 'number' && Number.isFinite(sample.viewerCount)
        ? sample.viewerCount.toLocaleString('en-US')
        : 'Live',
    roomId: sample.roomId || '749201948512',
  };

  const content = formatLiveTemplate(config.livePingContent || '', ctx, {
    plainStreamerName: true,
  }).trim();
  const fields: Array<{ name: string; value: string }> = [];
  if (config.liveEmbedShowFields) {
    const f1Name = formatLiveTemplate(config.liveEmbedFieldStatusLabel, ctx, {
      plainStreamerName: true,
    });
    const f1Val = formatLiveTemplate(config.liveEmbedFieldStatusValue, ctx);
    if (f1Name && f1Val) fields.push({ name: f1Name, value: f1Val });

    const f2Name = formatLiveTemplate(config.liveEmbedFieldTitleLabel, ctx, {
      plainStreamerName: true,
    });
    const f2Val = formatLiveTemplate(config.liveEmbedFieldTitleValue, ctx);
    if (f2Name && f2Val) fields.push({ name: f2Name, value: f2Val });

    const f3Name = formatLiveTemplate(config.liveEmbedFieldStreamLabel, ctx, {
      plainStreamerName: true,
    });
    const f3Val = formatLiveTemplate(config.liveEmbedFieldStreamValue, ctx);
    if (f3Name && f3Val) fields.push({ name: f3Name, value: f3Val });
  }

  return {
    content,
    context: ctx,
    authorName: formatLiveTemplate(config.liveEmbedAuthorName, ctx, { plainStreamerName: true }),
    title: formatLiveTemplate(config.liveEmbedTitle, ctx, { plainStreamerName: true }),
    url: ctx.streamUrl,
    description: formatLiveTemplate(config.liveEmbedDescription, ctx),
    colorHex: /^#[0-9A-Fa-f]{6}$/.test(config.liveEmbedColor) ? config.liveEmbedColor : '#FE2C55',
    fields,
    showThumbnail: config.liveEmbedShowThumbnail,
    bannerUrl: isSafeHttpUrl(config.liveEmbedBannerUrl) ? config.liveEmbedBannerUrl : '',
    footerText: formatLiveTemplate(config.liveEmbedFooterText, ctx, { plainStreamerName: true }),
    showTimestamp: config.liveEmbedShowTimestamp,
  };
}

