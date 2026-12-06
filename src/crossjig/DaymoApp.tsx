import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Menu,
  Moon,
  Pin,
  PinOff,
  Radio,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import {
  getLondonTodayDateStr,
  recordDailyPuzzleSolved,
} from '@/lib/daily-streak';
import {
  getActiveInteractiveStreamerSession,
  isValidLiveKeyFormat,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import {
  createEventDeduplicator,
  liveChatBridge,
  scheduleAutoConnectForStreamer,
} from '@/lib/live-chat-bridge';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getLiveConnectionSessionId,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { ArchiveModal } from './components/ArchiveModal';
import { CompletionModal } from './components/CompletionModal';
import { CrosswordBoard } from './components/CrosswordBoard';
import { DaymoGuessesPill, DaymoGuessItem } from './components/DaymoGuessesPill';
import { DaymoHostPill, HostMood } from './components/DaymoHostAvatar';
import { DaymoTikTokModal, DaymoTikTokStatus } from './components/DaymoTikTokModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { formatDuration } from './components/PuzzleLedger';
import { CheckFeedbackState } from './components/TileFragment';
import { VictoryCelebration } from './components/VictoryCelebration';
import {
  generatePuzzle,
  isDateInArchive,
} from './game/generator';
import { soundFX } from './game/sound';
import {
  loadPrefs,
  loadStats,
  recordSolve,
  saveDailyInProgress,
  savePrefs,
} from './game/storage';
import { GameMode, GeneratedPuzzle, MODE_CONFIGS, PlayerStats } from './game/types';
import { validateBoard } from './game/validator';
import './index.css';

interface UndoSnapshot {
  tileOrder: number[];
  pinnedSlots: number[];
}

interface SolvedWordEntry {
  word: string;
  tileSlots: number[];
}

const DAYMO_GAME_ID = 'crossjig_daymo';

function extractSolvedWordsWithTiles(puzzle: GeneratedPuzzle): Map<string, SolvedWordEntry[]> {
  const map = new Map<string, SolvedWordEntry[]>();
  const grid = puzzle.solvedGrid;
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  const pushWord = (word: string, slotsSet: Set<number>) => {
    if (word.length < 2) return;
    const list = map.get(word) ?? [];
    list.push({ word, tileSlots: Array.from(slotsSet) });
    map.set(word, list);
  };

  // Horizontal words
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (grid[r][c] === '#') {
        c++;
        continue;
      }
      let word = '';
      const slots = new Set<number>();
      while (c < cols && grid[r][c] !== '#') {
        word += grid[r][c];
        const tRow = Math.floor(r / 3);
        const tCol = Math.floor(c / 3);
        slots.add(tRow * puzzle.tileCols + tCol);
        c++;
      }
      pushWord(word.toUpperCase(), slots);
    }
  }

  // Vertical words
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      if (grid[r][c] === '#') {
        r++;
        continue;
      }
      let word = '';
      const slots = new Set<number>();
      while (r < rows && grid[r][c] !== '#') {
        word += grid[r][c];
        const tRow = Math.floor(r / 3);
        const tCol = Math.floor(c / 3);
        slots.add(tRow * puzzle.tileCols + tCol);
        r++;
      }
      pushWord(word.toUpperCase(), slots);
    }
  }

  return map;
}

type ParsedChatCommand =
  | { type: 'swap'; fromSlot: number; toSlot: number; label: string }
  | { type: 'word'; word: string }
  | null;

function parseDaymoChatComment(comment: string, maxSlot: number): ParsedChatCommand {
  const trimmed = String(comment || '').trim();
  if (!trimmed) return null;

  // 1. Tile swap command: "2 7", "swap 2 7", "!swap 2-7", "2,7", "2x7", "2/7", "2->7"
  const swapMatch = trimmed.match(
    /^(?:!swap|swap|!s|s)?\s*(\d{1,2})\s*(?:[-,/xX&]|->|to|\s+)\s*(\d{1,2})$/i
  );
  if (swapMatch) {
    const a = Number(swapMatch[1]);
    const b = Number(swapMatch[2]);
    if (a >= 1 && a <= maxSlot && b >= 1 && b <= maxSlot && a !== b) {
      return {
        type: 'swap',
        fromSlot: a - 1,
        toSlot: b - 1,
        label: `${a}↔${b}`,
      };
    }
  }

  // 2. Word guess: "!guess PLANET", "!w PLANET", or single clean alphabetic word
  let candidate = trimmed;
  const cmdMatch = trimmed.match(/^(?:!guess|!g|!word|!w|\/g)\s+([^\s]+)$/i);
  if (cmdMatch) {
    candidate = cmdMatch[1];
  } else {
    const stripped = trimmed.replace(/^[.,!?;:'"()[\]]+|[.,!?;:'"()[\]]+$/g, '');
    if (/\s/.test(stripped)) return null;
    candidate = stripped;
  }

  const normalized = candidate
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');

  if (normalized.length < 2 || normalized.length > 18) return null;
  return { type: 'word', word: normalized };
}

const HOST_IDLE_LINES = [
  'Spot a hidden word? Drop it in TikTok chat!',
  'Type any word you see in the puzzle!',
  'Match the black squares & fuse the grid!',
  'Help solve the crossword live in chat!',
];

export default function CrossJigDaymoApp() {
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const { user } = useUnifiedAuth();
  const { activeStreamer } = useInteractiveAuthStore();
  const autoConnectedStreamRef = useRef<string | null>(null);
  const todayDateKey = useMemo(() => getLondonTodayDateStr(), []);
  const liveSessionId = useMemo(() => getLiveConnectionSessionId(DAYMO_GAME_ID), []);

  const [mode, setMode] = useState<GameMode>('daily');
  const [puzzle, setPuzzle] = useState<GeneratedPuzzle>(() =>
    generatePuzzle('daily', undefined, todayDateKey)
  );
  const [tileOrder, setTileOrder] = useState<number[]>(() => puzzle.initialOrder);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [hintLockedSlots, setHintLockedSlots] = useState<Set<number>>(() => new Set());
  const [pinnedSlots, setPinnedSlots] = useState<Set<number>>(() => new Set());
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [movesCount, setMovesCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [lastScore, setLastScore] = useState<number | null>(null);

  const [checkFeedback, setCheckFeedback] = useState<Map<number, CheckFeedbackState>>(
    () => new Map()
  );
  const [checkSummary, setCheckSummary] = useState<string | null>(null);
  const [settledSlots, setSettledSlots] = useState<Set<number>>(() => new Set());

  // Modals & Drawers
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showTikTokModal, setShowTikTokModal] = useState(false);
  const [showControlsDrawer, setShowControlsDrawer] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Stream Options
  const [autoMoveFromChat, setAutoMoveFromChat] = useState(true);
  const [showSafeZoneGuide, setShowSafeZoneGuide] = useState(false);

  // TikTok Live Connection & Guesses Feed
  const [tiktokStatus, setTiktokStatus] = useState<DaymoTikTokStatus>({
    connected: false,
    mode: 'live',
    username: 'daymo',
    chatEventsProcessed: 0,
    guessesAccepted: 0,
    lastError: null,
  });
  const [guesses, setGuesses] = useState<DaymoGuessItem[]>([]);

  // Animated Avatar Host State
  const [hostMood, setHostMood] = useState<HostMood>('idle');
  const [hostMessage, setHostMessage] = useState<string>(HOST_IDLE_LINES[0]);
  const idleLineIdxRef = useRef(0);
  const hostResetTimerRef = useRef<number | null>(null);

  const [prefs, setPrefs] = useState(() => loadPrefs());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());

  // Dynamic TikTok LIVE Stage Sizing (guarantees zero overlap with bottom native chat!)
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(300);
  const [reservedBottomPx, setReservedBottomPx] = useState<number>(220);

  const checkTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const solveRecordedRef = useRef(false);
  const chatDedupRef = useRef(createEventDeduplicator());

  // Refs for latest puzzle state inside TikTok chat listener
  const tileOrderRef = useRef(tileOrder);
  tileOrderRef.current = tileOrder;
  const isSolvedRef = useRef(isSolved);
  isSolvedRef.current = isSolved;
  const pinnedSlotsRef = useRef(pinnedSlots);
  pinnedSlotsRef.current = pinnedSlots;
  const autoMoveRef = useRef(autoMoveFromChat);
  autoMoveRef.current = autoMoveFromChat;
  const soundEnabledRef = useRef(prefs.soundEnabled);
  soundEnabledRef.current = prefs.soundEnabled;

  const solvedWordMap = useMemo(() => extractSolvedWordsWithTiles(puzzle), [puzzle]);
  const solvedWordMapRef = useRef(solvedWordMap);
  solvedWordMapRef.current = solvedWordMap;
  const puzzleRef = useRef(puzzle);
  puzzleRef.current = puzzle;

  // Trigger animated host line with automatic calm-down back to idle
  const speakHost = useCallback((mood: HostMood, message: string, durationMs = 3600) => {
    if (hostResetTimerRef.current !== null) {
      window.clearTimeout(hostResetTimerRef.current);
      hostResetTimerRef.current = null;
    }
    setHostMood(mood);
    setHostMessage(message);

    if (mood !== 'idle' && durationMs > 0) {
      hostResetTimerRef.current = window.setTimeout(() => {
        setHostMood('idle');
        hostResetTimerRef.current = null;
      }, durationMs);
    }
  }, []);

  // Dynamically size entire CrossJig Daymo layout so it fits inside a TikTok LIVE
  // without covering the bottom native TikTok chat region (~28% of viewport height)
  useLayoutEffect(() => {
    const computeLayout = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Reserve bottom ~28% for TikTok native live chat & input bar
      const bottomSafe = Math.max(175, Math.min(340, Math.round(vh * 0.28)));
      // Top row (56px) + gaps (16px) + Guesses pill (52px) + top padding (20px) + status buffer (10px)
      const chromeOverhead = 154;
      const availableBoardH = Math.max(200, vh - bottomSafe - chromeOverhead);
      const boardAspect = puzzle.tileCols / puzzle.tileRows; // 3/5, 3/4, or 3/3
      const maxWidthByHeight = Math.floor((availableBoardH - 14) * boardAspect);
      const maxWidthByViewport = Math.min(410, vw - 20);
      const nextWidth = Math.max(226, Math.min(maxWidthByHeight, maxWidthByViewport));

      setReservedBottomPx(bottomSafe);
      setStageWidth(nextWidth);
    };

    computeLayout();
    window.addEventListener('resize', computeLayout);
    window.addEventListener('orientationchange', computeLayout);
    return () => {
      window.removeEventListener('resize', computeLayout);
      window.removeEventListener('orientationchange', computeLayout);
    };
  }, [puzzle.tileCols, puzzle.tileRows]);

  const validation = useMemo(
    () =>
      validateBoard(
        tileOrder,
        puzzle.solvedTiles,
        puzzle.tileRows,
        puzzle.tileCols,
        puzzle.targetWordCount
      ),
    [tileOrder, puzzle]
  );

  const effectiveLockedSlots = useMemo(() => {
    const set = new Set<number>(hintLockedSlots);
    if (prefs.autoLockCorrect) {
      for (let i = 0; i < tileOrder.length; i++) {
        if (tileOrder[i] === i) {
          set.add(i);
        }
      }
    }
    return set;
  }, [hintLockedSlots, prefs.autoLockCorrect, tileOrder]);

  const effectiveLockedSlotsRef = useRef(effectiveLockedSlots);
  effectiveLockedSlotsRef.current = effectiveLockedSlots;

  const clearFeedbackTimers = useCallback(() => {
    if (checkTimerRef.current !== null) {
      window.clearTimeout(checkTimerRef.current);
      checkTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (hostResetTimerRef.current !== null) {
      window.clearTimeout(hostResetTimerRef.current);
      hostResetTimerRef.current = null;
    }
  }, []);

  const flashSettled = useCallback((slots: number[]) => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    setSettledSlots(new Set(slots));
    settleTimerRef.current = window.setTimeout(() => {
      setSettledSlots(new Set());
      settleTimerRef.current = null;
    }, 220);
  }, []);

  const startFreshPuzzle = useCallback(
    (targetMode: GameMode, targetDailyDate?: string) => {
      clearFeedbackTimers();
      const dateToUse =
        targetMode === 'daily'
          ? targetDailyDate && isDateInArchive(targetDailyDate, todayDateKey)
            ? targetDailyDate
            : todayDateKey
          : undefined;
      const next = generatePuzzle(targetMode, undefined, dateToUse);

      setMode(targetMode);
      setPuzzle(next);
      setTileOrder(next.initialOrder);
      setMovesCount(0);
      setHintsUsed(0);
      setElapsedSeconds(0);
      setIsSolved(false);
      setLastScore(null);
      solveRecordedRef.current = false;
      setSelectedSlot(null);
      setHintLockedSlots(new Set());
      setPinnedSlots(new Set());
      setUndoStack([]);
      setCheckFeedback(new Map());
      setCheckSummary(null);
      setSettledSlots(new Set());
      setShowCompletionModal(false);
      setGuesses([]);

      speakHost(
        'talking',
        `Fresh ${MODE_CONFIGS[targetMode].shortLabel} grid! Drop a word or swap!`,
        3200
      );
    },
    [clearFeedbackTimers, speakHost, todayDateKey]
  );

  const handleSelectMode = useCallback(
    (nextMode: GameMode) => {
      if (nextMode === 'daily') {
        startFreshPuzzle('daily', todayDateKey);
        return;
      }
      startFreshPuzzle(nextMode);
    },
    [startFreshPuzzle, todayDateKey]
  );

  const handleSelectArchiveDate = useCallback(
    (dateStr: string) => {
      if (!isDateInArchive(dateStr, todayDateKey)) return;
      startFreshPuzzle('daily', dateStr);
    },
    [startFreshPuzzle, todayDateKey]
  );

  const handleNewPuzzle = useCallback(() => {
    const nextMode: GameMode = mode === 'daily' ? 'master' : mode;
    startFreshPuzzle(nextMode);
  }, [mode, startFreshPuzzle]);

  const handleResetCurrent = useCallback(() => {
    clearFeedbackTimers();
    setTileOrder(puzzle.initialOrder);
    setSelectedSlot(null);
    setHintLockedSlots(new Set());
    setPinnedSlots(new Set());
    setUndoStack([]);
    setMovesCount(0);
    setHintsUsed(0);
    setElapsedSeconds(0);
    setIsSolved(false);
    setLastScore(null);
    setCheckFeedback(new Map());
    setCheckSummary(null);
    setSettledSlots(new Set());
    setShowCompletionModal(false);
    solveRecordedRef.current = false;
    soundFX.swap(prefs.soundEnabled);
    speakHost('talking', 'Grid reshuffled! Ready for round two!', 2800);
  }, [clearFeedbackTimers, puzzle.initialOrder, prefs.soundEnabled, speakHost]);

  // Game clock
  useEffect(() => {
    if (isSolved || showHowToPlay || showArchive || showTikTokModal || authModalOpen) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSolved, showHowToPlay, showArchive, showTikTokModal, authModalOpen]);

  // Cleanup timers
  useEffect(() => clearFeedbackTimers, [clearFeedbackTimers]);

  // Detect victory
  useEffect(() => {
    if (validation.isSolved && !isSolved) {
      setIsSolved(true);
      setShowCompletionModal(true);
      setSelectedSlot(null);
      setCheckFeedback(new Map());
      setCheckSummary(null);
      soundFX.solved(prefs.soundEnabled);
      speakHost('celebrating', 'CROSSWORD FUSED! Huge GG chat!!', 8000);

      if (!solveRecordedRef.current) {
        solveRecordedRef.current = true;
        const solvedDate = puzzle.dailyDate || todayDateKey;
        const { stats: updated, score } = recordSolve(
          mode,
          elapsedSeconds,
          movesCount,
          hintsUsed,
          solvedDate,
          todayDateKey
        );
        setStats(updated);
        setLastScore(score);
        recordDailyPuzzleSolved('crossjig', solvedDate, 1);

        if (user) {
          const modeCfg = MODE_CONFIGS[mode];
          const puzzleId =
            mode === 'daily' && puzzle.dailyDate
              ? `daily-${puzzle.dailyDate}`
              : `${mode}-${puzzle.seed}`;
          void saveUnifiedLeaderboardScore({
            gameId: 'crossjig',
            score,
            user,
            puzzleId,
            puzzleTitle: `${modeCfg.label} (Daymo Live)`,
            metricLabel: `${formatDuration(elapsedSeconds)} · ${movesCount}m`,
          });
        }
      }
    }
  }, [
    validation.isSolved,
    isSolved,
    prefs.soundEnabled,
    mode,
    elapsedSeconds,
    movesCount,
    hintsUsed,
    puzzle.dailyDate,
    puzzle.seed,
    todayDateKey,
    user,
    speakHost,
  ]);

  // Persist daily progress
  useEffect(() => {
    if (mode !== 'daily' || isSolved || movesCount === 0) return;
    const activeDate = puzzle.dailyDate || todayDateKey;
    const updated = saveDailyInProgress(
      activeDate,
      tileOrder,
      elapsedSeconds,
      movesCount,
      hintsUsed
    );
    setStats(updated);
  }, [mode, isSolved, movesCount, puzzle.dailyDate, todayDateKey, tileOrder, elapsedSeconds, hintsUsed]);

  const handleSwap = useCallback(
    (fromSlot: number, toSlot: number) => {
      if (isSolvedRef.current || fromSlot === toSlot) return;
      if (
        effectiveLockedSlotsRef.current.has(fromSlot) ||
        effectiveLockedSlotsRef.current.has(toSlot) ||
        pinnedSlotsRef.current.has(fromSlot) ||
        pinnedSlotsRef.current.has(toSlot)
      ) {
        soundFX.bump(soundEnabledRef.current);
        return;
      }

      const prevOrder = tileOrderRef.current;
      setUndoStack((stack) => [
        ...stack.slice(-39),
        { tileOrder: [...prevOrder], pinnedSlots: Array.from(pinnedSlotsRef.current) },
      ]);

      const nextOrder = [...prevOrder];
      const temp = nextOrder[fromSlot];
      nextOrder[fromSlot] = nextOrder[toSlot];
      nextOrder[toSlot] = temp;

      setTileOrder(nextOrder);
      setMovesCount((m) => m + 1);
      setCheckFeedback(new Map());
      setCheckSummary(null);
      flashSettled([fromSlot, toSlot]);

      const lockedSomething =
        prefs.autoLockCorrect &&
        (nextOrder[fromSlot] === fromSlot || nextOrder[toSlot] === toSlot);
      if (lockedSomething) {
        soundFX.wordLinked(soundEnabledRef.current);
      } else {
        soundFX.swap(soundEnabledRef.current);
      }
    },
    [flashSettled, prefs.autoLockCorrect]
  );

  const handleUndo = useCallback(() => {
    if (isSolved || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setTileOrder(last.tileOrder);
    setPinnedSlots(new Set(last.pinnedSlots));
    setSelectedSlot(null);
    setCheckFeedback(new Map());
    setCheckSummary(null);
    setMovesCount((m) => Math.max(0, m - 1));
    soundFX.swap(prefs.soundEnabled);
    speakHost('thinking', 'Undo! Rolling back one move.', 2200);
  }, [isSolved, undoStack, prefs.soundEnabled, speakHost]);

  const handleCheck = useCallback(() => {
    if (isSolved) return;
    if (checkTimerRef.current !== null) {
      window.clearTimeout(checkTimerRef.current);
    }
    const feedback = new Map<number, CheckFeedbackState>();
    let correctCount = 0;
    for (let i = 0; i < tileOrder.length; i++) {
      const ok = tileOrder[i] === i;
      feedback.set(i, ok ? 'correct' : 'wrong');
      if (ok) correctCount++;
    }
    setCheckFeedback(feedback);
    setCheckSummary(`${correctCount} of ${tileOrder.length} tiles in solved position`);
    soundFX.pickup(prefs.soundEnabled);
    speakHost(
      correctCount > tileOrder.length / 2 ? 'excited' : 'thinking',
      `${correctCount}/${tileOrder.length} tiles locked in the right spot!`,
      3000
    );

    checkTimerRef.current = window.setTimeout(() => {
      setCheckFeedback(new Map());
      setCheckSummary(null);
      checkTimerRef.current = null;
    }, 1800);
  }, [isSolved, tileOrder, prefs.soundEnabled, speakHost]);

  const handleHint = useCallback(() => {
    if (isSolved) return;
    const misplacedSlots: number[] = [];
    for (let slot = 0; slot < tileOrder.length; slot++) {
      if (tileOrder[slot] !== slot) {
        misplacedSlots.push(slot);
      }
    }
    if (misplacedSlots.length === 0) return;

    const targetSlot = misplacedSlots[0];
    const currentSlotOfTrueTile = tileOrder.indexOf(targetSlot);
    if (currentSlotOfTrueTile === -1) return;

    setUndoStack((stack) => [
      ...stack.slice(-39),
      { tileOrder: [...tileOrder], pinnedSlots: Array.from(pinnedSlots) },
    ]);

    const nextOrder = [...tileOrder];
    const displacedTile = nextOrder[targetSlot];
    nextOrder[targetSlot] = nextOrder[currentSlotOfTrueTile];
    nextOrder[currentSlotOfTrueTile] = displacedTile;

    setTileOrder(nextOrder);
    setPinnedSlots((prev) => {
      const next = new Set(prev);
      next.delete(targetSlot);
      next.delete(currentSlotOfTrueTile);
      return next;
    });
    setHintLockedSlots((prev) => {
      const next = new Set(prev);
      next.add(targetSlot);
      return next;
    });
    setSelectedSlot(null);
    setCheckFeedback(new Map());
    setCheckSummary(null);
    setHintsUsed((h) => h + 1);
    setMovesCount((m) => m + 1);
    flashSettled([targetSlot, currentSlotOfTrueTile]);
    soundFX.hint(prefs.soundEnabled);
    speakHost('excited', `Hint snapped tile #${targetSlot + 1} into place!`, 3000);
  }, [isSolved, tileOrder, pinnedSlots, flashSettled, prefs.soundEnabled, speakHost]);

  const handleTogglePinSelected = useCallback(() => {
    if (isSolved || selectedSlot === null || effectiveLockedSlots.has(selectedSlot)) return;
    setPinnedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(selectedSlot)) next.delete(selectedSlot);
      else next.add(selectedSlot);
      return next;
    });
    soundFX.pickup(prefs.soundEnabled);
  }, [isSolved, selectedSlot, effectiveLockedSlots, prefs.soundEnabled]);

  const handleToggleAutoLock = useCallback(() => {
    setPrefs((prev) => {
      const next = { ...prev, autoLockCorrect: !prev.autoLockCorrect };
      savePrefs(next);
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setPrefs((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      savePrefs(next);
      return next;
    });
  }, []);

  // Process incoming TikTok chat message into CrossJig board + Guesses Pill + Avatar Host
  const processIncomingChat = useCallback(
    (payload: {
      id?: string;
      playerName: string;
      tiktokHandle?: string;
      avatarUrl?: string;
      comment: string;
    }) => {
      const maxSlot = puzzleRef.current.tileCols * puzzleRef.current.tileRows;
      const parsed = parseDaymoChatComment(payload.comment, maxSlot);

      setTiktokStatus((prev) => ({
        ...prev,
        chatEventsProcessed: prev.chatEventsProcessed + 1,
        guessesAccepted: prev.guessesAccepted + (parsed ? 1 : 0),
      }));

      if (!parsed) return;

      const guessId = payload.id || `cg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const pushGuess = (text: string, status: DaymoGuessItem['status']) => {
        const entry: DaymoGuessItem = {
          id: guessId,
          playerName: payload.playerName,
          tiktokHandle: payload.tiktokHandle,
          avatarUrl: payload.avatarUrl,
          text,
          status,
          timestamp: Date.now(),
        };
        setGuesses((prev) => [entry, ...prev].slice(0, 24));
      };

      // Handle Tile Swap Command (e.g. "2 7")
      if (parsed.type === 'swap') {
        if (
          !isSolvedRef.current &&
          autoMoveRef.current &&
          !effectiveLockedSlotsRef.current.has(parsed.fromSlot) &&
          !effectiveLockedSlotsRef.current.has(parsed.toSlot) &&
          !pinnedSlotsRef.current.has(parsed.fromSlot) &&
          !pinnedSlotsRef.current.has(parsed.toSlot)
        ) {
          handleSwap(parsed.fromSlot, parsed.toSlot);
          pushGuess(parsed.label, 'swap');
          speakHost('talking', `${payload.playerName} swapped ${parsed.label}!`, 3000);
        } else {
          pushGuess(parsed.label, 'guess');
          speakHost('thinking', `${payload.playerName} called ${parsed.label}!`, 2400);
        }
        return;
      }

      // Handle Word Guess
      const word = parsed.word;
      const matches = solvedWordMapRef.current.get(word);

      if (matches && matches.length > 0 && !isSolvedRef.current) {
        const currentOrder = tileOrderRef.current;
        // Find a matching word occurrence that still has at least one misplaced tile
        const unsolvedMatch = matches.find((entry) =>
          entry.tileSlots.some((slotIdx) => currentOrder[slotIdx] !== slotIdx)
        );

        if (!unsolvedMatch) {
          pushGuess(word, 'duplicate');
          speakHost('thinking', `${word} is already fused, ${payload.playerName}!`, 2600);
          return;
        }

        // Valid unsolved word hit!
        if (autoMoveRef.current) {
          const nextOrder = [...currentOrder];
          const movedSlots: number[] = [];

          for (const targetSlot of unsolvedMatch.tileSlots) {
            if (nextOrder[targetSlot] === targetSlot) continue;
            const currentPos = nextOrder.indexOf(targetSlot);
            if (currentPos === -1) continue;
            if (
              effectiveLockedSlotsRef.current.has(targetSlot) ||
              effectiveLockedSlotsRef.current.has(currentPos)
            ) {
              continue;
            }
            const displaced = nextOrder[targetSlot];
            nextOrder[targetSlot] = nextOrder[currentPos];
            nextOrder[currentPos] = displaced;
            movedSlots.push(targetSlot, currentPos);
          }

          if (movedSlots.length > 0) {
            setUndoStack((stack) => [
              ...stack.slice(-39),
              { tileOrder: [...currentOrder], pinnedSlots: Array.from(pinnedSlotsRef.current) },
            ]);
            setTileOrder(nextOrder);
            setMovesCount((m) => m + 1);
            setHintLockedSlots((prev) => {
              const next = new Set(prev);
              for (const s of unsolvedMatch.tileSlots) {
                if (nextOrder[s] === s) next.add(s);
              }
              return next;
            });
            flashSettled(movedSlots);
            soundFX.wordLinked(soundEnabledRef.current);
          }
        } else {
          soundFX.wordLinked(soundEnabledRef.current);
        }

        pushGuess(word, 'hit');
        speakHost('excited', `BOOM! ${payload.playerName} found ${word}!`, 3800);
        return;
      }

      // General guess (not in solution grid — still display live in the Guesses Pill!)
      pushGuess(word, 'guess');
      speakHost('talking', `${payload.playerName} guessed ${word}!`, 2400);
    },
    [flashSettled, handleSwap, speakHost]
  );

  // Subscribe to TikTok LIVE Chat Bridge
  useEffect(() => {
    liveChatBridge.setActiveGame(DAYMO_GAME_ID);

    const unsubStatus = liveChatBridge.onStatus((st) => {
      if (st.gameId && st.gameId !== DAYMO_GAME_ID) return;
      const statusNotice =
        st.error ||
        (st.rateLimited || (st.connectionMode === 'relay' && st.notice)
          ? st.notice || 'Direct TikTok connection unavailable — webhook relay active.'
          : null);
      setTiktokStatus((prev) => ({
        ...prev,
        connected: st.connected,
        username: st.username || prev.username,
        lastError: statusNotice,
      }));
    });

    const unsubChat = liveChatBridge.onChat((evt) => {
      if (!chatDedupRef.current.shouldProcess('chat', evt)) return;
      if (!evt.comment?.trim()) return;
      processIncomingChat({
        id: evt.id,
        playerName: evt.nickname || evt.username || evt.uniqueId || 'Viewer',
        tiktokHandle: evt.uniqueId || evt.username || evt.nickname || undefined,
        avatarUrl: evt.profilePictureUrl || evt.avatar || undefined,
        comment: evt.comment,
      });
    });

    const unsubGift = liveChatBridge.onGift((evt) => {
      if (!chatDedupRef.current.shouldProcess('gift', evt)) return;
      const sender = evt.nickname || evt.username || evt.uniqueId || 'Viewer';
      speakHost('celebrating', `Shoutout ${sender} for the ${evt.giftName}!`, 4000);
    });

    return () => {
      unsubStatus();
      unsubChat();
      unsubGift();
    };
  }, [processIncomingChat, speakHost]);

  // Automatically connect to TikTok LIVE after page load when logged in with a valid stream key
  useEffect(() => {
    const verifiedSession = getActiveInteractiveStreamerSession();
    const cleanHandle = (verifiedSession?.username || '').trim().replace(/^@+/, '');
    if (!verifiedSession || !cleanHandle || !isValidLiveKeyFormat(verifiedSession.key)) {
      return;
    }

    const connectKey = `${DAYMO_GAME_ID}:${cleanHandle.toLowerCase()}`;
    if (autoConnectedStreamRef.current === connectKey) return;

    let triggered = false;
    const cancel = scheduleAutoConnectForStreamer(DAYMO_GAME_ID, cleanHandle, {
      onConnect: (handle) => {
        triggered = true;
        autoConnectedStreamRef.current = connectKey;
        if (!liveChatBridge.isAutoConnectEligible(DAYMO_GAME_ID)) return;
        void liveChatBridge.connectStream(handle, DAYMO_GAME_ID, {
          sessionId: liveSessionId,
          isTestMode: false,
          forceReconnect: false,
        });
      },
    });

    return () => {
      cancel();
      if (!triggered && autoConnectedStreamRef.current === connectKey) {
        autoConnectedStreamRef.current = null;
      }
    };
  }, [activeStreamer?.username, activeStreamer?.key, liveSessionId]);

  const handleConnectTikTok = useCallback(
    async (username: string, isTestMode: boolean) => {
      setTiktokStatus((prev) => ({
        ...prev,
        mode: isTestMode ? 'test' : 'live',
        username,
        lastError: null,
      }));
      const res = await liveChatBridge.connectStream(username, DAYMO_GAME_ID, {
        sessionId: liveSessionId,
        isTestMode,
      });
      if (!res.connected) {
        return {
          ok: false,
          error: res.error || 'Could not connect to TikTok LIVE.',
        };
      }
      speakHost(
        'excited',
        isTestMode
          ? `Test stream live for @${username}! Send guesses!`
          : `Connected to @${username} LIVE! Drop words chat!`,
        3600
      );
      return { ok: true };
    },
    [liveSessionId, speakHost]
  );

  const handleDisconnectTikTok = useCallback(() => {
    void liveChatBridge.disconnectStream(DAYMO_GAME_ID, liveSessionId);
    setTiktokStatus((prev) => ({
      ...prev,
      connected: false,
      lastError: null,
    }));
    speakHost('idle', HOST_IDLE_LINES[0], 0);
  }, [liveSessionId, speakHost]);

  const handleSendTestChat = useCallback((nickname: string, text: string) => {
    liveChatBridge.emitSimulatedChat(nickname, text);
  }, []);

  const handleTapHostPill = () => {
    if (!tiktokStatus.connected) {
      setShowTikTokModal(true);
      return;
    }
    idleLineIdxRef.current = (idleLineIdxRef.current + 1) % HOST_IDLE_LINES.length;
    speakHost('talking', HOST_IDLE_LINES[idleLineIdxRef.current], 2600);
  };

  const linkedCount = isSolved
    ? validation.allWords.filter((w) => w.isValid).length
    : validation.validCrossSeamWords.length;

  const isSelectedPinned = selectedSlot !== null && pinnedSlots.has(selectedSlot);
  const isSelectedLocked = selectedSlot !== null && effectiveLockedSlots.has(selectedSlot);

  return (
    <div
      className={`crossjig-root relative flex h-[100dvh] w-full flex-col items-center justify-start overflow-hidden select-none transition-colors ${
        darkMode
          ? 'bg-[radial-gradient(circle_at_50%_18%,#2B0948_0%,#140322_58%,#0A0113_100%)] text-[#FAF7FF]'
          : 'bg-[radial-gradient(circle_at_50%_18%,#FFFFFF_0%,#F4ECF9_60%,#E9DCF4_100%)] text-[#1D0830]'
      }`}
    >
      {/* Active TikTok LIVE Broadcast Stage (strictly positioned above native TikTok chat) */}
      <main
        className="flex w-full flex-col items-center px-2 pt-[max(0.6rem,env(safe-area-inset-top))]"
        style={{ paddingBottom: `${reservedBottomPx}px` }}
      >
        <div
          style={{ width: `${stageWidth}px` }}
          className="flex flex-col items-stretch gap-2"
        >
          {/* TOP 3-COLUMN BAR ALIGNED EXACTLY WITH THE 3 BOARD COLUMNS:
              Col 1 = Compact Live/Controls Box | Cols 2 & 3 (top 2 right-hand boxes) = Animated Avatar Host Pill */}
          <div className="grid w-full grid-cols-3 items-stretch gap-1.5">
            {/* Left Column (above top-left box): TikTok LIVE trigger + Host Menu & Timer */}
            <div
              className={`flex h-[56px] flex-col justify-between rounded-2xl border p-1 shadow-md ${
                darkMode
                  ? 'border-[#D4A437]/45 bg-[#1B042E]/95'
                  : 'border-[#D4A437]/70 bg-white/95'
              }`}
            >
              <button
                type="button"
                onClick={() => setShowTikTokModal(true)}
                className={`flex h-6 w-full items-center justify-center gap-1 rounded-xl px-1 text-[9px] font-mono font-black uppercase tracking-wider transition-colors cursor-pointer ${
                  tiktokStatus.connected
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                    : 'bg-[#F6C915] text-[#1D0830] hover:bg-[#FFE047]'
                }`}
                title="Connect TikTok LIVE Chat"
              >
                <Radio
                  className={`h-2.5 w-2.5 shrink-0 ${
                    tiktokStatus.connected ? 'animate-pulse text-emerald-400' : ''
                  }`}
                />
                <span className="truncate">
                  {tiktokStatus.connected ? 'LIVE' : 'TikTok'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowControlsDrawer(true)}
                aria-label="Open host controls"
                title="Host Controls & Modes"
                className={`inline-flex h-5 w-full items-center justify-center gap-1 rounded-xl px-1.5 text-[9px] font-extrabold transition-colors cursor-pointer ${
                  darkMode
                    ? 'bg-white/10 text-[#F6C915] hover:bg-white/20'
                    : 'bg-[#F5EFFA] text-[#2B0938] hover:bg-[#EADBF6]'
                }`}
              >
                <Menu className="h-2.5 w-2.5 shrink-0" />
                <span>Menu</span>
              </button>
            </div>

            {/* Right 2 Columns (directly above the TOP 2 RIGHT-HAND BOXES): Animated Avatar Host Pill */}
            <div className="col-span-2 min-w-0">
              <DaymoHostPill
                mood={hostMood}
                message={hostMessage}
                hostLabel={
                  tiktokStatus.connected && tiktokStatus.username
                    ? `@${tiktokStatus.username}`
                    : 'DAYMO HOST'
                }
                isLiveConnected={tiktokStatus.connected}
                darkMode={darkMode}
                onClick={handleTapHostPill}
              />
            </div>
          </div>

          {/* REPLICATED CROSSJIG GAME BOARD WITH ROTATING WATCH-BEZEL ANIMATED BORDER */}
          <div
            ref={boardContainerRef}
            style={{ width: `${stageWidth}px` }}
            className="daymo-bezel-frame"
          >
            <div
              aria-hidden="true"
              className={`daymo-bezel-ring ${isSolved ? 'daymo-bezel-ring--solved' : ''}`}
            />
            <div className="relative z-10 overflow-hidden rounded-[16px]">
              <CrosswordBoard
                tileOrder={tileOrder}
                solvedTiles={puzzle.solvedTiles}
                tileCols={puzzle.tileCols}
                tileRows={puzzle.tileRows}
                selectedSlot={selectedSlot}
                lockedSlots={effectiveLockedSlots}
                pinnedSlots={pinnedSlots}
                checkFeedback={checkFeedback}
                settledSlots={settledSlots}
                isSolved={isSolved}
                darkMode={darkMode}
                onSwap={handleSwap}
                onSelectSlot={setSelectedSlot}
                onDragStartAudio={() => soundFX.pickup(prefs.soundEnabled)}
                onInvalidDropAudio={() => soundFX.bump(prefs.soundEnabled)}
                customWidthPx={stageWidth - 10}
                showSlotNumbers={false}
                streamCompact
              />
            </div>
          </div>

          {/* GUESSES PILL DIRECTLY UNDERNEATH THE GAME BOARD */}
          <DaymoGuessesPill
            guesses={guesses}
            connected={tiktokStatus.connected}
            darkMode={darkMode}
            onOpenTikTok={() => setShowTikTokModal(true)}
          />

          {/* Subtle floating status summary only when Check is tapped */}
          {checkSummary && (
            <p
              className="text-center text-[10px] font-extrabold text-[#F6C915] leading-none"
              role="status"
            >
              {checkSummary}
            </p>
          )}
        </div>
      </main>

      {/* Optional toggleable TikTok Native Chat Safe-Zone alignment guide (OFF by default) */}
      {showSafeZoneGuide && (
        <div
          style={{ height: `${reservedBottomPx - 8}px` }}
          className="pointer-events-none fixed inset-x-3 bottom-2 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#F6C915]/45 bg-[#F6C915]/5"
        >
          <span className="rounded-full bg-black/70 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F6C915]">
            TikTok Native Chat Safe Zone ({linkedCount}/{validation.totalExpectedWords} words)
          </span>
        </div>
      )}

      {/* Compact Host Controls Drawer (keeps main TikTok LIVE stage completely spotless) */}
      {showControlsDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2.5 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="CrossJig Daymo Host Controls"
          onClick={() => setShowControlsDrawer(false)}
        >
          <div
            className={`animate-modal-sheet-in flex max-h-[88dvh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border-2 shadow-2xl ${
              darkMode
                ? 'border-[#D4A437] bg-[#1E0530] text-[#FAF7FF]'
                : 'border-[#D4A437] bg-white text-[#1D0830]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D4A437]/25 px-4 py-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#F6C915]">
                  CrossJig Daymo Controls
                </h2>
                <p
                  className={`font-mono-tabular text-[11px] font-semibold ${
                    darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
                  }`}
                >
                  {MODE_CONFIGS[mode].label} · {movesCount} moves · {linkedCount}/
                  {validation.totalExpectedWords} words
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowControlsDrawer(false)}
                aria-label="Close host controls"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-current hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {/* Puzzle Modes */}
              <div>
                <div className="mb-1.5 text-[10px] font-mono font-extrabold uppercase tracking-wider opacity-75">
                  Puzzle Mode
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['daily', 'mini', 'classic', 'master'] as GameMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        handleSelectMode(m);
                        setShowControlsDrawer(false);
                      }}
                      className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                        mode === m
                          ? 'bg-[#F6C915] text-[#1D0830]'
                          : darkMode
                            ? 'border border-[#D4A437]/35 bg-[#2B0944] text-[#FAF7FF]'
                            : 'border border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938]'
                      }`}
                    >
                      {MODE_CONFIGS[m].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Actions */}
              <div>
                <div className="mb-1.5 text-[10px] font-mono font-extrabold uppercase tracking-wider opacity-75">
                  Board Actions
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleUndo();
                      setShowControlsDrawer(false);
                    }}
                    disabled={undoStack.length === 0 || isSolved}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border text-xs font-bold disabled:opacity-40 cursor-pointer ${
                      darkMode
                        ? 'border-[#D4A437]/35 bg-[#2B0944]'
                        : 'border-[#D9C6EC] bg-[#F5EFFA]'
                    }`}
                  >
                    <Undo2 className="h-3.5 w-3.5 text-[#F6C915]" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCheck();
                      setShowControlsDrawer(false);
                    }}
                    disabled={isSolved}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border text-xs font-bold disabled:opacity-40 cursor-pointer ${
                      darkMode
                        ? 'border-[#D4A437]/35 bg-[#2B0944]'
                        : 'border-[#D9C6EC] bg-[#F5EFFA]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>Check</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleHint();
                      setShowControlsDrawer(false);
                    }}
                    disabled={isSolved}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border text-xs font-bold disabled:opacity-40 cursor-pointer ${
                      darkMode
                        ? 'border-[#D4A437]/35 bg-[#2B0944]'
                        : 'border-[#D9C6EC] bg-[#F5EFFA]'
                    }`}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Hint</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleTogglePinSelected();
                      setShowControlsDrawer(false);
                    }}
                    disabled={selectedSlot === null || isSelectedLocked || isSolved}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border text-xs font-bold disabled:opacity-40 cursor-pointer ${
                      darkMode
                        ? 'border-[#D4A437]/35 bg-[#2B0944]'
                        : 'border-[#D9C6EC] bg-[#F5EFFA]'
                    }`}
                  >
                    {isSelectedPinned ? (
                      <>
                        <PinOff className="h-3.5 w-3.5 text-[#F59E0B]" />
                        <span>Unpin</span>
                      </>
                    ) : (
                      <>
                        <Pin className="h-3.5 w-3.5 text-[#D4A437]" />
                        <span>Pin</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleResetCurrent();
                      setShowControlsDrawer(false);
                    }}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border text-xs font-bold cursor-pointer ${
                      darkMode
                        ? 'border-[#D4A437]/35 bg-[#2B0944]'
                        : 'border-[#D9C6EC] bg-[#F5EFFA]'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#F6C915]" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleNewPuzzle();
                      setShowControlsDrawer(false);
                    }}
                    className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#F6C915] text-xs font-extrabold text-[#1D0830] cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>New</span>
                  </button>
                </div>
              </div>

              {/* Stream Toggles */}
              <div className="space-y-2 border-t border-[#D4A437]/20 pt-3">
                {[
                  {
                    label: 'Auto-move tiles from TikTok chat',
                    checked: autoMoveFromChat,
                    onToggle: () => setAutoMoveFromChat((v) => !v),
                  },
                  {
                    label: 'Auto-lock correct tiles',
                    checked: prefs.autoLockCorrect,
                    onToggle: handleToggleAutoLock,
                  },
                  {
                    label: 'Show TikTok chat safe-zone guide',
                    checked: showSafeZoneGuide,
                    onToggle: () => setShowSafeZoneGuide((v) => !v),
                  },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold">{item.label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.checked}
                      onClick={item.onToggle}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        item.checked
                          ? 'bg-[#F6C915]'
                          : darkMode
                            ? 'bg-[#3C1357]'
                            : 'bg-[#D8C8E8]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                          item.checked
                            ? 'translate-x-6 bg-[#1D0830]'
                            : 'translate-x-1 bg-white'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>

              {/* Utility Row */}
              <div className="grid grid-cols-2 gap-2 border-t border-[#D4A437]/20 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsDrawer(false);
                    setShowTikTokModal(true);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F6C915] px-3 text-xs font-extrabold text-[#1D0830] cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>TikTok LIVE</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsDrawer(false);
                    setShowArchive(true);
                  }}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'border-[#D4A437]/45 bg-[#2B0944] text-[#F6C915]'
                      : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938]'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Archive</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'border-white/15 bg-white/5'
                      : 'border-[#D9C6EC] bg-[#F5EFFA]'
                  }`}
                >
                  {prefs.soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#F6C915]" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
                  <span>{prefs.soundEnabled ? 'Sound' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'border-white/15 bg-white/5'
                      : 'border-[#D9C6EC] bg-[#F5EFFA]'
                  }`}
                >
                  {darkMode ? <Sun className="h-3.5 w-3.5 text-[#F6C915]" /> : <Moon className="h-3.5 w-3.5" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsDrawer(false);
                    setShowHowToPlay(true);
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'border-white/15 bg-white/5'
                      : 'border-[#D9C6EC] bg-[#F5EFFA]'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[#F6C915]" />
                  <span>Rules</span>
                </button>
              </div>

              {isSolved && (
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsDrawer(false);
                    setShowCompletionModal(true);
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#F6C915]/60 bg-[#F6C915]/15 text-xs font-extrabold text-[#F6C915] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Reopen Completion Summary</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TikTok LIVE Connection Modal */}
      <DaymoTikTokModal
        isOpen={showTikTokModal}
        status={tiktokStatus}
        sessionId={liveSessionId}
        autoMoveFromChat={autoMoveFromChat}
        onToggleAutoMove={() => setAutoMoveFromChat((v) => !v)}
        onConnect={handleConnectTikTok}
        onDisconnect={handleDisconnectTikTok}
        onSendTestChat={handleSendTestChat}
        onClose={() => setShowTikTokModal(false)}
      />

      {/* Completion Modal (20px thinner than board, centered directly over the board) */}
      <CompletionModal
        open={showCompletionModal}
        darkMode={darkMode}
        mode={mode}
        dailyDate={puzzle.dailyDate}
        todayDateKey={todayDateKey}
        elapsedSeconds={elapsedSeconds}
        movesCount={movesCount}
        hintsUsed={hintsUsed}
        wordCount={validation.totalExpectedWords}
        lastScore={lastScore}
        stats={stats}
        boardContainerRef={boardContainerRef}
        tileRows={puzzle.tileRows}
        onClose={() => setShowCompletionModal(false)}
        onPlayRandom={() => {
          setShowCompletionModal(false);
          handleNewPuzzle();
        }}
        onOpenCalendar={() => {
          setShowCompletionModal(false);
          setShowArchive(true);
        }}
        onOpenLeaderboard={() => {
          setShowCompletionModal(false);
          setAuthModalOpen(true);
        }}
      />

      <ArchiveModal
        open={showArchive}
        darkMode={darkMode}
        stats={stats}
        todayDateStr={todayDateKey}
        selectedDateStr={mode === 'daily' ? puzzle.dailyDate || todayDateKey : todayDateKey}
        onSelectDate={handleSelectArchiveDate}
        onClose={() => setShowArchive(false)}
      />

      <HowToPlayModal
        open={showHowToPlay}
        darkMode={darkMode}
        onClose={() => setShowHowToPlay(false)}
      />

      <VictoryCelebration active={isSolved} />

      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        initialGameId="crossjig"
        initialTab="leaderboards"
      />
    </div>
  );
}
