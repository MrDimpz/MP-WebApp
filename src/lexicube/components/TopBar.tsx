import { useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  BookOpen,
  LogIn,
  Menu,
  Moon,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UserProfileIcon } from '@/components/user-profile-icon';
import {
  getCleanDisplayName,
  type UnifiedPlayerUser,
  type User,
} from '@/lib/unified-game-auth';
import { CubeSize, GamePhase } from '../types/cube';

export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface TopBarProps {
  size: CubeSize;
  moves: number;
  elapsedSec: number;
  phase: GamePhase;
  solvedWords: number;
  totalWords: number;
  bestScore: number;
  cubesSolved: number;
  puzzleTitle: string;
  drawerOpen: boolean;
  darkMode: boolean;
  soundEnabled: boolean;
  dailyStreak: { streak: number; solvedToday: boolean };
  user: UnifiedPlayerUser | User | null;
  onSelectSize: (size: CubeSize) => void;
  onScramble: () => void;
  onReset: () => void;
  onCyclePuzzleSet: () => void;
  onToggleDrawer: () => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onOpenAuthModal: (tab: 'account' | 'leaderboards') => void;
}

export function TopBar({
  size,
  moves,
  elapsedSec,
  phase,
  solvedWords,
  totalWords,
  bestScore,
  cubesSolved,
  puzzleTitle,
  drawerOpen,
  darkMode,
  soundEnabled,
  dailyStreak,
  user,
  onSelectSize,
  onScramble,
  onReset,
  onCyclePuzzleSet,
  onToggleDrawer,
  onToggleTheme,
  onToggleSound,
  onOpenAuthModal,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isScrambling = phase === 'scrambling';
  const sizes: CubeSize[] = [3, 4, 5];

  const shellSurface = darkMode
    ? 'border-[#D4A437]/45 bg-[#200735]/96 text-[#F5F1FA] shadow-[0_12px_32px_rgba(12,2,22,0.55),inset_0_1px_0_rgba(246,201,21,0.14)]'
    : 'border-[#D4A437]/65 bg-[#FFFDFA]/96 text-[#2B0938] shadow-[0_10px_28px_rgba(43,9,56,0.14)]';

  const subtleBtn = darkMode
    ? 'border-[#D4A437]/35 bg-[#310E4E]/90 text-[#F5F1FA] hover:bg-[#3F1364] hover:border-[#F6C915]/60'
    : 'border-[#D4A437]/50 bg-[#F6F0FA] text-[#2B0938] hover:bg-[#ECE1F7]';

  const segmentTrack = darkMode
    ? 'border-[#D4A437]/35 bg-[#140423]'
    : 'border-[#D4A437]/50 bg-[#EFE6F7]';

  const mutedText = darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]';
  const dividerText = darkMode ? 'text-[#6A3C8F]' : 'text-[#C8B2DB]';

  return (
    <>
      {/* Mobile-Only Floating Menu Trigger (< md) — maximises 3D cube screen real estate */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-end px-2.5 lc-pt-safe md:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open LexiCube menu"
          className={`pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border px-3 text-xs font-bold transition-colors ${shellSurface}`}
        >
          <img
            src="/brand-logo.png"
            alt=""
            aria-hidden="true"
            className="h-5 w-5 rounded-full object-contain"
          />
          <span
            className="font-mono text-[11px] tabular-nums"
            style={{ fontFamily: 'var(--lc-font-mono)' }}
          >
            {moves}m · {formatTime(elapsedSec)}
          </span>
          <Menu className="h-4 w-4 text-[#F6C915]" />
        </button>
      </div>

      {/* Mobile Slide-Over Header Menu (< md) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#10031C]/75"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="LexiCube menu"
            className={`relative z-10 flex h-full w-[min(320px,88vw)] flex-col border-l shadow-2xl ${
              darkMode
                ? 'border-[#D4A437]/45 bg-[#1B062E] text-[#F5F1FA]'
                : 'border-[#D4A437]/60 bg-[#FFFDFA] text-[#2B0938]'
            }`}
          >
            {/* Drawer Header */}
            <div
              className={`flex items-center justify-between border-b px-4 py-3.5 ${
                darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/35'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/brand-logo.png"
                  alt="The Missing Piece"
                  className="h-8 w-8 rounded-full object-contain shrink-0"
                />
                <div className="min-w-0">
                  <h2
                    className="text-base font-extrabold tracking-tight truncate"
                    style={{ fontFamily: 'var(--lc-font-display)' }}
                  >
                    LexiCube
                  </h2>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#D4A437]">
                    The Missing Piece
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${subtleBtn}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Menu Content */}
            <div className="lc-drawer-scroll flex-1 space-y-4 overflow-y-auto p-4">
              {/* Back to Solo Games */}
              <Link
                to="/solo-games"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex h-11 items-center justify-between rounded-xl border px-3.5 text-xs font-bold transition-colors ${subtleBtn}`}
              >
                <span className="inline-flex items-center gap-2">
                  <ArrowLeft className="h-4 w-4 text-[#F6C915]" />
                  Back to Solo Games
                </span>
              </Link>

              {/* Cube Size Selector */}
              <div>
                <p className={`mb-1.5 text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                  Cube Size
                </p>
                <div
                  role="group"
                  aria-label="Cube size"
                  className={`grid grid-cols-3 gap-1 rounded-xl border p-1 ${segmentTrack}`}
                >
                  {sizes.map((s) => {
                    const active = s === size;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={isScrambling}
                        onClick={() => {
                          onSelectSize(s);
                          setMobileMenuOpen(false);
                        }}
                        className={`h-10 rounded-lg text-xs font-extrabold transition-colors disabled:opacity-50 ${
                          active
                            ? 'bg-[#F6C915] text-[#1A052A] shadow-sm'
                            : darkMode
                              ? 'text-[#E6DAF2] hover:bg-[#2B0948]'
                              : 'text-[#3A1250] hover:bg-[#E4D4F4]'
                        }`}
                      >
                        {s}×{s}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Stats Summary */}
              <div
                className={`grid grid-cols-2 gap-2 rounded-xl border p-3 ${
                  darkMode
                    ? 'border-[#D4A437]/25 bg-[#140423]/90'
                    : 'border-[#D4A437]/40 bg-[#F7F1FC]'
                }`}
              >
                <div>
                  <p className={`text-[10px] font-bold uppercase ${mutedText}`}>Moves</p>
                  <p
                    className="font-mono text-base font-bold tabular-nums"
                    style={{ fontFamily: 'var(--lc-font-mono)' }}
                  >
                    {moves}
                  </p>
                </div>
                <div>
                  <p className={`text-[10px] font-bold uppercase ${mutedText}`}>Time</p>
                  <p
                    className="font-mono text-base font-bold tabular-nums"
                    style={{ fontFamily: 'var(--lc-font-mono)' }}
                  >
                    {formatTime(elapsedSec)}
                  </p>
                </div>
                <div>
                  <p className={`text-[10px] font-bold uppercase ${mutedText}`}>Words</p>
                  <p
                    className="font-mono text-base font-bold text-emerald-400 tabular-nums"
                    style={{ fontFamily: 'var(--lc-font-mono)' }}
                  >
                    {solvedWords}/{totalWords}
                  </p>
                </div>
                <div>
                  <p className={`text-[10px] font-bold uppercase ${mutedText}`}>
                    Best Score ({cubesSolved} solved)
                  </p>
                  <p
                    className="font-mono text-base font-bold text-[#F6C915] tabular-nums"
                    style={{ fontFamily: 'var(--lc-font-mono)' }}
                  >
                    {bestScore.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Daily Streak */}
              {dailyStreak.solvedToday && dailyStreak.streak > 0 && (
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${mutedText}`}>Daily Streak</span>
                  <DailyStreakBadge
                    streak={dailyStreak.streak}
                    solvedToday={dailyStreak.solvedToday}
                    variant={darkMode ? 'amber-dark' : 'amber-light'}
                  />
                </div>
              )}

              {/* Cube Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isScrambling}
                  onClick={() => {
                    onReset();
                    setMobileMenuOpen(false);
                  }}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold disabled:opacity-40 ${subtleBtn}`}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#F6C915]" />
                  <span>Reset Cube</span>
                </button>
                <button
                  type="button"
                  disabled={isScrambling}
                  onClick={() => {
                    onCyclePuzzleSet();
                    setMobileMenuOpen(false);
                  }}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold disabled:opacity-40 ${subtleBtn}`}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#F6C915]" />
                  <span className="truncate">{puzzleTitle}</span>
                </button>
              </div>

              {/* Leaderboard & Account */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuthModal('leaderboards');
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F6C915] text-xs font-extrabold text-[#1A052A] shadow-md hover:bg-[#FFE066]"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Public Leaderboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuthModal('account');
                  }}
                  className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold ${subtleBtn}`}
                >
                  {user ? (
                    <>
                      <UserProfileIcon user={user} size={20} />
                      <span className="truncate">{getCleanDisplayName(user)}</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4 text-[#F6C915]" />
                      <span>Sign In / Cloud Sync</span>
                    </>
                  )}
                </button>
              </div>

              {/* Theme & Sound */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold ${subtleBtn}`}
                >
                  {darkMode ? (
                    <>
                      <Sun className="h-4 w-4 text-[#F6C915]" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4 text-[#4A1268]" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold ${subtleBtn}`}
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="h-4 w-4 text-[#F6C915]" />
                      <span>Sound On</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-4 w-4 opacity-60" />
                      <span>Muted</span>
                    </>
                  )}
                </button>
              </div>

              {/* Tips */}
              <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                Drag any tile to rotate its slice. Drag the background to orbit the cube, or pinch
                with two fingers to zoom.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Full Desktop / Tablet Header (>= md) — tagged custom so global MobileHeaderDrawer skips it */}
      <header
        data-mobile-header-custom="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-20 hidden px-4 pt-3.5 md:block lg:px-5"
      >
        <div
          className={`pointer-events-auto mx-auto flex max-w-[1480px] items-center justify-between gap-x-3 rounded-2xl border px-4 py-2 ${shellSurface}`}
        >
          {/* Zone 1: Back + Missing Piece Brand + Size Switcher */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/solo-games"
              title="Back to Solo Games"
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${subtleBtn}`}
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#F6C915]" />
              <span className="hidden xl:inline">Solo Games</span>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="h-8 w-8 rounded-full object-contain shrink-0"
              />
              <div className="leading-tight">
                <span
                  className="block text-base font-extrabold tracking-tight whitespace-nowrap"
                  style={{ fontFamily: 'var(--lc-font-display)' }}
                >
                  LexiCube
                </span>
                <span className="hidden text-[9px] font-bold uppercase tracking-widest text-[#D4A437] lg:block">
                  The Missing Piece
                </span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Cube size"
              className={`flex items-center rounded-lg border p-0.5 ${segmentTrack}`}
            >
              {sizes.map((s) => {
                const active = s === size;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={isScrambling}
                    onClick={() => onSelectSize(s)}
                    className={`rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-[#F6C915] text-[#1A052A] shadow-sm'
                        : darkMode
                          ? 'text-[#DFD2EE] hover:bg-[#2B0948] hover:text-white'
                          : 'text-[#3A1250] hover:bg-[#E2D1F3]'
                    }`}
                  >
                    {s}×{s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Zone 2: Clean Unboxed Tabular Stats */}
          <div className="flex items-center gap-2.5 text-sm">
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className={`text-xs ${mutedText}`}>Moves</span>
              <span
                className="font-mono text-sm font-bold tabular-nums"
                style={{ fontFamily: 'var(--lc-font-mono)' }}
              >
                {moves}
              </span>
            </div>
            <span className={dividerText} aria-hidden="true">
              ·
            </span>
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className={`text-xs ${mutedText}`}>Time</span>
              <span
                className="font-mono text-sm font-bold tabular-nums"
                style={{ fontFamily: 'var(--lc-font-mono)' }}
              >
                {formatTime(elapsedSec)}
              </span>
            </div>
            <span className={dividerText} aria-hidden="true">
              ·
            </span>
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className={`text-xs ${mutedText}`}>Words</span>
              <span
                className={`font-mono text-sm font-bold tabular-nums ${
                  darkMode ? 'text-emerald-400' : 'text-emerald-700'
                }`}
                style={{ fontFamily: 'var(--lc-font-mono)' }}
              >
                {solvedWords}/{totalWords}
              </span>
            </div>
            {bestScore > 0 && (
              <>
                <span className={`hidden xl:inline ${dividerText}`} aria-hidden="true">
                  ·
                </span>
                <div className="hidden items-baseline gap-1.5 whitespace-nowrap xl:flex">
                  <span className={`text-xs ${mutedText}`}>Best</span>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      darkMode ? 'text-[#F6C915]' : 'text-[#A07000]'
                    }`}
                    style={{ fontFamily: 'var(--lc-font-mono)' }}
                  >
                    {bestScore.toLocaleString()}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Zone 3: Actions + Site Utilities */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isScrambling}
              onClick={onScramble}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F6C915] px-3 text-xs font-extrabold text-[#1A052A] transition-colors hover:bg-[#FFE066] active:bg-[#E2B50F] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Shuffle className="h-3.5 w-3.5 shrink-0" />
              <span>{isScrambling ? 'Scrambling...' : 'Scramble'}</span>
            </button>

            <button
              type="button"
              disabled={isScrambling}
              onClick={onReset}
              aria-label="Reset cube to solved state"
              title="Reset cube"
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${subtleBtn}`}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={onToggleDrawer}
              aria-expanded={drawerOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                drawerOpen
                  ? darkMode
                    ? 'border-[#F6C915]/70 bg-[#F6C915]/18 text-[#FFE47A]'
                    : 'border-[#B8860B] bg-[#F6C915]/25 text-[#2B0938]'
                  : subtleBtn
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Target Words</span>
            </button>

            <div className="hidden lg:block">
              <DailyStreakBadge
                streak={dailyStreak.streak}
                solvedToday={dailyStreak.solvedToday}
                compact
                variant={darkMode ? 'amber-dark' : 'amber-light'}
              />
            </div>

            <button
              type="button"
              onClick={() => onOpenAuthModal('leaderboards')}
              title="Public Leaderboard"
              aria-label="Open Public Leaderboard"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${subtleBtn}`}
            >
              <Trophy className="h-4 w-4 text-[#F6C915]" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${subtleBtn}`}
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-[#F6C915]" />
              ) : (
                <Moon className="h-4 w-4 text-[#4A1268]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenAuthModal('account')}
              title={user ? `Account: ${getCleanDisplayName(user)}` : 'Sign In for Cloud Sync'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors shrink-0 cursor-pointer ${subtleBtn}`}
            >
              {user ? (
                <>
                  <UserProfileIcon user={user} size={20} />
                  <span className="hidden max-w-[90px] truncate xl:inline">
                    {getCleanDisplayName(user)}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5 text-[#F6C915]" />
                  <span className="hidden xl:inline">Sign In</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
