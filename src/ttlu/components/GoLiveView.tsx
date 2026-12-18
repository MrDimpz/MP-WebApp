import React, { useState } from 'react';
import { Hash, Plus, Radio, RefreshCw, RotateCcw, Save, Send, X } from 'lucide-react';
import type {
  AnnouncedLiveRoomRecord,
  AutoRestartStatus,
  DiscordChannelSummary,
  NameDisplayMode,
  PublicBotConfig,
  TikTokStreamStatus,
} from '../types';
import {
  buildLiveDiscordPreview,
  isSafeHttpUrl,
  LIVE_PLACEHOLDER_DOCS,
} from '../utils/templatePreview';

interface GoLiveViewProps {
  config: PublicBotConfig;
  streams?: TikTokStreamStatus[];
  discordChannels?: DiscordChannelSummary[];
  announcedLiveRooms?: Record<string, AnnouncedLiveRoomRecord>;
  autoRestart?: AutoRestartStatus;
  liveAlertsSent?: number;
  channelName?: string | null;
  saving: boolean;
  dirty: boolean;
  testLiveBusy: boolean;
  onChange: (patch: Partial<PublicBotConfig>) => void;
  onSave: () => void;
  onResetLiveDefaults: () => void;
  onTestLiveAlert: (streamer: string, streamTitle: string, streamerNickname?: string) => void;
}

const COLOR_SWATCHES = [
  { hex: '#FE2C55', label: 'TikTok Rose' },
  { hex: '#5865F2', label: 'Discord Blurple' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#F59E0B', label: 'Amber Gold' },
  { hex: '#0EA5E9', label: 'Sky Blue' },
  { hex: '#8B5CF6', label: 'Violet' },
];

const CREATOR_DISPLAY_MODES: Array<{ value: NameDisplayMode; label: string; example: string }> = [
  { value: 'nickname', label: 'nickname', example: 'Luverly' },
  { value: 'username', label: 'username', example: '@luverlycuppatea' },
  { value: 'both', label: 'both', example: 'Luverly (@luverlycuppatea)' },
  { value: 'linked', label: 'linked', example: 'Clickable Markdown Link' },
];

type EditableLiveField =
  | 'livePingContent'
  | 'liveEmbedTitle'
  | 'liveEmbedDescription'
  | 'liveEmbedAuthorName'
  | 'liveEmbedFooterText'
  | 'liveEmbedFieldStatusValue'
  | 'liveEmbedFieldTitleValue'
  | 'liveEmbedFieldStreamValue';

function renderDiscordMarkdown(text: string, highlightMentions = false): React.ReactNode[] {
  const lines = text.split('\n');
  const output: React.ReactNode[] = [];

  lines.forEach((line, lineIdx) => {
    const tokenRegex =
      /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s]+|@here|@everyone|<@&\d+>|<@!?\d+>)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        output.push(
          <React.Fragment key={`t-${lineIdx}-${lastIndex}`}>
            {line.slice(lastIndex, match.index)}
          </React.Fragment>
        );
      }

      const token = match[0];
      const key = `m-${lineIdx}-${match.index}`;

      if (token.startsWith('**') && token.endsWith('**')) {
        output.push(
          <strong key={key} className="font-semibold text-[#F2F3F5]">
            {token.slice(2, -2)}
          </strong>
        );
      } else if (token.startsWith('[')) {
        const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
        if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
          const cleanLabel = linkMatch[1].replace(/\\([[\]()])/g, '$1');
          output.push(
            <a
              key={key}
              href={linkMatch[2]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#00A8FC] hover:underline"
            >
              {cleanLabel}
            </a>
          );
        } else {
          output.push(<React.Fragment key={key}>{token}</React.Fragment>);
        }
      } else if (token.startsWith('http://') || token.startsWith('https://')) {
        if (isSafeHttpUrl(token)) {
          output.push(
            <a
              key={key}
              href={token}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#00A8FC] hover:underline break-all"
            >
              {token}
            </a>
          );
        } else {
          output.push(<React.Fragment key={key}>{token}</React.Fragment>);
        }
      } else if (
        highlightMentions &&
        (token === '@here' ||
          token === '@everyone' ||
          token.startsWith('<@&') ||
          token.startsWith('<@'))
      ) {
        const displayMention = token.startsWith('<@&')
          ? '@Live-Alerts'
          : token.startsWith('<@')
            ? '@Member'
            : token;
        output.push(
          <span
            key={key}
            className="rounded bg-[#5865F2]/30 px-1 py-0.5 font-medium text-[#C9CDFB]"
          >
            {displayMention}
          </span>
        );
      } else {
        output.push(<React.Fragment key={key}>{token}</React.Fragment>);
      }

      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      output.push(
        <React.Fragment key={`tail-${lineIdx}-${lastIndex}`}>
          {line.slice(lastIndex)}
        </React.Fragment>
      );
    }

    if (lineIdx < lines.length - 1) {
      output.push(<br key={`br-${lineIdx}`} />);
    }
  });

  return output;
}

function getInitials(name: string): string {
  const clean = name.replace(/^@+/, '').trim();
  if (!clean) return 'TT';
  const parts = clean.split(/[\s_.-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function GoLiveView({
  config,
  streams = [],
  discordChannels = [],
  announcedLiveRooms = {},
  autoRestart,
  liveAlertsSent = 0,
  channelName,
  saving,
  dirty,
  testLiveBusy,
  onChange,
  onSave,
  onResetLiveDefaults,
  onTestLiveAlert,
}: GoLiveViewProps) {
  const [activeField, setActiveField] = useState<EditableLiveField>('liveEmbedDescription');
  const [newLiveCreatorInput, setNewLiveCreatorInput] = useState('');
  const [sampleStreamTitle, setSampleStreamTitle] = useState(
    'Chill stream & team hangout! Come say hi ✨'
  );
  const [sampleNickname, setSampleNickname] = useState('');

  const mainCreators =
    Array.isArray(config.tiktokUsernames) && config.tiktokUsernames.length > 0
      ? config.hasConfiguredTiktokUsername
        ? config.tiktokUsernames
        : config.tiktokUsernames.filter((u) => u.toLowerCase() !== 'creator_live')
      : [];

  const extraLiveCreators = Array.isArray(config.liveUsernames) ? config.liveUsernames : [];

  // Deduplicated effective Go-Live creator list
  const effectiveCreators: Array<{ handle: string; source: 'studio' | 'golive' | 'both' }> = [];
  const seenKeys = new Map<string, number>();

  if (config.liveUseMainCreators) {
    for (const handle of mainCreators) {
      const key = handle.toLowerCase();
      if (!seenKeys.has(key)) {
        seenKeys.set(key, effectiveCreators.length);
        effectiveCreators.push({ handle, source: 'studio' });
      }
    }
  }
  for (const handle of extraLiveCreators) {
    const key = handle.toLowerCase();
    const existingIdx = seenKeys.get(key);
    if (existingIdx !== undefined) {
      effectiveCreators[existingIdx].source = 'both';
    } else {
      seenKeys.set(key, effectiveCreators.length);
      effectiveCreators.push({ handle, source: 'golive' });
    }
  }

  const [previewStreamer, setPreviewStreamer] = useState<string>(
    effectiveCreators[0]?.handle || config.tiktokUsernames?.[0] || 'creator_live'
  );

  const activePreviewStreamer = effectiveCreators.some(
    (c) => c.handle.toLowerCase() === previewStreamer.toLowerCase()
  )
    ? previewStreamer
    : effectiveCreators[0]?.handle || config.tiktokUsernames?.[0] || 'creator_live';

  const liveCreatorChannels = config.liveCreatorChannels || {};
  const liveCreatorNicknames = config.liveCreatorNicknames || {};
  const mainCreatorChannels = config.creatorChannels || {};
  const useSeparateChannel = Boolean(config.liveUseSeparateChannel);
  const liveNameMode: NameDisplayMode = config.liveNameDisplayMode || 'both';

  const handleAddLiveCreators = () => {
    const rawParts = newLiveCreatorInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawParts.length === 0) return;

    const existingLower = new Set(extraLiveCreators.map((c) => c.toLowerCase()));
    const merged = [...extraLiveCreators];
    const nextLiveChannels = { ...liveCreatorChannels };
    let addedInlineChannel = false;
    let lastAdded = '';

    for (const part of rawParts) {
      let handlePart = part;
      let channelPart = '';
      const inlineMatch = part.match(/^(.+?)\s*[:=]\s*(\d{16,22})$/);
      if (inlineMatch) {
        handlePart = inlineMatch[1];
        channelPart = inlineMatch[2];
      }

      const handle = handlePart
        .trim()
        .replace(/^@+/, '')
        .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '')
        .split(/[/?#]/)[0]
        .trim();

      if (!handle) continue;
      const key = handle.toLowerCase();
      if (channelPart) {
        nextLiveChannels[key] = channelPart;
        addedInlineChannel = true;
      }
      if (!existingLower.has(key) && merged.length < 25) {
        existingLower.add(key);
        merged.push(handle);
      }
      lastAdded = handle;
    }

    onChange({
      liveUsernames: merged,
      liveCreatorChannels: nextLiveChannels,
      ...(addedInlineChannel ? { liveUseSeparateChannel: true } : {}),
    });
    if (lastAdded) setPreviewStreamer(lastAdded);
    setNewLiveCreatorInput('');
  };

  const handleRemoveExtraCreator = (handleToRemove: string) => {
    const lowerToRemove = handleToRemove.toLowerCase();
    const filtered = extraLiveCreators.filter((c) => c.toLowerCase() !== lowerToRemove);
    const nextLiveChannels = { ...liveCreatorChannels };
    const nextNicknames = { ...liveCreatorNicknames };
    const stillInMain =
      config.liveUseMainCreators && mainCreators.some((m) => m.toLowerCase() === lowerToRemove);
    if (!stillInMain) {
      delete nextLiveChannels[lowerToRemove];
      delete nextNicknames[lowerToRemove];
    }
    onChange({
      liveUsernames: filtered,
      liveCreatorChannels: nextLiveChannels,
      liveCreatorNicknames: nextNicknames,
    });
  };

  const handleLiveChannelChange = (handle: string, rawValue: string) => {
    const key = handle.toLowerCase();
    const cleaned = rawValue.replace(/[^\d]/g, '').slice(0, 22);
    const nextChannels = { ...liveCreatorChannels };
    if (cleaned) {
      nextChannels[key] = cleaned;
    } else {
      delete nextChannels[key];
    }
    onChange({
      liveCreatorChannels: nextChannels,
      ...(cleaned ? { liveUseSeparateChannel: true } : {}),
    });
  };

  const handleCreatorNicknameChange = (handle: string, rawValue: string) => {
    const key = handle.toLowerCase();
    const cleaned = rawValue.slice(0, 80);
    const nextNicknames = { ...liveCreatorNicknames };
    if (cleaned.trim()) {
      nextNicknames[key] = cleaned;
    } else {
      delete nextNicknames[key];
    }
    onChange({ liveCreatorNicknames: nextNicknames });
  };

  const insertPlaceholder = (token: string) => {
    const current = String(config[activeField] ?? '');
    const needsSpace = current.length > 0 && !current.endsWith(' ') && !current.endsWith('\n');
    onChange({ [activeField]: `${current}${needsSpace ? ' ' : ''}${token}` });
  };

  const streamByUser = new Map(
    streams
      .filter((s) => s.username)
      .map((s) => [String(s.username).toLowerCase(), s])
  );
  const channelNameById = new Map(discordChannels.map((c) => [c.id, c.name]));

  const previewKey = activePreviewStreamer.toLowerCase();
  const previewChannelId = useSeparateChannel
    ? liveCreatorChannels[previewKey] ||
      config.liveDiscordChannelId ||
      mainCreatorChannels[previewKey] ||
      config.discordChannelId
    : mainCreatorChannels[previewKey] || config.discordChannelId;

  const previewChannelLabel = previewChannelId
    ? channelNameById.get(previewChannelId) || `channel-${previewChannelId.slice(-4)}`
    : channelName || 'go-live-alerts';

  const savedPreviewNickname = liveCreatorNicknames[previewKey] || '';
  const effectivePreviewNickname = savedPreviewNickname || sampleNickname.trim() || 'Creator Nickname';

  const previewStream = streamByUser.get(previewKey);
  const preview = buildLiveDiscordPreview(
    {
      streamer: activePreviewStreamer,
      streamerNickname: effectivePreviewNickname,
      streamTitle: previewStream?.streamTitle || sampleStreamTitle,
      viewerCount: 142,
      roomId: previewStream?.roomId || '749201948512',
    },
    config
  );

  const nowStr = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const hasPingMention =
    Boolean(preview.content) &&
    /(@here|@everyone|<@&\d+>|<@!?\d+>)/.test(preview.content);

  const defaultLiveChannelName = config.liveDiscordChannelId
    ? channelNameById.get(config.liveDiscordChannelId)
    : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      {/* Left Column: Go-Live Monitoring & Embed Customization (7 cols) */}
      <div className="xl:col-span-7 flex flex-col gap-6">
        {/* Section 1: Go-Live Monitor Controls, Separate Channel Option & Creator Routing */}
        <section className="rounded-xl border border-slate-800/80 bg-[#111827] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-rose-400 shrink-0" />
                <h2 className="text-base font-semibold text-slate-100">
                  Go-Live Alerts & Channel Routing
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Automatically post a Discord notification in the same style as Team Level-Ups whenever a monitored creator goes live on TikTok.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onResetLiveDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white border border-slate-700/80 rounded-lg hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={saving || !dirty}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  dirty
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-slate-800 text-slate-400 cursor-default'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : dirty ? 'Apply Changes' : 'Saved'}
              </button>
            </div>
          </div>

          {/* Primary Toggles: Go-Live Enabled & Auto-Restart on Server Reboot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-800 bg-[#0B0F17] cursor-pointer hover:border-slate-700 transition-colors">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  Enable Go-Live Notifications
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Post to Discord when creators go live ({liveAlertsSent} sent this session)
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.liveAlertsEnabled}
                onChange={(e) => onChange({ liveAlertsEnabled: e.target.checked })}
                className="h-4 w-4 accent-rose-500 rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-800 bg-[#0B0F17] cursor-pointer hover:border-slate-700 transition-colors">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  Auto-Restart on Server Reboot
                </div>
                <div
                  className="text-[11px] text-slate-400 mt-0.5 truncate"
                  title={autoRestart?.message || ''}
                >
                  {autoRestart?.message || 'Automatically resumes monitoring after server restarts'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.autoRestartMonitoring}
                onChange={(e) => onChange({ autoRestartMonitoring: e.target.checked })}
                className="h-4 w-4 accent-emerald-500 rounded cursor-pointer shrink-0"
              />
            </label>
          </div>

          {/* Dedicated Option: Push Go-Live Alerts to a Different Discord Channel */}
          <div
            className={`mb-5 rounded-lg border p-4 transition-colors ${
              useSeparateChannel
                ? 'border-indigo-500/50 bg-indigo-500/[0.06]'
                : 'border-slate-800 bg-[#0B0F17]'
            }`}
          >
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <Hash className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  Push Go-Live Alerts to a Different Discord Channel
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {useSeparateChannel
                    ? 'Go-Live alerts will be sent to the separate Go-Live channel ID(s) below instead of your Team Level-Up channel.'
                    : 'Currently posting Go-Live alerts to the same Discord channel(s) configured for Team Level-Ups.'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={useSeparateChannel}
                onChange={(e) => onChange({ liveUseSeparateChannel: e.target.checked })}
                className="h-4 w-4 accent-indigo-500 rounded cursor-pointer shrink-0"
              />
            </label>

            {useSeparateChannel && (
              <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-200">
                    Go-Live Discord Channel ID{' '}
                    <span className="font-mono text-slate-500">TTLU_LIVE_DISCORD_CHANNEL_ID</span>
                  </span>
                  {defaultLiveChannelName && (
                    <span className="font-mono text-[11px] text-emerald-400">
                      #{defaultLiveChannelName}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={config.liveDiscordChannelId}
                  onChange={(e) =>
                    onChange({
                      liveDiscordChannelId: e.target.value.replace(/[^\d]/g, ''),
                      liveUseSeparateChannel: true,
                    })
                  }
                  placeholder="Enter the 17–22 digit Discord Channel ID for Go-Live alerts"
                  className="w-full rounded-lg border border-indigo-500/40 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-slate-100 tabular-nums placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none transition-colors"
                />
                <span className="text-[11px] text-slate-400">
                  All Go-Live alerts will route here (or assign per-creator Go-Live Channel IDs in the list below).
                </span>
              </div>
            )}
          </div>

          {/* Add Extra Go-Live Creators */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-300">
              Add Extra Go-Live Creator(s)
            </span>
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center rounded-lg border border-slate-700/80 bg-[#0B0F17] focus-within:border-rose-500/80 transition-colors">
                <span className="pl-3 pr-1 text-sm font-mono text-slate-500 select-none">@</span>
                <input
                  type="text"
                  value={newLiveCreatorInput}
                  onChange={(e) => setNewLiveCreatorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLiveCreators();
                    }
                  }}
                  placeholder="streamer or streamer:CHANNEL_ID"
                  className="w-full bg-transparent py-2 pr-3 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleAddLiveCreators}
                disabled={!newLiveCreatorInput.trim() || extraLiveCreators.length >= 25}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            <label className="inline-flex items-center gap-2 mt-1 text-[11px] text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={config.liveUseMainCreators}
                onChange={(e) => onChange({ liveUseMainCreators: e.target.checked })}
                className="h-3.5 w-3.5 accent-rose-500 rounded cursor-pointer"
              />
              <span>Also watch all creators from Message Studio ({mainCreators.length})</span>
            </label>
          </div>

          {/* Monitored Go-Live Creators, Nicknames & Channel Routing Table */}
          <div className="mt-4 pt-4 border-t border-slate-800/70">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-slate-300">
                Go-Live Creators, Nicknames & Routing ({effectiveCreators.length})
              </span>
              <span className="text-slate-500">
                {useSeparateChannel
                  ? 'Optional nickname & per-creator Go-Live channel'
                  : 'Optional custom nickname (auto-fetched from TikTok if blank)'}
              </span>
            </div>

            {effectiveCreators.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 bg-[#0B0F17] px-4 py-5 text-center text-xs text-slate-400">
                No creators selected for Go-Live monitoring yet. Add a TikTok handle above or enable &ldquo;Also watch all creators from Message Studio&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/70 rounded-lg border border-slate-800 bg-[#0B0F17]">
                {effectiveCreators.map(({ handle, source }) => {
                  const key = handle.toLowerCase();
                  const isPreviewing = activePreviewStreamer.toLowerCase() === key;
                  const streamInfo = streamByUser.get(key);
                  const liveState = streamInfo?.state;
                  const customLiveChannel = liveCreatorChannels[key] || '';
                  const customNickname = liveCreatorNicknames[key] || '';
                  const effectiveChannelId = useSeparateChannel
                    ? customLiveChannel ||
                      config.liveDiscordChannelId ||
                      mainCreatorChannels[key] ||
                      config.discordChannelId
                    : mainCreatorChannels[key] || config.discordChannelId;
                  const resolvedName = effectiveChannelId
                    ? channelNameById.get(effectiveChannelId)
                    : null;
                  const announced = announcedLiveRooms[key];

                  return (
                    <div key={handle} className="flex flex-col gap-2 px-3.5 py-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewStreamer(handle)}
                          className="flex items-center gap-2 min-w-0 text-left group"
                        >
                          <span
                            className={`font-mono font-medium truncate transition-colors ${
                              isPreviewing
                                ? 'text-rose-400'
                                : 'text-slate-200 group-hover:text-white'
                            }`}
                          >
                            @{handle}
                          </span>
                          {liveState && (
                            <span
                              className={`text-[11px] font-mono whitespace-nowrap shrink-0 ${
                                liveState === 'connected'
                                  ? 'text-emerald-400'
                                  : liveState === 'waiting_live'
                                    ? 'text-amber-400'
                                    : liveState === 'error'
                                      ? 'text-red-400'
                                      : 'text-slate-500'
                              }`}
                            >
                              ·{' '}
                              {liveState === 'connected'
                                ? 'LIVE'
                                : liveState === 'waiting_live'
                                  ? 'Offline'
                                  : liveState === 'connecting'
                                    ? 'Checking'
                                    : liveState === 'error'
                                      ? 'Error'
                                      : liveState}
                            </span>
                          )}
                          {source === 'golive' && (
                            <span className="text-[10px] font-mono text-indigo-300/80 whitespace-nowrap shrink-0">
                              (Go-Live only)
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-2">
                          {resolvedName ? (
                            <span className="font-mono text-[11px] text-emerald-400 whitespace-nowrap">
                              #{resolvedName}
                            </span>
                          ) : !useSeparateChannel ? (
                            <span className="text-[11px] text-slate-500 whitespace-nowrap">
                              Same channel as Level-Ups
                            </span>
                          ) : null}
                          {source !== 'studio' && (
                            <button
                              type="button"
                              onClick={() => handleRemoveExtraCreator(handle)}
                              aria-label={`Remove @${handle} from extra Go-Live list`}
                              title={`Remove @${handle}`}
                              className="p-1 text-slate-500 hover:text-red-400 transition-colors shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className={`grid grid-cols-1 gap-2 ${
                          useSeparateChannel ? 'sm:grid-cols-2' : ''
                        }`}
                      >
                        <input
                          type="text"
                          value={customNickname}
                          onFocus={() => setPreviewStreamer(handle)}
                          onChange={(e) => handleCreatorNicknameChange(handle, e.target.value)}
                          placeholder="Creator nickname (optional — auto-fetched from TikTok)"
                          aria-label={`Creator nickname for @${handle}`}
                          className="w-full rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-rose-500/80 focus:outline-none"
                        />

                        {useSeparateChannel && (
                          <input
                            type="text"
                            value={customLiveChannel}
                            onFocus={() => setPreviewStreamer(handle)}
                            onChange={(e) => handleLiveChannelChange(handle, e.target.value)}
                            placeholder={
                              config.liveDiscordChannelId
                                ? `Default Go-Live (${config.liveDiscordChannelId})`
                                : 'Per-creator Go-Live Channel ID (optional)'
                            }
                            aria-label={`Go-Live Discord Channel ID for @${handle}`}
                            className="w-full rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                          />
                        )}
                      </div>

                      {streamInfo?.streamTitle && liveState === 'connected' && (
                        <div className="text-[11px] text-emerald-300/80 truncate">
                          Live now: &ldquo;{streamInfo.streamTitle}&rdquo;
                        </div>
                      )}
                      {announced?.announcedAt && (
                        <div className="text-[11px] text-slate-500">
                          Last Go-Live alert sent:{' '}
                          {new Date(announced.announcedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Creator Name Display Format (Nickname / Username / Both / Linked) */}
          <div className="mt-5 pt-5 border-t border-slate-800/80">
            <div className="flex items-baseline justify-between gap-4 mb-2.5">
              <span className="text-xs font-medium text-slate-300">
                Creator Name Display Format{' '}
                <span className="font-mono text-slate-500">TTLU_LIVE_NAME_DISPLAY_MODE</span>
              </span>
              <span className="text-xs text-slate-500">
                Controls how <code className="text-slate-300">{'{streamerName}'}</code> resolves
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CREATOR_DISPLAY_MODES.map((m) => {
                const active = liveNameMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => onChange({ liveNameDisplayMode: m.value })}
                    className={`flex flex-col items-start px-3 py-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-rose-500/70 bg-rose-500/10 text-white'
                        : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold">{m.label}</span>
                    <span className="text-[11px] text-slate-400 mt-0.5 truncate w-full">
                      {m.example}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 2: Go-Live Message & Embed Template Engine */}
        <section className="rounded-xl border border-slate-800/80 bg-[#111827] p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-100">
              Go-Live Discord Embed Style
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize the Go-Live embed in the exact same style as Team Level-Ups. Click any placeholder to insert it into the focused field.
            </p>
          </div>

          {/* Interactive Placeholder Insert Bar */}
          <div className="mb-5 p-3 rounded-lg bg-[#0B0F17] border border-slate-800/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-slate-400">
                Insert into: <span className="font-mono text-rose-400">{activeField}</span>
              </span>
              <span className="text-[11px] text-slate-500">
                {LIVE_PLACEHOLDER_DOCS.length} dynamic placeholders
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LIVE_PLACEHOLDER_DOCS.map((p) => (
                <button
                  key={p.token}
                  type="button"
                  onClick={() => insertPlaceholder(p.token)}
                  title={p.desc}
                  className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0"
                >
                  {p.token}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {/* Ping Content Above Embed */}
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Ping / Content Text Above Embed
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        livePingContent: `@everyone ${config.livePingContent || '🔴 **{streamerName}** is LIVE on TikTok!'}`,
                      })
                    }
                    className="text-[11px] font-mono text-slate-400 hover:text-rose-400 transition-colors whitespace-nowrap"
                  >
                    + @everyone
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        livePingContent: `@here ${config.livePingContent || '🔴 **{streamerName}** is LIVE on TikTok!'}`,
                      })
                    }
                    className="text-[11px] font-mono text-slate-400 hover:text-rose-400 transition-colors whitespace-nowrap"
                  >
                    + @here
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        livePingContent: `<@&123456789012345678> ${config.livePingContent || '🔴 **{streamerName}** is LIVE on TikTok!'}`,
                      })
                    }
                    className="text-[11px] font-mono text-slate-400 hover:text-rose-400 transition-colors whitespace-nowrap"
                  >
                    + Role Ping
                  </button>
                  {config.livePingContent && (
                    <button
                      type="button"
                      onClick={() => onChange({ livePingContent: '' })}
                      className="text-[11px] text-slate-500 hover:text-slate-300 transition-colors whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={config.livePingContent}
                onFocus={() => setActiveField('livePingContent')}
                onChange={(e) => onChange({ livePingContent: e.target.value })}
                placeholder="Leave blank to post only the embed without a ping line"
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-rose-500/80 focus:outline-none transition-colors"
              />
            </label>

            {/* Embed Title & Author */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">Embed Title</span>
                <input
                  type="text"
                  value={config.liveEmbedTitle}
                  onFocus={() => setActiveField('liveEmbedTitle')}
                  onChange={(e) => onChange({ liveEmbedTitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 focus:border-rose-500/80 focus:outline-none transition-colors"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">Author Header</span>
                <input
                  type="text"
                  value={config.liveEmbedAuthorName}
                  onFocus={() => setActiveField('liveEmbedAuthorName')}
                  onChange={(e) => onChange({ liveEmbedAuthorName: e.target.value })}
                  placeholder="TikTok Live · @{streamer}"
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-rose-500/80 focus:outline-none transition-colors"
                />
              </label>
            </div>

            {/* Embed Description */}
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-300">Embed Description</span>
              <textarea
                rows={3}
                value={config.liveEmbedDescription}
                onFocus={() => setActiveField('liveEmbedDescription')}
                onChange={(e) => onChange({ liveEmbedDescription: e.target.value })}
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 leading-relaxed focus:border-rose-500/80 focus:outline-none transition-colors resize-y"
              />
            </label>

            {/* Accent Color & Footer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">Embed Accent Color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={config.liveEmbedColor}
                    onChange={(e) => onChange({ liveEmbedColor: e.target.value })}
                    className="w-28 rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-slate-100 uppercase focus:border-rose-500/80 focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    {COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={`${sw.label} (${sw.hex})`}
                        aria-label={`Set Go-Live embed color to ${sw.label}`}
                        onClick={() => onChange({ liveEmbedColor: sw.hex })}
                        className={`w-6 h-6 rounded-md transition-transform hover:scale-105 ${
                          config.liveEmbedColor.toUpperCase() === sw.hex
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111827]'
                            : ''
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">Footer Text</span>
                <input
                  type="text"
                  value={config.liveEmbedFooterText}
                  onFocus={() => setActiveField('liveEmbedFooterText')}
                  onChange={(e) => onChange({ liveEmbedFooterText: e.target.value })}
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 focus:border-rose-500/80 focus:outline-none transition-colors"
                />
              </label>
            </div>

            {/* Display Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {[
                { key: 'liveEmbedShowThumbnail' as const, label: 'Streamer Avatar Thumbnail' },
                { key: 'liveEmbedShowFields' as const, label: 'Structured Info Fields' },
                { key: 'liveEmbedShowTimestamp' as const, label: 'Embed Timestamp' },
                {
                  key: 'liveEmbedUseStreamCover' as const,
                  label: 'Attach Live Cover as Banner',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-slate-800 bg-[#0B0F17] cursor-pointer hover:border-slate-700 transition-colors"
                >
                  <span className="text-xs font-medium text-slate-300 truncate">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={config[item.key]}
                    onChange={(e) => onChange({ [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-rose-500 rounded cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>

            {/* Editable 3 Inline Fields */}
            {config.liveEmbedShowFields && (
              <div className="pt-4 mt-1 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <input
                    type="text"
                    value={config.liveEmbedFieldStatusLabel}
                    onChange={(e) => onChange({ liveEmbedFieldStatusLabel: e.target.value })}
                    className="rounded-md border border-slate-800 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-semibold text-slate-300 focus:border-rose-500/80 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={config.liveEmbedFieldStatusValue}
                    onFocus={() => setActiveField('liveEmbedFieldStatusValue')}
                    onChange={(e) => onChange({ liveEmbedFieldStatusValue: e.target.value })}
                    className="rounded-md border border-slate-700/80 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:border-rose-500/80 focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <input
                    type="text"
                    value={config.liveEmbedFieldTitleLabel}
                    onChange={(e) => onChange({ liveEmbedFieldTitleLabel: e.target.value })}
                    className="rounded-md border border-slate-800 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-semibold text-slate-300 focus:border-rose-500/80 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={config.liveEmbedFieldTitleValue}
                    onFocus={() => setActiveField('liveEmbedFieldTitleValue')}
                    onChange={(e) => onChange({ liveEmbedFieldTitleValue: e.target.value })}
                    className="rounded-md border border-slate-700/80 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:border-rose-500/80 focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <input
                    type="text"
                    value={config.liveEmbedFieldStreamLabel}
                    onChange={(e) => onChange({ liveEmbedFieldStreamLabel: e.target.value })}
                    className="rounded-md border border-slate-800 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-semibold text-slate-300 focus:border-rose-500/80 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={config.liveEmbedFieldStreamValue}
                    onFocus={() => setActiveField('liveEmbedFieldStreamValue')}
                    onChange={(e) => onChange({ liveEmbedFieldStreamValue: e.target.value })}
                    className="rounded-md border border-slate-700/80 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:border-rose-500/80 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Banner URL & Cooldown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-800/80">
              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Custom Banner Image URL (optional)
                </span>
                <input
                  type="url"
                  value={config.liveEmbedBannerUrl}
                  onChange={(e) => onChange({ liveEmbedBannerUrl: e.target.value })}
                  placeholder="https://example.com/live-banner.png"
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:border-rose-500/80 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">Cooldown (minutes)</span>
                <input
                  type="number"
                  min={0}
                  max={720}
                  value={config.liveAlertCooldownMinutes}
                  onChange={(e) =>
                    onChange({
                      liveAlertCooldownMinutes: Math.min(
                        720,
                        Math.max(0, Number(e.target.value) || 0)
                      ),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:border-rose-500/80 focus:outline-none"
                />
                <span className="text-[11px] text-slate-500">
                  Prevents double pings on stream restart
                </span>
              </label>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Sticky Live Discord Go-Live Preview (5 cols) */}
      <div className="xl:col-span-5 xl:sticky xl:top-6 flex flex-col gap-5">
        {/* Preview Controls + Test Go-Live Alert Button */}
        <div className="rounded-xl border border-slate-800/80 bg-[#111827] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-200 block">
                Test Go-Live Notification
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                Mode: {liveNameMode} · {useSeparateChannel ? 'Separate channel' : 'Level-Up channel'}
              </span>
            </div>
            <button
              type="button"
              disabled={testLiveBusy}
              onClick={() =>
                onTestLiveAlert(
                  activePreviewStreamer,
                  sampleStreamTitle,
                  savedPreviewNickname || sampleNickname.trim() || undefined
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {testLiveBusy ? 'Sending...' : 'Send Test Go-Live'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">Preview Creator Nickname</span>
              <input
                type="text"
                value={savedPreviewNickname || sampleNickname}
                onChange={(e) => {
                  if (savedPreviewNickname) {
                    handleCreatorNicknameChange(activePreviewStreamer, e.target.value);
                  } else {
                    setSampleNickname(e.target.value);
                  }
                }}
                placeholder="Creator Nickname"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-rose-500/80 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">Preview Stream Title</span>
              <input
                type="text"
                value={sampleStreamTitle}
                onChange={(e) => setSampleStreamTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-200 focus:border-rose-500/80 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Authentic Discord Channel Preview Surface (Exact Level-Up Style) */}
        <div className="rounded-xl border border-slate-800/90 bg-[#313338] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#26282C] bg-[#2B2D31]">
            <div className="flex items-center gap-2 min-w-0">
              <Hash className="w-4 h-4 text-[#80848E] shrink-0" />
              <span className="text-sm font-semibold text-[#F2F3F5] truncate">
                {previewChannelLabel}
              </span>
            </div>
            <span className="text-xs text-[#949BA4] whitespace-nowrap shrink-0">
              Go-Live Embed Preview
            </span>
          </div>

          <div
            className={`px-4 py-4 transition-colors ${
              hasPingMention ? 'bg-[#F0B232]/[0.08]' : ''
            }`}
          >
            <div className="flex items-start gap-3.5">
              <img
                src="/assets/aistudio/Heart-Me-Flex_1d44d8ef.webp"
                alt="Team Level Bot avatar"
                className="w-10 h-10 rounded-full object-contain bg-[#1E1F22] p-0.5 shrink-0 select-none"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-[15px] font-medium text-[#F2F3F5]">
                    Team Level Bot
                  </span>
                  <span className="rounded bg-[#5865F2] px-1.5 py-[1px] text-[10px] font-semibold uppercase tracking-wide text-white leading-tight">
                    APP
                  </span>
                  <span className="text-[11px] text-[#949BA4] tabular-nums">
                    Today at {nowStr}
                  </span>
                </div>

                {preview.content && (
                  <div className="text-[14px] leading-[1.375rem] text-[#DBDEE1] mb-2 break-words">
                    {renderDiscordMarkdown(preview.content, true)}
                  </div>
                )}

                <div
                  className="rounded bg-[#2B2D31] border-l-4 px-4 py-3.5 max-w-[520px]"
                  style={{ borderLeftColor: preview.colorHex }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      {preview.authorName && (
                        <div className="text-xs font-semibold text-[#F2F3F5]">
                          {preview.authorName}
                        </div>
                      )}

                      {preview.title && (
                        <a
                          href={preview.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-[15px] font-semibold text-[#00A8FC] hover:underline leading-snug break-words"
                        >
                          {preview.title}
                        </a>
                      )}

                      {preview.description && (
                        <div className="text-[13.5px] leading-[1.45] text-[#DBDEE1] break-words">
                          {renderDiscordMarkdown(preview.description, false)}
                        </div>
                      )}

                      {preview.fields.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1.5">
                          {preview.fields.map((field, idx) => (
                            <div key={`${field.name}-${idx}`} className="min-w-0">
                              <div className="text-xs font-semibold text-[#F2F3F5] mb-0.5 truncate">
                                {field.name}
                              </div>
                              <div className="text-[13px] text-[#DBDEE1] leading-snug break-words">
                                {renderDiscordMarkdown(field.value, false)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {preview.showThumbnail && (
                      <div
                        className="w-16 h-16 rounded-lg shrink-0 flex flex-col items-center justify-center text-white font-display font-bold text-lg select-none"
                        style={{ backgroundColor: preview.colorHex }}
                        aria-label={`@${activePreviewStreamer} avatar preview`}
                      >
                        <span>{getInitials(effectivePreviewNickname || activePreviewStreamer)}</span>
                        <span className="text-[10px] font-mono font-medium opacity-90">
                          LIVE
                        </span>
                      </div>
                    )}
                  </div>

                  {preview.bannerUrl && (
                    <div className="mt-3 rounded overflow-hidden bg-[#1E1F22]">
                      <img
                        src={preview.bannerUrl}
                        alt="Go-Live banner preview"
                        referrerPolicy="no-referrer"
                        className="w-full max-h-44 object-cover"
                      />
                    </div>
                  )}

                  {(preview.footerText || preview.showTimestamp) && (
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#949BA4]">
                      {preview.footerText && <span>{preview.footerText}</span>}
                      {preview.footerText && preview.showTimestamp && (
                        <span aria-hidden="true">•</span>
                      )}
                      {preview.showTimestamp && (
                        <span className="tabular-nums">Today at {nowStr}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-[#26282C] bg-[#2B2D31]/70 flex items-center justify-between text-xs text-[#949BA4]">
            <span>
              {preview.content
                ? hasPingMention
                  ? 'Push ping active — mentions outside the embed notify members.'
                  : 'Plain-text announcement line enabled above embed.'
                : 'Embed-only mode — leave Ping Content blank for silent Go-Live embeds.'}
            </span>
          </div>
        </div>

        {/* Resolved Placeholder Values Inspector */}
        <div className="rounded-xl border border-slate-800/80 bg-[#111827] p-4">
          <h3 className="text-xs font-semibold text-slate-300 mb-3">
            Resolved Go-Live Placeholders
          </h3>
          <div className="divide-y divide-slate-800/70 text-xs">
            {[
              ['{streamerName}', preview.context.streamerName],
              ['{nickname}', preview.context.nickname],
              ['{handle}', preview.context.handle],
              ['{streamTitle}', preview.context.streamTitle],
              ['{streamUrl}', preview.context.streamUrl],
              ['{viewerCount}', preview.context.viewerCount],
            ].map(([key, val]) => (
              <div key={key} className="py-1.5 flex items-baseline justify-between gap-4">
                <span className="font-mono text-slate-400 shrink-0">{key}</span>
                <span className="font-mono text-slate-200 text-right truncate" title={val}>
                  {val}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
