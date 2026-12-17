/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link } from 'react-router';
import {
  RotateCw,
  Lightbulb,
  Volume2,
  VolumeX,
  Pause,
  Hash,
  Sparkles,
  CornerDownLeft,
  Delete,
  BookOpen,
  Grid,
  Compass,
  Sun,
  Moon,
  Trophy,
  Radio,
  ArrowLeft,
  Repeat,
} from 'lucide-react';
import {
  GameModeId,
  PuzzleBoard,
  generatePuzzle,
  findPathsForInput,
} from './utils/puzzleGenerator';
import {
  fetchWordDefinition,
  WordDefinition,
  getPlayerRank,
  calculateWordScore,
} from './utils/dictionary';
import { soundEngine } from './utils/sound';
import { WordGridBoard } from './components/WordGridBoard';
import { WordListPanel } from './components/WordListPanel';
import { TitleScreen, PauseOrVictoryModal } from './components/GameModals';
import { DateCalendarDropdown } from './components/DateCalendarDropdown';
import { TikTokConnectModal } from './components/TikTokConnectModal';
import { AuthHighScoresModal } from './components/AuthHighScoresModal';
import {
  TikTokLeaderboardPanel,
  LeaderboardPlayer,
  LiveFeedItem,
  GameAnswerItem,
} from './components/TikTokLeaderboardPanel';
import {
  auth,
  onAuthStateChanged,
  User,
  HighScoreRecord,
  subscribeToUserHighScores,
  saveHighScoreToFirestore,
  syncSquaredIntFirebaseUser,
} from './utils/firebase';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { getSafeAvatarUrl } from './utils/avatar';
import { io, Socket } from 'socket.io-client';
import {
  creditInteractiveScoreByTikTokHandle,
  getCurrentUserSessionPrefix,
  getLiveConnectionSessionId,
} from '../lib/unified-game-auth';
import {
  getActiveInteractiveStreamerSession,
  touchActiveInteractiveStreamerSession,
} from '../lib/interactive-key-auth';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '../lib/interactive-daily-limits';
import {
  attachResilientChatListeners,
  createEventDeduplicator,
  emitResilientEvent,
  forceReconnectBridge,
  triggerResilientConnect,
  triggerResilientDisconnect,
} from '../lib/live-chat-bridge';
import { useOverlayConfig, useOverlaySync } from '../lib/live-overlay';
import { LiveOverlayButton } from '../components/interactive-games/live-overlay-button';
import { recordDailyPuzzleSolved, useDailyStreak } from '../lib/daily-streak';
import { triggerVictoryConfetti } from '../lib/confetti';
import { DailyStreakBadge } from '../components/daily-streak-badge';
import { LanguageMenu } from '../components/language-menu';
import { stripDiacritics, useDictionaryLanguage } from '../lib/dictionary-languages';
import { getInteractiveWinCount, recordInteractiveWin } from '../lib/interactive-win-tally';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY';

interface FeedbackToast {
  id: number;
  text: string;
  subtext?: string;
  avatarUrl?: string;
  tone: 'gold' | 'emerald' | 'purple' | 'error' | 'neutral';
}

interface SavedPuzzleProgress {
  foundWords: string[];
  bonusWords: string[];
  score: number;
  revealedPrefixes: [string, number][];
}

const SQUAREDINT_MIN_DATE = '2024-01-01';
const AUTO_ADVANCE_DURATION_SEC = 15;
const AUTO_MODE_STORAGE_KEY = 'missing_piece_squaredint_auto_mode';

function getLocalTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getAllUsableDates(minDateStr: string, maxDateStr: string): string[] {
  const dates: string[] = [];
  const start = new Date(`${minDateStr}T12:00:00Z`);
  const end = new Date(`${maxDateStr}T12:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [maxDateStr];
  }
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

function getCompletedDatesStorageKey(mode: GameModeId): string {
  return `missing_piece_squaredint_completed_${getCurrentUserSessionPrefix()}_${mode}`;
}

function loadCompletedDatesForMode(mode: GameModeId): Set<string> {
  try {
    const raw = localStorage.getItem(getCompletedDatesStorageKey(mode));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((d): d is string => typeof d === 'string'));
    }
  } catch {
    // Ignore storage error
  }
  return new Set();
}

function saveCompletedDatesForMode(mode: GameModeId, dates: Set<string>): void {
  try {
    localStorage.setItem(getCompletedDatesStorageKey(mode), JSON.stringify(Array.from(dates)));
  } catch {
    // Ignore quota errors
  }
}

export default function App() {
  const { isOverlay, bg: overlayBg, streamer: overlayStreamer } = useOverlayConfig();
  const hasReceivedHostSyncRef = useRef(false);

  const todayDateStr = useMemo(() => getLocalTodayString(), []);
  const [gameState, setGameState] = useState<GameState>(() =>
    isOverlay ? 'PLAYING' : 'TITLE_MENU'
  );
  const prevGameStateRef = useRef<GameState>(gameState);
  const [mode, setMode] = useState<GameModeId>('daily-4x4');
  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayDateStr);
  const [autoMode, setAutoMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [autoAdvanceSecondsLeft, setAutoAdvanceSecondsLeft] = useState<number | null>(null);
  const [syncedTopWinnerWins, setSyncedTopWinnerWins] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (isOverlay) return;
    try {
      localStorage.setItem(AUTO_MODE_STORAGE_KEY, String(autoMode));
    } catch {
      // Ignore storage error
    }
  }, [autoMode, isOverlay]);

  // TikTok Live Socket & Interactive State
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  const isLiveConnectedRef = useRef(isLiveConnected);
  useEffect(() => {
    isLiveConnectedRef.current = isLiveConnected;
  }, [isLiveConnected]);
  const [tiktokUsername, setTiktokUsername] = useState<string>(() => {
    try {
      return localStorage.getItem('missing_piece_tiktok_username') || '';
    } catch {
      return '';
    }
  });
  const [tiktokError, setTiktokError] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string>('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardPlayer[]>([]);
  const [gameAnswers, setGameAnswers] = useState<GameAnswerItem[]>([]);
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([]);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState<boolean>(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState<boolean>(false);
  // Firebase Authentication & High Scores State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [highScores, setHighScores] = useState<HighScoreRecord[]>([]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (isOverlay) return;
    const unsubscribe = onAuthStateChanged(auth, (usr) => {
      setCurrentUser(usr);
      syncSquaredIntFirebaseUser(usr);
    });
    return () => unsubscribe();
  }, [isOverlay]);

  useEffect(() => {
    if (isOverlay) return;
    if (!currentUser?.uid) {
      setHighScores([]);
      return;
    }
    const unsubscribe = subscribeToUserHighScores(currentUser.uid, (scores) => {
      setHighScores(scores);
    });
    return () => unsubscribe();
  }, [currentUser?.uid, isOverlay]);

  // Board Dark / Light mode toggle state (defaults to dark mode)
  const [boardDarkMode, setBoardDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('missing_piece_board_dark_v2');
    if (saved !== null) return saved === 'true';
    return true;
  });

  useEffect(() => {
    document.documentElement.classList.add('dark');
    if (!isOverlay) {
      try {
        localStorage.setItem('missing_piece_board_dark_v2', String(boardDarkMode));
      } catch {
        // ignore
      }
    }
  }, [boardDarkMode, isOverlay]);

  const [dictionaryLanguage] = useDictionaryLanguage();

  // Generate deterministic puzzle board for selected date (100% tile coverage guaranteed)
  const basePuzzle: PuzzleBoard = useMemo(() => {
    return generatePuzzle(mode, selectedDateStr, dictionaryLanguage);
  }, [mode, selectedDateStr, dictionaryLanguage]);

  // Monotonically increasing 90-deg rotation steps (0, 1, 2, 3, 4...) — never resets, so zero flash/jiggle!
  const [rotationSteps, setRotationSteps] = useState<number>(0);

  // Player progress state
  const [foundWords, setFoundWords] = useState<Set<string>>(new Set());
  const [bonusWords, setBonusWords] = useState<string[]>([]);
  const [score, setScore] = useState<number>(0);
  const [revealedPrefixes, setRevealedPrefixes] = useState<Map<string, number>>(new Map());
  const [showAllFirstLetters, setShowAllFirstLetters] = useState<boolean>(false);
  const [showStartBadges, setShowStartBadges] = useState<boolean>(true);

  // Active interaction state
  const [activePath, setActivePath] = useState<number[]>([]);
  const [hintedPath, setHintedPath] = useState<number[] | null>(null);
  const [hintedCells, setHintedCells] = useState<Set<number>>(new Set());
  const [shakeTrigger, setShakeTrigger] = useState<number>(0);
  const [toast, setToast] = useState<FeedbackToast | null>(null);
  const [muted, setMuted] = useState<boolean>(soundEngine.muted);
  const [mobileTab, setMobileTab] = useState<'board' | 'words'>('board');

  // Dictionary API definition inspector state
  const [inspectedWord, setInspectedWord] = useState<string | null>(null);
  const [selectedWordDef, setSelectedWordDef] = useState<WordDefinition | null>(null);
  const [isLoadingDef, setIsLoadingDef] = useState<boolean>(false);

  const grid = basePuzzle.grid;
  const requiredWords = basePuzzle.requiredWords;
  const isTodaySolved =
    !isOverlay &&
    selectedDateStr === todayDateStr &&
    requiredWords.size > 0 &&
    foundWords.size >= requiredWords.size;
  const dailyStreak = useDailyStreak('squaredint', todayDateStr, isTodaySolved);

  useEffect(() => {
    if (isTodaySolved) {
      recordDailyPuzzleSolved('squaredint', todayDateStr);
    }
  }, [isTodaySolved, todayDateStr]);

  useEffect(() => {
    if (!isOverlay && gameState === 'VICTORY' && prevGameStateRef.current !== 'VICTORY') {
      const bestKey = `mp_squaredint_personal_best_${getCurrentUserSessionPrefix()}`;
      let prevBest = 0;
      try {
        prevBest = Number(localStorage.getItem(bestKey) || '0') || 0;
        if (score > prevBest) {
          localStorage.setItem(bestKey, String(score));
        }
      } catch {}
      triggerVictoryConfetti({
        isDaily: selectedDateStr === todayDateStr,
        isNewHighScore: prevBest > 0 && score > prevBest,
      });
      const sortedPlayers = [...leaderboard].sort((a, b) => b.score - a.score || b.wordsFound - a.wordsFound);
      const topWinner = sortedPlayers[0];
      const winnerName = topWinner?.nickname || 'Streamer (You)';
      recordInteractiveWin('squaredint', winnerName, topWinner?.profilePictureUrl);
      setSyncedTopWinnerWins(Math.max(1, getInteractiveWinCount('squaredint', winnerName)));
    } else if (!isOverlay && gameState !== 'VICTORY') {
      setSyncedTopWinnerWins(undefined);
    }
    prevGameStateRef.current = gameState;
  }, [gameState, isOverlay, score, selectedDateStr, todayDateStr, leaderboard]);

  // Load saved progress whenever basePuzzle changes (host mode only; overlay follows host snapshot)
  useEffect(() => {
    if (isOverlay) return;
    setRotationSteps(0);
    setActivePath([]);
    setHintedPath(null);
    setHintedCells(new Set());
    setInspectedWord(null);
    setSelectedWordDef(null);
    setToast(null);

    const storageKey = `missing_piece_save_${getCurrentUserSessionPrefix()}_${basePuzzle.id}`;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed: SavedPuzzleProgress = JSON.parse(raw);
        const loadedFound = new Set(parsed.foundWords || []);
        // If this board was previously 100% solved, start a fresh round when re-entered
        if (basePuzzle.requiredWords.size > 0 && loadedFound.size >= basePuzzle.requiredWords.size) {
          localStorage.removeItem(storageKey);
        } else {
          setFoundWords(loadedFound);
          setBonusWords(parsed.bonusWords || []);
          setScore(parsed.score || 0);
          setRevealedPrefixes(new Map(parsed.revealedPrefixes || []));
          setGameState((prev) => (prev === 'VICTORY' ? 'PLAYING' : prev));
          return;
        }
      }
    } catch {
      // Ignore storage error
    }

    setFoundWords(new Set());
    setBonusWords([]);
    setScore(0);
    setRevealedPrefixes(new Map());
    setGameState((prev) => (prev === 'VICTORY' ? 'PLAYING' : prev));
  }, [basePuzzle, isOverlay]);

  // Persist progress to localStorage
  useEffect(() => {
    if (isOverlay) return;
    if (foundWords.size === 0 && bonusWords.length === 0 && revealedPrefixes.size === 0) return;
    const storageKey = `missing_piece_save_${getCurrentUserSessionPrefix()}_${basePuzzle.id}`;
    const payload: SavedPuzzleProgress = {
      foundWords: Array.from(foundWords),
      bonusWords,
      score,
      revealedPrefixes: Array.from(revealedPrefixes.entries()),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [foundWords, bonusWords, score, revealedPrefixes, basePuzzle.id, isOverlay]);

  const showToast = useCallback(
    (
      text: string,
      tone: FeedbackToast['tone'] = 'neutral',
      subtext?: string,
      avatarUrl?: string
    ) => {
      setToast({ id: Date.now(), text, tone, subtext, avatarUrl });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // Compute remaining word starts and total uses per cell for Squaredle-style tile depletion
  const { remainingStartsPerCell, remainingUsesPerCell } = useMemo(() => {
    const totalCells = basePuzzle.size * basePuzzle.size;
    const starts = new Array(totalCells).fill(0);
    const uses = new Array(totalCells).fill(0);

    for (const [word, entry] of requiredWords.entries()) {
      if (!foundWords.has(word)) {
        const startCell = entry.path[0];
        if (startCell !== undefined) {
          starts[startCell]++;
        }
        for (const cellIdx of entry.path) {
          uses[cellIdx]++;
        }
      }
    }
    return { remainingStartsPerCell: starts, remainingUsesPerCell: uses };
  }, [requiredWords, foundWords, basePuzzle.size]);

  // Compute remaining words left for each word letter-length (4L, 5L, 6L, ...)
  const remainingByLength = useMemo(() => {
    const counts = new Map<number, { total: number; remaining: number }>();
    for (const word of requiredWords.keys()) {
      const len = word.length;
      const entry = counts.get(len) || { total: 0, remaining: 0 };
      entry.total += 1;
      if (!foundWords.has(word)) {
        entry.remaining += 1;
      }
      counts.set(len, entry);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([length, data]) => ({ length, ...data }));
  }, [requiredWords, foundWords]);

  const totalRemainingWords = Math.max(0, requiredWords.size - foundWords.size);

  // Sample unfound word for quick testing when live connected
  const sampleUnfoundWord = useMemo(() => {
    for (const word of requiredWords.keys()) {
      if (!foundWords.has(word)) return word;
    }
    return undefined;
  }, [requiredWords, foundWords]);

  // Smoothly revolve the board 90 degrees clockwise using monotonic rotationSteps
  const handleRotateBoard = useCallback(() => {
    soundEngine.playRotate();
    setRotationSteps((prev) => prev + 1);
  }, []);

  // Multi-tier Hint action: reveals prefix of an unfound word & highlights its starting path on the board
  const handleUseHint = useCallback(() => {
    const unfoundEntries = Array.from(requiredWords.values()).filter(
      (e) => !foundWords.has(e.word)
    );
    if (unfoundEntries.length === 0) return;

    const targetEntry =
      unfoundEntries.find((e) => (revealedPrefixes.get(e.word) || 0) > 0) ||
      unfoundEntries[0];

    const currentReveal = revealedPrefixes.get(targetEntry.word) || 0;
    const nextReveal = Math.min(targetEntry.word.length - 1, currentReveal + 2);

    setRevealedPrefixes((prev) => {
      const next = new Map(prev);
      next.set(targetEntry.word, nextReveal);
      return next;
    });

    const slicePath = targetEntry.path.slice(0, Math.max(2, nextReveal));
    setHintedPath(slicePath);
    setHintedCells((prev) => {
      const next = new Set(prev);
      next.add(targetEntry.path[0]);
      return next;
    });

    soundEngine.playTileSelect(2);
    showToast(
      `Hint: Starts with "${targetEntry.word.slice(0, nextReveal)}..."`,
      'gold',
      `${targetEntry.word.length}-letter word highlighted on grid`
    );

    setTimeout(() => {
      setHintedPath(null);
    }, 3000);
  }, [requiredWords, foundWords, revealedPrefixes, showToast]);

  // Inspect a word in the live Dictionary API
  const handleInspectWord = useCallback(
    async (word: string, pathOnBoard?: number[]) => {
      const upper = word.toUpperCase();
      setInspectedWord(upper);
      if (pathOnBoard && pathOnBoard.length > 0) {
        setHintedPath(pathOnBoard);
        setTimeout(() => setHintedPath(null), 2200);
      }
      setIsLoadingDef(true);
      const def = await fetchWordDefinition(upper);
      setSelectedWordDef(def);
      setIsLoadingDef(false);
    },
    []
  );

  // Keep latest puzzle & word refs for WebSocket event handler
  // Keep latest puzzle & word refs for socket event handlers
  const puzzleStateRef = useRef({
    basePuzzle,
    grid,
    requiredWords,
    foundWords,
    bonusWords,
    score,
    handleRotateBoard,
    handleUseHint,
    showToast,
  });

  useEffect(() => {
    puzzleStateRef.current = {
      basePuzzle,
      grid,
      requiredWords,
      foundWords,
      bonusWords,
      score,
      handleRotateBoard,
      handleUseHint,
      showToast,
    };
  }, [
    basePuzzle,
    grid,
    requiredWords,
    foundWords,
    bonusWords,
    score,
    handleRotateBoard,
    handleUseHint,
    showToast,
  ]);

  // Handle incoming chat messages from TikTok LIVE or simulator
  const handleIncomingChatMessage = useCallback(
    async (data: { uniqueId: string; nickname: string; comment: string; profilePictureUrl: string; simulated?: boolean }) => {
      if (isOverlay) return;
      if (!isLiveConnectedRef.current && !data.simulated) return;

      const {
        basePuzzle: curPuzzle,
        grid: curGrid,
        requiredWords: curRequired,
        foundWords: curFound,
        bonusWords: curBonus,
        handleRotateBoard: rotateFn,
        handleUseHint: hintFn,
        showToast: toastFn,
      } = puzzleStateRef.current;

      touchActiveInteractiveStreamerSession();
      const uniqueId = (data.uniqueId || 'viewer').replace(/^@+/, '');
      const cleanNick = (data.nickname || uniqueId).replace(/^@+/, '') || 'Player';
      const rawComment = (data.comment || '').trim();
      if (!rawComment) return;
      const lowerComment = rawComment.toLowerCase();
      const pfp = getSafeAvatarUrl(data.profilePictureUrl, uniqueId || cleanNick);

      // Support chat commands !rotate and !hint
      if (lowerComment === '!rotate' || lowerComment === 'rotate') {
        rotateFn();
        toastFn(`${cleanNick} rotated the board!`, 'purple', '90° Clockwise', pfp);
        setLiveFeed((prev) => [
          ...prev.slice(-99),
          {
            id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            type: 'chat',
            uniqueId,
            nickname: cleanNick,
            profilePictureUrl: pfp,
            comment: rawComment,
            isCommand: true,
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      if (lowerComment === '!hint' || lowerComment === 'hint') {
        hintFn();
        setLiveFeed((prev) => [
          ...prev.slice(-99),
          {
            id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            type: 'chat',
            uniqueId,
            nickname: cleanNick,
            profilePictureUrl: pfp,
            comment: rawComment,
            isCommand: true,
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      // Check candidate words (4+ letters, diacritic-insensitive)
      const candidateWords = stripDiacritics(rawComment).toUpperCase().match(/[A-Z]{4,15}/g);
      let matchedWord: string | undefined;
      let matchedPoints: number | undefined;

      if (candidateWords && candidateWords.length > 0) {
        for (const candidate of candidateWords) {
          // 1. Required Word on current board
          if (curRequired.has(candidate)) {
            if (curFound.has(candidate)) {
              continue;
            }

            const entry = curRequired.get(candidate)!;
            matchedWord = candidate;
            matchedPoints = entry.points;

            setFoundWords((prev) => {
              if (prev.has(candidate)) return prev;
              const next = new Set(prev);
              next.add(candidate);
              if (next.size === curRequired.size) {
                setTimeout(() => {
                  soundEngine.playVictory();
                  setGameState('VICTORY');
                }, 650);
              }
              return next;
            });

            setScore((prev) => prev + entry.points);
            setHintedPath(entry.path);
            setTimeout(() => setHintedPath(null), 2200);

            if (entry.isFeatured) {
              soundEngine.playWordFound(candidate.length, true);
              toastFn(
                `★ ${cleanNick} found ${candidate}!`,
                'gold',
                `+${entry.points} pts (Missing Piece Bonus)`,
                pfp
              );
            } else {
              soundEngine.playWordFound(candidate.length, false);
              toastFn(
                `${cleanNick} found ${candidate}!`,
                candidate.length >= 6 ? 'gold' : 'emerald',
                `+${entry.points} ${entry.points === 1 ? 'pt' : 'pts'}`,
                pfp
              );
            }

            // Update individual game answers feed
            const gameAnswerItem: GameAnswerItem = {
              id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              uniqueId,
              nickname: cleanNick,
              profilePictureUrl: pfp,
              word: candidate,
              points: entry.points,
              timestamp: Date.now(),
              isBonus: false,
            };
            setGameAnswers((prev) => [gameAnswerItem, ...prev].slice(0, 50));

            // Update player on leaderboard (nickname only, never @name)
            setLeaderboard((prev) => {
              const existingIdx = prev.findIndex((p) => p.id === uniqueId);
              const newAnswer = { word: candidate, points: entry.points, timestamp: Date.now() };
              let updated: LeaderboardPlayer[];
              if (existingIdx >= 0) {
                const ex = prev[existingIdx];
                const newPlayer: LeaderboardPlayer = {
                  ...ex,
                  nickname: cleanNick,
                  profilePictureUrl: pfp || ex.profilePictureUrl,
                  score: ex.score + entry.points,
                  wordsFound: ex.wordsFound + 1,
                  featuredFound: ex.featuredFound || Boolean(entry.isFeatured),
                  lastWord: candidate,
                  lastWordPoints: entry.points,
                  answers: [newAnswer, ...(ex.answers || [])].slice(0, 10),
                  updatedAt: Date.now(),
                };
                updated = [...prev];
                updated[existingIdx] = newPlayer;
              } else {
                const newPlayer: LeaderboardPlayer = {
                  id: uniqueId,
                  nickname: cleanNick,
                  profilePictureUrl: pfp,
                  score: entry.points,
                  wordsFound: 1,
                  bonusWords: 0,
                  featuredFound: Boolean(entry.isFeatured),
                  lastWord: candidate,
                  lastWordPoints: entry.points,
                  answers: [newAnswer],
                  updatedAt: Date.now(),
                };
                updated = [newPlayer, ...prev];
              }
              return updated.sort((a, b) => b.score - a.score || b.wordsFound - a.wordsFound);
            });

            creditInteractiveScoreByTikTokHandle({
              tiktokUsername: uniqueId || cleanNick,
              gameId: 'squaredint',
              pointsEarned: entry.points,
              reason: `Squared Interactive word: ${candidate}`,
            });

            break;
          }

          // 2. Bonus Word traceable on grid
          if (!curBonus.includes(candidate)) {
            const matchingPaths = findPathsForInput(curGrid, curPuzzle.size, candidate);
            if (matchingPaths.length > 0) {
              const def = await fetchWordDefinition(candidate);
              if (def) {
                const bonusPts = calculateWordScore(candidate);
                matchedWord = candidate;
                matchedPoints = bonusPts;
                soundEngine.playBonusWord();
                setBonusWords((prev) => (prev.includes(candidate) ? prev : [candidate, ...prev]));
                setScore((prev) => prev + bonusPts);
                setHintedPath(matchingPaths[0]);
                setTimeout(() => setHintedPath(null), 2000);
                toastFn(
                  `${cleanNick} found bonus ${candidate}!`,
                  'purple',
                  `+${bonusPts} ${bonusPts === 1 ? 'Bonus pt' : 'Bonus pts'}`,
                  pfp
                );

                const gameAnswerItem: GameAnswerItem = {
                  id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                  uniqueId,
                  nickname: cleanNick,
                  profilePictureUrl: pfp,
                  word: candidate,
                  points: bonusPts,
                  timestamp: Date.now(),
                  isBonus: true,
                };
                setGameAnswers((prev) => [gameAnswerItem, ...prev].slice(0, 50));

                setLeaderboard((prev) => {
                  const existingIdx = prev.findIndex((p) => p.id === uniqueId);
                  const newAnswer = { word: candidate, points: bonusPts, timestamp: Date.now(), isBonus: true };
                  let updated: LeaderboardPlayer[];
                  if (existingIdx >= 0) {
                    const ex = prev[existingIdx];
                    const newPlayer: LeaderboardPlayer = {
                      ...ex,
                      nickname: cleanNick,
                      profilePictureUrl: pfp || ex.profilePictureUrl,
                      score: ex.score + bonusPts,
                      bonusWords: ex.bonusWords + 1,
                      lastWord: candidate,
                      lastWordPoints: bonusPts,
                      answers: [newAnswer, ...(ex.answers || [])].slice(0, 10),
                      updatedAt: Date.now(),
                    };
                    updated = [...prev];
                    updated[existingIdx] = newPlayer;
                  } else {
                    const newPlayer: LeaderboardPlayer = {
                      id: uniqueId,
                      nickname: cleanNick,
                      profilePictureUrl: pfp,
                      score: bonusPts,
                      wordsFound: 0,
                      bonusWords: 1,
                      featuredFound: false,
                      lastWord: candidate,
                      lastWordPoints: bonusPts,
                      answers: [newAnswer],
                      updatedAt: Date.now(),
                    };
                    updated = [newPlayer, ...prev];
                  }
                  return updated.sort((a, b) => b.score - a.score || b.wordsFound - a.wordsFound);
                });

                creditInteractiveScoreByTikTokHandle({
                  tiktokUsername: uniqueId || cleanNick,
                  gameId: 'squaredint',
                  pointsEarned: bonusPts,
                  reason: `Squared Interactive bonus: ${candidate}`,
                });
                break;
              }
            }
          }
        }
      }

      setLiveFeed((prev) => [
        ...prev.slice(-99),
        {
          id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          type: 'chat',
          uniqueId,
          nickname: cleanNick,
          profilePictureUrl: pfp,
          comment: rawComment,
          matchedWord,
          matchedPoints,
          timestamp: Date.now(),
        },
      ]);
    },
    []
  );

  // Connect to persistent Socket.IO server (scoped to isolated user session and squaredint game)
  useEffect(() => {
    if (isOverlay) return;
    const deduplicator = createEventDeduplicator();
    const newSocket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 10000,
      timeout: 15000,
      query: {
        sessionId: getLiveConnectionSessionId('squaredint'),
        gameId: 'squaredint',
      },
    });
    setSocket(newSocket);

    newSocket.on('tiktok-connected', ({ username, roomId: rId, gameId }: { username: string; roomId?: string; gameId?: string }) => {
      if (!gameId || gameId === 'squaredint') {
        setIsLiveConnected(true);
        setTiktokUsername(username);
        setRoomId(rId || `LIVE_${username}`);
        setTiktokError(null);
        try {
          localStorage.setItem('missing_piece_tiktok_username', username);
        } catch {
          // ignore
        }
        showToast(
          `TikTok LIVE Connected: @${username}`,
          'emerald',
          'Leaderboard Active · Viewer chat guesses will register live'
        );
      }
    });

    newSocket.on('tiktok-status', (status: { connected: boolean; username?: string; roomId?: string; gameId?: string }) => {
      if (status && (!status.gameId || status.gameId === 'squaredint')) {
        setIsLiveConnected(Boolean(status.connected));
        if (status.username) setTiktokUsername(status.username);
        if (status.roomId) setRoomId(status.roomId);
      }
    });

    newSocket.on('tiktok-error', (msg: string) => {
      console.warn('TikTok connection notice:', msg);
    });

    newSocket.on('tiktok-disconnected', (payload?: { gameId?: string }) => {
      if (!payload?.gameId || payload.gameId === 'squaredint') {
        setIsLiveConnected(false);
        setRoomId('');
        showToast('Disconnected from TikTok LIVE', 'neutral');
      }
    });

    // Actual chat messages only (likes & gifts ignored)
    newSocket.on('chat-message', (data: any) => {
      if (deduplicator.shouldProcess('chat', data)) {
        handleIncomingChatMessage(data);
      }
    });

    const detachBridge = attachResilientChatListeners({
      gameId: 'squaredint',
      onChat: (data) => {
        handleIncomingChatMessage(data);
      },
      onStatus: (status) => {
        setIsLiveConnected(Boolean(status.connected));
        if (status.username) {
          setTiktokUsername(status.username.replace(/^@+/, ''));
        }
        if (status.roomId) {
          setRoomId(status.roomId);
        } else if (!status.connected) {
          setRoomId('');
        }
        if (status.error) {
          setTiktokError(status.error);
        } else if (status.connected) {
          setTiktokError(null);
        }
      },
      deduplicator,
    });

    return () => {
      detachBridge();
      newSocket.disconnect();
    };
  }, [handleIncomingChatMessage, showToast, isOverlay]);

  const handleConnectTikTok = useCallback(
    (username: string, isTestMode?: boolean) => {
      const clean = username.trim().replace(/^@+/, '') || 'test_streamer';
      setTiktokUsername(clean);
      setTiktokError(null);
      setIsLiveConnected(true);
      setRoomId(isTestMode ? 'TEST_SIMULATION_ROOM' : `LIVE_${clean}`);
      try {
        localStorage.setItem('missing_piece_tiktok_username', clean);
      } catch {
        // ignore
      }

      if (isTestMode) {
        showToast(
          `Test Mode Active: Connected as @${clean}`,
          'gold',
          'Leaderboard & Chat Feed active for manual testing!'
        );
      } else {
        showToast(
          `TikTok LIVE Connected: @${clean}`,
          'emerald',
          'Leaderboard Active · Viewer chat guesses will register live'
        );
      }

      triggerResilientConnect(
        socket,
        {
          username: clean,
          isTestMode: Boolean(isTestMode),
          gameId: 'squaredint',
          sessionId: getLiveConnectionSessionId('squaredint'),
        },
        ({ username: uname, roomId: rId }) => {
          setIsLiveConnected(true);
          setTiktokUsername(uname || clean);
          if (rId) setRoomId(rId);
        }
      );

      setIsConnectModalOpen(false);
      if (gameState === 'TITLE_MENU') {
        setGameState('PLAYING');
      }
    },
    [socket, gameState, showToast]
  );

  const handleReconnectTikTok = useCallback(
    (username: string, isTestMode?: boolean) => {
      const clean = username.trim().replace(/^@+/, '') || tiktokUsername || 'streamer';
      setTiktokUsername(clean);
      setTiktokError(null);
      setIsLiveConnected(true);
      setRoomId(isTestMode ? 'TEST_SIMULATION_ROOM' : `LIVE_${clean}`);

      if (isTestMode) {
        showToast(
          `Test Mode Reconnected: @${clean}`,
          'gold',
          'Leaderboard & Chat Feed refreshed for testing!'
        );
      } else {
        showToast(
          `Reconnected @${clean} to TikTok LIVE`,
          'emerald',
          'Leaderboard & Chat Feed refreshed!'
        );
      }

      forceReconnectBridge(
        socket,
        {
          username: clean,
          isTestMode: Boolean(isTestMode),
          gameId: 'squaredint',
          sessionId: getLiveConnectionSessionId('squaredint'),
        },
        ({ username: uname, roomId: rId }) => {
          setIsLiveConnected(true);
          setTiktokUsername(uname || clean);
          if (rId) setRoomId(rId);
        }
      );

      setIsConnectModalOpen(false);
      if (gameState === 'TITLE_MENU') {
        setGameState('PLAYING');
      }
    },
    [socket, tiktokUsername, gameState, showToast]
  );

  const handleDisconnectTikTok = useCallback(() => {
    const liveSessionId = getLiveConnectionSessionId('squaredint');
    triggerResilientDisconnect(socket, {
      gameId: 'squaredint',
      sessionId: liveSessionId,
    });
    setIsLiveConnected(false);
    setRoomId('');
    showToast('Disconnected from TikTok LIVE', 'neutral');
  }, [socket, showToast]);

  const handleResetLeaderboard = useCallback(() => {
    setLeaderboard([]);
    setGameAnswers([]);
    setLiveFeed([]);
    showToast('Leaderboard scores reset', 'neutral');
  }, [showToast]);

  const handleSimulateChat = useCallback(
    (data: { uniqueId: string; nickname: string; comment: string; profilePictureUrl: string }) => {
      touchActiveInteractiveStreamerSession();
      const liveSessionId = getLiveConnectionSessionId('squaredint');
      // Instantly evaluate locally so test guesses always show immediately
      void handleIncomingChatMessage(data);
      // Emit to server so it relays to other observers
      socket?.emit('chat-message', { ...data, gameId: 'squaredint', sessionId: liveSessionId });
      emitResilientEvent(socket, 'chat-message', {
        ...data,
        gameId: 'squaredint',
        sessionId: liveSessionId,
      });
    },
    [socket, handleIncomingChatMessage]
  );

  // Submit a traced or typed path directly on the board
  const handleSubmitPath = useCallback(
    async (path: number[]) => {
      if (path.length === 0) return;
      const word = path.map((idx) => grid[idx]).join('');
      setActivePath([]);
      setHintedPath(null);

      if (word.length < 4) {
        soundEngine.playInvalid();
        setShakeTrigger((prev) => prev + 1);
        showToast('Words must be at least 4 letters', 'error');
        return;
      }

      // 1. Check if it's in the Required Words list
      if (requiredWords.has(word)) {
        if (foundWords.has(word)) {
          soundEngine.playAlreadyFound();
          showToast(`${word} already found`, 'neutral');
          return;
        }

        const entry = requiredWords.get(word)!;
        const nextFound = new Set(foundWords);
        nextFound.add(word);
        setFoundWords(nextFound);

        const nextScore = score + entry.points;
        setScore(nextScore);

        const activeStreamer = getActiveInteractiveStreamerSession();
        if (activeStreamer?.username) {
          creditInteractiveScoreByTikTokHandle({
            tiktokUsername: activeStreamer.username,
            gameId: 'squaredint',
            pointsEarned: entry.points,
            reason: `Squared Interactive word: ${word}`,
          });
        }

        if (entry.isFeatured) {
          soundEngine.playWordFound(word.length, true);
          showToast(
            `★ MISSING PIECE FOUND: ${word}!`,
            'gold',
            `+${entry.points} pts (Featured Bonus)`
          );
        } else {
          soundEngine.playWordFound(word.length, false);
          showToast(
            `${word}`,
            word.length >= 6 ? 'gold' : 'emerald',
            `+${entry.points} ${entry.points === 1 ? 'pt' : 'pts'}`
          );
        }

        // Automatically fetch live definition for the newly discovered word
        handleInspectWord(word);

        if (currentUser) {
          saveHighScoreToFirestore({
            user: currentUser,
            puzzleId: basePuzzle.id,
            mode,
            score: nextScore,
            wordsFound: nextFound.size,
            totalWords: requiredWords.size,
            bonusWordsCount: bonusWords.length,
            foundFeatured: Boolean(nextFound.has(basePuzzle.featuredWord)),
          });
        }

        // Check if 100% of required words are now uncovered
        if (nextFound.size === requiredWords.size) {
          setTimeout(() => {
            soundEngine.playVictory();
            setGameState('VICTORY');
          }, 650);
        }
        return;
      }

      // 2. Check if already in Bonus Words
      if (bonusWords.includes(word)) {
        soundEngine.playAlreadyFound();
        showToast(`Bonus word ${word} already recorded`, 'neutral');
        return;
      }

      // 3. Query fast Dictionary API to verify if it's a valid English Bonus Word
      const def = await fetchWordDefinition(word);
      if (def) {
        const bonusPts = calculateWordScore(word);
        soundEngine.playBonusWord();
        setBonusWords((prev) => [word, ...prev]);
        setScore((prev) => prev + bonusPts);
        const activeStreamer = getActiveInteractiveStreamerSession();
        if (activeStreamer?.username) {
          creditInteractiveScoreByTikTokHandle({
            tiktokUsername: activeStreamer.username,
            gameId: 'squaredint',
            pointsEarned: bonusPts,
            reason: `Squared Interactive bonus: ${word}`,
          });
        }
        setInspectedWord(word);
        setSelectedWordDef(def);
        showToast(
          `Bonus Word: ${word}`,
          'purple',
          `+${bonusPts} ${bonusPts === 1 ? 'Bonus pt' : 'Bonus pts'} · Dictionary Verified`
        );
      } else {
        soundEngine.playInvalid();
        setShakeTrigger((prev) => prev + 1);
        showToast(`${word} is not in the puzzle lexicon`, 'error');
      }
    },
    [grid, requiredWords, foundWords, bonusWords, score, showToast, handleInspectWord]
  );

  // Record completed Squared Interactive puzzles toward the 3/day free limit & persistent completed pool
  useEffect(() => {
    if (isOverlay) return;
    if (gameState === 'VICTORY') {
      recordInteractiveRoundCompleted('squaredint', `${mode}:${selectedDateStr}`);
      const completed = loadCompletedDatesForMode(mode);
      if (!completed.has(selectedDateStr)) {
        completed.add(selectedDateStr);
        saveCompletedDatesForMode(mode, completed);
      }
    }
  }, [isOverlay, gameState, mode, selectedDateStr]);

  // Auto-mode helper: randomly pick an unfinished puzzle date, recycling all dates once exhausted
  const advanceToRandomUnfinishedPuzzle = useCallback(() => {
    if (isOverlay) return;
    const allowed = tryConsumeOrCheckNextRound('squaredint', `${mode}:${selectedDateStr}`);
    if (!allowed) {
      setAutoMode(false);
      setAutoAdvanceSecondsLeft(null);
      return;
    }

    const allDates = getAllUsableDates(SQUAREDINT_MIN_DATE, todayDateStr);
    const completed = loadCompletedDatesForMode(mode);
    completed.add(selectedDateStr);

    let unfinished = allDates.filter((d) => !completed.has(d));
    let recycled = false;

    if (unfinished.length === 0) {
      completed.clear();
      saveCompletedDatesForMode(mode, completed);
      recycled = true;
      unfinished = allDates.length > 1 ? allDates.filter((d) => d !== selectedDateStr) : allDates;
    } else {
      saveCompletedDatesForMode(mode, completed);
    }

    const nextDate = unfinished[Math.floor(Math.random() * unfinished.length)] || todayDateStr;

    if (recycled) {
      try {
        localStorage.removeItem(
          `missing_piece_save_${getCurrentUserSessionPrefix()}_${mode}-${nextDate}`
        );
      } catch {
        // Ignore storage error
      }
    }

    setAutoAdvanceSecondsLeft(null);
    setSelectedDateStr(nextDate);
    setGameState('PLAYING');

    window.setTimeout(() => {
      showToast(
        recycled
          ? 'All puzzles finished — recycling bank!'
          : `Auto Mode: Next puzzle (${nextDate})`,
        'purple',
        recycled
          ? `Starting fresh board (${nextDate})`
          : `${Math.max(0, unfinished.length - 1)} unfinished puzzles remaining`
      );
    }, 80);
  }, [isOverlay, mode, selectedDateStr, todayDateStr, showToast]);

  const advanceToRandomUnfinishedRef = useRef(advanceToRandomUnfinishedPuzzle);
  useEffect(() => {
    advanceToRandomUnfinishedRef.current = advanceToRandomUnfinishedPuzzle;
  }, [advanceToRandomUnfinishedPuzzle]);

  // When Auto Mode is active and a puzzle finishes, show the final popup for 15 seconds then start next random puzzle
  useEffect(() => {
    if (isOverlay) return;
    if (gameState !== 'VICTORY' || !autoMode) {
      setAutoAdvanceSecondsLeft(null);
      return;
    }

    let remaining = AUTO_ADVANCE_DURATION_SEC;
    setAutoAdvanceSecondsLeft(remaining);

    const intervalId = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setAutoAdvanceSecondsLeft(0);
        advanceToRandomUnfinishedRef.current();
      } else {
        setAutoAdvanceSecondsLeft(remaining);
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isOverlay, gameState, autoMode, selectedDateStr, mode]);

  // Step to previous usable date when clicking "Prev Day" in modal
  const handleStepPreviousDate = useCallback(() => {
    if (!isOverlay && (foundWords.size > 0 || gameState === 'VICTORY')) {
      const allowed = tryConsumeOrCheckNextRound('squaredint', `${mode}:${selectedDateStr}`);
      if (!allowed) return;
    }
    const [y, m, d] = selectedDateStr.split('-').map(Number);
    const prevDate = new Date(y, m - 1, d - 1);
    const ny = prevDate.getFullYear();
    const nm = String(prevDate.getMonth() + 1).padStart(2, '0');
    const nd = String(prevDate.getDate()).padStart(2, '0');
    const candidate = `${ny}-${nm}-${nd}`;
    if (candidate >= SQUAREDINT_MIN_DATE) {
      setSelectedDateStr(candidate);
    }
  }, [isOverlay, foundWords.size, gameState, mode, selectedDateStr]);

  // Keyboard controls for Title Screen & Active Play
  useEffect(() => {
    if (isOverlay) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isConnectModalOpen) return;
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (gameState === 'TITLE_MENU') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setGameState('PLAYING');
        }
        return;
      }

      if (gameState === 'PAUSED' || gameState === 'VICTORY') {
        if (e.key === 'Escape') {
          e.preventDefault();
          setGameState('PLAYING');
        }
        return;
      }

      if (gameState !== 'PLAYING') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (activePath.length > 0) {
          setActivePath([]);
        } else {
          setGameState('PAUSED');
        }
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        handleRotateBoard();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (activePath.length >= 2) {
          handleSubmitPath(activePath);
        }
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (activePath.length > 0) {
          const shortened = activePath.slice(0, -1);
          setActivePath(shortened);
          soundEngine.playBacktrack();
        }
        return;
      }

      // Letter typing A-Z
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const typedChar = e.key.toUpperCase();
        const currentTypedWord = activePath.map((idx) => grid[idx]).join('') + typedChar;
        const matchingPaths = findPathsForInput(grid, basePuzzle.size, currentTypedWord);

        if (matchingPaths.length > 0) {
          setActivePath(matchingPaths[0]);
          soundEngine.playTileSelect(matchingPaths[0].length - 1);
        } else {
          soundEngine.playInvalid();
          setShakeTrigger((prev) => prev + 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOverlay,
    isConnectModalOpen,
    gameState,
    activePath,
    grid,
    basePuzzle.size,
    handleRotateBoard,
    handleSubmitPath,
  ]);

  // Clear active path on window blur
  useEffect(() => {
    if (isOverlay) return;
    const handleBlur = () => setActivePath([]);
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [isOverlay]);

  const currentTracedWord = activePath.map((idx) => grid[idx]).join('');
  const progressPct =
    requiredWords.size > 0
      ? Math.round((foundWords.size / requiredWords.size) * 100)
      : 0;
  const rankInfo = getPlayerRank(progressPct);
  const foundFeatured = foundWords.has(basePuzzle.featuredWord);

  interface SquaredOverlaySnapshot {
    mode: GameModeId;
    selectedDateStr: string;
    rotationSteps: number;
    foundWords: string[];
    bonusWords: string[];
    score: number;
    revealedPrefixes: [string, number][];
    leaderboard: LeaderboardPlayer[];
    gameAnswers: GameAnswerItem[];
    toast: FeedbackToast | null;
    gameState: GameState;
    hintedPath: number[] | null;
    hintedCells: number[];
    showStartBadges: boolean;
    boardDarkMode: boolean;
    autoMode: boolean;
    autoAdvanceSecondsLeft: number | null;
    topWinnerWins?: number;
  }

  const syncedSnapshot = useMemo<SquaredOverlaySnapshot | null>(
    () =>
      !isOverlay
        ? {
            mode,
            selectedDateStr,
            rotationSteps,
            foundWords: Array.from(foundWords),
            bonusWords,
            score,
            revealedPrefixes: Array.from(revealedPrefixes.entries()),
            leaderboard,
            gameAnswers,
            toast,
            gameState,
            hintedPath,
            hintedCells: Array.from(hintedCells),
            showStartBadges,
            boardDarkMode,
            autoMode,
            autoAdvanceSecondsLeft,
            topWinnerWins: syncedTopWinnerWins,
          }
        : null,
    [
      isOverlay,
      mode,
      selectedDateStr,
      rotationSteps,
      foundWords,
      bonusWords,
      score,
      revealedPrefixes,
      leaderboard,
      gameAnswers,
      toast,
      gameState,
      hintedPath,
      hintedCells,
      showStartBadges,
      boardDarkMode,
      autoMode,
      autoAdvanceSecondsLeft,
      syncedTopWinnerWins,
    ]
  );

  useOverlaySync<SquaredOverlaySnapshot>({
    gameId: 'squaredint',
    streamer: isOverlay ? overlayStreamer || undefined : tiktokUsername || undefined,
    isOverlay,
    localState: syncedSnapshot,
    onSyncedState: useCallback((remote) => {
      if (!remote) return;
      hasReceivedHostSyncRef.current = true;
      setMode(remote.mode);
      setSelectedDateStr(remote.selectedDateStr);
      setRotationSteps(remote.rotationSteps || 0);
      setFoundWords(new Set(remote.foundWords || []));
      setBonusWords(remote.bonusWords || []);
      setScore(remote.score || 0);
      setRevealedPrefixes(new Map(remote.revealedPrefixes || []));
      setLeaderboard(remote.leaderboard || []);
      setGameAnswers(remote.gameAnswers || []);
      setToast(remote.toast ?? null);
      setGameState(remote.gameState === 'VICTORY' ? 'VICTORY' : 'PLAYING');
      setHintedPath(remote.hintedPath ?? null);
      setHintedCells(new Set(remote.hintedCells || []));
      if (typeof remote.showStartBadges === 'boolean') {
        setShowStartBadges(remote.showStartBadges);
      }
      if (typeof remote.boardDarkMode === 'boolean') {
        setBoardDarkMode(remote.boardDarkMode);
      }
      if (typeof remote.autoMode === 'boolean') {
        setAutoMode(remote.autoMode);
      }
      setAutoAdvanceSecondsLeft(
        typeof remote.autoAdvanceSecondsLeft === 'number' ? remote.autoAdvanceSecondsLeft : null
      );
      setSyncedTopWinnerWins(
        typeof remote.topWinnerWins === 'number' ? remote.topWinnerWins : undefined
      );
    }, []),
  });

  if (isOverlay) {
    const topPlayers = leaderboard.slice(0, 8);
    const recentWords = gameAnswers.slice(0, 6);

    return (
      <div
        className={`relative w-full min-h-screen font-sans text-[#F5F3F7] select-none flex flex-col items-center justify-center p-2.5 overflow-hidden ${
          overlayBg === 'transparent'
            ? 'bg-transparent'
            : 'bg-[radial-gradient(circle_at_50%_15%,#44106B_0%,#210536_58%,#11021D_100%)]'
        }`}
      >
        <div className="w-full max-w-[695px] flex flex-col items-center gap-2.5">
          {/* Compact Score & Words Left by Letter Length Strip */}
          <div className="w-full px-3.5 py-2 rounded-2xl bg-[#170428]/92 border-2 border-[#D4A437]/75 shadow-[0_8px_24px_rgba(0,0,0,0.55)] space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-display font-extrabold text-base text-[#F6C915] tracking-tight whitespace-nowrap">
                  Squared #{basePuzzle.puzzleNumber}
                </span>
                <span className="text-xs font-mono text-[#D6CBE2] tabular-nums whitespace-nowrap">
                  {foundWords.size}/{requiredWords.size} · {totalRemainingWords} left
                </span>
              </div>
              <span className="font-mono font-extrabold text-sm text-[#F6C915] tabular-nums whitespace-nowrap shrink-0">
                {score.toLocaleString()} pts
              </span>
            </div>
            {remainingByLength.length > 0 && (
              <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#E6BE5A] shrink-0">
                  Left
                </span>
                <div className="flex flex-wrap items-center justify-end gap-1">
                  {remainingByLength.map((item) => (
                    <span
                      key={item.length}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono tabular-nums text-xs ${
                        item.remaining === 0
                          ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-300'
                          : 'bg-[#26093E]/90 border-[#E6BE5A]/35 text-[#F5F3F7]'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-[#C4B4D6]">{item.length}L</span>
                      <span
                        className={`font-extrabold ${
                          item.remaining === 0 ? 'text-emerald-300' : 'text-[#F6C915]'
                        }`}
                      >
                        {item.remaining}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Word Toast / Banner */}
          <div className="w-full min-h-[44px] flex items-center justify-center">
            {toast ? (
              <div
                key={toast.id}
                className={`w-full flex items-center justify-center gap-2.5 px-3.5 py-1.5 rounded-xl border text-center shadow-lg ${
                  toast.tone === 'gold'
                    ? 'bg-[#4B1272]/95 border-[#F6C915] text-[#FDE047]'
                    : toast.tone === 'emerald'
                    ? 'bg-[#133A2E]/95 border-emerald-400/70 text-emerald-200'
                    : toast.tone === 'purple'
                    ? 'bg-[#360E5A]/95 border-[#E6BE5A]/60 text-[#F5F3F7]'
                    : 'bg-[#170428]/90 border-white/20 text-[#D6CBE2]'
                }`}
              >
                {toast.avatarUrl && (
                  <DecoratedAvatar
                    src={toast.avatarUrl}
                    displayName={toast.text}
                    sizeClass="w-6 h-6"
                    borderClass="border border-[#F6C915]"
                    hatScale={1.12}
                  />
                )}
                <div className="flex flex-col items-center min-w-0">
                  <span className="font-display font-bold text-sm truncate max-w-full">
                    {toast.text}
                  </span>
                  {toast.subtext && (
                    <span className="text-[11px] font-mono opacity-90 truncate max-w-full">
                      {toast.subtext}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="w-full px-3.5 py-1.5 rounded-xl bg-[#170428]/88 border border-[#E6BE5A]/35 flex items-center justify-center gap-2 text-xs text-[#D6CBE2] shadow-md">
                <Sparkles className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                <span>Type 4+ letter words in chat to solve!</span>
              </div>
            )}
          </div>

          {/* 2-Column Main Broadcast Area sized cleanly inside 715 × 760 */}
          <div className="w-full grid grid-cols-[minmax(0,1fr)_228px] gap-2.5 items-stretch">
            <div className="flex flex-col gap-2.5 min-w-0">
              {/* Board Frame */}
              <div className="w-full flex items-center justify-center p-2.5 rounded-2xl bg-[#170428]/90 border-2 border-[#D4A437]/75 shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                <WordGridBoard
                  key={`ov-grid-${basePuzzle.id}`}
                  grid={grid}
                  size={basePuzzle.size}
                  activePath={[]}
                  onPathChange={() => {}}
                  onSubmitPath={() => {}}
                  remainingStartsPerCell={remainingStartsPerCell}
                  remainingUsesPerCell={remainingUsesPerCell}
                  showStartBadges={showStartBadges}
                  hintedPath={hintedPath}
                  hintedCells={hintedCells}
                  rotationSteps={rotationSteps}
                  boardDarkMode={boardDarkMode}
                  shakeTrigger={shakeTrigger}
                  overlayWatermarkLogo
                />
              </div>

              {/* Missing Piece Bonus Word Clue Strip */}
              <div className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#19042B]/92 border border-[#E6BE5A]/50 text-xs shadow-md">
                <div className="flex items-center gap-1.5 font-semibold text-[#E6BE5A]">
                  <Compass className="w-3.5 h-3.5 text-[#F6C915]" />
                  <span>★ Missing Piece:</span>
                </div>
                <span className="font-mono font-bold tracking-widest text-[#F6C915] tabular-nums">
                  {foundFeatured
                    ? basePuzzle.featuredWord
                    : basePuzzle.featuredWord
                        .split('')
                        .map((ch, idx) =>
                          idx < (revealedPrefixes.get(basePuzzle.featuredWord) || 1) ? ch : '·'
                        )
                        .join(' ')}
                </span>
              </div>
            </div>

            {/* Right Column: Live Top Players & Recent Solved Words */}
            <div className="w-full p-2.5 rounded-2xl bg-[#170428]/92 border border-[#E6BE5A]/45 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex flex-col justify-between gap-2 min-w-0">
              <div className="space-y-1.5 min-h-0 flex-1 flex flex-col">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#E6BE5A]">
                  <span className="flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-[#F6C915]" /> Top Players
                  </span>
                  <span className="font-mono tabular-nums text-[#D6CBE2]">
                    {leaderboard.length} active
                  </span>
                </div>
                {topPlayers.length > 0 ? (
                  <div className="space-y-1.5 overflow-hidden">
                    {topPlayers.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-[#24083C]/90 border border-white/10 text-xs"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-4 text-center font-mono font-bold text-[#F6C915] tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <DecoratedAvatar
                            src={p.profilePictureUrl}
                            fallbackSrc={getSafeAvatarUrl(p.profilePictureUrl, p.nickname)}
                            handle={p.id}
                            displayName={p.nickname}
                            alt={p.nickname}
                            sizeClass="w-5 h-5"
                            borderClass="border border-[#F6C915]/60"
                            hatScale={1.15}
                          />
                          <span className="font-bold text-white truncate">{p.nickname}</span>
                        </div>
                        <span className="font-mono font-bold text-[#F6C915] tabular-nums shrink-0">
                          {p.score.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-center px-2 text-xs text-[#C4B4D6]">
                    Type words in TikTok chat to claim the #1 spot!
                  </div>
                )}
              </div>

              {recentWords.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-white/10">
                  {recentWords.map((ans) => (
                    <span
                      key={ans.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2B0846] border border-[#F6C915]/40 text-[10px] font-mono font-bold text-white"
                    >
                      <span className="text-[#F6C915]">{ans.word}</span>
                      <span className="text-emerald-300">+{ans.points}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Final Victory Popup displayed on the LIVE Overlay */}
          {gameState === 'VICTORY' && (
            <PauseOrVictoryModal
              type="VICTORY"
              puzzle={basePuzzle}
              score={score}
              foundCount={foundWords.size}
              totalRequired={requiredWords.size}
              bonusCount={bonusWords.length}
              foundFeatured={foundFeatured}
              leaderboard={leaderboard}
              overlayOnly
              autoAdvanceSecondsLeft={autoAdvanceSecondsLeft}
              winnerWinsCount={syncedTopWinnerWins}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden overflow-x-hidden border-[4px] sm:border-[5px] border-[#D4A437] bg-[radial-gradient(circle_at_50%_15%,#44106B_0%,#210536_58%,#11021D_100%)] text-[#F5F3F7] font-sans flex flex-col select-none">
      {/* 25% Opacity Missing Piece Background Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center z-0 overflow-hidden"
      >
        <img
          src="/assets/aistudio/3d_logo_944e5372.png"
          alt=""
          className="w-[340px] h-[340px] sm:w-[640px] sm:h-[640px] object-contain opacity-25 select-none"
        />
      </div>
      {/* Title Screen Overlay */}
      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          selectedMode={mode}
          onSelectMode={(m) => setMode(m)}
          onStartGame={() => setGameState('PLAYING')}
          onOpenConnectModal={() => setIsConnectModalOpen(true)}
          isLiveConnected={isLiveConnected}
          connectedHandle={tiktokUsername}
          dailyNumber={basePuzzle.puzzleNumber}
          dateLabel={basePuzzle.dateLabel}
        />
      )}

      {/* Pause or Victory Modal */}
      {(gameState === 'PAUSED' || gameState === 'VICTORY') && (
        <PauseOrVictoryModal
          type={gameState}
          puzzle={basePuzzle}
          score={score}
          foundCount={foundWords.size}
          totalRequired={requiredWords.size}
          bonusCount={bonusWords.length}
          foundFeatured={foundFeatured}
          leaderboard={leaderboard}
          autoAdvanceSecondsLeft={gameState === 'VICTORY' ? autoAdvanceSecondsLeft : null}
          onResume={() => setGameState('PLAYING')}
          onNewSeededBoard={() => {
            handleStepPreviousDate();
            setGameState('PLAYING');
          }}
          onSwitchMode={(newMode) => {
            setMode(newMode);
            setGameState('PLAYING');
          }}
          onOpenConnectModal={() => setIsConnectModalOpen(true)}
          isLiveConnected={isLiveConnected}
          onReturnTitle={() => setGameState('TITLE_MENU')}
        />
      )}

      {/* TikTok LIVE Stream Connect Modal */}
      <TikTokConnectModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        isConnected={isLiveConnected}
        tiktokUsername={tiktokUsername}
        tiktokError={tiktokError}
        roomId={roomId}
        onConnect={handleConnectTikTok}
        onReconnect={handleReconnectTikTok}
        onDisconnect={handleDisconnectTikTok}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
        onSimulateChat={handleSimulateChat}
        sampleUnfoundWord={sampleUnfoundWord}
      />

      {/* Firebase Account & High Scores Modal */}
      <AuthHighScoresModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        user={currentUser}
        highScores={highScores}
        currentScore={score}
        currentPuzzleTitle={`Daily Puzzle #${basePuzzle.puzzleNumber}`}
      />

      {/* Perimeter Game HUD Header */}
      <header className="relative z-20 shrink-0 flex flex-col px-2.5 sm:px-6 py-2 bg-[#170428]/90 border-b border-[#E6BE5A]/20">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Left: Back to Interactive Games + Emblem + Title + Calendar Date Dropdown */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/interactive-games"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-[#E6BE5A]/40 text-xs font-bold text-[#F6C915] hover:text-white transition-colors shrink-0"
              title="Back to Interactive Games"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back</span>
            </Link>
            <Link
              to="/"
              className="flex items-center gap-2.5 group cursor-pointer text-left shrink-0"
              title="Return to Home Screen"
            >
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt="The Missing Piece Emblem"
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-contain drop-shadow group-hover:scale-105 transition-transform shrink-0"
              />
              <div className="hidden lg:block min-w-0">
                <div className="font-display font-extrabold text-sm sm:text-base tracking-tight text-[#F6C915] truncate">
                  THE MISSING PIECE
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#D6CBE2] font-mono tabular-nums">
                  <span>{basePuzzle.title}</span>
                  <span aria-hidden="true">·</span>
                  <span>#{basePuzzle.puzzleNumber}</span>
                </div>
              </div>
            </Link>

            {/* Dropdown Calendar Menu blocking out unusable future dates */}
            <DateCalendarDropdown
              selectedDateStr={selectedDateStr}
              todayDateStr={todayDateStr}
              currentMode={mode}
              onSelectDate={(dateStr) => {
                if (dateStr !== selectedDateStr && !isOverlay && (foundWords.size > 0 || gameState === 'VICTORY')) {
                  if (!tryConsumeOrCheckNextRound('squaredint', `${mode}:${selectedDateStr}`)) return;
                }
                setSelectedDateStr(dateStr);
                setGameState((prev) => (prev === 'VICTORY' ? 'PLAYING' : prev));
              }}
            />

            {/* Automatic Next-Puzzle Toggle Button */}
            <button
              type="button"
              onClick={() => {
                setAutoMode((prev) => {
                  const next = !prev;
                  showToast(
                    next ? 'Auto Mode Enabled' : 'Auto Mode Disabled',
                    next ? 'emerald' : 'neutral',
                    next
                      ? 'Shows final popup for 15s, then loads a random unfinished puzzle'
                      : 'Puzzles will pause on the final popup until you advance manually'
                  );
                  return next;
                });
              }}
              aria-pressed={autoMode}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                autoMode
                  ? 'bg-emerald-500/20 border-emerald-400/75 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                  : 'bg-white/10 hover:bg-white/15 text-[#D6CBE2] border-white/15'
              }`}
              title={
                autoMode
                  ? 'Auto Mode ON: Shows final popup for 15s, then starts a random unfinished puzzle (recycles bank when all are done)'
                  : 'Turn on Auto Mode to show the final popup for 15s and automatically start a random unfinished puzzle'
              }
            >
              <Repeat
                className={`w-3.5 h-3.5 shrink-0 ${
                  autoMode ? 'text-emerald-300' : 'text-[#F6C915]'
                }`}
              />
              <span className="tabular-nums">
                {autoMode
                  ? autoAdvanceSecondsLeft !== null && autoAdvanceSecondsLeft > 0
                    ? `Auto · ${autoAdvanceSecondsLeft}s`
                    : 'Auto: ON'
                  : 'Auto'}
              </span>
            </button>
          </div>

          {/* Center (Desktop/Tablet md+): Rank & Score Cluster */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <span className="font-semibold text-[#E6BE5A]">
                {rankInfo.current.name}
              </span>
              <span className="text-[#8E79A6]" aria-hidden="true">·</span>
              <span className="font-mono font-bold text-[#F6C915] tabular-nums">
                {score} pts
              </span>
              <span className="text-[#8E79A6]" aria-hidden="true">·</span>
              <span className="font-mono text-[#F5F3F7] tabular-nums">
                {foundWords.size}/{requiredWords.size}
              </span>
              <span className="text-[#8E79A6]" aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#E6BE5A] tabular-nums">
                {totalRemainingWords} left
              </span>
            </div>
          </div>

          {/* Right: Language, Daily Streak, Mode Switcher, TikTok Connect Button, Board Dark Mode Toggle, Audio Mute & Menu */}
          <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
            <LanguageMenu variant="compact" />
            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
              variant="gold"
              compact
            />
            {/* Mode Quick Switch on Desktop */}
            <div className="hidden xl:flex items-center gap-1 p-1 bg-black/30 rounded-lg border border-white/10 mr-1">
              {(
                [
                  { id: 'express-3x3', label: '3×3' },
                  { id: 'daily-4x4', label: '4×4' },
                  { id: 'royal-5x5', label: '5×5' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    if (m.id !== mode && !isOverlay && (foundWords.size > 0 || gameState === 'VICTORY')) {
                      if (!tryConsumeOrCheckNextRound('squaredint', `${mode}:${selectedDateStr}`)) return;
                    }
                    setMode(m.id);
                    setGameState((prev) => (prev === 'VICTORY' ? 'PLAYING' : prev));
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-mono font-bold transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                      : 'text-[#D6CBE2] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* LIVE Overlay Button */}
            <LiveOverlayButton
              gameTitle="Squared Interactive"
              gameSlug="squaredint"
              streamerHandle={tiktokUsername}
              recommendedSize="715 × 760 or 1430 × 1520"
              label="LIVE Overlay"
            />

            {/* TikTok Stream Connect Button */}
            <button
              type="button"
              onClick={() => setIsConnectModalOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isLiveConnected
                  ? 'bg-rose-950/80 border-rose-400/60 text-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.3)]'
                  : 'bg-white/10 hover:bg-white/15 border-[#E6BE5A]/40 text-[#F6C915]'
              }`}
              title={
                isLiveConnected
                  ? `Connected to TikTok LIVE as @${tiktokUsername.replace(/^@+/, '')}`
                  : 'Connect your TikTok LIVE stream or start Test Mode'
              }
            >
              <Radio
                className={`w-4 h-4 ${
                  isLiveConnected ? 'text-rose-400 animate-pulse' : 'text-[#F6C915]'
                }`}
              />
              <span>
                {isLiveConnected
                  ? `LIVE · @${tiktokUsername.replace(/^@+/, '')}`
                  : 'Connect'}
              </span>
            </button>

            {/* Player Account / High Scores Button */}
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currentUser
                  ? 'bg-purple-950/80 border-purple-400/60 text-purple-200'
                  : 'bg-white/8 hover:bg-white/15 border-white/10 text-[#D6CBE2] hover:text-white'
              }`}
              title={
                currentUser
                  ? `Account: ${currentUser.displayName || currentUser.email}`
                  : 'Sign In / Account High Scores'
              }
            >
              {currentUser ? (
                <DecoratedAvatar
                  src={currentUser.photoURL}
                  fallbackSrc={getSafeAvatarUrl(currentUser.photoURL, currentUser.displayName || 'User')}
                  uid={currentUser.uid}
                  displayName={currentUser.displayName || currentUser.email || 'User'}
                  sizeClass="w-4 h-4"
                  borderClass="border border-[#F6C915]"
                  hatScale={1.15}
                />
              ) : (
                <Trophy className="w-4 h-4 text-[#F6C915]" />
              )}
              <span className="hidden sm:inline">
                {currentUser ? (currentUser.displayName || 'Account') : 'Account'}
              </span>
            </button>

            {/* Board Dark / Light Mode Toggle Button */}
            <button
              type="button"
              onClick={() => setBoardDarkMode((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                boardDarkMode
                  ? 'bg-[#2E1149] border-[#F6C915]/60 text-[#F6C915]'
                  : 'bg-white/8 hover:bg-white/15 border-white/10 text-[#D6CBE2] hover:text-white'
              }`}
              title={boardDarkMode ? 'Switch Board to Light Tiles' : 'Switch Board to Dark Tiles'}
              aria-label={boardDarkMode ? 'Switch Board to Light Tiles' : 'Switch Board to Dark Tiles'}
            >
              {boardDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden lg:inline">{boardDarkMode ? 'Light Board' : 'Dark Board'}</span>
            </button>

            {/* Audio Mute Toggle */}
            <button
              type="button"
              onClick={() => setMuted(soundEngine.toggleMute())}
              className="p-1.5 sm:p-2 rounded-lg bg-white/8 hover:bg-white/15 text-[#D6CBE2] hover:text-white transition-colors cursor-pointer shrink-0"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#F5F3F7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>

        {/* Mobile/Compact Sub-Row (< md): Score & Words Counter */}
        <div className="flex md:hidden items-center justify-between gap-2.5 pt-1.5 mt-1.5 border-t border-white/10 text-[11px] whitespace-nowrap">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-semibold text-[#E6BE5A]">{rankInfo.current.name}</span>
            <span className="text-[#8E79A6]" aria-hidden="true">·</span>
            <span className="font-mono font-bold text-[#F6C915] tabular-nums">{score} pts</span>
          </div>

          <span className="font-mono text-[#F5F3F7] tabular-nums shrink-0">
            {foundWords.size}/{requiredWords.size} · {totalRemainingWords} left
          </span>
        </div>
      </header>

      {/* Mobile Segmented Switcher (Board vs Lexicon / Live Leaderboard) */}
      <div className="relative z-10 flex lg:hidden flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#1D0631] border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1 p-1 bg-black/30 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => setMobileTab('board')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mobileTab === 'board'
                ? 'bg-[#F6C915] text-[#1D0830]'
                : 'text-[#D6CBE2]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Puzzle Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('words')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mobileTab === 'words'
                ? 'bg-[#F6C915] text-[#1D0830]'
                : 'text-[#D6CBE2]'
            }`}
          >
            {isLiveConnected ? (
              <>
                <Trophy className="w-3.5 h-3.5" />
                <span>Leaderboard ({leaderboard.length})</span>
              </>
            ) : (
              <>
                <BookOpen className="w-3.5 h-3.5" />
                <span>Words ({foundWords.size}/{requiredWords.size})</span>
              </>
            )}
          </button>
        </div>

        {/* Mobile Mode Switcher */}
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'express-3x3', label: '3×3' },
              { id: 'daily-4x4', label: '4×4' },
              { id: 'royal-5x5', label: '5×5' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setGameState((prev) => (prev === 'VICTORY' ? 'PLAYING' : prev));
              }}
              className={`px-2 py-1 rounded text-xs font-mono font-bold cursor-pointer ${
                mode === m.id
                  ? 'bg-[#E6BE5A] text-[#1D0830]'
                  : 'bg-white/5 text-[#D6CBE2]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Playfield Split Layout */}
      <main className="relative z-10 flex-1 min-h-0 max-w-7xl w-full mx-auto px-3 sm:px-6 py-2.5 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch lg:overflow-hidden">
        {/* Left/Center Column: Active Word Readout + Tactile Grid + Action Bar */}
        <section
          className={`${
            isLiveConnected ? 'lg:col-span-5 xl:col-span-5' : 'lg:col-span-6 xl:col-span-6'
          } flex flex-col items-center justify-between min-h-0 ${
            mobileTab === 'words' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Live Word Sequence Banner & Feedback Toast */}
          <div className="w-full max-w-[390px] h-14 flex flex-col items-center justify-center relative">
            {currentTracedWord.length > 0 ? (
              <div className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[#2B0846] border-2 border-[#F6C915] shadow-[0_8px_22px_rgba(246,201,21,0.28)] animate-pop">
                <span className="font-display font-extrabold text-xl sm:text-2xl tracking-widest text-[#F6C915]">
                  {currentTracedWord}
                </span>
                {currentTracedWord.length >= 4 && (
                  <span className="text-xs font-mono font-bold text-[#E6BE5A] tabular-nums">
                    +{calculateWordScore(currentTracedWord, currentTracedWord === basePuzzle.featuredWord)} pts
                  </span>
                )}
              </div>
            ) : toast ? (
              <div
                key={toast.id}
                className={`flex items-center gap-2.5 px-4 py-1.5 rounded-xl border text-center animate-pop ${
                  toast.tone === 'gold'
                    ? 'bg-gradient-to-r from-[#4B1272] via-[#5E198E] to-[#4B1272] border-[#F6C915] text-[#FDE047]'
                    : toast.tone === 'emerald'
                      ? 'bg-[#133A2E]/95 border-emerald-400/50 text-emerald-200'
                      : toast.tone === 'purple'
                        ? 'bg-[#360E5A]/95 border-[#E6BE5A]/50 text-[#F5F3F7]'
                        : toast.tone === 'error'
                          ? 'bg-[#451222]/95 border-rose-400/50 text-rose-200'
                          : 'bg-white/10 border-white/20 text-[#D6CBE2]'
                }`}
              >
                {toast.avatarUrl && (
                  <DecoratedAvatar
                    src={toast.avatarUrl}
                    displayName={toast.text}
                    sizeClass="w-7 h-7"
                    borderClass="border border-[#F6C915]"
                    hatScale={1.1}
                  />
                )}
                <div className="flex flex-col items-center justify-center">
                  <span className="font-display font-bold text-sm tracking-wide">
                    {toast.text}
                  </span>
                  {toast.subtext && (
                    <span className="text-[11px] font-mono opacity-90">{toast.subtext}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[#C4B4D6]">
                <Sparkles className="w-3.5 h-3.5 text-[#F6C915]" />
                <span>
                  {isLiveConnected
                    ? 'TikTok LIVE Interactive: Viewers type 4+ letter words in chat!'
                    : 'Swipe adjacent letters or type to form 4+ letter words'}
                </span>
              </div>
            )}
          </div>

          {/* Words Found & Remaining Words Left by Letter Length */}
          <div className="w-full max-w-[404px] px-1 py-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider font-bold text-[#E6BE5A]">
                  Words Found
                </span>
                <span className="font-mono font-extrabold text-sm sm:text-base text-[#F6C915] bg-[#3B115A] px-2.5 py-0.5 rounded-lg border border-[#F6C915]/30 shadow-xs tabular-nums">
                  {foundWords.size} / {requiredWords.size}
                </span>
                {bonusWords.length > 0 && (
                  <span className="text-[11px] font-mono font-semibold text-emerald-300 bg-emerald-950/70 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                    +{bonusWords.length} bonus
                  </span>
                )}
              </div>

              <span className="font-mono font-bold text-xs text-[#E6BE5A] bg-[#260C3B] px-2 py-0.5 rounded-lg border border-[#E6BE5A]/30 tabular-nums shrink-0">
                {totalRemainingWords} left
              </span>
            </div>

            {remainingByLength.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#19042B]/85 border border-[#E6BE5A]/25">
                <span className="text-[10px] uppercase tracking-wider font-bold text-[#E6BE5A] shrink-0">
                  Words Left
                </span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {remainingByLength.map((item) => (
                    <div
                      key={item.length}
                      title={`${item.remaining} of ${item.total} ${item.length}-letter words left`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-mono tabular-nums transition-colors ${
                        item.remaining === 0
                          ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-300'
                          : 'bg-[#2C0B48] border-[#E6BE5A]/35 text-[#F5F3F7]'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-[#C4B4D6]">
                        {item.length}L
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-extrabold ${
                          item.remaining === 0 ? 'text-emerald-300' : 'text-[#F6C915]'
                        }`}
                      >
                        {item.remaining}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Squaredle/Squares Board */}
          <div className="my-auto py-1">
            <WordGridBoard
              grid={grid}
              size={basePuzzle.size}
              activePath={activePath}
              onPathChange={setActivePath}
              onSubmitPath={handleSubmitPath}
              remainingStartsPerCell={remainingStartsPerCell}
              remainingUsesPerCell={remainingUsesPerCell}
              showStartBadges={showStartBadges}
              hintedPath={hintedPath}
              hintedCells={hintedCells}
              rotationSteps={rotationSteps}
              boardDarkMode={boardDarkMode}
              shakeTrigger={shakeTrigger}
            />
          </div>

          {/* Bottom Tactile Control Bar */}
          <div className="w-full max-w-[404px] space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRotateBoard}
                className="flex-1 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-[#F5F3F7] transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
                title="Revolve Board 90° (Spacebar)"
              >
                <RotateCw className="w-4 h-4 text-[#F6C915]" />
                <span>Revolve 90°</span>
              </button>

              <button
                type="button"
                onClick={handleUseHint}
                className="flex-1 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-b from-[#491274] to-[#320A52] hover:brightness-110 border border-[#E6BE5A]/55 text-xs font-semibold text-[#FDE047] transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
                title="Reveal starting letters and path direction for an unfound word"
              >
                <Lightbulb className="w-4 h-4 text-[#F6C915]" />
                <span>Reveal Hint</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStartBadges((prev) => !prev)}
                className={`flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  showStartBadges
                    ? 'bg-[#F6C915]/20 border-[#F6C915]/60 text-[#F6C915]'
                    : 'bg-white/8 border-white/15 text-[#D6CBE2]'
                }`}
                title="Toggle corner numbers showing how many remaining words start on each tile"
              >
                <Hash className="w-4 h-4" />
                <span>Starts</span>
              </button>

              {activePath.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActivePath((prev) => prev.slice(0, -1))}
                    className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#F5F3F7] cursor-pointer"
                    title="Undo last letter (Backspace)"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSubmitPath(activePath)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#F6C915] text-[#1D0830] font-bold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title="Submit Word (Enter)"
                  >
                    <CornerDownLeft className="w-4 h-4" />
                    <span>Enter</span>
                  </button>
                </>
              )}
            </div>

            {/* Featured Missing Piece Status Strip */}
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#19042B]/80 border border-[#E6BE5A]/25 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-[#E6BE5A]">
                <Compass className="w-3.5 h-3.5 text-[#F6C915]" />
                <span>★ Missing Piece Bonus Word:</span>
              </div>
              <span className="font-mono font-bold tracking-widest text-[#F6C915]">
                {foundFeatured
                  ? basePuzzle.featuredWord
                  : basePuzzle.featuredWord
                      .split('')
                      .map((ch, idx) =>
                        idx < (revealedPrefixes.get(basePuzzle.featuredWord) || 1) ? ch : '·'
                      )
                      .join(' ')}
              </span>
            </div>
          </div>
        </section>

        {/* Right Column: Replaces Words Found Board with Live Player Leaderboard & Live Chat Feed when TikTok LIVE is connected */}
        <section
          className={`${
            isLiveConnected ? 'lg:col-span-7 xl:col-span-7' : 'lg:col-span-6 xl:col-span-6'
          } h-full min-h-0 overflow-hidden flex flex-col ${
            mobileTab === 'board' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {isLiveConnected ? (
            <TikTokLeaderboardPanel
              tiktokUsername={tiktokUsername}
              isConnected={isLiveConnected}
              leaderboard={leaderboard}
              gameAnswers={gameAnswers}
              liveFeed={liveFeed}
              foundWordsCount={foundWords.size}
              totalRequiredWords={requiredWords.size}
              bonusWordsCount={bonusWords.length}
              sampleUnfoundWord={sampleUnfoundWord}
              isSimulatorOpen={isSimulatorOpen}
              onToggleSimulator={() => setIsSimulatorOpen((prev) => !prev)}
              onOpenConnectSettings={() => setIsConnectModalOpen(true)}
              onResetLeaderboard={handleResetLeaderboard}
              onSimulateChat={handleSimulateChat}
            />
          ) : (
            <WordListPanel
              requiredWords={requiredWords}
              foundWords={foundWords}
              bonusWords={bonusWords}
              revealedPrefixes={revealedPrefixes}
              showAllFirstLetters={showAllFirstLetters}
              onToggleFirstLetters={() => setShowAllFirstLetters((prev) => !prev)}
              onInspectWord={handleInspectWord}
              selectedWordDef={selectedWordDef}
              isLoadingDef={isLoadingDef}
              inspectedWord={inspectedWord}
            />
          )}
        </section>
      </main>
    </div>
  );
}
