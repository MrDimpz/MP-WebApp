import React from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Bot,
  Moon,
  Play,
  Radio,
  Repeat,
  SlidersHorizontal,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { POINTLESS_CATEGORIES, usePointlessMeta } from '../lib/questionApi';
import type { GameConfig, GameMode } from '../types/game';

const STAGE_IMG = '/assets/pointless/studio-stage.jpg';

interface SetupScreenProps {
  config: GameConfig;
  onChangeConfig: (next: GameConfig) => void;
  onStartShow: () => void;
  onStartAutomatedShow: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  muted: boolean;
  onToggleMute: () => void;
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
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  config,
  onChangeConfig,
  onStartShow,
  onStartAutomatedShow,
  darkMode,
  onToggleDarkMode,
  muted,
  onToggleMute,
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
}) => {
  const pointlessMeta = usePointlessMeta();
  const toggleCategory = (cat: string) => {
    const exists = config.selectedCategories.includes(cat);
    const next = exists
      ? config.selectedCategories.filter((c) => c !== cat)
      : [...config.selectedCategories, cat];
    onChangeConfig({ ...config, selectedCategories: next });
  };

  const cardSurface = darkMode
    ? 'bg-[#1D0632]/92 border-[#F6C915]/25 text-white'
    : 'bg-white/95 border-[#D8C5EC] text-[#220636]';

  const subSurface = darkMode
    ? 'bg-[#12031E]/90 border-[#F6C915]/20'
    : 'bg-[#F6EEFD] border-[#DEC9F2]';

  const mutedText = darkMode ? 'text-[#C8B2DE]' : 'text-[#6A458C]';

  const modes: Array<{
    id: GameMode;
    title: string;
    desc: string;
    icon: React.ElementType;
  }> = [
    {
      id: 'tiktok',
      title: 'TikTok LIVE Chat',
      desc: 'Everyone in TikTok chat plays together — no seat limit!',
      icon: Radio,
    },
    {
      id: 'simulated',
      title: 'Solo vs Bots',
      desc: 'Practice solo against 5 AI studio pairs on the scoreboard',
      icon: Bot,
    },
  ];

  return (
    <div
      className={`pointless-root min-h-screen ${
        darkMode ? 'pl-stage-dark' : 'pl-stage-light'
      } flex flex-col`}
    >
      {/* Missing Piece Branded Studio Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode
            ? 'bg-[#140423]/92 border-[#F6C915]/25'
            : 'bg-white/92 border-[#D8C5EC]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/interactive-games"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors shrink-0 ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/30 text-[#FFE47A] hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944] hover:bg-[#EDE0FA]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Interactive Games</span>
            </Link>

            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-9 h-9 rounded-xl object-contain bg-[#2B0944] p-1 border border-[#F6C915]/50 shrink-0"
              />
              <div className="leading-tight min-w-0">
                <div className="font-pl-display text-lg sm:text-xl font-bold uppercase tracking-wider truncate">
                  POINTLESS <span className="text-[#F6C915]">LIVE</span>
                </div>
                <div className={`text-[10px] font-semibold truncate ${mutedText}`}>
                  The Missing Piece · 100-Person Obscure Trivia
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
            />

            <LiveOverlayButton
              gameTitle="Pointless Live"
              gameSlug="pointless"
              recommendedSize="715 × 760 or 1430 × 1520"
              streamerHandle={streamerHandle}
              label="LIVE Overlay"
            />

            <button
              type="button"
              onClick={onToggleMute}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/25 text-[#FFE47A] hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              title={muted ? 'Unmute Studio Audio' : 'Mute Studio Audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/25 text-[#FFE47A] hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              title="Toggle Theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/30 text-white hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
            >
              <User className="w-3.5 h-3.5 text-[#F6C915]" />
              <span className="max-w-[96px] truncate">{memberLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 12-Column Studio Setup Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 Cols: Hero Showcase & Rules */}
          <div className="lg:col-span-5 space-y-5">
            <div className="pl-gold-bezel rounded-2xl p-[3px]">
              <div className="relative rounded-[13px] overflow-hidden bg-[#140322]">
                <img
                  src={STAGE_IMG}
                  alt="Pointless Live Studio Stage"
                  className="w-full h-56 sm:h-64 object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#140322] via-[#140322]/45 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#F6C915] text-[#220636] text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
                    100 People Surveyed · Everyone in Chat Plays
                  </div>
                  <h1 className="font-pl-display text-3xl sm:text-4xl font-bold uppercase tracking-wide leading-none">
                    Find the Most <span className="text-[#F6C915]">Obscure</span> Answers
                  </h1>
                </div>
              </div>
            </div>

            <div className={`rounded-2xl border p-5 space-y-3.5 shadow-lg ${cardSurface}`}>
              <h2 className="font-pl-display text-lg font-bold uppercase tracking-wide flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#F6C915]" />
                <span>How Pointless Live Works</span>
              </h2>
              <ol className="space-y-2.5 text-xs sm:text-sm">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#F6C915] text-[#220636] font-pl-mono text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span className={mutedText}>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      Everyone in Chat Plays:
                    </strong>{' '}
                    Every viewer in TikTok LIVE chat types one obscure answer per round to climb
                    the live scoreboard.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#F6C915] text-[#220636] font-pl-mono text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span className={mutedText}>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      Full-Screen 100→0 Column Reveal:
                    </strong>{' '}
                    When the round closes, the Pointless Column takes over full screen and reveals
                    each player&apos;s profile picture as it sweeps past their score!
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#F6C915] text-[#220636] font-pl-mono text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span className={mutedText}>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      Pointless = 0 (+£250):
                    </strong>{' '}
                    Lowest score wins. Hit a 0-point answer to boost the Jackpot, then play the
                    Grand Final for the entire prize!
                  </span>
                </li>
              </ol>
            </div>
          </div>

          {/* Right 7 Cols: Mode, TikTok LIVE, Format, Categories & Start */}
          <div className={`lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-5 shadow-xl ${cardSurface}`}>
            {/* Play Mode Picker (TikTok LIVE + Solo vs Bots only) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                  1. Choose Play Mode
                </label>
                <span className={`text-[11px] font-semibold ${mutedText}`}>
                  {pointlessMeta.totalCount} curated 100-person boards
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {modes.map(({ id, title, desc, icon: Icon }) => {
                  const selected = config.mode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, mode: id })}
                      className={`text-left rounded-xl p-3.5 border transition-all flex items-start gap-3 cursor-pointer ${
                        selected
                          ? darkMode
                            ? 'bg-[#360E57] border-[#F6C915] ring-2 ring-[#F6C915]/45'
                            : 'bg-[#FFF9E3] border-[#D4A437] ring-2 ring-[#F6C915]/45'
                          : `${subSurface} hover:border-[#F6C915]/55`
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#F6C915] text-[#220636]'
                            : darkMode
                              ? 'bg-[#2B0944] text-[#FFE47A]'
                              : 'bg-white text-[#2B0944] border border-[#D8C5EC]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold">{title}</div>
                        <div className={`text-[11px] leading-snug mt-0.5 ${mutedText}`}>
                          {desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode-Specific Panel: TikTok LIVE Connect */}
            {config.mode === 'tiktok' && (
              <div className={`rounded-xl border p-4 space-y-2.5 ${subSurface}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                    <Radio
                      className={`w-4 h-4 ${
                        isLiveConnected ? 'text-emerald-400 animate-pulse' : 'text-[#F6C915]'
                      }`}
                    />
                    <span>TikTok LIVE Stream Connection</span>
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      isLiveConnected ? 'text-emerald-400' : mutedText
                    }`}
                  >
                    {isLiveConnected
                      ? `Live on @${liveHandle}`
                      : isLiveConnecting
                        ? 'Connecting...'
                        : 'Not Connected'}
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={liveHandle}
                    onChange={(e) => onChangeLiveHandle(e.target.value)}
                    placeholder="Enter TikTok @username (e.g. themissingpiece)"
                    className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium focus:outline-none focus:border-[#F6C915] ${
                      darkMode
                        ? 'bg-[#1D0632] border-[#F6C915]/30 text-white placeholder-[#8B6BA8]'
                        : 'bg-white border-[#D8C5EC] text-[#220636]'
                    }`}
                  />
                  {isLiveConnected ? (
                    <button
                      type="button"
                      onClick={onDisconnectLive}
                      className="px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold uppercase cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onConnectLive}
                      disabled={isLiveConnecting || !liveHandle.trim()}
                      className="px-4 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-45 text-[#220636] text-xs font-extrabold uppercase cursor-pointer"
                    >
                      Connect LIVE
                    </button>
                  )}
                </div>
                {liveError && (
                  <p className="text-xs font-semibold text-red-400">{liveError}</p>
                )}
                <p className={`text-[11px] ${mutedText}`}>
                  Unlimited chat participation: every viewer who types an answer in TikTok LIVE
                  chat automatically joins the scoreboard and is scored on the column!
                </p>
              </div>
            )}

            {/* Mode-Specific Panel: Solo Human Name */}
            {config.mode === 'simulated' && (
              <div className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5 ${subSurface}`}>
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915] shrink-0">
                  Your Display Name
                </label>
                <input
                  type="text"
                  value={config.humanName}
                  onChange={(e) =>
                    onChangeConfig({ ...config, humanName: e.target.value })
                  }
                  placeholder="You"
                  className={`flex-1 px-3 py-2 rounded-lg border text-sm font-semibold focus:outline-none focus:border-[#F6C915] ${
                    darkMode
                      ? 'bg-[#1D0632] border-[#F6C915]/30 text-white'
                      : 'bg-white border-[#D8C5EC] text-[#220636]'
                  }`}
                />
              </div>
            )}

            {/* Show Format + Timers + Jackpot */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Show Format */}
              <div className={`rounded-xl border p-3 space-y-2 ${subSurface}`}>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                  Show Format
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'full', label: '4-Round TV' },
                      { id: 'quick', label: 'Quick 2-Rd' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, format: fmt.id })}
                      className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        config.format === fmt.id
                          ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                          : darkMode
                            ? 'bg-[#1D0632] border-white/10 text-[#D5BEEB]'
                            : 'bg-white border-[#D8C5EC] text-[#220636]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Answer Timer (Adjustable starting from 30s) */}
              <div className={`rounded-xl border p-3 space-y-2 ${subSurface}`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                    Answer Timer
                  </span>
                  <span className="font-pl-mono text-xs font-extrabold text-[#FFE47A] tabular-nums">
                    {Math.max(30, config.guessTimer)}s
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={config.guessTimer <= 30}
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        guessTimer: Math.max(30, config.guessTimer - 5),
                      })
                    }
                    className={`w-7 h-7 rounded-md font-pl-mono text-xs font-extrabold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0 ${
                      darkMode
                        ? 'bg-[#1D0632] border-white/15 text-[#FFE47A] hover:border-[#F6C915]/60'
                        : 'bg-white border-[#D8C5EC] text-[#220636]'
                    }`}
                    aria-label="Decrease timer by 5 seconds"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={30}
                    max={120}
                    step={5}
                    value={Math.max(30, config.guessTimer)}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        guessTimer: Math.max(30, Number(e.target.value)),
                      })
                    }
                    aria-label="Answer timer seconds"
                    className="flex-1 accent-[#F6C915] cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={config.guessTimer >= 120}
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        guessTimer: Math.min(120, Math.max(30, config.guessTimer) + 5),
                      })
                    }
                    className={`w-7 h-7 rounded-md font-pl-mono text-xs font-extrabold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0 ${
                      darkMode
                        ? 'bg-[#1D0632] border-white/15 text-[#FFE47A] hover:border-[#F6C915]/60'
                        : 'bg-white border-[#D8C5EC] text-[#220636]'
                    }`}
                    aria-label="Increase timer by 5 seconds"
                  >
                    +
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[30, 45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, guessTimer: sec })}
                      className={`py-1 rounded-md font-pl-mono text-[11px] font-bold border cursor-pointer ${
                        config.guessTimer === sec
                          ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                          : darkMode
                            ? 'bg-[#1D0632] border-white/10 text-[#D5BEEB]'
                            : 'bg-white border-[#D8C5EC] text-[#220636]'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Starting Jackpot */}
              <div className={`rounded-xl border p-3 space-y-2 ${subSurface}`}>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                  Starting Jackpot
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[1000, 2500, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, startingJackpot: amt })}
                      className={`py-1.5 rounded-lg font-pl-mono text-[11px] font-bold border cursor-pointer ${
                        config.startingJackpot === amt
                          ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                          : darkMode
                            ? 'bg-[#1D0632] border-white/10 text-[#D5BEEB]'
                            : 'bg-white border-[#D8C5EC] text-[#220636]'
                      }`}
                    >
                      £{amt >= 1000 ? `${amt / 1000}k` : amt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Category Filters */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                  Question Categories (optional filter)
                </label>
                {config.selectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ ...config, selectedCategories: [] })}
                    className="text-[11px] font-bold text-[#FFE47A] hover:underline cursor-pointer"
                  >
                    Reset All
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POINTLESS_CATEGORIES.map((cat) => {
                  const active = config.selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                          : darkMode
                            ? 'bg-[#12031E] border-[#F6C915]/25 text-[#D5BEEB] hover:border-[#F6C915]/60'
                            : 'bg-[#FAF5FF] border-[#D8C5EC] text-[#4E2A70] hover:border-[#9333EA]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Launch Actions */}
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onStartShow}
                className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Pointless Show</span>
              </button>

              <button
                type="button"
                onClick={onStartAutomatedShow}
                className={`sm:w-56 py-3.5 px-4 rounded-xl border font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  autoPlay
                    ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                    : darkMode
                      ? 'bg-[#2B0944] hover:bg-[#3B1061] border-[#F6C915]/40 text-[#FFE47A]'
                      : 'bg-[#F6EEFD] hover:bg-[#EDE0FA] border-[#D8C5EC] text-[#2B0944]'
                }`}
                title="Automatically advances rounds, reveals, and starts new shows for hands-free streams"
              >
                <Repeat className="w-4 h-4" />
                <span>Automate Show</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className={mutedText}>
                Non-repeating shuffled deck active across all {pointlessMeta.totalCount} boards.
              </span>
              <button
                type="button"
                onClick={onToggleAutoPlay}
                className="font-bold text-[#F6C915] hover:underline cursor-pointer"
              >
                Auto-Play: {autoPlay ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
