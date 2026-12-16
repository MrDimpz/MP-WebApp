import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Grid2x2,
  Moon,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import '@/flipgrid/shared/flipgrid.css';
import type { BoardSize, SoloFlipMode, TileMode, TileState } from '@/flipgrid/shared/types';
import {
  buildShuffledTiles,
  formatPairNumber,
  getColumnLabels,
  getGridDimension,
  getRowLabels,
} from '@/flipgrid/shared/tiles';
import { TileSymbol } from '@/flipgrid/shared/TileSymbol';
import { flipGridAudio } from '@/flipgrid/shared/sound';
import { useSiteTheme } from '@/lib/site-theme';
import {
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import {
  getLocalTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '@/components/user-profile-icon';

const STATS_STORAGE_KEY = 'mp_flipgrid_solo_stats_v1';
const DAILY_DONE_STORAGE_KEY = 'mp_flipgrid_solo_daily_v1';
const MISMATCH_REVEAL_MS = 760;
const PEEK_DURATION_MS = 2000;

interface SoloStats {
  gamesCompleted: number;
  bestScore: number;
  bestScore4x4: number;
  bestScore6x6: number;
  bestStreak: number;
  bestMoves4x4: number | null;
  bestMoves6x6: number | null;
  dailyClears: number;
}

const DEFAULT_STATS: SoloStats = {
  gamesCompleted: 0,
  bestScore: 0,
  bestScore4x4: 0,
  bestScore6x6: 0,
  bestStreak: 0,
  bestMoves4x4: null,
  bestMoves6x6: null,
  dailyClears: 0,
};

function loadStats(): SoloStats {
  if (typeof window === 'undefined') return DEFAULT_STATS;
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<SoloStats>;
    return {
      gamesCompleted: Number(parsed.gamesCompleted) || 0,
      bestScore: Number(parsed.bestScore) || 0,
      bestScore4x4: Number(parsed.bestScore4x4) || 0,
      bestScore6x6: Number(parsed.bestScore6x6) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      bestMoves4x4: typeof parsed.bestMoves4x4 === 'number' ? parsed.bestMoves4x4 : null,
      bestMoves6x6: typeof parsed.bestMoves6x6 === 'number' ? parsed.bestMoves6x6 : null,
      dailyClears: Number(parsed.dailyClears) || 0,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

function saveStats(stats: SoloStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

function getDailySeedKey(dateStr: string, boardSize: BoardSize): string {
  return `flipgrid_daily_${dateStr}_${boardSize}`;
}

function loadCompletedDailyKeys(): Record<string, { score: number; moves: number; timeSec: number }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DAILY_DONE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCompletedDailyKey(
  key: string,
  result: { score: number; moves: number; timeSec: number }
): Record<string, { score: number; moves: number; timeSec: number }> {
  const prev = loadCompletedDailyKeys();
  const existing = prev[key];
  const next = {
    ...prev,
    [key]: existing && existing.score > result.score ? existing : result,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DAILY_DONE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

function getBlitzInitialSeconds(boardSize: BoardSize): number {
  return boardSize === 16 ? 60 : 150;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function computeStarRating(boardSize: BoardSize, moves: number): 1 | 2 | 3 {
  if (boardSize === 16) {
    if (moves <= 12) return 3;
    if (moves <= 17) return 2;
    return 1;
  }
  if (moves <= 28) return 3;
  if (moves <= 40) return 2;
  return 1;
}

function fireSoloConfetti() {
  try {
    confetti({
      particleCount: 95,
      spread: 78,
      origin: { y: 0.6 },
      colors: ['#F6C915', '#FFE47A', '#9333EA', '#10B981', '#FFFFFF'],
    });
  } catch {
    // Ignore in headless environments
  }
}

export default function FlipGridSoloApp() {
  const { user: siteUser } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const dailyStreak = useDailyStreak('flipgrid');
  const todayStr = getLocalTodayDateStr();

  const [mode, setMode] = useState<SoloFlipMode>('classic');
  const [boardSize, setBoardSize] = useState<BoardSize>(16);
  const [tileMode, setTileMode] = useState<TileMode>('symbols');
  const [tiles, setTiles] = useState<TileState[]>(() => buildShuffledTiles(16));

  const [selectedCoords, setSelectedCoords] = useState<string[]>([]);
  const [mismatchCoords, setMismatchCoords] = useState<[string, string] | null>(null);
  const [matchCoords, setMatchCoords] = useState<[string, string] | null>(null);

  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestRoundStreak, setBestRoundStreak] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [blitzLeftSec, setBlitzLeftSec] = useState(() => getBlitzInitialSeconds(16));
  const [hasStarted, setHasStarted] = useState(false);
  const [status, setStatus] = useState<'PLAYING' | 'WON' | 'TIME_UP'>('PLAYING');

  const [peeking, setPeeking] = useState(false);
  const [peeksRemaining, setPeeksRemaining] = useState(1);
  const [toastText, setToastText] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const [soundMuted, setSoundMuted] = useState(false);
  const [stats, setStats] = useState<SoloStats>(() => loadStats());
  const [dailyDoneMap, setDailyDoneMap] = useState(() => loadCompletedDailyKeys());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('account');

  const mismatchTimerRef = useRef<number | null>(null);
  const matchTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    flipGridAudio.setMuted(soundMuted);
  }, [soundMuted]);

  const clearTimers = useCallback(() => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    if (matchTimerRef.current !== null) {
      window.clearTimeout(matchTimerRef.current);
      matchTimerRef.current = null;
    }
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastText(null);
    }, 1800);
  }, []);

  const startBoard = useCallback(
    (nextMode: SoloFlipMode, nextSize: BoardSize) => {
      clearTimers();
      const seed = nextMode === 'daily' ? getDailySeedKey(todayStr, nextSize) : undefined;
      setTiles(buildShuffledTiles(nextSize, seed));
      setSelectedCoords([]);
      setMismatchCoords(null);
      setMatchCoords(null);
      setMoves(0);
      setScore(0);
      setStreak(0);
      setBestRoundStreak(0);
      setElapsedSec(0);
      setBlitzLeftSec(getBlitzInitialSeconds(nextSize));
      setHasStarted(false);
      setStatus('PLAYING');
      setPeeking(false);
      setPeeksRemaining(1);
      setIsNewBest(false);
      setToastText(null);
    },
    [clearTimers, todayStr]
  );

  // Clock timer
  useEffect(() => {
    if (!hasStarted || status !== 'PLAYING') return;
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      if (mode === 'blitz') {
        setBlitzLeftSec((prev) => {
          if (prev <= 1) {
            setStatus('TIME_UP');
            flipGridAudio.play('mismatch');
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasStarted, mode, status]);

  const totalPairs = boardSize / 2;
  const matchedPairs = useMemo(
    () => tiles.filter((t) => t.status === 'matched').length / 2,
    [tiles]
  );
  const progressPct = Math.round((matchedPairs / totalPairs) * 100);
  const dim = getGridDimension(boardSize);
  const cols = getColumnLabels(boardSize);
  const rows = getRowLabels(boardSize);

  const handleModeChange = (nextMode: SoloFlipMode) => {
    setMode(nextMode);
    startBoard(nextMode, boardSize);
  };

  const handleSizeChange = (nextSize: BoardSize) => {
    setBoardSize(nextSize);
    startBoard(mode, nextSize);
  };

  const handlePeek = () => {
    if (status !== 'PLAYING' || peeking || peeksRemaining <= 0) return;
    setPeeksRemaining((p) => Math.max(0, p - 1));
    setPeeking(true);
    flipGridAudio.play('flip');
    showToast('2-second Board Peek!');
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
    }
    peekTimerRef.current = window.setTimeout(() => {
      peekTimerRef.current = null;
      setPeeking(false);
    }, PEEK_DURATION_MS);
  };

  const completeVictory = useCallback(
    (baseScore: number, finalMoves: number, finalBestStreak: number) => {
      const perfectMoves = boardSize / 2;
      const extraMoves = Math.max(0, finalMoves - perfectMoves);
      const efficiencyBonus = Math.max(
        0,
        (boardSize === 16 ? 400 : 800) - extraMoves * (boardSize === 16 ? 25 : 20)
      );
      const timeBonus =
        mode === 'blitz'
          ? blitzLeftSec * 15
          : Math.max(0, (boardSize === 16 ? 200 : 450) - elapsedSec * 3);
      const dailyBonus = mode === 'daily' ? 250 : 0;
      const finalScore = baseScore + efficiencyBonus + timeBonus + dailyBonus;

      setScore(finalScore);
      setStatus('WON');
      flipGridAudio.play('victory');
      fireSoloConfetti();

      const prevBest = stats.bestScore;
      const updatedStats: SoloStats = {
        gamesCompleted: stats.gamesCompleted + 1,
        bestScore: Math.max(stats.bestScore, finalScore),
        bestScore4x4:
          boardSize === 16 ? Math.max(stats.bestScore4x4, finalScore) : stats.bestScore4x4,
        bestScore6x6:
          boardSize === 36 ? Math.max(stats.bestScore6x6, finalScore) : stats.bestScore6x6,
        bestStreak: Math.max(stats.bestStreak, finalBestStreak),
        bestMoves4x4:
          boardSize === 16
            ? stats.bestMoves4x4 === null
              ? finalMoves
              : Math.min(stats.bestMoves4x4, finalMoves)
            : stats.bestMoves4x4,
        bestMoves6x6:
          boardSize === 36
            ? stats.bestMoves6x6 === null
              ? finalMoves
              : Math.min(stats.bestMoves6x6, finalMoves)
            : stats.bestMoves6x6,
        dailyClears: mode === 'daily' ? stats.dailyClears + 1 : stats.dailyClears,
      };
      setStats(updatedStats);
      saveStats(updatedStats);
      setIsNewBest(finalScore > prevBest);

      if (mode === 'daily') {
        const key = getDailySeedKey(todayStr, boardSize);
        setDailyDoneMap(
          saveCompletedDailyKey(key, {
            score: finalScore,
            moves: finalMoves,
            timeSec: elapsedSec,
          })
        );
      }

      recordDailyPuzzleSolved('flipgrid');
      void saveUnifiedLeaderboardScore({
        user: siteUser,
        gameId: 'flipgrid',
        puzzleTitle: `FlipGrid ${dim}×${dim} (${mode})`,
        score: finalScore,
        metricLabel: 'pts',
      });
    },
    [blitzLeftSec, boardSize, dim, elapsedSec, mode, siteUser, stats, todayStr]
  );

  const handleTileTap = (coord: string) => {
    if (status !== 'PLAYING' || peeking) return;
    const target = tiles.find((t) => t.coord === coord);
    if (!target || target.status === 'matched') return;

    if (!hasStarted) {
      setHasStarted(true);
    }

    // If a mismatch is currently showing, fast-resolve it immediately so brisk players never stall
    let workingTiles = tiles;
    let workingSelected = selectedCoords;
    if (mismatchCoords) {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
        mismatchTimerRef.current = null;
      }
      const [mA, mB] = mismatchCoords;
      workingTiles = tiles.map((t) =>
        t.coord === mA || t.coord === mB ? { ...t, status: 'hidden' as const } : t
      );
      setMismatchCoords(null);
      workingSelected = [];
      // If they tapped one of the mismatching tiles, allow re-selecting it cleanly
    }

    if (workingSelected.includes(coord)) return;

    // First card of the pair
    if (workingSelected.length === 0) {
      const nextTiles = workingTiles.map((t) =>
        t.coord === coord ? { ...t, status: 'flipped' as const } : t
      );
      setTiles(nextTiles);
      setSelectedCoords([coord]);
      flipGridAudio.play('flip');
      return;
    }

    // Second card of the pair
    const firstCoord = workingSelected[0];
    const firstTile = workingTiles.find((t) => t.coord === firstCoord);
    const secondTile = workingTiles.find((t) => t.coord === coord);
    if (!firstTile || !secondTile) return;

    const nextMoves = moves + 1;
    setMoves(nextMoves);

    if (firstTile.pairId === secondTile.pairId) {
      const nextStreak = streak + 1;
      const nextBestStreak = Math.max(bestRoundStreak, nextStreak);
      const streakBonus = Math.min(150, (nextStreak - 1) * 25);
      const pairPoints = 100 + streakBonus;
      const nextScore = score + pairPoints;

      const nextTiles = workingTiles.map((t) =>
        t.coord === firstCoord || t.coord === coord
          ? { ...t, status: 'matched' as const }
          : t
      );
      setTiles(nextTiles);
      setSelectedCoords([]);
      setStreak(nextStreak);
      setBestRoundStreak(nextBestStreak);
      setScore(nextScore);
      setMatchCoords([firstCoord, coord]);

      if (matchTimerRef.current !== null) {
        window.clearTimeout(matchTimerRef.current);
      }
      matchTimerRef.current = window.setTimeout(() => {
        matchTimerRef.current = null;
        setMatchCoords(null);
      }, 650);

      if (mode === 'blitz') {
        const timeGain = nextStreak >= 3 ? 6 : 4;
        setBlitzLeftSec((prev) => prev + timeGain);
        showToast(
          nextStreak >= 2
            ? `${nextStreak}× Streak! +${pairPoints} pts · +${timeGain}s`
            : `Match! +${pairPoints} pts · +${timeGain}s`
        );
      } else {
        showToast(
          nextStreak >= 2
            ? `${nextStreak}× Streak! +${pairPoints} pts`
            : `Matched ${firstCoord} & ${coord} · +${pairPoints}`
        );
      }

      const allMatched = nextTiles.every((t) => t.status === 'matched');
      if (allMatched) {
        completeVictory(nextScore, nextMoves, nextBestStreak);
      } else {
        flipGridAudio.play(nextStreak >= 2 ? 'streak' : 'match');
      }
    } else {
      const nextTiles = workingTiles.map((t) =>
        t.coord === coord ? { ...t, status: 'flipped' as const } : t
      );
      setTiles(nextTiles);
      setSelectedCoords([firstCoord, coord]);
      setStreak(0);
      setMismatchCoords([firstCoord, coord]);
      flipGridAudio.play('flip');

      mismatchTimerRef.current = window.setTimeout(() => {
        mismatchTimerRef.current = null;
        setTiles((prev) =>
          prev.map((t) =>
            t.coord === firstCoord || t.coord === coord
              ? { ...t, status: 'hidden' as const }
              : t
          )
        );
        setSelectedCoords([]);
        setMismatchCoords(null);
      }, MISMATCH_REVEAL_MS);
    }
  };

  const dailyKey = getDailySeedKey(todayStr, boardSize);
  const dailyRecord = dailyDoneMap[dailyKey];
  const accuracyPct = moves > 0 ? Math.round((matchedPairs / moves) * 100) : 100;
  const starRating = computeStarRating(boardSize, moves);
  const currentBestForSize = boardSize === 16 ? stats.bestScore4x4 : stats.bestScore6x6;
  const isCompact6x6 = boardSize === 36;

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        darkMode
          ? 'bg-[#160524] text-[#F5F3F7]'
          : 'bg-[#F8F5FC] text-[#1D0830]'
      }`}
    >
      {/* Compact Branded Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode
            ? 'border-[#D4A437]/35 bg-[#1B052E]/95'
            : 'border-purple-200 bg-white/95'
        }`}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 sm:px-5 h-13 sm:h-14">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/solo-games"
              aria-label="Back to Solo Games"
              className={`inline-flex h-9 w-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                darkMode
                  ? 'bg-white/10 text-[#F5F3F7] hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Solo Games</span>
            </Link>

            <Link to="/" className="flex items-center gap-2 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-7 h-7 rounded-full object-contain shrink-0"
              />
              <span
                className={`text-sm sm:text-lg font-extrabold tracking-tight truncate ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#23063A]'
                }`}
              >
                FlipGrid Solo
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <DailyStreakBadge
              solvedToday={dailyStreak.solvedToday}
              streak={dailyStreak.streak}
              variant={darkMode ? 'amber-dark' : 'amber-light'}
              compact
            />

            <button
              type="button"
              onClick={() => {
                setAuthModalTab('leaderboards');
                setAuthModalOpen(true);
              }}
              aria-label="Leaderboards"
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0948] border border-[#D4A437]/45 text-[#F6C915] hover:bg-[#3A0E61]'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span className="hidden sm:inline">Ranks</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundMuted((m) => !m)}
              aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-[#E9DDF5] hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle light or dark mode"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-[#F6C915] hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthModalTab('account');
                setAuthModalOpen(true);
              }}
              aria-label="Account profile"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              <UserProfileIcon user={siteUser} className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Screen Responsive Workspace */}
      <main className="mx-auto w-full max-w-3xl flex-1 flex flex-col px-2.5 sm:px-5 py-2.5 sm:py-4 gap-2.5 sm:gap-3.5">
        {/* Compact Mode + Grid + Tile Mode Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mode Segmented Control */}
          <div
            className={`inline-flex items-center p-0.5 rounded-xl border ${
              darkMode
                ? 'bg-[#210738] border-[#D4A437]/30'
                : 'bg-purple-100 border-purple-200'
            }`}
          >
            {(
              [
                { id: 'classic' as const, label: 'Classic', icon: Grid2x2 },
                { id: 'daily' as const, label: 'Daily', icon: Calendar },
                { id: 'blitz' as const, label: 'Blitz', icon: Zap },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModeChange(item.id)}
                  className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#F6C915] text-[#1D0830] shadow-sm'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900 hover:bg-purple-200/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Board Size + Tile Style */}
          <div className="flex items-center gap-1.5">
            <div
              className={`inline-flex items-center p-0.5 rounded-xl border ${
                darkMode
                  ? 'bg-[#210738] border-white/15'
                  : 'bg-purple-100 border-purple-200'
              }`}
            >
              {([16, 36] as BoardSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleSizeChange(sz)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    boardSize === sz
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900'
                  }`}
                >
                  {sz === 16 ? '4×4' : '6×6'}
                </button>
              ))}
            </div>

            <div
              className={`inline-flex items-center p-0.5 rounded-xl border ${
                darkMode
                  ? 'bg-[#210738] border-white/15'
                  : 'bg-purple-100 border-purple-200'
              }`}
            >
              {(['symbols', 'numbers'] as TileMode[]).map((tm) => (
                <button
                  key={tm}
                  type="button"
                  onClick={() => setTileMode(tm)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    tileMode === tm
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900'
                  }`}
                >
                  {tm === 'symbols' ? 'Icons' : '123'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Compact 4-Stat HUD Strip */}
        <div
          className={`grid grid-cols-4 gap-1.5 sm:gap-2.5 rounded-2xl border p-2 sm:p-2.5 ${
            darkMode
              ? 'bg-[#210738] border-[#D4A437]/30'
              : 'bg-white border-purple-200 shadow-xs'
          }`}
        >
          <div className="text-center">
            <div
              className={`text-[10px] uppercase tracking-wider font-bold ${
                darkMode ? 'text-[#B5A1CC]' : 'text-purple-700/70'
              }`}
            >
              Pairs
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums">
              {matchedPairs}/{totalPairs}
            </div>
          </div>

          <div className="text-center">
            <div
              className={`text-[10px] uppercase tracking-wider font-bold ${
                darkMode ? 'text-[#B5A1CC]' : 'text-purple-700/70'
              }`}
            >
              Moves
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums">
              {moves}
            </div>
          </div>

          <div className="text-center">
            <div
              className={`text-[10px] uppercase tracking-wider font-bold flex items-center justify-center gap-0.5 ${
                streak >= 2
                  ? 'text-[#F6C915]'
                  : darkMode
                    ? 'text-[#B5A1CC]'
                    : 'text-purple-700/70'
              }`}
            >
              {streak >= 2 && <Flame className="w-3 h-3" />}
              <span>{streak >= 2 ? `${streak}×` : 'Score'}</span>
            </div>
            <div
              className={`text-sm sm:text-base font-black font-mono tabular-nums ${
                darkMode ? 'text-[#F6C915]' : 'text-[#23063A]'
              }`}
            >
              {score}
            </div>
          </div>

          <div className="text-center">
            <div
              className={`text-[10px] uppercase tracking-wider font-bold flex items-center justify-center gap-0.5 ${
                mode === 'blitz' && blitzLeftSec <= 12
                  ? 'text-rose-400'
                  : darkMode
                    ? 'text-[#B5A1CC]'
                    : 'text-purple-700/70'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>{mode === 'blitz' ? 'Left' : 'Time'}</span>
            </div>
            <div
              className={`text-sm sm:text-base font-black font-mono tabular-nums ${
                mode === 'blitz' && blitzLeftSec <= 12 ? 'text-rose-400 animate-pulse' : ''
              }`}
            >
              {formatClock(mode === 'blitz' ? blitzLeftSec : elapsedSec)}
            </div>
          </div>
        </div>

        {/* Main 3D Memory Board Container */}
        <section
          className={`relative rounded-2xl border p-2.5 sm:p-4 transition-colors ${
            darkMode
              ? 'bg-[#210738] border-[#D4A437]/40 shadow-[0_14px_38px_rgba(10,2,20,0.5)]'
              : 'bg-white border-purple-200 shadow-sm'
          }`}
        >
          {/* Thin Status & Progress Line */}
          <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              {toastText ? (
                <span className="font-extrabold text-[#F6C915] truncate">{toastText}</span>
              ) : mode === 'daily' && dailyRecord ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-400 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Today cleared ({dailyRecord.score} pts) — replay anytime
                </span>
              ) : (
                <span
                  className={`font-medium truncate ${
                    darkMode ? 'text-[#D6CBE2]' : 'text-purple-900/80'
                  }`}
                >
                  {mode === 'blitz'
                    ? 'Match pairs to earn +4s (+6s on 3× streak)!'
                    : mode === 'daily'
                      ? `Daily Puzzle · ${todayStr}`
                      : 'Flip matching pairs with minimal moves to earn 3 stars.'}
                </span>
              )}
            </div>
            <span className="font-mono font-bold text-[11px] tabular-nums shrink-0 text-[#F6C915]">
              {progressPct}%
            </span>
          </div>

          <div
            className={`mb-3 h-1.5 w-full overflow-hidden rounded-full ${
              darkMode ? 'bg-[#160524]' : 'bg-purple-100'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Coordinate Grid */}
          <div
            className={`mx-auto ${
              isCompact6x6 ? 'max-w-[540px]' : 'max-w-[460px]'
            }`}
          >
            {/* Column Headers */}
            <div
              className={`grid items-center mb-1 ${
                isCompact6x6
                  ? 'grid-cols-[18px_repeat(6,minmax(0,1fr))] gap-1 sm:gap-2'
                  : 'grid-cols-[20px_repeat(4,minmax(0,1fr))] gap-1.5 sm:gap-2.5'
              }`}
            >
              <div />
              {cols.map((col) => (
                <div
                  key={col}
                  className={`text-center font-mono text-[10px] sm:text-xs font-extrabold tracking-widest ${
                    darkMode ? 'text-[#F6C915]/80' : 'text-purple-700/80'
                  }`}
                >
                  {col}
                </div>
              ))}
            </div>

            {/* Rows */}
            <div className={isCompact6x6 ? 'space-y-1 sm:space-y-2' : 'space-y-1.5 sm:space-y-2.5'}>
              {rows.map((rowNum, rowIndex) => (
                <div
                  key={rowNum}
                  className={`grid items-center ${
                    isCompact6x6
                      ? 'grid-cols-[18px_repeat(6,minmax(0,1fr))] gap-1 sm:gap-2'
                      : 'grid-cols-[20px_repeat(4,minmax(0,1fr))] gap-1.5 sm:gap-2.5'
                  }`}
                >
                  <div
                    className={`text-center font-mono text-[10px] sm:text-xs font-extrabold ${
                      darkMode ? 'text-[#F6C915]/80' : 'text-purple-700/80'
                    }`}
                  >
                    {rowNum}
                  </div>

                  {cols.map((_, colIndex) => {
                    const tile = tiles[rowIndex * dim + colIndex];
                    if (!tile) return null;

                    const isRevealed =
                      peeking || tile.status === 'flipped' || tile.status === 'matched';
                    const isMatched = tile.status === 'matched';
                    const isJustMatched =
                      matchCoords !== null &&
                      (matchCoords[0] === tile.coord || matchCoords[1] === tile.coord);
                    const isMismatch =
                      mismatchCoords !== null &&
                      (mismatchCoords[0] === tile.coord || mismatchCoords[1] === tile.coord);
                    const isFirstPicked =
                      selectedCoords.length === 1 && selectedCoords[0] === tile.coord;

                    return (
                      <button
                        key={tile.coord}
                        type="button"
                        onClick={() => handleTileTap(tile.coord)}
                        disabled={status !== 'PLAYING' || isMatched || peeking}
                        aria-label={`Tile ${tile.coord}`}
                        className={`fg-tile-perspective group relative aspect-square w-full min-h-[44px] focus:outline-none ${
                          isMatched
                            ? 'cursor-default'
                            : 'cursor-pointer active:scale-[0.96] transition-transform'
                        }`}
                      >
                        <div className={`fg-tile-inner ${isRevealed ? 'fg-is-flipped' : ''}`}>
                          {/* Hidden Back Face */}
                          <div
                            className={`fg-tile-face flex flex-col items-center justify-center rounded-xl border transition-all ${
                              darkMode
                                ? 'bg-gradient-to-br from-[#350D59] to-[#23073D] border-[#D4A437]/40 hover:border-[#F6C915] hover:from-[#431270] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                                : 'bg-gradient-to-br from-[#2C094C] to-[#1D0534] border-[#D4A437]/50 hover:border-[#F6C915]'
                            }`}
                          >
                            <span
                              className={`font-mono font-extrabold tracking-wide text-[#F6C915] ${
                                isCompact6x6
                                  ? 'text-xs sm:text-sm'
                                  : 'text-sm sm:text-lg'
                              }`}
                            >
                              {tile.coord}
                            </span>
                          </div>

                          {/* Revealed Front Face */}
                          <div
                            className={`fg-tile-face fg-tile-face-front flex flex-col items-center justify-center rounded-xl border-2 transition-all ${
                              isJustMatched
                                ? 'bg-emerald-500/25 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.45)]'
                                : isMatched
                                  ? darkMode
                                    ? 'bg-emerald-950/55 border-emerald-500/40 opacity-80'
                                    : 'bg-emerald-50 border-emerald-300 opacity-85'
                                  : isMismatch
                                    ? 'bg-rose-500/20 border-rose-400 shadow-[0_0_14px_rgba(251,113,133,0.35)]'
                                    : isFirstPicked
                                      ? darkMode
                                        ? 'bg-[#3C1166] border-[#F6C915] shadow-[0_0_18px_rgba(246,201,21,0.4)]'
                                        : 'bg-amber-50 border-[#D4A437] shadow-md'
                                      : darkMode
                                        ? 'bg-[#2F0B50] border-[#F6C915]/75'
                                        : 'bg-white border-purple-300'
                            }`}
                          >
                            <span
                              className={`absolute top-1 left-1.5 font-mono font-bold leading-none ${
                                isCompact6x6 ? 'text-[8px] sm:text-[9px]' : 'text-[9px] sm:text-[10px]'
                              } ${darkMode ? 'text-white/55' : 'text-purple-900/50'}`}
                            >
                              {tile.coord}
                            </span>

                            {tileMode === 'symbols' ? (
                              <TileSymbol pairId={tile.pairId} compact={isCompact6x6} />
                            ) : (
                              <span
                                className={`font-mono font-black tabular-nums ${
                                  isCompact6x6
                                    ? 'text-base sm:text-xl'
                                    : 'text-2xl sm:text-3xl'
                                } ${
                                  isMatched
                                    ? 'text-emerald-400'
                                    : darkMode
                                      ? 'text-[#F6C915]'
                                      : 'text-[#23063A]'
                                }`}
                              >
                                {formatPairNumber(tile.pairId)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Victory / Time Up Overlay */}
          {status !== 'PLAYING' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-[#160524]/92 backdrop-blur-md p-4">
              <div className="w-full max-w-sm rounded-2xl border border-[#F6C915]/60 bg-[#210738] p-5 text-center shadow-2xl">
                {status === 'WON' ? (
                  <>
                    <div className="mx-auto mb-2 flex items-center justify-center gap-1.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-7 h-7 ${
                            n <= starRating
                              ? 'text-[#F6C915] fill-[#F6C915] drop-shadow-[0_0_8px_rgba(246,201,21,0.6)]'
                              : 'text-white/20'
                          }`}
                        />
                      ))}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-white">
                      Board Cleared!
                    </h2>
                    {isNewBest && (
                      <div className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-[#F6C915]">
                        <Sparkles className="w-3.5 h-3.5" />
                        New Personal Best!
                      </div>
                    )}
                    <div className="mt-3 text-3xl font-black font-mono tabular-nums text-[#F6C915]">
                      {score.toLocaleString()} pts
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#160524] border border-white/10 p-2.5 text-xs">
                      <div>
                        <div className="text-[#B5A1CC]">Moves</div>
                        <div className="font-mono font-bold text-white">{moves}</div>
                      </div>
                      <div>
                        <div className="text-[#B5A1CC]">Accuracy</div>
                        <div className="font-mono font-bold text-emerald-400">
                          {accuracyPct}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[#B5A1CC]">Streak</div>
                        <div className="font-mono font-bold text-[#F6C915]">
                          {bestRoundStreak}×
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-400/50 text-rose-300">
                      <Clock className="w-6 h-6" />
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-white">
                      Time&apos;s Up!
                    </h2>
                    <p className="mt-1 text-xs text-[#D6CBE2]">
                      Matched {matchedPairs}/{totalPairs} pairs · {score.toLocaleString()} pts
                    </p>
                  </>
                )}

                <div className="mt-4 flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => startBoard(mode, boardSize)}
                    className="flex-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] text-sm font-extrabold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalTab('leaderboards');
                      setAuthModalOpen(true);
                    }}
                    className="flex-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    <Trophy className="w-4 h-4 text-[#F6C915]" />
                    Leaderboard
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Ergonomic Thumb-Zone Action & Personal Best Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePeek}
              disabled={status !== 'PLAYING' || peeking || peeksRemaining <= 0}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-colors disabled:opacity-40 cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0948] border border-[#D4A437]/45 text-[#F6C915] hover:bg-[#3A0E61]'
                  : 'bg-white border border-purple-200 text-[#23063A] hover:bg-purple-50'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>Peek ({peeksRemaining})</span>
            </button>

            <button
              type="button"
              onClick={() => startBoard(mode, boardSize)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] px-3.5 text-xs font-extrabold text-[#1D0830] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>New Board</span>
            </button>
          </div>

          <div
            className={`text-xs font-medium flex items-center gap-2 ${
              darkMode ? 'text-[#B5A1CC]' : 'text-purple-800/80'
            }`}
          >
            <span>
              Best ({dim}×{dim}):{' '}
              <strong
                className={`font-mono ${darkMode ? 'text-[#F6C915]' : 'text-[#23063A]'}`}
              >
                {currentBestForSize.toLocaleString()}
              </strong>
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <Link
              to="/interactive-games/flipgrid"
              className={`font-bold underline underline-offset-2 ${
                darkMode ? 'text-[#F6C915] hover:text-white' : 'text-[#23063A] hover:text-purple-700'
              }`}
            >
              Try Live Stream Mode
            </Link>
          </div>
        </div>
      </main>

      {authModalOpen && (
        <UnifiedAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          user={siteUser}
          initialTab={authModalTab}
          initialGameId="flipgrid"
        />
      )}
    </div>
  );
}
