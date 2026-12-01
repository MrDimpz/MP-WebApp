import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { CLOUD_HYDRATED_EVENT } from '@/lib/cloud-progress';
import {
  getLondonTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { useSiteTheme } from '@/lib/site-theme';
import {
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { BottomDock } from './components/BottomDock';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { TopBar } from './components/TopBar';
import { WinModal } from './components/WinModal';
import { WordsDrawer } from './components/WordsDrawer';
import { getPuzzleSet } from './data/wordDictionaries';
import { CubeEngine } from './three/CubeEngine';
import {
  CubeSize,
  CubeStatusSnapshot,
  GamePhase,
  MoveHint,
  SliceMove,
} from './types/cube';
import { soundEngine } from './utils/sound';
import {
  LexiCubeStats,
  loadLexiCubePrefs,
  loadLexiCubeStats,
  recordLexiCubeSolve,
  saveLexiCubePrefs,
} from './utils/storage';
import './index.css';

export default function LexiCubeApp() {
  const { user } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const todayDateKey = useMemo(() => getLondonTodayDateStr(), []);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CubeEngine | null>(null);
  const winTimeoutRef = useRef<number | null>(null);

  const [size, setSize] = useState<CubeSize>(3);
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [stepsRemaining, setStepsRemaining] = useState(0);
  const [activeHint, setActiveHint] = useState<MoveHint | null>(null);
  const [status, setStatus] = useState<CubeStatusSnapshot | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const enabled = loadLexiCubePrefs().soundEnabled;
    soundEngine.setEnabled(enabled);
    return enabled;
  });
  const [showConfetti, setShowConfetti] = useState(false);
  const [showWinModal, setShowWinModal] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Persistent stats + solve summary
  const [stats, setStats] = useState<LexiCubeStats>(() => loadLexiCubeStats());
  const [lastSolveScore, setLastSolveScore] = useState(0);
  const [lastSolveIsNewBest, setLastSolveIsNewBest] = useState(false);

  // Unified Account & Leaderboard modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('leaderboards');

  // Default WordsDrawer open on wide desktop viewports, collapsed on compact/mobile screens
  const [drawerOpen, setDrawerOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true,
  );

  // Sync stats on auth change or cloud hydration
  useEffect(() => {
    const refreshFromStorage = () => {
      setStats(loadLexiCubeStats());
    };
    refreshFromStorage();
    window.addEventListener(CLOUD_HYDRATED_EVENT, refreshFromStorage);
    window.addEventListener('unified-auth-updated', refreshFromStorage);
    window.addEventListener('mp-site-auth-updated', refreshFromStorage);
    return () => {
      window.removeEventListener(CLOUD_HYDRATED_EVENT, refreshFromStorage);
      window.removeEventListener('unified-auth-updated', refreshFromStorage);
      window.removeEventListener('mp-site-auth-updated', refreshFromStorage);
    };
  }, [user?.uid]);

  const solvedToday = useMemo(
    () =>
      stats.lastSolvedDate === todayDateKey ||
      stats.solvedDates.includes(todayDateKey),
    [stats.lastSolvedDate, stats.solvedDates, todayDateKey],
  );

  const dailyStreak = useDailyStreak('lexicube', todayDateKey, solvedToday);

  // Refs synced for engine callbacks without re-mounting WebGL
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const sizeRef = useRef<CubeSize>(size);
  sizeRef.current = size;
  const movesRef = useRef<number>(moves);
  movesRef.current = moves;
  const elapsedRef = useRef<number>(elapsedSec);
  elapsedRef.current = elapsedSec;
  const hintsUsedRef = useRef<number>(hintsUsed);
  hintsUsedRef.current = hintsUsed;
  const userRef = useRef(user);
  userRef.current = user;
  const todayDateKeyRef = useRef(todayDateKey);
  todayDateKeyRef.current = todayDateKey;
  const activeHintRef = useRef<MoveHint | null>(activeHint);
  activeHintRef.current = activeHint;

  const currentPuzzle = getPuzzleSet(size, puzzleIndex);

  const clearWinTimer = () => {
    if (winTimeoutRef.current !== null) {
      window.clearTimeout(winTimeoutRef.current);
      winTimeoutRef.current = null;
    }
  };

  // Mount Three.js engine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const initialPuzzle = getPuzzleSet(3, 0);
    const engine = new CubeEngine(
      container,
      initialPuzzle,
      {
        onStatusChange: (snapshot) => {
          setStatus(snapshot);
        },
        onScrambleStateChange: (scrambling) => {
          if (scrambling) {
            setPhase('scrambling');
            setMoves(0);
            setElapsedSec(0);
            setHintsUsed(0);
            setCanUndo(false);
            setCanRedo(false);
            setShowConfetti(false);
            setShowWinModal(false);
          } else {
            setPhase((prev) => (prev === 'scrambling' ? 'playing' : prev));
          }
        },
        onMoveCommit: ({ source, canUndo: u, canRedo: r, stepsRemaining: rem, isFullySolved }) => {
          setCanUndo(u);
          setCanRedo(r);
          setStepsRemaining(rem);
          if (source === 'scramble') return;

          const currentPhase = phaseRef.current;
          if ((currentPhase === 'ready' || currentPhase === 'solved') && !isFullySolved) {
            setPhase('playing');
          }

          let nextMoves = movesRef.current;
          if (source === 'player' || source === 'redo' || source === 'hint') {
            nextMoves = movesRef.current + 1;
            setMoves(nextMoves);
          } else if (source === 'undo') {
            nextMoves = Math.max(0, movesRef.current - 1);
            setMoves(nextMoves);
          }

          if (isFullySolved && currentPhase === 'playing') {
            setPhase('solved');
            setShowConfetti(true);

            const solvedSize = sizeRef.current;
            const solvedSeconds = elapsedRef.current;
            const solvedHints = hintsUsedRef.current;
            const { stats: updatedStats, solveScore, isNewBest } = recordLexiCubeSolve({
              size: solvedSize,
              moves: nextMoves,
              elapsedSec: solvedSeconds,
              hintsUsed: solvedHints,
              todayDateKey: todayDateKeyRef.current,
            });
            setStats(updatedStats);
            setLastSolveScore(solveScore);
            setLastSolveIsNewBest(isNewBest);

            recordDailyPuzzleSolved('lexicube', todayDateKeyRef.current);

            void saveUnifiedLeaderboardScore({
              user: userRef.current,
              gameId: 'lexicube',
              puzzleId: 'lexicube_career_best',
              puzzleTitle: `LexiCube ${solvedSize}×${solvedSize}`,
              score: updatedStats.bestScore,
              metricLabel: `${updatedStats.bestScore.toLocaleString()} pts (${updatedStats.cubesSolved} solved)`,
              subMetricLabel: `Latest: ${solvedSize}×${solvedSize} in ${nextMoves} moves`,
            });

            clearWinTimer();
            winTimeoutRef.current = window.setTimeout(() => {
              setShowWinModal(true);
            }, 580);
          }
        },
        onHintChange: (hint) => {
          setActiveHint(hint);
        },
        onContextLostChange: (lost) => {
          setContextLost(lost);
        },
      },
      darkMode,
    );

    engineRef.current = engine;
    return () => {
      clearWinTimer();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update 3D studio theme when site dark/light mode changes
  useEffect(() => {
    engineRef.current?.setDarkMode(darkMode);
  }, [darkMode]);

  // Game clock ticking only during active play
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const loadPuzzle = useCallback((nextSize: CubeSize, nextIdx: number) => {
    clearWinTimer();
    const puzzle = getPuzzleSet(nextSize, nextIdx);
    setSize(nextSize);
    setPuzzleIndex(nextIdx);
    setPhase('ready');
    setMoves(0);
    setElapsedSec(0);
    setHintsUsed(0);
    setCanUndo(false);
    setCanRedo(false);
    setStepsRemaining(0);
    setActiveHint(null);
    setShowConfetti(false);
    setShowWinModal(false);
    engineRef.current?.rebuildCube(puzzle);
  }, []);

  const handleSelectSize = useCallback(
    (nextSize: CubeSize) => {
      if (nextSize === size && phase === 'ready') return;
      loadPuzzle(nextSize, 0);
    },
    [size, phase, loadPuzzle],
  );

  const handleScramble = useCallback(() => {
    clearWinTimer();
    setShowConfetti(false);
    setShowWinModal(false);
    engineRef.current?.scramble();
  }, []);

  const handleReset = useCallback(() => {
    loadPuzzle(size, puzzleIndex);
  }, [size, puzzleIndex, loadPuzzle]);

  const handleCyclePuzzleSet = useCallback(() => {
    loadPuzzle(size, puzzleIndex + 1);
  }, [size, puzzleIndex, loadPuzzle]);

  const handleUndo = useCallback(() => {
    engineRef.current?.undo();
  }, []);

  const handleRedo = useCallback(() => {
    engineRef.current?.redo();
  }, []);

  const handleRequestHint = useCallback(() => {
    const hint = engineRef.current?.requestHint();
    if (hint) {
      setHintsUsed((h) => h + 1);
    }
  }, []);

  const handleApplyHint = useCallback(() => {
    engineRef.current?.applyActiveHint();
  }, []);

  const handleDismissHint = useCallback(() => {
    engineRef.current?.clearHint(true);
  }, []);

  const handleQuickMove = useCallback((move: SliceMove) => {
    engineRef.current?.enqueuePlayerMove(move);
  }, []);

  const handleFocusFace = useCallback((normal: [number, number, number]) => {
    engineRef.current?.focusFaceNormal(normal);
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.focusDefaultCamera(true);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      saveLexiCubePrefs({ soundEnabled: next });
      return next;
    });
  }, []);

  const handleNextSize = useCallback(() => {
    const nextSize: CubeSize = size === 3 ? 4 : 5;
    loadPuzzle(nextSize, 0);
    window.setTimeout(() => {
      engineRef.current?.scramble();
    }, 120);
  }, [size, loadPuzzle]);

  const openAuthModal = useCallback((tab: 'account' | 'leaderboards') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  // Keyboard shortcuts for Undo/Redo, Face Turns (U D L R F B), Hint (?), and Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (authModalOpen) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          engineRef.current?.redo();
        } else {
          engineRef.current?.undo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        engineRef.current?.redo();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        if (showWinModal) {
          setShowWinModal(false);
        } else if (activeHintRef.current) {
          engineRef.current?.clearHint(true);
        }
        return;
      }

      if (e.key === 'Enter' && activeHintRef.current) {
        e.preventDefault();
        engineRef.current?.applyActiveHint();
        return;
      }

      if (e.key === '?' || e.key.toLowerCase() === 'i') {
        e.preventDefault();
        const hint = engineRef.current?.requestHint();
        if (hint) setHintsUsed((h) => h + 1);
        return;
      }

      const key = e.key.toUpperCase();
      const s = sizeRef.current;
      const ccw = e.shiftKey;
      const moveMap: Record<string, SliceMove> = {
        U: { axis: 'y', layer: s - 1, dir: ccw ? 1 : -1 },
        D: { axis: 'y', layer: 0, dir: ccw ? -1 : 1 },
        R: { axis: 'x', layer: s - 1, dir: ccw ? 1 : -1 },
        L: { axis: 'x', layer: 0, dir: ccw ? -1 : 1 },
        F: { axis: 'z', layer: s - 1, dir: ccw ? 1 : -1 },
        B: { axis: 'z', layer: 0, dir: ccw ? -1 : 1 },
      };

      const mapped = moveMap[key];
      if (mapped) {
        e.preventDefault();
        engineRef.current?.enqueuePlayerMove(mapped);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWinModal, authModalOpen]);

  const isScrambling = phase === 'scrambling';

  return (
    <div
      className={`lexicube-root relative h-[100dvh] w-full overflow-hidden ${
        darkMode ? 'bg-[#160524] text-[#F5F1FA]' : 'bg-[#F4EEF9] text-[#2B0938]'
      }`}
    >
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        aria-label="Interactive 3D Word Cube viewport"
        className="fixed inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#160524]/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl border-2 border-[#D4A437]/60 bg-[#200735] p-6 text-[#F8F4FF]">
            <h2
              className="text-lg font-extrabold text-[#F6C915]"
              style={{ fontFamily: 'var(--lc-font-display)' }}
            >
              3D Graphics Paused
            </h2>
            <p className="mt-2 text-sm text-[#D6C6E8]">
              WebGL context was temporarily interrupted. Click below to restore the cube.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-[#F6C915] px-5 text-xs font-extrabold text-[#1A052A] hover:bg-[#FFE066] cursor-pointer"
            >
              Restore View
            </button>
          </div>
        </div>
      )}

      {/* Top HUD Bar (Desktop) & Floating Slide-Over Menu (Mobile) */}
      <TopBar
        size={size}
        moves={moves}
        elapsedSec={elapsedSec}
        phase={phase}
        solvedWords={status?.solvedRowCount ?? size * 6}
        totalWords={status?.totalRows ?? size * 6}
        bestScore={stats.bestScore}
        cubesSolved={stats.cubesSolved}
        puzzleTitle={currentPuzzle.title}
        drawerOpen={drawerOpen}
        darkMode={darkMode}
        soundEnabled={soundEnabled}
        dailyStreak={dailyStreak}
        user={user}
        onSelectSize={handleSelectSize}
        onScramble={handleScramble}
        onReset={handleReset}
        onCyclePuzzleSet={handleCyclePuzzleSet}
        onToggleDrawer={() => setDrawerOpen((o) => !o)}
        onToggleTheme={toggleDarkMode}
        onToggleSound={handleToggleSound}
        onOpenAuthModal={openAuthModal}
      />

      {/* Responsive Target Words Drawer (Slide-Up Bottom Sheet on mobile, Right Drawer on desktop) */}
      <WordsDrawer
        open={drawerOpen}
        puzzleTitle={currentPuzzle.title}
        status={status}
        darkMode={darkMode}
        onClose={() => setDrawerOpen(false)}
        onFocusFace={handleFocusFace}
        onCyclePuzzleSet={handleCyclePuzzleSet}
        disabled={isScrambling}
      />

      {/* Responsive Bottom Controls (Thumb Bar on mobile, Collapsible Dock on desktop) */}
      <BottomDock
        size={size}
        canUndo={canUndo}
        canRedo={canRedo}
        canHint={stepsRemaining > 0 && !isScrambling}
        activeHint={activeHint}
        stepsRemaining={stepsRemaining}
        solvedWords={status?.solvedRowCount ?? size * 6}
        totalWords={status?.totalRows ?? size * 6}
        drawerOpen={drawerOpen}
        disabled={isScrambling}
        soundEnabled={soundEnabled}
        darkMode={darkMode}
        onScramble={handleScramble}
        onToggleDrawer={() => setDrawerOpen((o) => !o)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onRequestHint={handleRequestHint}
        onApplyHint={handleApplyHint}
        onDismissHint={handleDismissHint}
        onQuickMove={handleQuickMove}
        onResetCamera={handleResetCamera}
        onToggleSound={handleToggleSound}
      />

      {/* Celebratory Confetti Overlay */}
      <ConfettiCanvas active={showConfetti} />

      {/* Completion Modal */}
      <WinModal
        open={showWinModal}
        size={size}
        moves={moves}
        elapsedSec={elapsedSec}
        hintsUsed={hintsUsed}
        solveScore={lastSolveScore}
        totalScore={stats.totalScore}
        isNewBest={lastSolveIsNewBest}
        darkMode={darkMode}
        onScrambleAgain={handleScramble}
        onNextSize={handleNextSize}
        onInspectCube={() => setShowWinModal(false)}
        onOpenLeaderboard={() => {
          setShowWinModal(false);
          openAuthModal('leaderboards');
        }}
      />

      {/* Unified Account & Public Leaderboard Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        initialGameId="lexicube"
        initialTab={authModalTab}
      />
    </div>
  );
}
