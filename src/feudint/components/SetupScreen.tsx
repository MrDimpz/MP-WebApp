import React from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Bot,
  Clock,
  Layers,
  Moon,
  Play,
  Radio,
  Repeat,
  SlidersHorizontal,
  Sun,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { getMatchingMainCount, useFeudMeta } from '../lib/questionApi';
import type { GameConfig, GameMode } from '../types/game';

interface SetupScreenProps {
  config: GameConfig;
  onChangeConfig: (next: GameConfig) => void;
  onStartGame: () => void;
  muted: boolean;
  onToggleMute: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  liveHandle: string;
  onChangeLiveHandle: (val: string) => void;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  memberLabel: string;
  onOpenAuth: () => void;
  dailyStreak: { streak: number; solvedToday: boolean };
  streamerHandle: string;
  autoPlay: boolean;
  onToggleAutoPlay: () => void;
  onStartAutomatedGame: () => void;
}

const THRESHOLD_PRESETS = [50, 100, 150, 200];
const TIMER_PRESETS = [15, 20, 30, 45];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  config,
  onChangeConfig,
  onStartGame,
  muted,
  onToggleMute,
  darkMode,
  onToggleDarkMode,
  liveHandle,
  onChangeLiveHandle,
  isLiveConnected,
  isLiveConnecting,
  liveError,
  onConnectLive,
  onDisconnectLive,
  memberLabel,
  onOpenAuth,
  dailyStreak,
  streamerHandle,
  autoPlay,
  onToggleAutoPlay,
  onStartAutomatedGame,
}) => {
  const update = <K extends keyof GameConfig>(key: K, value: GameConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  const setMode = (mode: GameMode) => {
    update('mode', mode);
  };

  const feudMeta = useFeudMeta();
  const selectedCategories = config.selectedCategories ?? [];
  const matchingMainCount = getMatchingMainCount(
    feudMeta.categories,
    selectedCategories,
    feudMeta.mainCount
  );

  const toggleCategory = (categoryName: string) => {
    const exists = selectedCategories.includes(categoryName);
    const next = exists
      ? selectedCategories.filter((c) => c !== categoryName)
      : [...selectedCategories, categoryName];
    update('selectedCategories', next);
  };

  return (
    <div
      className={`feudint-root min-h-dvh flex flex-col transition-colors ${
        darkMode ? 'feud-stage-dark' : 'feud-stage-light'
      }`}
    >
      {/* Top Missing Piece Studio Header */}
      <header
        className={`w-full border-b px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md ${
          darkMode
            ? 'border-[#F6C915]/25 bg-[#160524]/92'
            : 'border-[#DFCEEE] bg-white/92'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/interactive-games"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Interactive Games</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/45 shrink-0"
            />
            <span className="font-feud-display text-lg sm:text-xl font-bold tracking-wider uppercase whitespace-nowrap shrink-0">
              FEUD <span className="text-[#F6C915]">LIVE</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <LiveOverlayButton
            gameTitle="Feud Live"
            gameSlug="feud"
            streamerHandle={streamerHandle}
            recommendedSize="715 × 760 or 1430 × 1520"
            label="LIVE Overlay"
          />

          <DailyStreakBadge
            streak={dailyStreak.streak}
            solvedToday={dailyStreak.solvedToday}
            variant={darkMode ? 'amber-dark' : 'amber-light'}
            compact
          />

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer max-w-[130px] ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-white'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#220636]'
            }`}
          >
            <User className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
            <span className="truncate hidden sm:inline">{memberLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage Setup */}
      <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Broadcast Brand Story & Rules */}
        <section className="lg:col-span-5 space-y-7">
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#F6C915]">
              <span>The Missing Piece</span>
              <span aria-hidden="true">·</span>
              <span>TikTok LIVE Survey Show</span>
            </div>
            <h1 className="font-feud-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] text-balance uppercase">
              Survey Says: Beat the Board
            </h1>
            <p
              className={`text-sm sm:text-base leading-relaxed max-w-md ${
                darkMode ? 'text-[#D8C5EC]' : 'text-[#4C266D]'
              }`}
            >
              Host classic TV survey battles live with your TikTok chat, simulated bots, or local
              players across three timed tries. Cross the threshold to launch the Top 10 Final
              Round.
            </p>
          </div>

          <div
            className={`space-y-4 pt-5 border-t ${
              darkMode ? 'border-white/12' : 'border-[#D7C4EC]'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-[#340A54] border border-[#F6C915]/45 flex items-center justify-center font-feud-display font-bold text-[#FFE47A] shrink-0">
                1
              </div>
              <div>
                <h2 className="text-sm font-bold">Three Tries &amp; The Red X</h2>
                <p
                  className={`text-xs sm:text-sm mt-0.5 leading-relaxed ${
                    darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
                  }`}
                >
                  Everyone submits 1 guess per try before the clock hits zero. Matching an
                  unrevealed answer awards its full survey points, followed by 1, 2, and 3 dramatic
                  Red X strikes.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-[#340A54] border border-[#F6C915]/45 flex items-center justify-center font-feud-display font-bold text-[#FFE47A] shrink-0">
                2
              </div>
              <div>
                <h2 className="text-sm font-bold">TV-Show Fuzzy &amp; Synonym Matching</h2>
                <p
                  className={`text-xs sm:text-sm mt-0.5 leading-relaxed ${
                    darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
                  }`}
                >
                  Close answers, typos, and natural phrasing match automatically — “puppy” matches
                  “dog”, “phoen” matches “phone”, and paraphrases score like the TV game show.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-[#340A54] border border-[#F6C915]/45 flex items-center justify-center font-feud-display font-bold text-[#FFE47A] shrink-0">
                3
              </div>
              <div>
                <h2 className="text-sm font-bold">Top 10 Finalists vs. The Chat</h2>
                <p
                  className={`text-xs sm:text-sm mt-0.5 leading-relaxed ${
                    darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
                  }`}
                >
                  Once 2+ players cross the point target, Finalists battle The Remaining Chat with
                  unlimited hidden guesses — results &amp; split-colored pills reveal when time is up!
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Host Configuration Card in Missing Piece Brushed Gold Bezel */}
        <section className="lg:col-span-7">
          <div className="feud-gold-bezel rounded-2xl p-[3px]">
            <div className="bg-gradient-to-b from-[#2A0944] via-[#1B052F] to-[#140322] text-white rounded-[14px] p-5 sm:p-7 space-y-6">
              <div className="flex items-center justify-between border-b border-white/12 pb-3.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#F6C915]" />
                  <h2 className="font-feud-display text-xl font-bold uppercase tracking-wide text-white">
                    Host Studio Setup
                  </h2>
                </div>
                <span className="text-xs text-[#C8B2DE] tabular-nums">
                  {feudMeta.totalCount} Surveys · {feudMeta.categories.length} Categories + Custom
                </span>
              </div>

              {/* Game Mode Selector (3 modes) */}
              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-[#F5EFFC]">Game Mode</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMode('tiktok')}
                    className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                      config.mode === 'tiktok'
                        ? 'bg-[#3C1062] border-[#F6C915] shadow-[0_0_24px_-6px_rgba(246,201,21,0.45)]'
                        : 'bg-[#210638]/85 border-white/12 hover:border-[#F6C915]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Radio
                        className={`w-4 h-4 shrink-0 ${
                          config.mode === 'tiktok' ? 'text-emerald-400' : 'text-[#C8B2DE]'
                        }`}
                      />
                      <span className="font-bold text-xs sm:text-sm text-white">
                        TikTok LIVE
                      </span>
                    </div>
                    <p className="text-[11px] text-[#D8C5EC] mt-1.5 leading-relaxed">
                      Connect your live chat or TikFinity WS so real viewers play directly.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('simulated')}
                    className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                      config.mode === 'simulated'
                        ? 'bg-[#3C1062] border-[#F6C915] shadow-[0_0_24px_-6px_rgba(246,201,21,0.45)]'
                        : 'bg-[#210638]/85 border-white/12 hover:border-[#F6C915]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Bot
                        className={`w-4 h-4 shrink-0 ${
                          config.mode === 'simulated' ? 'text-[#F6C915]' : 'text-[#C8B2DE]'
                        }`}
                      />
                      <span className="font-bold text-xs sm:text-sm text-white">
                        Simulated Chat
                      </span>
                    </div>
                    <p className="text-[11px] text-[#D8C5EC] mt-1.5 leading-relaxed">
                      Play right away against 9 realistic chat bots with live typing cadence.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('host')}
                    className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                      config.mode === 'host'
                        ? 'bg-[#3C1062] border-[#F6C915] shadow-[0_0_24px_-6px_rgba(246,201,21,0.45)]'
                        : 'bg-[#210638]/85 border-white/12 hover:border-[#F6C915]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Users
                        className={`w-4 h-4 shrink-0 ${
                          config.mode === 'host' ? 'text-[#F6C915]' : 'text-[#C8B2DE]'
                        }`}
                      />
                      <span className="font-bold text-xs sm:text-sm text-white">
                        Local / Host
                      </span>
                    </div>
                    <p className="text-[11px] text-[#D8C5EC] mt-1.5 leading-relaxed">
                      Manually enter guesses or bulk-paste lines from your group chat.
                    </p>
                  </button>
                </div>
              </div>

              {/* TikTok LIVE Inline Connect Bar */}
              {config.mode === 'tiktok' && (
                <div className="rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="feud-tiktok-handle"
                      className="text-xs font-bold uppercase tracking-wider text-[#FFE47A]"
                    >
                      TikTok LIVE @Handle
                    </label>
                    <span
                      className={`text-[11px] font-bold ${
                        isLiveConnected ? 'text-emerald-300' : 'text-[#C8B2DE]'
                      }`}
                    >
                      {isLiveConnected
                        ? `Connected to @${liveHandle}`
                        : isLiveConnecting
                        ? 'Connecting…'
                        : 'Connect now or inside Host Controls'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="feud-tiktok-handle"
                      type="text"
                      value={liveHandle}
                      onChange={(e) => onChangeLiveHandle(e.target.value)}
                      placeholder="@yourtiktokhandle"
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-lg bg-[#24073D] border border-white/15 text-sm text-white placeholder-[#9E85B8] focus:outline-none focus:border-[#F6C915]"
                    />
                    {isLiveConnected ? (
                      <button
                        type="button"
                        onClick={onDisconnectLive}
                        className="px-3.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Disconnect
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isLiveConnecting || !liveHandle.trim()}
                        onClick={onConnectLive}
                        className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-[#052E16] text-xs font-extrabold whitespace-nowrap cursor-pointer"
                      >
                        {isLiveConnecting ? 'Connecting…' : 'Connect LIVE'}
                      </button>
                    )}
                  </div>
                  {liveError && (
                    <p className="text-xs text-rose-300 font-semibold">{liveError}</p>
                  )}
                </div>
              )}

              {/* Player Name (for Simulated Mode) */}
              {config.mode === 'simulated' && (
                <div className="space-y-2">
                  <label htmlFor="player-name" className="block text-sm font-bold text-[#F5EFFC]">
                    Your Contestant Name
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    maxLength={22}
                    value={config.humanName}
                    onChange={(e) => update('humanName', e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-4 py-2.5 rounded-lg bg-[#140322] border border-white/15 text-white placeholder-[#9E85B8] text-sm focus:outline-none focus:border-[#F6C915] focus:ring-1 focus:ring-[#F6C915]"
                  />
                </div>
              )}

              {/* Final Round Point Threshold (X) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="threshold-slider"
                    className="inline-flex items-center gap-2 text-sm font-bold text-[#F5EFFC]"
                  >
                    <Trophy className="w-4 h-4 text-[#F6C915]" />
                    <span>Final Round Threshold</span>
                  </label>
                  <span className="font-feud-mono text-lg font-bold text-[#FFE47A] tabular-nums">
                    {config.threshold} pts
                  </span>
                </div>
                <input
                  id="threshold-slider"
                  type="range"
                  min={50}
                  max={350}
                  step={25}
                  value={config.threshold}
                  onChange={(e) => update('threshold', Number(e.target.value))}
                  className="w-full accent-[#F6C915] cursor-pointer"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#C8B2DE]">
                    2+ players reaching {config.threshold} pts trigger Top 10 Finale
                  </span>
                  <div className="flex items-center gap-1.5">
                    {THRESHOLD_PRESETS.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => update('threshold', val)}
                        className={`px-2.5 py-1 rounded-md text-xs font-feud-mono tabular-nums transition-colors cursor-pointer ${
                          config.threshold === val
                            ? 'bg-[#F6C915] text-[#1D0830] font-bold'
                            : 'bg-white/8 text-[#E5D8F5] hover:bg-white/15'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Guess Timer per Try */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="timer-slider"
                    className="inline-flex items-center gap-2 text-sm font-bold text-[#F5EFFC]"
                  >
                    <Clock className="w-4 h-4 text-[#F6C915]" />
                    <span>Guess Timer per Try</span>
                  </label>
                  <span className="font-feud-mono text-lg font-bold text-[#FFE47A] tabular-nums">
                    {config.guessTimer}s
                  </span>
                </div>
                <input
                  id="timer-slider"
                  type="range"
                  min={10}
                  max={60}
                  step={5}
                  value={config.guessTimer}
                  onChange={(e) => update('guessTimer', Number(e.target.value))}
                  className="w-full accent-[#F6C915] cursor-pointer"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#C8B2DE]">
                    Top 10 Final Round runs for {config.finalTimer}s rapid-fire
                  </span>
                  <div className="flex items-center gap-1.5">
                    {TIMER_PRESETS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => update('guessTimer', sec)}
                        className={`px-2.5 py-1 rounded-md text-xs font-feud-mono tabular-nums transition-colors cursor-pointer ${
                          config.guessTimer === sec
                            ? 'bg-[#F6C915] text-[#1D0830] font-bold'
                            : 'bg-white/8 text-[#E5D8F5] hover:bg-white/15'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Survey Categories Picker */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#F5EFFC]">
                    <Layers className="w-4 h-4 text-[#F6C915]" />
                    <span>Survey Categories</span>
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#C8B2DE] tabular-nums">
                      {selectedCategories.length === 0
                        ? `All ${feudMeta.categories.length} categories (${feudMeta.mainCount} rounds)`
                        : `${selectedCategories.length} selected · ${matchingMainCount} rounds`}
                    </span>
                    {selectedCategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => update('selectedCategories', [])}
                        className="text-[#FFE47A] hover:text-white font-bold underline underline-offset-2 cursor-pointer"
                      >
                        Reset to All
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#140322]/90 border border-white/12 p-2.5 max-h-[148px] overflow-y-auto feud-scroll">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => update('selectedCategories', [])}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        selectedCategories.length === 0
                          ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830]'
                          : 'bg-[#24073D] border-white/12 text-[#E5D8F5] hover:border-[#F6C915]/45'
                      }`}
                    >
                      All Categories
                    </button>
                    {feudMeta.categories.map((cat) => {
                      const active = selectedCategories.includes(cat.name);
                      return (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => toggleCategory(cat.name)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#3C1062] border-[#F6C915] text-[#FFE47A]'
                              : 'bg-[#210638]/80 border-white/10 text-[#D8C5EC] hover:border-[#F6C915]/40 hover:text-white'
                          }`}
                        >
                          <span>{cat.name}</span>
                          <span
                            className={`font-feud-mono text-[10px] tabular-nums ${
                              active ? 'text-[#F6C915]' : 'text-[#9E85B8]'
                            }`}
                          >
                            {cat.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Autonomous Mode Toggle & Start Show CTAs */}
              <div className="pt-1 space-y-2.5">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#140322]/90 border border-white/12 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                      <Repeat className={`w-3.5 h-3.5 ${autoPlay ? 'text-emerald-400' : 'text-[#F6C915]'}`} />
                      <span>Autonomous Show Mode</span>
                    </div>
                    <p className="text-[11px] text-[#C8B2DE] leading-snug mt-0.5">
                      Automatically advances rounds, launches the Top 10 Finale, and starts new shows hands-free.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleAutoPlay}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoPlay
                        ? 'bg-emerald-500 border-emerald-300 text-[#052E16]'
                        : 'bg-[#24073D] border-white/15 text-[#E5D8F5] hover:border-[#F6C915]/50'
                    }`}
                  >
                    {autoPlay ? 'Auto: ON' : 'Auto: OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onStartGame}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-lg sm:text-xl font-bold uppercase tracking-wider shadow-[0_10px_30px_-8px_rgba(246,201,21,0.55)] hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current shrink-0" />
                    <span>Start Feud Live</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartAutomatedGame}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 text-[#052E16] font-feud-display text-lg sm:text-xl font-bold uppercase tracking-wider shadow-[0_10px_30px_-8px_rgba(16,185,129,0.5)] hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Repeat className="w-5 h-5 shrink-0" />
                    <span>Automate Show</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
