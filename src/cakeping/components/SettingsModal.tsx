import React, { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import type {
  DetectedDiscordGuild,
  DiscordBotInfo,
  GuildConfig,
  TimezoneOption,
} from '../types/api';

interface AddServerModalProps {
  open: boolean;
  timezones: TimezoneOption[];
  discordBot: DiscordBotInfo | null;
  onFetchDetectedGuilds: () => Promise<DetectedDiscordGuild[]>;
  onClose: () => void;
  onCreate: (payload: {
    guildId: string;
    guildName: string;
    notificationChannelId: string;
    notificationChannelName: string;
    upcomingDaysBefore: number;
    dayOfHour: number;
    defaultTimezoneOffset: number;
  }) => Promise<GuildConfig>;
}

export function AddServerModal({
  open,
  timezones,
  discordBot,
  onFetchDetectedGuilds,
  onClose,
  onCreate,
}: AddServerModalProps) {
  const [guildName, setGuildName] = useState('');
  const [guildId, setGuildId] = useState('');
  const [channelName, setChannelName] = useState('#birthdays');
  const [channelId, setChannelId] = useState('');
  const [upcomingDaysBefore, setUpcomingDaysBefore] = useState(3);
  const [dayOfHour, setDayOfHour] = useState(9);
  const [defaultTimezoneOffset, setDefaultTimezoneOffset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detectedGuilds, setDetectedGuilds] = useState<DetectedDiscordGuild[]>([]);
  const [loadingDetected, setLoadingDetected] = useState(false);
  const [selectedDetectedId, setSelectedDetectedId] = useState('');

  const selectedDetectedGuild =
    detectedGuilds.find((g) => g.id === selectedDetectedId) ?? null;

  const applyDetectedGuild = (guild: DetectedDiscordGuild) => {
    setSelectedDetectedId(guild.id);
    setGuildName(guild.name);
    setGuildId(guild.id);
    if (guild.channels.length > 0) {
      setChannelName(guild.channels[0].name);
      setChannelId(guild.channels[0].id);
    }
  };

  const loadDetectedGuilds = async () => {
    setLoadingDetected(true);
    try {
      const list = await onFetchDetectedGuilds();
      setDetectedGuilds(list);
      const firstUnconnected = list.find((g) => !g.alreadyConnected);
      if (firstUnconnected && !guildId) {
        applyDetectedGuild(firstUnconnected);
      }
    } catch {
      setDetectedGuilds([]);
    } finally {
      setLoadingDetected(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (discordBot?.connected) {
      void loadDetectedGuilds();
    }
  }, [open, discordBot?.connected]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        guildName,
        guildId,
        notificationChannelName: channelName,
        notificationChannelId: channelId,
        upcomingDaysBefore,
        dayOfHour,
        defaultTimezoneOffset,
      });
      setGuildName('');
      setGuildId('');
      setChannelName('#birthdays');
      setChannelId('');
      setSelectedDetectedId('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Connect Discord Server
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {discordBot?.connected && (
            <div className="p-3.5 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Auto-Detected Servers (Bot is already in)</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadDetectedGuilds()}
                  disabled={loadingDetected}
                  className="text-[11px] font-medium text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingDetected ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {detectedGuilds.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-indigo-900 mb-1">
                      Pick a Server
                    </label>
                    <select
                      value={selectedDetectedId}
                      onChange={(e) => {
                        const found = detectedGuilds.find((g) => g.id === e.target.value);
                        if (found) applyDetectedGuild(found);
                        else setSelectedDetectedId('');
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-indigo-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select detected server…</option>
                      {detectedGuilds.map((g) => (
                        <option key={g.id} value={g.id} disabled={g.alreadyConnected}>
                          {g.name}
                          {g.alreadyConnected ? ' (Already connected)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedDetectedGuild && selectedDetectedGuild.channels.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-medium text-indigo-900 mb-1">
                        Pick Birthday Channel
                      </label>
                      <select
                        value={channelId}
                        onChange={(e) => {
                          const ch = selectedDetectedGuild.channels.find(
                            (c) => c.id === e.target.value
                          );
                          if (ch) {
                            setChannelId(ch.id);
                            setChannelName(ch.name);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-xs border border-indigo-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {selectedDetectedGuild.channels.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-indigo-900/80">
                  {loadingDetected
                    ? 'Checking Discord servers...'
                    : 'No Discord servers detected yet. Invite CakePing using the invite link in Auth & Bot Setup, then click Refresh.'}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Server Name
              </label>
              <input
                type="text"
                required
                value={guildName}
                onChange={(e) => setGuildName(e.target.value)}
                placeholder="Engineering Guild"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Discord Guild ID
              </label>
              <input
                type="text"
                required
                value={guildId}
                onChange={(e) => setGuildId(e.target.value)}
                placeholder="120488291047281920"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Notification Channel
              </label>
              <input
                type="text"
                required
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="#birthdays"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Discord Channel ID
              </label>
              <input
                type="text"
                required
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                placeholder="120488291047281924"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Upcoming Lead Days
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={upcomingDaysBefore}
                onChange={(e) => setUpcomingDaysBefore(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Day-Of Hour (0-23)
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={dayOfHour}
                onChange={(e) => setDayOfHour(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Default Offset
              </label>
              <select
                value={defaultTimezoneOffset}
                onChange={(e) => setDefaultTimezoneOffset(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {timezones.map((tz) => (
                  <option key={tz.label} value={tz.offsetMinutes}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Connecting...' : 'Add Server'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
