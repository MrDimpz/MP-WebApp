import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  CrosswordPuzzle,
  Direction,
  GridScale,
  SCALE_CONFIG,
  PlacedWord,
  generateColossalCrossword,
} from './utils/crosswordGenerator';
import { sound } from './utils/sound';
import { TitleScreen } from './components/TitleScreen';
import { CrosswordBoard } from './components/CrosswordBoard';
import { MiniMap } from './components/MiniMap';
import { AtlasSidebar } from './components/AtlasSidebar';
import { SummaryModal } from './components/SummaryModal';
import { AtlasStatsModal } from './components/AtlasStatsModal';
import {
  SaveTransferModal,
  type MpColossalTransferFile,
  type SavedScaleState,
} from './components/SaveTransferModal';
import {
  SecretCelebrationModal,
  SecretModalVariant,
} from './components/SecretCelebrationModal';
import { FinalBonusClueModal } from './components/FinalBonusClueModal';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Eye,
  HelpCircle,
  LayoutGrid,
  LocateFixed,
  LogIn,
  Map as MapIcon,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Sun,
  Trophy,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getCleanDisplayName,
  getCurrentUserSessionPrefix,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import {
  getLondonTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { CLOUD_HYDRATED_EVENT, scheduleCloudProgressSync } from '@/lib/cloud-progress';
import { triggerVictoryConfetti } from '@/lib/confetti';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

const THEME_STORAGE_KEY = 'mpcolossal_dark_mode_v2';

function getScaleStorageKey(scale: GridScale): string {
  return `mpcolossal_save_v2_${getCurrentUserSessionPrefix()}_${scale}`;
}

function loadSavedScaleState(scale: GridScale): SavedScaleState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(getScaleStorageKey(scale)) ||
      window.localStorage.getItem(`colossal_crossword_save_v1_${scale}`);
    if (!raw) return null;
    return JSON.parse(raw) as SavedScaleState;
  } catch {
    return null;
  }
}

function isWordCompleteInGrid(word: PlacedWord, grid: Record<string, string>): boolean {
  const dr = word.direction === 'down' ? 1 : 0;
  const dc = word.direction === 'across' ? 1 : 0;
  for (let i = 0; i < word.length; i++) {
    const k = `${word.row + dr * i},${word.col + dc * i}`;
    if (grid[k] !== word.word[i]) return false;
  }
  return true;
}

function findLastCompletedWord(
  puzzle: CrosswordPuzzle,
  grid: Record<string, string>,
  solvedIds: Set<string>,
  savedWordId: string | null | undefined
): PlacedWord | null {
  // 1. Prefer explicitly tracked last completed answer if it is still solved on this board
  if (savedWordId) {
    const exact = puzzle.wordMap[savedWordId];
    if (exact && solvedIds.has(exact.id)) {
      return exact;
    }
  }

  // 2. Fallback for pre-existing saves without lastCompletedWordId:
  //    scan userGrid keys in reverse insertion order to locate the most recently completed word
  if (solvedIds.size > 0) {
    const keys = Object.keys(grid);
    for (let i = keys.length - 1; i >= 0; i--) {
      if (!grid[keys[i]]) continue;
      const parts = keys[i].split(',');
      if (parts.length !== 2) continue;
      const r = Number(parts[0]);
      const c = Number(parts[1]);
      const cell = puzzle.cells[r]?.[c];
      if (!cell) continue;
      if (cell.acrossWordId && solvedIds.has(cell.acrossWordId)) {
        const w = puzzle.wordMap[cell.acrossWordId];
        if (w) return w;
      }
      if (cell.downWordId && solvedIds.has(cell.downWordId)) {
        const w = puzzle.wordMap[cell.downWordId];
        if (w) return w;
      }
    }

    for (let i = puzzle.words.length - 1; i >= 0; i--) {
      if (solvedIds.has(puzzle.words[i].id)) {
        return puzzle.words[i];
      }
    }
  }

  // 3. If user has filled letters but no completed answer yet, go to the word at the most recently filled cell
  const keys = Object.keys(grid);
  for (let i = keys.length - 1; i >= 0; i--) {
    if (!grid[keys[i]]) continue;
    const parts = keys[i].split(',');
    if (parts.length !== 2) continue;
    const r = Number(parts[0]);
    const c = Number(parts[1]);
    const cell = puzzle.cells[r]?.[c];
    if (!cell) continue;
    const wId = cell.acrossWordId || cell.downWordId;
    if (wId && puzzle.wordMap[wId]) return puzzle.wordMap[wId];
  }

  return puzzle.words[0] || null;
}

interface DynamicClueTextProps {
  text: string;
  maxPx?: number;
  minPx?: number;
  centered?: boolean;
  tightLeading?: boolean;
}

const DynamicClueText: React.FC<DynamicClueTextProps> = ({
  text,
  maxPx = 17,
  minPx = 9.5,
  centered = false,
  tightLeading = false,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const [fontSize, setFontSize] = useState<number>(maxPx);

  const fitText = useCallback(() => {
    const box = boxRef.current;
    const p = textRef.current;
    if (!box || !p) return;
    const maxW = box.clientWidth;
    const maxH = box.clientHeight;
    if (maxH <= 0 || maxW <= 0) return;

    // Binary search for the largest font size that fits cleanly inside the container without clipping
    let low = minPx;
    let high = Math.max(minPx, Math.min(maxPx, Math.floor(maxH * 0.94)));
    let best = minPx;

    for (let i = 0; i < 12; i++) {
      const mid = (low + high) / 2;
      p.style.fontSize = `${mid}px`;
      const fitsHeight = p.scrollHeight <= maxH + 1;
      const fitsWidth = p.scrollWidth <= maxW + 1;
      if (fitsHeight && fitsWidth) {
        best = mid;
        low = mid;
      } else {
        high = mid;
      }
      if (high - low < 0.25) break;
    }

    const finalSize = Math.max(minPx, Math.floor(best * 2) / 2);
    p.style.fontSize = `${finalSize}px`;
    setFontSize(finalSize);
  }, [maxPx, minPx]);

  useLayoutEffect(() => {
    fitText();
  }, [text, centered, tightLeading, fitText]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        fitText();
      });
    });
    ro.observe(box);
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) fitText();
      });
    }
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [fitText]);

  return (
    <div
      ref={boxRef}
      className={`w-full h-full flex items-center ${centered ? 'justify-center' : ''} overflow-hidden`}
    >
      <p
        ref={textRef}
        style={{ fontSize: `${fontSize}px` }}
        className={`w-full m-0 ${
          tightLeading ? 'font-bold leading-[1.12] tracking-tight' : 'font-semibold leading-snug'
        } text-[#2B0938] dark:text-[#F5F3F7] break-words ${
          centered ? 'text-center' : ''
        }`}
      >
        {text}
      </p>
    </div>
  );
};

export default function MPColossalApp() {
  const todayKey = useMemo(() => getLondonTodayDateStr(), []);
  const { user: currentUser } = useUnifiedAuth();

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [scale, setScale] = useState<GridScale>('colossal');
  const [mode, setMode] = useState<'classic' | 'quest'>('quest');

  // Dark Mode defaults to true across all Missing Piece games
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved !== null) return saved !== 'false';
    } catch {
      // Ignore storage error
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, String(darkMode));
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  // Unified Solo Games Auth & Leaderboard Modal State + Dedicated Atlas Stats View
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('leaderboards');
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showTransferModal, setShowTransferModal] = useState<boolean>(false);

  // Automatic Idle Pausing (pauses timer after 2 minutes of inactivity or when tab is hidden)
  const IDLE_PAUSE_TIMEOUT_MS = 2 * 60 * 1000;
  const [isIdlePaused, setIsIdlePaused] = useState<boolean>(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.hidden
  );
  const lastActivityAtRef = useRef<number>(Date.now());

  const openSignInModal = useCallback(() => {
    setAuthModalTab('account');
    setShowAuthModal(true);
  }, []);

  const openLeaderboardModal = useCallback(() => {
    setAuthModalTab('leaderboards');
    setShowAuthModal(true);
  }, []);

  const openStatsModal = useCallback(() => {
    setShowStatsModal(true);
  }, []);

  const openTransferModal = useCallback(() => {
    setShowTransferModal(true);
  }, []);

  // Hidden 25x200 extension state (MP Colossal only — completely invisible until main grid is solved)
  const [secretRevealed, setSecretRevealed] = useState<boolean>(false);
  const [secretCompleted, setSecretCompleted] = useState<boolean>(false);
  const [showCakeClueModal, setShowCakeClueModal] = useState<boolean>(false);
  const [secretModalVariant, setSecretModalVariant] = useState<SecretModalVariant | null>(null);
  const secretRevealTimerRef = useRef<number | null>(null);
  const secretRevealScheduledRef = useRef<boolean>(false);
  const secretFinaleTriggeredRef = useRef<boolean>(false);

  // Generate puzzle for current scale (only appends the 25x200 extension after main colossal is solved)
  const puzzle: CrosswordPuzzle = useMemo(
    () => generateColossalCrossword(scale, scale === 'colossal' && secretRevealed),
    [scale, secretRevealed]
  );

  // Player state
  const [userGrid, setUserGrid] = useState<Record<string, string>>({});
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [solvedTodayFlag, setSolvedTodayFlag] = useState<boolean>(false);
  const [lastCompletedWordId, setLastCompletedWordId] = useState<string | null>(null);
  const [lastCompletedAt, setLastCompletedAt] = useState<number>(0);

  // Active selection & camera
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({
    row: 10,
    col: 10,
  });
  const [direction, setDirection] = useState<Direction>('across');
  const [cellSize, setCellSize] = useState<number>(48);
  const [showErrors, setShowErrors] = useState<boolean>(false);
  const [streamLayout, setStreamLayout] = useState<boolean>(false);
  const [streamGridWidthPx, setStreamGridWidthPx] = useState<number>(0);
  const [showStreamMenu, setShowStreamMenu] = useState<boolean>(false);
  const [showRadarPopup, setShowRadarPopup] = useState<boolean>(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState<boolean>(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<number | 'all'>('all');
  const [isMuted, setIsMuted] = useState<boolean>(() => sound.isMuted());

  const [panTarget, setPanTarget] = useState<{
    row: number;
    col: number;
    timestamp: number;
  } | null>(null);

  const [viewportRect, setViewportRect] = useState<{
    startRow: number;
    endRow: number;
    startCol: number;
    endCol: number;
  }>({ startRow: 0, endRow: 20, startCol: 0, endCol: 25 });

  // Notification popup when a quest is completed (displays for 10 seconds)
  const [questCompletePopup, setQuestCompletePopup] = useState<{
    title: string;
    subtitle: string;
    completedCount: number;
    totalCount: number;
  } | null>(null);
  const questPopupTimerRef = useRef<number | null>(null);
  const prevCompletedQuestIdsRef = useRef<Set<number> | null>(null);
  const lastRecordedScoreRef = useRef<number>(0);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  // Load saved progress when scale or signed-in user changes
  const syncSavedProgress = useCallback(() => {
    const parsed = loadSavedScaleState(scale);
    if (parsed) {
      setUserGrid(parsed.userGrid || {});
      setRevealedCells(parsed.revealedCells || {});
      setHintsUsed(parsed.hintsUsed || 0);
      setElapsedSeconds(parsed.elapsedSeconds || 0);
      setLastCompletedWordId(parsed.lastCompletedWordId || null);
      setLastCompletedAt(Number(parsed.lastCompletedAt || 0));
      if (parsed.solvedTodayDate === todayKey) {
        setSolvedTodayFlag(true);
      }
      const isColossal = scale === 'colossal';
      const restoredSecretRevealed = isColossal && Boolean(parsed.secretRevealed);
      const restoredSecretCompleted = isColossal && Boolean(parsed.secretCompleted);
      setSecretRevealed(restoredSecretRevealed);
      setSecretCompleted(restoredSecretCompleted);
      secretRevealScheduledRef.current = restoredSecretRevealed;
      secretFinaleTriggeredRef.current = restoredSecretCompleted;
    } else {
      setUserGrid({});
      setRevealedCells({});
      setHintsUsed(0);
      setElapsedSeconds(0);
      setLastCompletedWordId(null);
      setLastCompletedAt(0);
      setSecretRevealed(false);
      setSecretCompleted(false);
      secretRevealScheduledRef.current = false;
      secretFinaleTriggeredRef.current = false;
    }
    return parsed;
  }, [scale, todayKey]);

  const prevScaleInitRef = useRef<GridScale | null>(null);
  useEffect(() => {
    if (prevScaleInitRef.current === scale) return;
    prevScaleInitRef.current = scale;

    if (secretRevealTimerRef.current !== null) {
      window.clearTimeout(secretRevealTimerRef.current);
      secretRevealTimerRef.current = null;
    }
    setShowCakeClueModal(false);
    setSecretModalVariant(null);
    const loaded = syncSavedProgress();

    let targetWord: PlacedWord | null = null;
    if (loaded && loaded.userGrid && Object.keys(loaded.userGrid).length > 0) {
      const loadedSolvedIds = new Set<string>();
      for (const w of puzzle.words) {
        if (isWordCompleteInGrid(w, loaded.userGrid)) {
          loadedSolvedIds.add(w.id);
        }
      }
      targetWord = findLastCompletedWord(
        puzzle,
        loaded.userGrid,
        loadedSolvedIds,
        loaded.lastCompletedWordId
      );
    }

    const focusWord = targetWord || puzzle.words[0];
    if (focusWord) {
      setSelectedCell({ row: focusWord.row, col: focusWord.col });
      setDirection(focusWord.direction);
      setPanTarget({
        row: focusWord.row + (focusWord.direction === 'down' ? Math.floor(focusWord.length / 2) : 0),
        col: focusWord.col + (focusWord.direction === 'across' ? Math.floor(focusWord.length / 2) : 0),
        timestamp: Date.now(),
      });
    }
    prevCompletedQuestIdsRef.current = null;
    setQuestCompletePopup(null);
  }, [scale, puzzle, syncSavedProgress]);

  useEffect(() => {
    window.addEventListener('unified-auth-updated', syncSavedProgress);
    window.addEventListener('mp-site-auth-updated', syncSavedProgress);
    window.addEventListener(CLOUD_HYDRATED_EVENT, syncSavedProgress);
    return () => {
      window.removeEventListener('unified-auth-updated', syncSavedProgress);
      window.removeEventListener('mp-site-auth-updated', syncSavedProgress);
      window.removeEventListener(CLOUD_HYDRATED_EVENT, syncSavedProgress);
    };
  }, [syncSavedProgress, currentUser?.uid]);

  // Save state to user-scoped localStorage and sync scales to Firestore cloud progress
  useEffect(() => {
    if (gameState === 'TITLE_MENU') return;
    try {
      const payload: SavedScaleState = {
        userGrid,
        revealedCells,
        hintsUsed,
        elapsedSeconds,
        solvedTodayDate: solvedTodayFlag ? todayKey : undefined,
        ...(scale === 'colossal' && secretRevealed ? { secretRevealed: true } : {}),
        ...(scale === 'colossal' && secretCompleted ? { secretCompleted: true } : {}),
        ...(lastCompletedWordId ? { lastCompletedWordId, lastCompletedAt } : {}),
      };
      window.localStorage.setItem(getScaleStorageKey(scale), JSON.stringify(payload));
      if (Object.keys(userGrid).length > 0 || solvedTodayFlag) {
        const scalesMap: Record<string, SavedScaleState> = {};
        for (const s of ['colossal2', 'colossal', 'grand', 'district'] as const) {
          const st = s === scale ? payload : loadSavedScaleState(s);
          if (st && (Object.keys(st.userGrid || {}).length > 0 || st.solvedTodayDate)) {
            scalesMap[s] = st;
          }
        }
        if (Object.keys(scalesMap).length > 0) {
          scheduleCloudProgressSync('mpcolossal', { scales: scalesMap });
        }
      }
    } catch {
      // Ignore quota errors
    }
  }, [
    userGrid,
    revealedCells,
    hintsUsed,
    elapsedSeconds,
    solvedTodayFlag,
    secretRevealed,
    secretCompleted,
    lastCompletedWordId,
    lastCompletedAt,
    todayKey,
    scale,
    gameState,
  ]);

  const isPlayTimerEligible =
    gameState === 'PLAYING' &&
    !showAuthModal &&
    !showStatsModal &&
    !showTransferModal &&
    secretModalVariant === null &&
    !showCakeClueModal;

  // Pause automatically when switching browser tabs / minimizing window
  useEffect(() => {
    const handleVisibilityChange = () => {
      const hidden = document.hidden;
      setIsTabHidden(hidden);
      if (!hidden) {
        lastActivityAtRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Track active user input to auto-pause after 2 minutes of inactivity and resume immediately on activity
  useEffect(() => {
    if (!isPlayTimerEligible) {
      setIsIdlePaused(false);
      return;
    }

    lastActivityAtRef.current = Date.now();
    setIsIdlePaused(false);

    const markActive = () => {
      lastActivityAtRef.current = Date.now();
      setIsIdlePaused(false);
    };

    const markPointerMove = () => {
      // Only extend countdown while actively playing; waking from idle requires a click, key, scroll, or tap
      const now = Date.now();
      if (now - lastActivityAtRef.current > 1000 && now - lastActivityAtRef.current < IDLE_PAUSE_TIMEOUT_MS) {
        lastActivityAtRef.current = now;
      }
    };

    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('wheel', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    window.addEventListener('input', markActive, { passive: true });
    window.addEventListener('pointermove', markPointerMove, { passive: true });

    return () => {
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('wheel', markActive);
      window.removeEventListener('touchstart', markActive);
      window.removeEventListener('input', markActive);
      window.removeEventListener('pointermove', markPointerMove);
    };
  }, [isPlayTimerEligible, IDLE_PAUSE_TIMEOUT_MS]);

  // Session timer when actively playing, visible, not idle, and modals are closed
  useEffect(() => {
    if (!isPlayTimerEligible || isTabHidden || isIdlePaused) return;
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityAtRef.current >= IDLE_PAUSE_TIMEOUT_MS) {
        setIsIdlePaused(true);
        return;
      }
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlayTimerEligible, isTabHidden, isIdlePaused, IDLE_PAUSE_TIMEOUT_MS]);

  // Compute solved words set
  const solvedWordIds = useMemo(() => {
    const set = new Set<string>();
    for (const w of puzzle.words) {
      const dr = w.direction === 'down' ? 1 : 0;
      const dc = w.direction === 'across' ? 1 : 0;
      let allMatch = true;
      for (let i = 0; i < w.length; i++) {
        const key = `${w.row + dr * i},${w.col + dc * i}`;
        if (userGrid[key] !== w.word[i]) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) {
        set.add(w.id);
      }
    }
    return set;
  }, [puzzle.words, userGrid]);

  // Lock every cell belonging to a completely solved word or revealed hint
  const lockedCells = useMemo(() => {
    const locked = new Set<string>();
    for (const key of Object.keys(revealedCells)) {
      if (revealedCells[key]) locked.add(key);
    }
    solvedWordIds.forEach((wordId) => {
      const w = puzzle.wordMap[wordId];
      if (!w) return;
      const dr = w.direction === 'down' ? 1 : 0;
      const dc = w.direction === 'across' ? 1 : 0;
      for (let i = 0; i < w.length; i++) {
        locked.add(`${w.row + dr * i},${w.col + dc * i}`);
      }
    });
    return locked;
  }, [puzzle.wordMap, revealedCells, solvedWordIds]);

  const completedQuestList = useMemo(
    () =>
      puzzle.quests.filter(
        (q) => q.wordIds.length > 0 && q.wordIds.every((id) => solvedWordIds.has(id))
      ),
    [puzzle.quests, solvedWordIds]
  );

  const completedQuestsCount = completedQuestList.length;

  // Atlas Score formula
  const atlasScore = useMemo(() => {
    if (solvedWordIds.size === 0) return 0;
    const multiplier =
      scale === 'colossal2' ? 1.5 : scale === 'colossal' ? 1.35 : scale === 'grand' ? 1.15 : 1;
    const raw =
      (solvedWordIds.size * 100 + completedQuestsCount * 500 - hintsUsed * 40) * multiplier;
    return Math.min(1000000, Math.max(solvedWordIds.size * 25, Math.round(raw)));
  }, [solvedWordIds.size, completedQuestsCount, hintsUsed, scale]);

  const dailyStreak = useDailyStreak('mpcolossal', todayKey, solvedTodayFlag, 1);

  const syncLeaderboardProgress = useCallback(
    (force = false) => {
      if (atlasScore <= 0) return;
      if (!force && atlasScore <= lastRecordedScoreRef.current) return;
      lastRecordedScoreRef.current = Math.max(lastRecordedScoreRef.current, atlasScore);
      const mins = Math.floor(elapsedSeconds / 60);
      const secs = elapsedSeconds % 60;
      const timeFmt = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      saveUnifiedLeaderboardScore({
        user: currentUser,
        gameId: 'mpcolossal',
        puzzleId: `mpcolossal_${scale}`,
        puzzleTitle: `MP Colossal · ${SCALE_CONFIG[scale].size}×${SCALE_CONFIG[scale].size}`,
        score: atlasScore,
        metricLabel: `${atlasScore.toLocaleString()} pts (${solvedWordIds.size} words)`,
        subMetricLabel: `${SCALE_CONFIG[scale].size}×${SCALE_CONFIG[scale].size} · ${completedQuestsCount} quests · ${timeFmt}`,
      }).catch(() => {});
    },
    [atlasScore, completedQuestsCount, currentUser, elapsedSeconds, scale, solvedWordIds.size]
  );

  // Record Daily Streak & confetti & leaderboard when quests or milestones hit
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    if (solvedWordIds.size >= 5 && !solvedTodayFlag) {
      setSolvedTodayFlag(true);
      recordDailyPuzzleSolved('mpcolossal', todayKey, 1);
    }

    const currentCompletedIds = new Set(completedQuestList.map((q) => q.id));

    if (prevCompletedQuestIdsRef.current === null) {
      prevCompletedQuestIdsRef.current = currentCompletedIds;
      return;
    }

    const newlyCompleted = completedQuestList.filter(
      (q) => !prevCompletedQuestIdsRef.current?.has(q.id)
    );
    prevCompletedQuestIdsRef.current = currentCompletedIds;

    if (newlyCompleted.length > 0) {
      const latestQuest = newlyCompleted[newlyCompleted.length - 1];
      sound.playQuestComplete();
      triggerVictoryConfetti();
      setSolvedTodayFlag(true);
      recordDailyPuzzleSolved('mpcolossal', todayKey, 1);
      syncLeaderboardProgress(true);

      setQuestCompletePopup({
        title: latestQuest.title,
        subtitle: latestQuest.subtitle,
        completedCount: currentCompletedIds.size,
        totalCount: puzzle.quests.length,
      });

      if (questPopupTimerRef.current !== null) {
        window.clearTimeout(questPopupTimerRef.current);
      }
      questPopupTimerRef.current = window.setTimeout(() => {
        setQuestCompletePopup(null);
        questPopupTimerRef.current = null;
      }, 10000);
      return;
    }

    if (solvedWordIds.size > 0 && solvedWordIds.size % 10 === 0) {
      syncLeaderboardProgress(false);
    }
  }, [
    solvedWordIds.size,
    completedQuestList,
    puzzle.quests.length,
    gameState,
    solvedTodayFlag,
    todayKey,
    syncLeaderboardProgress,
  ]);

  useEffect(() => {
    return () => {
      if (questPopupTimerRef.current !== null) {
        window.clearTimeout(questPopupTimerRef.current);
      }
      if (secretRevealTimerRef.current !== null) {
        window.clearTimeout(secretRevealTimerRef.current);
      }
    };
  }, []);

  // Trigger Victory / Hidden 25x200 Reveal / Grand Finale when all words solved
  useEffect(() => {
    if (
      gameState !== 'PLAYING' ||
      puzzle.words.length === 0 ||
      solvedWordIds.size !== puzzle.words.length
    ) {
      return;
    }

    if (scale === 'colossal') {
      if (!secretRevealed) {
        // Show the single-clue CAKE reward popup immediately upon finishing the final main-grid clue
        if (!secretRevealScheduledRef.current) {
          secretRevealScheduledRef.current = true;
          setSolvedTodayFlag(true);
          recordDailyPuzzleSolved('mpcolossal', todayKey, 1);
          syncLeaderboardProgress(true);
          setQuestCompletePopup(null);
          setShowCakeClueModal(true);
        }
        return;
      }

      // Extended 225x200 puzzle completed: explosive visual flair + fanfare + grand finale popup
      if (!secretFinaleTriggeredRef.current) {
        secretFinaleTriggeredRef.current = true;
        setSecretCompleted(true);
        setSolvedTodayFlag(true);
        recordDailyPuzzleSolved('mpcolossal', todayKey, 1);
        syncLeaderboardProgress(true);
        sound.playGrandFanfare();
        triggerVictoryConfetti();
        window.setTimeout(() => triggerVictoryConfetti(), 650);
        window.setTimeout(() => triggerVictoryConfetti(), 1350);
        setSecretModalVariant('finale');
      }
      return;
    }

    sound.playQuestComplete();
    triggerVictoryConfetti();
    setSolvedTodayFlag(true);
    recordDailyPuzzleSolved('mpcolossal', todayKey, 1);
    syncLeaderboardProgress(true);
    setGameState('GAME_OVER');
  }, [
    solvedWordIds.size,
    puzzle.words.length,
    gameState,
    scale,
    secretRevealed,
    todayKey,
    syncLeaderboardProgress,
  ]);

  // Determine active word from selectedCell and direction
  const activeWord: PlacedWord | null = useMemo(() => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (!cell || !cell.solution) return null;

    if (direction === 'across' && cell.acrossWordId) {
      return puzzle.wordMap[cell.acrossWordId] || null;
    }
    if (direction === 'down' && cell.downWordId) {
      return puzzle.wordMap[cell.downWordId] || null;
    }
    const fallbackId = cell.acrossWordId || cell.downWordId;
    return fallbackId ? puzzle.wordMap[fallbackId] || null : null;
  }, [puzzle, selectedCell, direction]);

  // Keep direction synced if cell only has one valid direction
  useEffect(() => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (!cell || !cell.solution) return;
    if (direction === 'across' && !cell.acrossWordId && cell.downWordId) {
      setDirection('down');
    } else if (direction === 'down' && !cell.downWordId && cell.acrossWordId) {
      setDirection('across');
    }
  }, [puzzle.cells, selectedCell, direction]);

  const handleSelectCell = useCallback(
    (row: number, col: number, toggleDirectionIfSame = false) => {
      const cell = puzzle.cells[row]?.[col];
      if (!cell || !cell.solution) return;

      // Focus hidden input on touch devices to summon mobile keyboard smoothly
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(pointer: coarse)').matches &&
        mobileInputRef.current
      ) {
        mobileInputRef.current.focus({ preventScroll: true });
      }

      if (
        toggleDirectionIfSame &&
        row === selectedCell.row &&
        col === selectedCell.col
      ) {
        if (direction === 'across' && cell.downWordId) {
          setDirection('down');
          sound.playStep();
          return;
        }
        if (direction === 'down' && cell.acrossWordId) {
          setDirection('across');
          sound.playStep();
          return;
        }
      }

      setSelectedCell({ row, col });
      if (direction === 'across' && !cell.acrossWordId && cell.downWordId) {
        setDirection('down');
      } else if (direction === 'down' && !cell.downWordId && cell.acrossWordId) {
        setDirection('across');
      }
      sound.playStep();
    },
    [puzzle.cells, selectedCell, direction]
  );

  const handleSelectWord = useCallback(
    (word: PlacedWord) => {
      setDirection(word.direction);
      const dr = word.direction === 'down' ? 1 : 0;
      const dc = word.direction === 'across' ? 1 : 0;
      let targetRow = word.row;
      let targetCol = word.col;

      // Auto-skip filled and locked boxes when selecting a word
      let foundEmpty = false;
      for (let i = 0; i < word.length; i++) {
        const r = word.row + dr * i;
        const c = word.col + dc * i;
        const k = `${r},${c}`;
        if (!userGrid[k] && !lockedCells.has(k)) {
          targetRow = r;
          targetCol = c;
          foundEmpty = true;
          break;
        }
      }
      if (!foundEmpty) {
        for (let i = 0; i < word.length; i++) {
          const r = word.row + dr * i;
          const c = word.col + dc * i;
          if (!lockedCells.has(`${r},${c}`)) {
            targetRow = r;
            targetCol = c;
            break;
          }
        }
      }

      setSelectedCell({ row: targetRow, col: targetCol });
      setPanTarget({
        row: word.row + (word.direction === 'down' ? Math.floor(word.length / 2) : 0),
        col: word.col + (word.direction === 'across' ? Math.floor(word.length / 2) : 0),
        timestamp: Date.now(),
      });
      sound.playStep();
    },
    [userGrid, lockedCells]
  );

  const handleCenterCell = useCallback(
    (row: number, col: number) => {
      const clampedRow = Math.max(0, Math.min((puzzle.rows || puzzle.size) - 1, row));
      const clampedCol = Math.max(0, Math.min((puzzle.cols || puzzle.size) - 1, col));
      setPanTarget({ row: clampedRow, col: clampedCol, timestamp: Date.now() });

      for (let rad = 0; rad <= 6; rad++) {
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            const nr = clampedRow + dr;
            const nc = clampedCol + dc;
            const cData = puzzle.cells[nr]?.[nc];
            if (cData && cData.solution) {
              setSelectedCell({ row: nr, col: nc });
              return;
            }
          }
        }
      }
    },
    [puzzle]
  );

  const advanceCursorInWord = useCallback(
    (
      step: 1 | -1,
      updatedGrid?: Record<string, string>,
      fromCell?: { row: number; col: number },
      extraLocked?: Set<string>
    ) => {
      if (!activeWord) return;
      const gridToUse = updatedGrid || userGrid;
      const origin = fromCell || selectedCell;
      const isLocked = (k: string) => lockedCells.has(k) || Boolean(extraLocked?.has(k));
      const dr = activeWord.direction === 'down' ? 1 : 0;
      const dc = activeWord.direction === 'across' ? 1 : 0;

      const currentOffset =
        activeWord.direction === 'down'
          ? origin.row - activeWord.row
          : origin.col - activeWord.col;

      if (step === 1) {
        // 1. Scan forward for next empty, unlocked box
        for (let i = currentOffset + 1; i < activeWord.length; i++) {
          const r = activeWord.row + dr * i;
          const c = activeWord.col + dc * i;
          const k = `${r},${c}`;
          if (!gridToUse[k] && !isLocked(k)) {
            setSelectedCell({ row: r, col: c });
            return;
          }
        }
        // 2. Wrap around from start of word for any earlier empty, unlocked box
        for (let i = 0; i < currentOffset; i++) {
          const r = activeWord.row + dr * i;
          const c = activeWord.col + dc * i;
          const k = `${r},${c}`;
          if (!gridToUse[k] && !isLocked(k)) {
            setSelectedCell({ row: r, col: c });
            return;
          }
        }
        // 3. Fallback: next unlocked cell forward if all cells are filled
        for (let i = currentOffset + 1; i < activeWord.length; i++) {
          const r = activeWord.row + dr * i;
          const c = activeWord.col + dc * i;
          if (!isLocked(`${r},${c}`)) {
            setSelectedCell({ row: r, col: c });
            return;
          }
        }
      } else {
        // Step backward skipping locked boxes
        for (let i = currentOffset - 1; i >= 0; i--) {
          const r = activeWord.row + dr * i;
          const c = activeWord.col + dc * i;
          if (!isLocked(`${r},${c}`)) {
            setSelectedCell({ row: r, col: c });
            return;
          }
        }
      }
    },
    [activeWord, selectedCell, userGrid, lockedCells]
  );

  const handleLetterInput = useCallback(
    (letter: string) => {
      const char = letter.toUpperCase();
      let targetRow = selectedCell.row;
      let targetCol = selectedCell.col;
      let cell = puzzle.cells[targetRow]?.[targetCol];
      if (!cell || !cell.solution) return;

      let key = `${targetRow},${targetCol}`;

      // If current square is locked in (solved word or hint), auto-skip to next empty/unlocked square in active word
      if (lockedCells.has(key)) {
        if (!activeWord) return;
        const dr = activeWord.direction === 'down' ? 1 : 0;
        const dc = activeWord.direction === 'across' ? 1 : 0;
        const currentOffset =
          activeWord.direction === 'down'
            ? targetRow - activeWord.row
            : targetCol - activeWord.col;

        let found: { row: number; col: number } | null = null;
        for (let i = currentOffset + 1; i < activeWord.length; i++) {
          const r = activeWord.row + dr * i;
          const c = activeWord.col + dc * i;
          const k = `${r},${c}`;
          if (!userGrid[k] && !lockedCells.has(k)) {
            found = { row: r, col: c };
            break;
          }
        }
        if (!found) {
          for (let i = 0; i < currentOffset; i++) {
            const r = activeWord.row + dr * i;
            const c = activeWord.col + dc * i;
            const k = `${r},${c}`;
            if (!userGrid[k] && !lockedCells.has(k)) {
              found = { row: r, col: c };
              break;
            }
          }
        }
        if (!found) return;
        targetRow = found.row;
        targetCol = found.col;
        key = `${targetRow},${targetCol}`;
        cell = puzzle.cells[targetRow]?.[targetCol];
        if (!cell || !cell.solution) return;
        setSelectedCell({ row: targetRow, col: targetCol });
      }

      const nextGrid = { ...userGrid, [key]: char };
      setUserGrid(nextGrid);

      // Check if either across or down word touching this cell just became completely solved
      const newlyLocked = new Set<string>();
      const newlySolvedIds: string[] = [];
      const candidateWordIds = [cell.acrossWordId, cell.downWordId].filter(
        (id): id is string => Boolean(id)
      );
      for (const wId of candidateWordIds) {
        const w = puzzle.wordMap[wId];
        if (!w) continue;
        const dr = w.direction === 'down' ? 1 : 0;
        const dc = w.direction === 'across' ? 1 : 0;
        if (isWordCompleteInGrid(w, nextGrid)) {
          if (!solvedWordIds.has(w.id)) newlySolvedIds.push(w.id);
          for (let i = 0; i < w.length; i++) {
            newlyLocked.add(`${w.row + dr * i},${w.col + dc * i}`);
          }
        }
      }

      if (newlySolvedIds.length > 0) {
        const latestId =
          activeWord && newlySolvedIds.includes(activeWord.id)
            ? activeWord.id
            : newlySolvedIds[0];
        setLastCompletedWordId(latestId);
        setLastCompletedAt(Date.now());
        sound.playWordSolved();
      } else {
        sound.playKeyPress(char.charCodeAt(0) - 65);
      }

      advanceCursorInWord(1, nextGrid, { row: targetRow, col: targetCol }, newlyLocked);
    },
    [puzzle.cells, puzzle.wordMap, selectedCell, userGrid, activeWord, solvedWordIds, lockedCells, advanceCursorInWord]
  );

  const handleBackspace = useCallback(() => {
    const key = `${selectedCell.row},${selectedCell.col}`;
    if (lockedCells.has(key)) {
      advanceCursorInWord(-1);
      return;
    }

    if (userGrid[key]) {
      const next = { ...userGrid };
      delete next[key];
      setUserGrid(next);
      sound.playBackspace();
    } else if (activeWord) {
      const dr = activeWord.direction === 'down' ? 1 : 0;
      const dc = activeWord.direction === 'across' ? 1 : 0;
      const currentOffset =
        activeWord.direction === 'down'
          ? selectedCell.row - activeWord.row
          : selectedCell.col - activeWord.col;

      // Skip backwards past any locked cells to reach the nearest unlocked cell
      for (let i = currentOffset - 1; i >= 0; i--) {
        const prevR = activeWord.row + dr * i;
        const prevC = activeWord.col + dc * i;
        const prevKey = `${prevR},${prevC}`;
        if (lockedCells.has(prevKey)) continue;
        setSelectedCell({ row: prevR, col: prevC });
        if (userGrid[prevKey]) {
          const next = { ...userGrid };
          delete next[prevKey];
          setUserGrid(next);
        }
        sound.playBackspace();
        break;
      }
    }
  }, [selectedCell, userGrid, lockedCells, activeWord, advanceCursorInWord]);

  const stepToAdjacentWord = useCallback(
    (delta: 1 | -1) => {
      const total = puzzle.words.length;
      if (total === 0) return;
      const currentIdx = activeWord
        ? puzzle.words.findIndex((w) => w.id === activeWord.id)
        : -1;
      for (let step = 1; step <= total; step++) {
        const nextIdx =
          currentIdx === -1
            ? delta > 0
              ? (step - 1) % total
              : (total - step) % total
            : (currentIdx + delta * step + total * 2) % total;
        const candidate = puzzle.words[nextIdx];
        if (!solvedWordIds.has(candidate.id)) {
          handleSelectWord(candidate);
          return;
        }
      }
      // Fallback if every clue is already solved
      const fallbackIdx =
        currentIdx === -1 ? 0 : (currentIdx + delta + total) % total;
      handleSelectWord(puzzle.words[fallbackIdx]);
    },
    [puzzle.words, activeWord, solvedWordIds, handleSelectWord]
  );

  // Global keyboard shortcuts during PLAYING state
  useEffect(() => {
    if (
      gameState !== 'PLAYING' ||
      showAuthModal ||
      showStatsModal ||
      showTransferModal ||
      secretModalVariant !== null ||
      showCakeClueModal
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const isMobileHelper = targetEl === mobileInputRef.current;
      const tag = targetEl?.tagName;
      if (!isMobileHelper && (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (showStreamMenu) {
          setShowStreamMenu(false);
          return;
        }
        syncLeaderboardProgress(false);
        setGameState('PAUSED');
        return;
      }

      if (showStreamMenu) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        stepToAdjacentWord(e.shiftKey ? -1 : 1);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
        if (direction === 'across' && cell?.downWordId) {
          setDirection('down');
          sound.playStep();
        } else if (direction === 'down' && cell?.acrossWordId) {
          setDirection('across');
          sound.playStep();
        }
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleBackspace();
        return;
      }

      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp'
      ) {
        e.preventDefault();
        const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;

        for (let dist = 1; dist < 15; dist++) {
          const nr = selectedCell.row + dr * dist;
          const nc = selectedCell.col + dc * dist;
          const target = puzzle.cells[nr]?.[nc];
          if (target && target.solution) {
            setSelectedCell({ row: nr, col: nc });
            sound.playStep();
            break;
          }
        }
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleLetterInput(e.key.toUpperCase());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    showAuthModal,
    showStatsModal,
    showTransferModal,
    secretModalVariant,
    showCakeClueModal,
    showStreamMenu,
    selectedCell,
    direction,
    puzzle.cells,
    handleLetterInput,
    handleBackspace,
    stepToAdjacentWord,
    syncLeaderboardProgress,
  ]);

  const recordNewlySolvedFromCell = (
    row: number,
    col: number,
    nextGrid: Record<string, string>,
    preferredWordId?: string
  ) => {
    const cell = puzzle.cells[row]?.[col];
    if (!cell) return;
    const newlySolvedIds: string[] = [];
    for (const wId of [cell.acrossWordId, cell.downWordId]) {
      if (!wId) continue;
      const w = puzzle.wordMap[wId];
      if (w && !solvedWordIds.has(w.id) && isWordCompleteInGrid(w, nextGrid)) {
        newlySolvedIds.push(w.id);
      }
    }
    if (newlySolvedIds.length > 0) {
      const latestId =
        preferredWordId && newlySolvedIds.includes(preferredWordId)
          ? preferredWordId
          : newlySolvedIds[0];
      setLastCompletedWordId(latestId);
      setLastCompletedAt(Date.now());
    }
  };

  // 3-Tier Assistive Hint Handlers
  const handleHintStartOrEnd = () => {
    if (!activeWord) return;
    const dr = activeWord.direction === 'down' ? 1 : 0;
    const dc = activeWord.direction === 'across' ? 1 : 0;

    const indices = [0, activeWord.length - 1];
    for (let i = 1; i < activeWord.length - 1; i++) indices.push(i);

    for (const idx of indices) {
      const r: number = activeWord.row + dr * idx;
      const c: number = activeWord.col + dc * idx;
      const key = `${r},${c}`;
      if (userGrid[key] !== activeWord.word[idx]) {
        const nextGrid = { ...userGrid, [key]: activeWord.word[idx] };
        setUserGrid(nextGrid);
        setRevealedCells((prev) => ({ ...prev, [key]: true }));
        setHintsUsed((h) => h + 1);
        setSelectedCell({ row: r, col: c });
        recordNewlySolvedFromCell(r, c, nextGrid, activeWord.id);
        sound.playHint();
        return;
      }
    }
  };

  const handleHintRevealCell = () => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (!cell || !cell.solution) return;
    const key = `${cell.row},${cell.col}`;
    const nextGrid = { ...userGrid, [key]: cell.solution };
    setUserGrid(nextGrid);
    setRevealedCells((prev) => ({ ...prev, [key]: true }));
    setHintsUsed((h) => h + 1);
    recordNewlySolvedFromCell(cell.row, cell.col, nextGrid, activeWord?.id);
    sound.playHint();
    advanceCursorInWord(1, nextGrid);
  };

  const handleHintRevealWord = () => {
    if (!activeWord) return;
    const dr = activeWord.direction === 'down' ? 1 : 0;
    const dc = activeWord.direction === 'across' ? 1 : 0;
    const nextGrid = { ...userGrid };
    const nextRevealed = { ...revealedCells };

    for (let i = 0; i < activeWord.length; i++) {
      const r = activeWord.row + dr * i;
      const c = activeWord.col + dc * i;
      const key = `${r},${c}`;
      nextGrid[key] = activeWord.word[i];
      nextRevealed[key] = true;
    }

    setUserGrid(nextGrid);
    setRevealedCells(nextRevealed);
    setHintsUsed((h) => h + 1);
    setLastCompletedWordId(activeWord.id);
    setLastCompletedAt(Date.now());
    sound.playWordSolved();
  };

  const handleCompleteQuestWords = (sectorId: number) => {
    const quest = puzzle.quests.find((q) => q.sectorId === sectorId);
    if (!quest) return;
    const nextGrid = { ...userGrid };
    const nextRevealed = { ...revealedCells };
    let lastQuestWordId: string | null = null;

    for (const wId of quest.wordIds) {
      const w = puzzle.wordMap[wId];
      if (!w) continue;
      if (!solvedWordIds.has(w.id)) lastQuestWordId = w.id;
      const dr = w.direction === 'down' ? 1 : 0;
      const dc = w.direction === 'across' ? 1 : 0;
      for (let i = 0; i < w.length; i++) {
        const key = `${w.row + dr * i},${w.col + dc * i}`;
        nextGrid[key] = w.word[i];
        nextRevealed[key] = true;
      }
    }
    setUserGrid(nextGrid);
    setRevealedCells(nextRevealed);
    setHintsUsed((h) => h + 1);
    const resolvedLastId = lastQuestWordId || quest.wordIds[quest.wordIds.length - 1] || null;
    if (resolvedLastId) {
      setLastCompletedWordId(resolvedLastId);
      setLastCompletedAt(Date.now());
    }
    sound.playQuestComplete();
  };

  const handleAutoSolveEntireBoard = () => {
    const nextGrid: Record<string, string> = {};
    const maxR = puzzle.rows || puzzle.size;
    const maxC = puzzle.cols || puzzle.size;
    for (let r = 0; r < maxR; r++) {
      const rowArr = puzzle.cells[r];
      if (!rowArr) continue;
      for (let c = 0; c < maxC; c++) {
        const sol = rowArr[c]?.solution;
        if (sol) {
          nextGrid[`${r},${c}`] = sol;
        }
      }
    }
    setUserGrid(nextGrid);
    if (scale === 'colossal') {
      // Return to active board so the CAKE bonus clue popup or grand finale flow triggers authentically
      setGameState('PLAYING');
      return;
    }
    sound.playQuestComplete();
    triggerVictoryConfetti();
    setGameState('GAME_OVER');
  };

  const handleCakeClueSolved = useCallback(() => {
    sound.playWordSolved();
    triggerVictoryConfetti();
    if (secretRevealTimerRef.current !== null) {
      window.clearTimeout(secretRevealTimerRef.current);
    }
    secretRevealTimerRef.current = window.setTimeout(() => {
      secretRevealTimerRef.current = null;
      setShowCakeClueModal(false);
      setGameState('PLAYING');
      setQuestCompletePopup(null);
      setSecretRevealed(true);
      setSecretModalVariant('reveal');
      sound.playSecretExplosion();
      triggerVictoryConfetti();
      window.setTimeout(() => triggerVictoryConfetti(), 550);
    }, 5000);
  }, []);

  const handleRestartPuzzle = () => {
    if (secretRevealTimerRef.current !== null) {
      window.clearTimeout(secretRevealTimerRef.current);
      secretRevealTimerRef.current = null;
    }
    secretRevealScheduledRef.current = false;
    secretFinaleTriggeredRef.current = false;
    setSecretRevealed(false);
    setSecretCompleted(false);
    setShowCakeClueModal(false);
    setSecretModalVariant(null);
    setUserGrid({});
    setRevealedCells({});
    setHintsUsed(0);
    setElapsedSeconds(0);
    setLastCompletedWordId(null);
    setLastCompletedAt(0);
    try {
      window.localStorage.removeItem(getScaleStorageKey(scale));
      window.localStorage.removeItem(`colossal_crossword_save_v1_${scale}`);
    } catch {
      // Ignore storage error
    }
    setGameState('PLAYING');
    prevCompletedQuestIdsRef.current = new Set();
    setQuestCompletePopup(null);
  };

  const currentSector = useMemo(() => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    const sId = cell ? cell.sectorId : 0;
    return puzzle.sectors[sId % puzzle.sectors.length];
  }, [puzzle, selectedCell]);

  const handleChangeStreamLayout = useCallback(
    (enabled: boolean) => {
      setStreamLayout(enabled);
      setShowStreamMenu(false);
      if (enabled) {
        setIsDesktopSidebarOpen(false);
        setIsMobileSidebarOpen(false);
        setShowRadarPopup(true);
      }
      setPanTarget({
        row: selectedCell.row,
        col: selectedCell.col,
        timestamp: Date.now(),
      });
    },
    [selectedCell.row, selectedCell.col]
  );

  const toggleActiveDirection = () => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (direction === 'across' && cell?.downWordId) {
      setDirection('down');
      sound.playStep();
    } else if (direction === 'down' && cell?.acrossWordId) {
      setDirection('across');
      sound.playStep();
    }
  };

  const handleStartOrResumeAtlas = useCallback(() => {
    if (showStatsModal || showAuthModal || showTransferModal) return;
    const hasProgress = Object.keys(userGrid).length > 0;
    if (hasProgress) {
      const targetWord = findLastCompletedWord(
        puzzle,
        userGrid,
        solvedWordIds,
        lastCompletedWordId
      );
      if (targetWord) {
        setDirection(targetWord.direction);
        setSelectedCell({ row: targetWord.row, col: targetWord.col });
        setPanTarget({
          row:
            targetWord.row +
            (targetWord.direction === 'down' ? Math.floor(targetWord.length / 2) : 0),
          col:
            targetWord.col +
            (targetWord.direction === 'across' ? Math.floor(targetWord.length / 2) : 0),
          timestamp: Date.now(),
        });
      }
    }
    setGameState('PLAYING');
  }, [puzzle, userGrid, solvedWordIds, lastCompletedWordId, showStatsModal, showAuthModal, showTransferModal]);

  const hasExistingProgressForScale = useCallback(
    (targetScale: GridScale): boolean => {
      if (targetScale === scale) {
        return Object.keys(userGrid).length > 0;
      }
      const existing = loadSavedScaleState(targetScale);
      return Boolean(existing && Object.keys(existing.userGrid || {}).length > 0);
    },
    [scale, userGrid]
  );

  const handleImportTransferState = useCallback(
    (transfer: MpColossalTransferFile, importMode: 'replace' | 'merge') => {
      const targetScale = transfer.scale;
      const incoming = transfer.state;
      const existingOnTarget: SavedScaleState | null =
        targetScale === scale
          ? {
              userGrid,
              revealedCells,
              hintsUsed,
              elapsedSeconds,
              solvedTodayDate: solvedTodayFlag ? todayKey : undefined,
              ...(scale === 'colossal' && secretRevealed ? { secretRevealed: true } : {}),
              ...(scale === 'colossal' && secretCompleted ? { secretCompleted: true } : {}),
              ...(lastCompletedWordId ? { lastCompletedWordId, lastCompletedAt } : {}),
            }
          : loadSavedScaleState(targetScale);

      let nextState: SavedScaleState;
      if (importMode === 'merge' && existingOnTarget) {
        const mergedGrid: Record<string, string> = {
          ...(existingOnTarget.userGrid || {}),
        };
        for (const [cellKey, letter] of Object.entries(incoming.userGrid || {})) {
          if (!mergedGrid[cellKey] || incoming.revealedCells?.[cellKey]) {
            mergedGrid[cellKey] = letter;
          }
        }
        const mergedRevealed: Record<string, boolean> = {
          ...(existingOnTarget.revealedCells || {}),
          ...(incoming.revealedCells || {}),
        };
        const incomingLastAt = Number(incoming.lastCompletedAt || 0);
        const existingLastAt = Number(existingOnTarget.lastCompletedAt || 0);
        const preferIncomingLast = incomingLastAt >= existingLastAt && Boolean(incoming.lastCompletedWordId);

        nextState = {
          userGrid: mergedGrid,
          revealedCells: mergedRevealed,
          hintsUsed: Math.max(existingOnTarget.hintsUsed || 0, incoming.hintsUsed || 0),
          elapsedSeconds: Math.max(
            existingOnTarget.elapsedSeconds || 0,
            incoming.elapsedSeconds || 0
          ),
          solvedTodayDate:
            existingOnTarget.solvedTodayDate === todayKey || incoming.solvedTodayDate === todayKey
              ? todayKey
              : incoming.solvedTodayDate || existingOnTarget.solvedTodayDate,
          ...(targetScale === 'colossal' &&
          (existingOnTarget.secretRevealed || incoming.secretRevealed)
            ? { secretRevealed: true }
            : {}),
          ...(targetScale === 'colossal' &&
          (existingOnTarget.secretCompleted || incoming.secretCompleted)
            ? { secretCompleted: true }
            : {}),
          ...(preferIncomingLast
            ? {
                lastCompletedWordId: incoming.lastCompletedWordId,
                lastCompletedAt: incomingLastAt || Date.now(),
              }
            : existingOnTarget.lastCompletedWordId
              ? {
                  lastCompletedWordId: existingOnTarget.lastCompletedWordId,
                  lastCompletedAt: existingLastAt,
                }
              : incoming.lastCompletedWordId
                ? {
                    lastCompletedWordId: incoming.lastCompletedWordId,
                    lastCompletedAt: incomingLastAt || Date.now(),
                  }
                : {}),
        };
      } else {
        nextState = {
          userGrid: { ...(incoming.userGrid || {}) },
          revealedCells: { ...(incoming.revealedCells || {}) },
          hintsUsed: incoming.hintsUsed || 0,
          elapsedSeconds: incoming.elapsedSeconds || 0,
          ...(incoming.solvedTodayDate ? { solvedTodayDate: incoming.solvedTodayDate } : {}),
          ...(targetScale === 'colossal' && incoming.secretRevealed ? { secretRevealed: true } : {}),
          ...(targetScale === 'colossal' && incoming.secretCompleted ? { secretCompleted: true } : {}),
          ...(incoming.lastCompletedWordId
            ? {
                lastCompletedWordId: incoming.lastCompletedWordId,
                lastCompletedAt: Number(incoming.lastCompletedAt || Date.now()),
              }
            : {}),
        };
      }

      // Persist immediately to localStorage + cloud sync across scales
      try {
        window.localStorage.setItem(getScaleStorageKey(targetScale), JSON.stringify(nextState));
        const scalesMap: Record<string, SavedScaleState> = {};
        for (const s of ['colossal2', 'colossal', 'grand', 'district'] as const) {
          const st = s === targetScale ? nextState : loadSavedScaleState(s);
          if (st && (Object.keys(st.userGrid || {}).length > 0 || st.solvedTodayDate)) {
            scalesMap[s] = st;
          }
        }
        if (Object.keys(scalesMap).length > 0) {
          scheduleCloudProgressSync('mpcolossal', { scales: scalesMap });
        }
      } catch {
        // Ignore storage quota errors
      }

      const restoredSecretRevealed = targetScale === 'colossal' && Boolean(nextState.secretRevealed);
      const restoredSecretCompleted =
        targetScale === 'colossal' && Boolean(nextState.secretCompleted);

      // Update React state synchronously in one batched commit so cross-scale switching never clobbers storage
      setUserGrid(nextState.userGrid);
      setRevealedCells(nextState.revealedCells);
      setHintsUsed(nextState.hintsUsed);
      setElapsedSeconds(nextState.elapsedSeconds);
      setLastCompletedWordId(nextState.lastCompletedWordId || null);
      setLastCompletedAt(Number(nextState.lastCompletedAt || 0));
      setSolvedTodayFlag(nextState.solvedTodayDate === todayKey);
      setSecretRevealed(restoredSecretRevealed);
      setSecretCompleted(restoredSecretCompleted);
      secretRevealScheduledRef.current = restoredSecretRevealed;
      secretFinaleTriggeredRef.current = restoredSecretCompleted;
      prevCompletedQuestIdsRef.current = null;
      setQuestCompletePopup(null);

      if (targetScale !== scale) {
        setScale(targetScale);
      } else {
        const targetPuzzle = generateColossalCrossword(
          targetScale,
          targetScale === 'colossal' && restoredSecretRevealed
        );
        const solvedIds = new Set<string>();
        for (const w of targetPuzzle.words) {
          if (isWordCompleteInGrid(w, nextState.userGrid)) {
            solvedIds.add(w.id);
          }
        }
        const focusWord =
          findLastCompletedWord(
            targetPuzzle,
            nextState.userGrid,
            solvedIds,
            nextState.lastCompletedWordId
          ) || targetPuzzle.words[0];
        if (focusWord) {
          setSelectedCell({ row: focusWord.row, col: focusWord.col });
          setDirection(focusWord.direction);
          setPanTarget({
            row:
              focusWord.row +
              (focusWord.direction === 'down' ? Math.floor(focusWord.length / 2) : 0),
            col:
              focusWord.col +
              (focusWord.direction === 'across' ? Math.floor(focusWord.length / 2) : 0),
            timestamp: Date.now(),
          });
        }
      }

      sound.playWordSolved();
      setGameState('PLAYING');
    },
    [
      scale,
      userGrid,
      revealedCells,
      hintsUsed,
      elapsedSeconds,
      solvedTodayFlag,
      todayKey,
      secretRevealed,
      secretCompleted,
      lastCompletedWordId,
      lastCompletedAt,
    ]
  );

  const handleJumpToWordFromStats = useCallback(
    (word: PlacedWord) => {
      handleSelectWord(word);
      setGameState('PLAYING');
    },
    [handleSelectWord]
  );

  const handleFindMissingAnswer = useCallback(() => {
    const unsolvedWords = puzzle.words.filter((w) => !solvedWordIds.has(w.id));
    if (unsolvedWords.length === 0) {
      setShowStreamMenu(false);
      setGameState('PLAYING');
      return;
    }

    let targetWord: PlacedWord;
    if (unsolvedWords.length === 1) {
      targetWord = unsolvedWords[0];
    } else if (activeWord && !solvedWordIds.has(activeWord.id)) {
      const currentIdx = unsolvedWords.findIndex((w) => w.id === activeWord.id);
      targetWord = unsolvedWords[(currentIdx + 1) % unsolvedWords.length];
    } else {
      let closest = unsolvedWords[0];
      let closestDistSq = Number.POSITIVE_INFINITY;
      for (const w of unsolvedWords) {
        const midRow = w.row + (w.direction === 'down' ? w.length / 2 : 0);
        const midCol = w.col + (w.direction === 'across' ? w.length / 2 : 0);
        const dRow = midRow - selectedCell.row;
        const dCol = midCol - selectedCell.col;
        const distSq = dRow * dRow + dCol * dCol;
        if (distSq < closestDistSq) {
          closestDistSq = distSq;
          closest = w;
        }
      }
      targetWord = closest;
    }

    handleSelectWord(targetWord);
    setShowStreamMenu(false);
    setGameState('PLAYING');
  }, [puzzle.words, solvedWordIds, activeWord, selectedCell, handleSelectWord]);

  if (gameState === 'TITLE_MENU') {
    const hasProgress = Object.keys(userGrid).length > 0;
    return (
      <>
        <TitleScreen
          selectedScale={scale}
          onSelectScale={(newScale) => setScale(newScale)}
          initialMode={mode}
          onSelectMode={(m) => setMode(m)}
          streamLayout={streamLayout}
          onSelectStreamLayout={handleChangeStreamLayout}
          hasSavedProgress={hasProgress}
          savedStats={{
            solvedWords: solvedWordIds.size,
            totalWords: puzzle.words.length,
          }}
          isMuted={isMuted}
          onToggleMute={() => setIsMuted(sound.toggleMute())}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          currentUser={currentUser}
          streak={dailyStreak.streak}
          solvedToday={dailyStreak.solvedToday}
          onOpenSignIn={openSignInModal}
          onOpenLeaderboard={openLeaderboardModal}
          onOpenStats={openStatsModal}
          onOpenTransfer={openTransferModal}
          onStartGame={handleStartOrResumeAtlas}
        />
        <AtlasStatsModal
          isOpen={showStatsModal}
          onClose={() => setShowStatsModal(false)}
          puzzle={puzzle}
          userGrid={userGrid}
          revealedCells={revealedCells}
          solvedWordIds={solvedWordIds}
          completedQuestsCount={completedQuestsCount}
          hintsUsed={hintsUsed}
          elapsedSeconds={elapsedSeconds}
          atlasScore={atlasScore}
          dailyStreak={dailyStreak.streak}
          solvedToday={dailyStreak.solvedToday}
          onJumpToWord={handleJumpToWordFromStats}
        />
        <SaveTransferModal
          isOpen={showTransferModal}
          onClose={() => setShowTransferModal(false)}
          currentScale={scale}
          currentState={{
            userGrid,
            revealedCells,
            hintsUsed,
            elapsedSeconds,
            solvedTodayDate: solvedTodayFlag ? todayKey : undefined,
            ...(scale === 'colossal' && secretRevealed ? { secretRevealed: true } : {}),
            ...(scale === 'colossal' && secretCompleted ? { secretCompleted: true } : {}),
            ...(lastCompletedWordId ? { lastCompletedWordId, lastCompletedAt } : {}),
          }}
          solvedWordsCount={solvedWordIds.size}
          totalWordsCount={puzzle.words.length}
          defaultPlayerName={currentUser ? getCleanDisplayName(currentUser) : ''}
          hasExistingProgressForScale={hasExistingProgressForScale}
          onImportState={handleImportTransferState}
        />
        <UnifiedAuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          user={currentUser}
          initialGameId="mpcolossal"
          initialTab={authModalTab}
        />
      </>
    );
  }

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden flex flex-col bg-[#FBF8F1] dark:bg-[#11031A] text-[#2B0938] dark:text-[#F5F3F7] select-none transition-colors">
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
      {/* Hidden touch-friendly input so mobile OS soft keyboards can type into the grid */}
      <input
        ref={mobileInputRef}
        type="text"
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-hidden="true"
        tabIndex={-1}
        value=""
        onChange={(e) => {
          const val = e.target.value.replace(/[^a-zA-Z]/g, '');
          if (val) {
            handleLetterInput(val.slice(-1).toUpperCase());
          }
          e.target.value = '';
        }}
        className="fixed top-0 left-0 w-px h-px opacity-0 pointer-events-none text-[16px] leading-none caret-transparent border-0 p-0 m-0"
      />

      {/* Top Missing Piece HUD Bar (hidden completely in Stream View; options live behind bottom Menu button) */}
      {!streamLayout && (
        <header className="min-h-12 sm:min-h-14 py-1.5 px-2 sm:px-4 gap-1.5 sm:gap-3 bg-white/95 dark:bg-[#1a0624]/95 border-b border-purple-200 dark:border-purple-900/60 flex flex-wrap items-center justify-between shrink-0 z-30 backdrop-blur-md">
          {/* Left: Solo Games Back + 3D Logo + Title */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <Link
              to="/solo-games"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-bold text-[#4a1259] dark:text-amber-300 bg-purple-100/80 dark:bg-purple-900/50 hover:bg-purple-200/80 dark:hover:bg-purple-800/60 border border-purple-200/80 dark:border-purple-700/60 transition-colors whitespace-nowrap shrink-0"
              title="Back to Solo Games"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Solo Games</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                syncLeaderboardProgress(false);
                setGameState('TITLE_MENU');
              }}
              className="flex items-center gap-1.5 sm:gap-2 text-left group shrink-0 cursor-pointer"
            >
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt="MP Colossal"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-contain drop-shadow"
              />
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#3b0d47] dark:text-white group-hover:text-amber-500 dark:group-hover:text-[#F6C915] transition-colors whitespace-nowrap">
                MP <span className="text-amber-500 dark:text-[#F6C915]">Colossal</span>
              </span>
            </button>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular truncate">
              <span aria-hidden="true">·</span>
              <span className="text-amber-600 dark:text-[#F6C915] font-bold">
                {puzzle.rows}×{puzzle.cols}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-[#4a1259] dark:text-purple-200 font-medium">
                {currentSector?.name}
              </span>
            </div>
          </div>

          {/* Center Telemetry */}
          <div className="hidden xl:flex items-center gap-3 text-xs font-mono-tabular text-slate-600 dark:text-purple-200/85 bg-purple-50/80 dark:bg-[#240938] px-3 py-1.5 rounded-xl border border-purple-200/70 dark:border-purple-800/60">
            <span>
              Words:{' '}
              <strong className="text-[#3b0d47] dark:text-white">
                {solvedWordIds.size.toLocaleString()}
              </strong>
              /{puzzle.words.length.toLocaleString()}
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>
              Quests:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {completedQuestsCount}
              </strong>
              /{puzzle.quests.length}
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>
              Score:{' '}
              <strong className="text-amber-600 dark:text-[#F6C915]">
                {atlasScore.toLocaleString()}
              </strong>
            </span>
          </div>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="hidden sm:flex items-center bg-purple-50 dark:bg-[#11031A] border border-purple-200 dark:border-purple-800/70 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setCellSize((s) => Math.max(24, s - 6))}
                title="Zoom Out Grid"
                className="p-1 text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white rounded transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCellSize((s) => (s >= 60 ? 48 : 64))}
                title="Toggle Jumbo 64px Type"
                className="px-1.5 py-0.5 text-[11px] font-mono-tabular font-bold text-amber-600 dark:text-[#F6C915] transition-colors cursor-pointer whitespace-nowrap"
              >
                {cellSize}px
              </button>
              <button
                type="button"
                onClick={() => setCellSize((s) => Math.min(76, s + 6))}
                title="Zoom In Grid"
                className="p-1 text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white rounded transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCellSize(48);
                  setPanTarget({
                    row: selectedCell.row,
                    col: selectedCell.col,
                    timestamp: Date.now(),
                  });
                }}
                title="Reset View"
                className="p-1 text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white rounded transition-colors cursor-pointer border-l border-purple-200/70 dark:border-purple-800/70 ml-0.5 pl-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setPanTarget({
                  row: selectedCell.row,
                  col: selectedCell.col,
                  timestamp: Date.now(),
                })
              }
              title="Center Active Cell"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
              <span className="hidden md:inline">Center</span>
            </button>

            <button
              type="button"
              onClick={() => setShowErrors((prev) => !prev)}
              title="Highlight Incorrect Letters"
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                showErrors
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-purple-50 dark:bg-[#240938] border-purple-200 dark:border-purple-800/70 text-[#4a1259] dark:text-purple-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Check</span>
            </button>

            {/* Clues Drawer Toggle */}
            <button
              type="button"
              onClick={() => setIsDesktopSidebarOpen((prev) => !prev)}
              title={isDesktopSidebarOpen ? 'Hide Side Clue Bar' : 'Show Side Clue Bar'}
              className={`hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isDesktopSidebarOpen
                  ? 'bg-[#F6C915] text-[#1D0830] border-[#D4A437]'
                  : 'bg-purple-50 dark:bg-[#240938] text-[#4a1259] dark:text-purple-100 border-purple-200 dark:border-purple-800/70'
              }`}
            >
              {isDesktopSidebarOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span>Clues</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
              title="Open Quests & Clue List"
              className="lg:hidden inline-flex items-center gap-1 px-2 py-1.5 text-xs font-bold text-[#1D0830] bg-[#F6C915] border border-[#D4A437] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Clues</span>
            </button>

            <button
              type="button"
              onClick={openStatsModal}
              title="Atlas Statistics"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915]" />
              <span className="hidden lg:inline">Stats</span>
            </button>

            <button
              type="button"
              onClick={openTransferModal}
              title="Download or Upload Crossword State"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915]" />
              <span className="hidden xl:inline">Save / Pass</span>
            </button>

            <button
              type="button"
              onClick={openLeaderboardModal}
              title="Leaderboard"
              className="hidden sm:inline-flex p-1.5 text-amber-600 dark:text-[#F6C915] bg-amber-500/10 border border-amber-400/35 rounded-lg transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={openSignInModal}
                title="Account"
                className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold cursor-pointer"
              >
                <UserProfileIcon
                  user={currentUser}
                  className="w-4 h-4 shrink-0"
                  fallback={<UserIcon className="w-3.5 h-3.5" />}
                />
                <span className="max-w-[80px] truncate">{getCleanDisplayName(currentUser)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openSignInModal}
                title="Sign In"
                className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#2d0938] text-amber-300 border border-amber-400/40 text-xs font-bold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
              variant="light"
              compact
            />

            <button
              type="button"
              onClick={() => setIsMuted(sound.toggleMute())}
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              className="hidden sm:inline-flex p-1.5 text-[#4a1259] dark:text-purple-200 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-500 dark:text-[#F6C915]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-1.5 text-[#4a1259] dark:text-purple-200 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#4a1259]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                syncLeaderboardProgress(false);
                setGameState('PAUSED');
              }}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span>Menu</span>
            </button>
          </div>
        </header>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left/Center Playfield Column */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {streamLayout ? (
            /* STREAM LAYOUT TOP CLUE BANNER — dynamically maximizes clue font size to fill available space */
            <div className="w-full bg-white/95 dark:bg-[#1a0624] border-b border-purple-200 dark:border-purple-900/60 flex justify-center shrink-0 z-20 px-1.5">
              <button
                type="button"
                onClick={toggleActiveDirection}
                title="Click or press Space to toggle Across/Down"
                style={{
                  width: streamGridWidthPx > 0 ? `${streamGridWidthPx}px` : '100%',
                  maxWidth: '100%',
                }}
                className="px-2 py-1.5 sm:py-2 hover:bg-purple-50 dark:hover:bg-[#240938] flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer"
              >
                {activeWord ? (
                  <>
                    <div className="flex items-center justify-center gap-2 text-[11px] sm:text-xs shrink-0">
                      <span className="font-mono-tabular font-extrabold text-[#1D0830] bg-[#F6C915] px-2 py-0.5 rounded whitespace-nowrap">
                        {activeWord.number} {activeWord.direction === 'across' ? 'ACROSS' : 'DOWN'}
                      </span>
                      <span className="font-mono-tabular font-medium text-slate-600 dark:text-purple-200 whitespace-nowrap">
                        {activeWord.category}
                      </span>
                    </div>
                    <div className="w-full h-[15vh] min-h-[96px] max-h-[176px]">
                      <DynamicClueText
                        text={activeWord.clue}
                        centered
                        tightLeading
                        maxPx={120}
                        minPx={12}
                      />
                    </div>
                  </>
                ) : (
                  <div className="h-[15vh] min-h-[96px] max-h-[176px] flex items-center justify-center text-base sm:text-lg font-medium text-slate-500 dark:text-purple-300 text-center">
                    Select any white square on the 12×12 grid to view its clue
                  </div>
                )}
              </button>
            </div>
          ) : (
            /* FULL ATLAS TOP CLUE BAR (always visible at top on mobile & desktop so keyboard never obscures it) */
            <div className="flex items-center justify-between gap-1.5 sm:gap-3 px-2 sm:px-4 py-1.5 sm:py-2 bg-white/95 dark:bg-[#1a0624] border-b border-purple-200 dark:border-purple-900/60 shrink-0 z-30 shadow-xs">
              <button
                type="button"
                onClick={() => stepToAdjacentWord(-1)}
                title="Previous Clue (Shift+Tab)"
                aria-label="Previous Clue"
                className="p-2 md:p-1.5 text-[#4a1259] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleActiveDirection}
                title="Click or press Space to toggle Across/Down"
                className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-1 md:gap-4 px-2.5 sm:px-3.5 py-1.5 bg-purple-50/90 dark:bg-[#240938] hover:border-[#F6C915] border border-purple-200 dark:border-purple-800/70 rounded-lg text-left transition-colors cursor-pointer"
              >
                {activeWord ? (
                  <>
                    <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 min-w-0">
                      <div className="flex items-center justify-between md:justify-start gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono-tabular text-[11px] sm:text-xs font-extrabold text-[#1D0830] bg-[#F6C915] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                            {activeWord.number} {activeWord.direction.toUpperCase()}
                          </span>
                          <span className="md:hidden font-mono-tabular text-[11px] text-slate-500 dark:text-purple-300 truncate">
                            {activeWord.category}
                          </span>
                        </div>
                        <span className="md:hidden inline-flex items-center gap-1 text-[10px] font-mono-tabular text-slate-500 dark:text-purple-300 shrink-0">
                          <ArrowLeftRight className="w-3 h-3 text-amber-500 dark:text-[#F6C915]" />
                          <span>Flip</span>
                        </span>
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-[#2B0938] dark:text-white leading-snug md:truncate">
                        {activeWord.clue}
                      </span>
                    </div>
                    <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-purple-300 font-mono-tabular whitespace-nowrap shrink-0">
                      <span>{activeWord.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>R{activeWord.row + 1}:C{activeWord.col + 1}</span>
                      <ArrowLeftRight className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915] ml-1" />
                    </div>
                  </>
                ) : (
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-purple-300">
                    Tap any white square on the grid to inspect its clue
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => stepToAdjacentWord(1)}
                title="Next Clue (Tab)"
                aria-label="Next Clue"
                className="p-2 md:p-1.5 text-[#4a1259] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Interactive Crossword Viewport */}
          <div className="flex-1 relative min-h-0">
            <CrosswordBoard
              puzzle={puzzle}
              userGrid={userGrid}
              revealedCells={revealedCells}
              lockedCells={lockedCells}
              selectedCell={selectedCell}
              direction={direction}
              activeWord={activeWord}
              cellSize={cellSize}
              defaultCellSize={48}
              streamMode={streamLayout}
              showErrors={showErrors}
              darkMode={darkMode}
              panTarget={panTarget}
              onSelectCell={handleSelectCell}
              onZoomChange={setCellSize}
              onResetView={() => {
                setCellSize(48);
                setPanTarget({
                  row: selectedCell.row,
                  col: selectedCell.col,
                  timestamp: Date.now(),
                });
              }}
              onViewportChange={setViewportRect}
              onStreamWidthChange={setStreamGridWidthPx}
              overlayContent={
                <>
                  {/* Automatic Idle-Pause Banner */}
                  {isIdlePaused && gameState === 'PLAYING' && !questCompletePopup && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        lastActivityAtRef.current = Date.now();
                        setIsIdlePaused(false);
                      }}
                      className="pointer-events-auto absolute top-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md bg-white/95 dark:bg-[#1e062e]/95 border border-purple-300 dark:border-[#D4A437]/70 text-[#2B0938] dark:text-[#F5F3F7] px-4 py-2.5 rounded-xl shadow-xl flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#3b0d47] dark:text-white truncate">
                            Timer paused due to inactivity
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-purple-300 truncate">
                            Click or type anywhere to resume tracking
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          lastActivityAtRef.current = Date.now();
                          setIsIdlePaused(false);
                        }}
                        className="px-2.5 py-1 text-xs font-bold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Resume
                      </button>
                    </div>
                  )}

                  {/* 10-Second Quest Completion Pop-up */}
                  {questCompletePopup && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="pointer-events-auto absolute top-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-sm bg-gradient-to-b from-[#2B0938]/98 via-[#21062C]/98 to-[#16041F]/98 border-2 border-[#F6C915] text-[#F5F3F7] px-4 py-3 rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.75)] animate-in fade-in zoom-in-95 duration-200"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#F6C915]/20 border border-[#F6C915]/60 flex items-center justify-center shrink-0">
                            <Trophy className="w-5 h-5 text-[#F6C915]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#F6C915]">
                              <Sparkles className="w-3 h-3 shrink-0" />
                              <span>
                                Quest Completed · {questCompletePopup.completedCount}/
                                {questCompletePopup.totalCount}
                              </span>
                            </div>
                            <h4 className="text-sm font-extrabold text-white truncate mt-0.5">
                              {questCompletePopup.title}
                            </h4>
                            <p className="text-[11px] text-purple-200/85 truncate">
                              {questCompletePopup.subtitle}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Pop-up Atlas Radar over the bottom-right of the grid */}
                  {showRadarPopup && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      onWheel={(e) => e.stopPropagation()}
                      className="absolute bottom-2.5 right-2.5 z-30"
                    >
                      <MiniMap
                        puzzle={puzzle}
                        userGrid={userGrid}
                        activeWord={activeWord}
                        viewportRect={viewportRect}
                        onCenterCell={handleCenterCell}
                        onClose={() => setShowRadarPopup(false)}
                      />
                    </div>
                  )}
                </>
              }
            />

            {/* Right-edge pop-in tab when desktop Side Clue Bar is collapsed */}
            {!isDesktopSidebarOpen && (
              <button
                type="button"
                onClick={() => setIsDesktopSidebarOpen(true)}
                title="Show Side Clue Bar"
                aria-label="Show Side Clue Bar"
                className="hidden lg:flex items-center gap-1.5 absolute top-1/2 -translate-y-1/2 right-0 z-30 pl-2 pr-1.5 py-3 bg-[#2B0938]/95 hover:bg-[#3b0d47] text-[#F6C915] border border-r-0 border-[#D4A437] rounded-l-xl shadow-xl transition-colors cursor-pointer"
              >
                <PanelRightOpen className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Bottom Action & Clue Bar */}
          <div
            className={`relative bg-white/95 dark:bg-[#1a0624]/95 border-t border-purple-200 dark:border-purple-900/60 ${
              streamLayout ? 'px-2.5 py-2' : 'px-2.5 sm:px-4 py-2 space-y-2'
            } z-30 shrink-0`}
          >
            {/* Stream View Menu Popover containing all header options */}
            {streamLayout && showStreamMenu && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
                  onClick={() => setShowStreamMenu(false)}
                />
                <div
                  role="dialog"
                  aria-label="Stream View Menu"
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-[min(94vw,420px)] bg-white dark:bg-[#1c0729] border-2 border-[#D4A437]/70 rounded-2xl shadow-2xl p-3.5 space-y-3"
                >
                  {/* Brand, Solo Games, and Close */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-purple-200 dark:border-purple-800/70">
                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        syncLeaderboardProgress(false);
                        setGameState('TITLE_MENU');
                      }}
                      className="flex items-center gap-2 text-left group cursor-pointer min-w-0"
                    >
                      <img
                        src="/assets/aistudio/3d_logo_944e5372.png"
                        alt="MP Colossal"
                        className="w-7 h-7 rounded-full object-contain drop-shadow shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold tracking-tight text-[#3b0d47] dark:text-white group-hover:text-amber-500 dark:group-hover:text-[#F6C915] transition-colors truncate">
                          MP <span className="text-amber-500 dark:text-[#F6C915]">Colossal</span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-purple-300 truncate">
                          12×12 Stream · {currentSector?.name}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to="/solo-games"
                        onClick={() => setShowStreamMenu(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#4a1259] dark:text-amber-300 bg-purple-100/80 dark:bg-purple-900/50 hover:bg-purple-200/80 dark:hover:bg-purple-800/60 border border-purple-200/80 dark:border-purple-700/60 transition-colors whitespace-nowrap"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Solo Games</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setShowStreamMenu(false)}
                        aria-label="Close Menu"
                        className="p-1.5 rounded-lg text-[#4a1259] dark:text-purple-200 bg-purple-50 dark:bg-[#2a0c3f] hover:bg-purple-100 dark:hover:bg-purple-900/70 border border-purple-200 dark:border-purple-800/70 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress & Streak Summary */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-50/90 dark:bg-[#240938] border border-purple-200/80 dark:border-purple-800/60 text-xs font-mono-tabular">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600 dark:text-purple-200">
                      <span>
                        Words:{' '}
                        <strong className="text-[#3b0d47] dark:text-white">
                          {solvedWordIds.size.toLocaleString()}
                        </strong>
                        /{puzzle.words.length.toLocaleString()}
                      </span>
                      <span>
                        Quests:{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {completedQuestsCount}
                        </strong>
                        /{puzzle.quests.length}
                      </span>
                      <span>
                        Score:{' '}
                        <strong className="text-amber-600 dark:text-[#F6C915]">
                          {atlasScore.toLocaleString()}
                        </strong>
                      </span>
                    </div>
                    <DailyStreakBadge
                      streak={dailyStreak.streak}
                      solvedToday={dailyStreak.solvedToday}
                      variant="light"
                      compact
                    />
                  </div>

                  {/* All Header Controls Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPanTarget({
                          row: selectedCell.row,
                          col: selectedCell.col,
                          timestamp: Date.now(),
                        });
                        setShowStreamMenu(false);
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer"
                    >
                      <LocateFixed className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                      <span>Center Cell</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleFindMissingAnswer}
                      disabled={solvedWordIds.size >= puzzle.words.length}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Search className="w-4 h-4 shrink-0" />
                      <span>Find Missing Answer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowErrors((prev) => !prev)}
                      className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                        showErrors
                          ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-purple-50 dark:bg-[#240938] border-purple-200 dark:border-purple-800/70 text-[#4a1259] dark:text-purple-100 hover:bg-purple-100 dark:hover:bg-purple-900/60'
                      }`}
                    >
                      <Eye className="w-4 h-4 shrink-0" />
                      <span>Check Errors: {showErrors ? 'On' : 'Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.innerWidth >= 1024) {
                          setIsDesktopSidebarOpen((prev) => !prev);
                        } else {
                          setIsMobileSidebarOpen((prev) => !prev);
                        }
                        setShowStreamMenu(false);
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] border border-[#D4A437] rounded-xl transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span>Clues &amp; Quests</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openStatsModal();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0" />
                      <span>Atlas Stats</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openTransferModal();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0" />
                      <span>Save / Pass File</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openLeaderboardModal();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-[#F6C915] bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/35 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trophy className="w-4 h-4 shrink-0" />
                      <span>Leaderboard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openSignInModal();
                      }}
                      className={`flex items-center gap-2 px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                        currentUser
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                          : 'bg-[#2d0938] text-amber-300 border-amber-400/40 hover:bg-[#3e0e4d]'
                      }`}
                    >
                      {currentUser ? (
                        <>
                          <UserProfileIcon
                            user={currentUser}
                            className="w-4 h-4 shrink-0"
                            fallback={<UserIcon className="w-3.5 h-3.5 shrink-0" />}
                          />
                          <span className="truncate">{getCleanDisplayName(currentUser)}</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4 shrink-0" />
                          <span>Sign In</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsMuted(sound.toggleMute())}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer"
                    >
                      {isMuted ? (
                        <VolumeX className="w-4 h-4 text-rose-500 shrink-0" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                      )}
                      <span>{isMuted ? 'Audio Muted' : 'Audio On'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDarkMode((d) => !d)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer"
                    >
                      {darkMode ? (
                        <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <Moon className="w-4 h-4 text-[#4a1259] shrink-0" />
                      )}
                      <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChangeStreamLayout(false)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer"
                    >
                      <LayoutGrid className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                      <span>Full Atlas View</span>
                    </button>
                  </div>

                  {/* Atlas Pause / Scale / Reset Menu Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowStreamMenu(false);
                      syncLeaderboardProgress(false);
                      setGameState('PAUSED');
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-extrabold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-xl transition-colors cursor-pointer shadow-xs"
                  >
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Atlas Pause, Grid Scale &amp; Reset</span>
                  </button>
                </div>
              </>
            )}

            {!streamLayout && (
              <div className="hidden md:flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => stepToAdjacentWord(-1)}
                  aria-label="Previous Clue"
                  title="Previous Clue (Shift+Tab)"
                  className="min-w-[44px] min-h-[44px] px-3 flex items-center justify-center text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={toggleActiveDirection}
                  title="Tap to switch Across / Down direction"
                  className="flex-1 min-w-0 min-h-[44px] px-3 py-1.5 bg-purple-50/90 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 hover:border-[#F6C915] rounded-xl flex flex-col justify-center text-left cursor-pointer transition-colors"
                >
                  {activeWord ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[11px] font-bold text-amber-600 dark:text-[#F6C915] whitespace-nowrap">
                          {activeWord.number} {activeWord.direction.toUpperCase()} ·{' '}
                          {activeWord.category}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-purple-300 font-mono-tabular whitespace-nowrap">
                          <ArrowLeftRight className="w-3 h-3 text-amber-500 dark:text-[#F6C915]" />
                          <span>Flip Dir</span>
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-[#2B0938] dark:text-white line-clamp-2 leading-snug mt-0.5">
                        {activeWord.clue}
                      </p>
                    </>
                  ) : (
                    <span className="text-xs sm:text-sm text-slate-500 dark:text-purple-300">
                      Tap any square on the grid to view its clue
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => stepToAdjacentWord(1)}
                  aria-label="Next Clue"
                  title="Next Clue (Tab)"
                  className="min-w-[44px] min-h-[44px] px-3 flex items-center justify-center text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Hint & Radar Buttons */}
            <div
              className={`flex items-center gap-1.5 flex-wrap ${
                streamLayout ? 'justify-center' : 'justify-center sm:justify-end'
              }`}
            >
              {streamLayout && (
                <>
                  <button
                    type="button"
                    onClick={() => stepToAdjacentWord(-1)}
                    aria-label="Previous Clue"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleActiveDirection}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
                    <span>Flip</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleHintStartOrEnd}
                disabled={!activeWord}
                title="Hint 1: Reveal the first or last letter of this word"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
                <span>{streamLayout ? '1. Edge' : '1. Edge Letter'}</span>
              </button>

              <button
                type="button"
                onClick={handleHintRevealCell}
                disabled={!activeWord}
                title="Hint 2: Reveal currently focused square"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                <Compass className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{streamLayout ? '2. Square' : '2. Reveal Square'}</span>
              </button>

              <button
                type="button"
                onClick={handleHintRevealWord}
                disabled={!activeWord}
                title="Hint 3: Reveal entire active word"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-amber-700 dark:text-[#F6C915] bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{streamLayout ? '3. Word' : '3. Reveal Word'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRadarPopup((prev) => !prev)}
                title="Toggle Pop-up Atlas Radar Minimap"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  showRadarPopup
                    ? 'bg-[#F6C915] text-[#1D0830] border-[#D4A437]'
                    : 'bg-purple-50 dark:bg-[#240938] text-[#4a1259] dark:text-purple-100 border-purple-200 dark:border-purple-800/70'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{streamLayout ? 'Radar' : 'Atlas Radar'}</span>
              </button>

              {streamLayout && (
                <>
                  <button
                    type="button"
                    onClick={() => stepToAdjacentWord(1)}
                    aria-label="Next Clue"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowStreamMenu((prev) => !prev)}
                    aria-expanded={showStreamMenu}
                    aria-label="Toggle Stream Menu"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shadow-xs ${
                      showStreamMenu
                        ? 'bg-[#2B0938] text-[#F6C915] border-[#F6C915]'
                        : 'bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] border-[#D4A437]'
                    }`}
                  >
                    {showStreamMenu ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
                    <span>Menu</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <AtlasSidebar
          puzzle={puzzle}
          mode={mode}
          onChangeMode={setMode}
          activeWord={activeWord}
          solvedWordIds={solvedWordIds}
          selectedSectorFilter={selectedSectorFilter}
          onChangeSectorFilter={setSelectedSectorFilter}
          onSelectWord={handleSelectWord}
          onSolveCurrentSectorDemo={handleCompleteQuestWords}
          isDesktopOpen={isDesktopSidebarOpen}
          onToggleDesktop={() => setIsDesktopSidebarOpen((prev) => !prev)}
          isOpenOnMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />
      </div>

      {/* Pause / Victory / Summary Modal */}
      <SummaryModal
        isOpen={gameState === 'PAUSED' || gameState === 'GAME_OVER'}
        isVictory={gameState === 'GAME_OVER'}
        puzzle={puzzle}
        solvedWordsCount={solvedWordIds.size}
        filledCellsCount={Object.keys(userGrid).length}
        hintsUsed={hintsUsed}
        elapsedSeconds={elapsedSeconds}
        atlasScore={atlasScore}
        streamLayout={streamLayout}
        onChangeStreamLayout={handleChangeStreamLayout}
        onClose={() => setGameState('PLAYING')}
        onRestartPuzzle={handleRestartPuzzle}
        onChangeScale={(newScale) => setScale(newScale)}
        onReturnToTitle={() => setGameState('TITLE_MENU')}
        onAutoSolveEntireBoard={handleAutoSolveEntireBoard}
        onOpenLeaderboard={openLeaderboardModal}
        onOpenStats={() => {
          setGameState('PLAYING');
          openStatsModal();
        }}
        onOpenTransfer={() => {
          setGameState('PLAYING');
          openTransferModal();
        }}
        onFindMissingAnswer={handleFindMissingAnswer}
      />

      {/* Dedicated Atlas Statistics View */}
      <AtlasStatsModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        puzzle={puzzle}
        userGrid={userGrid}
        revealedCells={revealedCells}
        solvedWordIds={solvedWordIds}
        completedQuestsCount={completedQuestsCount}
        hintsUsed={hintsUsed}
        elapsedSeconds={elapsedSeconds}
        atlasScore={atlasScore}
        dailyStreak={dailyStreak.streak}
        solvedToday={dailyStreak.solvedToday}
        onJumpToWord={handleJumpToWordFromStats}
      />

      {/* Download / Upload Crossword State Modal */}
      <SaveTransferModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        currentScale={scale}
        currentState={{
          userGrid,
          revealedCells,
          hintsUsed,
          elapsedSeconds,
          solvedTodayDate: solvedTodayFlag ? todayKey : undefined,
          ...(scale === 'colossal' && secretRevealed ? { secretRevealed: true } : {}),
          ...(scale === 'colossal' && secretCompleted ? { secretCompleted: true } : {}),
          ...(lastCompletedWordId ? { lastCompletedWordId, lastCompletedAt } : {}),
        }}
        solvedWordsCount={solvedWordIds.size}
        totalWordsCount={puzzle.words.length}
        defaultPlayerName={currentUser ? getCleanDisplayName(currentUser) : ''}
        hasExistingProgressForScale={hasExistingProgressForScale}
        onImportState={handleImportTransferState}
      />

      {/* Single-Clue CAKE Reward Popup after finishing main 200x200 Colossal grid */}
      <FinalBonusClueModal
        isOpen={showCakeClueModal}
        onSolved={handleCakeClueSolved}
      />

      {/* Secret 25x200 Reveal & Grand Finale Celebration Modal (MP Colossal only) */}
      <SecretCelebrationModal
        variant={secretModalVariant}
        secretWordCount={Math.max(0, puzzle.words.length - puzzle.mainWordCount)}
        totalWordsSolved={solvedWordIds.size}
        elapsedSeconds={elapsedSeconds}
        atlasScore={atlasScore}
        onPrimaryAction={() => {
          const currentVariant = secretModalVariant;
          setSecretModalVariant(null);
          if (currentVariant === 'reveal') {
            const firstSecret = puzzle.words.find((w) => w.isSecret);
            if (firstSecret) {
              handleSelectWord(firstSecret);
            } else {
              handleCenterCell(puzzle.secretStartRow ?? 200, Math.floor((puzzle.cols || 200) / 2));
            }
          }
        }}
        onReplayFanfare={
          secretModalVariant === 'finale'
            ? () => {
                sound.playGrandFanfare();
                triggerVictoryConfetti();
              }
            : undefined
        }
        onOpenLeaderboard={() => {
          setSecretModalVariant(null);
          openLeaderboardModal();
        }}
        onReturnToTitle={() => {
          setSecretModalVariant(null);
          setGameState('TITLE_MENU');
        }}
      />

      {/* Unified Solo Games Auth & Public Leaderboard Modal */}
      <UnifiedAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        user={currentUser}
        initialGameId="mpcolossal"
        initialTab={authModalTab}
      />
    </div>
  );
}
