import crypto from 'crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  ModalBuilder,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Guild,
  type ModalSubmitInteraction,
  type TextBasedChannel,
} from 'discord.js';
import type { BirthdayRecord, GuildConfigRecord } from './types.ts';
import {
  backfillBirthdayNickname,
  bulkCollateBirthdays,
  deleteBirthdayByUsername,
  ensureGuildRegistered,
  findGuildByDiscordId,
  listBirthdaysForGuild,
  updateGuildConfig,
  upsertBirthday,
} from './repository.ts';
import {
  buildCollationSummary,
  cleanUsername,
  computeBirthdaySchedule,
  extractBirthdayFromMessage,
  formatBirthdayDisplay,
  formatTimezoneOffset,
  normalizeUsername,
  parseBirthdayBatch,
  parseFlexibleDate,
  parseTimezoneOffset,
  type CollatedRow,
  type CollationPreview,
} from './birthdayEngine.ts';
import { runNotificationSweepForGuild } from './scheduler.ts';
import { logger } from './logger.ts';

export interface SlashCommandSpec {
  command: string;
  subcommand: string;
  syntax: string;
  description: string;
  example: string;
  options: Array<{ name: string; required: boolean; description: string }>;
}

export const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function escapeDiscordMarkdown(text: string): string {
  return text.replace(/([\\*_`~|])/g, '\\$1');
}

function formatBirthdayListMemberLabel(
  entry: BirthdayRecord,
  resolvedNickname?: string | null,
  escapeMarkdown = false
): string {
  const rawNick = (resolvedNickname || entry.nickname || '').trim();
  const hasDistinctNick =
    rawNick.length > 0 && rawNick.toLowerCase() !== entry.username.toLowerCase();
  const safeUser = escapeMarkdown ? escapeDiscordMarkdown(entry.username) : entry.username;
  if (hasDistinctNick) {
    const safeNick = escapeMarkdown ? escapeDiscordMarkdown(rawNick) : rawNick;
    return `${safeNick} (@${safeUser})`;
  }
  return `@${safeUser}`;
}

export interface MonthlyBirthdayGroup {
  month: number;
  monthName: string;
  entries: BirthdayRecord[];
}

export function collateBirthdaysByMonth(
  entries: BirthdayRecord[],
  resolvedNicknames?: Map<number, string>
): MonthlyBirthdayGroup[] {
  const byMonth = new Map<number, BirthdayRecord[]>();
  for (const entry of entries) {
    if (entry.birthMonth < 1 || entry.birthMonth > 12) continue;
    const bucket = byMonth.get(entry.birthMonth);
    if (bucket) {
      bucket.push(entry);
    } else {
      byMonth.set(entry.birthMonth, [entry]);
    }
  }

  const groups: MonthlyBirthdayGroup[] = [];
  for (let month = 1; month <= 12; month++) {
    const list = byMonth.get(month);
    if (!list || list.length === 0) continue;
    list.sort((a, b) => {
      if (a.birthDay !== b.birthDay) return a.birthDay - b.birthDay;
      const aLabel = (resolvedNicknames?.get(a.id) || a.nickname || a.username).toLowerCase();
      const bLabel = (resolvedNicknames?.get(b.id) || b.nickname || b.username).toLowerCase();
      return aLabel.localeCompare(bLabel);
    });
    groups.push({
      month,
      monthName: FULL_MONTH_NAMES[month - 1],
      entries: list,
    });
  }
  return groups;
}

export function buildDiscordMonthlyListEmbedBatches(
  guildName: string,
  entries: BirthdayRecord[],
  resolvedNicknames?: Map<number, string>
): EmbedBuilder[][] {
  if (entries.length === 0) {
    const emptyEmbed = new EmbedBuilder()
      .setTitle(`${guildName} · Birthdays by Month`)
      .setDescription(
        'No birthdays have been scheduled yet. Use `/birthday set` or the birthday panel to add members.'
      )
      .setColor(0x4f46e5);
    return [[emptyEmbed]];
  }

  const groups = collateBirthdaysByMonth(entries, resolvedNicknames);
  const MAX_FIELD_VALUE_CHARS = 1000;
  const MAX_EMBED_FIELDS = 12;
  const MAX_EMBED_CHARS = 3600;
  const MAX_MESSAGE_EMBEDS = 10;
  const MAX_MESSAGE_CHARS = 5400;

  // Build field chunks so even a month with dozens of members never exceeds Discord's 1024-char field cap
  const allFields: Array<{ name: string; value: string }> = [];
  for (const group of groups) {
    const lines = group.entries.map((entry) => {
      const dateStr = formatBirthdayDisplay(entry.birthMonth, entry.birthDay, entry.birthYear);
      const memberLabel = formatBirthdayListMemberLabel(
        entry,
        resolvedNicknames?.get(entry.id),
        true
      );
      return `• **${dateStr}** — ${memberLabel}`;
    });

    let chunkLines: string[] = [];
    let chunkChars = 0;
    let isFirstChunkForMonth = true;

    const flushChunk = () => {
      if (chunkLines.length === 0) return;
      allFields.push({
        name: isFirstChunkForMonth
          ? `${group.monthName} (${group.entries.length})`
          : `${group.monthName} (cont.)`,
        value: chunkLines.join('\n'),
      });
      chunkLines = [];
      chunkChars = 0;
      isFirstChunkForMonth = false;
    };

    for (const rawLine of lines) {
      const line = rawLine.length > MAX_FIELD_VALUE_CHARS ? `${rawLine.slice(0, MAX_FIELD_VALUE_CHARS - 1)}…` : rawLine;
      const addedLen = chunkLines.length === 0 ? line.length : line.length + 1;
      if (chunkLines.length > 0 && chunkChars + addedLen > MAX_FIELD_VALUE_CHARS) {
        flushChunk();
      }
      chunkLines.push(line);
      chunkChars += chunkLines.length === 1 ? line.length : line.length + 1;
    }
    flushChunk();
  }

  // Group fields into individual embeds respecting per-embed char & field limits
  const embedSpecs: Array<{
    fields: Array<{ name: string; value: string }>;
    charCount: number;
  }> = [];

  const baseTitle = `${guildName} · Birthdays by Month (${entries.length})`;
  const contTitle = `${guildName} · Birthdays by Month (cont.)`;
  const summaryDesc = `Showing all **${entries.length}** scheduled birthday${
    entries.length === 1 ? '' : 's'
  } collated across **${groups.length}** month${groups.length === 1 ? '' : 's'}.`;

  let currentFields: Array<{ name: string; value: string }> = [];
  let currentChars = baseTitle.length + summaryDesc.length + 80;

  for (const field of allFields) {
    const fieldChars = field.name.length + field.value.length;
    if (
      currentFields.length > 0 &&
      (currentFields.length >= MAX_EMBED_FIELDS || currentChars + fieldChars > MAX_EMBED_CHARS)
    ) {
      embedSpecs.push({ fields: currentFields, charCount: currentChars });
      currentFields = [];
      currentChars = contTitle.length + 80;
    }
    currentFields.push(field);
    currentChars += fieldChars;
  }
  if (currentFields.length > 0) {
    embedSpecs.push({ fields: currentFields, charCount: currentChars });
  }

  const totalEmbeds = embedSpecs.length;
  const builtEmbeds = embedSpecs.map((spec, idx) => {
    const embed = new EmbedBuilder()
      .setTitle((idx === 0 ? baseTitle : contTitle).slice(0, 256))
      .setColor(0x4f46e5)
      .addFields(
        spec.fields.map((f) => ({
          name: f.name.slice(0, 256),
          value: f.value.slice(0, 1024),
          inline: false,
        }))
      );

    if (idx === 0) {
      embed.setDescription(summaryDesc);
    }

    embed.setFooter({
      text:
        totalEmbeds > 1
          ? `Part ${idx + 1} of ${totalEmbeds} · ${entries.length} total birthdays · CakePing`
          : `${entries.length} birthday${entries.length === 1 ? '' : 's'} across ${groups.length} month${
              groups.length === 1 ? '' : 's'
            } · CakePing`,
    });

    return { embed, charCount: spec.charCount };
  });

  // Pack embeds into Discord message batches (max 10 embeds & max 6000 chars per message)
  const batches: EmbedBuilder[][] = [];
  let currentBatch: EmbedBuilder[] = [];
  let currentBatchChars = 0;

  for (const item of builtEmbeds) {
    if (
      currentBatch.length > 0 &&
      (currentBatch.length >= MAX_MESSAGE_EMBEDS ||
        currentBatchChars + item.charCount > MAX_MESSAGE_CHARS)
    ) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBatchChars = 0;
    }
    currentBatch.push(item.embed);
    currentBatchChars += item.charCount;
  }
  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

export const SLASH_COMMAND_SPECS: SlashCommandSpec[] = [
  {
    command: '/birthday',
    subcommand: 'set',
    syntax: '/birthday set user:<username> date:<YYYY-MM-DD|MM-DD> [timezone:<UTC±HH:MM>] [notes:<text>]',
    description: 'Register or update a server member birthday with optional UTC timezone offset.',
    example: '/birthday set user:elena_r date:1997-08-19 timezone:UTC+02:00 notes:Design lead',
    options: [
      { name: 'user', required: true, description: 'Discord username or @mention' },
      { name: 'date', required: true, description: 'Date in YYYY-MM-DD, MM-DD, or "Nov 28" format' },
      { name: 'timezone', required: false, description: 'UTC offset (e.g. UTC-05:00, UTC+09:00, EST, IST)' },
      { name: 'notes', required: false, description: 'Optional note or team role' },
    ],
  },
  {
    command: '/birthday',
    subcommand: 'upcoming',
    syntax: '/birthday upcoming [days:<1-90>]',
    description: 'List members celebrating birthdays within the upcoming window across their local timezones.',
    example: '/birthday upcoming days:14',
    options: [
      { name: 'days', required: false, description: 'Lookahead window in days (defaults to server setting)' },
    ],
  },
  {
    command: '/birthday',
    subcommand: 'list',
    syntax: '/birthday list',
    description: 'Display the entire server birthday list collated by month (January through December).',
    example: '/birthday list',
    options: [],
  },
  {
    command: '/birthday',
    subcommand: 'remove',
    syntax: '/birthday remove user:<username>',
    description: 'Remove a member birthday from the server schedule.',
    example: '/birthday remove user:elena_r',
    options: [{ name: 'user', required: true, description: 'Discord username to remove' }],
  },
  {
    command: '/birthday',
    subcommand: 'channel',
    syntax: '/birthday channel name:<#channel> [channel_id:<snowflake>] [upcoming_days:<1-30>] [hour:<0-23>]',
    description: 'Configure the notification channel, advance warning window, and local celebration hour.',
    example: '/birthday channel name:#celebrations upcoming_days:3 hour:9',
    options: [
      { name: 'name', required: true, description: 'Channel name (e.g. #birthdays)' },
      { name: 'channel_id', required: false, description: 'Discord channel snowflake ID' },
      { name: 'upcoming_days', required: false, description: 'Days before birthday for upcoming alert' },
      { name: 'hour', required: false, description: 'Local hour (0-23) to post day-of celebration' },
    ],
  },
  {
    command: '/birthday',
    subcommand: 'import',
    syntax: '/birthday import entries:"alice: 04-15 UTC-5; bob: Nov 28 UTC+1"',
    description: 'Collate multiple existing usernames and dates directly from a slash command.',
    example: '/birthday import entries:"sara: 1995-07-12 UTC-5; tomas: Oct 4 UTC+1"',
    options: [
      { name: 'entries', required: true, description: 'Semicolon- or newline-separated member birthday list' },
    ],
  },
  {
    command: '/birthday',
    subcommand: 'scan',
    syntax: '/birthday scan [channel:<#birthdays>] [limit:<10-500>] [month:<1-12>]',
    description: 'Scan a Discord channel history, extract dates & time zones from casual replies with real User IDs, and preview before importing. Set month for per-month channels.',
    example: '/birthday scan month:October limit:250',
    options: [
      { name: 'channel', required: false, description: 'Channel to scan (defaults to current or configured birthday channel)' },
      { name: 'limit', required: false, description: 'Number of recent messages to scan (10–500, default 200)' },
      { name: 'month', required: false, description: 'Assumed month (January–December) when scanning a single-month channel' },
    ],
  },
  {
    command: '/birthday',
    subcommand: 'check',
    syntax: '/birthday check',
    description: 'Run an immediate timezone-aware check for day-of and upcoming birthday alerts.',
    example: '/birthday check',
    options: [],
  },
  {
    command: '/birthday',
    subcommand: 'panel',
    syntax: '/birthday panel',
    description: 'Post a pinned-ready Discord card with an "Add / Update My Birthday" button and popup form.',
    example: '/birthday panel',
    options: [],
  },
];

export const DISCORD_BUTTON_OPEN_MODAL = 'cakeping:open_birthday_modal';
export const DISCORD_BUTTON_REMOVE_SELF = 'cakeping:remove_my_birthday';
export const DISCORD_MODAL_SUBMIT_ID = 'cakeping:birthday_modal_submit';
const DISCORD_SCAN_COMMIT_PREFIX = 'cakeping:scan_commit:';
const DISCORD_SCAN_CANCEL_PREFIX = 'cakeping:scan_cancel:';

export interface ParsedSlashInvocation {
  subcommand: string;
  args: Record<string, string>;
}

/**
 * Parses a slash command string entered in the admin console or Discord text invocation.
 * Example: `/birthday set user:alice date:1998-04-15 timezone:UTC-5 notes:"Team lead"`
 */
export function parseSlashCommandInput(rawCommand: string): ParsedSlashInvocation | null {
  const trimmed = rawCommand.trim();
  if (!trimmed.toLowerCase().startsWith('/birthday')) {
    return null;
  }

  const rest = trimmed.slice('/birthday'.length).trim();
  if (!rest) {
    return { subcommand: 'help', args: {} };
  }

  const firstSpace = rest.indexOf(' ');
  const subcommand = (firstSpace === -1 ? rest : rest.slice(0, firstSpace)).toLowerCase();
  const argString = firstSpace === -1 ? '' : rest.slice(firstSpace + 1).trim();

  const args: Record<string, string> = {};
  const tokenRegex = /([a-zA-Z_]+):(?:"([^"]*)"|'([^']*)'|(\S+))/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(argString)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    args[key] = val.trim();
  }

  // Allow positional shorthand for `/birthday upcoming 14` or `/birthday remove alice`
  if (Object.keys(args).length === 0 && argString.length > 0) {
    if (subcommand === 'upcoming' && /^\d+$/.test(argString)) {
      args.days = argString;
    } else if (subcommand === 'remove') {
      args.user = argString;
    } else if (subcommand === 'channel') {
      args.name = argString;
    } else if (subcommand === 'import') {
      args.entries = argString.replace(/^["']|["']$/g, '');
    }
  }

  return { subcommand, args };
}

export interface SlashCommandExecutionResult {
  ok: boolean;
  subcommand: string;
  title: string;
  reply: string;
  fields?: Array<{ name: string; value: string }>;
  mutated?: boolean;
}

export async function executeSlashCommand(
  guild: GuildConfigRecord,
  invocation: ParsedSlashInvocation,
  actorUid?: string
): Promise<SlashCommandExecutionResult> {
  const startMs = Date.now();
  const ownerUid = actorUid ?? guild.ownerUid;

  try {
    switch (invocation.subcommand) {
      case 'set': {
        const username = invocation.args.user || invocation.args.username || invocation.args.member;
        const dateStr = invocation.args.date || invocation.args.birthday;
        if (!username || !dateStr) {
          return {
            ok: false,
            subcommand: 'set',
            title: 'Missing Required Options',
            reply: 'Provide both user:<username> and date:<YYYY-MM-DD or MM-DD>.',
          };
        }

        const parsedDate = parseFlexibleDate(dateStr);
        if (!parsedDate) {
          return {
            ok: false,
            subcommand: 'set',
            title: 'Invalid Birthday Date',
            reply: `Could not parse "${dateStr}". Use formats like 1998-04-15, 04-15, or Nov 28.`,
          };
        }

        const tzInput = invocation.args.timezone || invocation.args.tz;
        const parsedTz = tzInput ? parseTimezoneOffset(tzInput) : null;
        if (tzInput && !parsedTz) {
          return {
            ok: false,
            subcommand: 'set',
            title: 'Invalid Timezone Offset',
            reply: `Unrecognized timezone "${tzInput}". Try UTC-05:00, UTC+05:30, EST, PST, CET, or JST.`,
          };
        }

        const saved = await upsertBirthday(ownerUid, {
          guildConfigId: guild.id,
          username,
          nickname: invocation.args.nickname ?? null,
          discordUserId: invocation.args.discord_user_id ?? null,
          birthMonth: parsedDate.month,
          birthDay: parsedDate.day,
          birthYear: parsedDate.year,
          timezoneOffset: parsedTz?.offsetMinutes ?? guild.defaultTimezoneOffset,
          notes: invocation.args.notes ?? null,
          source: 'slash_command',
        });

        await logger.info(
          'discord_bot',
          'slash_birthday_set',
          `Saved birthday for ${saved.username} via /birthday set`,
          { ownerUid, durationMs: Date.now() - startMs, metadata: { guildConfigId: guild.id } }
        );

        return {
          ok: true,
          subcommand: 'set',
          title: 'Birthday Scheduled',
          reply: `Saved ${saved.nickname ? `${saved.nickname} (@${saved.username})` : `@${saved.username}`} for ${formatBirthdayDisplay(
            saved.birthMonth,
            saved.birthDay,
            saved.birthYear
          )} (${saved.timezoneLabel}).`,
          fields: [
            {
              name: 'Member',
              value: saved.nickname ? `${saved.nickname} (@${saved.username})` : `@${saved.username}`,
            },
            {
              name: 'Date',
              value: formatBirthdayDisplay(saved.birthMonth, saved.birthDay, saved.birthYear),
            },
            { name: 'Timezone', value: saved.timezoneLabel },
            { name: 'Channel', value: guild.notificationChannelName },
          ],
          mutated: true,
        };
      }

      case 'remove': {
        const username = invocation.args.user || invocation.args.username;
        if (!username) {
          return {
            ok: false,
            subcommand: 'remove',
            title: 'Missing Member Name',
            reply: 'Specify user:<username> to remove from the server schedule.',
          };
        }

        const removed = await deleteBirthdayByUsername(ownerUid, guild.id, username);
        if (!removed) {
          return {
            ok: false,
            subcommand: 'remove',
            title: 'Member Not Found',
            reply: `No scheduled birthday found for "${username}" in ${guild.guildName}.`,
          };
        }

        await logger.info(
          'discord_bot',
          'slash_birthday_remove',
          `Removed birthday for ${username} via /birthday remove`,
          { ownerUid, durationMs: Date.now() - startMs, metadata: { guildConfigId: guild.id } }
        );

        return {
          ok: true,
          subcommand: 'remove',
          title: 'Birthday Removed',
          reply: `Removed ${username} from ${guild.guildName}'s birthday schedule.`,
          mutated: true,
        };
      }

      case 'upcoming': {
        const parsedDays = invocation.args.days ? parseInt(invocation.args.days, 10) : guild.upcomingDaysBefore;
        const lookaheadDays = Number.isFinite(parsedDays)
          ? Math.max(1, Math.min(90, parsedDays))
          : guild.upcomingDaysBefore;

        const entries = await listBirthdaysForGuild(guild.id);
        const upcoming = entries
          .map((b) => ({
            entry: b,
            schedule: computeBirthdaySchedule(b, lookaheadDays),
          }))
          .filter((item) => item.schedule.daysUntil <= lookaheadDays)
          .sort((a, b) => a.schedule.daysUntil - b.schedule.daysUntil);

        if (upcoming.length === 0) {
          return {
            ok: true,
            subcommand: 'upcoming',
            title: `Upcoming Birthdays (${lookaheadDays}d Window)`,
            reply: `No birthdays fall within the next ${lookaheadDays} day(s) in ${guild.guildName}.`,
          };
        }

        return {
          ok: true,
          subcommand: 'upcoming',
          title: `Upcoming Birthdays (${lookaheadDays}d Window)`,
          reply: `Found ${upcoming.length} member(s) celebrating within ${lookaheadDays} day(s).`,
          fields: upcoming.slice(0, 15).map(({ entry, schedule }) => ({
            name: entry.nickname ? `${entry.nickname} (@${entry.username})` : `@${entry.username}`,
            value: `${formatBirthdayDisplay(entry.birthMonth, entry.birthDay)} · ${
              schedule.isToday ? 'Today!' : `in ${schedule.daysUntil}d`
            } (${entry.timezoneLabel})`,
          })),
        };
      }

      case 'list': {
        const entries = await listBirthdaysForGuild(guild.id);
        if (entries.length === 0) {
          return {
            ok: true,
            subcommand: 'list',
            title: `${guild.guildName} · Birthdays by Month`,
            reply: 'No birthdays have been scheduled yet. Use /birthday set or Bulk Collate to add members.',
          };
        }

        const resolvedNicknames = await resolveDiscordNicknamesForGuild(
          guild.ownerUid,
          guild.id,
          guild.guildId,
          entries
        ).catch(() => new Map<number, string>());
        const groups = collateBirthdaysByMonth(entries, resolvedNicknames);

        return {
          ok: true,
          subcommand: 'list',
          title: `${guild.guildName} · Birthdays by Month (${entries.length})`,
          reply: `Showing all ${entries.length} scheduled birthday${
            entries.length === 1 ? '' : 's'
          } collated across ${groups.length} month${groups.length === 1 ? '' : 's'}.`,
          fields: groups.map((group) => ({
            name: `${group.monthName} (${group.entries.length})`,
            value: group.entries
              .map((b) => {
                const dateStr = formatBirthdayDisplay(b.birthMonth, b.birthDay, b.birthYear);
                const memberLabel = formatBirthdayListMemberLabel(
                  b,
                  resolvedNicknames.get(b.id),
                  false
                );
                return `${dateStr} — ${memberLabel}`;
              })
              .join('\n'),
          })),
        };
      }

      case 'channel': {
        const channelName = invocation.args.name || invocation.args.channel;
        if (!channelName) {
          return {
            ok: false,
            subcommand: 'channel',
            title: 'Missing Channel Name',
            reply: 'Provide name:#channel-name (and optionally channel_id, upcoming_days, hour).',
          };
        }

        const upcomingDays = invocation.args.upcoming_days
          ? Math.max(1, Math.min(30, parseInt(invocation.args.upcoming_days, 10)))
          : undefined;
        const dayOfHour = invocation.args.hour
          ? Math.max(0, Math.min(23, parseInt(invocation.args.hour, 10)))
          : undefined;

        const updated = await updateGuildConfig(ownerUid, guild.id, {
          notificationChannelName: channelName,
          notificationChannelId: invocation.args.channel_id || guild.notificationChannelId,
          upcomingDaysBefore: Number.isFinite(upcomingDays) ? upcomingDays : undefined,
          dayOfHour: Number.isFinite(dayOfHour) ? dayOfHour : undefined,
        });

        await logger.info(
          'discord_bot',
          'slash_birthday_channel',
          `Updated notification channel to ${updated?.notificationChannelName ?? channelName}`,
          { ownerUid, durationMs: Date.now() - startMs, metadata: { guildConfigId: guild.id } }
        );

        return {
          ok: true,
          subcommand: 'channel',
          title: 'Notification Channel Updated',
          reply: `Birthday reminders for ${guild.guildName} will post to ${
            updated?.notificationChannelName ?? channelName
          }.`,
          fields: [
            { name: 'Channel', value: updated?.notificationChannelName ?? channelName },
            {
              name: 'Upcoming Window',
              value: `${updated?.upcomingDaysBefore ?? guild.upcomingDaysBefore} day(s) prior`,
            },
            {
              name: 'Day-Of Delivery Hour',
              value: `${String(updated?.dayOfHour ?? guild.dayOfHour).padStart(2, '0')}:00 local`,
            },
          ],
          mutated: true,
        };
      }

      case 'import': {
        const rawEntries = invocation.args.entries || '';
        if (!rawEntries) {
          return {
            ok: false,
            subcommand: 'import',
            title: 'Missing Entries',
            reply: 'Provide entries:"alice: 04-15 UTC-5; bob: Nov 28 UTC+1".',
          };
        }

        const normalizedBlock = rawEntries.replace(/;\s*/g, '\n');
        const existing = await listBirthdaysForGuild(guild.id);
        const preview = parseBirthdayBatch(normalizedBlock, {
          defaultTimezoneOffset: guild.defaultTimezoneOffset,
          existingNormalizedUsernames: new Set(existing.map((b) => b.normalizedUsername)),
        });

        if (preview.validRows.length === 0) {
          return {
            ok: false,
            subcommand: 'import',
            title: 'No Valid Entries Parsed',
            reply: preview.invalidRows[0]?.reason ?? 'Provide username and date pairs separated by semicolons.',
          };
        }

        const result = await bulkCollateBirthdays(ownerUid, guild.id, preview.validRows, 'overwrite');
        return {
          ok: true,
          subcommand: 'import',
          title: 'Batch Collation Complete',
          reply: `Processed ${preview.validRows.length} valid row(s): ${result.inserted} added, ${result.updated} updated, ${preview.invalidRows.length} invalid.`,
          mutated: true,
        };
      }

      case 'scan': {
        const parsedLimit = invocation.args.limit ? parseInt(invocation.args.limit, 10) : 200;
        const limit = Number.isFinite(parsedLimit) ? Math.max(10, Math.min(500, parsedLimit)) : 200;
        const rawChannel = invocation.args.channel || invocation.args.channel_id;
        const channelId =
          rawChannel && DISCORD_SNOWFLAKE_RE.test(rawChannel.replace(/[<#>]/g, ''))
            ? rawChannel.replace(/[<#>]/g, '')
            : guild.notificationChannelId;
        const scan = await scanDiscordChannelForBirthdays(guild, {
          channelId,
          limit,
          ownerKey: `console:${ownerUid}`,
        });
        if (scan.status !== 'ok') {
          return {
            ok: false,
            subcommand: 'scan',
            title:
              scan.status === 'missing_intent'
                ? 'Message Content Intent Required'
                : scan.status === 'bot_offline'
                  ? 'Live Discord Bot Not Connected'
                  : 'Channel Scan Unavailable',
            reply: scan.message,
          };
        }
        return {
          ok: true,
          subcommand: 'scan',
          title: `Channel Scan Preview (${scan.channelName})`,
          reply: `${scan.message} Open Collate & Import → Scan Discord Channel to review and commit, or run /birthday scan directly in Discord.`,
          fields: scan.preview.validRows.slice(0, 15).map((r) => ({
            name: `@${r.username}${r.discordUserId ? ` (${r.discordUserId})` : ''}`,
            value: `${formatBirthdayDisplay(r.birthMonth, r.birthDay, r.birthYear)} · ${r.timezoneLabel}`,
          })),
        };
      }

      case 'check': {
        const sweep = await runNotificationSweepForGuild(guild, { force: true });
        return {
          ok: true,
          subcommand: 'check',
          title: 'Notification Check Executed',
          reply: `Evaluated ${sweep.evaluatedMembers} member(s). Dispatched ${sweep.dayOfSent} day-of and ${sweep.upcomingSent} upcoming notification(s).`,
          fields: sweep.deliveries.slice(0, 10).map((d) => ({
            name: `${d.username} (${d.type === 'day_of' ? 'Day Of' : 'Upcoming'})`,
            value: `${d.channelName} · ${d.status}`,
          })),
          mutated: sweep.deliveries.length > 0,
        };
      }

      case 'panel': {
        const posted = await postBirthdayPanelToChannel(guild, {});
        return {
          ok: posted.status !== 'failed',
          subcommand: 'panel',
          title:
            posted.status === 'sent'
              ? 'Interactive Birthday Card Posted'
              : posted.status === 'simulated'
                ? 'Interactive Birthday Card Ready'
                : 'Failed to Post Birthday Card',
          reply:
            posted.status === 'sent'
              ? `Posted the interactive "Add / Update My Birthday" button card to ${posted.channelName}.`
              : posted.status === 'simulated'
                ? `Preview mode: once DISCORD_BOT_TOKEN is connected, this posts an interactive button + popup modal card into ${posted.channelName}.`
                : posted.errorMessage || 'Could not post panel to Discord channel.',
          fields: [
            { name: 'Target Channel', value: posted.channelName },
            { name: 'Button Action', value: 'Add / Update My Birthday (Opens Popup Modal)' },
          ],
        };
      }

      default:
        return {
          ok: true,
          subcommand: 'help',
          title: 'CakePing Slash Commands',
          reply: 'Available subcommands: set, upcoming, list, remove, channel, import, scan, check, panel.',
          fields: SLASH_COMMAND_SPECS.map((s) => ({
            name: `/birthday ${s.subcommand}`,
            value: s.description,
          })),
        };
    }
  } catch (error) {
    await logger.error('discord_bot', 'slash_command_error', 'Slash command execution failed', {
      ownerUid,
      durationMs: Date.now() - startMs,
      metadata: { subcommand: invocation.subcommand, error },
    });
    return {
      ok: false,
      subcommand: invocation.subcommand,
      title: 'Command Execution Error',
      reply: error instanceof Error ? error.message : 'Unable to execute command.',
    };
  }
}

function buildDiscordSlashCommandsPayload() {
  const birthdayCommand = new SlashCommandBuilder()
    .setName('birthday')
    .setDescription('Manage server member birthdays, timezones, and reminders')
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Register or update a member birthday')
        .addStringOption((opt) =>
          opt.setName('date').setDescription('YYYY-MM-DD, MM-DD, or "Nov 28"').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('user').setDescription('Member username (defaults to you)').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('nickname').setDescription('Server nickname (auto-captured when omitted)').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('timezone').setDescription('UTC offset e.g. UTC-05:00, EST, IST').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('notes').setDescription('Optional birthday note').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('upcoming')
        .setDescription('View upcoming server birthdays')
        .addIntegerOption((opt) =>
          opt.setName('days').setDescription('Days to look ahead (1-90)').setMinValue(1).setMaxValue(90)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('Show the entire server birthday list collated by month')
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('Remove a member birthday')
        .addStringOption((opt) =>
          opt.setName('user').setDescription('Username to remove').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('channel')
        .setDescription('Set the custom birthday notification channel')
        .addChannelOption((opt) =>
          opt.setName('target').setDescription('Discord channel for reminders').setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt.setName('upcoming_days').setDescription('Advance reminder days (1-30)').setMinValue(1).setMaxValue(30)
        )
        .addIntegerOption((opt) =>
          opt.setName('hour').setDescription('Local celebration hour (0-23)').setMinValue(0).setMaxValue(23)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('import')
        .setDescription('Bulk collate usernames and dates')
        .addStringOption((opt) =>
          opt.setName('entries').setDescription('Semicolon-separated entries: alice: 04-15; bob: Nov 28').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('scan')
        .setDescription('Scan a channel history for casual birthday messages and preview before importing')
        .addChannelOption((opt) =>
          opt.setName('channel').setDescription('Channel to scan (defaults to this channel)').setRequired(false)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('limit')
            .setDescription('Number of recent messages to scan (10–500, default 200)')
            .setMinValue(10)
            .setMaxValue(500)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('month')
            .setDescription('Assumed month for per-month channels (when messages only include a day)')
            .setRequired(false)
            .addChoices(
              { name: 'January', value: 1 },
              { name: 'February', value: 2 },
              { name: 'March', value: 3 },
              { name: 'April', value: 4 },
              { name: 'May', value: 5 },
              { name: 'June', value: 6 },
              { name: 'July', value: 7 },
              { name: 'August', value: 8 },
              { name: 'September', value: 9 },
              { name: 'October', value: 10 },
              { name: 'November', value: 11 },
              { name: 'December', value: 12 }
            )
        )
    )
    .addSubcommand((sub) =>
      sub.setName('check').setDescription('Trigger an immediate timezone-aware birthday notification check')
    )
    .addSubcommand((sub) =>
      sub
        .setName('panel')
        .setDescription('Post an interactive birthday button card so members can use a popup form')
    );

  return [birthdayCommand.toJSON()];
}

let discordClient: Client | null = null;
let discordBotReady = false;
let discordBotTag: string | null = null;
let discordMessageContentEnabled = false;
let discordLastError: string | null = null;

function getConfiguredDiscordBotToken(): string {
  return (
    process.env.DISCORD_BOT_TOKEN?.trim() ||
    process.env.DISCORD_TOKEN?.trim() ||
    process.env.BOT_TOKEN?.trim() ||
    process.env.CAKEPING_DISCORD_BOT_TOKEN?.trim() ||
    ''
  );
}

function getConfiguredDiscordClientId(): string {
  return (
    process.env.DISCORD_CLIENT_ID?.trim() ||
    process.env.DISCORD_APPLICATION_ID?.trim() ||
    process.env.DISCORD_APP_ID?.trim() ||
    process.env.CAKEPING_DISCORD_CLIENT_ID?.trim() ||
    ''
  );
}

interface PendingChannelScan {
  token: string;
  ownerKey: string;
  guildConfigId: number;
  guildId: string;
  channelId: string;
  channelName: string;
  rows: CollatedRow[];
  expiresAt: number;
}

const PENDING_SCAN_TTL_MS = 10 * 60 * 1000;
const pendingChannelScans = new Map<string, PendingChannelScan>();

function prunePendingChannelScans(): void {
  const now = Date.now();
  for (const [key, item] of pendingChannelScans.entries()) {
    if (item.expiresAt <= now) {
      pendingChannelScans.delete(key);
    }
  }
  if (pendingChannelScans.size > 200) {
    const oldestKey = pendingChannelScans.keys().next().value;
    if (oldestKey) pendingChannelScans.delete(oldestKey);
  }
}

// View Channels + Send Messages + Embed Links + Read Message History + Mention Everyone + Send Messages in Threads
const DISCORD_INVITE_PERMISSIONS = '274878123008';
const DISCORD_SNOWFLAKE_RE = /^\d{15,22}$/;

export const CAKEPING_PRODUCTION_ORIGIN = 'https://missingpiecepuzzles.fun';

export function isAiStudioTestServer(): boolean {
  if (process.env.CAKEPING_ALLOW_TEST_BOT === 'true') return false;
  const appUrl = (process.env.APP_URL || '').trim();
  return /ais-(dev|pre)-.*\.run\.app/i.test(appUrl) || /\.run\.app(?:\/|$)/i.test(appUrl);
}

export function getCakePingPublicOrigin(): string {
  const explicit = process.env.CAKEPING_PUBLIC_URL?.trim().replace(/\/$/, '');
  if (explicit && /^https?:\/\//i.test(explicit)) {
    return explicit.replace(/\/cakeping$/i, '');
  }
  const envAppUrl = process.env.APP_URL?.trim().replace(/\/$/, '');
  if (
    envAppUrl &&
    /^https?:\/\//i.test(envAppUrl) &&
    !/run\.app|localhost|127\.0\.0\.1/i.test(envAppUrl)
  ) {
    return envAppUrl.replace(/\/cakeping$/i, '');
  }
  return CAKEPING_PRODUCTION_ORIGIN;
}

export function getCakePingLiveBaseUrl(): string {
  return `${getCakePingPublicOrigin()}/cakeping`;
}

export function getCakePingSubmitUrl(submissionSlug: string | null | undefined): string | undefined {
  const slug = submissionSlug?.trim();
  if (!slug) return undefined;
  return `${getCakePingPublicOrigin()}/cakeping/submit/${slug}`;
}

function extractDiscordMemberNickname(
  member: unknown,
  user?: { globalName?: string | null; username?: string | null }
): string | null {
  if (member && typeof member === 'object') {
    const m = member as {
      nickname?: string | null;
      nick?: string | null;
      displayName?: string | null;
    };
    const serverNick = (m.nickname ?? m.nick)?.trim();
    if (serverNick) return serverNick.slice(0, 120);
    const displayName = m.displayName?.trim();
    if (displayName) return displayName.slice(0, 120);
  }
  const globalName = user?.globalName?.trim();
  if (globalName) return globalName.slice(0, 120);
  return null;
}

export function buildDiscordInviteUrl(clientId: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: DISCORD_INVITE_PERMISSIONS,
    scope: 'bot applications.commands',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export function getDiscordBotStatus(): {
  configured: boolean;
  connected: boolean;
  botTag: string | null;
  clientId: string | null;
  inviteUrl: string | null;
  messageContentIntent: boolean;
  publicBaseUrl: string;
  disabledOnTestServer: boolean;
  lastError: string | null;
} {
  const envClientId = getConfiguredDiscordClientId();
  const runtimeClientId = discordClient?.application?.id || discordClient?.user?.id || '';
  const candidate = envClientId || runtimeClientId;
  const clientId = DISCORD_SNOWFLAKE_RE.test(candidate) ? candidate : null;

  return {
    configured: Boolean(getConfiguredDiscordBotToken()),
    connected: discordBotReady,
    botTag: discordBotTag,
    clientId,
    inviteUrl: clientId ? buildDiscordInviteUrl(clientId) : null,
    messageContentIntent: discordMessageContentEnabled,
    publicBaseUrl: getCakePingLiveBaseUrl(),
    disabledOnTestServer: isAiStudioTestServer(),
    lastError: discordLastError,
  };
}

/**
 * Enriches birthday schedule entries with live Discord server nicknames when the bot is connected,
 * backfilling any blank nickname columns in storage asynchronously.
 */
export async function resolveDiscordNicknamesForGuild(
  ownerUid: string,
  guildConfigId: number,
  discordGuildId: string,
  entries: BirthdayRecord[]
): Promise<Map<number, string>> {
  const resolved = new Map<number, string>();
  if (!discordClient || !discordBotReady || entries.length === 0) {
    return resolved;
  }

  const guild = discordClient.guilds.cache.get(discordGuildId);
  if (!guild) {
    return resolved;
  }

  let fetchesUsed = 0;
  const MAX_LIVE_FETCHES = 20;

  for (const entry of entries) {
    let member = entry.discordUserId
      ? guild.members.cache.get(entry.discordUserId)
      : undefined;

    if (!member) {
      member = guild.members.cache.find(
        (m) => normalizeUsername(m.user.username) === entry.normalizedUsername
      );
    }

    if (!member && entry.discordUserId && !entry.nickname && fetchesUsed < MAX_LIVE_FETCHES) {
      fetchesUsed += 1;
      try {
        member = await guild.members.fetch(entry.discordUserId);
      } catch {
        member = undefined;
      }
    }

    if (member) {
      const nick = extractDiscordMemberNickname(member, member.user);
      if (nick) {
        resolved.set(entry.id, nick);
        if (!entry.nickname) {
          void backfillBirthdayNickname(ownerUid, guildConfigId, entry.id, nick).catch(() => undefined);
        }
      }
    }
  }

  return resolved;
}

export interface ChannelScanPreviewResult {
  status: 'ok' | 'bot_offline' | 'missing_intent' | 'error';
  channelId: string;
  channelName: string;
  messagesScanned: number;
  preview: CollationPreview;
  scanToken: string | null;
  message: string;
}

/**
 * Scans a Discord channel's message history, extracts casual birthday dates and timezones,
 * attaches real Discord usernames + User IDs, and stores a short-lived preview token for commit.
 */
export async function scanDiscordChannelForBirthdays(
  guild: GuildConfigRecord,
  options: {
    channelId?: string;
    limit?: number;
    defaultTimezoneOffset?: number;
    defaultMonth?: number | null;
    ownerKey: string;
  }
): Promise<ChannelScanPreviewResult> {
  const targetChannelId = (options.channelId?.trim() || guild.notificationChannelId || '').trim();
  const limit = Math.max(10, Math.min(500, Math.round(options.limit ?? 200)));
  const defaultOffset = options.defaultTimezoneOffset ?? guild.defaultTimezoneOffset;
  const defaultMonth =
    typeof options.defaultMonth === 'number' &&
    Number.isInteger(options.defaultMonth) &&
    options.defaultMonth >= 1 &&
    options.defaultMonth <= 12
      ? options.defaultMonth
      : null;
  const defaultTzLabel = formatTimezoneOffset(defaultOffset);
  const emptyPreview = buildCollationSummary([], [], 0, 'discord_scan', 0);

  if (!DISCORD_SNOWFLAKE_RE.test(targetChannelId)) {
    return {
      status: 'error',
      channelId: targetChannelId,
      channelName: guild.notificationChannelName,
      messagesScanned: 0,
      preview: emptyPreview,
      scanToken: null,
      message: 'Please provide a valid Discord channel ID (15–22 digits).',
    };
  }

  if (!discordClient || !discordBotReady) {
    return {
      status: 'bot_offline',
      channelId: targetChannelId,
      channelName: guild.notificationChannelName,
      messagesScanned: 0,
      preview: emptyPreview,
      scanToken: null,
      message:
        'Live Discord bot is not connected yet. Configure DISCORD_BOT_TOKEN on your server (or use Smart Copy-Paste below without any bot permissions).',
    };
  }

  try {
    const channel = await discordClient.channels.fetch(targetChannelId);
    if (!channel || !channel.isTextBased() || !('messages' in channel)) {
      return {
        status: 'error',
        channelId: targetChannelId,
        channelName: guild.notificationChannelName,
        messagesScanned: 0,
        preview: emptyPreview,
        scanToken: null,
        message: 'That Discord channel could not be found or is not a text channel.',
      };
    }

    // Security check: ensure channel belongs to this registered Discord server
    if (!('guildId' in channel) || channel.guildId !== guild.guildId) {
      return {
        status: 'error',
        channelId: targetChannelId,
        channelName: guild.notificationChannelName,
        messagesScanned: 0,
        preview: emptyPreview,
        scanToken: null,
        message: `Channel ${targetChannelId} does not belong to server ${guild.guildName} (${guild.guildId}).`,
      };
    }

    const channelName =
      'name' in channel && typeof channel.name === 'string' && channel.name
        ? `#${channel.name}`
        : guild.notificationChannelName;

    // Fetch messages in pages of up to 100
    const fetchedMessages: Array<{
      id: string;
      content: string;
      authorId: string;
      authorUsername: string;
      authorNickname: string | null;
      isBot: boolean;
      isSystem: boolean;
    }> = [];

    let beforeId: string | undefined;
    while (fetchedMessages.length < limit) {
      const remaining = Math.min(100, limit - fetchedMessages.length);
      const batch = await channel.messages.fetch({
        limit: remaining,
        ...(beforeId ? { before: beforeId } : {}),
      });
      if (batch.size === 0) break;

      for (const msg of batch.values()) {
        fetchedMessages.push({
          id: msg.id,
          content: msg.content ?? '',
          authorId: msg.author.id,
          authorUsername: msg.author.username,
          authorNickname: extractDiscordMemberNickname(msg.member, msg.author),
          isBot: Boolean(msg.author.bot),
          isSystem: Boolean(msg.system),
        });
      }

      beforeId = batch.last()?.id;
      if (batch.size < remaining) break;
    }

    const humanMessages = fetchedMessages.filter((m) => !m.isBot && !m.isSystem);
    const nonEmptyHumanMessages = humanMessages.filter((m) => m.content.trim().length > 0);

    // Detect missing Message Content Intent (Discord strips message.content to empty strings)
    if (humanMessages.length > 0 && nonEmptyHumanMessages.length === 0) {
      return {
        status: 'missing_intent',
        channelId: targetChannelId,
        channelName,
        messagesScanned: fetchedMessages.length,
        preview: emptyPreview,
        scanToken: null,
        message:
          'Discord returned blank message text because Message Content Intent is turned off. Enable "Message Content Intent" under Bot → Privileged Gateway Intents in the Discord Developer Portal, then restart the server.',
      };
    }

    const existingEntries = await listBirthdaysForGuild(guild.id);
    const existingByNormalized = new Set(existingEntries.map((b) => b.normalizedUsername));
    const existingByDiscordId = new Set(
      existingEntries.map((b) => b.discordUserId).filter((id): id is string => Boolean(id))
    );

    const validRows: CollatedRow[] = [];
    const seenAuthorIds = new Set<string>();
    const seenNormalized = new Set<string>();
    let ignoredChatterCount = 0;

    // Messages are fetched newest-first so the most recent birthday reply per member wins
    for (let i = 0; i < fetchedMessages.length; i++) {
      const msg = fetchedMessages[i];
      if (msg.isBot || msg.isSystem || !msg.content.trim()) {
        ignoredChatterCount += 1;
        continue;
      }

      const extracted = extractBirthdayFromMessage(msg.content, { defaultMonth });
      if (!extracted) {
        ignoredChatterCount += 1;
        continue;
      }

      const cleanedName = cleanUsername(msg.authorUsername);
      const normalized = normalizeUsername(cleanedName);
      if (!cleanedName || cleanedName.length > 64) {
        ignoredChatterCount += 1;
        continue;
      }

      if (seenAuthorIds.has(msg.authorId) || seenNormalized.has(normalized)) {
        // Already captured a newer birthday message from this same Discord member
        continue;
      }
      seenAuthorIds.add(msg.authorId);
      seenNormalized.add(normalized);

      const alreadyExists =
        existingByDiscordId.has(msg.authorId) || existingByNormalized.has(normalized);

      validRows.push({
        lineNumber: i + 1,
        raw: msg.content.replace(/\s+/g, ' ').trim().slice(0, 140),
        username: cleanedName,
        nickname: msg.authorNickname,
        normalizedUsername: normalized,
        discordUserId: msg.authorId,
        birthMonth: extracted.date.month,
        birthDay: extracted.date.day,
        birthYear: extracted.date.year,
        timezoneOffset: extracted.timezone?.offsetMinutes ?? defaultOffset,
        timezoneLabel: extracted.timezone?.label ?? defaultTzLabel,
        notes: null,
        status: alreadyExists ? 'existing_conflict' : 'new',
      });
    }

    const preview = buildCollationSummary(
      validRows,
      [],
      fetchedMessages.length,
      'discord_scan',
      ignoredChatterCount
    );

    prunePendingChannelScans();
    let scanToken: string | null = null;
    if (validRows.length > 0) {
      scanToken = crypto.randomBytes(12).toString('hex');
      pendingChannelScans.set(scanToken, {
        token: scanToken,
        ownerKey: options.ownerKey,
        guildConfigId: guild.id,
        guildId: guild.guildId,
        channelId: targetChannelId,
        channelName,
        rows: validRows,
        expiresAt: Date.now() + PENDING_SCAN_TTL_MS,
      });
    }

    await logger.info(
      'discord_bot',
      'channel_scan_preview',
      `Scanned ${fetchedMessages.length} message(s) in ${channelName}; matched ${validRows.length} birthday(s)`,
      {
        ownerUid: guild.ownerUid,
        metadata: { guildConfigId: guild.id, channelId: targetChannelId, matched: validRows.length },
      }
    );

    const monthSuffix = defaultMonth
      ? ` (assuming ${FULL_MONTH_NAMES[defaultMonth - 1]} for day-only replies)`
      : '';

    return {
      status: 'ok',
      channelId: targetChannelId,
      channelName,
      messagesScanned: fetchedMessages.length,
      preview,
      scanToken,
      message:
        validRows.length > 0
          ? `Scanned ${fetchedMessages.length} message(s) in ${channelName}${monthSuffix} and found ${validRows.length} birthday(s) with real Discord User IDs.`
          : `Scanned ${fetchedMessages.length} message(s) in ${channelName}${monthSuffix}, but no birthday dates were detected.`,
    };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : 'Unable to read Discord channel history.';
    const friendlyMsg = /Missing Access|Missing Permissions/i.test(rawMsg)
      ? 'The bot does not have View Channel and Read Message History permissions in that channel.'
      : rawMsg;
    await logger.error('discord_bot', 'channel_scan_failed', friendlyMsg, {
      ownerUid: guild.ownerUid,
      metadata: { guildConfigId: guild.id, channelId: targetChannelId },
    });
    return {
      status: 'error',
      channelId: targetChannelId,
      channelName: guild.notificationChannelName,
      messagesScanned: 0,
      preview: emptyPreview,
      scanToken: null,
      message: friendlyMsg,
    };
  }
}

export interface DetectedDiscordGuild {
  id: string;
  name: string;
  channels: Array<{ id: string; name: string }>;
}

/**
 * Lists Discord servers and text channels that the live bot is currently a member of,
 * so admins can connect a server in one click without copying snowflake IDs manually.
 */
export async function listBotDiscordGuilds(): Promise<DetectedDiscordGuild[]> {
  if (!discordClient || !discordBotReady) {
    return [];
  }

  const guilds = Array.from(discordClient.guilds.cache.values()).slice(0, 50);
  const results: DetectedDiscordGuild[] = [];

  for (const guild of guilds) {
    try {
      const fetchedChannels = await guild.channels.fetch();
      const textChannels: Array<{ id: string; name: string }> = [];

      for (const ch of fetchedChannels.values()) {
        if (!ch) continue;
        if (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) {
          textChannels.push({
            id: ch.id,
            name: ch.name.startsWith('#') ? ch.name : `#${ch.name}`,
          });
        }
      }

      // Sort birthday-related channels first, then alphabetically
      textChannels.sort((a, b) => {
        const aBday = /b(irth)?day/i.test(a.name) ? 0 : 1;
        const bBday = /b(irth)?day/i.test(b.name) ? 0 : 1;
        if (aBday !== bBday) return aBday - bBday;
        return a.name.localeCompare(b.name);
      });

      results.push({
        id: guild.id,
        name: guild.name,
        channels: textChannels.slice(0, 100),
      });
    } catch {
      results.push({
        id: guild.id,
        name: guild.name,
        channels: [],
      });
    }
  }

  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

async function pickDefaultNotificationChannel(
  guild: Guild,
  preferredChannelId?: string | null
): Promise<{ id: string; name: string }> {
  if (preferredChannelId) {
    const cachedPreferred = guild.channels.cache.get(preferredChannelId);
    if (
      cachedPreferred &&
      (cachedPreferred.type === ChannelType.GuildText ||
        cachedPreferred.type === ChannelType.GuildAnnouncement)
    ) {
      return {
        id: cachedPreferred.id,
        name: cachedPreferred.name.startsWith('#')
          ? cachedPreferred.name
          : `#${cachedPreferred.name}`,
      };
    }
  }

  try {
    const fetchedChannels = await guild.channels.fetch();
    const textChannels: Array<{ id: string; name: string }> = [];

    for (const ch of fetchedChannels.values()) {
      if (!ch) continue;
      if (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) {
        textChannels.push({
          id: ch.id,
          name: ch.name.startsWith('#') ? ch.name : `#${ch.name}`,
        });
      }
    }

    if (preferredChannelId) {
      const preferred = textChannels.find((c) => c.id === preferredChannelId);
      if (preferred) return preferred;
    }

    const birthdayChannel = textChannels.find((c) => /b(irth)?day/i.test(c.name));
    if (birthdayChannel) return birthdayChannel;

    if (guild.systemChannelId) {
      const sys = textChannels.find((c) => c.id === guild.systemChannelId);
      if (sys) return sys;
    }

    if (textChannels.length > 0) {
      return textChannels[0];
    }
  } catch {
    // Fall back to systemChannel or preferredChannelId below
  }

  return {
    id: preferredChannelId || guild.systemChannelId || guild.id,
    name: guild.systemChannel?.name ? `#${guild.systemChannel.name}` : '#birthdays',
  };
}

/**
 * Automatically connects a Discord server to CakePing so admins never have to enter IDs manually.
 */
export async function autoConnectDiscordGuild(
  guild: Guild,
  options: { preferredChannelId?: string | null; ownerUid?: string } = {}
): Promise<GuildConfigRecord | null> {
  try {
    const existing = await findGuildByDiscordId(guild.id);
    if (existing) {
      if (options.ownerUid) {
        const res = await ensureGuildRegistered({
          guildId: guild.id,
          guildName: guild.name,
          notificationChannelId: existing.notificationChannelId,
          notificationChannelName: existing.notificationChannelName,
          ownerUid: options.ownerUid,
        });
        return res.guild;
      }
      return existing;
    }

    const defaultChannel = await pickDefaultNotificationChannel(guild, options.preferredChannelId);
    const { guild: saved, created } = await ensureGuildRegistered({
      guildId: guild.id,
      guildName: guild.name,
      notificationChannelId: defaultChannel.id,
      notificationChannelName: defaultChannel.name,
      ownerUid: options.ownerUid,
    });

    if (created) {
      await logger.info(
        'discord_bot',
        'guild_auto_connected',
        `Automatically connected Discord server ${saved.guildName} (${saved.guildId}) on ${saved.notificationChannelName}`,
        {
          ownerUid: saved.ownerUid,
          metadata: { guildConfigId: saved.id, guildId: saved.guildId, channelId: saved.notificationChannelId },
        }
      );
    }
    return saved;
  } catch (error) {
    await logger.error(
      'discord_bot',
      'guild_auto_connect_failed',
      `Failed to auto-connect Discord server ${guild.id}`,
      { metadata: { guildId: guild.id, error } }
    );
    return null;
  }
}

/**
 * Syncs all Discord servers the live bot is currently in so none ever require manual setup.
 */
export async function syncConnectedBotGuilds(ownerUid?: string): Promise<number> {
  if (!discordClient || !discordBotReady) return 0;
  let synced = 0;
  for (const guild of discordClient.guilds.cache.values()) {
    const result = await autoConnectDiscordGuild(guild, { ownerUid });
    if (result) synced += 1;
  }
  return synced;
}

async function resolveOrAutoConnectGuild(
  guildId: string,
  guildObj: Guild | null,
  channelId?: string | null
): Promise<GuildConfigRecord | null> {
  const existing = await findGuildByDiscordId(guildId);
  if (existing) return existing;

  let targetGuild = guildObj;
  if (!targetGuild && discordClient && discordBotReady) {
    try {
      targetGuild = await discordClient.guilds.fetch(guildId);
    } catch {
      targetGuild = null;
    }
  }
  if (!targetGuild) return null;

  return autoConnectDiscordGuild(targetGuild, { preferredChannelId: channelId });
}

export async function commitPendingChannelScan(params: {
  scanToken: string;
  ownerKey: string;
  guildConfigId: number;
  ownerUid: string;
  conflictStrategy: 'overwrite' | 'skip';
}): Promise<
  | {
      ok: true;
      result: { inserted: number; updated: number; skipped: number };
      channelName: string;
      totalScannedRows: number;
    }
  | { ok: false; error: string }
> {
  prunePendingChannelScans();
  const pending = pendingChannelScans.get(params.scanToken);
  if (!pending) {
    return {
      ok: false,
      error: 'This scan preview has expired or was already imported. Please run a fresh channel scan.',
    };
  }
  if (pending.ownerKey !== params.ownerKey || pending.guildConfigId !== params.guildConfigId) {
    return {
      ok: false,
      error: 'You are not authorized to commit this channel scan preview.',
    };
  }

  pendingChannelScans.delete(params.scanToken);

  const result = await bulkCollateBirthdays(
    params.ownerUid,
    pending.guildConfigId,
    pending.rows,
    params.conflictStrategy,
    'discord_scan'
  );

  await logger.info(
    'discord_bot',
    'channel_scan_committed',
    `Imported ${result.inserted} new and updated ${result.updated} birthday(s) from ${pending.channelName}`,
    {
      ownerUid: params.ownerUid,
      metadata: {
        guildConfigId: pending.guildConfigId,
        channelId: pending.channelId,
        strategy: params.conflictStrategy,
      },
    }
  );

  return {
    ok: true,
    result,
    channelName: pending.channelName,
    totalScannedRows: pending.rows.length,
  };
}

export function cancelPendingChannelScan(params: {
  scanToken: string;
  ownerKey: string;
  guildConfigId: number;
}): boolean {
  const pending = pendingChannelScans.get(params.scanToken);
  if (!pending) return false;
  if (pending.ownerKey !== params.ownerKey || pending.guildConfigId !== params.guildConfigId) {
    return false;
  }
  pendingChannelScans.delete(params.scanToken);
  return true;
}

export async function sendDiscordChannelMessage(params: {
  channelId: string;
  title: string;
  description: string;
  notificationType: 'upcoming' | 'day_of';
}): Promise<{ status: 'sent' | 'simulated' | 'failed'; errorMessage?: string }> {
  if (!discordClient || !discordBotReady) {
    return { status: 'simulated' };
  }

  try {
    const channel = await discordClient.channels.fetch(params.channelId);
    if (!channel || !channel.isTextBased()) {
      return {
        status: 'failed',
        errorMessage: `Discord channel ${params.channelId} not found or not text-based.`,
      };
    }

    const embed = new EmbedBuilder()
      .setTitle(params.title)
      .setDescription(params.description)
      .setColor(params.notificationType === 'day_of' ? 0x4f46e5 : 0xd97706)
      .setTimestamp();

    await (channel as TextBasedChannel & { send: (opts: unknown) => Promise<unknown> }).send({
      embeds: [embed],
    });
    return { status: 'sent' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Discord API dispatch failed';
    await logger.error('discord_bot', 'channel_send_failed', msg, {
      metadata: { channelId: params.channelId },
    });
    return { status: 'failed', errorMessage: msg };
  }
}

export interface ModalSubmissionInput {
  username: string;
  nickname?: string | null;
  discordUserId?: string | null;
  dateInput: string;
  timezoneInput?: string | null;
  notes?: string | null;
}

export interface ModalSubmissionResult {
  ok: boolean;
  title: string;
  message: string;
  savedUsername?: string;
  formattedDate?: string;
  timezoneLabel?: string;
}

/**
 * Shared validation and persistence handler for both live Discord popup modals
 * and the admin dashboard's interactive Discord modal tester.
 */
export async function processDiscordModalSubmission(
  guild: GuildConfigRecord,
  input: ModalSubmissionInput
): Promise<ModalSubmissionResult> {
  const startMs = Date.now();
  const parsedDate = parseFlexibleDate(input.dateInput);
  if (!parsedDate) {
    return {
      ok: false,
      title: 'Invalid Birthday Date',
      message: `Could not understand "${input.dateInput}". Please enter YYYY-MM-DD (e.g. 1998-04-15), MM-DD (e.g. 04-15), or "Nov 28".`,
    };
  }

  const tzText = input.timezoneInput?.trim();
  const parsedTz = tzText ? parseTimezoneOffset(tzText) : null;
  if (tzText && !parsedTz) {
    return {
      ok: false,
      title: 'Unrecognized Time Zone',
      message: `Could not parse time zone "${tzText}". Try UTC-05:00, UTC+05:30, EST, PST, CET, IST, or JST.`,
    };
  }

  const saved = await upsertBirthday(guild.ownerUid, {
    guildConfigId: guild.id,
    username: input.username,
    nickname: input.nickname ?? null,
    discordUserId: input.discordUserId ?? null,
    birthMonth: parsedDate.month,
    birthDay: parsedDate.day,
    birthYear: parsedDate.year,
    timezoneOffset: parsedTz?.offsetMinutes ?? guild.defaultTimezoneOffset,
    notes: input.notes?.trim() || null,
    source: 'discord_modal',
  });

  const formattedDate = formatBirthdayDisplay(saved.birthMonth, saved.birthDay, saved.birthYear);
  await logger.info(
    'discord_bot',
    'discord_modal_saved',
    `Saved birthday for ${saved.username} via Discord popup form`,
    {
      ownerUid: guild.ownerUid,
      durationMs: Date.now() - startMs,
      metadata: { guildConfigId: guild.id, timezone: saved.timezoneLabel },
    }
  );

  return {
    ok: true,
    title: 'Birthday Saved',
    message: `Your birthday (${formattedDate}, ${saved.timezoneLabel}) is now scheduled in ${guild.guildName} (${guild.notificationChannelName}).`,
    savedUsername: saved.username,
    formattedDate,
    timezoneLabel: saved.timezoneLabel,
  };
}

export async function postBirthdayPanelToChannel(
  guild: GuildConfigRecord,
  options: { channelId?: string; webSubmitUrl?: string } = {}
): Promise<{
  status: 'sent' | 'simulated' | 'failed';
  channelId: string;
  channelName: string;
  errorMessage?: string;
}> {
  const targetChannelId = options.channelId?.trim() || guild.notificationChannelId;
  const targetChannelName = guild.notificationChannelName;

  if (!discordClient || !discordBotReady) {
    await logger.info(
      'discord_bot',
      'panel_post_simulated',
      `Simulated posting interactive birthday button card for ${guild.guildName}`,
      { ownerUid: guild.ownerUid, metadata: { guildConfigId: guild.id, channelId: targetChannelId } }
    );
    return {
      status: 'simulated',
      channelId: targetChannelId,
      channelName: targetChannelName,
    };
  }

  try {
    const channel = await discordClient.channels.fetch(targetChannelId);
    if (!channel || !channel.isTextBased()) {
      return {
        status: 'failed',
        channelId: targetChannelId,
        channelName: targetChannelName,
        errorMessage: `Discord channel ${targetChannelId} was not found or is not a text channel.`,
      };
    }

    const embed = new EmbedBuilder()
      .setTitle(`${guild.guildName} · Server Birthdays`)
      .setDescription(
        'Click **Add / Update My Birthday** below to open a quick popup form—no slash commands needed. You can optionally include your birth year and local time zone so reminders arrive on your exact calendar day.'
      )
      .setColor(0x4f46e5)
      .setFooter({ text: 'CakePing · Pin this message so new members can add their birthday anytime' });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(DISCORD_BUTTON_OPEN_MODAL)
        .setLabel('Add / Update My Birthday')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(DISCORD_BUTTON_REMOVE_SELF)
        .setLabel('Remove My Birthday')
        .setStyle(ButtonStyle.Secondary)
    );

    const candidateUrl = options.webSubmitUrl?.trim();
    const resolvedWebSubmitUrl =
      guild.submissionEnabled && guild.submissionSlug
        ? candidateUrl &&
          /^https?:\/\//i.test(candidateUrl) &&
          !/run\.app|localhost|127\.0\.0\.1/i.test(candidateUrl)
          ? candidateUrl
          : getCakePingSubmitUrl(guild.submissionSlug)
        : undefined;

    if (resolvedWebSubmitUrl) {
      row.addComponents(
        new ButtonBuilder()
          .setLabel('Open Web Form')
          .setStyle(ButtonStyle.Link)
          .setURL(resolvedWebSubmitUrl)
      );
    }

    await (channel as TextBasedChannel & { send: (opts: unknown) => Promise<unknown> }).send({
      embeds: [embed],
      components: [row],
    });

    await logger.info(
      'discord_bot',
      'panel_posted',
      `Posted interactive birthday button card to ${targetChannelName}`,
      { ownerUid: guild.ownerUid, metadata: { guildConfigId: guild.id, channelId: targetChannelId } }
    );

    return {
      status: 'sent',
      channelId: targetChannelId,
      channelName: targetChannelName,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to post Discord birthday card';
    await logger.error('discord_bot', 'panel_post_failed', msg, {
      ownerUid: guild.ownerUid,
      metadata: { guildConfigId: guild.id, channelId: targetChannelId },
    });
    return {
      status: 'failed',
      channelId: targetChannelId,
      channelName: targetChannelName,
      errorMessage: msg,
    };
  }
}

async function handleLiveButtonInteraction(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.guildId) {
    await interaction.reply({ content: 'This button can only be used inside a Discord server.', ephemeral: true });
    return;
  }

  const guildConfig = await resolveOrAutoConnectGuild(
    interaction.guildId,
    interaction.guild,
    interaction.channelId
  );
  if (!guildConfig) {
    await interaction.reply({
      content: `Unable to initialize CakePing for this server (${interaction.guildId}). Please try again in a moment.`,
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === DISCORD_BUTTON_OPEN_MODAL) {
    const modal = new ModalBuilder()
      .setCustomId(DISCORD_MODAL_SUBMIT_ID)
      .setTitle('Add or Update Your Birthday');

    const dateField = new TextInputBuilder()
      .setCustomId('birth_date')
      .setLabel('Birthday (YYYY-MM-DD, MM-DD, or Nov 28)')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('e.g. 1998-04-15 or Nov 28')
      .setRequired(true)
      .setMaxLength(32);

    const tzField = new TextInputBuilder()
      .setCustomId('timezone')
      .setLabel('Time Zone Offset (Optional)')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder(`Default: ${guildConfig.defaultTimezoneLabel} (e.g. EST, UTC+05:30, JST)`)
      .setRequired(false)
      .setMaxLength(24);

    const notesField = new TextInputBuilder()
      .setCustomId('notes')
      .setLabel('Optional Note')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('e.g. Prefers morning greeting')
      .setRequired(false)
      .setMaxLength(160);

    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(dateField),
      new ActionRowBuilder<TextInputBuilder>().addComponents(tzField),
      new ActionRowBuilder<TextInputBuilder>().addComponents(notesField)
    );

    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId === DISCORD_BUTTON_REMOVE_SELF) {
    const removed = await deleteBirthdayByUsername(
      guildConfig.ownerUid,
      guildConfig.id,
      interaction.user.username
    );
    await interaction.reply({
      content: removed
        ? 'Your birthday has been removed from this server’s schedule.'
        : 'No scheduled birthday was found under your Discord username.',
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId.startsWith(DISCORD_SCAN_COMMIT_PREFIX)) {
    const payload = interaction.customId.slice(DISCORD_SCAN_COMMIT_PREFIX.length);
    const [scanToken, rawStrategy] = payload.split(':');
    const conflictStrategy: 'overwrite' | 'skip' = rawStrategy === 'skip' ? 'skip' : 'overwrite';
    const committed = await commitPendingChannelScan({
      scanToken: scanToken || '',
      ownerKey: `discord:${interaction.user.id}`,
      guildConfigId: guildConfig.id,
      ownerUid: guildConfig.ownerUid,
      conflictStrategy,
    });
    if (!committed.ok) {
      await interaction.reply({ content: committed.error, ephemeral: true });
      return;
    }
    const embed = new EmbedBuilder()
      .setTitle('Channel Scan Imported')
      .setDescription(
        `Saved birthdays from **${committed.channelName}**: **${committed.result.inserted}** new added, **${committed.result.updated}** updated, **${committed.result.skipped}** skipped.`
      )
      .setColor(0x16a34a);
    await interaction.update({ embeds: [embed], components: [] });
    return;
  }

  if (interaction.customId.startsWith(DISCORD_SCAN_CANCEL_PREFIX)) {
    const scanToken = interaction.customId.slice(DISCORD_SCAN_CANCEL_PREFIX.length);
    const cancelled = cancelPendingChannelScan({
      scanToken,
      ownerKey: `discord:${interaction.user.id}`,
      guildConfigId: guildConfig.id,
    });
    if (!cancelled) {
      await interaction.reply({
        content: 'This scan preview has already expired or belongs to another admin.',
        ephemeral: true,
      });
      return;
    }
    const embed = new EmbedBuilder()
      .setTitle('Channel Scan Cancelled')
      .setDescription('No birthdays were imported.')
      .setColor(0x64748b);
    await interaction.update({ embeds: [embed], components: [] });
  }
}

async function handleLiveModalSubmit(interaction: ModalSubmitInteraction): Promise<void> {
  if (interaction.customId !== DISCORD_MODAL_SUBMIT_ID) return;
  if (!interaction.guildId) {
    await interaction.reply({ content: 'This form must be submitted from a Discord server.', ephemeral: true });
    return;
  }

  const guildConfig = await resolveOrAutoConnectGuild(
    interaction.guildId,
    interaction.guild,
    interaction.channelId
  );
  if (!guildConfig) {
    await interaction.reply({
      content: `Unable to initialize CakePing for this server (${interaction.guildId}). Please try again in a moment.`,
      ephemeral: true,
    });
    return;
  }

  const dateInput = interaction.fields.getTextInputValue('birth_date');
  const timezoneInput = interaction.fields.getTextInputValue('timezone');
  const notes = interaction.fields.getTextInputValue('notes');

  const result = await processDiscordModalSubmission(guildConfig, {
    username: interaction.user.username,
    nickname: extractDiscordMemberNickname(interaction.member, interaction.user),
    discordUserId: interaction.user.id,
    dateInput,
    timezoneInput,
    notes,
  });

  const embed = new EmbedBuilder()
    .setTitle(result.title)
    .setDescription(result.message)
    .setColor(result.ok ? 0x16a34a : 0xdc2626);

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleLiveDiscordInteraction(interaction: ChatInputCommandInteraction): Promise<void> {
  if (interaction.commandName !== 'birthday') return;
  if (!interaction.guildId) {
    await interaction.reply({ content: 'CakePing commands must be used inside a Discord server.', ephemeral: true });
    return;
  }

  const guildConfig = await resolveOrAutoConnectGuild(
    interaction.guildId,
    interaction.guild,
    interaction.channelId
  );
  if (!guildConfig) {
    await interaction.reply({
      content: `Unable to initialize CakePing for this server (${interaction.guildId}). Please try again in a moment.`,
      ephemeral: true,
    });
    return;
  }

  const subcommand = interaction.options.getSubcommand();
  if (subcommand === 'panel') {
    const webSubmitUrl =
      guildConfig.submissionSlug && guildConfig.submissionEnabled
        ? getCakePingSubmitUrl(guildConfig.submissionSlug)
        : undefined;
    const posted = await postBirthdayPanelToChannel(guildConfig, {
      channelId: interaction.channelId,
      webSubmitUrl,
    });
    await interaction.reply({
      content:
        posted.status === 'sent'
          ? 'Posted the interactive birthday card above! Tip: pin it so server members can add or update their birthday anytime.'
          : posted.errorMessage || 'Unable to post birthday card in this channel.',
      ephemeral: true,
    });
    return;
  }

  if (subcommand === 'scan') {
    const canManageServer =
      interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ||
      interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
    if (!canManageServer) {
      await interaction.reply({
        content: 'Only server admins or moderators with Manage Server permission can run `/birthday scan`.',
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });
    const targetChannel = interaction.options.getChannel('channel');
    const targetChannelId = targetChannel?.id || interaction.channelId;
    const limit = interaction.options.getInteger('limit') ?? 200;
    const defaultMonth = interaction.options.getInteger('month');

    const scan = await scanDiscordChannelForBirthdays(guildConfig, {
      channelId: targetChannelId,
      limit,
      defaultMonth,
      ownerKey: `discord:${interaction.user.id}`,
    });

    if (scan.status !== 'ok') {
      const errorEmbed = new EmbedBuilder()
        .setTitle(
          scan.status === 'missing_intent'
            ? 'Message Content Intent Required'
            : 'Unable to Scan Channel'
        )
        .setDescription(scan.message)
        .setColor(scan.status === 'missing_intent' ? 0xd97706 : 0xdc2626);
      await interaction.editReply({ embeds: [errorEmbed] });
      return;
    }

    if (scan.preview.validRows.length === 0 || !scan.scanToken) {
      const emptyEmbed = new EmbedBuilder()
        .setTitle(`No Birthdays Found in ${scan.channelName}`)
        .setDescription(scan.message)
        .setColor(0x64748b);
      await interaction.editReply({ embeds: [emptyEmbed] });
      return;
    }

    const previewLines = scan.preview.validRows.slice(0, 15).map((row) => {
      const dateLabel = formatBirthdayDisplay(row.birthMonth, row.birthDay, row.birthYear);
      const tag = row.discordUserId ? `<@${row.discordUserId}>` : `@${row.username}`;
      const badge = row.status === 'existing_conflict' ? 'Update' : 'New';
      return `• ${tag} — **${dateLabel}** (${row.timezoneLabel}) · *${badge}*`;
    });
    if (scan.preview.validRows.length > 15) {
      previewLines.push(`…and **${scan.preview.validRows.length - 15}** more matched member(s).`);
    }

    const previewEmbed = new EmbedBuilder()
      .setTitle(`Birthday Scan Preview · ${scan.channelName}`)
      .setDescription(
        `Scanned **${scan.messagesScanned}** messages and matched **${scan.preview.validRows.length}** member(s) (**${scan.preview.summary.newCount}** new, **${scan.preview.summary.existingConflictCount}** existing).\n\n${previewLines.join('\n')}`
      )
      .setColor(0x4f46e5)
      .setFooter({ text: 'Preview expires in 10 minutes · Real Discord User IDs attached for @mentions' });

    const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${DISCORD_SCAN_COMMIT_PREFIX}${scan.scanToken}:overwrite`)
        .setLabel(`Import All (${scan.preview.validRows.length})`)
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${DISCORD_SCAN_COMMIT_PREFIX}${scan.scanToken}:skip`)
        .setLabel(`Import New Only (${scan.preview.summary.newCount})`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(scan.preview.summary.newCount === 0),
      new ButtonBuilder()
        .setCustomId(`${DISCORD_SCAN_CANCEL_PREFIX}${scan.scanToken}`)
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Danger)
    );

    await interaction.editReply({ embeds: [previewEmbed], components: [actionRow] });
    return;
  }

  if (subcommand === 'list') {
    await interaction.deferReply();
    const entries = await listBirthdaysForGuild(guildConfig.id);
    const resolvedNicknames = await resolveDiscordNicknamesForGuild(
      guildConfig.ownerUid,
      guildConfig.id,
      guildConfig.guildId,
      entries
    ).catch(() => new Map<number, string>());

    const embedBatches = buildDiscordMonthlyListEmbedBatches(
      guildConfig.guildName,
      entries,
      resolvedNicknames
    );

    await interaction.editReply({
      embeds: embedBatches[0],
      allowedMentions: { parse: [] },
    });

    for (let i = 1; i < embedBatches.length; i++) {
      await interaction.followUp({
        embeds: embedBatches[i],
        allowedMentions: { parse: [] },
      });
    }
    return;
  }

  const args: Record<string, string> = {};

  if (subcommand === 'set') {
    const explicitUser = interaction.options.getString('user');
    const isSelf =
      !explicitUser ||
      normalizeUsername(explicitUser) === normalizeUsername(interaction.user.username);
    args.user = explicitUser || interaction.user.username;
    const explicitNick = interaction.options.getString('nickname');
    if (explicitNick) {
      args.nickname = explicitNick;
    } else if (isSelf) {
      const callerNick = extractDiscordMemberNickname(interaction.member, interaction.user);
      if (callerNick) args.nickname = callerNick;
    }
    if (isSelf) {
      args.discord_user_id = interaction.user.id;
    }
    args.date = interaction.options.getString('date', true);
    const tz = interaction.options.getString('timezone');
    if (tz) args.timezone = tz;
    const notes = interaction.options.getString('notes');
    if (notes) args.notes = notes;
  } else if (subcommand === 'upcoming') {
    const days = interaction.options.getInteger('days');
    if (days) args.days = String(days);
  } else if (subcommand === 'remove') {
    args.user = interaction.options.getString('user', true);
  } else if (subcommand === 'channel') {
    const target = interaction.options.getChannel('target', true);
    args.name = `#${target.name}`;
    args.channel_id = target.id;
    const upcomingDays = interaction.options.getInteger('upcoming_days');
    if (upcomingDays) args.upcoming_days = String(upcomingDays);
    const hour = interaction.options.getInteger('hour');
    if (hour !== null) args.hour = String(hour);
  } else if (subcommand === 'import') {
    args.entries = interaction.options.getString('entries', true);
  }

  const result = await executeSlashCommand(guildConfig, { subcommand, args });
  const embed = new EmbedBuilder()
    .setTitle(result.title)
    .setDescription(result.reply)
    .setColor(result.ok ? 0x4f46e5 : 0xdc2626);

  if (result.fields && result.fields.length > 0) {
    embed.addFields(
      result.fields.slice(0, 25).map((f) => ({
        name: f.name,
        value: f.value,
        inline: true,
      }))
    );
  }

  await interaction.reply({ embeds: [embed] });
}

function attachDiscordClientHandlers(client: Client, hasMessageContentIntent: boolean): void {
  client.once('ready', async (readyClient) => {
    discordBotReady = true;
    discordBotTag = readyClient.user.tag;
    discordMessageContentEnabled = hasMessageContentIntent;
    discordLastError = null;
    await logger.info(
      'discord_bot',
      'bot_ready',
      `Connected to Discord as ${readyClient.user.tag}${
        hasMessageContentIntent ? ' (Message Content Intent active)' : ' (without Message Content Intent)'
      }`
    );
    // Automatically connect every Discord server the bot is already a member of
    await syncConnectedBotGuilds();
  });

  client.on('guildCreate', async (guild) => {
    await autoConnectDiscordGuild(guild);
  });

  client.on('interactionCreate', async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        await handleLiveDiscordInteraction(interaction);
      } else if (interaction.isButton()) {
        await handleLiveButtonInteraction(interaction);
      } else if (interaction.isModalSubmit()) {
        await handleLiveModalSubmit(interaction);
      }
    } catch (err) {
      await logger.error('discord_bot', 'interaction_failed', 'Failed to handle Discord interaction', {
        metadata: { error: err },
      });
      if (interaction.isChatInputCommand() || interaction.isButton() || interaction.isModalSubmit()) {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({
            content: 'An internal error occurred while processing this interaction.',
            ephemeral: true,
          });
        } else if (interaction.deferred && !interaction.replied) {
          await interaction.editReply({
            content: 'An internal error occurred while processing this interaction.',
          });
        }
      }
    }
  });

  client.on('error', async (err) => {
    await logger.error('discord_bot', 'client_error', err.message);
  });
}

export async function startDiscordBotIfConfigured(): Promise<void> {
  if (isAiStudioTestServer()) {
    await logger.info(
      'discord_bot',
      'bot_skipped_test_server',
      `Skipped Discord Gateway connection on test server; live bot runs at ${getCakePingLiveBaseUrl()}`
    );
    return;
  }
  const token = getConfiguredDiscordBotToken();
  const clientId = getConfiguredDiscordClientId();
  if (!token) {
    discordLastError = null;
    return;
  }
  discordLastError = null;

  try {
    if (clientId) {
      const rest = new REST({ version: '10' }).setToken(token);
      await rest.put(Routes.applicationCommands(clientId), {
        body: buildDiscordSlashCommandsPayload(),
      });
      await logger.info('discord_bot', 'slash_commands_registered', 'Registered /birthday slash commands globally');
    }

    const fullClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
      ],
    });
    attachDiscordClientHandlers(fullClient, true);
    discordClient = fullClient;

    try {
      await fullClient.login(token);
    } catch (loginErr) {
      const errMsg = loginErr instanceof Error ? loginErr.message : String(loginErr);
      if (/disallowed intents/i.test(errMsg)) {
        fullClient.destroy();
        discordMessageContentEnabled = false;
        await logger.warn(
          'discord_bot',
          'message_content_intent_disabled',
          'Message Content Intent is not enabled in Discord Developer Portal; falling back to base intents (enable it to use /birthday scan).'
        );

        const fallbackClient = new Client({
          intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
        });
        attachDiscordClientHandlers(fallbackClient, false);
        discordClient = fallbackClient;
        await fallbackClient.login(token);
      } else {
        throw loginErr;
      }
    }
  } catch (error) {
    discordBotReady = false;
    discordMessageContentEnabled = false;
    const errMsg = error instanceof Error ? error.message : String(error);
    discordLastError = errMsg.slice(0, 240);
    await logger.error('discord_bot', 'bot_startup_failed', 'Failed to start Discord bot client', {
      metadata: { error: errMsg },
    });
  }
}

export async function stopDiscordBot(): Promise<void> {
  if (discordClient) {
    discordClient.destroy();
    discordClient = null;
    discordBotReady = false;
    discordBotTag = null;
    discordMessageContentEnabled = false;
  }
}

export { formatTimezoneOffset };
