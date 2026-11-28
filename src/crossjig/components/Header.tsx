import React from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Calendar,
  HelpCircle,
  LogIn,
  Moon,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { getCleanDisplayName, type UnifiedPlayerUser } from '@/lib/unified-game-auth';
import { GameMode, MODE_CONFIGS } from '../game/types';

interface HeaderProps {
  activeMode: GameMode;
  darkMode: boolean;
  soundEnabled: boolean;
  user: UnifiedPlayerUser | null;
  dailyStreak: { solvedToday: boolean; streak: number };
  isViewingPastArchive?: boolean;
  onSelectMode: (mode: GameMode) => void;
  onNewPuzzle: () => void;
  onOpenArchive: () => void;
  onOpenHowToPlay: () => void;
  onToggleDarkMode: () => void;
  onToggleSound: () => void;
  onOpenLeaderboard: () => void;
  onOpenAccount: () => void;
}

const MODES: GameMode[] = ['daily', 'mini', 'classic', 'master'];

export const Header: React.FC<HeaderProps> = ({
  activeMode,
  darkMode,
  soundEnabled,
  user,
  dailyStreak,
  isViewingPastArchive = false,
  onSelectMode,
  onNewPuzzle,
  onOpenArchive,
  onOpenHowToPlay,
  onToggleDarkMode,
  onToggleSound,
  onOpenLeaderboard,
  onOpenAccount,
}) => {
  return (
    <header
      className={`w-full border-b transition-colors ${
        darkMode
          ? 'border-[#D4A437]/40 bg-[#1B052C]/95 text-[#FAF7FF]'
          : 'border-[#D4A437]/50 bg-[#FFFFFF]/95 text-[#220636]'
      } backdrop-blur-md`}
    >
      {/* Top Bar: Guaranteed single-line on mobile (360px+) and spacious on desktop */}
      <div className="mx-auto flex min-h-12 max-w-6xl items-center justify-between gap-2 px-2.5 py-1.5 sm:min-h-14 sm:gap-3 sm:px-6 sm:py-2">
        {/* Left: Back to Solo Games & Brand Lockup */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3.5 shrink-0">
          <Link
            to="/solo-games"
            aria-label="Back to Solo Games"
            className={`inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 sm:w-auto sm:px-2.5 ${
              darkMode
                ? 'border-[#D4A437]/45 bg-[#2B0944] text-[#F6C915] hover:bg-[#380C59]'
                : 'border-[#D4A437]/60 bg-[#2B0938] text-[#F6C915] hover:bg-[#3D0D52]'
            }`}
            title="Back to Solo Games"
          >
            <ArrowLeft className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">Solo Games</span>
          </Link>

          <button
            type="button"
            onClick={() => onSelectMode('master')}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0 sm:gap-2.5"
          >
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full border border-[#F6C915] object-contain shadow-sm shrink-0 bg-[#1D0830] sm:h-8 sm:w-8"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-display text-base font-extrabold tracking-tight leading-none sm:text-xl ${
                    darkMode ? 'text-[#FAF7FF]' : 'text-[#2B0938]'
                  }`}
                >
                  Cross<span className="text-[#D4A437] dark:text-[#F6C915]">Jig</span>
                </span>
              </div>
              <p
                className={`hidden sm:block text-[10px] font-bold tracking-wider uppercase ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
                }`}
              >
                Tactile Crossword Jigsaw
              </p>
            </div>
          </button>
        </div>

        {/* Center: Puzzle Mode Navigation (Desktop lg+) */}
        <nav
          className={`hidden lg:flex items-center gap-1 rounded-xl border p-1 ${
            darkMode
              ? 'border-[#D4A437]/35 bg-[#12031F]/80'
              : 'border-[#D9C6EC] bg-[#F5EFFA]'
          }`}
          aria-label="Puzzle modes"
        >
          {MODES.map((mode) => {
            const isActive = activeMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onSelectMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                    : darkMode
                      ? 'text-[#D6CBE2] hover:text-white hover:bg-white/5'
                      : 'text-[#4A1C63] hover:text-[#1D0830] hover:bg-[#E7D8F3]/60'
                }`}
              >
                {MODE_CONFIGS[mode].label}
              </button>
            );
          })}
        </nav>

        {/* Right: Primary Mobile Actions + Full Desktop Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onNewPuzzle}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F6C915] px-2.5 text-xs font-extrabold text-[#1D0830] shadow-xs transition-all hover:bg-[#FFE047] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer sm:px-3"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">New Puzzle</span>
          </button>

          <DailyStreakBadge
            streak={dailyStreak.streak}
            solvedToday={dailyStreak.solvedToday}
            variant={darkMode ? 'gold' : 'amber-light'}
          />

          {/* Archive (shown in Row 1 on sm+, moved cleanly to Row 2 on <sm to prevent wrapping) */}
          <button
            type="button"
            onClick={onOpenArchive}
            title="1-Year Daily Calendar Archive (365 Puzzles)"
            className={`hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isViewingPastArchive
                ? 'border-[#F6C915] bg-[#F6C915] text-[#1D0830] shadow-xs'
                : darkMode
                  ? 'border-[#D4A437]/45 bg-[#2B0944] text-[#F6C915] hover:bg-[#380C59]'
                  : 'border-[#D4A437]/60 bg-[#2B0938] text-[#F6C915] hover:bg-[#3D0D52]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Archive</span>
          </button>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            title="Leaderboards"
            aria-label="Leaderboards"
            className={`inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer xl:w-auto xl:px-2.5 ${
              darkMode
                ? 'border-[#D4A437]/45 bg-[#2B0944] text-[#F6C915] hover:bg-[#380C59]'
                : 'border-[#D4A437]/60 bg-[#2B0938] text-[#F6C915] hover:bg-[#3D0D52]'
            }`}
          >
            <Trophy className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
            <span className="hidden xl:inline">Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            title={user ? `Signed in as ${getCleanDisplayName(user)}` : 'Sign In / Account'}
            aria-label={user ? `Account: ${getCleanDisplayName(user)}` : 'Sign In'}
            className={`inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer md:w-auto md:px-2.5 ${
              user
                ? darkMode
                  ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60'
                  : 'border-emerald-600/40 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : darkMode
                  ? 'border-[#D4A437]/40 bg-white/10 text-[#FAF7FF] hover:bg-white/15'
                  : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:bg-[#EADBF6]'
            }`}
          >
            {user ? (
              <>
                <UserProfileIcon
                  user={user}
                  size={16}
                  imgClassName="w-4 h-4 rounded-full object-cover shrink-0 border border-[#F6C915]"
                />
                <span className="hidden md:inline max-w-[96px] truncate">
                  {getCleanDisplayName(user)}
                </span>
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4 shrink-0 text-[#D4A437] dark:text-[#F6C915] sm:h-3.5 sm:w-3.5" />
                <span className="hidden md:inline">Sign In</span>
              </>
            )}
          </button>

          {/* Desktop / Tablet Utilities (shown in Row 2 on <sm) */}
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
              darkMode
                ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF] hover:border-[#F6C915]'
                : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-60" />}
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
              darkMode
                ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#F6C915] hover:border-[#F6C915]'
                : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
            }`}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenHowToPlay}
            title="How to Play"
            aria-label="How to Play"
            className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
              darkMode
                ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF] hover:border-[#F6C915]'
                : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Mode Bar + Compact Mobile Utilities (visible below lg) */}
      <div
        className={`border-t px-2.5 py-1.5 sm:px-6 lg:hidden ${
          darkMode ? 'border-[#D4A437]/25 bg-[#140322]' : 'border-[#E5D8F2] bg-[#F8F4FC]'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
            {MODES.map((mode) => {
              const isActive = activeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSelectMode(mode)}
                  className={`min-h-[34px] rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer sm:px-3 sm:text-xs ${
                    isActive
                      ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-[#4A1C63] hover:text-[#1D0830]'
                  }`}
                >
                  {MODE_CONFIGS[mode].label}
                </button>
              );
            })}
          </div>

          {/* Mobile-only compact utility icons (Archive, Sound, Theme, Help) — zero duplication with Row 1 */}
          <div className="flex items-center gap-1 shrink-0 sm:hidden">
            <button
              type="button"
              onClick={onOpenArchive}
              aria-label="Open 1-Year Daily Archive"
              title="1-Year Daily Archive"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isViewingPastArchive
                  ? 'border-[#F6C915] bg-[#F6C915] text-[#1D0830]'
                  : darkMode
                    ? 'border-[#D4A437]/40 bg-[#2B0944] text-[#F6C915]'
                    : 'border-[#D9C6EC] bg-white text-[#2B0938]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF]'
                  : 'border-[#D9C6EC] bg-white text-[#2B0938]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#F6C915]'
                  : 'border-[#D9C6EC] bg-white text-[#2B0938]'
              }`}
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onOpenHowToPlay}
              aria-label="How to Play"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF]'
                  : 'border-[#D9C6EC] bg-white text-[#2B0938]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
