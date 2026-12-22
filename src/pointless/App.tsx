import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Heart,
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
} from 'lucide-react';
import '@/pointlessint/index.css';
import {
  POINTLESS_CATEGORIES,
  fetchPointlessFinalChoices,
  fetchPointlessQuestion,
  markPointlessQuestionPlayed,
  usePointlessMeta,
} from '@/pointlessint/lib/questionApi';
import type {
  BoardTileState,
  ColumnOverlayState,
  ColumnSweepEntry,
  FinalGuessSlot,
  PointlessAnswer,
  PointlessQuestion,
  RoundKind,
} from '@/pointlessint/types/game';
import { matchPointlessAnswer } from '@/pointlessint/utils/fuzzyMatch';
import { soundEngine } from '@/pointlessint/utils/soundEngine';
import { QuestionBoard } from '@/pointlessint/components/QuestionBoard';
import { PointlessTower } from '@/pointlessint/components/PointlessTower';
import { RedXOverlay } from '@/pointlessint/components/BroadcastModals';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getCleanDisplayName,
  getUserProfileAvatarUrl,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { recordDailyPuzzleSolved, useDailyStreak } from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';

type SoloPointlessFormat = 'full4' | 'quick2' | 'endless';
type SoloPointlessPhase =
  | 'SETUP'
  | 'GUESSING'
  | 'REVEALING'
  | 'ROUND_SUMMARY'
  | 'FINAL_CATEGORY_PICK'
  | 'FINAL_GUESSING'
  | 'FINAL_REVEALING'
  | 'GAME_OVER';

interface SoloPointlessConfig {
  format: SoloPointlessFormat;
  roundTimer: number; // 0 = untimed
  startingJackpot: number;
  selectedCategories: string[];
}

interface SoloPointlessStats {
  bestScore: number;
  gamesPlayed: number;
  pointlessHits: number;
  jackpotsWon: number;
}

interface RoundHistoryItem {
  roundLabel: string;
  title: string;
  guess: string;
  matchedText: string | null;
  answerScore: number;
  soloPointsEarned: number;
  isPointless: boolean;
}

const STATS_STORAGE_KEY = 'pointless_solo_stats_v1';
const COLUMN_STEP_DELAY_MS = 45;
const COLUMN_HOLD_SECONDS = 4;

const DEFAULT_CONFIG: SoloPointlessConfig = {
  format: 'full4',
  roundTimer: 0,
  startingJackpot: 1000,
  selectedCategories: [],
};

function startsWithPunctuation(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[\p{P}`~^+=<>|$%]/u.test(trimmed);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadSoloStats(): SoloPointlessStats {
  if (typeof window === 'undefined') {
    return { bestScore: 0, gamesPlayed: 0, pointlessHits: 0, jackpotsWon: 0 };
  }
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { bestScore: 0, gamesPlayed: 0, pointlessHits: 0, jackpotsWon: 0 };
    const parsed = JSON.parse(raw) as Partial<SoloPointlessStats>;
    return {
      bestScore: Number(parsed.bestScore) || 0,
      gamesPlayed: Number(parsed.gamesPlayed) || 0,
      pointlessHits: Number(parsed.pointlessHits) || 0,
      jackpotsWon: Number(parsed.jackpotsWon) || 0,
    };
  } catch {
    return { bestScore: 0, gamesPlayed: 0, pointlessHits: 0, jackpotsWon: 0 };
  }
}

function saveSoloStats(stats: SoloPointlessStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

function createInitialFinalSlots(): FinalGuessSlot[] {
  return ([0, 1, 2] as const).map((index) => ({
    index,
    guess: '',
    revealed: false,
    matchedAnswerText: null,
    score: null,
    isCorrect: false,
    isPointless: false,
    isDuplicate: false,
  }));
}

export default function PointlessSoloApp() {
  const { user: currentUser } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const dailyStreak = useDailyStreak('pointless');

  const playerDisplayName = useMemo(() => {
    if (!currentUser) return 'You';
    return getCleanDisplayName(currentUser);
  }, [currentUser]);

  const playerAvatarUrl = useMemo(() => {
    return getUserProfileAvatarUrl(currentUser);
  }, [currentUser]);

  const [config, setConfig] = useState<SoloPointlessConfig>(DEFAULT_CONFIG);
  const [stats, setStats] = useState<SoloPointlessStats>(() => loadSoloStats());
  const [muted, setMuted] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('account');

  // Show State
  const [phase, setPhase] = useState<SoloPointlessPhase>('SETUP');
  const [roundNumber, setRoundNumber] = useState(1);
  const [currentQuestion, setCurrentQuestion] = useState<PointlessQuestion | null>(null);
  const [usedQuestionIds, setUsedQuestionIds] = useState<string[]>([]);
  const [boardTiles, setBoardTiles] = useState<BoardTileState[]>([]);
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [claimedOpenAnswers, setClaimedOpenAnswers] = useState<
    Array<{ answer: PointlessAnswer; contestantName: string; avatarColor: string }>
  >([]);

  const [jackpot, setJackpot] = useState(DEFAULT_CONFIG.startingJackpot);
  const [soloScore, setSoloScore] = useState(0);
  const [lives, setLives] = useState(3); // Used in Endless mode
  const [pointlessHitsThisGame, setPointlessHitsThisGame] = useState(0);
  const [jackpotWon, setJackpotWon] = useState(false);
  const [isNewPersonalBest, setIsNewPersonalBest] = useState(false);
  const [history, setHistory] = useState<RoundHistoryItem[]>([]);

  // Timer & Input
  const [timeLeft, setTimeLeft] = useState(0);
  const [maxTimer, setMaxTimer] = useState(0);
  const [guessInput, setGuessInput] = useState('');
  const [lastRoundResult, setLastRoundResult] = useState<RoundHistoryItem | null>(null);

  // Final round state
  const [finalChoices, setFinalChoices] = useState<PointlessQuestion[]>([]);
  const [finalInputs, setFinalInputs] = useState<[string, string, string]>(['', '', '']);
  const [finalSlots, setFinalSlots] = useState<FinalGuessSlot[]>(createInitialFinalSlots);
  const [activeFinalRevealIdx, setActiveFinalRevealIdx] = useState<number | null>(null);

  // Full-screen Pointless Column & Red X
  const [columnOverlay, setColumnOverlay] = useState<ColumnOverlayState | null>(null);
  const [redXVisible, setRedXVisible] = useState(false);
  const [redXLabel, setRedXLabel] = useState('100 POINTS');

  const pointlessMeta = usePointlessMeta();
  const revealRunIdRef = useRef(0);
  const skipHoldRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scoreSubmittedRef = useRef(false);
  const roundFetchInFlightRef = useRef(false);

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  const roundLabel = useMemo(() => {
    if (!currentQuestion) return 'Pointless Solo';
    if (currentQuestion.kind === 'FINAL') return 'Grand Final';
    if (config.format === 'endless') return `Endless Round ${roundNumber}`;
    if (config.format === 'quick2') return 'Round 1 · Open Floor';
    if (roundNumber === 1) return 'Round 1 · Open Floor';
    if (roundNumber === 2) return 'Round 2 · Clue Board';
    return 'Round 3 · Head-to-Head';
  }, [config.format, currentQuestion, roundNumber]);

  const triggerRedX = useCallback((label = '100 POINTS') => {
    setRedXLabel(label);
    setRedXVisible(true);
    soundEngine.playWrongAnswer();
    window.setTimeout(() => setRedXVisible(false), 1150);
  }, []);

  const finishShow = useCallback(
    (
      finalSoloScore: number,
      didWinJackpot: boolean,
      totalPointlessHits: number,
      finalJackpot: number
    ) => {
      setPhase('GAME_OVER');
      setJackpotWon(didWinJackpot);
      if (didWinJackpot) {
        soundEngine.playJackpotWin();
      } else {
        soundEngine.playScoreStop(10);
      }

      setStats((prev) => {
        const beatBest = finalSoloScore > prev.bestScore && finalSoloScore > 0;
        setIsNewPersonalBest(beatBest);
        const next: SoloPointlessStats = {
          bestScore: Math.max(prev.bestScore, finalSoloScore),
          gamesPlayed: prev.gamesPlayed + 1,
          pointlessHits: prev.pointlessHits + totalPointlessHits,
          jackpotsWon: prev.jackpotsWon + (didWinJackpot ? 1 : 0),
        };
        saveSoloStats(next);
        return next;
      });

      if (!scoreSubmittedRef.current && finalSoloScore > 0) {
        scoreSubmittedRef.current = true;
        recordDailyPuzzleSolved('pointless');
        void saveUnifiedLeaderboardScore({
          user: currentUser,
          gameId: 'pointless',
          score: finalSoloScore,
          metricLabel: 'Solo Pointless Score',
          subMetricLabel: didWinJackpot
            ? `Jackpot Won (£${finalJackpot.toLocaleString()}) · ${totalPointlessHits} Zeroes`
            : `${totalPointlessHits} Pointless hit${totalPointlessHits === 1 ? '' : 's'}`,
        });
      }
    },
    [currentUser]
  );

  const loadStandardRound = useCallback(
    async (
      nextRoundNum: number,
      kind: RoundKind,
      existingUsedIds: string[],
      cfg: SoloPointlessConfig
    ) => {
      if (roundFetchInFlightRef.current) return;
      roundFetchInFlightRef.current = true;
      try {
        const picked = await fetchPointlessQuestion(kind, existingUsedIds, cfg.selectedCategories);
        const nextUsed = [...existingUsedIds, picked.id];

        setRoundNumber(nextRoundNum);
        setCurrentQuestion(picked);
        setUsedQuestionIds(nextUsed);
        setSelectedClueId(null);
        setClaimedOpenAnswers([]);
        setGuessInput('');
        setLastRoundResult(null);
        setBoardTiles(
          picked.kind === 'BOARD' || picked.kind === 'HEAD_TO_HEAD'
            ? picked.answers.map((answer) => ({ answer, revealed: false }))
            : []
        );
        setTimeLeft(cfg.roundTimer);
        setMaxTimer(cfg.roundTimer);
        setPhase('GUESSING');
        soundEngine.playTileFlip();
        window.setTimeout(() => inputRef.current?.focus(), 80);
      } catch (err) {
        console.error('[Pointless Solo] Failed to load round:', err);
      } finally {
        roundFetchInFlightRef.current = false;
      }
    },
    []
  );

  const enterFinalCategoryPick = useCallback(
    async (existingUsedIds: string[]) => {
      if (roundFetchInFlightRef.current) return;
      roundFetchInFlightRef.current = true;
      try {
        const choices = await fetchPointlessFinalChoices(
          existingUsedIds,
          config.selectedCategories
        );
        setFinalChoices(choices);
        setCurrentQuestion(null);
        setPhase('FINAL_CATEGORY_PICK');
        soundEngine.playTileFlip();
      } catch (err) {
        console.error('[Pointless Solo] Failed to load final choices:', err);
      } finally {
        roundFetchInFlightRef.current = false;
      }
    },
    [config.selectedCategories]
  );

  const handlePickFinalCategory = useCallback(
    (picked: PointlessQuestion) => {
      soundEngine.unlock();
      markPointlessQuestionPlayed('FINAL', picked.id);
      setCurrentQuestion(picked);
      setUsedQuestionIds((prev) => [...prev, picked.id]);
      setFinalInputs(['', '', '']);
      setFinalSlots(createInitialFinalSlots());
      setActiveFinalRevealIdx(null);
      setTimeLeft(config.roundTimer > 0 ? Math.max(60, config.roundTimer) : 0);
      setMaxTimer(config.roundTimer > 0 ? Math.max(60, config.roundTimer) : 0);
      setPhase('FINAL_GUESSING');
      soundEngine.playTileFlip();
    },
    [config.roundTimer]
  );

  const handleStartShow = useCallback(() => {
    soundEngine.unlock();
    revealRunIdRef.current += 1;
    scoreSubmittedRef.current = false;
    setJackpot(config.startingJackpot);
    setSoloScore(0);
    setLives(3);
    setPointlessHitsThisGame(0);
    setJackpotWon(false);
    setIsNewPersonalBest(false);
    setHistory([]);
    setColumnOverlay(null);
    loadStandardRound(1, 'OPEN', [], config);
  }, [config, loadStandardRound]);

  const holdColumnWithSkip = useCallback(async (runId: number, seconds: number) => {
    skipHoldRef.current = false;
    for (let sec = seconds; sec >= 1; sec--) {
      if (revealRunIdRef.current !== runId || skipHoldRef.current) break;
      setColumnOverlay((prev) => (prev ? { ...prev, holdSecondsLeft: sec } : null));
      for (let step = 0; step < 10; step++) {
        if (revealRunIdRef.current !== runId || skipHoldRef.current) break;
        await sleep(100);
      }
    }
  }, []);

  const revealSingleAnswerOnColumn = useCallback(
    async (rawGuess: string, clueId?: string) => {
      if (!currentQuestion || phase !== 'GUESSING') return;
      const runId = ++revealRunIdRef.current;
      setPhase('REVEALING');

      const trimmed = rawGuess.trim();
      const matchResult = trimmed
        ? matchPointlessAnswer(trimmed, currentQuestion.answers, clueId)
        : { matched: false, answer: null, similarity: 0 };

      const matched = matchResult.answer;
      const isCorrect = Boolean(matched);
      const isPointless = isCorrect && matched!.score === 0;
      const score = isCorrect ? matched!.score : 100;
      const displayGuess = trimmed || '(No Answer)';

      const entry: ColumnSweepEntry = {
        contestantId: 'solo-player',
        contestantName: playerDisplayName,
        username: currentUser?.displayName || playerDisplayName,
        avatarUrl: playerAvatarUrl,
        avatarColor: '#9333EA',
        guess: displayGuess,
        matchedAnswerText: matched?.text ?? null,
        score,
        isCorrect,
        isPointless,
        isDuplicate: false,
        revealed: false,
      };

      setColumnOverlay({
        active: true,
        title: roundLabel,
        subtitle: currentQuestion.title,
        currentDisplayScore: 100,
        targetMinScore: score,
        status: isCorrect ? 'counting' : 'wrong',
        holdSecondsLeft: null,
        entries: [entry],
        latestRevealedName: playerDisplayName,
        latestRevealedAnswer: matched?.text || displayGuess,
        latestRevealedScore: undefined,
        latestFact: matched?.fact,
      });

      if (!isCorrect) {
        triggerRedX('100 POINTS');
        setColumnOverlay((prev) =>
          prev
            ? {
                ...prev,
                currentDisplayScore: 100,
                status: 'wrong',
                entries: [{ ...entry, revealed: true }],
                latestRevealedScore: 100,
              }
            : null
        );
      } else {
        await sleep(220);
        for (let v = 100; v >= score; v--) {
          if (revealRunIdRef.current !== runId) return;
          if (v % 2 === 0 || v <= 10 || v === score) {
            soundEngine.playTowerTick(v);
          }
          const reached = v === score;
          setColumnOverlay((prev) =>
            prev
              ? {
                  ...prev,
                  currentDisplayScore: v,
                  status: reached ? (isPointless ? 'pointless' : 'holding') : 'counting',
                  entries: reached ? [{ ...entry, revealed: true }] : prev.entries,
                  latestRevealedScore: reached ? score : undefined,
                }
              : null
          );
          await sleep(COLUMN_STEP_DELAY_MS);
        }

        if (isPointless) {
          soundEngine.playPointlessFanfare();
        } else {
          soundEngine.playScoreStop(score);
        }
      }

      if (revealRunIdRef.current !== runId) return;

      // Update board reveals & scores
      const earnedSoloPoints = isCorrect ? 100 - score + (isPointless ? 150 : 0) : 0;
      const nextSoloScore = soloScore + earnedSoloPoints;
      const nextPointlessHits = pointlessHitsThisGame + (isPointless ? 1 : 0);
      const nextJackpot = jackpot + (isPointless ? 250 : 0);

      setSoloScore(nextSoloScore);
      setPointlessHitsThisGame(nextPointlessHits);
      setJackpot(nextJackpot);

      if (config.format === 'endless' && !isCorrect) {
        setLives((prev) => Math.max(0, prev - 1));
      }

      if (currentQuestion.kind === 'OPEN') {
        if (matched) {
          setClaimedOpenAnswers([
            { answer: matched, contestantName: playerDisplayName, avatarColor: '#F6C915' },
          ]);
        }
      } else {
        // Flip all board tiles at end of solo round so player sees every answer & score
        setBoardTiles((prev) =>
          prev.map((t) => ({
            ...t,
            revealed: true,
            claimedByName: matched && t.answer.id === matched.id ? playerDisplayName : undefined,
            missedReveal: !(matched && t.answer.id === matched.id),
          }))
        );
      }

      const item: RoundHistoryItem = {
        roundLabel,
        title: currentQuestion.title,
        guess: displayGuess,
        matchedText: matched?.text ?? null,
        answerScore: score,
        soloPointsEarned: earnedSoloPoints,
        isPointless,
      };
      setLastRoundResult(item);
      setHistory((prev) => [...prev, item]);

      setColumnOverlay((prev) =>
        prev ? { ...prev, status: isPointless ? 'pointless' : isCorrect ? 'holding' : 'wrong' } : null
      );

      await holdColumnWithSkip(runId, COLUMN_HOLD_SECONDS);
      if (revealRunIdRef.current !== runId) return;

      setColumnOverlay(null);
      setPhase('ROUND_SUMMARY');
    },
    [
      config.format,
      currentQuestion,
      currentUser?.displayName,
      holdColumnWithSkip,
      jackpot,
      phase,
      playerAvatarUrl,
      playerDisplayName,
      pointlessHitsThisGame,
      roundLabel,
      soloScore,
      triggerRedX,
    ]
  );

  const handleSubmitStandardGuess = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (phase !== 'GUESSING') return;
      const trimmed = guessInput.trim();
      if (!trimmed || startsWithPunctuation(trimmed)) {
        setGuessInput('');
        return;
      }
      soundEngine.unlock();
      void revealSingleAnswerOnColumn(trimmed, selectedClueId ?? undefined);
    },
    [guessInput, phase, revealSingleAnswerOnColumn, selectedClueId]
  );

  const runFinalReveal = useCallback(
    async (submittedGuesses: [string, string, string]) => {
      if (!currentQuestion || phase !== 'FINAL_GUESSING') return;
      const runId = ++revealRunIdRef.current;
      setPhase('FINAL_REVEALING');

      const seenAnswerIds = new Set<string>();
      const evaluated = submittedGuesses.map((raw, idx) => {
        const index = idx as 0 | 1 | 2;
        const trimmed = raw.trim();
        const cleaned = trimmed && !startsWithPunctuation(trimmed) ? trimmed : '';
        const matchResult = cleaned
          ? matchPointlessAnswer(cleaned, currentQuestion.answers)
          : { matched: false, answer: null, similarity: 0 };
        const isDuplicate = Boolean(matchResult.answer && seenAnswerIds.has(matchResult.answer.id));
        const matched =
          matchResult.answer && !isDuplicate
            ? matchResult.answer
            : null;
        if (matched) seenAnswerIds.add(matched.id);

        const isCorrect = Boolean(matched);
        const isPointless = isCorrect && matched!.score === 0;
        const score = isCorrect ? matched!.score : 100;

        return {
          index,
          guess: cleaned || '(No Answer)',
          matched,
          score,
          isCorrect,
          isPointless,
          isDuplicate,
        };
      });

      const slots: FinalGuessSlot[] = evaluated.map((ev) => ({
        index: ev.index,
        guess: ev.guess,
        matchedAnswerText: ev.matched?.text ?? null,
        revealed: false,
        score: null,
        isCorrect: false,
        isPointless: false,
        isDuplicate: ev.isDuplicate,
      }));
      setFinalSlots(slots);

      let wonJackpot = false;
      let earnedFinalPoints = 0;
      let finalPointlessCount = 0;

      for (const ev of evaluated) {
        if (revealRunIdRef.current !== runId) return;
        setActiveFinalRevealIdx(ev.index);

        const entry: ColumnSweepEntry = {
          contestantId: `final-shot-${ev.index}`,
          contestantName: `${playerDisplayName} · Shot #${ev.index + 1}`,
          username: currentUser?.displayName || playerDisplayName,
          avatarUrl: playerAvatarUrl,
          avatarColor: '#F6C915',
          guess: ev.guess,
          matchedAnswerText: ev.matched?.text ?? null,
          score: ev.score,
          isCorrect: ev.isCorrect,
          isPointless: ev.isPointless,
          isDuplicate: ev.isDuplicate,
          revealed: false,
        };

        setColumnOverlay({
          active: true,
          title: `Grand Final · Shot #${ev.index + 1} of 3`,
          subtitle: currentQuestion.title,
          currentDisplayScore: 100,
          targetMinScore: ev.score,
          status: ev.isCorrect ? 'counting' : 'wrong',
          holdSecondsLeft: null,
          entries: [entry],
          latestRevealedName: `Final Shot #${ev.index + 1}`,
          latestRevealedAnswer: ev.matched?.text || ev.guess,
          latestRevealedScore: undefined,
          latestFact: ev.matched?.fact,
        });

        if (!ev.isCorrect) {
          triggerRedX('100 POINTS');
          setColumnOverlay((prev) =>
            prev
              ? {
                  ...prev,
                  currentDisplayScore: 100,
                  status: 'wrong',
                  entries: [{ ...entry, revealed: true }],
                  latestRevealedScore: 100,
                }
              : null
          );
        } else {
          await sleep(200);
          for (let v = 100; v >= ev.score; v--) {
            if (revealRunIdRef.current !== runId) return;
            if (v % 2 === 0 || v <= 12 || v === ev.score) {
              soundEngine.playTowerTick(v);
            }
            const reached = v === ev.score;
            setColumnOverlay((prev) =>
              prev
                ? {
                    ...prev,
                    currentDisplayScore: v,
                    status: reached ? (ev.isPointless ? 'pointless' : 'holding') : 'counting',
                    entries: reached ? [{ ...entry, revealed: true }] : prev.entries,
                    latestRevealedScore: reached ? ev.score : undefined,
                  }
                : null
            );
            await sleep(COLUMN_STEP_DELAY_MS);
          }

          if (ev.isPointless) {
            wonJackpot = true;
            finalPointlessCount += 1;
            soundEngine.playJackpotWin();
          } else {
            soundEngine.playScoreStop(ev.score);
          }
          earnedFinalPoints += 100 - ev.score + (ev.isPointless ? 150 : 0);
        }

        setFinalSlots((prev) =>
          prev.map((s) =>
            s.index === ev.index
              ? {
                  ...s,
                  revealed: true,
                  score: ev.score,
                  isCorrect: ev.isCorrect,
                  isPointless: ev.isPointless,
                  isDuplicate: ev.isDuplicate,
                  matchedAnswerText: ev.matched?.text ?? null,
                }
              : s
          )
        );

        await holdColumnWithSkip(runId, ev.isPointless ? 4 : 2);
        if (revealRunIdRef.current !== runId) return;

        if (wonJackpot) {
          break;
        }
      }

      setColumnOverlay(null);
      setActiveFinalRevealIdx(null);

      const jackpotBonus = wonJackpot ? 500 + Math.round(jackpot / 10) : 0;
      const finalTotalSoloScore = soloScore + earnedFinalPoints + jackpotBonus;
      const totalPointlessHits = pointlessHitsThisGame + finalPointlessCount;

      setSoloScore(finalTotalSoloScore);
      setPointlessHitsThisGame(totalPointlessHits);
      finishShow(finalTotalSoloScore, wonJackpot, totalPointlessHits, jackpot);
    },
    [
      currentQuestion,
      currentUser?.displayName,
      finishShow,
      holdColumnWithSkip,
      jackpot,
      phase,
      playerAvatarUrl,
      playerDisplayName,
      pointlessHitsThisGame,
      soloScore,
      triggerRedX,
    ]
  );

  // Optional countdown timer for timed mode
  useEffect(() => {
    if ((phase !== 'GUESSING' && phase !== 'FINAL_GUESSING') || maxTimer <= 0) return;
    if (timeLeft <= 0) {
      if (phase === 'GUESSING') {
        void revealSingleAnswerOnColumn(guessInput, selectedClueId ?? undefined);
      } else {
        void runFinalReveal(finalInputs);
      }
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) return 0;
        if (prev <= 6) soundEngine.playCountdownTick(true);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    finalInputs,
    guessInput,
    maxTimer,
    phase,
    revealSingleAnswerOnColumn,
    runFinalReveal,
    selectedClueId,
    timeLeft,
  ]);

  const handleAdvanceAfterRound = useCallback(() => {
    if (config.format === 'endless') {
      if (lives <= 0) {
        finishShow(soloScore, false, pointlessHitsThisGame, jackpot);
        return;
      }
      const nextRound = roundNumber + 1;
      const nextKind: RoundKind = nextRound % 2 === 1 ? 'OPEN' : 'BOARD';
      loadStandardRound(nextRound, nextKind, usedQuestionIds, config);
      return;
    }

    if (config.format === 'quick2') {
      enterFinalCategoryPick(usedQuestionIds);
      return;
    }

    // full4: Round 1 (OPEN) -> Round 2 (BOARD) -> Round 3 (HEAD_TO_HEAD) -> Grand Final
    if (roundNumber === 1) {
      loadStandardRound(2, 'BOARD', usedQuestionIds, config);
    } else if (roundNumber === 2) {
      loadStandardRound(3, 'HEAD_TO_HEAD', usedQuestionIds, config);
    } else {
      enterFinalCategoryPick(usedQuestionIds);
    }
  }, [
    config,
    enterFinalCategoryPick,
    finishShow,
    jackpot,
    lives,
    loadStandardRound,
    pointlessHitsThisGame,
    roundNumber,
    soloScore,
    usedQuestionIds,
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

  const isUrgent =
    (phase === 'GUESSING' || phase === 'FINAL_GUESSING') && maxTimer > 0 && timeLeft <= 10;

  return (
    <div
      className={`pointless-root min-h-screen ${
        darkMode ? 'pl-stage-dark text-white' : 'pl-stage-light text-[#220636]'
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
                <div className="font-pl-display text-lg sm:text-xl font-bold uppercase tracking-wider truncate">
                  POINTLESS <span className="text-[#F6C915]">SOLO</span>
                </div>
                <div className={`text-[10px] font-semibold truncate ${mutedText}`}>
                  Single-Player 100-Person Obscure Trivia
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
              <span className="max-w-[96px] truncate">{playerDisplayName}</span>
            </button>
          </div>
        </div>
      </header>

      {/* SETUP SCREEN */}
      {phase === 'SETUP' && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Hero & Stats */}
            <div className="lg:col-span-5 space-y-5">
              <div className="pl-gold-bezel rounded-2xl p-[3px]">
                <div className="relative rounded-[13px] overflow-hidden bg-gradient-to-b from-[#2B0944] via-[#1C0531] to-[#11021D] p-6 text-white">
                  <img
                    src="/assets/aistudio/3d_logo_944e5372.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute -right-8 -bottom-8 w-44 h-44 object-contain opacity-[0.09]"
                  />
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#F6C915] text-[#220636] text-[10px] font-extrabold uppercase tracking-wider mb-3">
                    {pointlessMeta.totalCount} Curated Boards · Pure Single Player
                  </div>
                  <h1 className="font-pl-display text-3xl sm:text-4xl font-bold uppercase tracking-wide leading-tight">
                    Aim For <span className="text-[#F6C915]">Zero</span> On The Column
                  </h1>
                  <p className="text-xs sm:text-sm text-[#D5BEEB] mt-2.5 leading-relaxed">
                    Think obscure! Pick the correct answer fewest of our 100 surveyed people named.
                    Every 0-point Pointless answer adds £250 to your Jackpot — then take 3 shots in
                    the Grand Final to win it all!
                  </p>

                  {/* Personal Stats */}
                  <div className="grid grid-cols-3 gap-2 mt-5">
                    <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/30 p-2.5 text-center">
                      <div className="font-pl-mono text-xl font-extrabold text-[#F6C915] tabular-nums">
                        {stats.bestScore}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                        Best Score
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/30 p-2.5 text-center">
                      <div className="font-pl-mono text-xl font-extrabold text-emerald-300 tabular-nums">
                        {stats.pointlessHits}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                        Pointless 0s
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/30 p-2.5 text-center">
                      <div className="font-pl-mono text-xl font-extrabold text-white tabular-nums">
                        {stats.jackpotsWon}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                        Jackpots
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`rounded-2xl border p-5 space-y-3 shadow-lg ${cardSurface}`}>
                <h2 className="font-pl-display text-lg font-bold uppercase tracking-wide flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F6C915]" />
                  <span>Solo Scoring &amp; Rules</span>
                </h2>
                <ul className={`space-y-2 text-xs sm:text-sm ${mutedText}`}>
                  <li>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      One Guess Per Round:
                    </strong>{' '}
                    Submit your most obscure correct answer. The lower the 100-person score, the
                    more Solo Points you earn (<code>100 − score</code>).
                  </li>
                  <li>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      Pointless (0) Bonus:
                    </strong>{' '}
                    Scoring 0 awards +250 Solo Points and adds £250 straight to the Jackpot!
                  </li>
                  <li>
                    <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                      Grand Final Jackpot:
                    </strong>{' '}
                    Pick 1 of 3 Final categories and take 3 shots. Hit just ONE 0-point answer to
                    win the entire Jackpot!
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Configuration & Start */}
            <div className={`lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-5 shadow-xl ${cardSurface}`}>
              {/* Format */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                  1. Choose Solo Format
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'full4',
                        title: '4-Round Studio',
                        desc: 'Open, Board, Head-to-Head & Jackpot Final',
                      },
                      {
                        id: 'quick2',
                        title: 'Quick 2-Round',
                        desc: '1 Open Floor + Straight to Grand Final',
                      },
                      {
                        id: 'endless',
                        title: 'Endless Column',
                        desc: '3 lives — chase 0-point streaks forever',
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

              {/* Timer & Starting Jackpot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`rounded-xl border p-3.5 space-y-2 ${subSurface}`}>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                    2. Round Timer
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { sec: 0, label: 'None' },
                      { sec: 60, label: '60s' },
                      { sec: 45, label: '45s' },
                      { sec: 30, label: '30s' },
                    ].map((opt) => (
                      <button
                        key={opt.sec}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, roundTimer: opt.sec }))}
                        className={`py-1.5 rounded-lg font-pl-mono text-xs font-bold border cursor-pointer ${
                          config.roundTimer === opt.sec
                            ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                            : darkMode
                              ? 'bg-[#1D0632] border-white/10 text-[#D5BEEB]'
                              : 'bg-white border-[#D8C5EC] text-[#220636]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`rounded-xl border p-3.5 space-y-2 ${subSurface}`}>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                    3. Starting Jackpot
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1000, 2500, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, startingJackpot: amt }))}
                        className={`py-1.5 rounded-lg font-pl-mono text-xs font-bold border cursor-pointer ${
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

              {/* Categories */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                    4. Question Categories (optional filter)
                  </label>
                  {config.selectedCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, selectedCategories: [] }))}
                      className="text-[11px] font-bold text-[#F6C915] hover:underline cursor-pointer"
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
                onClick={handleStartShow}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Pointless Solo</span>
              </button>

              <p className={`text-[11px] ${mutedText}`}>
                Non-repeating shuffled deck active across all {pointlessMeta.totalCount} curated
                100-person boards.
              </p>
            </div>
          </div>
        </main>
      )}

      {/* FINAL CATEGORY PICK */}
      {phase === 'FINAL_CATEGORY_PICK' && (
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
          <div className="pl-gold-bezel rounded-3xl p-[3px] shadow-2xl">
            <div className="rounded-[21px] bg-gradient-to-b from-[#2B0944] via-[#1B052F] to-[#11021D] p-6 sm:p-8 text-white space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F6C915] text-[#220636] text-xs font-extrabold uppercase tracking-wider">
                  <Crown className="w-3.5 h-3.5" />
                  <span>Grand Final · Jackpot £{jackpot.toLocaleString()}</span>
                </div>
                <h2 className="font-pl-display text-3xl sm:text-4xl font-bold uppercase tracking-wide">
                  Choose Your Final Category
                </h2>
                <p className="text-xs sm:text-sm text-[#D5BEEB]">
                  You will get 3 answers. Find just ONE 0-point Pointless answer to win the entire
                  £{jackpot.toLocaleString()} Jackpot!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {finalChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => handlePickFinalCategory(choice)}
                    className="group text-left rounded-2xl bg-[#160426] hover:bg-[#320C52] border-2 border-[#F6C915]/40 hover:border-[#F6C915] p-5 transition-all cursor-pointer flex flex-col justify-between gap-3 shadow-lg"
                  >
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#F6C915]">
                        {choice.category}
                      </span>
                      <div className="font-pl-display text-xl font-bold uppercase text-white leading-tight">
                        {choice.title}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FFE47A] group-hover:translate-x-0.5 transition-transform">
                      <span>Play This Final</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ACTIVE GAMEPLAY (STANDARD & FINAL) */}
      {(phase === 'GUESSING' ||
        phase === 'REVEALING' ||
        phase === 'ROUND_SUMMARY' ||
        phase === 'FINAL_GUESSING' ||
        phase === 'FINAL_REVEALING') &&
        currentQuestion && (
          <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
            {/* Top HUD Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="px-3.5 py-1.5 rounded-xl bg-[#2B0944] border border-[#F6C915]/50 text-white flex items-baseline gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D5BEEB]">
                    Solo Score
                  </span>
                  <span className="font-pl-mono text-lg font-extrabold text-emerald-300 tabular-nums">
                    {soloScore}
                  </span>
                </div>

                <div className="px-3.5 py-1.5 rounded-xl bg-[#2B0944] border border-[#F6C915]/50 text-white flex items-baseline gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D5BEEB]">
                    Jackpot
                  </span>
                  <span className="font-pl-mono text-lg font-extrabold text-[#F6C915] tabular-nums">
                    £{jackpot.toLocaleString()}
                  </span>
                </div>

                {config.format === 'endless' && (
                  <div className="px-3 py-1.5 rounded-xl bg-[#2B0944] border border-red-400/40 flex items-center gap-1">
                    {[1, 2, 3].map((idx) => (
                      <Heart
                        key={idx}
                        className={`w-4 h-4 ${
                          idx <= lives ? 'text-red-400 fill-red-400' : 'text-white/20'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {maxTimer > 0 && (phase === 'GUESSING' || phase === 'FINAL_GUESSING') && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-pl-mono text-base font-extrabold tabular-nums ${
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
                  onClick={() => {
                    revealRunIdRef.current += 1;
                    setColumnOverlay(null);
                    setPhase('SETUP');
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'bg-[#1D0632] border-white/15 text-[#D5BEEB] hover:border-[#F6C915]/50'
                      : 'bg-white border-[#D8C5EC] text-[#2B0944]'
                  }`}
                >
                  Setup
                </button>
              </div>
            </div>

            {/* Question Board (Column is HIDDEN on main screen until answer is submitted!) */}
            <QuestionBoard
              question={currentQuestion}
              phase={
                phase === 'ROUND_SUMMARY'
                  ? 'PASS_SUMMARY'
                  : phase === 'FINAL_GUESSING'
                    ? 'FINAL_GUESSING'
                    : phase === 'FINAL_REVEALING'
                      ? 'FINAL_REVEALING'
                      : phase === 'REVEALING'
                        ? 'REVEALING'
                        : 'GUESSING'
              }
              roundLabel={roundLabel}
              passNumber={1}
              boardTiles={boardTiles}
              selectedClueId={selectedClueId}
              onSelectClue={setSelectedClueId}
              claimedOpenAnswers={claimedOpenAnswers}
              showPointlessSummary={phase === 'ROUND_SUMMARY'}
              finalSlots={finalSlots}
              activeFinalRevealIdx={activeFinalRevealIdx}
            />

            {/* Standard Round Answer Bar */}
            {phase === 'GUESSING' && (
              <div className={`rounded-2xl border p-4 space-y-2.5 shadow-lg ${cardSurface}`}>
                <form
                  onSubmit={handleSubmitStandardGuess}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    placeholder={
                      selectedClueId
                        ? 'Type your answer for the selected clue...'
                        : 'Type your most obscure correct answer (1 guess)...'
                    }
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
                    <span>Lock In Answer</span>
                  </button>
                </form>
                <p className={`text-xs ${mutedText}`}>
                  You get 1 guess for this board. Once locked in, the full-screen Pointless Column
                  will drop from 100 to your score!
                </p>
              </div>
            )}

            {/* Final Round 3-Shot Form */}
            {phase === 'FINAL_GUESSING' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  void runFinalReveal(finalInputs);
                }}
                className={`rounded-2xl border p-5 space-y-4 shadow-xl ${cardSurface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                    Enter Your 3 Grand Final Answers
                  </div>
                  <span className={`text-xs ${mutedText}`}>
                    Just ONE 0-point answer wins £{jackpot.toLocaleString()}!
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#FFE47A]">
                        Final Shot #{idx + 1}
                      </label>
                      <input
                        type="text"
                        value={finalInputs[idx]}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFinalInputs((prev) => {
                            const next: [string, string, string] = [...prev];
                            next[idx] = val;
                            return next;
                          });
                        }}
                        placeholder={`Obscure answer #${idx + 1}...`}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:border-[#F6C915] ${
                          darkMode
                            ? 'bg-[#12031E] border-[#F6C915]/35 text-white placeholder-[#8B6BA8]'
                            : 'bg-[#FAF5FF] border-[#D8C5EC] text-[#220636]'
                        }`}
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={finalInputs.every((s) => !s.trim())}
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 disabled:opacity-45 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Lock In 3 Shots &amp; Drop The Column</span>
                </button>
              </form>
            )}

            {/* Round Summary Banner */}
            {phase === 'ROUND_SUMMARY' && lastRoundResult && (
              <div className="rounded-2xl bg-gradient-to-r from-[#2B0944] via-[#3A0E5E] to-[#2B0944] border-2 border-[#F6C915] p-5 text-white shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                    <CheckCircle2 className="w-4 h-4 text-[#F6C915]" />
                    <span>
                      {lastRoundResult.isPointless
                        ? 'POINTLESS ANSWER! +£250 ADDED TO JACKPOT!'
                        : lastRoundResult.answerScore < 100
                          ? `SCORED ${lastRoundResult.answerScore} OUT OF 100`
                          : '100 POINTS — INCORRECT ANSWER'}
                    </span>
                  </div>
                  <div className="font-pl-display text-2xl font-bold">
                    {lastRoundResult.matchedText || lastRoundResult.guess}{' '}
                    <span className="text-emerald-300">
                      (+{lastRoundResult.soloPointsEarned} Solo pts)
                    </span>
                  </div>
                  <div className="text-xs text-[#D5BEEB]">{currentQuestion.cohostNote}</div>
                </div>

                <button
                  type="button"
                  onClick={handleAdvanceAfterRound}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-lg"
                >
                  <span>
                    {config.format === 'endless'
                      ? lives <= 0
                        ? 'View Final Score'
                        : `Next Board (#${roundNumber + 1})`
                      : config.format === 'quick2' || roundNumber >= 3
                        ? 'Enter Grand Final'
                        : `Continue to Round ${roundNumber + 1}`}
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
          <div className="pl-gold-bezel rounded-3xl p-[3px] shadow-2xl">
            <div className="rounded-[21px] bg-gradient-to-b from-[#2B0944] via-[#1B052F] to-[#11021D] p-6 sm:p-8 text-white space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F6C915] text-[#220636] text-xs font-extrabold uppercase tracking-wider">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>
                    {jackpotWon
                      ? `JACKPOT WON · £${jackpot.toLocaleString()}!`
                      : isNewPersonalBest
                        ? 'New Personal Best!'
                        : 'Pointless Solo Complete'}
                  </span>
                </div>
                <h2 className="font-pl-display text-4xl sm:text-5xl font-bold uppercase tracking-wide">
                  <span className="text-[#F6C915]">{soloScore}</span> Solo Points
                </h2>
                <p className="text-xs sm:text-sm text-[#D5BEEB]">
                  {pointlessHitsThisGame} Pointless (0) answer
                  {pointlessHitsThisGame === 1 ? '' : 's'} · Jackpot reached £
                  {jackpot.toLocaleString()}
                </p>
              </div>

              {/* Show Final Shots if Final was played */}
              {currentQuestion?.kind === 'FINAL' && (
                <div className="grid grid-cols-3 gap-2.5">
                  {finalSlots.map((slot) => (
                    <div
                      key={slot.index}
                      className={`rounded-xl p-3 border text-center ${
                        slot.isPointless
                          ? 'bg-[#78350F]/55 border-[#F6C915]'
                          : slot.isCorrect
                            ? 'bg-[#22073A] border-emerald-400/50'
                            : 'bg-red-950/50 border-red-500/45'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase text-[#C8B2DE]">
                        Final Shot #{slot.index + 1}
                      </div>
                      <div className="font-pl-display text-sm font-bold uppercase text-white truncate mt-0.5">
                        {slot.matchedAnswerText || slot.guess || '—'}
                      </div>
                      <div className="font-pl-mono text-xl font-extrabold text-[#F6C915] mt-1">
                        {slot.isPointless ? '0!' : slot.score ?? 100}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Round History */}
              {history.length > 0 && (
                <div className="space-y-2 max-h-60 overflow-y-auto pl-scroll pr-1">
                  {history.map((item, idx) => (
                    <div
                      key={`${item.title}-${idx}`}
                      className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/25 px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFE47A]">
                          {item.roundLabel} · {item.title}
                        </div>
                        <div className="text-sm font-bold text-white truncate">
                          {item.matchedText || item.guess}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-pl-mono text-base font-extrabold tabular-nums ${
                            item.isPointless
                              ? 'text-[#F6C915]'
                              : item.answerScore < 100
                                ? 'text-emerald-300'
                                : 'text-red-400'
                          }`}
                        >
                          {item.isPointless ? '0 (POINTLESS!)' : `${item.answerScore} / 100`}
                        </div>
                        <div className="text-[10px] font-bold text-[#C8B2DE]">
                          +{item.soloPointsEarned} Solo pts
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleStartShow}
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

      {/* Full-Screen Enlarged Pointless Column (ONLY visible when column is active!) */}
      <PointlessTower columnOverlay={columnOverlay} jackpot={jackpot} />
      {columnOverlay?.active && columnOverlay.holdSecondsLeft !== null && (
        <div className="fixed bottom-6 right-6 z-50">
          <button
            type="button"
            onClick={() => {
              skipHoldRef.current = true;
            }}
            className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] text-[#220636] font-extrabold text-xs uppercase tracking-wider shadow-2xl cursor-pointer inline-flex items-center gap-1.5"
          >
            <span>Continue Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Wrong Answer Red X */}
      <RedXOverlay visible={redXVisible} label={redXLabel} />

      {/* Unified Auth & Solo Leaderboard Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={currentUser}
        initialGameId="pointless"
        initialTab={authModalTab}
      />
    </div>
  );
}
