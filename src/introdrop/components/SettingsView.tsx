import React, { useState } from 'react';
import { Database, Globe, RotateCcw, Shield, Sliders, Trash2, Vote, Volume2 } from 'lucide-react';
import type {
  AutoNextTrackOption,
  ClipDurationOption,
  CountdownTimerOption,
  GameMode,
  GameSettings,
  LiveGuessTimerOption,
  StorefrontCountry,
  VinylShieldMode,
} from '../types/quiz';
import { clearITunesCache, getITunesCacheCount } from '../utils/itunesJsonp';
import { clearAllUsedTracks } from '../utils/roundDeck';

interface SettingsViewProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  soloOnly?: boolean;
}

const COUNTRIES: Array<{ code: StorefrontCountry; label: string }> = [
  { code: 'GB', label: 'United Kingdom (GB)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'CA', label: 'Canada (CA)' },
  { code: 'AU', label: 'Australia (AU)' },
  { code: 'DE', label: 'Germany (DE)' },
  { code: 'FR', label: 'France (FR)' },
  { code: 'JP', label: 'Japan (JP)' },
  { code: 'SE', label: 'Sweden (SE)' },
];

const CLIP_OPTIONS: ClipDurationOption[] = [1, 2, 5, 10, 15, 30];
const LIVE_TIMER_OPTIONS: LiveGuessTimerOption[] = [0, 10, 15, 20, 30, 45, 60];
const SOLO_TIMER_OPTIONS: CountdownTimerOption[] = [0, 10, 15, 20, 30];
const VOTE_DURATION_OPTIONS: Array<15 | 20 | 30 | 45> = [15, 20, 30, 45];
const AUTO_NEXT_OPTIONS: AutoNextTrackOption[] = [5, 8, 10, 12, 15, 20];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onNotify,
  soloOnly = false,
}) => {
  const [cacheCount, setCacheCount] = useState<number>(() => getITunesCacheCount());

  const handleClearCache = () => {
    clearITunesCache();
    setCacheCount(0);
    onNotify('Cleared local iTunes preview lookup cache.', 'success');
  };

  const handleResetPlayedHistory = () => {
    clearAllUsedTracks(soloOnly);
    onNotify('Reset played-song history for all playlists.', 'success');
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-5 py-5 space-y-5">
      <div className="rounded-3xl bg-[#1B052E]/95 border border-[#D4A437]/35 p-5 sm:p-6 space-y-6 shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[#D4A437]/20 pb-3">
          <Sliders className="w-5 h-5 text-[#F6C915]" />
          <div>
            <h2 className="text-lg font-black text-white">
              {soloOnly ? 'IntroDrop Solo Settings' : 'IntroDrop Broadcast Settings'}
            </h2>
            <p className="text-xs text-[#C8B2DE]">
              {soloOnly
                ? 'Saved automatically in your browser for future solo sessions.'
                : 'Saved automatically in your browser for future streams.'}
            </p>
          </div>
        </div>

        {/* Gameplay & Timers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-[#FFE47A]">Default Play Mode</span>
            <select
              value={
                soloOnly && settings.gameMode !== 'player_type'
                  ? 'player_mc'
                  : settings.gameMode
              }
              onChange={(e) => onUpdateSettings({ gameMode: e.target.value as GameMode })}
              className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
            >
              {!soloOnly && <option value="tiktok_live">TikTok LIVE Chat Quiz</option>}
              {!soloOnly && <option value="host">Host / Pub Quiz</option>}
              <option value="player_mc">4-Choice</option>
              <option value="player_type">Type-to-Guess</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-[#FFE47A]">Default Intro Clip Length</span>
            <select
              value={settings.defaultClipDuration}
              onChange={(e) =>
                onUpdateSettings({ defaultClipDuration: Number(e.target.value) as ClipDurationOption })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
            >
              {CLIP_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec} seconds
                </option>
              ))}
            </select>
          </label>

          {!soloOnly && (
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#FFE47A]">LIVE Viewer Guess Countdown</span>
              <select
                value={settings.liveGuessSeconds}
                onChange={(e) =>
                  onUpdateSettings({ liveGuessSeconds: Number(e.target.value) as LiveGuessTimerOption })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
              >
                {LIVE_TIMER_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec === 0 ? 'Off (Manual Reveal)' : `${sec}s after intro clip`}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!soloOnly && (
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#FFE47A]">Solo Mode Countdown</span>
              <select
                value={settings.countdownSeconds}
                onChange={(e) =>
                  onUpdateSettings({ countdownSeconds: Number(e.target.value) as CountdownTimerOption })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
              >
                {SOLO_TIMER_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec === 0 ? 'Off (Unlimited)' : `${sec} seconds`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!soloOnly && (
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#FFE47A] flex items-center gap-1.5">
                <Vote className="w-3.5 h-3.5 text-[#F6C915]" />
                Next-Round Vote Duration
              </span>
              <select
                value={settings.voteDurationSeconds ?? 20}
                onChange={(e) =>
                  onUpdateSettings({
                    voteDurationSeconds: Number(e.target.value) as 15 | 20 | 30 | 45,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
              >
                {VOTE_DURATION_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} seconds
                  </option>
                ))}
              </select>
            </label>
          )}
          {!soloOnly && (
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#FFE47A]">
                Auto Mode Next-Track Delay
              </span>
              <select
                value={settings.autoNextTrackSeconds ?? 10}
                onChange={(e) =>
                  onUpdateSettings({
                    autoNextTrackSeconds: Number(e.target.value) as AutoNextTrackOption,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
              >
                {AUTO_NEXT_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    Play next track after {sec}s
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-[#FFE47A] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-violet-300" />
              Anti-Shazam (&ldquo;Vinyl Shield&rdquo;)
            </span>
            <select
              value={settings.vinylShieldMode ?? 'off'}
              onChange={(e) =>
                onUpdateSettings({
                  vinylShieldMode: e.target.value as VinylShieldMode,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
            >
              <option value="off">Off — Clean Studio Audio</option>
              <option value="drift">Vinyl Drift (±6% pitch + gentle wobble + light crackle)</option>
              <option value="pitch">Strong Turntable (±9.5% pitch + wobble + crackle)</option>
            </select>
            <p className="text-[11px] text-[#B89FD4]">
              Applies only during guessing clips — automatically reverts to clean original audio on reveal &amp; Full Clip.
            </p>
          </label>
        </div>

        {/* Toggles */}
        <div className={`grid grid-cols-1 ${soloOnly ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-3`}>
          <button
            type="button"
            onClick={() => onUpdateSettings({ heardleMode: !settings.heardleMode })}
            className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
              settings.heardleMode
                ? 'bg-[#F6C915]/15 border-[#F6C915] text-white'
                : 'bg-[#11031D] border-[#D4A437]/20 text-[#C8B2DE]'
            }`}
          >
            <div className="text-xs font-black text-[#FFE47A]">Heardle Progressive</div>
            <p className="text-[11px] mt-0.5">Start every track at 1s and extend step by step.</p>
          </button>

          {!soloOnly && (
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  autoModeEnabled: !settings.autoModeEnabled,
                  ...( !settings.autoModeEnabled && settings.liveGuessSeconds === 0
                    ? { liveGuessSeconds: 20 }
                    : {}),
                })
              }
              className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                settings.autoModeEnabled
                  ? 'bg-emerald-500/20 border-emerald-400 text-white'
                  : 'bg-[#11031D] border-[#D4A437]/20 text-[#C8B2DE]'
              }`}
            >
              <div className="text-xs font-black text-[#FFE47A]">
                Automatic Mode ({settings.autoNextTrackSeconds ?? 10}s)
              </div>
              <p className="text-[11px] mt-0.5">
                Automatically plays the next track after {settings.autoNextTrackSeconds ?? 10}s and cycles sets hands-free.
              </p>
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdateSettings({ soundFxEnabled: !settings.soundFxEnabled })}
            className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
              settings.soundFxEnabled
                ? 'bg-[#F6C915]/15 border-[#F6C915] text-white'
                : 'bg-[#11031D] border-[#D4A437]/20 text-[#C8B2DE]'
            }`}
          >
            <div className="text-xs font-black text-[#FFE47A]">Studio Sound FX</div>
            <p className="text-[11px] mt-0.5">Chimes for wins, reveals, and final-5s ticks.</p>
          </button>

          {!soloOnly && (
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ nextRoundVotingEnabled: !settings.nextRoundVotingEnabled })
              }
              className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                settings.nextRoundVotingEnabled
                  ? 'bg-[#F6C915]/15 border-[#F6C915] text-white'
                  : 'bg-[#11031D] border-[#D4A437]/20 text-[#C8B2DE]'
              }`}
            >
              <div className="text-xs font-black text-[#FFE47A]">Next-Round Chat Vote</div>
              <p className="text-[11px] mt-0.5">
                Let chat vote on randomized playlists after each 10-song round.
              </p>
            </button>
          )}

          {!soloOnly && (
            <button
              type="button"
              onClick={() => onUpdateSettings({ portraitLayout: !settings.portraitLayout })}
              className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                settings.portraitLayout
                  ? 'bg-[#F6C915]/15 border-[#F6C915] text-white'
                  : 'bg-[#11031D] border-[#D4A437]/20 text-[#C8B2DE]'
              }`}
            >
              <div className="text-xs font-black text-[#FFE47A]">9:16 Portrait Stage</div>
              <p className="text-[11px] mt-0.5">Vertical single-column layout for mobile capture.</p>
            </button>
          )}
        </div>

        {/* Audio Volume */}
        <div className="p-4 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#F6C915]" />
            <span className="text-xs font-bold text-white">Master Audio Volume</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
              className="introdrop-slider w-36"
            />
            <span className="text-xs font-mono font-bold text-[#FFE47A] w-10 text-right">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
        </div>

        {/* iTunes Storefront & Cache */}
        <div className={`grid grid-cols-1 ${soloOnly ? '' : 'sm:grid-cols-2'} gap-4 pt-2 border-t border-[#D4A437]/20`}>
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-[#FFE47A] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#F6C915]" />
              iTunes Storefront Region
            </span>
            <select
              value={settings.country}
              onChange={(e) => onUpdateSettings({ country: e.target.value as StorefrontCountry })}
              className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm text-white"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          {!soloOnly && (
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#FFE47A]">Bulk Lookup Delay (ms)</span>
              <input
                type="number"
                min={250}
                max={2000}
                step={50}
                value={settings.fetchDelayMs}
                onChange={(e) =>
                  onUpdateSettings({
                    fetchDelayMs: Math.max(250, Math.min(2000, Number(e.target.value) || 380)),
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-sm font-mono text-white"
              />
            </label>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#F6C915]" />
            <div>
              <div className="text-xs font-bold text-white">Local Cache &amp; Non-Repeat History</div>
              <div className="text-[11px] text-[#C8B2DE]">
                {cacheCount} cached song lookups · Played songs won&apos;t repeat until every track in a category is used.
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetPlayedHistory}
              className="px-3.5 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/35 text-[#FFE47A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Played History</span>
            </button>
            <button
              type="button"
              onClick={handleClearCache}
              disabled={cacheCount === 0}
              className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Cache</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
