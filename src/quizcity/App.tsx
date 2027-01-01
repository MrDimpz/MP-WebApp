import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { triggerVictoryConfetti } from '@/lib/confetti';
import { getLocalTodayDateStr, recordDailyPuzzleSolved } from '@/lib/daily-streak';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import {
  getActiveInteractiveStreamerSession,
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import { recordInteractiveWin } from '@/lib/interactive-win-tally';
import {
  attachResilientChatListeners,
  createEventDeduplicator,
  forceReconnectBridge,
  liveChatBridge,
  triggerResilientConnect,
} from '@/lib/live-chat-bridge';
import { useOverlayConfig, useOverlaySync } from '@/lib/live-overlay';
import {
  captureLiveTikTokPlayerAvatar,
  creditInteractiveScoreByTikTokHandle,
  getCleanDisplayName,
  getLiveConnectionSessionId,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import {
  BroadcastMode,
  CameraPose,
  ChatMessage,
  ChromaBackdrop,
  CityThemeId,
  GamePhase,
  PieceDropCommand,
  PlayerPlot,
  Question,
  RoundSubmission,
  RoundWinner,
} from './types/game';
import { CITY_THEMES } from './three/themes';
import {
  BUILTIN_QUESTIONS,
  CHAT_HYPE_REACTIONS,
  PLOT_PALETTE,
  SIMULATED_VIEWERS,
  isAnswerCorrect,
  loadCustomQuestions,
  saveCustomQuestions,
  shuffleQuestions,
} from './data/quizBank';
import { soundEngine } from './audio/soundEngine';
import { CityViewport } from './components/CityViewport';
import { TopHudBar } from './components/TopHudBar';
import { StageOverlayCard } from './components/StageOverlayCard';
import { BottomControlDock } from './components/BottomControlDock';
import { ChatSimulatorDrawer } from './components/ChatSimulatorDrawer';
import { QuestionEditorModal } from './components/QuestionEditorModal';
import './quizcity.css';

const SESSION_LENGTH = 20;
const QUESTION_DURATION_SEC = 15;
const REVEAL_DURATION_SEC = 5.4;
const LEADERBOARD_DURATION_SEC = 4.0;
const LETTERS = ['A', 'B', 'C', 'D'] as const;
const STORAGE_KEY_LIVE_HANDLE = 'quizcity_live_handle_v1';

interface QuizCityOverlaySnapshot {
  phase: GamePhase;
  question: Question | null;
  questionNumber: number;
  totalQuestions: number;
  timeRemaining: number;
  isPaused: boolean;
  showChoices: boolean;
  gridSize: 4 | 5;
  themeId: CityThemeId;
  showBlueprintGrid: boolean;
  broadcastMode: BroadcastMode;
  plots: PlayerPlot[];
  roundWinners: RoundWinner[];
  resetSeq: number;
  dropSeq: number;
  lastDrops: PieceDropCommand[];
  hideScoreboard?: boolean;
  hideFinalScoreboard?: boolean;
  cameraPose?: CameraPose | null;
}

interface RealViewerMeta {
  tiktokUsername: string;
  avatarUrl?: string;
}

declare global {
  interface Window {
    handleTikTokChat?: (
      nickname: string,
      message: string,
      avatarUrl?: string | null,
    ) => void;
  }
}

export default function QuizCityApp() {
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;
  const isTransparentOverlay = isOverlay && overlayConfig.bg === 'transparent';

  const { user: currentUser } = useUnifiedAuth();
  const { activeStreamer: activeStreamerSession } = useInteractiveAuthStore();

  // Question Bank (520 built-in + persisted custom questions)
  const [customQuestions, setCustomQuestions] = useState<Question[]>(() =>
    loadCustomQuestions(),
  );
  const seenBuiltInIdsRef = useRef<Set<string>>(new Set());
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>(() =>
    shuffleQuestions(
      [...loadCustomQuestions(), ...BUILTIN_QUESTIONS],
      SESSION_LENGTH,
    ),
  );

  // Core Game Loop State
  const [phase, setPhase] = useState<GamePhase>('LOBBY');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(QUESTION_DURATION_SEC);
  const [isPaused, setIsPaused] = useState(false);
  const [showChoices, setShowChoices] = useState(true);

  // City & Player Plots State
  const [gridSize, setGridSize] = useState<4 | 5>(4);
  const [plots, setPlots] = useState<PlayerPlot[]>([]);
  const [dropQueue, setDropQueue] = useState<PieceDropCommand[]>([]);
  const [resetSignal, setResetSignal] = useState(0);
  const [roundWinners, setRoundWinners] = useState<RoundWinner[]>([]);

  // Overlay sync sequencing for host -> overlay drop animations
  const [overlayQuestion, setOverlayQuestion] = useState<Question | null>(null);
  const [overlayTotalQuestions, setOverlayTotalQuestions] =
    useState<number>(SESSION_LENGTH);
  const [dropSeq, setDropSeq] = useState(0);
  const [lastDrops, setLastDrops] = useState<PieceDropCommand[]>([]);
  const overlayLastResetSeqRef = useRef<number>(0);
  const overlayLastDropSeqRef = useRef<number>(0);
  const overlayKnownPiecesRef = useRef<Map<number, number>>(new Map());

  // Live Chat & Human Player State
  const [username, setUsername] = useState(() => {
    const clean = currentUser ? getCleanDisplayName(currentUser) : '';
    return clean ? clean.slice(0, 16) : 'BuilderYou';
  });
  const usernameTouchedRef = useRef(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [autoChatEnabled, setAutoChatEnabled] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [humanSubmittedAnswer, setHumanSubmittedAnswer] = useState<
    string | null
  >(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    text: string;
    tone: 'success' | 'info' | 'warn';
  } | null>(null);

  // Built-in Missing Piece TikTok LIVE bridge state
  const [liveHandle, setLiveHandle] = useState<string>(() => {
    const fromSession = getActiveInteractiveStreamerSession()?.username || '';
    if (fromSession) return fromSession;
    try {
      return localStorage.getItem(STORAGE_KEY_LIVE_HANDLE) || '';
    } catch {
      return '';
    }
  });
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [isLiveConnecting, setIsLiveConnecting] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const liveSessionId = useMemo(
    () => getLiveConnectionSessionId('quizcity'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUser?.uid, activeStreamerSession?.username],
  );
  const realViewersRef = useRef<Map<string, RealViewerMeta>>(new Map());
  const sessionCountRef = useRef<number>(0);
  const completionRecordedRef = useRef<boolean>(false);

  // Broadcast & Visual Preferences (Cyberpunk Neon default)
  const [themeId, setThemeId] = useState<CityThemeId>('cyberpunk-neon');
  const [broadcastMode, setBroadcastMode] = useState<BroadcastMode>('16:9');
  const [chromaBackdrop, setChromaBackdrop] =
    useState<ChromaBackdrop>('checker');
  const [showBlueprintGrid, setShowBlueprintGrid] = useState(true);
  const [isMuted, setIsMuted] = useState(() => isOverlay);
  const [editorOpen, setEditorOpen] = useState(false);
  const [hideScoreboard, setHideScoreboard] = useState(false);
  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [inspectCameraPose, setInspectCameraPose] = useState<CameraPose | null>(
    null,
  );

  // Keep overlay silent by default so OBS/Studio doesn't double-play audio
  useEffect(() => {
    if (isOverlay) {
      soundEngine.setMuted(true);
    }
  }, [isOverlay]);

  // Default username to logged-in user's clean display name unless manually edited
  useEffect(() => {
    if (usernameTouchedRef.current) return;
    const clean = currentUser ? getCleanDisplayName(currentUser) : '';
    if (clean) {
      setUsername(clean.slice(0, 16));
    }
  }, [currentUser]);

  // Persist liveHandle
  useEffect(() => {
    if (isOverlay) return;
    try {
      localStorage.setItem(STORAGE_KEY_LIVE_HANDLE, liveHandle);
    } catch {
      // ignore storage errors
    }
  }, [liveHandle, isOverlay]);

  // Refs for real-time timers & round submissions without stale closures
  const roundStartRef = useRef<number>(performance.now());
  const roundSubmissionsRef = useRef<Map<string, RoundSubmission>>(new Map());
  const plotsRef = useRef<PlayerPlot[]>(plots);
  plotsRef.current = plots;
  const gridSizeRef = useRef<4 | 5>(gridSize);
  gridSizeRef.current = gridSize;
  const lastTickSecondRef = useRef<number>(QUESTION_DURATION_SEC);
  const simTimeoutsRef = useRef<number[]>([]);
  const feedbackTimerRef = useRef<number | null>(null);

  const currentQuestion: Question | null = isOverlay
    ? overlayQuestion
    : (sessionQuestions[questionIndex] ?? null);

  const totalQuestions = isOverlay
    ? overlayTotalQuestions
    : sessionQuestions.length;

  const targetCityPieces = gridSize * gridSize * 10; // 160 pieces for 4x4, 250 for 5x5
  const totalPiecesPlaced = useMemo(
    () => plots.reduce((acc, p) => acc + p.pieces, 0),
    [plots],
  );

  const topPlayers = useMemo(
    () =>
      [...plots].sort((a, b) => {
        if (b.pieces !== a.pieces) return b.pieces - a.pieces;
        return b.goldenPieces - a.goldenPieces;
      }),
    [plots],
  );

  const showFeedback = useCallback(
    (text: string, tone: 'success' | 'info' | 'warn' = 'info') => {
      setFeedbackBanner({ text, tone });
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedbackBanner(null);
      }, 2800);
    },
    [],
  );

  const appendChat = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setMessages((prev) => {
      const next: ChatMessage[] = [
        ...prev.slice(-79),
        {
          ...msg,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
        },
      ];
      return next;
    });
  }, []);

  const clearSimTimeouts = useCallback(() => {
    simTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    simTimeoutsRef.current = [];
  }, []);

  const enqueueDrops = useCallback((drops: PieceDropCommand[]) => {
    if (drops.length === 0) return;
    setDropQueue((q) => [...q, ...drops]);
    setLastDrops(drops);
    setDropSeq((seq) => seq + 1);
  }, []);

  /**
   * Assigns an existing plot or claims the next available open plot (auto-expanding 4x4 -> 5x5 if >16 players).
   */
  const ensurePlayerPlot = useCallback(
    (
      rawName: string,
      preferredColor?: { colorHex: string; accentHex: string },
      isHuman = false,
      isBot = false,
    ): PlayerPlot | null => {
      const cleanName = rawName.trim() || 'Builder';
      const existing = plotsRef.current.find(
        (p) => p.username.toLowerCase() === cleanName.toLowerCase(),
      );
      if (existing) return existing;

      let activeGrid = gridSizeRef.current;
      let maxPlots = activeGrid * activeGrid;

      if (plotsRef.current.length >= maxPlots) {
        if (activeGrid === 4) {
          activeGrid = 5;
          maxPlots = 25;
          gridSizeRef.current = 5;
          setGridSize(5);
        } else {
          return null; // Full 25-player city
        }
      }

      const usedIndices = new Set(plotsRef.current.map((p) => p.plotIndex));
      // Prefer claiming center-out spiral order so the city grows organically from downtown!
      const center = (activeGrid - 1) / 2;
      const openSlots: number[] = [];
      for (let i = 0; i < maxPlots; i++) {
        if (!usedIndices.has(i)) openSlots.push(i);
      }
      openSlots.sort((a, b) => {
        const ra = Math.floor(a / activeGrid);
        const ca = a % activeGrid;
        const rb = Math.floor(b / activeGrid);
        const cb = b % activeGrid;
        const da = Math.hypot(ra - center, ca - center);
        const db = Math.hypot(rb - center, cb - center);
        return da - db;
      });

      const plotIndex = openSlots[0];
      if (plotIndex === undefined) return null;

      const palette =
        preferredColor ?? PLOT_PALETTE[plotIndex % PLOT_PALETTE.length];
      const newPlot: PlayerPlot = {
        plotIndex,
        row: Math.floor(plotIndex / activeGrid),
        col: plotIndex % activeGrid,
        username: cleanName,
        avatarInitial: cleanName.charAt(0).toUpperCase(),
        colorHex: palette.colorHex,
        accentHex: palette.accentHex,
        pieces: 0,
        goldenPieces: 0,
        fastestAnswerMs: null,
        correctStreak: 0,
        lastUpdatedAt: Date.now(),
        isHuman,
        isBot,
      };

      const nextPlots = [...plotsRef.current, newPlot];
      plotsRef.current = nextPlots;
      setPlots(nextPlots);
      return newPlot;
    },
    [],
  );

  /**
   * Handles a live answer submission (from Direct Play Bar, TikTok LIVE chat, or Simulated Live Chat).
   * - Viewers type `!play` (in Lobby or mid-game) to join and claim a 3D plot on the city grid.
   * - Live TikTok chat viewers must join with `!play` before their answers count, preventing random chat chatter from stealing city plots.
   */
  const recordSubmission = useCallback(
    (
      rawUsername: string,
      answerText: string,
      isHuman: boolean,
      viewerColors?: { colorHex: string; accentHex: string },
      requireJoinCommand = false,
    ) => {
      const cleanName = rawUsername.trim() || 'BuilderYou';
      const cleanAnswer = answerText.trim();
      if (!cleanAnswer) return;

      if (isHuman) soundEngine.unlock();

      const key = cleanName.toLowerCase();
      const isPlayCommand = /^!play(?:\s|$)/i.test(cleanAnswer);
      const existingPlot = plotsRef.current.find(
        (p) => p.username.toLowerCase() === key,
      );

      // `!play` joins the game and claims a plot in LOBBY or mid-game (without consuming the round's answer lock)
      if (isPlayCommand) {
        if (phase === 'CITY_COMPLETE') {
          if (isHuman) {
            showFeedback('City is complete! Start a new city to play again.', 'info');
          }
          return;
        }

        const isBotPlot = !isHuman && !requireJoinCommand && Boolean(viewerColors);
        const plot =
          existingPlot ??
          ensurePlayerPlot(cleanName, viewerColors, isHuman, isBotPlot);
        if (!plot) {
          if (isHuman) showFeedback('All 25 city plots are claimed!', 'warn');
          return;
        }

        if (!existingPlot || plot.pieces === 0) {
          const updatedPlots = plotsRef.current.map((p) =>
            p.plotIndex === plot.plotIndex
              ? {
                  ...p,
                  pieces: Math.max(p.pieces, 1),
                  lastUpdatedAt: Date.now(),
                }
              : p,
          );
          plotsRef.current = updatedPlots;
          setPlots(updatedPlots);
          enqueueDrops([
            {
              id: `join-${plot.plotIndex}-${Date.now()}`,
              plotIndex: plot.plotIndex,
              newPieces: 1,
              isGolden: false,
              colorHex: plot.colorHex,
              accentHex: plot.accentHex,
              delayMs: 0,
            },
          ]);
          appendChat({
            username: plot.username,
            colorHex: plot.colorHex,
            text: '!play — joined & claimed a foundation plot!',
            status: 'correct',
            isHuman,
          });
          if (isHuman) {
            showFeedback(
              `Welcome ${plot.username}! Plot claimed — foundation slab snapped in.`,
              'success',
            );
          }
        } else if (isHuman) {
          showFeedback(
            `${plot.username} already has a plot! Answer A–D or text to build.`,
            'info',
          );
        }
        return;
      }

      // In LOBBY, live chat viewers must use `!play` to claim a plot; direct play bar also allows quick claiming
      if (phase === 'LOBBY') {
        if (requireJoinCommand) {
          return;
        }
        const isBotPlot = !isHuman && !requireJoinCommand && Boolean(viewerColors);
        const plot =
          existingPlot ??
          ensurePlayerPlot(cleanName, viewerColors, isHuman, isBotPlot);
        if (!plot) {
          if (isHuman) showFeedback('All 25 city plots are claimed!', 'warn');
          return;
        }

        if (!existingPlot || plot.pieces === 0) {
          const updatedPlots = plotsRef.current.map((p) =>
            p.plotIndex === plot.plotIndex
              ? {
                  ...p,
                  pieces: Math.max(p.pieces, 1),
                  lastUpdatedAt: Date.now(),
                }
              : p,
          );
          plotsRef.current = updatedPlots;
          setPlots(updatedPlots);
          enqueueDrops([
            {
              id: `lobby-${plot.plotIndex}-${Date.now()}`,
              plotIndex: plot.plotIndex,
              newPieces: 1,
              isGolden: false,
              colorHex: plot.colorHex,
              accentHex: plot.accentHex,
              delayMs: 0,
            },
          ]);
          appendChat({
            username: plot.username,
            colorHex: plot.colorHex,
            text: `${cleanAnswer} — claimed a foundation plot!`,
            status: 'correct',
            isHuman,
          });
          if (isHuman) {
            showFeedback(
              `Plot claimed for ${plot.username}! Foundation slab snapped in.`,
              'success',
            );
          }
        } else {
          appendChat({
            username: plot.username,
            colorHex: plot.colorHex,
            text: cleanAnswer,
            isHuman,
          });
        }
        return;
      }

      // Ignore other bang commands (like !help) during trivia rounds
      if (cleanAnswer.startsWith('!')) {
        return;
      }

      // During QUESTION phase, capture one locked-in answer per player per round
      if (phase !== 'QUESTION' || !currentQuestion) {
        if (isHuman) {
          appendChat({
            username: cleanName,
            colorHex: viewerColors?.colorHex ?? '#4f46e5',
            text: cleanAnswer,
            isHuman: true,
          });
        }
        return;
      }

      // Live chat viewers must join with `!play` before their chat messages lock in as answers
      if (requireJoinCommand && !existingPlot) {
        return;
      }

      if (roundSubmissionsRef.current.has(key)) {
        if (isHuman) {
          showFeedback('Answer already locked in for this round!', 'info');
        }
        return;
      }

      const isBotPlot = !isHuman && !requireJoinCommand && Boolean(viewerColors);
      const plot =
        existingPlot ??
        ensurePlayerPlot(cleanName, viewerColors, isHuman, isBotPlot);
      const elapsedMs = Math.max(
        180,
        Math.round(performance.now() - roundStartRef.current),
      );
      const correct = isAnswerCorrect(cleanAnswer, currentQuestion);

      roundSubmissionsRef.current.set(key, {
        username: plot?.username ?? cleanName,
        answerText: cleanAnswer,
        isCorrect: correct,
        elapsedMs,
        isHuman,
      });

      appendChat({
        username: plot?.username ?? cleanName,
        colorHex: plot?.colorHex ?? viewerColors?.colorHex ?? '#4f46e5',
        text: cleanAnswer,
        status: 'pending',
        isHuman,
      });

      soundEngine.playSubmitPop(isHuman);

      if (isHuman) {
        setHumanSubmittedAnswer(cleanAnswer);
        showFeedback(
          `Locked in "${cleanAnswer}" (${(elapsedMs / 1000).toFixed(1)}s) — waiting for reveal!`,
          'info',
        );
      }
    },
    [
      phase,
      currentQuestion,
      ensurePlayerPlot,
      enqueueDrops,
      appendChat,
      showFeedback,
    ],
  );

  // Records session completion into Missing Piece daily limits, streak, All-Time wins & linked TikTok scores
  const handleCitySessionComplete = useCallback(() => {
    if (isOverlay || completionRecordedRef.current) return;
    completionRecordedRef.current = true;
    setHideScoreboard(false);
    setInspectCameraPose(null);

    triggerVictoryConfetti();
    soundEngine.playCityCompleteFanfare();
    recordInteractiveRoundCompleted(
      'quizcity',
      `quizcity-session-${sessionCountRef.current}`,
    );
    recordDailyPuzzleSolved('quizcity', getLocalTodayDateStr());

    const ranked = [...plotsRef.current].sort((a, b) => {
      if (b.pieces !== a.pieces) return b.pieces - a.pieces;
      return b.goldenPieces - a.goldenPieces;
    });

    const champion = ranked[0];
    if (champion && champion.pieces > 0) {
      const champMeta = realViewersRef.current.get(
        champion.username.toLowerCase(),
      );
      recordInteractiveWin('quizcity', champion.username, champMeta?.avatarUrl);
    }

    // Credit real TikTok LIVE viewers on the leaderboard to their linked Missing Piece accounts
    const realRanked = ranked.filter((p) =>
      realViewersRef.current.has(p.username.toLowerCase()),
    );
    realRanked.slice(0, 10).forEach((p, idx) => {
      const meta = realViewersRef.current.get(p.username.toLowerCase());
      if (!meta || p.pieces <= 0) return;
      const isChamp = champion && p.username === champion.username;
      const pts = p.pieces * 15 + p.goldenPieces * 20 + (isChamp ? 120 : 0);
      creditInteractiveScoreByTikTokHandle({
        tiktokUsername: meta.tiktokUsername,
        gameId: 'quizcity',
        pointsEarned: pts,
        reason: isChamp
          ? `Quiz City Mayor (${p.pieces} pieces, ${p.goldenPieces} golden)`
          : `Quiz City #${idx + 1} (${p.pieces} pieces)`,
      });
    });
  }, [isOverlay]);

  /**
   * Resolves the QUESTION round into REVEAL & BUILD:
   * - Awards +1 piece to every player who answered right
   * - Awards Fastest Answerer a shimmering Golden Bonus Piece (+1 extra = +2 total!)
   * - Queues staggered 3D spring-bounce piece drops!
   */
  const resolveQuestionRound = useCallback(() => {
    clearSimTimeouts();
    const subs = Array.from(roundSubmissionsRef.current.values());
    const correctSubs = subs
      .filter((s) => s.isCorrect)
      .sort((a, b) => a.elapsedMs - b.elapsedMs);

    const winners: RoundWinner[] = [];
    const drops: PieceDropCommand[] = [];
    const updatedMap = new Map(
      plotsRef.current.map((p) => [p.username.toLowerCase(), { ...p }]),
    );

    correctSubs.forEach((sub, idx) => {
      const key = sub.username.toLowerCase();
      const plot = updatedMap.get(key);
      if (!plot) return;

      const isFastest = idx === 0;
      const gain = isFastest ? 2 : 1;
      plot.pieces += gain;
      if (isFastest) plot.goldenPieces += 1;
      plot.correctStreak += 1;
      plot.lastUpdatedAt = Date.now();
      if (
        plot.fastestAnswerMs === null ||
        sub.elapsedMs < plot.fastestAnswerMs
      ) {
        plot.fastestAnswerMs = sub.elapsedMs;
      }

      winners.push({
        username: plot.username,
        plotIndex: plot.plotIndex,
        elapsedMs: sub.elapsedMs,
        isFastest,
        newLevel: plot.pieces,
        colorHex: plot.colorHex,
      });

      drops.push({
        id: `drop-q${questionIndex}-${plot.plotIndex}-${Date.now()}`,
        plotIndex: plot.plotIndex,
        newPieces: plot.pieces,
        isGolden: isFastest,
        colorHex: plot.colorHex,
        accentHex: plot.accentHex,
        delayMs: idx * 175,
      });
    });

    // Reset streak for players who answered wrong
    subs
      .filter((s) => !s.isCorrect)
      .forEach((sub) => {
        const plot = updatedMap.get(sub.username.toLowerCase());
        if (plot) plot.correctStreak = 0;
      });

    const nextPlots = Array.from(updatedMap.values());
    plotsRef.current = nextPlots;
    setPlots(nextPlots);
    setRoundWinners(winners);

    // Update pending chat badges with checkmarks / golden stars
    const winnerLookup = new Map(
      winners.map((w) => [w.username.toLowerCase(), w]),
    );
    setMessages((prev) =>
      prev.map((m) => {
        if (m.status !== 'pending') return m;
        const w = winnerLookup.get(m.username.toLowerCase());
        if (w) return { ...m, status: w.isFastest ? 'fastest' : 'correct' };
        return { ...m, status: 'wrong' };
      }),
    );

    if (drops.length > 0) {
      enqueueDrops(drops);
    }

    // Audio & human feedback
    soundEngine.playRevealChord();
    const humanSub = subs.find((s) => s.isHuman);
    if (humanSub) {
      if (humanSub.isCorrect) {
        const hw = winnerLookup.get(humanSub.username.toLowerCase());
        showFeedback(
          hw?.isFastest
            ? 'Fastest answer! +2 pieces with Golden Bonus!'
            : 'Correct! Your puzzle piece is snapping in!',
          'success',
        );
      } else {
        soundEngine.playWrongKnock();
        showFeedback('Missed that one — get ready for the next piece!', 'warn');
      }
    }

    // Schedule a couple natural chat hype reactions during REVEAL (offline preview only — disabled while LIVE)
    if (autoChatEnabled && !isLiveConnected && winners.length > 0) {
      const hypeId = window.setTimeout(() => {
        const viewer =
          SIMULATED_VIEWERS[
            Math.floor(Math.random() * SIMULATED_VIEWERS.length)
          ];
        const line =
          CHAT_HYPE_REACTIONS[
            Math.floor(Math.random() * CHAT_HYPE_REACTIONS.length)
          ];
        appendChat({
          username: viewer.username,
          colorHex: viewer.colorHex,
          text: line,
        });
      }, 1400);
      simTimeoutsRef.current.push(hypeId);
    }

    setPhase('REVEAL');
    setTimeRemaining(REVEAL_DURATION_SEC);
  }, [
    clearSimTimeouts,
    questionIndex,
    autoChatEnabled,
    isLiveConnected,
    enqueueDrops,
    appendChat,
    showFeedback,
  ]);

  /**
   * Starts a fresh Question round.
   */
  const beginQuestionRound = useCallback(
    (nextIdx: number) => {
      clearSimTimeouts();
      roundSubmissionsRef.current.clear();
      roundStartRef.current = performance.now();
      lastTickSecondRef.current = QUESTION_DURATION_SEC;
      setQuestionIndex(nextIdx);
      setHumanSubmittedAnswer(null);
      setRoundWinners([]);
      setHideScoreboard(false);
      setInspectCameraPose(null);
      setPhase('QUESTION');
      setTimeRemaining(QUESTION_DURATION_SEC);
      setIsPaused(false);

      const q = sessionQuestions[nextIdx];
      if (q) {
        appendChat({
          username: 'Host',
          colorHex: '#4f46e5',
          text: `Question ${nextIdx + 1} / ${sessionQuestions.length} · ${q.category}`,
          status: 'system',
        });
      }
    },
    [clearSimTimeouts, sessionQuestions, appendChat],
  );

  /**
   * Starts the 20-question city session from Lobby.
   */
  const handleStartGame = useCallback(() => {
    if (isOverlay) return;
    const nextToken = `quizcity-start-${sessionCountRef.current + 1}-${Date.now()}`;
    if (!tryConsumeOrCheckNextRound('quizcity', nextToken)) {
      showFeedback(
        'Daily free limit reached — unlock unlimited rounds with a Stream Key.',
        'warn',
      );
      return;
    }

    sessionCountRef.current += 1;
    completionRecordedRef.current = false;
    soundEngine.unlock();

    // Keep custom questions first, fill remaining slots with unseen shuffled built-in questions
    const customSlice = shuffleQuestions(
      customQuestions,
      Math.min(customQuestions.length, SESSION_LENGTH),
    );
    const remaining = SESSION_LENGTH - customSlice.length;

    let builtInDeck: Question[] = [];
    if (remaining > 0) {
      const unseen = BUILTIN_QUESTIONS.filter(
        (q) => !seenBuiltInIdsRef.current.has(q.id),
      );
      if (unseen.length >= remaining) {
        builtInDeck = shuffleQuestions(unseen, remaining);
      } else {
        const unseenIds = new Set(unseen.map((q) => q.id));
        const recycledPool = BUILTIN_QUESTIONS.filter(
          (q) => !unseenIds.has(q.id),
        );
        seenBuiltInIdsRef.current.clear();
        builtInDeck = [
          ...shuffleQuestions(unseen, unseen.length),
          ...shuffleQuestions(recycledPool, remaining - unseen.length),
        ];
      }
      builtInDeck.forEach((q) => seenBuiltInIdsRef.current.add(q.id));
    }

    const deck = [...customSlice, ...builtInDeck];

    setSessionQuestions(deck);
    roundSubmissionsRef.current.clear();
    roundStartRef.current = performance.now();
    lastTickSecondRef.current = QUESTION_DURATION_SEC;
    setQuestionIndex(0);
    setHumanSubmittedAnswer(null);
    setRoundWinners([]);
    setHideScoreboard(false);
    setInspectCameraPose(null);
    setPhase('QUESTION');
    setTimeRemaining(QUESTION_DURATION_SEC);
    setIsPaused(false);

    if (deck[0]) {
      appendChat({
        username: 'Host',
        colorHex: '#4f46e5',
        text: `Session started! Question 1 / ${deck.length} · ${deck[0].category}`,
        status: 'system',
      });
    }
  }, [isOverlay, customQuestions, appendChat, showFeedback]);

  /**
   * Resets the entire 3D city back to hollow "Missing Piece" cutouts.
   */
  const handleResetCity = useCallback(
    (startImmediately = false) => {
      clearSimTimeouts();
      roundSubmissionsRef.current.clear();
      plotsRef.current = [];
      completionRecordedRef.current = false;
      setPlots([]);
      setDropQueue([]);
      setLastDrops([]);
      setRoundWinners([]);
      setHumanSubmittedAnswer(null);
      setMessages([]);
      setResetSignal((n) => n + 1);
      setIsPaused(false);
      setHideScoreboard(false);
      setInspectCameraPose(null);
      setPhase('LOBBY');
      setQuestionIndex(0);
      setTimeRemaining(QUESTION_DURATION_SEC);

      if (startImmediately) {
        window.setTimeout(() => handleStartGame(), 80);
      }
    },
    [clearSimTimeouts, handleStartGame],
  );

  /**
   * Triggers a wave of simulated live-chat answers (used both by Auto-Chat and the "Trigger Chat Burst" button).
   */
  const triggerChatBurst = useCallback(
    (count = 6) => {
      if (isOverlay || isLiveConnected) return;
      soundEngine.unlock();
      // Pick viewers who haven't submitted in this round yet
      const available = SIMULATED_VIEWERS.filter(
        (v) => !roundSubmissionsRef.current.has(v.username.toLowerCase()),
      );
      if (available.length === 0) return;

      const shuffled = [...available].sort(() => Math.random() - 0.5);
      const chosen = shuffled.slice(0, Math.min(count, shuffled.length));

      chosen.forEach((viewer, idx) => {
        const delay = 120 + idx * 190 + Math.random() * 180;
        const tid = window.setTimeout(() => {
          if (phase === 'LOBBY') {
            recordSubmission(
              viewer.username,
              '!play',
              false,
              viewer,
            );
            return;
          }
          if (phase === 'QUESTION' && currentQuestion) {
            const willBeRight = Math.random() < viewer.skill;
            let answerText: string;
            if (willBeRight) {
              answerText =
                Math.random() < 0.62
                  ? LETTERS[currentQuestion.answerIndex]
                  : currentQuestion.choices[currentQuestion.answerIndex];
            } else {
              const wrongIndices = [0, 1, 2, 3].filter(
                (i) => i !== currentQuestion.answerIndex,
              );
              const pick =
                wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
              answerText =
                Math.random() < 0.55
                  ? LETTERS[pick]
                  : currentQuestion.choices[pick];
            }
            recordSubmission(viewer.username, answerText, false, viewer);
          }
        }, delay);
        simTimeoutsRef.current.push(tid);
      });
    },
    [isOverlay, isLiveConnected, phase, currentQuestion, recordSubmission],
  );

  // Automatic paced simulated viewers during QUESTION phase (host only, disabled while LIVE connected)
  useEffect(() => {
    if (
      isOverlay ||
      isLiveConnected ||
      phase !== 'QUESTION' ||
      !autoChatEnabled ||
      !currentQuestion ||
      isPaused
    ) {
      return;
    }

    const waveSize = 6 + Math.floor(Math.random() * 4);
    const shuffled = [...SIMULATED_VIEWERS].sort(() => Math.random() - 0.5);
    const wave = shuffled.slice(0, waveSize);

    wave.forEach((viewer) => {
      const delayMs = 1500 + Math.random() * (QUESTION_DURATION_SEC - 3.2) * 1000;
      const tid = window.setTimeout(() => {
        if (roundSubmissionsRef.current.has(viewer.username.toLowerCase())) {
          return;
        }
        const willBeRight = Math.random() < viewer.skill;
        let text: string;
        if (willBeRight) {
          text =
            Math.random() < 0.6
              ? LETTERS[currentQuestion.answerIndex]
              : currentQuestion.choices[currentQuestion.answerIndex];
        } else {
          const wrong = [0, 1, 2, 3].filter(
            (i) => i !== currentQuestion.answerIndex,
          );
          const pick = wrong[Math.floor(Math.random() * wrong.length)];
          text =
            Math.random() < 0.5 ? LETTERS[pick] : currentQuestion.choices[pick];
        }
        recordSubmission(viewer.username, text, false, viewer);
      }, delayMs);
      simTimeoutsRef.current.push(tid);
    });

    return () => clearSimTimeouts();
  }, [
    isOverlay,
    isLiveConnected,
    phase,
    questionIndex,
    autoChatEnabled,
    currentQuestion,
    isPaused,
    recordSubmission,
    clearSimTimeouts,
  ]);

  // Remove all simulated bots immediately whenever connected to a TikTok LIVE stream
  useEffect(() => {
    if (isOverlay || !isLiveConnected) return;

    setAutoChatEnabled(false);
    clearSimTimeouts();

    const botNames = new Set(
      SIMULATED_VIEWERS.map((v) => v.username.toLowerCase()),
    );

    const remainingPlots = plotsRef.current.filter(
      (p) => !p.isBot && !botNames.has(p.username.toLowerCase()),
    );
    if (remainingPlots.length !== plotsRef.current.length) {
      plotsRef.current = remainingPlots;
      setPlots(remainingPlots);
    }

    for (const [subKey, sub] of Array.from(roundSubmissionsRef.current.entries())) {
      if (!sub.isHuman && botNames.has(sub.username.toLowerCase())) {
        roundSubmissionsRef.current.delete(subKey);
      }
    }

    setRoundWinners((prev) =>
      prev.filter((w) => !botNames.has(w.username.toLowerCase())),
    );
  }, [isOverlay, isLiveConnected, clearSimTimeouts]);

  // Core smooth phase timer loop (100ms resolution, host only)
  useEffect(() => {
    if (
      isOverlay ||
      isPaused ||
      phase === 'LOBBY' ||
      phase === 'CITY_COMPLETE'
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setTimeRemaining((prev) => {
        const next = Math.max(0, prev - 0.1);
        // Countdown tick SFX during final 5 seconds of QUESTION
        if (phase === 'QUESTION') {
          const secCeil = Math.ceil(next);
          if (
            secCeil <= 5 &&
            secCeil > 0 &&
            secCeil !== lastTickSecondRef.current
          ) {
            lastTickSecondRef.current = secCeil;
            soundEngine.playTick(secCeil <= 2);
          }
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [isOverlay, phase, isPaused]);

  // Phase transition watcher when timer reaches 0 (host only)
  useEffect(() => {
    if (isOverlay || timeRemaining > 0 || isPaused) return;

    if (phase === 'QUESTION') {
      resolveQuestionRound();
    } else if (phase === 'REVEAL') {
      const isLastQuestion = questionIndex + 1 >= sessionQuestions.length;
      if (isLastQuestion) {
        setPhase('CITY_COMPLETE');
        handleCitySessionComplete();
      } else {
        setHideScoreboard(false);
        setInspectCameraPose(null);
        setPhase('LEADERBOARD');
        setTimeRemaining(LEADERBOARD_DURATION_SEC);
      }
    } else if (phase === 'LEADERBOARD') {
      beginQuestionRound(questionIndex + 1);
    }
  }, [
    isOverlay,
    timeRemaining,
    isPaused,
    phase,
    questionIndex,
    sessionQuestions.length,
    resolveQuestionRound,
    beginQuestionRound,
    handleCitySessionComplete,
  ]);

  // Ingest real TikTok LIVE chat messages into Quiz City
  const handleIncomingRealChat = useCallback(
    (
      nickname: string,
      message: string,
      avatarUrl?: string | null,
      uniqueId?: string,
    ) => {
      if (isOverlay) return;
      const cleanName = (nickname || uniqueId || 'Viewer')
        .trim()
        .replace(/^@+/, '')
        .slice(0, 18);
      const cleanHandle = (uniqueId || nickname || cleanName)
        .trim()
        .replace(/^@+/, '');
      const cleanMsg = message.trim();
      if (!cleanName || !cleanMsg) return;

      realViewersRef.current.set(cleanName.toLowerCase(), {
        tiktokUsername: cleanHandle,
        avatarUrl: avatarUrl || undefined,
      });
      if (avatarUrl) {
        captureLiveTikTokPlayerAvatar(cleanHandle, avatarUrl);
      }
      recordSubmission(cleanName, cleanMsg, false, undefined, true);
    },
    [isOverlay, recordSubmission],
  );

  // Expose window.handleTikTokChat for external bridges / OBS scripts
  useEffect(() => {
    if (isOverlay) return;
    window.handleTikTokChat = (nickname, message, avatarUrl = null) => {
      handleIncomingRealChat(nickname, message, avatarUrl);
    };
    return () => {
      if (window.handleTikTokChat) {
        delete window.handleTikTokChat;
      }
    };
  }, [isOverlay, handleIncomingRealChat]);

  // Built-in Missing Piece TikTok LIVE chat bridge listener
  useEffect(() => {
    if (isOverlay) return;
    liveChatBridge.setActiveGame('quizcity');
    const deduplicator = createEventDeduplicator();

    const detach = attachResilientChatListeners({
      gameId: 'quizcity',
      deduplicator,
      onChat: (ev) => {
        handleIncomingRealChat(
          ev.nickname || ev.uniqueId || 'Viewer',
          ev.comment || '',
          ev.profilePictureUrl || ev.avatar || null,
          ev.uniqueId || ev.username,
        );
      },
      onStatus: (status) => {
        const active = Boolean(status.connected);
        setIsLiveConnected(active);
        setIsLiveConnecting(Boolean(status.reconnecting));
        if (status.error) {
          setLiveError(status.error);
        } else if (active) {
          setLiveError(null);
        }
      },
    });

    return () => {
      detach();
    };
  }, [isOverlay, handleIncomingRealChat]);

  const handleConnectLive = useCallback(() => {
    const cleaned = liveHandle.trim().replace(/^@+/, '');
    if (!cleaned) return;
    setLiveError(null);
    setIsLiveConnecting(true);
    touchActiveInteractiveStreamerSession();
    triggerResilientConnect(null, {
      username: cleaned,
      gameId: 'quizcity',
      sessionId: liveSessionId,
    });
  }, [liveHandle, liveSessionId]);

  const handleDisconnectLive = useCallback(() => {
    setIsLiveConnected(false);
    setIsLiveConnecting(false);
    void liveChatBridge.disconnectStream('quizcity', liveSessionId);
  }, [liveSessionId]);

  const handleForceReconnectLive = useCallback(() => {
    const cleaned = liveHandle.trim().replace(/^@+/, '');
    if (!cleaned) return;
    setLiveError(null);
    setIsLiveConnecting(true);
    forceReconnectBridge(null, {
      username: cleaned,
      gameId: 'quizcity',
      sessionId: liveSessionId,
    });
  }, [liveHandle, liveSessionId]);

  // LIVE Overlay Sync (Host -> Overlay)
  const roundedTimeRemaining = useMemo(
    () => Math.round(timeRemaining * 2) / 2,
    [timeRemaining],
  );

  const isInspectingBoard =
    hideScoreboard && (phase === 'LEADERBOARD' || phase === 'CITY_COMPLETE');

  const localOverlaySnapshot = useMemo<QuizCityOverlaySnapshot | null>(() => {
    if (isOverlay) return null;
    return {
      phase,
      question: currentQuestion,
      questionNumber: questionIndex + 1,
      totalQuestions: sessionQuestions.length,
      timeRemaining: roundedTimeRemaining,
      isPaused,
      showChoices,
      gridSize,
      themeId,
      showBlueprintGrid,
      broadcastMode,
      plots,
      roundWinners,
      resetSeq: resetSignal,
      dropSeq,
      lastDrops,
      hideScoreboard,
      hideFinalScoreboard: hideScoreboard,
      cameraPose: isInspectingBoard ? inspectCameraPose : null,
    };
  }, [
    isOverlay,
    phase,
    currentQuestion,
    questionIndex,
    sessionQuestions.length,
    roundedTimeRemaining,
    isPaused,
    showChoices,
    gridSize,
    themeId,
    showBlueprintGrid,
    broadcastMode,
    plots,
    roundWinners,
    resetSignal,
    dropSeq,
    lastDrops,
    hideScoreboard,
    isInspectingBoard,
    inspectCameraPose,
  ]);

  const handleSyncedOverlayState = useCallback(
    (incoming: QuizCityOverlaySnapshot) => {
      if (!isOverlay || !incoming) return;

      const didReset = incoming.resetSeq !== overlayLastResetSeqRef.current;
      if (didReset) {
        overlayLastResetSeqRef.current = incoming.resetSeq;
        overlayKnownPiecesRef.current.clear();
        setResetSignal((n) => n + 1);
      }

      setPhase(incoming.phase);
      setOverlayQuestion(incoming.question ?? null);
      setQuestionIndex(Math.max(0, (incoming.questionNumber || 1) - 1));
      setOverlayTotalQuestions(incoming.totalQuestions || SESSION_LENGTH);
      setTimeRemaining(
        typeof incoming.timeRemaining === 'number'
          ? incoming.timeRemaining
          : QUESTION_DURATION_SEC,
      );
      setIsPaused(Boolean(incoming.isPaused));
      setShowChoices(incoming.showChoices !== false);
      setGridSize(incoming.gridSize === 5 ? 5 : 4);
      setThemeId(incoming.themeId || 'cyberpunk-neon');
      setShowBlueprintGrid(incoming.showBlueprintGrid !== false);
      setBroadcastMode(incoming.broadcastMode || '16:9');
      setPlots(incoming.plots || []);
      setRoundWinners(incoming.roundWinners || []);
      setHideScoreboard(
        Boolean(incoming.hideScoreboard ?? incoming.hideFinalScoreboard),
      );
      setInspectCameraPose(incoming.cameraPose ?? null);

      const dropsToApply: PieceDropCommand[] = [];
      const droppedPlotIndices = new Set<number>();

      // Replay live host drops if dropSeq advanced
      if (
        incoming.dropSeq > 0 &&
        incoming.dropSeq !== overlayLastDropSeqRef.current &&
        Array.isArray(incoming.lastDrops) &&
        incoming.lastDrops.length > 0
      ) {
        overlayLastDropSeqRef.current = incoming.dropSeq;
        for (const cmd of incoming.lastDrops) {
          dropsToApply.push(cmd);
          droppedPlotIndices.add(cmd.plotIndex);
          overlayKnownPiecesRef.current.set(cmd.plotIndex, cmd.newPieces);
        }
      }

      // Catch-up hydration if overlay joined mid-game and plots already have built pieces
      for (const plot of incoming.plots || []) {
        const known = overlayKnownPiecesRef.current.get(plot.plotIndex) ?? 0;
        if (plot.pieces > known && !droppedPlotIndices.has(plot.plotIndex)) {
          overlayKnownPiecesRef.current.set(plot.plotIndex, plot.pieces);
          dropsToApply.push({
            id: `overlay-sync-${plot.plotIndex}-${plot.pieces}-${Date.now()}`,
            plotIndex: plot.plotIndex,
            newPieces: plot.pieces,
            isGolden: plot.goldenPieces > 0,
            colorHex: plot.colorHex,
            accentHex: plot.accentHex,
            delayMs: 0,
          });
        }
      }

      if (dropsToApply.length > 0) {
        setDropQueue((q) => [...q, ...dropsToApply]);
      }
    },
    [isOverlay],
  );

  useOverlaySync<QuizCityOverlaySnapshot>({
    gameId: 'quizcity',
    streamer:
      liveHandle || activeStreamerSession?.username || overlayConfig.streamer,
    channel: overlayConfig.channel,
    isOverlay,
    localState: localOverlaySnapshot,
    onSyncedState: handleSyncedOverlayState,
  });

  const handleTogglePause = () => {
    soundEngine.unlock();
    if (phase === 'LOBBY') {
      handleStartGame();
      return;
    }
    if (phase === 'CITY_COMPLETE') {
      handleResetCity(true);
      return;
    }
    setIsPaused((p) => !p);
  };

  const handleToggleHideScoreboard = useCallback(() => {
    if (isOverlay) return;
    setHideScoreboard((prev) => {
      const next = !prev;
      if (next && phase === 'LEADERBOARD') {
        // Automatically pause between questions so host can rotate/zoom the board for players
        setIsPaused(true);
      } else if (!next) {
        setInspectCameraPose(null);
      }
      return next;
    });
  }, [isOverlay, phase]);

  const handleNextQuestionFromBoard = useCallback(() => {
    if (isOverlay) return;
    soundEngine.unlock();
    setHideScoreboard(false);
    setInspectCameraPose(null);
    setIsPaused(false);
    if (questionIndex + 1 >= sessionQuestions.length) {
      setPhase('CITY_COMPLETE');
      handleCitySessionComplete();
    } else {
      beginQuestionRound(questionIndex + 1);
    }
  }, [
    isOverlay,
    questionIndex,
    sessionQuestions.length,
    beginQuestionRound,
    handleCitySessionComplete,
  ]);

  const handleSkipQuestion = () => {
    soundEngine.unlock();
    setHideScoreboard(false);
    setInspectCameraPose(null);
    setIsPaused(false);
    if (phase === 'QUESTION') {
      resolveQuestionRound();
    } else if (phase === 'REVEAL') {
      if (questionIndex + 1 >= sessionQuestions.length) {
        setPhase('CITY_COMPLETE');
        handleCitySessionComplete();
      } else {
        beginQuestionRound(questionIndex + 1);
      }
    } else if (phase === 'LEADERBOARD') {
      beginQuestionRound(questionIndex + 1);
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
  };

  const handleSaveCustomQuestions = (next: Question[]) => {
    setCustomQuestions(next);
    saveCustomQuestions(next);
  };

  const handleChangeGridSize = (nextSize: 4 | 5) => {
    if (nextSize === gridSize) return;
    // Only reset if shrinking below current player count; otherwise seamlessly expand
    if (nextSize < gridSize && plots.length > nextSize * nextSize) {
      gridSizeRef.current = nextSize;
      setGridSize(nextSize);
      handleResetCity(false);
    } else {
      gridSizeRef.current = nextSize;
      setGridSize(nextSize);
    }
  };

  const effectiveBroadcastMode: BroadcastMode = isTransparentOverlay
    ? 'chroma'
    : broadcastMode;
  const isVertical = !isTransparentOverlay && effectiveBroadcastMode === '9:16';
  const activeTheme = CITY_THEMES[themeId];

  return (
    <main
      className={`quizcity-root relative w-full ${
        isOverlay ? 'h-dvh' : 'h-dvh md:h-[calc(100dvh-44px)]'
      } overflow-hidden flex items-center justify-center transition-colors duration-300 ${
        isTransparentOverlay
          ? 'bg-transparent'
          : effectiveBroadcastMode === 'chroma'
            ? chromaBackdrop === 'green'
              ? 'chroma-green'
              : 'chroma-checkerboard'
            : effectiveBroadcastMode === '9:16'
              ? 'bg-slate-900 p-3'
              : ''
      }`}
      style={
        !isTransparentOverlay && effectiveBroadcastMode === '16:9'
          ? { backgroundColor: activeTheme.pageBgHex }
          : undefined
      }
    >
      {/* Broadcast Frame Container (Full 16:9 Landscape, Centered 9:16 Vertical TikTok/Shorts, or Transparent Chroma) */}
      <div
        className={`relative overflow-hidden transition-[width,height] duration-300 ${
          effectiveBroadcastMode === '9:16'
            ? 'h-full aspect-[9/16] max-w-full rounded-[28px] border border-slate-700/80 shadow-2xl'
            : 'w-full h-full'
        }`}
        style={
          !isTransparentOverlay && effectiveBroadcastMode === '9:16'
            ? { backgroundColor: activeTheme.pageBgHex }
            : undefined
        }
      >
        {/* 3D Missing Piece Diorama Scene — stays live during active questions and interactive between rounds */}
        <CityViewport
          gridSize={gridSize}
          themeId={themeId}
          phase={phase}
          plots={plots}
          broadcastMode={effectiveBroadcastMode}
          showBlueprintGrid={showBlueprintGrid}
          inspectMode={!isOverlay && isInspectingBoard}
          resetCameraSignal={resetCameraSignal}
          externalCameraPose={isOverlay ? inspectCameraPose : null}
          onCameraPoseChange={isOverlay ? undefined : setInspectCameraPose}
          dropQueue={dropQueue}
          resetSignal={resetSignal}
          onDropsConsumed={() => setDropQueue([])}
        />

        {/* Persistent Compact Top HUD Bar */}
        <TopHudBar
          phase={phase}
          questionNumber={questionIndex + 1}
          totalQuestions={totalQuestions}
          totalPiecesPlaced={totalPiecesPlaced}
          targetCityPieces={targetCityPieces}
          topPlayers={topPlayers}
          isVertical={isVertical}
        />

        {/* Phase-Aware Floating Stage Card (Lobby / Question / Reveal / Leaderboard / Podium) */}
        <StageOverlayCard
          phase={phase}
          question={currentQuestion}
          questionNumber={questionIndex + 1}
          totalQuestions={totalQuestions}
          timeRemaining={timeRemaining}
          questionDuration={QUESTION_DURATION_SEC}
          isPaused={isPaused}
          showChoices={showChoices}
          onToggleShowChoices={() => {
            if (!isOverlay) setShowChoices((s) => !s);
          }}
          onStartGame={handleStartGame}
          onSelectChoice={(idx) => {
            if (!isOverlay) recordSubmission(username, LETTERS[idx], true);
          }}
          onStartNewCity={() => {
            if (!isOverlay) handleResetCity(true);
          }}
          onTriggerBurst={() => {
            if (!isOverlay && !isLiveConnected) triggerChatBurst(7);
          }}
          roundWinners={roundWinners}
          plots={plots}
          totalPiecesPlaced={totalPiecesPlaced}
          targetCityPieces={targetCityPieces}
          humanSubmittedAnswer={isOverlay ? null : humanSubmittedAnswer}
          isVertical={isVertical}
          isLiveConnected={isLiveConnected}
          hideScoreboard={hideScoreboard}
          onToggleHideScoreboard={handleToggleHideScoreboard}
          onNextQuestion={handleNextQuestionFromBoard}
          onResetCameraView={() => setResetCameraSignal((n) => n + 1)}
          isOverlay={isOverlay}
        />

        {/* Host-only panels (hidden cleanly in LIVE Studio Overlay mode) */}
        {!isOverlay && (
          <>
            {/* Toggleable Live Chat & Simulator Side Panel */}
            <ChatSimulatorDrawer
              open={chatOpen}
              onClose={() => setChatOpen(false)}
              messages={messages}
              autoChatEnabled={isLiveConnected ? false : autoChatEnabled}
              onToggleAutoChat={() => {
                if (!isLiveConnected) setAutoChatEnabled((v) => !v);
              }}
              onTriggerBurst={() => {
                if (!isLiveConnected) triggerChatBurst(6);
              }}
              compact={isVertical}
              liveHandle={liveHandle}
              onLiveHandleChange={setLiveHandle}
              isLiveConnected={isLiveConnected}
              isLiveConnecting={isLiveConnecting}
              liveError={liveError}
              onConnectLive={handleConnectLive}
              onDisconnectLive={handleDisconnectLive}
              onForceReconnectLive={handleForceReconnectLive}
            />

            {/* Collapsible Unified Bottom Direct Play & Director Control Dock */}
            <BottomControlDock
              phase={phase}
              isPaused={isPaused}
              isMuted={isMuted}
              chatOpen={chatOpen}
              isLiveConnected={isLiveConnected}
              liveStreamerHandle={liveHandle || activeStreamerSession?.username}
              showBlueprintGrid={showBlueprintGrid}
              broadcastMode={broadcastMode}
              chromaBackdrop={chromaBackdrop}
              gridSize={gridSize}
              themeId={themeId}
              username={username}
              feedbackBanner={feedbackBanner}
              onUsernameChange={(val) => {
                usernameTouchedRef.current = true;
                setUsername(val);
              }}
              onSubmitAnswer={(ans) => recordSubmission(username, ans, true)}
              onTogglePause={handleTogglePause}
              onSkipQuestion={handleSkipQuestion}
              onToggleMute={handleToggleMute}
              onToggleChat={() => setChatOpen((o) => !o)}
              onToggleBlueprintGrid={() => setShowBlueprintGrid((g) => !g)}
              onChangeBroadcastMode={setBroadcastMode}
              onToggleChromaBackdrop={() =>
                setChromaBackdrop((b) =>
                  b === 'checker' ? 'green' : 'checker',
                )
              }
              onChangeGridSize={handleChangeGridSize}
              onChangeTheme={setThemeId}
              onOpenQuestionEditor={() => setEditorOpen(true)}
              onResetCity={() => handleResetCity(false)}
              isVertical={isVertical}
            />
          </>
        )}
      </div>

      {/* Custom Question Editor Modal (host only) */}
      {!isOverlay && (
        <QuestionEditorModal
          open={editorOpen}
          onClose={() => setEditorOpen(false)}
          builtInCount={BUILTIN_QUESTIONS.length}
          customQuestions={customQuestions}
          onSaveCustomQuestions={handleSaveCustomQuestions}
        />
      )}
    </main>
  );
}
