import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileUp,
  Layers,
  MessageSquareText,
  Radar,
  Sparkles,
} from 'lucide-react';
import type {
  ChannelScanPreviewResponse,
  CollationPreview,
  DiscordBotInfo,
  GuildConfig,
  TimezoneOption,
} from '../types/api';

const SAMPLE_DISCORD_CHAT = `October 12, 2024
maya_chen — 10/12/2024 3:42 PM
hey everyone! my bday is oct 12, PST

devon_brooks
 — 10/12/2024 3:45 PM
haha nice, mine is July 4th 1996 (EST)

CakePing
APP
 — 10/12/2024 3:46 PM
Happy Birthday @maya_chen!

priya_nair — Yesterday at 9:15 AM
Born 28th of November 1998 IST

lukas_weber — Today at 11:02 AM
lol welcome everyone to the birthday thread!

kenji_sato — Today at 11:18 AM
putting mine down too: 03/19 UTC+9`;

const SAMPLE_STRUCTURED_BATCH = `username,date,timezone,notes
@hannah_lee, 1995-04-18, UTC-08:00, Community host
marcus_dev - Nov 28 (EST)
aisha_k | 07/04/1999 | UTC+05:30 | Moderation team
carlos_m: March 3, 2001 (UTC+01:00)
naomi_t 12/14 JST
maya_chen, 1996-12-06, UTC-08:00, Existing member update check`;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FORMAT_LABELS: Record<NonNullable<CollationPreview['detectedFormat']>, string> = {
  discord_chat: 'Smart Discord Chat Copy-Paste',
  discord_scan: 'Live Discord Channel Scan',
  structured: 'Structured List / CSV',
  json: 'JSON Array',
};

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

interface CollateViewProps {
  guild: GuildConfig;
  timezones: TimezoneOption[];
  discordBot: DiscordBotInfo | null;
  onPreview: (
    rawText: string,
    defaultTimezoneOffset: number,
    defaultMonth: number | null
  ) => Promise<CollationPreview>;
  onCommit: (
    rawText: string,
    defaultTimezoneOffset: number,
    conflictStrategy: 'skip' | 'overwrite',
    defaultMonth: number | null
  ) => Promise<{ result: { inserted: number; updated: number; skipped: number }; invalidCount: number }>;
  onPreviewChannelScan: (params: {
    channelId?: string;
    limit: number;
    defaultTimezoneOffset: number;
    defaultMonth?: number | null;
  }) => Promise<ChannelScanPreviewResponse>;
  onCommitChannelScan: (
    scanToken: string,
    conflictStrategy: 'skip' | 'overwrite'
  ) => Promise<{
    result: { inserted: number; updated: number; skipped: number };
    channelName: string;
    totalScannedRows: number;
  }>;
}

export function CollateView({
  guild,
  timezones,
  discordBot,
  onPreview,
  onCommit,
  onPreviewChannelScan,
  onCommitChannelScan,
}: CollateViewProps) {
  const [activeTab, setActiveTab] = useState<'paste' | 'scan'>('paste');

  // Shared options
  const [defaultTzOffset, setDefaultTzOffset] = useState(guild.defaultTimezoneOffset);
  const [defaultMonth, setDefaultMonth] = useState<number | null>(null);
  const [conflictStrategy, setConflictStrategy] = useState<'overwrite' | 'skip'>('overwrite');

  const selectedMonthLabel = defaultMonth
    ? MONTH_OPTIONS.find((m) => m.value === defaultMonth)?.label ?? null
    : null;

  const handleDefaultMonthChange = (rawVal: string) => {
    const parsed = rawVal ? Number(rawVal) : null;
    setDefaultMonth(parsed && parsed >= 1 && parsed <= 12 ? parsed : null);
    setPreview(null);
    setScanResult(null);
    setError(null);
    setScanError(null);
  };

  // Option B: Smart Copy-Paste state
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<CollationPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commitMessage, setCommitMessage] = useState<string | null>(null);

  // Option A: Automatic Discord Channel Scan state
  const [scanChannelId, setScanChannelId] = useState(guild.notificationChannelId || '');
  const [scanLimit, setScanLimit] = useState(200);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanCommitting, setScanCommitting] = useState(false);
  const [scanResult, setScanResult] = useState<ChannelScanPreviewResponse | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanCommitMessage, setScanCommitMessage] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        setPreview(null);
        setCommitMessage(null);
        setError(null);
      }
    };
    reader.readAsText(file);
  };

  const handleRunPreview = async () => {
    if (!rawText.trim()) {
      setError('Paste a Discord channel selection, username/date list, or upload a file first.');
      return;
    }
    setError(null);
    setCommitMessage(null);
    setLoading(true);
    try {
      const result = await onPreview(rawText, defaultTzOffset, defaultMonth);
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse input.');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!rawText.trim()) return;
    setError(null);
    setCommitting(true);
    try {
      const { result, invalidCount } = await onCommit(
        rawText,
        defaultTzOffset,
        conflictStrategy,
        defaultMonth
      );
      setCommitMessage(
        `Collation saved: ${result.inserted} new member(s) added, ${result.updated} updated, ${result.skipped} skipped${
          invalidCount > 0 ? `, ${invalidCount} invalid row(s) ignored` : ''
        }.`
      );
      setPreview(null);
      setRawText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to commit collated entries.');
    } finally {
      setCommitting(false);
    }
  };

  const handleRunChannelScan = async () => {
    setScanError(null);
    setScanCommitMessage(null);
    setScanLoading(true);
    try {
      const cleanedId = scanChannelId.replace(/[^\d]/g, '').trim();
      const result = await onPreviewChannelScan({
        channelId: cleanedId || undefined,
        limit: scanLimit,
        defaultTimezoneOffset: defaultTzOffset,
        defaultMonth,
      });
      setScanResult(result);
      if (result.status !== 'ok') {
        setScanError(result.message);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to scan Discord channel.');
    } finally {
      setScanLoading(false);
    }
  };

  const handleCommitScan = async () => {
    if (!scanResult?.scanToken) return;
    setScanError(null);
    setScanCommitting(true);
    try {
      const committed = await onCommitChannelScan(scanResult.scanToken, conflictStrategy);
      setScanCommitMessage(
        `Imported from ${committed.channelName}: ${committed.result.inserted} new member(s) added, ${committed.result.updated} updated, ${committed.result.skipped} skipped.`
      );
      setScanResult(null);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to import scanned birthdays.');
    } finally {
      setScanCommitting(false);
    }
  };

  const activePreview = activeTab === 'paste' ? preview : scanResult?.status === 'ok' ? scanResult.preview : null;

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('paste')}
          className={`flex-1 min-w-[200px] px-4 py-2.5 rounded-lg text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'paste'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ClipboardPaste className="w-4 h-4 shrink-0" />
          <span>Smart Copy-Paste</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('scan')}
          className={`flex-1 min-w-[200px] px-4 py-2.5 rounded-lg text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'scan'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Radar className="w-4 h-4 shrink-0" />
          <span>Automatic Discord Channel Scan (/birthday scan)</span>
        </button>
      </div>

      {/* Option B: Smart Copy-Paste */}
      {activeTab === 'paste' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Smart Copy-Paste &amp; Bulk Import
              </h2>
              <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                Highlight your whole Discord <span className="font-mono text-xs text-slate-800">#birthdays</span>{' '}
                channel and press <span className="font-mono text-xs text-slate-800">Ctrl+C / Ctrl+V</span>{' '}
                straight in—timestamps, multi-line replies, and casual messages like{' '}
                <span className="font-mono text-xs text-slate-800">&ldquo;my bday is oct 12, PST&rdquo;</span>{' '}
                are automatically matched to each member with zero extra Discord permissions. Also supports CSV,
                JSON, and structured lists.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_DISCORD_CHAT);
                  setPreview(null);
                  setCommitMessage(null);
                  setError(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                <span>Load Discord Chat Sample</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_STRUCTURED_BATCH);
                  setPreview(null);
                  setCommitMessage(null);
                  setError(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load List Sample</span>
              </button>

              <label className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer">
                <FileUp className="w-3.5 h-3.5" />
                <span>Upload CSV/TXT</span>
                <input
                  type="file"
                  accept=".csv,.txt,.tsv,.json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {commitMessage && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{commitMessage}</span>
            </div>
          )}

          <textarea
            rows={10}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (preview) setPreview(null);
            }}
            placeholder={`Paste straight from Discord:\nmaya_chen — Today at 3:42 PM\nhey everyone! my bday is oct 12, PST\n\nOr paste structured lists:\nalice, 1998-04-15, UTC-05:00\n@bob - Nov 28 (PST)`}
            className="w-full p-4 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
          />

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Assumed Month (per-month channels)
                </label>
                <select
                  value={defaultMonth ?? ''}
                  onChange={(e) => handleDefaultMonthChange(e.target.value)}
                  className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Auto-detect (Full Year)</option>
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {String(m.value).padStart(2, '0')} — {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Fallback Time Zone (when omitted)
                </label>
                <select
                  value={defaultTzOffset}
                  onChange={(e) => setDefaultTzOffset(Number(e.target.value))}
                  className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {timezones.map((tz) => (
                    <option key={tz.label} value={tz.offsetMinutes}>
                      {tz.label} — {tz.regionHint}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Existing Member Conflicts
                </span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setConflictStrategy('overwrite')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      conflictStrategy === 'overwrite'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Update Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setConflictStrategy('skip')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      conflictStrategy === 'skip'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Skip Existing
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRunPreview}
                disabled={loading || !rawText.trim()}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>{loading ? 'Parsing...' : 'Preview Collation'}</span>
              </button>

              <button
                type="button"
                onClick={handleCommit}
                disabled={committing || !preview || preview.validRows.length === 0}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {committing
                  ? 'Saving...'
                  : preview
                    ? `Commit ${preview.validRows.length} Entry(s)`
                    : 'Commit Entries'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Option A: Automatic Discord Channel Scan */}
      {activeTab === 'scan' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Automatic Discord Channel Scan
              </h2>
              <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                Reads your Discord channel history directly through the bot, attaches each member&rsquo;s real
                Discord username &amp; User ID (for working <span className="font-mono text-xs text-slate-800">@mentions</span>),
                and extracts dates and time zones from casual plain-text replies. You can also run{' '}
                <span className="font-mono text-xs text-indigo-700 font-semibold">/birthday scan</span> directly inside Discord.
              </p>
            </div>

            <div className="text-xs font-mono shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
              {discordBot?.connected ? (
                discordBot.messageContentIntent ? (
                  <span className="text-emerald-700 font-medium">
                    Bot Connected · Message Content Intent Active
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium">
                    Bot Connected · Enable Message Content Intent
                  </span>
                )
              ) : (
                <span className="text-slate-600">Bot Offline (Configure DISCORD_BOT_TOKEN)</span>
              )}
            </div>
          </div>

          {discordBot?.connected && !discordBot.messageContentIntent && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-semibold">Message Content Intent is required for channel scans</div>
              <div>
                Open the Discord Developer Portal → your CakePing app → <strong>Bot</strong> → toggle on{' '}
                <strong>Message Content Intent</strong> under Privileged Gateway Intents, save changes, and
                restart the server. (Or switch to <strong>Smart Copy-Paste</strong> above with zero extra
                permissions.)
              </div>
            </div>
          )}

          {scanError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}

          {scanCommitMessage && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{scanCommitMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Discord Channel ID to Scan
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={scanChannelId}
                onChange={(e) => {
                  setScanChannelId(e.target.value.replace(/[^\d]/g, ''));
                  setScanResult(null);
                  setScanError(null);
                }}
                placeholder={guild.notificationChannelId || 'e.g. 120488291047281924'}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Defaults to {guild.notificationChannelName} ({guild.notificationChannelId}).
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Assumed Month (per-month channels)
              </label>
              <select
                value={defaultMonth ?? ''}
                onChange={(e) => handleDefaultMonthChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Auto-detect (Full Year)</option>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {String(m.value).padStart(2, '0')} — {m.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Pick a month if this channel only lists day numbers (e.g. &ldquo;14th&rdquo; or &ldquo;7&rdquo;).
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Messages to Scan
              </label>
              <select
                value={scanLimit}
                onChange={(e) => {
                  setScanLimit(Number(e.target.value));
                  setScanResult(null);
                }}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={100}>Last 100 messages</option>
                <option value={200}>Last 200 messages</option>
                <option value={350}>Last 350 messages</option>
                <option value={500}>Last 500 messages</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Fallback Time Zone (when omitted)
              </label>
              <select
                value={defaultTzOffset}
                onChange={(e) => setDefaultTzOffset(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {timezones.map((tz) => (
                  <option key={tz.label} value={tz.offsetMinutes}>
                    {tz.label} — {tz.regionHint}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-2 border-t border-slate-100">
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Existing Member Conflicts
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setConflictStrategy('overwrite')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    conflictStrategy === 'overwrite'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Update Existing
                </button>
                <button
                  type="button"
                  onClick={() => setConflictStrategy('skip')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    conflictStrategy === 'skip'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Skip Existing
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRunChannelScan}
                disabled={scanLoading}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Radar className="w-4 h-4" />
                <span>{scanLoading ? 'Scanning Channel...' : 'Scan Channel (Preview)'}</span>
              </button>

              <button
                type="button"
                onClick={handleCommitScan}
                disabled={
                  scanCommitting ||
                  !scanResult ||
                  scanResult.status !== 'ok' ||
                  !scanResult.scanToken ||
                  scanResult.preview.validRows.length === 0
                }
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {scanCommitting
                  ? 'Importing...'
                  : scanResult?.status === 'ok' && scanResult.preview.validRows.length > 0
                    ? `Import ${scanResult.preview.validRows.length} Scanned Birthday(s)`
                    : 'Import Scanned Birthdays'}
              </button>
            </div>
          </div>

          {scanResult?.status === 'ok' && (
            <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900">
              {scanResult.message}
            </div>
          )}
        </section>
      )}

      {/* Shared Preview Table for both Smart Copy-Paste and Channel Scan */}
      {activePreview && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {activeTab === 'scan' && scanResult
                  ? `Channel Scan Preview · ${scanResult.channelName}`
                  : 'Collation Preview'}
              </h3>
              {activePreview.detectedFormat && (
                <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[11px] font-medium text-indigo-700">
                  {FORMAT_LABELS[activePreview.detectedFormat]}
                </span>
              )}
              {selectedMonthLabel && (
                <span className="px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                  Assumed Month: {selectedMonthLabel}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
              <span className="text-emerald-700 font-medium">{activePreview.summary.newCount} new</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 font-medium">
                {activePreview.summary.existingConflictCount} existing match
              </span>
              {activePreview.summary.duplicateInBatchCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activePreview.summary.duplicateInBatchCount} batch duplicate</span>
                </>
              )}
              {(activePreview.summary.ignoredChatterCount ?? 0) > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-500">
                    {activePreview.summary.ignoredChatterCount} non-birthday chatter skipped
                  </span>
                </>
              )}
              {activePreview.summary.invalidCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-700 font-medium">
                    {activePreview.summary.invalidCount} invalid
                  </span>
                </>
              )}
            </div>
          </div>

          {activePreview.validRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">#</th>
                    <th className="py-2.5 px-4">Username</th>
                    <th className="py-2.5 px-4">Nickname</th>
                    <th className="py-2.5 px-4">Parsed Date</th>
                    <th className="py-2.5 px-4">Time Zone</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-5">
                      {activePreview.detectedFormat === 'discord_chat' ||
                      activePreview.detectedFormat === 'discord_scan'
                        ? 'Matched Message'
                        : 'Notes'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {activePreview.validRows.map((row) => (
                    <tr key={`${row.lineNumber}-${row.normalizedUsername}-${row.discordUserId ?? ''}`}>
                      <td className="py-2.5 px-5 font-mono text-xs text-slate-400 tabular-nums">
                        {row.lineNumber}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">@{row.username}</div>
                        {row.discordUserId && (
                          <div className="font-mono text-[11px] text-indigo-600">
                            ID: {row.discordUserId}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {row.nickname ? (
                          <span className="font-medium text-slate-800">{row.nickname}</span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-800 tabular-nums">
                        {SHORT_MONTHS[row.birthMonth - 1]} {row.birthDay}
                        {row.birthYear ? `, ${row.birthYear}` : ''}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {row.timezoneLabel}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        {row.status === 'new' && (
                          <span className="text-emerald-700">Insert new</span>
                        )}
                        {row.status === 'existing_conflict' && (
                          <span className="text-amber-700">
                            {conflictStrategy === 'overwrite' ? 'Update existing' : 'Skip existing'}
                          </span>
                        )}
                        {row.status === 'duplicate_in_batch' && (
                          <span className="text-slate-500">Deduplicate in batch</span>
                        )}
                      </td>
                      <td className="py-2.5 px-5 text-xs text-slate-500 max-w-xs truncate">
                        {activePreview.detectedFormat === 'discord_chat' ||
                        activePreview.detectedFormat === 'discord_scan'
                          ? row.raw || '—'
                          : row.notes || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-600">
              No birthday dates were detected in this batch.
            </div>
          )}

          {activePreview.invalidRows.length > 0 && (
            <div className="p-5 bg-red-50/60 border-t border-red-200">
              <h4 className="text-xs font-semibold text-red-900 mb-2">
                Skipped Invalid Lines ({activePreview.invalidRows.length})
              </h4>
              <ul className="space-y-1.5 text-xs text-red-800">
                {activePreview.invalidRows.map((inv) => (
                  <li key={`${inv.lineNumber}-${inv.raw}`} className="font-mono">
                    Line {inv.lineNumber}: &ldquo;{inv.raw}&rdquo; — {inv.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
