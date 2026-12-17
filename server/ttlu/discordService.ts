import { Client, Events, GatewayIntentBits } from 'discord.js';
import { resolveChannelIdForStreamer, type TtluRuntimeConfig } from './config.ts';
import type { DetectedLevelUpEvent } from './detector.ts';
import { createDiscordJsMessage } from './templateEngine.ts';

interface CachedChannelEntry {
  channel: { send: (options: Record<string, unknown>) => Promise<{ id: string }> };
  id: string;
  name: string;
  guildName: string | null;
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
      throw new Error('DISCORD_BOT_TOKEN is missing.');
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
          new Error('Discord bot login timed out after 15 seconds. Verify DISCORD_BOT_TOKEN.')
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
    const { payload, messageOptions } = createDiscordJsMessage(eventData, config);
    const sent = await target.channel.send(messageOptions);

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
