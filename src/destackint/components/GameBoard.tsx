import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Lightbulb,
  RotateCcw,
  ArrowLeft,
  Flame,
  Layers,
  Timer,
  Pause,
  Play,
  FastForward,
  Zap,
  Sparkles,
  Trophy,
  Radio,
} from 'lucide-react';
import {
  WordPuzzle,
  TileData,
  GameState,
  DifficultyMode,
  TimerDuration,
  LayoutMode,
  RunningScoreboardPlayer,
  LiveChatItem,
} from '../types';
import { soundManager } from '../utils/audio';
import { deduplicateScoreboardPlayers, normalizePlayerKey } from '../utils/scoreboard';
import { TikTokLivePanel, SAMPLE_PERSONAS } from './TikTokLivePanel';
import type { OverlayBackgroundMode } from '@/lib/live-overlay';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { stripDiacritics } from '@/lib/dictionary-languages';

export interface DeStackBoardSnapshot {
  tiles: TileData[];
  rack: Array<TileData | null>;
  completedWordLetters: string[] | null;
  goldFlashKey: number;
  currentWordIndex: number;
  wordsFound: string[];
  showHintText: boolean;
  currentHint: string;
  wordTimeLeft: number;
  isTimerPaused: boolean;
  isErrorShake: boolean;
  statusMessage: string | null;
}

interface GameBoardProps {
  puzzle: WordPuzzle;
  difficulty: DifficultyMode;
  onChangeDifficulty: (mode: DifficultyMode) => void;
  onVictory: (timeSeconds: number, hintsUsed: number, score: number, words: string[]) => void;
  setCurrentView: (view: GameState) => void;
  onOpenHowToPlay: () => void;
  // Interactive TikTok & Scoreboard props
  timerDuration: TimerDuration;
  onChangeTimerDuration: (duration: TimerDuration) => void;
  tiktokUsername: string;
  isLiveConnected: boolean;
  roomId?: string;
  scoreboard: RunningScoreboardPlayer[];
  chatFeed: LiveChatItem[];
  onRecordCorrectChatAnswer: (
    user: { uniqueId: string; nickname: string; profilePictureUrl: string },
    wordIndex: number,
    word: string,
    solveTimeSeconds: number,
    timerDuration: TimerDuration,
    comment: string
  ) => void;
  onRecordRegularChatMessage: (data: {
    uniqueId: string;
    nickname: string;
    comment: string;
    profilePictureUrl: string;
  }) => void;
  onOpenConnectModal: () => void;
  onResetScoreboard: () => void;
  onSimulateChat: (data: {
    uniqueId: string;
    nickname: string;
    comment: string;
    profilePictureUrl: string;
  }) => void;
  incomingChatQueue: Array<{
    id: string;
    uniqueId: string;
    nickname: string;
    comment: string;
    profilePictureUrl: string;
  }>;
  onConsumeChatQueue: () => void;
  resetSignal: number;
  puzzleRoundNonce?: number;
  layoutMode: LayoutMode;
  onChangeLayoutMode: (mode: LayoutMode) => void;
  isOverlay?: boolean;
  overlayBg?: OverlayBackgroundMode;
  hasHostSync?: boolean;
  syncedBoardState?: DeStackBoardSnapshot | null;
  onBoardStateChange?: (snapshot: DeStackBoardSnapshot) => void;
  overlayVictoryData?: {
    timeSeconds: number;
    hintsUsed: number;
    score: number;
    words: string[];
    difficulty: DifficultyMode;
  } | null;
  onRoundReset?: () => void;
  overallScoreboardCount?: number;
  onOpenOverallScoreboard?: () => void;
  boardOverlay?: React.ReactNode;
}

const LAYER_KEY_ITEMS = [
  { label: 'L1', color: 'bg-[#ffb703] border-[#ffd166]' },
  { label: 'L2', color: 'bg-[#2bff88] border-[#7dffb3]' },
  { label: 'L3', color: 'bg-[#19e4ff] border-[#75f0ff]' },
  { label: 'L4', color: 'bg-[#e08aff] border-[#f0c2ff]' },
  { label: 'L5', color: 'bg-[#ff5c97] border-[#ff99be]' },
  { label: 'L6', color: 'bg-[#fff34d] border-[#fff999]' },
];

const getLayerOutlineClass = (layer: number, isExposed: boolean) => {
  const bgClass = isExposed
    ? 'bg-[#fbf6e8] hover:bg-white text-[#231929] shadow-[0_5px_0_#7c581e,0_8px_15px_rgba(0,0,0,0.38)]'
    : 'bg-[#241136] dark:bg-[#190926] text-[#fff8e7] shadow-[0_4px_0_rgba(0,0,0,0.55)]';

  switch (layer) {
    case 0:
      return `border-[3px] border-[#ffb703] ${bgClass}`;
    case 1:
      return `border-[3px] border-[#2bff88] ${bgClass}`;
    case 2:
      return `border-[3px] border-[#19e4ff] ${bgClass}`;
    case 3:
      return `border-[3px] border-[#e08aff] ${bgClass}`;
    case 4:
      return `border-[3px] border-[#ff5c97] ${bgClass}`;
    case 5:
      return `border-[3px] border-[#fff34d] ${bgClass}`;
    default:
      return `border-[3px] border-[#ffd166] ${bgClass}`;
  }
};

export const GameBoard: React.FC<GameBoardProps> = ({
  puzzle,
  difficulty,
  onChangeDifficulty,
  onVictory,
  setCurrentView,
  onOpenHowToPlay,
  timerDuration,
  onChangeTimerDuration,
  tiktokUsername,
  isLiveConnected,
  roomId,
  scoreboard,
  chatFeed,
  onRecordCorrectChatAnswer,
  onRecordRegularChatMessage,
  onOpenConnectModal,
  onResetScoreboard,
  onSimulateChat,
  incomingChatQueue,
  onConsumeChatQueue,
  resetSignal,
  puzzleRoundNonce = 0,
  layoutMode,
  onChangeLayoutMode,
  isOverlay = false,
  overlayBg = 'transparent',
  hasHostSync = false,
  syncedBoardState = null,
  onBoardStateChange,
  overlayVictoryData = null,
  onRoundReset,
  overallScoreboardCount = 0,
  onOpenOverallScoreboard,
  boardOverlay,
}) => {
  const [tiles, setTiles] = useState<TileData[]>(() => JSON.parse(JSON.stringify(puzzle.tiles)));
  const [rack, setRack] = useState<Array<TileData | null>>([null, null, null, null, null]);
  const [completedWordLetters, setCompletedWordLetters] = useState<string[] | null>(null);
  const [goldFlashKey, setGoldFlashKey] = useState(0);

  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [wordsFound, setWordsFound] = useState<string[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHintText, setShowHintText] = useState(false);
  const [autoRevealedHint, setAutoRevealedHint] = useState(false);
  const [timeSeconds, setTimeSeconds] = useState(0);
  const [isErrorShake, setIsErrorShake] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [resetCount, setResetCount] = useState(0);

  // Word Reveal Countdown Timer State (30s, 45s, 60s)
  const [wordTimeLeft, setWordTimeLeft] = useState<number>(timerDuration);
  const [isTimerPaused, setIsTimerPaused] = useState<boolean>(false);
  const wordStartTimestampRef = useRef<number>(Date.now());
  const [currentWordSolvers, setCurrentWordSolvers] = useState<string[]>([]);
  const currentWordSolversRef = useRef<Set<string>>(new Set());
  const isRoundFinishedRef = useRef<boolean>(false);

  // Swipe-to-reveal hint state
  const [swipeProgress, setSwipeProgress] = useState(0);
  const [isDraggingHint, setIsDraggingHint] = useState(false);
  const swipeTrackRef = useRef<HTMLDivElement | null>(null);

  const puzzleKey = `${difficulty}-${puzzle.words.join(',')}-${resetSignal}-${puzzleRoundNonce}`;
  const syncedPuzzleKeyRef = useRef<string>('');

  // Reset board ONLY when puzzleKey (difficulty/words/resetSignal) actually changes
  useEffect(() => {
    if (syncedPuzzleKeyRef.current === puzzleKey) return;
    const freshTiles: TileData[] = JSON.parse(JSON.stringify(puzzle.tiles));
    const freshRack: Array<TileData | null> = [null, null, null, null, null];
    const firstHint = puzzle.hints[0] || 'Find the next 5-letter word in the stack.';
    syncedPuzzleKeyRef.current = puzzleKey;

    setTiles(freshTiles);
    setRack(freshRack);
    setCompletedWordLetters(null);
    setCurrentWordIndex(0);
    setWordsFound([]);
    setHintsUsed(0);
    setShowHintText(false);
    setAutoRevealedHint(false);
    setTimeSeconds(0);
    setSwipeProgress(0);
    setWordTimeLeft(timerDuration);
    wordStartTimestampRef.current = Date.now();
    setCurrentWordSolvers([]);
    currentWordSolversRef.current = new Set();
    setStatusMessage(null);
    isRoundFinishedRef.current = false;

    if (!isOverlay && onBoardStateChange) {
      onBoardStateChange({
        tiles: freshTiles,
        rack: freshRack,
        completedWordLetters: null,
        goldFlashKey: 0,
        currentWordIndex: 0,
        wordsFound: [],
        showHintText: false,
        currentHint: firstHint,
        wordTimeLeft: timerDuration,
        isTimerPaused: false,
        isErrorShake: false,
        statusMessage: null,
      });
    }
  }, [puzzle, resetSignal, puzzleKey, timerDuration, isOverlay, onBoardStateChange]);

  // When user changes timer duration (30 / 45 / 60s), update current word countdown
  const handleSelectTimerDuration = (newDuration: TimerDuration) => {
    onChangeTimerDuration(newDuration);
    setWordTimeLeft(newDuration);
    wordStartTimestampRef.current = Date.now();
  };

  const targetWord = puzzle.words[currentWordIndex] || '';
  const currentHint = puzzle.hints[currentWordIndex] || 'Find the next 5-letter word in the stack.';

  // Recompute which tiles are exposed based on cleared tiles and tiles currently in the rack
  const recomputeExposed = useCallback(
    (currentTiles: TileData[], currentRack: Array<TileData | null>) => {
      const rackIds = new Set(currentRack.filter(Boolean).map((t) => t!.id));
      const clearedIds = new Set(currentTiles.filter((t) => t.isCleared).map((t) => t.id));

      return currentTiles.map((tile) => {
        if (tile.isCleared) {
          return { ...tile, isExposed: false, inRackIndex: null };
        }
        const rIdx = currentRack.findIndex((r) => r?.id === tile.id);
        if (rIdx !== -1) {
          return { ...tile, isExposed: false, inRackIndex: rIdx };
        }
        const isStillCovered = tile.coveredBy.some(
          (covId) => !clearedIds.has(covId) && !rackIds.has(covId)
        );
        return {
          ...tile,
          isExposed: !isStillCovered,
          inRackIndex: null,
        };
      });
    },
    []
  );

  // Automatically reveal & unstack the current targetWord (triggered when 30/45/60s timer hits 0 or "Reveal Word" clicked)
  const revealCurrentWordOnBoard = useCallback(
    (reason: 'timer' | 'manual_button') => {
      if (isRoundFinishedRef.current || !targetWord) return;

      // Return any tiles currently sitting in the rack back to the pool so we can cleanly clear the 5 tiles of targetWord
      const workingTiles: TileData[] = tiles.map((t) => ({
        ...t,
        inRackIndex: null,
      }));

      // Step through the 5 letters of targetWord and pick valid uncleared tiles (preferring exposed/highest layer)
      const chosenIds = new Set<string>();
      const clearedIds = new Set(
        workingTiles.filter((t) => t.isCleared).map((t) => t.id)
      );

      for (const letter of targetWord.split('')) {
        // Recompute which uncleared tiles are currently uncovered
        const candidates = workingTiles.filter(
          (t) =>
            !t.isCleared &&
            !chosenIds.has(t.id) &&
            t.letter === letter
        );

        // Sort uncovered & highest layer first
        candidates.sort((a, b) => {
          const aUncovered = a.coveredBy.every((cid) => clearedIds.has(cid));
          const bUncovered = b.coveredBy.every((cid) => clearedIds.has(cid));
          if (aUncovered !== bUncovered) return aUncovered ? -1 : 1;
          return b.layer - a.layer;
        });

        const picked = candidates[0];
        if (picked) {
          chosenIds.add(picked.id);
          clearedIds.add(picked.id);
        }
      }

      soundManager.playWordCorrect();

      const updatedTiles = workingTiles.map((t) =>
        chosenIds.has(t.id)
          ? { ...t, isCleared: true, isExposed: false, inRackIndex: null }
          : t
      );

      const nextWordsFound = [...wordsFound, targetWord];
      const emptyRack: Array<TileData | null> = [null, null, null, null, null];

      setCompletedWordLetters(targetWord.split(''));
      setGoldFlashKey((prev) => prev + 1);
      setWordsFound(nextWordsFound);
      setRack(emptyRack);
      setShowHintText(false);
      setAutoRevealedHint(false);
      setSwipeProgress(0);
      setTiles(recomputeExposed(updatedTiles, emptyRack));

      const solverCount = currentWordSolversRef.current.size;
      setStatusMessage(
        reason === 'timer'
          ? `⏰ Time's up! Word #${currentWordIndex + 1} revealed: ${targetWord} (${solverCount} ${
              solverCount === 1 ? 'player' : 'players'
            } scored)`
          : `✨ Word #${currentWordIndex + 1} revealed: ${targetWord} (${solverCount} ${
              solverCount === 1 ? 'player' : 'players'
            } scored)`
      );

      if (currentWordIndex + 1 >= puzzle.words.length) {
        isRoundFinishedRef.current = true;
        setTimeout(() => {
          soundManager.playVictory();
          const maxBase = difficulty === 'hard' ? 2800 : 1800;
          const minBase = difficulty === 'hard' ? 900 : 500;
          const baseScore = Math.max(minBase, maxBase - timeSeconds * 3 - hintsUsed * 150);
          onVictory(timeSeconds, hintsUsed, baseScore, nextWordsFound);
        }, 900);
      } else {
        setCurrentWordIndex((prev) => prev + 1);
        setWordTimeLeft(timerDuration);
        wordStartTimestampRef.current = Date.now();
        setCurrentWordSolvers([]);
        currentWordSolversRef.current = new Set();
      }
    },
    [
      targetWord,
      tiles,
      wordsFound,
      currentWordIndex,
      puzzle.words.length,
      difficulty,
      timeSeconds,
      hintsUsed,
      timerDuration,
      onVictory,
      recomputeExposed,
    ]
  );

  // Keep a ref to revealCurrentWordOnBoard so the 1-second interval always invokes the latest closure
  const revealWordRef = useRef(revealCurrentWordOnBoard);
  useEffect(() => {
    revealWordRef.current = revealCurrentWordOnBoard;
  }, [revealCurrentWordOnBoard]);

  // Automatically reveal the hint for the last 10 seconds of each word (without manual hint penalty)
  useEffect(() => {
    if (isOverlay) return;
    if (isRoundFinishedRef.current) return;
    if (wordTimeLeft > 0 && wordTimeLeft <= 10 && !showHintText) {
      setShowHintText(true);
      setAutoRevealedHint(true);
      setSwipeProgress(1);
    }
  }, [wordTimeLeft, showHintText, isOverlay]);

  // 1-second interval for total elapsed time AND the 30/45/60s Word Auto-Reveal Countdown
  useEffect(() => {
    if (isOverlay) return;
    const timer = setInterval(() => {
      if (isRoundFinishedRef.current) return;

      setTimeSeconds((t) => t + 1);

      if (!isTimerPaused) {
        setWordTimeLeft((prev) => {
          if (prev <= 1) {
            // Trigger auto-reveal of the current word on next tick
            setTimeout(() => {
              revealWordRef.current('timer');
            }, 0);
            return timerDuration;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isTimerPaused, timerDuration, isOverlay]);

  // Process incoming chat messages from TikTok LIVE or Simulator
  // Allows unlimited guesses per person until they submit the correct word, then scores them appropriately
  useEffect(() => {
    if (isOverlay) return;
    if (incomingChatQueue.length === 0) return;

    incomingChatQueue.forEach((msg) => {
      const rawNick = (msg.nickname || msg.uniqueId || 'Player').trim().replace(/^@+/, '');
      const nameKey = normalizePlayerKey(rawNick);
      const rawIdKey = normalizePlayerKey(msg.uniqueId);
      const cleanId =
        rawIdKey && rawIdKey !== 'viewer' ? rawIdKey : nameKey || 'viewer';
      const cleanNick = rawNick || cleanId || 'Player';
      const rawComment = (msg.comment || '').trim();
      if (!rawComment) return;

      // Whole-word and spaced-letter matching for the current 5-letter targetWord (diacritic-insensitive)
      const upperComment = stripDiacritics(rawComment).toUpperCase();
      const wordTokens = upperComment.split(/[^A-Z]+/).filter(Boolean);
      const compactLetters = upperComment.replace(/[^A-Z]/g, '');
      const isCorrect =
        !isRoundFinishedRef.current &&
        Boolean(targetWord) &&
        (upperComment === targetWord ||
          wordTokens.includes(targetWord) ||
          compactLetters === targetWord);

      if (isCorrect) {
        // Prevent double-scoring if this viewer (by ID or player name) already got the current word right
        if (
          (cleanId !== 'viewer' && currentWordSolversRef.current.has(`id:${cleanId}`)) ||
          (nameKey && currentWordSolversRef.current.has(`name:${nameKey}`))
        ) {
          return;
        }
        if (cleanId !== 'viewer') currentWordSolversRef.current.add(`id:${cleanId}`);
        if (nameKey) currentWordSolversRef.current.add(`name:${nameKey}`);

        const elapsedSeconds = Math.max(
          0.2,
          Math.min(timerDuration, (Date.now() - wordStartTimestampRef.current) / 1000)
        );

        setCurrentWordSolvers((prev) =>
          prev.some((s) => s === cleanId || (nameKey && normalizePlayerKey(s) === nameKey))
            ? prev
            : [...prev, cleanId]
        );

        soundManager.playTileSelect();

        onRecordCorrectChatAnswer(
          {
            uniqueId: cleanId,
            nickname: cleanNick,
            profilePictureUrl: msg.profilePictureUrl,
          },
          currentWordIndex,
          targetWord,
          elapsedSeconds,
          timerDuration,
          rawComment
        );

        setStatusMessage(
          `⚡ ${cleanNick} got Word #${currentWordIndex + 1} in ${elapsedSeconds.toFixed(1)}s!`
        );
      } else {
        onRecordRegularChatMessage({
          uniqueId: cleanId,
          nickname: cleanNick,
          comment: rawComment,
          profilePictureUrl: msg.profilePictureUrl,
        });
      }
    });

    onConsumeChatQueue();
  }, [
    isOverlay,
    incomingChatQueue,
    targetWord,
    currentWordIndex,
    timerDuration,
    onRecordCorrectChatAnswer,
    onRecordRegularChatMessage,
    onConsumeChatQueue,
  ]);

  // Simulate a wave of viewers answering the current word at different speeds
  const handleSimulateWave = useCallback(() => {
    if (!targetWord || isRoundFinishedRef.current) return;

    // Shuffle sample personas so different players get 1st, 2nd, 3rd across words
    const shuffled = [...SAMPLE_PERSONAS].sort(() => Math.random() - 0.5);
    const wavePlayers = shuffled.slice(0, 6);

    wavePlayers.forEach((persona, idx) => {
      const delayMs = 200 + idx * 550 + Math.floor(Math.random() * 250);
      setTimeout(() => {
        onSimulateChat({
          uniqueId: persona.uniqueId,
          nickname: persona.nickname,
          comment: targetWord,
          profilePictureUrl: persona.profilePictureUrl,
        });
      }, delayMs);
    });
  }, [targetWord, onSimulateChat]);

  // Validate 5-letter word when rack fills up manually
  const validateRackWord = useCallback(
    (currentRack: Array<TileData | null>, currentTiles: TileData[]) => {
      const formedWord = currentRack.map((t) => t?.letter || '').join('');

      if (formedWord === targetWord) {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([25, 40, 35]);
        }
        soundManager.playWordCorrect();

        const clearedIds = new Set(currentRack.map((t) => t!.id));
        const updatedTiles = currentTiles.map((t) =>
          clearedIds.has(t.id)
            ? { ...t, isCleared: true, isExposed: false, inRackIndex: null }
            : t
        );

        const nextWordsFound = [...wordsFound, targetWord];
        const emptyRack: Array<TileData | null> = [null, null, null, null, null];

        setCompletedWordLetters(formedWord.split(''));
        setGoldFlashKey((prev) => prev + 1);
        setWordsFound(nextWordsFound);
        setRack(emptyRack);
        setShowHintText(false);
        setAutoRevealedHint(false);
        setSwipeProgress(0);
        setTiles(recomputeExposed(updatedTiles, emptyRack));

        if (currentWordIndex + 1 >= puzzle.words.length) {
          isRoundFinishedRef.current = true;
          setTimeout(() => {
            soundManager.playVictory();
            const maxBase = difficulty === 'hard' ? 2800 : 1800;
            const minBase = difficulty === 'hard' ? 900 : 500;
            const baseScore = Math.max(
              minBase,
              maxBase - timeSeconds * 3 - hintsUsed * 150
            );
            onVictory(timeSeconds, hintsUsed, baseScore, nextWordsFound);
          }, 850);
        } else {
          setCurrentWordIndex((prev) => prev + 1);
          setWordTimeLeft(timerDuration);
          wordStartTimestampRef.current = Date.now();
          setCurrentWordSolvers([]);
          currentWordSolversRef.current = new Set();
        }
      } else {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([45, 45, 45]);
        }
        soundManager.playError();
        setIsErrorShake(true);
        setStatusMessage(`"${formedWord}" is not the word — returning tiles`);

        setTimeout(() => {
          setIsErrorShake(false);
          setStatusMessage(null);
          const emptyRack: Array<TileData | null> = [null, null, null, null, null];
          setRack(emptyRack);
          setTiles(recomputeExposed(currentTiles, emptyRack));
        }, 620);
      }
    },
    [
      targetWord,
      wordsFound,
      currentWordIndex,
      puzzle.words.length,
      difficulty,
      timeSeconds,
      hintsUsed,
      timerDuration,
      onVictory,
      recomputeExposed,
    ]
  );

  // Pick an exposed tile from the stack into the next open rack slot
  const handleTileClick = useCallback(
    (tile: TileData) => {
      if (!tile.isExposed || tile.isCleared || isErrorShake) return;

      const emptyIndex = rack.findIndex((slot) => slot === null);
      if (emptyIndex === -1) return;

      if (completedWordLetters !== null) {
        setCompletedWordLetters(null);
      }

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(14);
      }
      soundManager.playTileSelect();

      const newRack = [...rack];
      newRack[emptyIndex] = tile;
      setRack(newRack);

      const newTiles = recomputeExposed(tiles, newRack);
      setTiles(newTiles);

      if (newRack.every((slot) => slot !== null)) {
        validateRackWord(newRack, newTiles);
      }
    },
    [rack, tiles, isErrorShake, completedWordLetters, recomputeExposed, validateRackWord]
  );

  // Tap a tile in the rack to move it AND any subsequent rack tiles back to the Stack
  const handleRackClick = useCallback(
    (rackIndex: number) => {
      if (!rack[rackIndex] || isErrorShake) return;

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(12);
      }
      soundManager.playTileReturn();

      const newRack = rack.map((item, idx) => (idx >= rackIndex ? null : item));
      setRack(newRack);

      const newTiles = recomputeExposed(tiles, newRack);
      setTiles(newTiles);
    },
    [rack, tiles, isErrorShake, recomputeExposed]
  );

  // Keyboard support: A-Z picks an exposed tile when not typing in an input
  useEffect(() => {
    if (isOverlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key)) {
        const matchingTile = tiles
          .filter(
            (t) =>
              t.isExposed &&
              !t.isCleared &&
              t.inRackIndex === null &&
              t.letter === key
          )
          .sort((a, b) => b.layer - a.layer)[0];
        if (matchingTile) {
          handleTileClick(matchingTile);
        }
      } else if (e.key === 'Backspace') {
        const lastFilledIdx = rack.reduce(
          (acc, item, idx) => (item !== null ? idx : acc),
          -1
        );
        if (lastFilledIdx !== -1) {
          handleRackClick(lastFilledIdx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOverlay, tiles, rack, handleTileClick, handleRackClick]);

  // Reveal hint handler
  const revealHint = () => {
    if (!showHintText) {
      setHintsUsed((prev) => prev + 1);
      setShowHintText(true);
      setSwipeProgress(1);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(20);
      }
    }
  };

  const handlePointerDownHint = (e: React.PointerEvent) => {
    if (showHintText) return;
    setIsDraggingHint(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMoveHint = (e: React.PointerEvent) => {
    if (!isDraggingHint || !swipeTrackRef.current || showHintText) return;
    const rect = swipeTrackRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width - 48, e.clientX - rect.left - 24));
    const progress = relX / Math.max(1, rect.width - 48);
    setSwipeProgress(progress);
    if (progress > 0.65) {
      setIsDraggingHint(false);
      revealHint();
    }
  };

  const handlePointerUpHint = () => {
    if (!isDraggingHint) return;
    setIsDraggingHint(false);
    if (swipeProgress > 0.45) {
      revealHint();
    } else {
      if (swipeProgress < 0.08) {
        revealHint();
      } else {
        setSwipeProgress(0);
      }
    }
  };

  const handleReset = () => {
    const freshTiles: TileData[] = JSON.parse(JSON.stringify(puzzle.tiles));
    const freshRack: Array<TileData | null> = [null, null, null, null, null];
    const firstHint = puzzle.hints[0] || 'Find the next 5-letter word in the stack.';
    setTiles(freshTiles);
    setRack(freshRack);
    setCompletedWordLetters(null);
    setCurrentWordIndex(0);
    setWordsFound([]);
    setShowHintText(false);
    setAutoRevealedHint(false);
    setSwipeProgress(0);
    setWordTimeLeft(timerDuration);
    wordStartTimestampRef.current = Date.now();
    setCurrentWordSolvers([]);
    currentWordSolversRef.current = new Set();
    setStatusMessage(null);
    isRoundFinishedRef.current = false;
    setResetCount((prev) => prev + 1);
    onRoundReset?.();
    if (!isOverlay && onBoardStateChange) {
      onBoardStateChange({
        tiles: freshTiles,
        rack: freshRack,
        completedWordLetters: null,
        goldFlashKey,
        currentWordIndex: 0,
        wordsFound: [],
        showHintText: false,
        currentHint: firstHint,
        wordTimeLeft: timerDuration,
        isTimerPaused,
        isErrorShake: false,
        statusMessage: null,
      });
    }
  };

  // Broadcast host board snapshot up to App for live overlay mirroring
  useEffect(() => {
    if (isOverlay || !onBoardStateChange) return;
    if (syncedPuzzleKeyRef.current !== puzzleKey) return;
    onBoardStateChange({
      tiles,
      rack,
      completedWordLetters,
      goldFlashKey,
      currentWordIndex,
      wordsFound,
      showHintText,
      currentHint,
      wordTimeLeft,
      isTimerPaused,
      isErrorShake,
      statusMessage,
    });
  }, [
    isOverlay,
    onBoardStateChange,
    puzzleKey,
    tiles,
    rack,
    completedWordLetters,
    goldFlashKey,
    currentWordIndex,
    wordsFound,
    showHintText,
    currentHint,
    wordTimeLeft,
    isTimerPaused,
    isErrorShake,
    statusMessage,
  ]);

  const activeBoard: DeStackBoardSnapshot =
    isOverlay && syncedBoardState
      ? syncedBoardState
      : {
          tiles,
          rack,
          completedWordLetters,
          goldFlashKey,
          currentWordIndex,
          wordsFound,
          showHintText,
          currentHint,
          wordTimeLeft,
          isTimerPaused,
          isErrorShake,
          statusMessage,
        };

  const wordsRemaining = Math.max(0, puzzle.words.length - activeBoard.wordsFound.length);
  const isShowingCompletedWord =
    activeBoard.rack.every((t) => t === null) && activeBoard.completedWordLetters !== null;
  const isHardMode = difficulty === 'hard';
  const tileSizePct = isHardMode ? '10.2%' : '13.6%';
  const timerPct = Math.max(0, Math.min(100, (activeBoard.wordTimeLeft / Math.max(1, timerDuration)) * 100));
  const overlayBoardKey = `ov-${difficulty}-${layoutMode}-${puzzle.words.join(',')}-${resetSignal}-${puzzleRoundNonce}`;
  const hostBoardKey = `${difficulty}-${layoutMode}-${puzzle.words.join(',')}-${resetSignal}-${resetCount}-${puzzleRoundNonce}`;

  if (isOverlay) {
    const topPlayers = deduplicateScoreboardPlayers(scoreboard).slice(0, 8);
    const isTransparent = overlayBg === 'transparent';

    return (
      <div
        className={`relative flex-1 w-full flex flex-col items-center justify-center px-2.5 py-2.5 select-none overflow-hidden ${
          isTransparent ? 'bg-transparent' : 'bg-[#1a0522]'
        }`}
      >
        <div className="relative z-10 w-full max-w-[695px] mx-auto flex flex-col items-center gap-2.5">
          {/* Compact Round Progress & Word Reveal Countdown */}
          <div className="w-full px-3.5 py-2 rounded-2xl bg-[#240630]/92 border border-purple-300/45 shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <img
                  src="/assets/aistudio/3d_logo_944e5372.png"
                  alt="DeStack"
                  className="w-6 h-6 rounded-full object-contain shrink-0"
                />
                <span className="text-sm font-extrabold uppercase tracking-wider text-purple-100">
                  <strong className="font-black text-amber-300 tabular-nums">{wordsRemaining}</strong>{' '}
                  {wordsRemaining === 1 ? 'WORD LEFT' : 'WORDS LEFT'}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold text-amber-300/95 tracking-wide">
                <span className="tabular-nums">
                  WORD #{Math.min(activeBoard.currentWordIndex + 1, puzzle.words.length)} OF {puzzle.words.length}
                </span>
                {activeBoard.isTimerPaused && (
                  <span className="px-1.5 py-0.2 rounded bg-amber-400/20 border border-amber-300/40 text-[10px] uppercase">
                    Paused
                  </span>
                )}
                {!hasHostSync ? (
                  <span className="inline-flex items-center gap-1 text-[10px] text-purple-200/80 font-semibold">
                    Syncing host...
                  </span>
                ) : isLiveConnected && tiktokUsername ? (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-bold">
                    <Radio className="w-3 h-3" /> @{tiktokUsername}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="relative w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/70 flex items-center justify-center text-amber-300 font-black font-mono text-sm tabular-nums shrink-0">
              {activeBoard.wordTimeLeft}s
              <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 36 36">
                <path
                  className="text-amber-500/20"
                  strokeWidth="3"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-amber-400 transition-all duration-700"
                  strokeDasharray={`${timerPct}, 100`}
                  strokeWidth="3"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
            </div>
          </div>

          {/* 2-Column Main Stage sized for 715 × 760 */}
          <div className="w-full grid grid-cols-[minmax(0,1fr)_225px] gap-2.5 items-stretch">
            {/* Left Column: Pyramid Board + Answer Rack + Clue */}
            <div className="flex flex-col gap-2 min-w-0">
              <div className="relative w-full aspect-square bg-[#360b42]/95 border-2 border-purple-300/50 rounded-2xl shadow-[0_14px_32px_rgba(0,0,0,0.48),inset_0_5px_14px_rgba(0,0,0,0.45)] p-[26px] overflow-hidden pt-12 pointer-events-none">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none select-none"
                >
                  <img
                    src="/assets/aistudio/3d_logo_944e5372.png"
                    alt=""
                    className="w-[94%] h-[94%] object-contain opacity-20"
                  />
                </div>

                <div className="absolute top-2 left-2 right-2 z-30 flex items-center justify-center gap-1 bg-black/70 px-2 py-1 rounded-xl border border-purple-200/35 text-[10px] text-purple-100 font-bold">
                  <span className="text-amber-300 uppercase tracking-wider text-[9px] font-black shrink-0">Layers:</span>
                  {Array.from({ length: puzzle.totalLayers }).map((_, idx) => (
                    <div key={idx} className="flex items-center gap-1 shrink-0 px-1 py-0.5 rounded bg-white/5 border border-white/25">
                      <span className={`w-2.5 h-2.5 rounded-full border ${LAYER_KEY_ITEMS[idx]?.color || 'bg-[#ffd166] border-[#fff099]'}`} />
                      <span>L{idx + 1}</span>
                    </div>
                  ))}
                </div>

                <div key={overlayBoardKey} className="contents">
                  {activeBoard.tiles.map((tile, idx) => {
                    if (tile.isCleared || tile.inRackIndex !== null) return null;
                    const isExposed = tile.isExposed;

                    return (
                      <div
                        key={tile.id}
                        style={{
                          left: `${tile.x}%`,
                          top: `${tile.y}%`,
                          width: tileSizePct,
                          height: tileSizePct,
                          zIndex: tile.layer * 10 + (isExposed ? 5 : 0),
                          '--tile-delay': `${Math.min(idx, 30) * 14}ms`,
                        } as React.CSSProperties}
                        className={`puzzle-tile-enter -translate-x-1/2 -translate-y-1/2 absolute rounded-xl flex items-center justify-center font-extrabold ${
                          isHardMode ? 'text-xs sm:text-[15px]' : 'text-lg sm:text-2xl'
                        } tracking-tight ${getLayerOutlineClass(tile.layer, isExposed)}`}
                      >
                        <span className="select-none">{tile.letter}</span>
                      </div>
                    );
                  })}
                </div>

                {boardOverlay && (
                  <div className="absolute inset-0 z-40 rounded-2xl overflow-hidden animate-fadeIn pointer-events-auto">
                    {boardOverlay}
                  </div>
                )}
              </div>

              {/* 5-Letter Answer Rack */}
              <div
                key={isShowingCompletedWord ? `gold-ov-${activeBoard.goldFlashKey}` : 'active-rack-ov'}
                className={`w-full grid grid-cols-5 gap-2 px-0.5 pointer-events-none ${
                  activeBoard.isErrorShake ? 'animate-shake' : ''
                }`}
              >
                {[0, 1, 2, 3, 4].map((idx) => {
                  const activeTile = activeBoard.rack[idx];
                  const completedLetter = isShowingCompletedWord ? activeBoard.completedWordLetters?.[idx] : null;
                  const displayLetter = activeTile ? activeTile.letter : completedLetter;

                  return (
                    <div
                      key={idx}
                      className={`h-[66px] rounded-xl flex items-center justify-center font-extrabold text-2xl ${
                        isShowingCompletedWord && completedLetter
                          ? 'bg-gradient-to-b from-[#fffbeb] to-[#fef08a] text-[#2d0938] border-[3px] border-amber-400 animate-gold-flash'
                          : activeTile
                          ? 'bg-[#fbf6e8] text-[#231929] border-2 border-[#fff04d] shadow-[0_5px_0_#7c581e]'
                          : 'bg-[#360b42]/92 border border-purple-300/45 shadow-[inset_0_2px_6px_rgba(0,0,0,0.38)]'
                      }`}
                    >
                      {displayLetter ? <span className="-mt-0.5">{displayLetter}</span> : null}
                    </div>
                  );
                })}
              </div>

              {/* Live Status / Word Revealed Toast or Clue Banner */}
              {activeBoard.showHintText ? (
                <div className="w-full px-3.5 py-1.5 rounded-full bg-white text-[#2d0938] border-2 border-amber-400 text-xs font-extrabold text-center shadow-[0_4px_0_rgba(0,0,0,0.35)]">
                  💡 Clue: {activeBoard.currentHint}
                </div>
              ) : (activeBoard.statusMessage || isShowingCompletedWord) ? (
                <div className="w-full px-3 py-1.5 rounded-xl bg-[#240630]/92 border border-amber-400/45 text-center shadow-lg">
                  {activeBoard.statusMessage ? (
                    <span className="text-xs font-bold text-amber-200 tracking-wide">
                      {activeBoard.statusMessage}
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-amber-300 tracking-wider uppercase inline-flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Word Revealed: {activeBoard.completedWordLetters?.join('')}
                    </span>
                  )}
                </div>
              ) : null}
            </div>

            {/* Right Column: Timer Pill + Top Chat Solvers Leaderboard */}
            <div className="flex flex-col gap-2 min-w-0">
              <div
                className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl border shadow-md transition-colors ${
                  activeBoard.wordTimeLeft <= 5
                    ? 'bg-rose-950/95 border-rose-400/80 text-rose-200 animate-pulse'
                    : activeBoard.wordTimeLeft <= 10
                    ? 'bg-amber-950/95 border-amber-400/80 text-amber-200'
                    : 'bg-[#240630]/95 border-purple-300/45 text-amber-300'
                }`}
              >
                <Timer className="w-4 h-4 shrink-0" />
                <span className="text-base font-black font-mono tabular-nums">
                  {activeBoard.wordTimeLeft}s
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-85 truncate">
                  {activeBoard.isTimerPaused
                    ? 'Paused'
                    : activeBoard.wordTimeLeft <= 10
                    ? 'Hint Shown'
                    : 'Word Timer'}
                </span>
              </div>

              <div className="w-full flex-1 rounded-2xl bg-[#240630]/92 border border-purple-300/45 shadow-[0_10px_28px_rgba(0,0,0,0.45)] p-2.5 flex flex-col min-h-0">
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5 shrink-0" /> Top Solvers
                  </span>
                  <span className="text-[9px] font-bold text-purple-200/80 uppercase tracking-wide">
                    5-Letter Chat
                  </span>
                </div>

                {topPlayers.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center py-2 text-center text-xs font-semibold text-purple-200/80 px-1">
                    Find the exposed 5-letter word &amp; type it in chat to score speed points!
                  </div>
                ) : (
                  <div className="space-y-1.5 overflow-hidden">
                    {topPlayers.map((player, index) => (
                      <div
                        key={player.id}
                        className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl bg-black/30 border border-purple-300/20"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                              index === 0
                                ? 'bg-amber-400 text-[#2d0938]'
                                : index === 1
                                ? 'bg-slate-200 text-slate-900'
                                : index === 2
                                ? 'bg-amber-700 text-amber-100'
                                : 'bg-purple-800/80 text-purple-200'
                            }`}
                          >
                            {index + 1}
                          </span>
                          <DecoratedAvatar
                            src={player.profilePictureUrl}
                            handle={player.id}
                            displayName={player.nickname}
                            sizeClass="w-5 h-5"
                            borderClass="border border-amber-300/40"
                            hatScale={1.12}
                          />
                          <span className="text-xs font-bold text-white truncate">
                            {player.nickname}
                          </span>
                        </div>
                        <span className="text-xs font-black text-amber-300 tabular-nums shrink-0">
                          {player.totalScore.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 w-full bg-[#4a1259] dark:bg-[#22072b] flex flex-col items-center justify-start px-3 py-4 sm:py-6 select-none transition-colors overflow-x-hidden">
      {/* Tiled Icon Background at 20% Opacity */}
      <div
        aria-hidden="true"
        style={{
          backgroundImage: "url('/assets/aistudio/3d_logo_944e5372.png')",
          backgroundRepeat: 'repeat',
          backgroundSize: '88px 88px',
        }}
        className="absolute inset-0 opacity-20 pointer-events-none"
      />

      {/* Responsive 2-Column Layout: Left = Game Stack Board + Control Timer, Right = Running Scoreboard & Live Chat */}
      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ===================================================================== */}
        {/* LEFT COLUMN (5 cols on lg): Stackdown Board + 30/45/60s Control Timer */}
        {/* ===================================================================== */}
        <div className="lg:col-span-5 w-full max-w-[550px] mx-auto flex flex-col items-center">
          {/* Top Utility Strip (Exit / Difficulty Switch / Elapsed Time / Reset) */}
          <div className="w-full flex items-center justify-between px-1 mb-2 text-purple-100/85 text-xs font-semibold">
            <button
              onClick={() => setCurrentView('TITLE')}
              className="inline-flex items-center gap-1 hover:text-amber-300 transition-colors py-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Menu
            </button>

            {/* Normal (4 Layers) vs Hard Mode (6 Layers) Toggle */}
            <div className="flex items-center p-0.5 rounded-xl bg-[#360b42] dark:bg-[#16041c] border border-purple-300/50">
              <button
                type="button"
                onClick={() => onChangeDifficulty('normal')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all flex items-center gap-1 cursor-pointer ${
                  !isHardMode
                    ? 'bg-amber-400 text-[#2d0938] shadow-sm'
                    : 'text-purple-200/75 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" /> 4 Layers
              </button>
              <button
                type="button"
                onClick={() => onChangeDifficulty('hard')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all flex items-center gap-1 cursor-pointer ${
                  isHardMode
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#2d0938] shadow-sm'
                    : 'text-purple-200/75 hover:text-white'
                }`}
              >
                <Flame className="w-3 h-3" /> Hard (6 Layers)
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span className="text-purple-200/80 text-[11px]">
                Total {Math.floor(timeSeconds / 60)}:
                {timeSeconds % 60 < 10 ? '0' : ''}
                {timeSeconds % 60}
              </span>
              <button
                onClick={handleReset}
                title="Restart Puzzle"
                className="p-1.5 rounded-lg hover:bg-black/25 text-purple-100 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Layout Mode Selector Bar */}
          <div className="w-full flex items-center justify-between gap-1 mb-2.5 px-1 overflow-x-auto py-0.5">
            <span className="text-[10px] font-extrabold text-amber-300 uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Layers className="w-3 h-3 text-amber-400" /> Layout:
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'pyramid', label: 'Diamond' },
                  { id: 'twin_towers', label: 'Towers' },
                  { id: 'cross_fortress', label: 'Fortress' },
                  { id: 'hourglass', label: 'Hourglass' },
                  { id: 'staircase', label: 'Cascade' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeLayoutMode(item.id)}
                  className={`px-2 py-1 rounded-md text-[10px] font-extrabold transition-all cursor-pointer border whitespace-nowrap ${
                    layoutMode === item.id
                      ? 'bg-amber-400 text-[#2d0938] border-amber-300 shadow-sm'
                      : 'bg-black/30 text-purple-200 border-white/10 hover:border-amber-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stackdown Header Pill ("HOW TO PLAY" + Logo Emblem + "X WORDS REMAINING") */}
          <div className="flex flex-col items-center gap-1 mb-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt="Game Logo"
                className="w-7 h-7 rounded-full object-contain drop-shadow-md"
              />
              <button
                onClick={onOpenHowToPlay}
                className="px-4 py-1 rounded-full bg-white text-[#3b0d47] font-extrabold text-[11px] tracking-wider uppercase shadow-[0_3px_0_rgba(0,0,0,0.3)] hover:bg-amber-50 hover:scale-105 active:scale-95 transition-all cursor-pointer"
              >
                HOW TO PLAY
              </button>
            </div>
            <div className="text-purple-100/90 text-xs tracking-widest uppercase font-medium mt-0.5 flex items-center gap-2">
              <span>
                <strong className="font-black text-amber-300 tabular-nums">{wordsRemaining}</strong>{' '}
                {wordsRemaining === 1 ? 'WORD REMAINING' : 'WORDS REMAINING'}
              </span>
              <span aria-hidden="true" className="text-purple-300/40">·</span>
              <span className="text-xs text-amber-300/90 font-bold">
                WORD #{Math.min(currentWordIndex + 1, puzzle.words.length)} OF {puzzle.words.length}
              </span>
            </div>
          </div>

          {/* Recessed Square Stack Board — 4-Layer (30 Tiles) or 6-Layer Hard Mode (50 Tiles) */}
          <div className="relative w-full aspect-square bg-[#360b42] dark:bg-[#16041c] border-2 border-purple-300/45 rounded-2xl shadow-[inset_0_5px_14px_rgba(0,0,0,0.45)] p-[36px] sm:p-[44px] overflow-hidden pt-18 sm:pt-22">
            {/* Centered Logo Watermark (94% of board at 20% opacity) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none select-none"
            >
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt=""
                className="w-[94%] h-[94%] object-contain opacity-20"
              />
            </div>

            {/* Layer Key Bar Above Tiles But On The Board */}
            <div className="absolute top-2 left-2 right-2 z-30 flex items-center justify-center gap-1 sm:gap-1.5 bg-black/50 backdrop-blur-md px-2 py-1 rounded-xl border border-purple-200/35 text-[10px] text-purple-100 font-bold overflow-x-auto no-scrollbar">
              <span className="text-amber-300 uppercase tracking-wider text-[9px] font-black shrink-0">Layer Key:</span>
              {Array.from({ length: puzzle.totalLayers }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-1 shrink-0 px-1 py-0.5 rounded bg-white/5 border border-white/25">
                  <span className={`w-2.5 h-2.5 rounded-full border ${LAYER_KEY_ITEMS[idx]?.color || 'bg-[#ffd166] border-[#fff099]'}`} />
                  <span>L{idx + 1}</span>
                </div>
              ))}
            </div>

            <div key={hostBoardKey} className="contents">
              {tiles.map((tile, idx) => {
                if (tile.isCleared || tile.inRackIndex !== null) return null;

                const isExposed = tile.isExposed;

                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handleTileClick(tile)}
                    disabled={!isExposed}
                    aria-label={`Tile ${tile.letter}, layer ${tile.layer + 1}, ${
                      isExposed ? 'exposed' : 'covered'
                    }`}
                    style={{
                      left: `${tile.x}%`,
                      top: `${tile.y}%`,
                      width: tileSizePct,
                      height: tileSizePct,
                      zIndex: tile.layer * 10 + (isExposed ? 5 : 0),
                      '--tile-delay': `${Math.min(idx, 30) * 14}ms`,
                    } as React.CSSProperties}
                    className={`puzzle-tile-enter -translate-x-1/2 -translate-y-1/2 absolute rounded-xl flex items-center justify-center font-extrabold ${
                      isHardMode ? 'text-xs sm:text-[15px]' : 'text-lg sm:text-2xl'
                    } tracking-tight transition-transform duration-150 ${getLayerOutlineClass(
                      tile.layer,
                      isExposed
                    )} ${isExposed ? 'hover:scale-[1.06] active:scale-[0.97] cursor-pointer' : 'cursor-default'}`}
                  >
                    <span className="select-none">{tile.letter}</span>
                  </button>
                );
              })}
            </div>

            {/* Final Scoreboard Popup Directly Above/Over the Game Board */}
            {boardOverlay && (
              <div className="absolute inset-0 z-40 rounded-2xl overflow-hidden animate-fadeIn">
                {boardOverlay}
              </div>
            )}
          </div>

          {/* Status Toast if invalid word, chat solve, or word revealed */}
          <div className="min-h-[22px] mt-1.5 flex items-center justify-center text-center px-2">
            {statusMessage ? (
              <span className="text-xs font-bold text-amber-200 tracking-wide animate-fadeIn">
                {statusMessage}
              </span>
            ) : isShowingCompletedWord ? (
              <span className="text-xs font-bold text-amber-300 tracking-wider uppercase flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Word Revealed: {completedWordLetters?.join('')}
              </span>
            ) : null}
          </div>

          {/* 5-Letter Slot Rack (Guess Bar) */}
          <div
            key={isShowingCompletedWord ? `gold-${goldFlashKey}` : 'active-rack'}
            className={`w-full grid grid-cols-5 gap-2.5 sm:gap-3 mt-1 mb-2.5 px-1 ${
              isErrorShake ? 'animate-shake' : ''
            }`}
          >
            {[0, 1, 2, 3, 4].map((idx) => {
              const activeTile = rack[idx];
              const completedLetter = isShowingCompletedWord ? completedWordLetters?.[idx] : null;
              const displayLetter = activeTile ? activeTile.letter : completedLetter;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (activeTile) handleRackClick(idx);
                  }}
                  disabled={!activeTile}
                  className={`aspect-square rounded-xl flex items-center justify-center font-extrabold text-xl sm:text-2xl transition-all duration-150 ${
                    isShowingCompletedWord && completedLetter
                      ? 'bg-gradient-to-b from-[#fffbeb] to-[#fef08a] text-[#2d0938] border-[3px] border-amber-400 animate-gold-flash cursor-default'
                      : activeTile
                      ? 'bg-[#fbf6e8] hover:bg-white text-[#231929] border-2 border-[#fff04d] shadow-[0_5px_0_#7c581e] animate-tile-pop cursor-pointer'
                      : 'bg-[#360b42] dark:bg-[#16041c] border border-purple-300/45 shadow-[inset_0_2px_6px_rgba(0,0,0,0.38)] cursor-default'
                  }`}
                >
                  {displayLetter ? <span className="-mt-0.5">{displayLetter}</span> : null}
                </button>
              );
            })}
          </div>

          {/* Visible Countdown Timer Centralised Below the Guess Bar */}
          <div className="w-full flex justify-center px-1 mb-3">
            <button
              type="button"
              onClick={() => setIsTimerPaused((prev) => !prev)}
              title={isTimerPaused ? 'Click to Resume Word Timer' : 'Click to Pause Word Timer'}
              className={`group flex flex-col items-center justify-center min-w-[210px] sm:min-w-[240px] px-4 py-2 rounded-2xl border shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-all cursor-pointer ${
                wordTimeLeft <= 5
                  ? 'bg-rose-950/90 border-rose-400/80 text-rose-200 animate-pulse'
                  : wordTimeLeft <= 10
                  ? 'bg-amber-950/85 border-amber-400/80 text-amber-200'
                  : 'bg-[#2c0938]/95 dark:bg-[#16041c]/95 border-purple-300/50 text-amber-300 hover:border-amber-300/70'
              }`}
            >
              <div className="flex items-center justify-center gap-2.5">
                <div className="relative w-8 h-8 rounded-full bg-black/35 flex items-center justify-center shrink-0">
                  <svg className="w-8 h-8 -rotate-90 pointer-events-none" viewBox="0 0 36 36">
                    <path
                      className="text-white/15"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className={
                        wordTimeLeft <= 5
                          ? 'text-rose-400 transition-all duration-700'
                          : wordTimeLeft <= 10
                          ? 'text-orange-400 transition-all duration-700'
                          : 'text-amber-400 transition-all duration-700'
                      }
                      strokeDasharray={`${timerPct}, 100`}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <Timer className="w-3.5 h-3.5 absolute" />
                </div>

                <div className="text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <span className="text-lg sm:text-xl font-black font-mono tabular-nums leading-none">
                      {wordTimeLeft}s
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-85">
                      {isTimerPaused
                        ? '· Paused'
                        : wordTimeLeft <= 10
                        ? '· Hint Active'
                        : 'Word Timer'}
                    </span>
                  </div>
                  <div className="w-28 sm:w-32 h-1.5 mt-1 rounded-full bg-black/40 overflow-hidden">
                    <div
                      style={{ width: `${timerPct}%` }}
                      className={`h-full rounded-full transition-all duration-700 ${
                        wordTimeLeft <= 5
                          ? 'bg-rose-400'
                          : wordTimeLeft <= 10
                          ? 'bg-orange-400'
                          : 'bg-amber-400'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Bottom Swipe-to-Reveal Hint Pill (Auto-reveals in final 10 seconds) */}
          <div className="w-full px-1">
            {showHintText ? (
              <div className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-white text-[#2d0938] border-2 border-amber-400 text-xs sm:text-sm font-bold text-center shadow-[0_4px_0_rgba(0,0,0,0.3)] flex items-center justify-center gap-2 flex-wrap animate-tile-pop">
                <span>💡 Hint: {currentHint}</span>
                {autoRevealedHint && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-500/50 text-[#4a1259] text-[10px] font-black uppercase tracking-wider">
                    Final 10s
                  </span>
                )}
              </div>
            ) : (
              <div
                ref={swipeTrackRef}
                onPointerDown={handlePointerDownHint}
                onPointerMove={handlePointerMoveHint}
                onPointerUp={handlePointerUpHint}
                onPointerCancel={handlePointerUpHint}
                className="relative w-full h-11 rounded-full bg-[#360b42] dark:bg-[#16041c] border border-purple-300/45 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-center cursor-pointer overflow-hidden touch-none"
              >
                <span className="text-[11px] font-bold tracking-widest uppercase text-purple-200/50 pointer-events-none pl-8">
                  SWIPE TO REVEAL CLUE (AUTO AT 10s)
                </span>

                <div
                  style={{
                    transform: `translateX(${swipeProgress * 220}px)`,
                  }}
                  className="absolute left-1.5 w-8 h-8 rounded-full bg-gradient-to-b from-white to-slate-100 border border-amber-300 shadow-md flex items-center justify-center transition-transform duration-75"
                >
                  <Lightbulb className="w-4 h-4 text-amber-500 fill-amber-400" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* RIGHT COLUMN (7 cols on lg): Round Scoreboard + Live TikTok Chat      */}
        {/* ===================================================================== */}
        <div className="lg:col-span-7 w-full flex flex-col justify-between gap-4 lg:pt-[136px]">
          <TikTokLivePanel
            tiktokUsername={tiktokUsername}
            isConnected={isLiveConnected}
            roomId={roomId}
            scoreboard={scoreboard}
            chatFeed={chatFeed}
            currentWordIndex={currentWordIndex}
            totalWords={puzzle.words.length}
            targetWord={targetWord}
            currentWordSolvers={currentWordSolvers}
            onOpenConnectModal={onOpenConnectModal}
            onResetScoreboard={onResetScoreboard}
            overallScoreboardCount={overallScoreboardCount}
            onOpenOverallScoreboard={onOpenOverallScoreboard || (() => {})}
            onSimulateChat={onSimulateChat}
            onSimulateWave={handleSimulateWave}
          />

          {/* Word Reveal Timer & Control Section (Moved below scoreboard and chat box) */}
          <div className="w-full p-4 rounded-2xl bg-[#2c0938]/95 dark:bg-[#16041c]/95 border border-purple-300/50 shadow-[0_8px_24px_rgba(0,0,0,0.4)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/70 flex items-center justify-center text-amber-300 font-black font-mono text-lg shrink-0">
                {wordTimeLeft}s
                <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 36 36">
                  <path
                    className="text-amber-500/20"
                    strokeWidth="3"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-amber-400 transition-all duration-1000"
                    strokeDasharray={`${timerPct}, 100`}
                    strokeWidth="3"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center gap-1">
                    <Timer className="w-3.5 h-3.5 text-amber-300" /> Reveal Timer
                  </span>
                  <div className="flex items-center gap-1 bg-black/30 p-0.5 rounded-lg border border-purple-400/20">
                    {([30, 45, 60] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleSelectTimerDuration(d)}
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition-all cursor-pointer ${
                          timerDuration === d
                            ? 'bg-amber-400 text-[#2d0938] shadow-sm'
                            : 'text-purple-200 hover:text-white'
                        }`}
                      >
                        {d}s
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-purple-200/75 mt-0.5">
                  Auto-reveals Word #{currentWordIndex + 1} ({targetWord}) when countdown ends. Chat scores speed points!
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setIsTimerPaused(!isTimerPaused)}
                className={`p-2.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isTimerPaused
                    ? 'bg-amber-400 text-[#2d0938] border-amber-300'
                    : 'bg-white/10 hover:bg-white/15 text-purple-100 border-white/15'
                }`}
                title={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
              >
                {isTimerPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
                <span className="sm:hidden">{isTimerPaused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={() => revealCurrentWordOnBoard('manual_button')}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-[#2d0938] font-black text-xs uppercase tracking-wider shadow-[0_4px_0_#9a6614] active:translate-y-0.5 transition-all flex items-center gap-1.5 cursor-pointer flex-1 sm:flex-initial justify-center"
              >
                <FastForward className="w-4 h-4" />
                <span>Reveal Next Word</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
