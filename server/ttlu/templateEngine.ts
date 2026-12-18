import { EmbedBuilder } from 'discord.js';
import {
  normalizeHexColor,
  normalizeHttpUrl,
  normalizeTikTokUsername,
  type NameDisplayMode,
  type TtluRuntimeConfig,
} from './config.ts';

function escapeMarkdownLinkLabel(text: unknown): string {
  return String(text || '').replace(/[\[\]()]/g, '\\$&');
}

export function resolveDisplayName(
  { nickname = '', username = '' }: { nickname?: string; username?: string },
  mode: NameDisplayMode | string = 'both'
): string {
  const cleanUsername = normalizeTikTokUsername(username) || 'unknown_viewer';
  const cleanNickname = String(nickname || '').trim();
  const handle = `@${cleanUsername}`;
  const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}`;
  const normalizedMode = String(mode || 'both').trim().toLowerCase();

  if (normalizedMode === 'username') {
    return handle;
  }
  if (normalizedMode === 'nickname') {
    return cleanNickname || handle;
  }

  const isIdentical =
    Boolean(cleanNickname) &&
    cleanNickname.replace(/^@+/, '').toLowerCase() === cleanUsername.toLowerCase();
  const bothLabel = !cleanNickname
    ? handle
    : isIdentical
      ? cleanNickname
      : `${cleanNickname} (${handle})`;

  if (normalizedMode === 'linked') {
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
  eventData: {
    username?: string;
    uniqueId?: string;
    nickname?: string;
    streamer?: string;
    level?: number;
    oldLevel?: number;
  },
  config: Pick<TtluRuntimeConfig, 'tiktokUsername' | 'nameDisplayMode'>
): TemplateContext {
  const username = normalizeTikTokUsername(eventData.username || eventData.uniqueId || 'viewer');
  const nickname = String(eventData.nickname || '').trim() || username;
  const handle = `@${username}`;
  const streamer = normalizeTikTokUsername(
    eventData.streamer || config.tiktokUsername || 'creator'
  );
  const level = Math.max(1, Number(eventData.level) || 1);
  const oldLevel =
    eventData.oldLevel !== undefined && eventData.oldLevel !== null
      ? Math.max(0, Number(eventData.oldLevel))
      : Math.max(0, level - 1);
  const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(username)}`;
  const streamUrl = `https://www.tiktok.com/@${encodeURIComponent(streamer)}/live`;
  const displayName = resolveDisplayName({ nickname, username }, config.nameDisplayMode);
  const plainDisplayName =
    config.nameDisplayMode === 'linked'
      ? resolveDisplayName({ nickname, username }, 'both')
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
  data: TemplateContext,
  { plainDisplayName = false } = {}
): string {
  if (!template || typeof template !== 'string') return '';
  const lookup: Record<string, string> = {
    displayName: plainDisplayName && data.plainDisplayName ? data.plainDisplayName : data.displayName,
    nickname: data.nickname,
    username: data.username,
    handle: data.handle,
    level: data.level,
    oldLevel: data.oldLevel,
    streamer: data.streamer,
    streamUrl: data.streamUrl,
    profileUrl: data.profileUrl,
  };
  return template.replace(
    /\{(displayName|nickname|username|handle|level|oldLevel|streamer|streamUrl|profileUrl)\}/g,
    (match, key: string) => (lookup[key] !== undefined ? String(lookup[key]) : match)
  );
}

function clamp(str: string, maxLen: number): string {
  if (!str) return '';
  return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
}

export function buildDiscordMessagePayload(
  eventData: {
    username?: string;
    uniqueId?: string;
    nickname?: string;
    avatarUrl?: string;
    streamer?: string;
    level?: number;
    oldLevel?: number;
  },
  config: TtluRuntimeConfig
) {
  const ctx = buildTemplateContext(eventData, config);
  const rawContent = (config.discordPingContent || '').trim();
  const content = rawContent
    ? clamp(formatTemplate(rawContent, ctx, { plainDisplayName: true }), 2000)
    : undefined;

  const title = clamp(
    formatTemplate(config.embedTitle || '', ctx, { plainDisplayName: true }),
    256
  );
  const description = clamp(formatTemplate(config.embedDescription || '', ctx), 4096);
  const authorName = clamp(
    formatTemplate(config.embedAuthorName || '', ctx, { plainDisplayName: true }),
    256
  );
  const footerText = clamp(
    formatTemplate(config.embedFooterText || '', ctx, { plainDisplayName: true }),
    2048
  );

  const colorHex = normalizeHexColor(config.embedColor, '#FE2C55');
  const colorInt = Number.parseInt(colorHex.slice(1), 16);

  const fields: Array<{ name: string; value: string; inline: boolean }> = [];
  if (config.embedShowFields) {
    const levelLabel = clamp(
      formatTemplate(config.embedFieldLevelLabel || 'Team Level', ctx, { plainDisplayName: true }),
      256
    );
    const levelValue = clamp(
      formatTemplate(config.embedFieldLevelValue || 'Level {oldLevel} → **Level {level}**', ctx),
      1024
    );
    if (levelLabel && levelValue) {
      fields.push({ name: levelLabel, value: levelValue, inline: true });
    }

    const viewerLabel = clamp(
      formatTemplate(config.embedFieldViewerLabel || 'Member', ctx, { plainDisplayName: true }),
      256
    );
    const viewerValue = clamp(
      formatTemplate(config.embedFieldViewerValue || '{displayName}', ctx),
      1024
    );
    if (viewerLabel && viewerValue) {
      fields.push({ name: viewerLabel, value: viewerValue, inline: true });
    }

    const streamLabel = clamp(
      formatTemplate(config.embedFieldStreamLabel || 'Live Stream', ctx, {
        plainDisplayName: true,
      }),
      256
    );
    const streamValue = clamp(
      formatTemplate(
        config.embedFieldStreamValue || '[Watch @{streamer} Live]({streamUrl})',
        ctx
      ),
      1024
    );
    if (streamLabel && streamValue) {
      fields.push({ name: streamLabel, value: streamValue, inline: true });
    }
  }

  const thumbnailUrl =
    config.embedShowThumbnail && eventData.avatarUrl
      ? normalizeHttpUrl(eventData.avatarUrl)
      : '';
  const bannerUrl = config.embedBannerUrl ? normalizeHttpUrl(config.embedBannerUrl) : '';
  const timestamp = config.embedShowTimestamp ? new Date().toISOString() : null;

  return {
    content,
    context: ctx,
    embed: {
      title,
      url: ctx.streamUrl,
      description,
      colorHex,
      colorInt,
      author: authorName ? { name: authorName, url: ctx.streamUrl } : null,
      fields,
      thumbnailUrl,
      bannerUrl,
      footerText,
      timestamp,
    },
  };
}

export function createDiscordJsMessage(
  eventData: {
    username?: string;
    uniqueId?: string;
    nickname?: string;
    avatarUrl?: string;
    streamer?: string;
    level?: number;
    oldLevel?: number;
  },
  config: TtluRuntimeConfig
) {
  const payload = buildDiscordMessagePayload(eventData, config);
  const { embed: e } = payload;

  const builder = new EmbedBuilder().setColor(e.colorInt);
  if (e.author?.name) {
    builder.setAuthor({ name: e.author.name, url: e.author.url });
  }
  if (e.title) {
    builder.setTitle(e.title);
    if (e.url) {
      builder.setURL(e.url);
    }
  }
  if (e.description) {
    builder.setDescription(e.description);
  }
  if (e.fields.length > 0) {
    builder.addFields(e.fields);
  }
  if (e.thumbnailUrl) {
    builder.setThumbnail(e.thumbnailUrl);
  }
  if (e.bannerUrl) {
    builder.setImage(e.bannerUrl);
  }
  if (e.footerText) {
    builder.setFooter({ text: e.footerText });
  }
  if (e.timestamp) {
    builder.setTimestamp(new Date(e.timestamp));
  }

  return {
    payload,
    messageOptions: {
      ...(payload.content ? { content: payload.content } : {}),
      embeds: [builder],
    },
  };
}

export interface LiveAlertEventData {
  streamer: string;
  streamerNickname?: string;
  streamTitle?: string;
  avatarUrl?: string;
  coverUrl?: string;
  roomId?: string | null;
  viewerCount?: number | null;
  detectedAt?: string;
}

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

export function buildLiveTemplateContext(
  eventData: LiveAlertEventData,
  config: Pick<
    TtluRuntimeConfig,
    'tiktokUsername' | 'liveNameDisplayMode' | 'liveCreatorNicknames'
  >
): LiveTemplateContext {
  const streamer =
    normalizeTikTokUsername(eventData.streamer || config.tiktokUsername || 'creator') || 'creator';
  const configuredNick = String(config.liveCreatorNicknames?.[streamer.toLowerCase()] || '').trim();
  const eventNick = String(eventData.streamerNickname || '').trim();
  const rawNick = configuredNick || eventNick;
  const nickname = rawNick || streamer;
  const handle = `@${streamer}`;
  const displayMode = config.liveNameDisplayMode || 'both';
  const streamerName = resolveDisplayName({ nickname: rawNick, username: streamer }, displayMode);
  const plainStreamerName =
    displayMode === 'linked'
      ? resolveDisplayName({ nickname: rawNick, username: streamer }, 'both')
      : streamerName;
  const streamTitle = String(eventData.streamTitle || '').trim() || `Live on TikTok!`;
  const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(streamer)}`;
  const streamUrl = `https://www.tiktok.com/@${encodeURIComponent(streamer)}/live`;
  const viewerCount =
    typeof eventData.viewerCount === 'number' && Number.isFinite(eventData.viewerCount) && eventData.viewerCount >= 0
      ? eventData.viewerCount.toLocaleString('en-US')
      : 'Live';
  const roomId = eventData.roomId ? String(eventData.roomId) : '';

  return {
    streamer,
    streamerName,
    plainStreamerName,
    displayName: streamerName,
    nickname,
    username: streamer,
    handle,
    streamTitle,
    streamUrl,
    profileUrl,
    viewerCount,
    roomId,
  };
}

export function formatLiveTemplate(
  template: string,
  data: LiveTemplateContext,
  { plainStreamerName = false } = {}
): string {
  if (!template || typeof template !== 'string') return '';
  const resolvedName =
    plainStreamerName && data.plainStreamerName ? data.plainStreamerName : data.streamerName;
  const lookup: Record<string, string> = {
    streamer: data.streamer,
    streamerName: resolvedName,
    displayName: resolvedName,
    nickname: data.nickname,
    username: data.username,
    handle: data.handle,
    streamTitle: data.streamTitle,
    streamUrl: data.streamUrl,
    profileUrl: data.profileUrl,
    viewerCount: data.viewerCount,
    roomId: data.roomId,
  };
  return template.replace(
    /\{(streamer|streamerName|displayName|nickname|username|handle|streamTitle|streamUrl|profileUrl|viewerCount|roomId)\}/g,
    (match, key: string) => (lookup[key] !== undefined ? String(lookup[key]) : match)
  );
}

export function buildLiveAlertMessagePayload(
  eventData: LiveAlertEventData,
  config: TtluRuntimeConfig
) {
  const ctx = buildLiveTemplateContext(eventData, config);
  const rawContent = (config.livePingContent || '').trim();
  const content = rawContent
    ? clamp(formatLiveTemplate(rawContent, ctx, { plainStreamerName: true }), 2000)
    : undefined;

  const title = clamp(
    formatLiveTemplate(config.liveEmbedTitle || '', ctx, { plainStreamerName: true }),
    256
  );
  const description = clamp(formatLiveTemplate(config.liveEmbedDescription || '', ctx), 4096);
  const authorName = clamp(
    formatLiveTemplate(config.liveEmbedAuthorName || '', ctx, { plainStreamerName: true }),
    256
  );
  const footerText = clamp(
    formatLiveTemplate(config.liveEmbedFooterText || '', ctx, { plainStreamerName: true }),
    2048
  );

  const colorHex = normalizeHexColor(config.liveEmbedColor, '#FE2C55');
  const colorInt = Number.parseInt(colorHex.slice(1), 16);

  const fields: Array<{ name: string; value: string; inline: boolean }> = [];
  if (config.liveEmbedShowFields) {
    const statusLabel = clamp(
      formatLiveTemplate(config.liveEmbedFieldStatusLabel || 'Status', ctx, {
        plainStreamerName: true,
      }),
      256
    );
    const statusValue = clamp(
      formatLiveTemplate(config.liveEmbedFieldStatusValue || '🔴 **LIVE NOW**', ctx),
      1024
    );
    if (statusLabel && statusValue) {
      fields.push({ name: statusLabel, value: statusValue, inline: true });
    }

    const titleLabel = clamp(
      formatLiveTemplate(config.liveEmbedFieldTitleLabel || 'Stream Title', ctx, {
        plainStreamerName: true,
      }),
      256
    );
    const titleValue = clamp(
      formatLiveTemplate(config.liveEmbedFieldTitleValue || '{streamTitle}', ctx),
      1024
    );
    if (titleLabel && titleValue) {
      fields.push({ name: titleLabel, value: titleValue, inline: true });
    }

    const streamLabel = clamp(
      formatLiveTemplate(config.liveEmbedFieldStreamLabel || 'Live Stream', ctx, {
        plainStreamerName: true,
      }),
      256
    );
    const streamValue = clamp(
      formatLiveTemplate(
        config.liveEmbedFieldStreamValue || '[Watch @{streamer} Live]({streamUrl})',
        ctx
      ),
      1024
    );
    if (streamLabel && streamValue) {
      fields.push({ name: streamLabel, value: streamValue, inline: true });
    }
  }

  const thumbnailUrl =
    config.liveEmbedShowThumbnail && eventData.avatarUrl
      ? normalizeHttpUrl(eventData.avatarUrl)
      : '';
  const customBanner = config.liveEmbedBannerUrl ? normalizeHttpUrl(config.liveEmbedBannerUrl) : '';
  const coverBanner =
    !customBanner && config.liveEmbedUseStreamCover && eventData.coverUrl
      ? normalizeHttpUrl(eventData.coverUrl)
      : '';
  const bannerUrl = customBanner || coverBanner;
  const timestamp = config.liveEmbedShowTimestamp ? new Date().toISOString() : null;

  return {
    content,
    context: ctx,
    embed: {
      title,
      url: ctx.streamUrl,
      description,
      colorHex,
      colorInt,
      author: authorName ? { name: authorName, url: ctx.streamUrl } : null,
      fields,
      thumbnailUrl,
      bannerUrl,
      footerText,
      timestamp,
    },
  };
}

export function createDiscordJsLiveMessage(
  eventData: LiveAlertEventData,
  config: TtluRuntimeConfig
) {
  const payload = buildLiveAlertMessagePayload(eventData, config);
  const { embed: e } = payload;

  const builder = new EmbedBuilder().setColor(e.colorInt);
  if (e.author?.name) {
    builder.setAuthor({ name: e.author.name, url: e.author.url });
  }
  if (e.title) {
    builder.setTitle(e.title);
    if (e.url) {
      builder.setURL(e.url);
    }
  }
  if (e.description) {
    builder.setDescription(e.description);
  }
  if (e.fields.length > 0) {
    builder.addFields(e.fields);
  }
  if (e.thumbnailUrl) {
    builder.setThumbnail(e.thumbnailUrl);
  }
  if (e.bannerUrl) {
    builder.setImage(e.bannerUrl);
  }
  if (e.footerText) {
    builder.setFooter({ text: e.footerText });
  }
  if (e.timestamp) {
    builder.setTimestamp(new Date(e.timestamp));
  }

  return {
    payload,
    messageOptions: {
      ...(payload.content ? { content: payload.content } : {}),
      embeds: [builder],
    },
  };
}

