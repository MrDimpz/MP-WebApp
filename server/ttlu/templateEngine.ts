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
