import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Lightbulb,
  Moon,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Sun,
  Trophy,
  User,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import '@/feudint/index.css';
import {
  fetchNextFeudQuestion,
  useFeudMeta,
} from '@/feudint/lib/questionApi';
import type { SurveyQuestion, TileState } from '@/feudint/types/game';
import { validateAnswer } from '@/feudint/utils/fuzzyMatch';
import { soundEngine } from '@/feudint/utils/soundEngine';
import { FeudBoard } from '@/feudint/components/FeudBoard';
import { RedXOverlay } from '@/feudint/components/RedXOverlay';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getCleanDisplayName,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { recordDailyPuzzleSolved, useDailyStreak } from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';

type SoloFeudFormat = 'classic3' | 'studio5' | 'endless';
type SoloFeudPhase = 'SETUP' | 'PLAYING' | 'BOARD_COMPLETE' | 'GAME_OVER';

interface SoloFeudConfig {
  format: SoloFeudFormat;
  boardTimer: number; // 0 = untimed, else seconds
  selectedCategories: string[];
}

interface SoloFeudStats {
  bestScore: number;
  gamesPlayed: number;
  cleanSweeps: number;
  bestBoardScore: number;
}

interface GuessFeedback {
  id: string;
  guess: string;
  outcome: 'hit' | 'duplicate' | 'miss';
  label: string;
  points?: number;
}

interface RoundSummaryEntry {
  roundNumber: number;
  prompt: string;
  category: string;
  isFinal: boolean;
  foundCount: number;
  totalAnswers: number;
  boardPoints: number;
  sweepBonus: number;
  strikesUsed: number;
}

const STATS_STORAGE_KEY = 'feud_solo_stats_v1';

const DEFAULT_CONFIG: SoloFeudConfig = {
  format: 'classic3',
  boardTimer: 60,
  selectedCategories: [],
};

function startsWithPunctuation(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[\p{P}`~^+=<>|$%]/u.test(trimmed);
}

function loadSoloStats(): SoloFeudStats {
  if (typeof window === 'undefined') {
    return { bestScore: 0, gamesPlayed: 0, cleanSweeps: 0, bestBoardScore: 0 };
  }
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { bestScore: 0, gamesPlayed: 0, cleanSweeps: 0, bestBoardScore: 0 };
    const parsed = JSON.parse(raw) as Partial<SoloFeudStats>;
    return {
      bestScore: Number(parsed.bestScore) || 0,
      gamesPlayed: Number(parsed.gamesPlayed) || 0,
      cleanSweeps: Number(parsed.cleanSweeps) || 0,
      bestBoardScore: Number(parsed.bestBoardScore) || 0,
    };
  } catch {
    return { bestScore: 0, gamesPlayed: 0, cleanSweeps: 0, bestBoardScore: 0 };
  }
}

function saveSoloStats(stats: SoloFeudStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

function createInitialTiles(question: SurveyQuestion): TileState[] {
  return question.answers.map((answer) => ({
    answer,
    revealed: false,
    missed: false,
    hitByNames: [],
    hitByPlayers: [],
    showGuesserAvatars: false,
  }));
}

function buildHintPattern(text: string): string {
  const primary = text.split('/')[0].trim();
  return primary
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 1) return word.toUpperCase();
      return `${word[0].toUpperCase()}${'_'.repeat(Math.min(word.length - 1, 9))}`;
    })
    .join('  ');
}

export default function FeudSoloApp() {
  const { user: currentUser } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const dailyStreak = useDailyStreak('feud');

  const memberLabel = useMemo(() => {
    if (!currentUser) return 'Sign In';
    return getCleanDisplayName(currentUser);
  }, [currentUser]);

  const [config, setConfig] = useState<SoloFeudConfig>(DEFAULT_CONFIG);
  const [stats, setStats] = useState<SoloFeudStats>(() => loadSoloStats());
  const [muted, setMuted] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('account');

  // Game state
  const [phase, setPhase] = useState<SoloFeudPhase>('SETUP');
  const [roundNumber, setRoundNumber] = useState(1);
  const [isFinalBoard, setIsFinalBoard] = useState(false);
  const [question, setQuestion] = useState<SurveyQuestion | null>(null);
  const [tiles, setTiles] = useState<TileState[]>([]);
  const [strikes, setStrikes] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [boardScore, setBoardScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [maxTimer, setMaxTimer] = useState(0);
  const [guessInput, setGuessInput] = useState('');
  const [feedback, setFeedback] = useState<GuessFeedback | null>(null);
  const [guessHistory, setGuessHistory] = useState<GuessFeedback[]>([]);
  const [hintUsedThisBoard, setHintUsedThisBoard] = useState(false);
  const [activeHintText, setActiveHintText] = useState<string | null>(null);
  const [boardEndReason, setBoardEndReason] = useState<'cleared' | 'strikes' | 'timeout' | 'gaveup' | null>(null);
  const [lastSweepBonus, setLastSweepBonus] = useState(0);
  const [roundSummaries, setRoundSummaries] = useState<RoundSummaryEntry[]>([]);
  const [isNewPersonalBest, setIsNewPersonalBest] = useState(false);

  // Red X buzzer overlay
  const [redXVisible, setRedXVisible] = useState(false);
  const [redXCount, setRedXCount] = useState(1);

  const feudMeta = useFeudMeta();
  const feudCategories = useMemo(
    () => feudMeta.categories.map((c) => c.name),
    [feudMeta.categories]
  );
  const lastCategoryRef = useRef<string | null>(null);
  const redXTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scoreSubmittedRef = useRef(false);
  const boardFetchInFlightRef = useRef(false);

  const totalPlannedRounds =
    config.format === 'classic3' ? 3 : config.format === 'studio5' ? 5 : null;

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      if (redXTimerRef.current) window.clearTimeout(redXTimerRef.current);
    };
  }, []);

  const triggerRedX = useCallback((strikeCount: number) => {
    setRedXCount(Math.min(3, Math.max(1, strikeCount)));
    setRedXVisible(true);
    soundEngine.playBuzzer(strikeCount);
    if (redXTimerRef.current) window.clearTimeout(redXTimerRef.current);
    redXTimerRef.current = window.setTimeout(() => {
      setRedXVisible(false);
    }, 900);
  }, []);

  const finishGame = useCallback(
    (finalTotal: number, summaries: RoundSummaryEntry[]) => {
      setPhase('GAME_OVER');
      soundEngine.playVictoryFanfare();

      const sweeps = summaries.filter((s) => s.sweepBonus > 0).length;
      const bestBoard = summaries.reduce(
        (max, s) => Math.max(max, s.boardPoints + s.sweepBonus),
        0
      );

      setStats((prev) => {
        const beatBest = finalTotal > prev.bestScore && finalTotal > 0;
        setIsNewPersonalBest(beatBest);
        const next: SoloFeudStats = {
          bestScore: Math.max(prev.bestScore, finalTotal),
          gamesPlayed: prev.gamesPlayed + 1,
          cleanSweeps: prev.cleanSweeps + sweeps,
          bestBoardScore: Math.max(prev.bestBoardScore, bestBoard),
        };
        saveSoloStats(next);
        return next;
      });

      if (!scoreSubmittedRef.current && finalTotal > 0) {
        scoreSubmittedRef.current = true;
        recordDailyPuzzleSolved('feud');
        void saveUnifiedLeaderboardScore({
          user: currentUser,
          gameId: 'feud',
          score: finalTotal,
          metricLabel: 'Solo Survey Points',
          subMetricLabel: `${summaries.length} boards · ${sweeps} sweeps`,
        });
      }
    },
    [currentUser]
  );

  const concludeCurrentBoard = useCallback(
    (
      reason: 'cleared' | 'strikes' | 'timeout' | 'gaveup',
      currentTiles: TileState[],
      currentStrikes: number,
      currentBoardPts: number,
      runningTotalBeforeBonus: number
    ) => {
      if (!question) return;

      // Flip any unrevealed tiles as missed so the solo player sees the full board
      const revealedAll = currentTiles.map((t) =>
        t.revealed ? t : { ...t, revealed: true, missed: true }
      );
      setTiles(revealedAll);

      const foundCount = currentTiles.filter((t) => t.revealed && !t.missed).length;
      const sweepBonus =
        reason === 'cleared'
          ? isFinalBoard
            ? 100
            : 50
          : isFinalBoard && currentBoardPts >= 70
            ? 75
            : 0;

      const updatedTotal = runningTotalBeforeBonus + sweepBonus;
      setTotalScore(updatedTotal);
      setLastSweepBonus(sweepBonus);
      setBoardEndReason(reason);

      const entry: RoundSummaryEntry = {
        roundNumber,
        prompt: question.prompt,
        category: question.category,
        isFinal: isFinalBoard,
        foundCount,
        totalAnswers: currentTiles.length,
        boardPoints: currentBoardPts,
        sweepBonus,
        strikesUsed: currentStrikes,
      };

      const nextSummaries = [...roundSummaries, entry];
      setRoundSummaries(nextSummaries);

      if (reason === 'cleared') {
        soundEngine.playVictoryFanfare();
      } else if (reason === 'timeout') {
        soundEngine.playBuzzer(3);
      } else {
        soundEngine.playRevealSoft();
      }

      // In Endless mode, striking out or giving up ends the run immediately after showing board
      setPhase('BOARD_COMPLETE');
    },
    [isFinalBoard, question, roundNumber, roundSummaries]
  );

  const loadBoard = useCallback(
    async (nextRoundNum: number, finalMode: boolean, cfg: SoloFeudConfig) => {
      if (boardFetchInFlightRef.current) return;
      boardFetchInFlightRef.current = true;
      try {
        const picked = await fetchNextFeudQuestion(
          finalMode ? 'final' : 'main',
          cfg.selectedCategories,
          lastCategoryRef.current
        );
        lastCategoryRef.current = picked.category;

        const initialTimer =
          cfg.boardTimer > 0 ? (finalMode ? Math.max(cfg.boardTimer, 60) : cfg.boardTimer) : 0;

        setRoundNumber(nextRoundNum);
        setIsFinalBoard(finalMode);
        setQuestion(picked);
        setTiles(createInitialTiles(picked));
        setStrikes(0);
        setBoardScore(0);
        setTimeLeft(initialTimer);
        setMaxTimer(initialTimer);
        setGuessInput('');
        setFeedback(null);
        setGuessHistory([]);
        setHintUsedThisBoard(false);
        setActiveHintText(null);
        setBoardEndReason(null);
        setLastSweepBonus(0);
        setPhase('PLAYING');

        soundEngine.playRoundStart();
        window.setTimeout(() => inputRef.current?.focus(), 80);
      } catch (err) {
        console.error('[Survey Feud Solo] Failed to load board:', err);
      } finally {
        boardFetchInFlightRef.current = false;
      }
    },
    []
  );

  const handleStartGame = useCallback(() => {
    soundEngine.unlock();
    scoreSubmittedRef.current = false;
    setTotalScore(0);
    setRoundSummaries([]);
    setIsNewPersonalBest(false);
    loadBoard(1, false, config);
  }, [config, loadBoard]);

  // Board countdown timer
  useEffect(() => {
    if (phase !== 'PLAYING' || maxTimer <= 0) return;
    if (timeLeft <= 0) {
      concludeCurrentBoard('timeout', tiles, strikes, boardScore, totalScore);
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) return 0;
        if (prev <= 6) soundEngine.playTick(true);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [boardScore, concludeCurrentBoard, maxTimer, phase, strikes, tiles, timeLeft, totalScore]);

  const handleSubmitGuess = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (phase !== 'PLAYING' || !question) return;

      const trimmed = guessInput.trim();
      setGuessInput('');
      if (!trimmed || startsWithPunctuation(trimmed)) return;

      soundEngine.unlock();
      const result = validateAnswer(trimmed, question.answers);

      if (result.matched && result.answer) {
        const matchedAnswer = result.answer;
        const alreadyRevealed = tiles.some(
          (t) => t.answer.id === matchedAnswer.id && t.revealed
        );

        if (alreadyRevealed) {
          soundEngine.playDuplicate();
          const dupFb: GuessFeedback = {
            id: `fb-${Date.now()}`,
            guess: trimmed,
            outcome: 'duplicate',
            label: `"${matchedAnswer.text}" is already on the board!`,
          };
          setFeedback(dupFb);
          setGuessHistory((prev) => [dupFb, ...prev.slice(0, 11)]);
          return;
        }

        const nextTiles = tiles.map((t) =>
          t.answer.id === matchedAnswer.id
            ? {
                ...t,
                revealed: true,
                missed: false,
                hitByNames: [currentUser ? getCleanDisplayName(currentUser) : 'You'],
              }
            : t
        );
        const nextBoardScore = boardScore + matchedAnswer.points;
        const nextTotalScore = totalScore + matchedAnswer.points;

        setTiles(nextTiles);
        setBoardScore(nextBoardScore);
        setTotalScore(nextTotalScore);
        soundEngine.playDing(matchedAnswer.rank);

        const hitFb: GuessFeedback = {
          id: `fb-${Date.now()}`,
          guess: trimmed,
          outcome: 'hit',
          label: `#${matchedAnswer.rank} ${matchedAnswer.text}`,
          points: matchedAnswer.points,
        };
        setFeedback(hitFb);
        setGuessHistory((prev) => [hitFb, ...prev.slice(0, 11)]);

        // Check clean sweep
        const allFound = nextTiles.every((t) => t.revealed && !t.missed);
        if (allFound) {
          concludeCurrentBoard(
            'cleared',
            nextTiles,
            strikes,
            nextBoardScore,
            nextTotalScore
          );
        }
        return;
      }

      // Miss -> Red X Strike
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);
      triggerRedX(nextStrikes);

      const missFb: GuessFeedback = {
        id: `fb-${Date.now()}`,
        guess: trimmed,
        outcome: 'miss',
        label: `Strike ${nextStrikes} of 3 — not in the survey!`,
      };
      setFeedback(missFb);
      setGuessHistory((prev) => [missFb, ...prev.slice(0, 11)]);

      if (nextStrikes >= 3) {
        window.setTimeout(() => {
          concludeCurrentBoard('strikes', tiles, nextStrikes, boardScore, totalScore);
        }, 700);
      }
    },
    [
      boardScore,
      concludeCurrentBoard,
      currentUser,
      guessInput,
      phase,
      question,
      strikes,
      tiles,
      totalScore,
      triggerRedX,
    ]
  );

  const handleUseHint = useCallback(() => {
    if (phase !== 'PLAYING' || hintUsedThisBoard) return;
    const topHidden = tiles.find((t) => !t.revealed);
    if (!topHidden) return;
    setHintUsedThisBoard(true);
    setActiveHintText(
      `Answer #${topHidden.answer.rank} (${topHidden.answer.points} pts): ${buildHintPattern(
        topHidden.answer.text
      )}`
    );
    inputRef.current?.focus();
  }, [hintUsedThisBoard, phase, tiles]);

  const handleNextAfterBoard = useCallback(() => {
    if (config.format === 'endless') {
      if (boardEndReason === 'strikes' || boardEndReason === 'timeout' || boardEndReason === 'gaveup') {
        finishGame(totalScore, roundSummaries);
        return;
      }
      loadBoard(roundNumber + 1, false, config);
      return;
    }

    const planned = totalPlannedRounds ?? 3;
    if (roundNumber >= planned) {
      finishGame(totalScore, roundSummaries);
      return;
    }

    const nextRound = roundNumber + 1;
    const nextIsFinal = nextRound === planned;
    loadBoard(nextRound, nextIsFinal, config);
  }, [
    boardEndReason,
    config,
    finishGame,
    loadBoard,
    roundNumber,
    roundSummaries,
    totalPlannedRounds,
    totalScore,
  ]);

  const toggleCategory = (cat: string) => {
    setConfig((prev) => {
      const exists = prev.selectedCategories.includes(cat);
      return {
        ...prev,
        selectedCategories: exists
          ? prev.selectedCategories.filter((c) => c !== cat)
          : [...prev.selectedCategories, cat],
      };
    });
  };

  const openModal = (tab: 'account' | 'leaderboards') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const cardSurface = darkMode
    ? 'bg-[#1D0632]/92 border-[#F6C915]/25 text-white'
    : 'bg-white/95 border-[#D8C5EC] text-[#220636]';
  const subSurface = darkMode
    ? 'bg-[#12031E]/90 border-[#F6C915]/20'
    : 'bg-[#F6EEFD] border-[#DEC9F2]';
  const mutedText = darkMode ? 'text-[#C8B2DE]' : 'text-[#6A458C]';

  const timerPct =
    maxTimer > 0 ? Math.max(0, Math.min(100, (timeLeft / maxTimer) * 100)) : 0;
  const isUrgent = phase === 'PLAYING' && maxTimer > 0 && timeLeft <= 10;

  return (
    <div
      className={`feud-root min-h-screen ${
        darkMode ? 'feud-stage-dark text-white' : 'feud-stage-light text-[#220636]'
      } flex flex-col`}
    >
      {/* Top Studio Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode
            ? 'bg-[#140423]/92 border-[#F6C915]/25'
            : 'bg-white/92 border-[#D8C5EC]'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/solo-games"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors shrink-0 ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/30 text-[#FFE47A] hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944] hover:bg-[#EDE0FA]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Solo Games</span>
            </Link>

            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-9 h-9 rounded-xl object-contain bg-[#2B0944] p-1 border border-[#F6C915]/50 shrink-0"
              />
              <div className="leading-tight min-w-0">
                <div className="font-feud-display text-lg sm:text-xl font-bold uppercase tracking-wider truncate">
                  FEUD <span className="text-[#F6C915]">SOLO</span>
                </div>
                <div className={`text-[10px] font-semibold truncate ${mutedText}`}>
                  Single-Player 100-Person Survey Challenge
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
            />

            <button
              type="button"
              onClick={() => openModal('leaderboards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/35 text-[#F6C915] hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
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
              onClick={toggleDarkMode}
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
              onClick={() => openModal('account')}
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

      {/* SETUP PHASE */}
      {phase === 'SETUP' && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Hero & Stats */}
            <div className="lg:col-span-5 space-y-5">
              <div className="feud-gold-bezel rounded-2xl p-[3px]">
                <div className="relative rounded-[13px] overflow-hidden bg-gradient-to-b from-[#2B0944] via-[#1C0531] to-[#11021D] p-6 text-white">
                  <img
                    src="/assets/aistudio/3d_logo_944e5372.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute -right-8 -bottom-8 w-44 h-44 object-contain opacity-[0.09]"
                  />
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#F6C915] text-[#220636] text-[10px] font-extrabold uppercase tracking-wider mb-3">
                    181 Classic Surveys · Pure Single Player
                  </div>
                  <h1 className="font-feud-display text-3xl sm:text-4xl font-bold uppercase tracking-wide leading-tight">
                    Guess What <span className="text-[#F6C915]">100 People</span> Said
                  </h1>
                  <p className="text-xs sm:text-sm text-[#D5BEEB] mt-2.5 leading-relaxed">
                    Clear the iconic 2-column gold survey board before racking up 3 Red X strikes.
                    Hit every answer for a +50 Clean Sweep bonus, then conquer the Top-10 Lightning
                    Final!
                  </p>

                  {/* Personal Best Stats */}
                  <div className="grid grid-cols-3 gap-2 mt-5">
                    <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/30 p-2.5 text-center">
                      <div className="font-feud-mono text-xl font-extrabold text-[#F6C915] tabular-nums">
                        {stats.bestScore}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                        Best Score
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/30 p-2.5 text-center">
                      <div className="font-feud-mono text-xl font-extrabold text-emerald-300 tabular-nums">
                        {stats.cleanSweeps}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                        Sweeps
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/30 p-2.5 text-center">
                      <div className="font-feud-mono text-xl font-extrabold text-white tabular-nums">
                        {stats.gamesPlayed}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                        Played
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`rounded-2xl border p-5 space-y-3 shadow-lg ${cardSurface}`}>
                <h2 className="font-feud-display text-lg font-bold uppercase tracking-wide flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F6C915]" />
                  <span>Solo Rules</span>
                </h2>
                <ul className={`space-y-2 text-xs sm:text-sm ${mutedText}`}>
                  <li>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      3 Strikes Per Board:
                    </strong>{' '}
                    Correct guesses flip the tile and award its survey points. Wrong guesses earn a
                    Red X.
                  </li>
                  <li>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      TV-Show Fuzzy Matching:
                    </strong>{' '}
                    Close spellings, plurals, and everyday synonyms count automatically — and
                    already-revealed answers never cost a strike.
                  </li>
                  <li>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      Clean Sweep &amp; Top-10 Final:
                    </strong>{' '}
                    Clear a whole board for +50 bonus points (+100 on the 10-answer Final board).
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Configuration & Launch */}
            <div className={`lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-5 shadow-xl ${cardSurface}`}>
              {/* Format Selection */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                  1. Choose Solo Format
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'classic3',
                        title: '3-Round Classic',
                        desc: '2 Main Boards + Top-10 Final',
                      },
                      {
                        id: 'studio5',
                        title: '5-Round Studio',
                        desc: '4 Main Boards + Top-10 Final',
                      },
                      {
                        id: 'endless',
                        title: 'Endless Streak',
                        desc: 'Keep clearing until you strike out',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = config.format === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, format: opt.id }))}
                        className={`text-left rounded-xl p-3.5 border transition-all cursor-pointer ${
                          active
                            ? darkMode
                              ? 'bg-[#360E57] border-[#F6C915] ring-2 ring-[#F6C915]/45'
                              : 'bg-[#FFF9E3] border-[#D4A437] ring-2 ring-[#F6C915]/45'
                            : `${subSurface} hover:border-[#F6C915]/55`
                        }`}
                      >
                        <div className="text-sm font-extrabold">{opt.title}</div>
                        <div className={`text-[11px] mt-0.5 leading-snug ${mutedText}`}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Timer Selection */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                  2. Board Timer
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { sec: 0, label: 'Untimed' },
                    { sec: 90, label: '90s' },
                    { sec: 60, label: '60s' },
                    { sec: 45, label: '45s' },
                  ].map((opt) => {
                    const active = config.boardTimer === opt.sec;
                    return (
                      <button
                        key={opt.sec}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, boardTimer: opt.sec }))}
                        className={`py-2 rounded-xl font-feud-mono text-xs font-extrabold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                            : darkMode
                              ? 'bg-[#12031E] border-white/15 text-[#D5BEEB] hover:border-[#F6C915]/55'
                              : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#220636]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category Filters */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                    3. Categories (optional — all {feudCategories.length} active by default)
                  </label>
                  {config.selectedCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, selectedCategories: [] }))}
                      className="text-[11px] font-bold text-[#F6C915] hover:underline cursor-pointer"
                    >
                      Clear ({config.selectedCategories.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {feudCategories.map((cat) => {
                    const active = config.selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                            : darkMode
                              ? 'bg-[#12031E] border-[#F6C915]/20 text-[#D5BEEB] hover:border-[#F6C915]/55'
                              : 'bg-[#FAF5FF] border-[#D8C5EC] text-[#4E2A70]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartGame}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Feud Solo</span>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* ACTIVE GAMEPLAY & BOARD COMPLETE */}
      {(phase === 'PLAYING' || phase === 'BOARD_COMPLETE') && question && (
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
          {/* Top HUD Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-lg bg-[#F6C915] text-[#220636] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5">
                {isFinalBoard ? <Crown className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
                {isFinalBoard
                  ? 'Grand Final · Top 10 Board'
                  : config.format === 'endless'
                    ? `Endless Board #${roundNumber}`
                    : `Round ${roundNumber} of ${totalPlannedRounds}`}
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
                  darkMode
                    ? 'bg-[#2B0944]/85 border-[#F6C915]/30 text-[#E9D5FF]'
                    : 'bg-white border-[#D8C5EC] text-[#4E2A70]'
                }`}
              >
                {question.category}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-3.5 py-1.5 rounded-xl bg-[#2B0944] border border-[#F6C915]/50 text-white flex items-baseline gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D5BEEB]">
                  Total Score
                </span>
                <span className="font-feud-mono text-lg font-extrabold text-[#F6C915] tabular-nums">
                  {totalScore}
                </span>
              </div>

              {maxTimer > 0 && (
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-feud-mono text-base font-extrabold tabular-nums ${
                    isUrgent
                      ? 'bg-red-950/90 border-red-400 text-red-200 animate-pulse'
                      : 'bg-[#2B0944] border-[#F6C915]/50 text-[#FFE47A]'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{timeLeft}s</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPhase('SETUP')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  darkMode
                    ? 'bg-[#1D0632] border-white/15 text-[#D5BEEB] hover:border-[#F6C915]/50'
                    : 'bg-white border-[#D8C5EC] text-[#2B0944]'
                }`}
              >
                Setup
              </button>
            </div>
          </div>

          {/* Question Prompt Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-[#24063C] via-[#340A56] to-[#24063C] border border-[#F6C915]/45 px-5 py-4 text-white shadow-xl space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFE47A]/90">
              We surveyed 100 people — Top {tiles.length} answers on the board
            </div>
            <h2 className="font-feud-display text-2xl sm:text-3xl font-bold uppercase tracking-wide leading-tight">
              {question.prompt}
            </h2>
            {maxTimer > 0 && (
              <div className="w-full h-1.5 rounded-full bg-black/45 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-linear ${
                    isUrgent
                      ? 'bg-red-500'
                      : 'bg-gradient-to-r from-[#D4A437] to-[#FFE47A]'
                  }`}
                  style={{ width: phase === 'PLAYING' ? `${timerPct}%` : '0%' }}
                />
              </div>
            )}
          </div>

          {/* Iconic 2-Column Survey Board */}
          <FeudBoard
            tiles={tiles}
            isFinalRound={false}
            strikesCount={strikes}
            finalistsRoundScore={0}
            chatRoundScore={0}
          />

          {/* Single-Player Answer Bar OR Board Summary */}
          {phase === 'PLAYING' ? (
            <div className={`rounded-2xl border p-4 space-y-3 shadow-lg ${cardSurface}`}>
              <form onSubmit={handleSubmitGuess} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  placeholder="Type your survey answer and press Enter..."
                  autoComplete="off"
                  className={`flex-1 px-4 py-3 rounded-xl border text-base font-semibold focus:outline-none focus:border-[#F6C915] ${
                    darkMode
                      ? 'bg-[#12031E] border-[#F6C915]/35 text-white placeholder-[#8B6BA8]'
                      : 'bg-[#FAF5FF] border-[#D8C5EC] text-[#220636]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!guessInput.trim()}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 disabled:opacity-45 text-[#220636] font-extrabold text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>Submit</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={hintUsedThisBoard}
                    onClick={handleUseHint}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-45 ${
                      darkMode
                        ? 'bg-[#2B0944] border-[#F6C915]/35 text-[#FFE47A] hover:bg-[#3B1061]'
                        : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-[#F6C915]" />
                    <span>{hintUsedThisBoard ? 'Hint Used' : 'Free Letter Hint (1/Board)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      concludeCurrentBoard('gaveup', tiles, strikes, boardScore, totalScore)
                    }
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      darkMode
                        ? 'bg-white/5 border-white/15 text-[#C8B2DE] hover:text-white'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    Reveal Board
                  </button>
                </div>

                {feedback && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-extrabold ${
                      feedback.outcome === 'hit'
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                        : feedback.outcome === 'duplicate'
                          ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                          : 'bg-red-500/20 border border-red-400/50 text-red-300'
                    }`}
                  >
                    {feedback.outcome === 'hit' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {feedback.label}
                      {feedback.points ? ` (+${feedback.points})` : ''}
                    </span>
                  </div>
                )}
              </div>

              {activeHintText && (
                <div className="rounded-xl bg-[#F6C915]/15 border border-[#F6C915]/50 px-3.5 py-2 text-xs font-bold text-[#FFE47A] flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-[#F6C915] shrink-0" />
                  <span className="font-feud-mono tracking-wider">{activeHintText}</span>
                </div>
              )}

              {guessHistory.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                  {guessHistory.map((item) => (
                    <span
                      key={item.id}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                        item.outcome === 'hit'
                          ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-200'
                          : item.outcome === 'duplicate'
                            ? 'bg-amber-950/60 border-amber-400/40 text-amber-200'
                            : 'bg-red-950/60 border-red-400/40 text-red-200 line-through'
                      }`}
                    >
                      {item.guess}
                      {item.points ? ` +${item.points}` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-gradient-to-r from-[#2B0944] via-[#3A0E5E] to-[#2B0944] border-2 border-[#F6C915] p-5 text-white shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                  {boardEndReason === 'cleared'
                    ? 'CLEAN SWEEP! EVERY ANSWER REVEALED!'
                    : boardEndReason === 'strikes'
                      ? '3 STRIKES — BOARD REVEALED'
                      : boardEndReason === 'timeout'
                        ? 'TIME UP — BOARD REVEALED'
                        : 'BOARD REVEALED'}
                </div>
                <div className="font-feud-display text-2xl font-bold">
                  Board Score: <span className="text-[#F6C915]">{boardScore} pts</span>
                  {lastSweepBonus > 0 && (
                    <span className="ml-2 text-emerald-300 text-lg">
                      +{lastSweepBonus} Bonus!
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#D5BEEB]">
                  All missed answers are now shown in dimmed purple above so you can see the full
                  survey.
                </div>
              </div>

              <button
                type="button"
                onClick={handleNextAfterBoard}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-lg"
              >
                <span>
                  {config.format === 'endless'
                    ? boardEndReason === 'cleared'
                      ? 'Next Survey Board'
                      : 'Finish Endless Run'
                    : roundNumber >= (totalPlannedRounds ?? 3)
                      ? 'View Final Score'
                      : roundNumber + 1 === (totalPlannedRounds ?? 3)
                        ? 'Enter Top-10 Final'
                        : `Next Board (${roundNumber + 1}/${totalPlannedRounds})`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </main>
      )}

      {/* GAME OVER SUMMARY */}
      {phase === 'GAME_OVER' && (
        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8">
          <div className="feud-gold-bezel rounded-3xl p-[3px] shadow-2xl">
            <div className="rounded-[21px] bg-gradient-to-b from-[#2B0944] via-[#1B052F] to-[#11021D] p-6 sm:p-8 text-white space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F6C915] text-[#220636] text-xs font-extrabold uppercase tracking-wider">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{isNewPersonalBest ? 'New Personal Best!' : 'Solo Show Complete'}</span>
                </div>
                <h2 className="font-feud-display text-4xl sm:text-5xl font-bold uppercase tracking-wide">
                  <span className="text-[#F6C915]">{totalScore}</span> Total Points
                </h2>
                <p className="text-xs sm:text-sm text-[#D5BEEB]">
                  {roundSummaries.length} survey board{roundSummaries.length === 1 ? '' : 's'}{' '}
                  played · {roundSummaries.filter((r) => r.sweepBonus > 0).length} bonus sweep
                  {roundSummaries.filter((r) => r.sweepBonus > 0).length === 1 ? '' : 's'}
                </p>
              </div>

              {/* Round Breakdown */}
              <div className="space-y-2">
                {roundSummaries.map((item) => (
                  <div
                    key={item.roundNumber}
                    className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/25 px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFE47A]">
                        {item.isFinal ? 'Top-10 Final' : `Board ${item.roundNumber}`} ·{' '}
                        {item.category}
                      </div>
                      <div className="text-sm font-bold text-white truncate">{item.prompt}</div>
                      <div className="text-[11px] text-[#C8B2DE]">
                        {item.foundCount}/{item.totalAnswers} answers found · {item.strikesUsed}/3
                        strikes
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-feud-mono text-lg font-extrabold text-[#F6C915] tabular-nums">
                        +{item.boardPoints + item.sweepBonus}
                      </div>
                      {item.sweepBonus > 0 && (
                        <div className="text-[10px] font-bold text-emerald-300">
                          incl. +{item.sweepBonus} bonus
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal('leaderboards')}
                  className="py-3.5 px-5 rounded-xl bg-[#360E57] hover:bg-[#491573] border border-[#F6C915]/50 text-[#FFE47A] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>Leaderboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('SETUP')}
                  className="py-3.5 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm cursor-pointer"
                >
                  Settings
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Strike Red X Overlay */}
      <RedXOverlay count={redXVisible ? (Math.min(3, Math.max(1, redXCount)) as 1 | 2 | 3) : null} />

      {/* Unified Auth & Solo Leaderboard Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={currentUser}
        initialGameId="feud"
        initialTab={authModalTab}
      />
    </div>
  );
}
