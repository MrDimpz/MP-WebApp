import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  FastForward,
  Moon,
  Radio,
  Repeat,
  Sliders,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import './index.css';
import { fetchPointlessQuestion } from './lib/questionApi';
import type {
  BoardTileState,
  ColumnOverlayState,
  ColumnSweepEntry,
  Contestant,
  FinalGuessSlot,
  GameConfig,
  GamePhase,
  HallOfFameEntry,
  PointlessAnswer,
  PointlessOverlaySnapshot,
  PointlessQuestion,
  PointlessWsStatus,
} from './types/game';
import {
  createSimulatedContestants,
  generateBotGuess,
  loadHallOfFame,
  pickAvatarColor,
  recordHallOfFameResult,
} from './utils/botEngine';
import { matchPointlessAnswer } from './utils/fuzzyMatch';
import { soundEngine } from './utils/soundEngine';
import { SetupScreen } from './components/SetupScreen';
import { PointlessTower } from './components/PointlessTower';
import { QuestionBoard } from './components/QuestionBoard';
import { SidePanel } from './components/SidePanel';
import { HostDrawer } from './components/HostDrawer';
import {
  EliminationModal,
  GameOverModal,
  GameSynopsisModal,
  RedXOverlay,
} from './components/BroadcastModals';
import { OverlayStage } from './components/OverlayStage';
import { useOverlayConfig, useOverlaySync } from '@/lib/live-overlay';
import {
  attachResilientChatListeners,
  createEventDeduplicator,
  forceReconnectBridge,
  liveChatBridge,
  triggerResilientConnect,
} from '@/lib/live-chat-bridge';
import { useSiteTheme } from '@/lib/site-theme';
import {
  captureLiveTikTokPlayerAvatar,
  creditInteractiveScoreByTikTokHandle,
  getCleanDisplayName,
  getLiveConnectionSessionId,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { recordDailyPuzzleSolved, useDailyStreak } from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import {
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import {
  getInteractiveWinLeaderboard,
  recordInteractiveWin,
  subscribeInteractiveWinTally,
} from '@/lib/interactive-win-tally';
import {
  IncomingTikTokChatEvent,
  parseIncomingTikFinityMessage,
} from '@/grandwheelint/utils/chatParser';

const DEFAULT_CONFIG: GameConfig = {
  mode: 'tiktok',
  format: 'full',
  humanName: 'You',
  guessTimer: 30,
  finalTimer: 60,
  startingJackpot: 1000,
  selectedCategories: [],
};

// 60% slower than original ~10ms/pt column drop: 1 point per 68ms (~6.8s full 100 -> 0 sweep)
const COLUMN_STEP_DELAY_MS = 68;
const COLUMN_POST_RESULT_HOLD_SECONDS = 5;

// Ignores any message preceded by a punctuation mark (.,!?;:'"-_()[]{}@#*/\~`^+=<>|$%…)
// so chat banter/commands are never counted towards a player's guess.
function startsWithPunctuation(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[\p{P}`~^+=<>|$%]/u.test(trimmed);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function firePointlessConfetti(isJackpot = false) {
  try {
    confetti({
      particleCount: isJackpot ? 130 : 70,
      spread: isJackpot ? 95 : 65,
      origin: { y: 0.6 },
      colors: ['#F6C915', '#FFE47A', '#9333EA', '#10B981', '#FFFFFF'],
    });
    if (isJackpot) {
      setTimeout(() => {
        confetti({
          particleCount: 90,
          angle: 60,
          spread: 70,
          origin: { x: 0.1, y: 0.65 },
          colors: ['#F6C915', '#FFE47A', '#9333EA'],
        });
        confetti({
          particleCount: 90,
          angle: 120,
          spread: 70,
          origin: { x: 0.9, y: 0.65 },
          colors: ['#F6C915', '#FFE47A', '#10B981'],
        });
      }, 280);
    }
  } catch {
    // Ignore canvas errors in headless browsers
  }
}

function makeBoardTiles(question: PointlessQuestion): BoardTileState[] {
  return question.answers.map((answer) => ({
    answer,
    revealed: false,
  }));
}

function createEmptyFinalSlots(): FinalGuessSlot[] {
  return [
    {
      index: 0,
      guess: '',
      revealed: false,
      matchedAnswerText: null,
      score: null,
      isCorrect: false,
      isPointless: false,
      isDuplicate: false,
    },
    {
      index: 1,
      guess: '',
      revealed: false,
      matchedAnswerText: null,
      score: null,
      isCorrect: false,
      isPointless: false,
      isDuplicate: false,
    },
    {
      index: 2,
      guess: '',
      revealed: false,
      matchedAnswerText: null,
      score: null,
      isCorrect: false,
      isPointless: false,
      isDuplicate: false,
    },
  ];
}

export default function PointlessInteractiveApp() {
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;

  const { user: currentUser } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const dailyStreak = useDailyStreak('pointlessint');
  const activeStreamerSession = useInteractiveAuthStore().activeStreamer;

  const memberLabel = useMemo(() => {
    if (!currentUser) return 'Sign In';
    return getCleanDisplayName(currentUser);
  }, [currentUser]);

  const [muted, setMuted] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [hostDrawerOpen, setHostDrawerOpen] = useState(false);

  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('pointlessint_autoplay_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('pointlessint_autoplay_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Configuration & Hall of Fame
  const [config, setConfig] = useState<GameConfig>(() => ({
    ...DEFAULT_CONFIG,
    humanName: currentUser ? getCleanDisplayName(currentUser) : 'You',
  }));
  const [hofEntries, setHofEntries] = useState<HallOfFameEntry[]>(() => loadHallOfFame());
  const [persistentHof, setPersistentHof] = useState<
    Array<{ key: string; name: string; avatarUrl?: string; wins: number }>
  >(() =>
    getInteractiveWinLeaderboard('pointlessint').map((e) => ({
      key: e.key,
      name: e.name,
      avatarUrl: e.avatarUrl,
      wins: e.wins,
    }))
  );

  useEffect(() => {
    const refresh = () => {
      setPersistentHof(
        getInteractiveWinLeaderboard('pointlessint').map((e) => ({
          key: e.key,
          name: e.name,
          avatarUrl: e.avatarUrl,
          wins: e.wins,
        }))
      );
    };
    refresh();
    return subscribeInteractiveWinTally('pointlessint', refresh);
  }, []);

  // TikTok LIVE Direct Bridge & Local TikFinity WS
  const liveSessionId = useMemo(() => getLiveConnectionSessionId('pointlessint'), []);
  const [liveHandle, setLiveHandle] = useState<string>(() => {
    const initial =
      activeStreamerSession?.username ||
      (typeof window !== 'undefined'
        ? window.localStorage.getItem('mp_last_tiktok_handle') || ''
        : '');
    return initial.replace(/^@+/, '');
  });
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [isLiveConnecting, setIsLiveConnecting] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [wsUrl, setWsUrl] = useState('ws://localhost:21213/');
  const [wsStatus, setWsStatus] = useState<PointlessWsStatus>('DISCONNECTED');
  const wsRef = useRef<WebSocket | null>(null);
  const chatDedupeRef = useRef(createEventDeduplicator());

  useEffect(() => {
    if (activeStreamerSession?.username && !liveHandle) {
      setLiveHandle(activeStreamerSession.username.replace(/^@+/, ''));
    }
  }, [activeStreamerSession?.username, liveHandle]);

  // Core Show State
  const [phase, setPhase] = useState<GamePhase>('SETUP');
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [passNumber, setPassNumber] = useState<number>(1);
  const [jackpot, setJackpot] = useState<number>(DEFAULT_CONFIG.startingJackpot);
  const [timeLeft, setTimeLeft] = useState<number>(DEFAULT_CONFIG.guessTimer);
  const [maxTimer, setMaxTimer] = useState<number>(DEFAULT_CONFIG.guessTimer);
  const [currentQuestion, setCurrentQuestion] = useState<PointlessQuestion | null>(null);
  const [usedQuestionIds, setUsedQuestionIds] = useState<string[]>([]);
  const [boardTiles, setBoardTiles] = useState<BoardTileState[]>([]);
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [contestants, setContestants] = useState<Contestant[]>([]);
  const [claimedOpenAnswers, setClaimedOpenAnswers] = useState<
    Array<{ answer: PointlessAnswer; contestantName: string; avatarColor: string }>
  >([]);
  const [claimedAnswerIds, setClaimedAnswerIds] = useState<string[]>([]);

  // Enlarged Full-Screen / Full-Overlay Column State (null when not in use)
  const [columnOverlay, setColumnOverlay] = useState<ColumnOverlayState | null>(null);
  const [redXVisible, setRedXVisible] = useState(false);
  const [redXLabel, setRedXLabel] = useState('INCORRECT · 100 POINTS');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [synopsisSecondsLeft, setSynopsisSecondsLeft] = useState<number | null>(null);

  // Elimination & Head-to-Head
  const [lastEliminated, setLastEliminated] = useState<Contestant[]>([]);
  const [h2hWinnerNote, setH2hWinnerNote] = useState<string | null>(null);

  // Jackpot Final State
  const [finalistId, setFinalistId] = useState<string | null>(null);
  const [finalSlots, setFinalSlots] = useState<FinalGuessSlot[]>(createEmptyFinalSlots);
  const [activeFinalRevealIdx, setActiveFinalRevealIdx] = useState<number | null>(null);
  const [jackpotWon, setJackpotWon] = useState(false);
  const tiktokFinalBufferRef = useRef<string[]>([]);
  const finalRevealTriggeredRef = useRef(false);

  // Refs for cancellation-safe async loops & callbacks
  const revealRunIdRef = useRef(0);
  const roundFetchInFlightRef = useRef(false);
  const submittedRoundKeysRef = useRef<Set<string>>(new Set());
  const phaseRef = useRef(phase);
  const contestantsRef = useRef(contestants);
  const currentQuestionRef = useRef(currentQuestion);
  const claimedIdsRef = useRef(claimedAnswerIds);
  const jackpotRef = useRef(jackpot);
  const finalistIdRef = useRef(finalistId);
  const configRef = useRef(config);
  const passNumberRef = useRef(passNumber);
  const roundNumberRef = useRef(roundNumber);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    contestantsRef.current = contestants;
  }, [contestants]);
  useEffect(() => {
    currentQuestionRef.current = currentQuestion;
  }, [currentQuestion]);
  useEffect(() => {
    claimedIdsRef.current = claimedAnswerIds;
  }, [claimedAnswerIds]);
  useEffect(() => {
    jackpotRef.current = jackpot;
  }, [jackpot]);
  useEffect(() => {
    finalistIdRef.current = finalistId;
  }, [finalistId]);
  useEffect(() => {
    configRef.current = config;
  }, [config]);
  useEffect(() => {
    passNumberRef.current = passNumber;
  }, [passNumber]);
  useEffect(() => {
    roundNumberRef.current = roundNumber;
  }, [roundNumber]);

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  const roundLabel = useMemo(() => {
    if (!currentQuestion) return 'Studio Lobby';
    if (currentQuestion.kind === 'FINAL') return 'The Jackpot Final';
    if (currentQuestion.kind === 'HEAD_TO_HEAD') return 'Round 3 · Head-to-Head';
    if (currentQuestion.kind === 'BOARD') return `Round ${roundNumber} · Board Round`;
    return `Round ${roundNumber} · Open Category`;
  }, [currentQuestion, roundNumber]);

  const humanContestant = useMemo(
    () => contestants.find((c) => c.isHuman),
    [contestants]
  );

  const finalist = useMemo(
    () => contestants.find((c) => c.id === finalistId) ?? null,
    [contestants, finalistId]
  );

  // =========================================================================
  // Core Contestant Guess Registration (Human or Bot — strictly 1 guess/round)
  // =========================================================================
  const registerContestantGuess = useCallback(
    (contestantId: string, rawGuess: string, clueId?: string) => {
      if (phaseRef.current !== 'GUESSING') return;
      const trimmed = rawGuess.trim();
      if (!trimmed || startsWithPunctuation(trimmed)) return;
      if (submittedRoundKeysRef.current.has(contestantId)) return;

      const target = contestantsRef.current.find((c) => c.id === contestantId);
      if (!target || target.eliminated || target.hasSubmitted) return;

      submittedRoundKeysRef.current.add(contestantId);
      setContestants((prev) => {
        const next = prev.map((c) =>
          c.id === contestantId && !c.eliminated && !c.hasSubmitted
            ? {
                ...c,
                pendingGuess: trimmed,
                pendingClueId: clueId ?? c.pendingClueId,
                hasSubmitted: true,
              }
            : c
        );
        contestantsRef.current = next;
        return next;
      });
    },
    []
  );

  // =========================================================================
  // Start a Specific Round / Pass
  // =========================================================================
  const startRound = useCallback(
    async (
      nextRoundNum: number,
      nextPassNum: number,
      kind: PointlessQuestion['kind'],
      existingUsedIds: string[],
      keepCurrentQuestion = false
    ) => {
      if (roundFetchInFlightRef.current) return;
      roundFetchInFlightRef.current = true;
      try {
        revealRunIdRef.current += 1;
        submittedRoundKeysRef.current = new Set();
        setColumnOverlay(null);
        setRedXVisible(false);
        setSelectedClueId(null);
        setH2hWinnerNote(null);

        let questionToUse = currentQuestionRef.current;
        let updatedUsed = existingUsedIds;

        if (!keepCurrentQuestion || !questionToUse) {
          const picked = await fetchPointlessQuestion(
            kind,
            existingUsedIds,
            configRef.current.selectedCategories
          );
          questionToUse = picked;
          updatedUsed = [...existingUsedIds, picked.id];
          setUsedQuestionIds(updatedUsed);
          setCurrentQuestion(picked);
          currentQuestionRef.current = picked;
          setBoardTiles(makeBoardTiles(picked));
          setClaimedOpenAnswers([]);
          setClaimedAnswerIds([]);
        } else if (kind === 'HEAD_TO_HEAD' && nextPassNum > 1) {
          const picked = await fetchPointlessQuestion(
            'HEAD_TO_HEAD',
            existingUsedIds,
            configRef.current.selectedCategories
          );
          questionToUse = picked;
          updatedUsed = [...existingUsedIds, picked.id];
          setUsedQuestionIds(updatedUsed);
          setCurrentQuestion(picked);
          currentQuestionRef.current = picked;
          setBoardTiles(makeBoardTiles(picked));
          setClaimedOpenAnswers([]);
          setClaimedAnswerIds([]);
        }

        setRoundNumber(nextRoundNum);
        setPassNumber(nextPassNum);
        setTimeLeft(configRef.current.guessTimer);
        setMaxTimer(configRef.current.guessTimer);
        setPhase('GUESSING');
        setStatusBanner(
          kind === 'HEAD_TO_HEAD'
            ? `Head-to-Head Board ${Math.min(nextPassNum, 3)} of 3 — 1 guess each, best (lowest) 3-board total reaches the Grand Final!`
            : configRef.current.mode === 'tiktok'
              ? `Round ${nextRoundNum} is OPEN — Everyone in TikTok chat gets 1 guess!`
              : `Round ${nextRoundNum} is OPEN — Lock in your 1 lowest-scoring guess!`
        );

        setContestants((prev) => {
          const next = prev.map((c) => ({
            ...c,
            pendingGuess: undefined,
            pendingClueId: undefined,
            hasSubmitted: false,
            roundScore: nextPassNum === 1 && !keepCurrentQuestion ? 0 : c.roundScore,
          }));
          contestantsRef.current = next;
          return next;
        });
      } catch (err) {
        console.error('[Pointless Live] Failed to load round:', err);
        setStatusBanner('Could not load next board — please try again.');
      } finally {
        roundFetchInFlightRef.current = false;
      }
    },
    []
  );

  // =========================================================================
  // Start Grand Final (Randomly Picks Final Question — Accepts Player's First 3 Answers)
  // =========================================================================
  const startFinalRound = useCallback(async (winnerId: string, usedIds: string[]) => {
    if (roundFetchInFlightRef.current) return;
    roundFetchInFlightRef.current = true;
    try {
      revealRunIdRef.current += 1;
      finalRevealTriggeredRef.current = false;
      tiktokFinalBufferRef.current = [];
      setFinalistId(winnerId);
      finalistIdRef.current = winnerId;

      const picked = await fetchPointlessQuestion(
        'FINAL',
        usedIds,
        configRef.current.selectedCategories
      );
      const updatedUsed = [...usedIds, picked.id];
      setUsedQuestionIds(updatedUsed);
      setCurrentQuestion(picked);
      currentQuestionRef.current = picked;
      setBoardTiles([]);
      setClaimedOpenAnswers([]);
      setClaimedAnswerIds([]);
      setFinalSlots(createEmptyFinalSlots());
      setActiveFinalRevealIdx(null);
      setJackpotWon(false);
      setColumnOverlay(null);
      setRedXVisible(false);
      setRoundNumber(4);
      setPassNumber(1);
      setTimeLeft(configRef.current.finalTimer);
      setMaxTimer(configRef.current.finalTimer);
      setPhase('FINAL_GUESSING');
      phaseRef.current = 'FINAL_GUESSING';

      const winner = contestantsRef.current.find((c) => c.id === winnerId);
      const winnerName = winner?.name || 'Finalist';
      setStatusBanner(
        winner?.isTikTok
          ? `Grand Final: ${picked.title} — ${winnerName}, type your first 3 answers in TikTok chat (${configRef.current.finalTimer}s)!`
          : `Grand Final: ${picked.title} — ${winnerName}, enter your 3 answers in ${configRef.current.finalTimer}s!`
      );
    } catch (err) {
      console.error('[Pointless Live] Failed to load final round:', err);
      setStatusBanner('Could not load Grand Final board — please try again.');
    } finally {
      roundFetchInFlightRef.current = false;
    }
  }, []);

  // =========================================================================
  // Grand Final: Enlarged Full-Screen Column Sweep for the 3 Final Shots
  // (60% slower sweep + 5-second post-score hold before reverting to board)
  // =========================================================================
  const runFinalRevealSequence = useCallback(
    async (answersToReveal: [string, string, string]) => {
      if (phaseRef.current !== 'FINAL_GUESSING') return;
      const q = currentQuestionRef.current;
      const fin = contestantsRef.current.find((c) => c.id === finalistIdRef.current);
      if (!q || !fin) return;

      finalRevealTriggeredRef.current = true;
      phaseRef.current = 'FINAL_REVEALING';
      const runId = ++revealRunIdRef.current;
      setPhase('FINAL_REVEALING');
      setStatusBanner('Enlarging Pointless Column for the 3 Final shots — just ONE 0 wins!');

      const usedInFinal = new Set<string>();
      const evaluated = [0, 1, 2].map((i) => {
        const guess = (answersToReveal[i] || '').trim();
        if (!guess) {
          return {
            index: i as 0 | 1 | 2,
            guess: '(No Answer)',
            score: 100,
            isCorrect: false,
            isPointless: false,
            isDuplicate: false,
            matchedAnswer: null as PointlessAnswer | null,
          };
        }
        const matchResult = matchPointlessAnswer(guess, q.answers);
        const matched = matchResult.answer;
        const isDuplicate = Boolean(matched && usedInFinal.has(matched.id));
        const isCorrect = Boolean(matched && !isDuplicate);
        if (isCorrect && matched) usedInFinal.add(matched.id);
        const isPointless = isCorrect && matched!.score === 0;
        return {
          index: i as 0 | 1 | 2,
          guess,
          score: isCorrect ? matched!.score : 100,
          isCorrect,
          isPointless,
          isDuplicate,
          matchedAnswer: matched,
        };
      });

      setFinalSlots(
        evaluated.map((ev) => ({
          index: ev.index,
          guess: ev.guess,
          revealed: false,
          matchedAnswerText: null,
          score: null,
          isCorrect: false,
          isPointless: false,
          isDuplicate: false,
        }))
      );

      let workingEntries: ColumnSweepEntry[] = evaluated.map((ev) => ({
        contestantId: `final-shot-${ev.index}`,
        contestantName: `${fin.name} · Shot #${ev.index + 1}`,
        username: fin.username,
        avatarUrl: fin.avatarUrl,
        avatarColor: fin.avatarColor,
        guess: ev.guess,
        matchedAnswerText: ev.isCorrect && ev.matchedAnswer ? ev.matchedAnswer.text : null,
        score: ev.score,
        isCorrect: ev.isCorrect,
        isPointless: ev.isPointless,
        isDuplicate: ev.isDuplicate,
        revealed: false,
        fact: ev.matchedAnswer?.fact,
      }));

      setColumnOverlay({
        active: true,
        title: `The Jackpot Final · ${fin.name}`,
        subtitle: q.title,
        currentDisplayScore: 100,
        targetMinScore: Math.min(...evaluated.map((e) => e.score)),
        status: 'counting',
        holdSecondsLeft: null,
        entries: workingEntries,
      });

      let wonJackpot = false;
      let pointlessHits = 0;
      let lastScore = 100;

      for (let i = 0; i < 3; i++) {
        if (revealRunIdRef.current !== runId) return;
        const ev = evaluated[i];
        setActiveFinalRevealIdx(i);

        // Reset column bar to 100 for each Final shot
        setColumnOverlay((prev) =>
          prev
            ? {
                ...prev,
                currentDisplayScore: 100,
                status: 'counting',
                latestRevealedName: `${fin.name} · Shot #${i + 1}`,
                latestRevealedAnswer: ev.guess,
                latestRevealedScore: undefined,
              }
            : prev
        );
        await sleep(480);
        if (revealRunIdRef.current !== runId) return;

        if (!ev.isCorrect) {
          soundEngine.playWrongAnswer();
          setRedXLabel(
            ev.isDuplicate ? 'ALREADY GIVEN · 100 POINTS' : 'INCORRECT · 100 POINTS'
          );
          setRedXVisible(true);
          workingEntries = workingEntries.map((entry, idx) =>
            idx === i ? { ...entry, revealed: true } : entry
          );
          setColumnOverlay((prev) =>
            prev
              ? {
                  ...prev,
                  currentDisplayScore: 100,
                  status: 'wrong',
                  entries: workingEntries,
                  latestRevealedName: `${fin.name} · Shot #${i + 1}`,
                  latestRevealedAnswer: ev.guess,
                  latestRevealedScore: 100,
                }
              : prev
          );
          await sleep(1000);
          if (revealRunIdRef.current === runId) setRedXVisible(false);
        } else {
          // 60% slower 1-point-at-a-time countdown from 100 -> ev.score
          let current = 100;
          while (current > ev.score) {
            if (revealRunIdRef.current !== runId) return;
            current -= 1;
            setColumnOverlay((prev) =>
              prev ? { ...prev, currentDisplayScore: current } : prev
            );
            if (current % 2 === 0 || current <= 15) {
              soundEngine.playTowerTick(current);
            }
            await sleep(COLUMN_STEP_DELAY_MS);
          }

          if (revealRunIdRef.current !== runId) return;

          workingEntries = workingEntries.map((entry, idx) =>
            idx === i ? { ...entry, revealed: true } : entry
          );

          if (ev.isPointless) {
            wonJackpot = true;
            pointlessHits += 1;
            soundEngine.playPointlessFanfare();
            firePointlessConfetti(true);
            setColumnOverlay((prev) =>
              prev
                ? {
                    ...prev,
                    currentDisplayScore: 0,
                    status: 'pointless',
                    entries: workingEntries,
                    latestRevealedName: `${fin.name} · Shot #${i + 1}`,
                    latestRevealedAnswer: ev.matchedAnswer?.text || ev.guess,
                    latestRevealedScore: 0,
                    latestFact: ev.matchedAnswer?.fact,
                  }
                : prev
            );
          } else {
            soundEngine.playScoreStop(ev.score);
            setColumnOverlay((prev) =>
              prev
                ? {
                    ...prev,
                    currentDisplayScore: ev.score,
                    status: 'holding',
                    entries: workingEntries,
                    latestRevealedName: `${fin.name} · Shot #${i + 1}`,
                    latestRevealedAnswer: ev.matchedAnswer?.text || ev.guess,
                    latestRevealedScore: ev.score,
                    latestFact: ev.matchedAnswer?.fact,
                  }
                : prev
            );
          }
        }

        lastScore = ev.score;
        setFinalSlots((prev) =>
          prev.map((s) =>
            s.index === i
              ? {
                  ...s,
                  revealed: true,
                  matchedAnswerText: ev.matchedAnswer?.text ?? null,
                  score: ev.score,
                  isCorrect: ev.isCorrect,
                  isPointless: ev.isPointless,
                  isDuplicate: ev.isDuplicate,
                }
              : s
          )
        );

        if (wonJackpot) break;
        if (i < 2) await sleep(850);
      }

      if (revealRunIdRef.current !== runId) return;

      // Hold the enlarged column for 5 seconds after the final score, then revert to normal screen
      setColumnOverlay((prev) =>
        prev
          ? {
              ...prev,
              status: wonJackpot ? 'pointless' : lastScore === 100 ? 'wrong' : 'holding',
              holdSecondsLeft: COLUMN_POST_RESULT_HOLD_SECONDS,
            }
          : prev
      );

      for (let sec = COLUMN_POST_RESULT_HOLD_SECONDS; sec >= 1; sec--) {
        if (revealRunIdRef.current !== runId) return;
        setColumnOverlay((prev) => (prev ? { ...prev, holdSecondsLeft: sec } : prev));
        await sleep(1000);
      }

      if (revealRunIdRef.current !== runId) return;

      // Revert back to normal screen
      setColumnOverlay(null);
      setActiveFinalRevealIdx(null);
      setJackpotWon(wonJackpot);
      setPhase('GAME_OVER');

      if (wonJackpot) {
        soundEngine.playJackpotWin();
        firePointlessConfetti(true);
      } else {
        soundEngine.playScoreStop(20);
      }

      const updatedHof = recordHallOfFameResult({
        key: fin.username || fin.name,
        name: fin.name,
        avatarUrl: fin.avatarUrl,
        wonTrophy: true,
        pointlessCount: fin.pointlessCount + pointlessHits,
        jackpotWonAmount: wonJackpot ? jackpotRef.current : 0,
      });
      setHofEntries(updatedHof);

      recordInteractiveWin('pointlessint', fin.username || fin.name, fin.avatarUrl);
      if (fin.username) {
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: fin.username,
          gameId: 'pointlessint',
          pointsEarned: wonJackpot ? jackpotRef.current : 100,
          reason: wonJackpot ? 'Pointless Live Jackpot Win' : 'Pointless Live Show Win',
          avatarUrl: fin.avatarUrl,
        });
      }
      recordDailyPuzzleSolved('pointlessint');
      recordInteractiveRoundCompleted('pointlessint', `show-${Date.now()}`);
    },
    []
  );

  // =========================================================================
  // Simultaneous Multi-Player Column Sweep (Full-Screen / Full-Overlay)
  // - Enlarges column only while in use
  // - Slowed down by 60% (68ms per 1-point step)
  // - Pops each player's profile picture out as the column passes their score
  // - Waits 5 seconds after final score, then reverts back to normal screen
  // =========================================================================
  const runPassRevealSequence = useCallback(async () => {
    const q = currentQuestionRef.current;
    if (!q || phaseRef.current !== 'GUESSING') return;

    const active = contestantsRef.current.filter((c) => !c.eliminated);
    const submittedCount = active.filter((c) => c.hasSubmitted && c.pendingGuess).length;

    // In TikTok LIVE open chat mode, if nobody answered yet during this pass, restart the pass timer smoothly
    if (configRef.current.mode === 'tiktok' && active.length === 0) {
      setTimeLeft(configRef.current.guessTimer);
      setMaxTimer(configRef.current.guessTimer);
      setStatusBanner(
        'No chat answers yet — timer reset! Everyone in TikTok chat type 1 obscure answer!'
      );
      return;
    }

    if (configRef.current.mode === 'tiktok' && submittedCount === 0 && q.kind !== 'HEAD_TO_HEAD') {
      setTimeLeft(configRef.current.guessTimer);
      setMaxTimer(configRef.current.guessTimer);
      setStatusBanner(
        'Waiting for at least 1 chat answer this round — timer reset!'
      );
      return;
    }

    const runId = ++revealRunIdRef.current;
    setPhase('REVEALING');
    setStatusBanner('Time is up — opening the full-screen Pointless Column!');

    const previouslyClaimed = new Set<string>(claimedIdsRef.current);

    // Prepare every active player's submission (bots auto-fill if needed; non-submitting active players score 100)
    const revealQueue = active.map((c) => {
      if (c.hasSubmitted && c.pendingGuess) {
        return {
          contestant: c,
          guess: c.pendingGuess,
          clueId: c.pendingClueId,
        };
      }
      if (c.isBot) {
        const botPick = generateBotGuess(q, previouslyClaimed);
        return {
          contestant: c,
          guess: botPick.guess,
          clueId: botPick.clueId,
        };
      }
      return {
        contestant: c,
        guess: '(No Answer)',
        clueId: undefined,
      };
    });

    // Evaluate all players against previously claimed answers so simultaneous chat answers are scored fairly
    const newlyClaimedAnswers = new Map<
      string,
      { answer: PointlessAnswer; contestant: Contestant }
    >();

    const evaluatedItems = revealQueue.map((item) => {
      if (item.guess === '(No Answer)') {
        return {
          ...item,
          score: 100,
          isCorrect: false,
          isPointless: false,
          isDuplicate: false,
          matchedAnswer: null as PointlessAnswer | null,
        };
      }
      const matchResult = matchPointlessAnswer(item.guess, q.answers, item.clueId);
      const matched = matchResult.answer;
      const isDuplicate = Boolean(matched && previouslyClaimed.has(matched.id));
      const isCorrect = Boolean(matched && !isDuplicate);
      const isPointless = isCorrect && matched!.score === 0;
      const score = isCorrect ? matched!.score : 100;

      if (isCorrect && matched && !newlyClaimedAnswers.has(matched.id)) {
        newlyClaimedAnswers.set(matched.id, {
          answer: matched,
          contestant: item.contestant,
        });
      }

      return {
        ...item,
        score,
        isCorrect,
        isPointless,
        isDuplicate,
        matchedAnswer: matched,
      };
    });

    const targetMinScore =
      evaluatedItems.length > 0
        ? Math.min(...evaluatedItems.map((e) => e.score))
        : 100;

    let workingEntries: ColumnSweepEntry[] = evaluatedItems.map((ev) => ({
      contestantId: ev.contestant.id,
      contestantName: ev.contestant.name,
      username: ev.contestant.username,
      avatarUrl: ev.contestant.avatarUrl,
      avatarColor: ev.contestant.avatarColor,
      guess: ev.guess,
      matchedAnswerText: ev.isCorrect && ev.matchedAnswer ? ev.matchedAnswer.text : null,
      score: ev.score,
      isCorrect: ev.isCorrect,
      isPointless: ev.isPointless,
      isDuplicate: ev.isDuplicate,
      revealed: false,
      fact: ev.matchedAnswer?.fact,
    }));

    const currentRoundLabel =
      q.kind === 'HEAD_TO_HEAD'
        ? `Head-to-Head · Board ${passNumberRef.current}`
        : `Round ${roundNumberRef.current} · ${
            q.kind === 'BOARD' ? 'Board Round' : 'Open Category'
          }`;

    // Open the enlarged full-screen / full-overlay column at 100
    setColumnOverlay({
      active: true,
      title: currentRoundLabel,
      subtitle: q.title,
      currentDisplayScore: 100,
      targetMinScore,
      status: 'counting',
      holdSecondsLeft: null,
      entries: workingEntries,
    });

    await sleep(480);
    if (revealRunIdRef.current !== runId) return;

    // Reveal any 100-point (wrong/duplicate/no-answer) players right at 100
    const wrongEntries = workingEntries.filter((e) => e.score >= 100);
    if (wrongEntries.length > 0) {
      soundEngine.playWrongAnswer();
      workingEntries = workingEntries.map((e) =>
        e.score >= 100 ? { ...e, revealed: true } : e
      );
      const firstWrong = wrongEntries[0];
      const wrongSummaryName =
        wrongEntries.length === 1
          ? firstWrong.contestantName
          : `${firstWrong.contestantName} +${wrongEntries.length - 1}`;

      setColumnOverlay((prev) =>
        prev
          ? {
              ...prev,
              currentDisplayScore: 100,
              status: targetMinScore >= 100 ? 'wrong' : 'counting',
              entries: workingEntries,
              latestRevealedName: wrongSummaryName,
              latestRevealedAnswer: firstWrong.isDuplicate ? 'Duplicate' : 'Incorrect',
              latestRevealedScore: 100,
            }
          : prev
      );

      if (targetMinScore >= 100) {
        setRedXLabel('100 POINTS · NO CORRECT ANSWERS');
        setRedXVisible(true);
        await sleep(900);
        if (revealRunIdRef.current === runId) setRedXVisible(false);
      } else {
        await sleep(360);
      }
    }

    if (revealRunIdRef.current !== runId) return;

    // Sweep 100 -> targetMinScore slowed down by 60% (68ms per 1-point step)
    // Pop each player's profile picture out at the exact moment the column passes their score!
    if (targetMinScore < 100) {
      for (let current = 99; current >= targetMinScore; current--) {
        if (revealRunIdRef.current !== runId) return;

        const hitsAtScore = workingEntries.filter(
          (e) => !e.revealed && e.score === current
        );

        if (hitsAtScore.length > 0) {
          workingEntries = workingEntries.map((e) =>
            e.score === current ? { ...e, revealed: true } : e
          );
          const leadHit = hitsAtScore[0];
          const hitHeadline =
            hitsAtScore.length === 1
              ? leadHit.contestantName
              : `${leadHit.contestantName} +${hitsAtScore.length - 1}`;

          if (current === 0) {
            soundEngine.playPointlessFanfare();
            firePointlessConfetti(false);
            setJackpot((prev) => prev + 250 * hitsAtScore.length);
            for (const hit of hitsAtScore) {
              if (hit.username) {
                creditInteractiveScoreByTikTokHandle({
                  tiktokUsername: hit.username,
                  gameId: 'pointlessint',
                  pointsEarned: 250,
                  reason: 'Pointless (0) answer',
                  avatarUrl: hit.avatarUrl,
                });
              }
            }
          } else {
            soundEngine.playScoreStop(current);
          }

          setColumnOverlay((prev) =>
            prev
              ? {
                  ...prev,
                  currentDisplayScore: current,
                  status: current === 0 ? 'pointless' : 'counting',
                  entries: workingEntries,
                  latestRevealedName: hitHeadline,
                  latestRevealedAnswer: leadHit.matchedAnswerText || leadHit.guess,
                  latestRevealedScore: current,
                  latestFact: leadHit.fact || prev.latestFact,
                }
              : prev
          );

          // Brief pause so viewers clearly see each player's profile picture pop in
          await sleep(current === 0 ? 550 : 220);
        } else {
          setColumnOverlay((prev) =>
            prev ? { ...prev, currentDisplayScore: current } : prev
          );
          if (current % 2 === 0 || current <= 15) {
            soundEngine.playTowerTick(current);
          }
          await sleep(COLUMN_STEP_DELAY_MS);
        }
      }
    }

    if (revealRunIdRef.current !== runId) return;

    // Commit all scores, board reveals, and claimed answers while the column holds for 5 seconds
    const updatedClaimedIds = new Set<string>(previouslyClaimed);
    newlyClaimedAnswers.forEach(({ answer, contestant }, answerId) => {
      updatedClaimedIds.add(answerId);
      if (q.kind === 'OPEN') {
        setClaimedOpenAnswers((prev) => {
          if (prev.some((x) => x.answer.id === answerId)) return prev;
          return [
            ...prev,
            {
              answer,
              contestantName: contestant.name,
              avatarColor: contestant.avatarColor,
            },
          ];
        });
      }
    });
    setClaimedAnswerIds(Array.from(updatedClaimedIds));

    if (q.kind !== 'OPEN' && newlyClaimedAnswers.size > 0) {
      soundEngine.playTileFlip();
      setBoardTiles((prev) =>
        prev.map((tile) => {
          const hit = newlyClaimedAnswers.get(tile.answer.id);
          return hit
            ? {
                ...tile,
                revealed: true,
                claimedByName: hit.contestant.name,
                claimedByColor: hit.contestant.avatarColor,
              }
            : tile;
        })
      );
    }

    const evalMap = new Map(evaluatedItems.map((ev) => [ev.contestant.id, ev]));
    setContestants((prev) => {
      const next = prev.map((c) => {
        const ev = evalMap.get(c.id);
        if (!ev) return c;
        return {
          ...c,
          roundScore: c.roundScore + ev.score,
          totalScore: c.totalScore + ev.score,
          pointlessCount: c.pointlessCount + (ev.isPointless ? 1 : 0),
          passHistory: [
            ...c.passHistory,
            {
              round: roundNumberRef.current,
              pass: passNumberRef.current,
              guess: ev.guess,
              matchedText: ev.matchedAnswer?.text,
              clueText: ev.matchedAnswer?.clue,
              score: ev.score,
              isCorrect: ev.isCorrect,
              isPointless: ev.isPointless,
              isDuplicate: ev.isDuplicate,
            },
          ],
        };
      });
      contestantsRef.current = next;
      return next;
    });

    // Wait 5 seconds after reaching the final score before reverting back to normal screen
    const finalStatus: ColumnOverlayState['status'] =
      targetMinScore === 0
        ? 'pointless'
        : targetMinScore >= 100
          ? 'wrong'
          : 'holding';

    setColumnOverlay((prev) =>
      prev
        ? {
            ...prev,
            currentDisplayScore: targetMinScore,
            status: finalStatus,
            holdSecondsLeft: COLUMN_POST_RESULT_HOLD_SECONDS,
          }
        : prev
    );

    for (let sec = COLUMN_POST_RESULT_HOLD_SECONDS; sec >= 1; sec--) {
      if (revealRunIdRef.current !== runId) return;
      setColumnOverlay((prev) => (prev ? { ...prev, holdSecondsLeft: sec } : prev));
      await sleep(1000);
    }

    if (revealRunIdRef.current !== runId) return;

    // Revert back to the normal Question + Scoreboard screen!
    setColumnOverlay(null);

    // Multi-Player Head-to-Head Scoring Logic (Strictly 3 boards; best/lowest total points wins)
    if (q.kind === 'HEAD_TO_HEAD') {
      setBoardTiles((prev) =>
        prev.map((t) => (t.revealed ? t : { ...t, revealed: true, missedReveal: true }))
      );

      const activeH2H = contestantsRef.current.filter((c) => !c.eliminated);
      if (activeH2H.length >= 2) {
        const boardScored = activeH2H.map((c) => ({
          contestant: c,
          boardScore: evalMap.get(c.id)?.score ?? 100,
        }));
        const minBoardScore = Math.min(...boardScored.map((item) => item.boardScore));
        const boardWinners =
          minBoardScore < 100
            ? boardScored.filter((item) => item.boardScore === minBoardScore)
            : [];

        if (boardWinners.length > 0) {
          const winnerIds = new Set(boardWinners.map((w) => w.contestant.id));
          setContestants((prev) => {
            const next = prev.map((c) =>
              winnerIds.has(c.id) ? { ...c, h2hWins: c.h2hWins + 1 } : c
            );
            contestantsRef.current = next;
            return next;
          });
        }

        const boardNum = Math.min(passNumberRef.current, 3);
        if (boardNum >= 3) {
          const rankedAfter3 = [...contestantsRef.current.filter((c) => !c.eliminated)].sort(
            (a, b) =>
              a.roundScore - b.roundScore ||
              b.h2hWins - a.h2hWins ||
              a.totalScore - b.totalScore ||
              b.pointlessCount - a.pointlessCount
          );
          const leader = rankedAfter3[0];
          setH2hWinnerNote(
            leader
              ? `Board 3/3 Complete! ${leader.name} leads Head-to-Head with ${leader.roundScore} pts and goes through to the Grand Final!`
              : 'All 3 Head-to-Head boards complete!'
          );
        } else if (boardWinners.length === 1) {
          setH2hWinnerNote(
            `${boardWinners[0].contestant.name} wins Board ${boardNum}/3 with ${minBoardScore} pts!`
          );
        } else if (boardWinners.length > 1) {
          const names = boardWinners.map((w) => w.contestant.name).join(' & ');
          setH2hWinnerNote(
            `Board ${boardNum}/3 tie: ${names} (${minBoardScore} pts each)!`
          );
        } else {
          setH2hWinnerNote(
            `Board ${boardNum}/3 complete — no correct answers on this board.`
          );
        }
      }

      setPhase('H2H_RESULT');
      return;
    }

    // Standard Rounds (OPEN / BOARD): 1 guess per player per round -> Round Complete
    if (q.kind === 'BOARD') {
      setBoardTiles((prev) =>
        prev.map((t) => (t.revealed ? t : { ...t, revealed: true, missedReveal: true }))
      );
    }
    setPhase('PASS_SUMMARY');
    setStatusBanner(
      'Round Complete! Check the Pointless (0) answers before elimination.'
    );
  }, []);

  // =========================================================================
  // Advance After Round Summary / Elimination / Head-to-Head Result
  // =========================================================================
  const handleAdvanceAfterPass = useCallback(() => {
    const q = currentQuestionRef.current;
    if (!q) return;

    const active = contestantsRef.current.filter((c) => !c.eliminated);
    if (active.length <= 1) {
      if (active[0]) startFinalRound(active[0].id, usedQuestionIds);
      return;
    }

    // Quick 2-Round Show: #1 lowest scorer goes straight to Grand Final
    if (configRef.current.format === 'quick') {
      const sortedLowestFirst = [...active].sort(
        (a, b) => a.roundScore - b.roundScore || a.totalScore - b.totalScore
      );
      const winner = sortedLowestFirst[0];
      const others = sortedLowestFirst.slice(1).reverse();
      setContestants((prev) => {
        const next = prev.map((c) =>
          c.id !== winner.id && !c.eliminated
            ? { ...c, eliminated: true, eliminatedRound: roundNumber }
            : c
        );
        contestantsRef.current = next;
        return next;
      });
      setLastEliminated(others);
      setPhase('ELIMINATION');
      return;
    }

    // Full 4-Round Show with unlimited chat players:
    // - After Round 1 (Open): trim highest scorers (keep ~65%, up to 10 players)
    // - After Round 2 (Open, matching Round 1): advance multiple top players (up to 6) into 3-Board Head-to-Head!
    const sortedLowestFirst = [...active].sort(
      (a, b) => a.roundScore - b.roundScore || a.totalScore - b.totalScore
    );

    const targetSurvivorCount =
      roundNumber === 1
        ? active.length <= 4
          ? Math.max(2, active.length - 1)
          : Math.min(10, Math.max(4, Math.ceil(active.length * 0.65)))
        : active.length <= 3
          ? Math.max(2, active.length - 1)
          : Math.min(6, Math.max(3, Math.ceil(active.length * 0.6)));

    const survivorsIds = new Set(
      sortedLowestFirst.slice(0, targetSurvivorCount).map((c) => c.id)
    );
    const eliminatedList = sortedLowestFirst
      .slice(targetSurvivorCount)
      .reverse(); // highest score first for spotlight

    if (eliminatedList.length === 0) {
      if (roundNumber >= 2) {
        startRound(3, 1, 'HEAD_TO_HEAD', usedQuestionIds, false);
      } else {
        startRound(2, 1, 'OPEN', usedQuestionIds, false);
      }
      return;
    }

    setContestants((prev) => {
      const next = prev.map((c) =>
        !c.eliminated && !survivorsIds.has(c.id)
          ? { ...c, eliminated: true, eliminatedRound: roundNumber }
          : c
      );
      contestantsRef.current = next;
      return next;
    });
    setLastEliminated(eliminatedList);
    setPhase('ELIMINATION');
  }, [roundNumber, startFinalRound, startRound, usedQuestionIds]);

  const handleContinueAfterElimination = useCallback(() => {
    const survivors = contestantsRef.current.filter((c) => !c.eliminated);
    if (survivors.length <= 1) {
      if (survivors[0]) {
        startFinalRound(survivors[0].id, usedQuestionIds);
      }
      return;
    }
    if (roundNumber >= 2) {
      // Multi-player Head-to-Head across 3 boards
      startRound(3, 1, 'HEAD_TO_HEAD', usedQuestionIds, false);
      return;
    }
    // Round 2 matches Round 1 (Open Category)
    startRound(2, 1, 'OPEN', usedQuestionIds, false);
  }, [roundNumber, startFinalRound, startRound, usedQuestionIds]);

  const handleContinueAfterH2H = useCallback(() => {
    const active = contestantsRef.current.filter((c) => !c.eliminated);
    if (active.length <= 1) {
      if (active[0]) startFinalRound(active[0].id, usedQuestionIds);
      return;
    }

    // Strictly 3 Head-to-Head boards: after Board 3, best points (lowest 3-board score) player goes to Grand Final
    if (passNumber >= 3) {
      const ranked = [...active].sort(
        (a, b) =>
          a.roundScore - b.roundScore ||
          b.h2hWins - a.h2hWins ||
          a.totalScore - b.totalScore ||
          b.pointlessCount - a.pointlessCount
      );
      const champ = ranked[0];
      const eliminatedH2H = ranked.slice(1).reverse();

      setContestants((prev) => {
        const next = prev.map((c) =>
          c.id !== champ.id && !c.eliminated
            ? { ...c, eliminated: true, eliminatedRound: 3 }
            : c
        );
        contestantsRef.current = next;
        return next;
      });
      setLastEliminated(eliminatedH2H);
      setPhase('ELIMINATION');
      return;
    }

    startRound(3, passNumber + 1, 'HEAD_TO_HEAD', usedQuestionIds, false);
  }, [passNumber, startFinalRound, startRound, usedQuestionIds]);

  // =========================================================================
  // Start a Brand New Show
  // =========================================================================
  const handleStartShow = useCallback(
    (forceAutoPlay?: boolean) => {
      const allowed = tryConsumeOrCheckNextRound('pointlessint');
      if (!allowed) {
        setStatusBanner(
          'Daily free play limit reached! Enter a streamer key or sign in to continue.'
        );
        return;
      }

      if (typeof forceAutoPlay === 'boolean') {
        setAutoPlay(forceAutoPlay);
        try {
          window.localStorage.setItem(
            'pointlessint_autoplay_v1',
            forceAutoPlay ? '1' : '0'
          );
        } catch {
          // ignore
        }
      }

      revealRunIdRef.current += 1;

      // TikTok LIVE mode starts completely open: EVERY viewer in chat joins dynamically!
      // Solo vs Bots mode seeds 1 human + 5 AI studio pairs.
      const initialContestants: Contestant[] =
        config.mode === 'tiktok'
          ? []
          : createSimulatedContestants(config.humanName);

      contestantsRef.current = initialContestants;
      setContestants(initialContestants);
      setUsedQuestionIds([]);
      setRoundNumber(1);
      setPassNumber(1);
      setCurrentQuestion(null);
      setBoardTiles([]);
      setClaimedOpenAnswers([]);
      setClaimedAnswerIds([]);
      setSelectedClueId(null);
      setTimeLeft(config.guessTimer);
      setMaxTimer(config.guessTimer);
      setJackpot(config.startingJackpot);
      setFinalistId(null);
      setJackpotWon(false);
      setLastEliminated([]);
      setH2hWinnerNote(null);
      setColumnOverlay(null);
      setStatusBanner('Get ready — Round 1 begins right after the synopsis!');
      phaseRef.current = 'INTRO_SYNOPSIS';
      setPhase('INTRO_SYNOPSIS');
    },
    [config]
  );

  const handleConfirmStartFromSynopsis = useCallback(() => {
    if (phaseRef.current !== 'INTRO_SYNOPSIS') return;
    setSynopsisSecondsLeft(null);
    startRound(1, 1, 'OPEN', [], false);
  }, [startRound]);

  // =========================================================================
  // Incoming TikTok Chat Message Processor (Unlimited Chat Participation!)
  // =========================================================================
  const processIncomingTikTokChat = useCallback(
    (evt: IncomingTikTokChatEvent) => {
      const comment = String(evt.comment || '').trim();
      if (!comment) return;
      // Ignore any message preceded by a punctuation mark — do NOT count towards the player's guess!
      if (startsWithPunctuation(comment)) return;

      const username = String(evt.username || evt.nickname || '')
        .trim()
        .replace(/^@+/, '');
      const displayName = String(evt.nickname || username || 'Viewer').trim();
      if (!username && !displayName) return;

      if (
        !chatDedupeRef.current.shouldProcess('chat', {
          uniqueId: username,
          comment,
          timestamp: Date.now(),
        })
      ) {
        return;
      }

      if (evt.avatarUrl && username) {
        captureLiveTikTokPlayerAvatar(username, evt.avatarUrl);
      }

      // FINAL GUESSING: Strictly accept the finalist player's first 3 answers
      if (phaseRef.current === 'FINAL_GUESSING') {
        if (finalRevealTriggeredRef.current || tiktokFinalBufferRef.current.length >= 3) {
          return;
        }
        const fin = contestantsRef.current.find((c) => c.id === finalistIdRef.current);
        if (!fin) return;

        const lowerUser = (username || displayName).toLowerCase();
        const lowerDisplay = displayName.toLowerCase();
        const isFinalistSender = Boolean(
          (fin.username && fin.username.toLowerCase() === lowerUser) ||
            fin.name.toLowerCase() === lowerDisplay ||
            fin.name.toLowerCase() === lowerUser
        );
        // Only accept answers from the finalist player (ignore other viewers in chat)
        if (fin.isTikTok && !isFinalistSender) return;

        if (comment.length > 60) return;

        const nextBuf = [...tiktokFinalBufferRef.current, comment].slice(0, 3);
        tiktokFinalBufferRef.current = nextBuf;
        setFinalSlots((prev) =>
          prev.map((s, idx) => (idx < nextBuf.length ? { ...s, guess: nextBuf[idx] } : s))
        );
        if (nextBuf.length >= 3) {
          finalRevealTriggeredRef.current = true;
          const lockedThree: [string, string, string] = [
            nextBuf[0],
            nextBuf[1],
            nextBuf[2],
          ];
          window.setTimeout(() => {
            if (phaseRef.current === 'FINAL_GUESSING') {
              void runFinalRevealSequence(lockedThree);
            }
          }, 480);
        }
        return;
      }

      // MAIN / BOARD / HEAD-TO-HEAD GUESSING — Everyone in chat gets strictly 1 guess per round!
      if (phaseRef.current !== 'GUESSING') return;
      if (configRef.current.mode !== 'tiktok' && !isLiveConnected) return;

      if (comment.length > 64) return;

      const lowerUser = (username || displayName).toLowerCase();
      // Hard per-round lock: each player only gets ONE guess per round
      if (submittedRoundKeysRef.current.has(lowerUser)) return;

      const qKind = currentQuestionRef.current?.kind;

      setContestants((prev) => {
        const existingIdx = prev.findIndex(
          (c) =>
            c.username?.toLowerCase() === lowerUser ||
            c.name.toLowerCase() === displayName.toLowerCase()
        );

        // Existing player updating their single submission for this round
        if (existingIdx !== -1) {
          const existing = prev[existingIdx];
          if (existing.eliminated || existing.hasSubmitted) return prev;
          submittedRoundKeysRef.current.add(lowerUser);
          const updated = prev.map((c, idx) =>
            idx === existingIdx
              ? {
                  ...c,
                  avatarUrl: evt.avatarUrl || c.avatarUrl,
                  pendingGuess: comment,
                  hasSubmitted: true,
                }
              : c
          );
          contestantsRef.current = updated;
          return updated;
        }

        // During Head-to-Head with 2 finalists already locked, only the 2 finalists answer
        if (qKind === 'HEAD_TO_HEAD' && prev.filter((c) => !c.eliminated).length >= 2) {
          return prev;
        }

        // Brand-new chat player dynamically joins the scoreboard (no seat cap!)
        submittedRoundKeysRef.current.add(lowerUser);
        const newPlayer: Contestant = {
          id: `tt-${lowerUser}-${Date.now()}`,
          name: displayName,
          username: username || displayName,
          avatarUrl: evt.avatarUrl,
          avatarColor: pickAvatarColor(prev.length),
          isHuman: false,
          isBot: false,
          isTikTok: true,
          eliminated: false,
          roundScore: 0,
          totalScore: 0,
          pointlessCount: 0,
          h2hWins: 0,
          pendingGuess: comment,
          hasSubmitted: true,
          passHistory: [],
        };

        const next = [...prev, newPlayer];
        contestantsRef.current = next;
        return next;
      });
    },
    [isLiveConnected, runFinalRevealSequence]
  );

  // =========================================================================
  // Resilient TikTok LIVE Bridge Subscription (with auto-connect support)
  // =========================================================================
  const processChatRef = useRef(processIncomingTikTokChat);
  useEffect(() => {
    processChatRef.current = processIncomingTikTokChat;
  }, [processIncomingTikTokChat]);

  useEffect(() => {
    if (isOverlay) return;

    const detach = attachResilientChatListeners({
      gameId: 'pointlessint',
      onChat: (data) => {
        processChatRef.current({
          type: 'chat',
          username: data.uniqueId || data.username || '',
          nickname: data.nickname || data.uniqueId || 'Viewer',
          comment: data.comment || '',
          avatarUrl: data.profilePictureUrl || data.avatarUrl,
        });
      },
      onStatus: (status) => {
        setIsLiveConnected(Boolean(status.connected));
        setIsLiveConnecting(Boolean(status.reconnecting));
        if (status.error) setLiveError(status.error);
        else if (status.connected) setLiveError(null);
        if (status.username) {
          setLiveHandle(status.username.replace(/^@+/, ''));
        }
      },
    });

    (window as unknown as Record<string, unknown>).onTikTokChatMessage = (
      msg: IncomingTikTokChatEvent
    ) => {
      processChatRef.current(msg);
    };

    return () => {
      detach();
    };
  }, [isOverlay]);

  const handleConnectLive = useCallback(() => {
    const cleaned = liveHandle.trim().replace(/^@+/, '');
    if (!cleaned) return;
    try {
      window.localStorage.setItem('mp_last_tiktok_handle', cleaned);
    } catch {
      // ignore
    }
    setLiveError(null);
    setIsLiveConnecting(true);
    touchActiveInteractiveStreamerSession();
    triggerResilientConnect(null, {
      username: cleaned,
      sessionId: liveSessionId,
      gameId: 'pointlessint',
    });
  }, [liveHandle, liveSessionId]);

  const handleDisconnectLive = useCallback(() => {
    void liveChatBridge.disconnectStream('pointlessint', liveSessionId);
    setIsLiveConnected(false);
    setIsLiveConnecting(false);
  }, [liveSessionId]);

  const handleReconnectLive = useCallback(() => {
    const cleaned = liveHandle.trim().replace(/^@+/, '');
    if (!cleaned) return;
    setIsLiveConnecting(true);
    forceReconnectBridge(null, {
      username: cleaned,
      sessionId: liveSessionId,
      gameId: 'pointlessint',
    });
  }, [liveHandle, liveSessionId]);

  // Local TikFinity WS Connect / Disconnect
  const handleConnectWs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsStatus('CONNECTING');
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onopen = () => setWsStatus('CONNECTED');
      ws.onclose = () => setWsStatus('DISCONNECTED');
      ws.onerror = () => setWsStatus('DISCONNECTED');
      ws.onmessage = (event) => {
        const parsed = parseIncomingTikFinityMessage(event.data);
        if (parsed) processChatRef.current(parsed);
      };
    } catch {
      setWsStatus('DISCONNECTED');
    }
  }, [wsUrl]);

  const handleDisconnectWs = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setWsStatus('DISCONNECTED');
  }, []);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  // =========================================================================
  // Countdown Timer (GUESSING & FINAL_GUESSING)
  // =========================================================================
  useEffect(() => {
    if (phase !== 'GUESSING' && phase !== 'FINAL_GUESSING') return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        if (prev <= 6) {
          soundEngine.playCountdownTick(prev <= 4);
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase]);

  // Trigger Column Reveal when timer reaches 0
  useEffect(() => {
    if (timeLeft !== 0) return;
    if (phase === 'GUESSING') {
      runPassRevealSequence();
    } else if (phase === 'FINAL_GUESSING') {
      const q = currentQuestionRef.current;
      const fin = contestantsRef.current.find((c) => c.id === finalistIdRef.current);
      if (q && fin?.isBot) {
        const picked: string[] = [];
        const used = new Set<string>();
        for (let i = 0; i < 3; i++) {
          const g = generateBotGuess(q, used);
          picked.push(g.guess);
          if (g.clueId) used.add(g.clueId);
        }
        runFinalRevealSequence([picked[0] || '', picked[1] || '', picked[2] || '']);
      } else {
        const buf = tiktokFinalBufferRef.current;
        runFinalRevealSequence([buf[0] || '', buf[1] || '', buf[2] || '']);
      }
    }
  }, [phase, runFinalRevealSequence, runPassRevealSequence, timeLeft]);

  // =========================================================================
  // Bot AI Submission Engine (Solo vs Bots mode only)
  // =========================================================================
  useEffect(() => {
    if (phase !== 'GUESSING' || !currentQuestion) return;

    const bots = contestantsRef.current.filter((c) => !c.eliminated && c.isBot);
    if (bots.length === 0) return;

    const timeouts: number[] = [];
    const botPickedIds = new Set<string>(claimedIdsRef.current);

    bots.forEach((bot, idx) => {
      const delay = 1600 + idx * 1100 + Math.floor(Math.random() * 1400);
      const t = window.setTimeout(() => {
        if (phaseRef.current !== 'GUESSING') return;
        const latestBot = contestantsRef.current.find((c) => c.id === bot.id);
        if (!latestBot || !latestBot.isBot || latestBot.hasSubmitted) return;
        const pick = generateBotGuess(currentQuestion, botPickedIds);
        if (pick.clueId) botPickedIds.add(pick.clueId);
        registerContestantGuess(bot.id, pick.guess, pick.clueId);
      }, delay);
      timeouts.push(t);
    });

    return () => {
      timeouts.forEach((t) => window.clearTimeout(t));
    };
  }, [currentQuestion, passNumber, phase, registerContestantGuess, roundNumber]);

  // Auto-trigger reveal early once all fixed players lock in (Solo vs Bots, or H2H when both finalists answered)
  useEffect(() => {
    if (phase !== 'GUESSING') return;
    const isFixedRoster =
      config.mode === 'simulated' || currentQuestion?.kind === 'HEAD_TO_HEAD';
    if (!isFixedRoster) return;

    const active = contestants.filter((c) => !c.eliminated);
    if (active.length === 0) return;
    if (currentQuestion?.kind === 'HEAD_TO_HEAD' && active.length < 2) return;

    if (active.every((c) => c.hasSubmitted)) {
      const t = window.setTimeout(() => {
        if (phaseRef.current === 'GUESSING') {
          runPassRevealSequence();
        }
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [config.mode, contestants, currentQuestion?.kind, phase, runPassRevealSequence]);

  // If Finalist is a Bot, auto-submit 3 answers in the Final
  useEffect(() => {
    if (phase === 'FINAL_GUESSING' && finalist?.isBot && currentQuestion) {
      const t = window.setTimeout(() => {
        const used = new Set<string>();
        const picks: [string, string, string] = ['', '', ''];
        for (let i = 0; i < 3; i++) {
          const g = generateBotGuess(currentQuestion, used);
          picks[i] = g.guess;
          const matched = currentQuestion.answers.find(
            (a) => a.text.toLowerCase() === g.guess.toLowerCase()
          );
          if (matched) used.add(matched.id);
        }
        runFinalRevealSequence(picks);
      }, 3000);
      return () => window.clearTimeout(t);
    }
  }, [currentQuestion, finalist?.isBot, phase, runFinalRevealSequence]);

  // Pre-Game Synopsis Auto-Start Countdown when Auto-Play is active
  useEffect(() => {
    if (phase !== 'INTRO_SYNOPSIS') {
      setSynopsisSecondsLeft(null);
      return;
    }
    if (!autoPlay) {
      setSynopsisSecondsLeft(null);
      return;
    }
    let remaining = 10;
    setSynopsisSecondsLeft(remaining);
    const intervalId = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setSynopsisSecondsLeft(null);
        handleConfirmStartFromSynopsis();
      } else {
        setSynopsisSecondsLeft(remaining);
      }
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [autoPlay, handleConfirmStartFromSynopsis, phase]);

  // Auto-Play Progression Between Phases
  useEffect(() => {
    if (!autoPlay) return;
    if (phase === 'PASS_SUMMARY') {
      const t = window.setTimeout(handleAdvanceAfterPass, 3400);
      return () => window.clearTimeout(t);
    }
    if (phase === 'ELIMINATION') {
      const t = window.setTimeout(handleContinueAfterElimination, 3600);
      return () => window.clearTimeout(t);
    }
    if (phase === 'H2H_RESULT') {
      const t = window.setTimeout(handleContinueAfterH2H, 3400);
      return () => window.clearTimeout(t);
    }
    if (phase === 'GAME_OVER') {
      const t = window.setTimeout(() => handleStartShow(true), 8000);
      return () => window.clearTimeout(t);
    }
  }, [
    autoPlay,
    handleAdvanceAfterPass,
    handleContinueAfterElimination,
    handleContinueAfterH2H,
    handleStartShow,
    phase,
  ]);

  // =========================================================================
  // Human Input & Studio Controls Callbacks
  // =========================================================================
  const handleHumanSubmit = useCallback(
    (guess: string) => {
      const human = contestantsRef.current.find((c) => c.isHuman);
      if (!human) return;
      registerContestantGuess(human.id, guess, selectedClueId ?? undefined);
      setSelectedClueId(null);
    },
    [registerContestantGuess, selectedClueId]
  );

  const handleAdjustGuessTimer = useCallback((nextSeconds: number) => {
    const clamped = Math.max(30, Math.min(120, Math.round(nextSeconds)));
    const prevTimer = configRef.current.guessTimer;
    const delta = clamped - prevTimer;
    if (delta === 0) return;

    setConfig((prev) => ({ ...prev, guessTimer: clamped }));
    if (phaseRef.current === 'GUESSING') {
      setMaxTimer(clamped);
      setTimeLeft((prev) => Math.max(5, Math.min(clamped, prev + delta)));
    } else if (phaseRef.current === 'INTRO_SYNOPSIS') {
      setMaxTimer(clamped);
      setTimeLeft(clamped);
    }
  }, []);

  const handleHostDrawerChangeConfig = useCallback(
    (next: GameConfig) => {
      const clampedTimer = Math.max(30, Math.min(120, Math.round(next.guessTimer)));
      const prevTimer = configRef.current.guessTimer;
      const delta = clampedTimer - prevTimer;
      setConfig({ ...next, guessTimer: clampedTimer });
      if (delta !== 0) {
        if (phaseRef.current === 'GUESSING') {
          setMaxTimer(clampedTimer);
          setTimeLeft((prev) => Math.max(5, Math.min(clampedTimer, prev + delta)));
        } else if (phaseRef.current === 'INTRO_SYNOPSIS') {
          setMaxTimer(clampedTimer);
          setTimeLeft(clampedTimer);
        }
      }
    },
    []
  );

  const handleHostRevealTile = useCallback((answerId: string) => {
    soundEngine.playTileFlip();
    setBoardTiles((prev) =>
      prev.map((t) =>
        t.answer.id === answerId ? { ...t, revealed: true, missedReveal: true } : t
      )
    );
  }, []);

  const handleLoadCustomQuestion = useCallback((customQ: PointlessQuestion) => {
    revealRunIdRef.current += 1;
    submittedRoundKeysRef.current = new Set();
    setCurrentQuestion(customQ);
    setBoardTiles(makeBoardTiles(customQ));
    setClaimedOpenAnswers([]);
    setClaimedAnswerIds([]);
    setColumnOverlay(null);
    setPassNumber(1);
    setTimeLeft(configRef.current.guessTimer);
    setMaxTimer(configRef.current.guessTimer);
    setPhase('GUESSING');
    setContestants((prev) => {
      const next = prev.map((c) => ({
        ...c,
        pendingGuess: undefined,
        pendingClueId: undefined,
        hasSubmitted: false,
      }));
      contestantsRef.current = next;
      return next;
    });
    setStatusBanner(`Loaded Custom Round: ${customQ.title}`);
  }, []);

  // =========================================================================
  // Synced LIVE Studio Overlay Snapshot (715 × 760 / 1430 × 1520)
  // =========================================================================
  const overlaySnapshot: PointlessOverlaySnapshot = useMemo(
    () => ({
      phase,
      mode: config.mode,
      roundNumber,
      roundLabel,
      passNumber,
      timeLeft,
      maxTimer,
      jackpot,
      jackpotWon,
      isLiveConnected,
      liveHandle,
      questionKind: currentQuestion?.kind ?? null,
      category: currentQuestion?.category ?? '',
      title: currentQuestion?.title ?? '',
      prompt: currentQuestion?.prompt ?? '',
      surveyLine: currentQuestion?.surveyLine ?? '',
      boardTiles: boardTiles.map((t) => ({
        id: t.answer.id,
        clue: t.answer.clue || t.answer.text,
        clueHint: t.answer.clueHint,
        text: t.answer.text,
        score: t.answer.score,
        revealed: t.revealed,
        claimedByName: t.claimedByName,
        claimedByColor: t.claimedByColor,
      })),
      claimedOpenAnswers: claimedOpenAnswers.map((item) => ({
        id: item.answer.id,
        text: item.answer.text,
        score: item.answer.score,
        contestantName: item.contestantName,
        avatarColor: item.avatarColor,
      })),
      contestants: contestants.map((c) => ({
        id: c.id,
        name: c.name,
        username: c.username,
        avatarUrl: c.avatarUrl,
        avatarColor: c.avatarColor,
        eliminated: c.eliminated,
        eliminatedRound: c.eliminatedRound,
        roundScore: c.roundScore,
        totalScore: c.totalScore,
        h2hWins: c.h2hWins,
        hasSubmitted: c.hasSubmitted,
        pointlessCount: c.pointlessCount,
      })),
      lastEliminated: lastEliminated.map((c) => ({
        id: c.id,
        name: c.name,
        username: c.username,
        avatarUrl: c.avatarUrl,
        avatarColor: c.avatarColor,
        roundScore: c.roundScore,
        totalScore: c.totalScore,
      })),
      finalistName: finalist?.name ?? null,
      finalSlots,
      columnOverlay,
      redXVisible,
      redXLabel,
      synopsisSecondsLeft,
      hofTop3: persistentHof.slice(0, 3),
    }),
    [
      boardTiles,
      claimedOpenAnswers,
      columnOverlay,
      config.mode,
      contestants,
      currentQuestion?.category,
      currentQuestion?.kind,
      currentQuestion?.prompt,
      currentQuestion?.surveyLine,
      currentQuestion?.title,
      finalSlots,
      finalist?.name,
      isLiveConnected,
      jackpot,
      jackpotWon,
      lastEliminated,
      liveHandle,
      maxTimer,
      passNumber,
      persistentHof,
      phase,
      redXLabel,
      redXVisible,
      roundLabel,
      roundNumber,
      synopsisSecondsLeft,
      timeLeft,
    ]
  );

  const [syncedOverlaySnapshot, setSyncedOverlaySnapshot] =
    useState<PointlessOverlaySnapshot | null>(null);

  useOverlaySync<PointlessOverlaySnapshot>({
    gameId: 'pointlessint',
    streamer: overlayConfig.streamer || activeStreamerSession?.username || liveHandle,
    channel: overlayConfig.channel,
    isOverlay,
    localState: overlaySnapshot,
    onSyncedState: setSyncedOverlaySnapshot,
  });

  // =========================================================================
  // Render LIVE Studio Overlay Route (?overlay=1 or /overlay)
  // =========================================================================
  if (isOverlay) {
    return (
      <OverlayStage
        snapshot={syncedOverlaySnapshot || overlaySnapshot}
        isTransparent={overlayConfig.bg === 'transparent'}
      />
    );
  }

  // =========================================================================
  // Render Setup / Lobby Screen
  // =========================================================================
  if (phase === 'SETUP') {
    return (
      <>
        <SetupScreen
          config={config}
          onChangeConfig={setConfig}
          onStartShow={() => handleStartShow()}
          onStartAutomatedShow={() => handleStartShow(true)}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          liveHandle={liveHandle}
          onChangeLiveHandle={setLiveHandle}
          isLiveConnected={isLiveConnected}
          isLiveConnecting={isLiveConnecting}
          liveError={liveError}
          onConnectLive={handleConnectLive}
          onDisconnectLive={handleDisconnectLive}
          memberLabel={memberLabel}
          onOpenAuth={() => setAuthModalOpen(true)}
          dailyStreak={dailyStreak}
          streamerHandle={activeStreamerSession?.username || liveHandle}
          autoPlay={autoPlay}
          onToggleAutoPlay={toggleAutoPlay}
        />
        <UnifiedAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          user={currentUser}
        />
      </>
    );
  }

  // =========================================================================
  // Render Active Missing Piece Studio Game Stage
  // Normal screen: ONLY Question Board + Scoreboard (Column hidden until active!)
  // =========================================================================
  const selectedClue = selectedClueId
    ? currentQuestion?.answers.find((a) => a.id === selectedClueId) ?? null
    : null;
  const requiresClueSelection =
    currentQuestion?.kind === 'BOARD' || currentQuestion?.kind === 'HEAD_TO_HEAD';
  const isFinalistInteractive =
    config.mode === 'tiktok' || Boolean(finalist && !finalist.isBot);
  const timerPct = maxTimer > 0 ? Math.max(0, Math.min(100, (timeLeft / maxTimer) * 100)) : 0;
  const isUrgent =
    (phase === 'GUESSING' || phase === 'FINAL_GUESSING') && timeLeft <= 5 && timeLeft > 0;
  const survivors = contestants.filter((c) => !c.eliminated);

  return (
    <div
      className={`pointless-root min-h-screen ${
        darkMode ? 'pl-stage-dark' : 'pl-stage-light'
      } flex flex-col`}
    >
      {/* Top Broadcast Control Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode
            ? 'bg-[#140423]/92 border-[#F6C915]/25 text-white'
            : 'bg-white/92 border-[#D8C5EC] text-[#220636]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
          {/* Left: Back + Brand + Round */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/interactive-games"
              className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/30 text-[#FFE47A] hover:bg-[#3B1061]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              title="Back to Interactive Games"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-9 h-9 rounded-xl object-contain bg-[#2B0944] p-1 border border-[#F6C915]/50 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="font-pl-display text-base sm:text-lg font-bold uppercase tracking-wider truncate">
                POINTLESS <span className="text-[#F6C915]">LIVE</span>
              </div>
              <div
                className={`text-[10px] font-semibold truncate ${
                  darkMode ? 'text-[#C8B2DE]' : 'text-[#6A458C]'
                }`}
              >
                {roundLabel}
              </div>
            </div>
          </div>

          {/* Center: Jackpot + Timer + TikTok Status */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B0944] border border-[#F6C915]/45 text-white">
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span className="font-pl-mono text-sm font-extrabold text-[#F6C915] tabular-nums">
                £{jackpot.toLocaleString()}
              </span>
            </div>

            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-pl-mono text-sm font-extrabold tabular-nums ${
                isUrgent
                  ? 'bg-red-950/85 border-red-400 text-red-200 animate-pulse'
                  : 'bg-[#2B0944] border-[#F6C915]/45 text-[#FFE47A]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{String(timeLeft).padStart(2, '0')}s</span>
            </div>

            {isLiveConnected && (
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-400/50 text-emerald-300 text-xs font-bold">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>@{liveHandle}</span>
              </span>
            )}
          </div>

          {/* Right: Overlay + Auto-Play + Controls Drawer + Audio/Theme/Account */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden lg:block">
              <DailyStreakBadge
                streak={dailyStreak.streak}
                solvedToday={dailyStreak.solvedToday}
              />
            </div>

            <LiveOverlayButton
              gameTitle="Pointless Live"
              gameSlug="pointless"
              recommendedSize="715 × 760 or 1430 × 1520"
              streamerHandle={activeStreamerSession?.username || liveHandle}
              label="LIVE Overlay"
            />

            <button
              type="button"
              onClick={toggleAutoPlay}
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                autoPlay
                  ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300'
                  : darkMode
                    ? 'bg-[#2B0944] border-[#F6C915]/25 text-[#D5BEEB] hover:bg-[#3B1061]'
                    : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              title="Toggle Autonomous Auto-Play"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{autoPlay ? 'Auto ON' : 'Auto'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHostDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] text-[#220636] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Controls</span>
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/25 text-[#FFE47A]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              aria-label="Toggle Sound"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/25 text-[#FFE47A]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              aria-label="Toggle Theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#F6C915]/25 text-[#FFE47A]'
                  : 'bg-[#F6EEFD] border-[#D8C5EC] text-[#2B0944]'
              }`}
              title={memberLabel}
              aria-label="Account Profile"
            >
              <UserProfileIcon user={currentUser} className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Thin Timer Progress Bar */}
        <div className="w-full h-1 bg-black/35">
          <div
            className={`h-full transition-all duration-700 ease-linear ${
              isUrgent
                ? 'bg-red-500'
                : 'bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-[#FFE47A]'
            }`}
            style={{
              width:
                phase === 'GUESSING' || phase === 'FINAL_GUESSING'
                  ? `${timerPct}%`
                  : '0%',
            }}
          />
        </div>
      </header>

      {/* Stage Status & Action Banner */}
      <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 pt-4">
        <div
          className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
            darkMode
              ? 'bg-[#1D0632]/90 border-[#F6C915]/30 text-white'
              : 'bg-white/95 border-[#D8C5EC] text-[#220636]'
          }`}
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold min-w-0">
            <Sparkles className="w-4 h-4 text-[#F6C915] shrink-0" />
            <span className="truncate">
              {h2hWinnerNote || statusBanner || 'Lowest score wins — 0 is Pointless!'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(phase === 'GUESSING' || phase === 'FINAL_GUESSING') && (
              <button
                type="button"
                onClick={() => {
                  if (phase === 'GUESSING') {
                    runPassRevealSequence();
                  } else {
                    const buf = tiktokFinalBufferRef.current;
                    runFinalRevealSequence([buf[0] || '', buf[1] || '', buf[2] || '']);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] text-[#220636] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Reveal Column Now</span>
              </button>
            )}

            {phase === 'PASS_SUMMARY' && (
              <button
                type="button"
                onClick={handleAdvanceAfterPass}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#F6C915] to-[#FFE47A] text-[#220636] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                <span>Proceed to Elimination</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {phase === 'H2H_RESULT' && (
              <button
                type="button"
                onClick={handleContinueAfterH2H}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#F6C915] to-[#FFE47A] text-[#220636] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                <span>
                  {passNumber >= 3
                    ? 'Reveal Finalist & Eliminations'
                    : `Next Head-to-Head Board (${passNumber + 1}/3)`}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Arena: ONLY Question Board + Scoreboard (Column is hidden until active!) */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left 7 Cols: Full Question Board */}
          <div className="lg:col-span-7 flex flex-col">
            <QuestionBoard
              question={currentQuestion}
              phase={phase}
              roundLabel={roundLabel}
              passNumber={passNumber}
              timeLeft={timeLeft}
              maxTimer={maxTimer}
              guessTimer={config.guessTimer}
              onAdjustGuessTimer={handleAdjustGuessTimer}
              boardTiles={boardTiles}
              selectedClueId={selectedClueId}
              onSelectClue={(id) =>
                setSelectedClueId((prev) => (prev === id ? null : id))
              }
              claimedOpenAnswers={claimedOpenAnswers}
              showPointlessSummary={phase === 'PASS_SUMMARY'}
              finalSlots={finalSlots}
              activeFinalRevealIdx={activeFinalRevealIdx}
              onHostRevealTile={
                config.mode === 'tiktok' ? handleHostRevealTile : undefined
              }
            />
          </div>

          {/* Right 5 Cols: Full Live Scoreboard & Hall of Fame */}
          <div className="lg:col-span-5">
            <SidePanel
              mode={config.mode}
              phase={phase}
              roundKind={currentQuestion?.kind ?? null}
              contestants={contestants}
              hofEntries={hofEntries}
              persistentHof={persistentHof}
              humanContestant={humanContestant}
              selectedClue={selectedClue}
              requiresClueSelection={Boolean(requiresClueSelection)}
              isFinalistInteractive={isFinalistInteractive}
              isLiveConnected={isLiveConnected}
              liveHandle={liveHandle}
              darkMode={darkMode}
              finalistName={finalist?.name ?? null}
              finalSlots={finalSlots}
              onHumanSubmit={handleHumanSubmit}
              onSubmitFinalAnswers={runFinalRevealSequence}
            />
          </div>
        </div>
      </main>

      {/* Full-Screen Enlarged Pointless Column Takeover (ONLY visible while actively running + 5s hold!) */}
      <PointlessTower columnOverlay={columnOverlay} jackpot={jackpot} />

      {/* Dramatic Red X Strike Overlay */}
      <RedXOverlay visible={redXVisible} label={redXLabel} />

      {/* Pre-Game Synopsis Popup (Shown Before Every New Game Starts) */}
      {phase === 'INTRO_SYNOPSIS' && (
        <GameSynopsisModal
          secondsLeft={synopsisSecondsLeft}
          onStartGame={handleConfirmStartFromSynopsis}
        />
      )}

      {/* End-of-Round Elimination Modal (Shows ALL Eliminated Players) */}
      {phase === 'ELIMINATION' && (
        <EliminationModal
          eliminated={lastEliminated}
          roundNumber={roundNumber}
          survivors={survivors}
          onContinue={handleContinueAfterElimination}
        />
      )}

      {/* Game Over / Jackpot Celebration Modal */}
      {phase === 'GAME_OVER' && (
        <GameOverModal
          finalist={finalist}
          jackpot={jackpot}
          jackpotWon={jackpotWon}
          finalQuestion={currentQuestion}
          finalSlots={finalSlots}
          onPlayAgain={() => handleStartShow()}
          onBackToSetup={() => {
            revealRunIdRef.current += 1;
            setColumnOverlay(null);
            setPhase('SETUP');
          }}
        />
      )}

      {/* Studio Controls Drawer */}
      <HostDrawer
        open={hostDrawerOpen}
        onClose={() => setHostDrawerOpen(false)}
        config={config}
        onChangeConfig={handleHostDrawerChangeConfig}
        onForceRevealNow={() => {
          if (phase === 'GUESSING') {
            runPassRevealSequence();
          } else if (phase === 'FINAL_GUESSING') {
            const buf = tiktokFinalBufferRef.current;
            runFinalRevealSequence([buf[0] || '', buf[1] || '', buf[2] || '']);
          }
        }}
        onLoadCustomQuestion={handleLoadCustomQuestion}
        onRestartShow={() => handleStartShow()}
        onReturnToSetup={() => {
          revealRunIdRef.current += 1;
          setColumnOverlay(null);
          setPhase('SETUP');
        }}
        autoPlay={autoPlay}
        onToggleAutoPlay={toggleAutoPlay}
        liveHandle={liveHandle}
        onChangeLiveHandle={setLiveHandle}
        isLiveConnected={isLiveConnected}
        isLiveConnecting={isLiveConnecting}
        liveError={liveError}
        onConnectLive={handleConnectLive}
        onDisconnectLive={handleDisconnectLive}
        onReconnectLive={handleReconnectLive}
        wsUrl={wsUrl}
        onChangeWsUrl={setWsUrl}
        wsStatus={wsStatus}
        onConnectWs={handleConnectWs}
        onDisconnectWs={handleDisconnectWs}
      />

      {/* Unified Auth Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={currentUser}
      />
    </div>
  );
}
