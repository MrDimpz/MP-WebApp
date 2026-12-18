import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AttachmentBuilder, Client, Events, GatewayIntentBits } from 'discord.js';
import {
  normalizeHexColor,
  normalizeHttpUrl,
  normalizeTikTokUsername,
  resolveChannelIdForStreamer,
  resolveLiveChannelIdForStreamer,
  type TtluRuntimeConfig,
} from './config.ts';
import type { DetectedLevelUpEvent } from './detector.ts';
import {
  createDiscordJsLiveMessage,
  createDiscordJsMessage,
  type LiveAlertEventData,
} from './templateEngine.ts';
import { loadTtluBotAvatarSyncMarker, saveTtluBotAvatarSyncMarker } from './storage.ts';

const AVATAR_MARKER_FILE = path.resolve(process.cwd(), '.relay_data', 'ttlu_avatar_sync.json');
let inMemoryAvatarSyncMarker: string | null = null;

function loadTtluBotAvatarAsset(): { buffer: Buffer; hash: string } | null {
  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
      path.resolve(process.cwd(), 'public', 'assets', 'aistudio', 'ttlu-discord-avatar.png'),
      path.resolve(process.cwd(), 'dist', 'assets', 'aistudio', 'ttlu-discord-avatar.png'),
      path.resolve(currentDir, '..', '..', 'public', 'assets', 'aistudio', 'ttlu-discord-avatar.png'),
      path.resolve(currentDir, '..', '..', 'dist', 'assets', 'aistudio', 'ttlu-discord-avatar.png'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const buffer = fs.readFileSync(candidate);
        if (buffer.byteLength > 64) {
          const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
          return { buffer, hash };
        }
      }
    }
  } catch {
    // Ignore asset lookup errors
  }
  return null;
}

function readLocalAvatarSyncMarker(): string | null {
  try {
    if (!fs.existsSync(AVATAR_MARKER_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(AVATAR_MARKER_FILE, 'utf8'));
    return typeof parsed?.marker === 'string' ? parsed.marker : null;
  } catch {
    return null;
  }
}

function writeLocalAvatarSyncMarker(marker: string): void {
  try {
    const dir = path.dirname(AVATAR_MARKER_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(AVATAR_MARKER_FILE, JSON.stringify({ marker }), 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

interface CachedChannelEntry {
  channel: { send: (options: Record<string, unknown>) => Promise<{ id: string }> };
  id: string;
  name: string;
  guildName: string | null;
}

const DISCORD_IMAGE_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function isPublicExternalHttpUrl(rawUrl: string): string {
  const normalized = normalizeHttpUrl(rawUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

async function fetchDiscordCompatibleImage(
  rawUrl: string
): Promise<{ buffer: Buffer; ext: string } | null> {
  const url = isPublicExternalHttpUrl(rawUrl);
  if (!url) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'image/png,image/jpeg,image/webp,image/gif,*/*;q=0.8',
        Referer: 'https://www.tiktok.com/',
      },
    });
    if (!res.ok) return null;
    const rawMime = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const ext = DISCORD_IMAGE_EXT_BY_MIME[rawMime];
    if (!ext) return null;
    const arrBuf = await res.arrayBuffer();
    if (!arrBuf || arrBuf.byteLength < 64 || arrBuf.byteLength > 6 * 1024 * 1024) {
      return null;
    }
    return { buffer: Buffer.from(arrBuf), ext };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function decodeJsonUnicodeEscapes(raw: string): string {
  try {
    return JSON.parse(`"${raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  } catch {
    return raw.replace(/\\u002F/gi, '/').replace(/\\\//g, '/');
  }
}

async function fetchTikTokProfileInfo(
  rawUsername: string
): Promise<{ avatarUrl: string; nickname: string }> {
  const clean = normalizeTikTokUsername(rawUsername);
  if (!clean) return { avatarUrl: '', nickname: '' };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://www.tiktok.com/@${encodeURIComponent(clean)}`, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return { avatarUrl: '', nickname: '' };
    const html = await res.text();
    const avatarMatch =
      html.match(/"avatarThumb"\s*:\s*"([^"]+)"/) ||
      html.match(/"avatarMedium"\s*:\s*"([^"]+)"/) ||
      html.match(/"avatarLarger"\s*:\s*"([^"]+)"/);
    const avatarUrl = avatarMatch?.[1]
      ? avatarMatch[1].replace(/\\u002F/gi, '/').replace(/\\\//g, '/')
      : '';

    const nickMatch = html.match(/"nickname"\s*:\s*"((?:\\.|[^"\\]){1,120})"/);
    let nickname = '';
    if (nickMatch?.[1]) {
      try {
        nickname = String(JSON.parse(`"${nickMatch[1]}"`) || '').trim();
      } catch {
        nickname = decodeJsonUnicodeEscapes(nickMatch[1]).trim();
      }
    }

    return { avatarUrl, nickname };
  } catch {
    return { avatarUrl: '', nickname: '' };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchTikTokProfileAvatarUrl(rawUsername: string): Promise<string> {
  const info = await fetchTikTokProfileInfo(rawUsername);
  return info.avatarUrl;
}

function buildFallbackAvatarUrl(eventData: DetectedLevelUpEvent, embedColor: string): string {
  const label = (eventData.nickname || eventData.username || 'TT').trim();
  const bg = normalizeHexColor(embedColor, '#FE2C55').slice(1);
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(label)}&background=${bg}&color=ffffff&size=256&bold=true&format=png`;
}

export class DiscordService {
  client: Client | null = null;
  channels: Map<string, CachedChannelEntry> = new Map();
  ready = false;
  botTag: string | null = null;
  defaultChannelId: string | null = null;
  onLog: (level: string, message: string, meta?: unknown) => void;

  constructor({
    onLog,
  }: { onLog?: (level: string, message: string, meta?: unknown) => void } = {}) {
    this.onLog = onLog || (() => {});
  }

  async resolveAndCacheChannel(channelId: string): Promise<CachedChannelEntry> {
    if (!this.client || !this.ready) {
      throw new Error('Discord client is not connected.');
    }
    const cleanId = String(channelId || '').trim();
    if (!cleanId) {
      throw new Error('Target Discord Channel ID is missing.');
    }
    const existing = this.channels.get(cleanId);
    if (existing) return existing;

    const fetchedChannel = await this.client.channels.fetch(cleanId).catch((err: Error) => {
      throw new Error(
        `Could not access Discord channel ${cleanId}: ${err.message}. Ensure the bot is invited to the server and has View Channel + Send Messages + Embed Links permissions.`
      );
    });

    if (
      !fetchedChannel ||
      !fetchedChannel.isTextBased() ||
      typeof (fetchedChannel as { send?: unknown }).send !== 'function'
    ) {
      throw new Error(
        `Channel ${cleanId} is not a text-based channel that supports sending messages.`
      );
    }

    const entry: CachedChannelEntry = {
      channel: fetchedChannel as unknown as CachedChannelEntry['channel'],
      id: cleanId,
      name: 'name' in fetchedChannel && fetchedChannel.name ? String(fetchedChannel.name) : cleanId,
      guildName:
        'guild' in fetchedChannel && fetchedChannel.guild
          ? String(fetchedChannel.guild.name)
          : null,
    };
    this.channels.set(cleanId, entry);
    return entry;
  }

  async connect(token: string, channelIdsInput: string | string[]) {
    if (!token) {
      throw new Error('TTLU_DISCORD_BOT_TOKEN is missing.');
    }
    const channelIds = Array.from(
      new Set(
        (Array.isArray(channelIdsInput) ? channelIdsInput : [channelIdsInput])
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );
    if (channelIds.length === 0) {
      throw new Error('At least one target Discord Channel ID is required.');
    }

    if (this.client) {
      await this.disconnect();
    }

    const client = new Client({
      intents: [GatewayIntentBits.Guilds],
    });
    this.client = client;

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(
          new Error(
            'Discord bot login timed out after 15 seconds. Verify TTLU_DISCORD_BOT_TOKEN.'
          )
        );
      }, 15000);

      client.once(Events.ClientReady, (readyClient) => {
        clearTimeout(timeout);
        this.ready = true;
        this.botTag = readyClient.user.tag;
        resolve();
      });

      client.once(Events.Error, (err) => {
        clearTimeout(timeout);
        reject(err);
      });

      client.login(token).catch((err: Error) => {
        clearTimeout(timeout);
        reject(new Error(`Discord login failed: ${err.message}`));
      });
    });

    await this.syncBotAvatarIfNeeded(client);

    this.defaultChannelId = channelIds[0];
    const resolvedChannels: CachedChannelEntry[] = [];
    for (const id of channelIds) {
      const entry = await this.resolveAndCacheChannel(id);
      resolvedChannels.push(entry);
    }

    const channelSummary = resolvedChannels.map((c) => `#${c.name}`).join(', ');
    this.onLog(
      'info',
      `Discord connected as ${this.botTag} -> ${resolvedChannels.length} channel${resolvedChannels.length === 1 ? '' : 's'} (${channelSummary})`
    );

    return {
      botTag: this.botTag,
      channelName: resolvedChannels[0]?.name || null,
      guildName: resolvedChannels[0]?.guildName || null,
      channels: resolvedChannels.map(({ id, name, guildName }) => ({ id, name, guildName })),
    };
  }

  private async syncBotAvatarIfNeeded(client: Client): Promise<void> {
    if (!client.user) return;
    const asset = loadTtluBotAvatarAsset();
    if (!asset) return;

    const desiredMarker = `${client.user.id}:${asset.hash}`;
    if (inMemoryAvatarSyncMarker === desiredMarker) return;

    const localMarker = readLocalAvatarSyncMarker();
    if (localMarker === desiredMarker) {
      inMemoryAvatarSyncMarker = desiredMarker;
      return;
    }

    const dbMarker = await loadTtluBotAvatarSyncMarker();
    if (dbMarker === desiredMarker) {
      inMemoryAvatarSyncMarker = desiredMarker;
      writeLocalAvatarSyncMarker(desiredMarker);
      return;
    }

    try {
      await client.user.setAvatar(asset.buffer);
      inMemoryAvatarSyncMarker = desiredMarker;
      writeLocalAvatarSyncMarker(desiredMarker);
      await saveTtluBotAvatarSyncMarker(desiredMarker);
      this.onLog('info', 'Updated TTLU Discord bot avatar.');
    } catch (err) {
      // Never block alerts or monitoring if Discord rate-limits avatar updates
      inMemoryAvatarSyncMarker = desiredMarker;
      this.onLog(
        'warn',
        `Could not update Discord bot avatar automatically: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async sendLevelUpAlert(eventData: DetectedLevelUpEvent, config: TtluRuntimeConfig) {
    if (!this.ready || !this.client) {
      throw new Error('Discord client is not connected.');
    }
    const targetChannelId =
      resolveChannelIdForStreamer(config, eventData.streamer) || this.defaultChannelId;
    if (!targetChannelId) {
      throw new Error(`No Discord channel configured for @${eventData.streamer}.`);
    }

    const target = await this.resolveAndCacheChannel(targetChannelId);

    let effectiveAvatarUrl = normalizeHttpUrl(eventData.avatarUrl);
    let attachedAvatar: { attachment: AttachmentBuilder; filename: string } | null = null;

    if (config.embedShowThumbnail) {
      // 1) Try downloading the live event's TikTok avatar so Discord never fails on signed/expiring CDN links
      let downloaded = effectiveAvatarUrl
        ? await fetchDiscordCompatibleImage(effectiveAvatarUrl)
        : null;

      // 2) If missing or HEIC/blocked, look up the viewer's TikTok profile page avatar
      if (!downloaded && eventData.username) {
        const scrapedUrl = await fetchTikTokProfileAvatarUrl(eventData.username);
        if (scrapedUrl) {
          effectiveAvatarUrl = scrapedUrl;
          downloaded = await fetchDiscordCompatibleImage(scrapedUrl);
        }
      }

      // 3) Final fallback (e.g. test alerts or private profiles): clean PNG initials avatar
      const fallbackUrl = buildFallbackAvatarUrl(eventData, config.embedColor);
      if (!downloaded) {
        downloaded = await fetchDiscordCompatibleImage(fallbackUrl);
        if (!effectiveAvatarUrl) {
          effectiveAvatarUrl = fallbackUrl;
        }
      }

      if (downloaded) {
        const filename = `viewer-avatar.${downloaded.ext}`;
        attachedAvatar = {
          attachment: new AttachmentBuilder(downloaded.buffer, { name: filename }),
          filename,
        };
      }
    }

    const enrichedEvent: DetectedLevelUpEvent = {
      ...eventData,
      avatarUrl: effectiveAvatarUrl,
    };
    const { payload, messageOptions } = createDiscordJsMessage(enrichedEvent, config);

    const finalMessageOptions: Record<string, unknown> = { ...messageOptions };
    if (attachedAvatar && config.embedShowThumbnail && messageOptions.embeds?.[0]) {
      messageOptions.embeds[0].setThumbnail(`attachment://${attachedAvatar.filename}`);
      finalMessageOptions.files = [attachedAvatar.attachment];
    }

    const sent = await target.channel.send(finalMessageOptions);

    this.onLog(
      'success',
      `Posted Team Level ${eventData.level} alert for @${eventData.username} (@${eventData.streamer}) to #${target.name} (message ${sent.id})`
    );

    return {
      messageId: sent.id,
      channelId: target.id,
      channelName: target.name,
      payload,
    };
  }

  async sendGoLiveAlert(eventData: LiveAlertEventData, config: TtluRuntimeConfig) {
    if (!this.ready || !this.client) {
      throw new Error('Discord client is not connected.');
    }
    const targetChannelId =
      resolveLiveChannelIdForStreamer(config, eventData.streamer) || this.defaultChannelId;
    if (!targetChannelId) {
      throw new Error(`No Go-Live Discord channel configured for @${eventData.streamer}.`);
    }

    const target = await this.resolveAndCacheChannel(targetChannelId);
    const files: AttachmentBuilder[] = [];

    const streamerKey = normalizeTikTokUsername(eventData.streamer).toLowerCase();
    const configuredNick = String(config.liveCreatorNicknames?.[streamerKey] || '').trim();
    let effectiveNickname = configuredNick || String(eventData.streamerNickname || '').trim();
    const needsProfileNickname =
      !effectiveNickname || effectiveNickname.toLowerCase() === streamerKey;

    let effectiveAvatarUrl = normalizeHttpUrl(eventData.avatarUrl);
    let attachedAvatarFilename: string | null = null;
    let scrapedProfile: { avatarUrl: string; nickname: string } | null = null;

    if (config.liveEmbedShowThumbnail) {
      let downloaded = effectiveAvatarUrl
        ? await fetchDiscordCompatibleImage(effectiveAvatarUrl)
        : null;

      if (!downloaded && eventData.streamer) {
        scrapedProfile = await fetchTikTokProfileInfo(eventData.streamer);
        if (scrapedProfile.avatarUrl) {
          effectiveAvatarUrl = scrapedProfile.avatarUrl;
          downloaded = await fetchDiscordCompatibleImage(scrapedProfile.avatarUrl);
        }
        if (needsProfileNickname && scrapedProfile.nickname) {
          effectiveNickname = scrapedProfile.nickname;
        }
      }

      if (!downloaded) {
        const bg = normalizeHexColor(config.liveEmbedColor, '#FE2C55').slice(1);
        const label = (effectiveNickname || eventData.streamer || 'LIVE').trim();
        const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(label)}&background=${bg}&color=ffffff&size=256&bold=true&format=png`;
        downloaded = await fetchDiscordCompatibleImage(fallbackUrl);
        if (!effectiveAvatarUrl) {
          effectiveAvatarUrl = fallbackUrl;
        }
      }

      if (downloaded) {
        attachedAvatarFilename = `streamer-avatar.${downloaded.ext}`;
        files.push(new AttachmentBuilder(downloaded.buffer, { name: attachedAvatarFilename }));
      }
    }

    if (needsProfileNickname && !scrapedProfile && eventData.streamer) {
      scrapedProfile = await fetchTikTokProfileInfo(eventData.streamer);
      if (scrapedProfile.nickname) {
        effectiveNickname = scrapedProfile.nickname;
      }
    }

    let attachedCoverFilename: string | null = null;
    if (!config.liveEmbedBannerUrl && config.liveEmbedUseStreamCover && eventData.coverUrl) {
      const coverDownloaded = await fetchDiscordCompatibleImage(eventData.coverUrl);
      if (coverDownloaded) {
        attachedCoverFilename = `stream-cover.${coverDownloaded.ext}`;
        files.push(new AttachmentBuilder(coverDownloaded.buffer, { name: attachedCoverFilename }));
      }
    }

    const enrichedEvent: LiveAlertEventData = {
      ...eventData,
      streamerNickname: effectiveNickname || eventData.streamer,
      avatarUrl: effectiveAvatarUrl,
    };
    const { payload, messageOptions } = createDiscordJsLiveMessage(enrichedEvent, config);

    const finalMessageOptions: Record<string, unknown> = { ...messageOptions };
    if (messageOptions.embeds?.[0]) {
      if (attachedAvatarFilename && config.liveEmbedShowThumbnail) {
        messageOptions.embeds[0].setThumbnail(`attachment://${attachedAvatarFilename}`);
      }
      if (attachedCoverFilename) {
        messageOptions.embeds[0].setImage(`attachment://${attachedCoverFilename}`);
      }
    }
    if (files.length > 0) {
      finalMessageOptions.files = files;
    }

    const sent = await target.channel.send(finalMessageOptions);

    this.onLog(
      'success',
      `Posted Go-Live alert for @${eventData.streamer} to #${target.name} (message ${sent.id})`
    );

    return {
      messageId: sent.id,
      channelId: target.id,
      channelName: target.name,
      payload,
    };
  }

  async disconnect() {
    this.ready = false;
    this.channels.clear();
    this.botTag = null;
    this.defaultChannelId = null;
    if (this.client) {
      try {
        await this.client.destroy();
      } catch {
        // Ignore teardown errors
      }
      this.client = null;
    }
  }

  getStatus() {
    const channelList = Array.from(this.channels.values()).map(({ id, name, guildName }) => ({
      id,
      name,
      guildName,
    }));
    return {
      connected: this.ready,
      botTag: this.botTag,
      channelName: channelList[0]?.name || null,
      guildName: channelList[0]?.guildName || null,
      channels: channelList,
    };
  }
}
