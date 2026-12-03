import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Cake,
  LogIn,
  Moon,
  Pause,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { CLOUD_HYDRATED_EVENT } from '@/lib/cloud-progress';
import {
  getLondonTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getCleanDisplayName,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import velvetBackdropUrl from './assets/images/tabletop_velvet_backdrop_1796227276440.jpg';
import { BirthdayCake, getTierCenterYPercent } from './components/BirthdayCake';
import { CakeWheel } from './components/CakeWheel';
import { PauseModal } from './components/GameModals';
import { SolvingDeck } from './components/SolvingDeck';
import { TitleScreen } from './components/TitleScreen';
import {
  DIFFICULTY_MODE_ORDER,
  DIFFICULTY_MODES,
  getLetterCount,
  normalizeAnswer,
  TIER_CONFIGS,
} from './engine/difficultyEngine';
import {
  applyClueNoteHint,
  applyLetterRevealHint,
  changeDifficultyMode,
  clearSavedGameState,
  createInitialGameState,
  findNextUnsolvedIndex,
  findPrevUnsolvedIndex,
  getTierSolvedCount,
  getTotalSegmentCount,
  getTotalSolvedSegments,
  loadSavedGameState,
  reshuffleTier,
  revealCurrentSegment,
  saveGameState,
  submitSegmentAnswer,
  switchActiveTier,
} from './engine/gameLogic';
import { soundEngine } from './engine/soundEngine';
import { DifficultyMode, GameState, TierNumber } from './engine/types';
import {
  GrandTierStats,
  loadGrandTierPrefs,
  loadGrandTierStats,
  recordGrandTierProgress,
  saveGrandTierPrefs,
} from './utils/storage';
import './index.css';

function fireRoyalConfetti(isGrandVictory: boolean) {
  const colors = ['#F6C915', '#D4A437', '#9D4EDD', '#6F2DA8', '#FFE87C', '#7CE0AD'];
  confetti({
    particleCount: isGrandVictory ? 110 : 65,
    spread: isGrandVictory ? 95 : 70,
    origin: { y: 0.58 },
    colors,
  });
  if (isGrandVictory) {
    window.setTimeout(() => {
      confetti({
        particleCount: 75,
        angle: 60,
        spread: 60,
        origin: { x: 0.1, y: 0.65 },
        colors,
      });
      confetti({
        particleCount: 75,
        angle: 120,
        spread: 60,
        origin: { x: 0.9, y: 0.65 },
        colors,
      });
    }, 240);
  }
}

export default function GrandTierApp() {
  const { user } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const todayDateKey = useMemo(() => getLondonTodayDateStr(), []);

  const [state, setState] = useState<GameState>(() => {
    const saved = loadSavedGameState();
    const prefs = loadGrandTierPrefs();
    const initial = saved ?? createInitialGameState();
    soundEngine.setMuted(prefs.muted);
    return { ...initial, muted: prefs.muted };
  });

  const [stats, setStats] = useState<GrandTierStats>(() => loadGrandTierStats());
  const [guess, setGuess] = useState('');
  const [feedbackState, setFeedbackState] = useState<'idle' | 'wrong' | 'solved'>('idle');
  const [lastPointsEarned, setLastPointsEarned] = useState(0);
  const [lastSolvedStamp, setLastSolvedStamp] = useState(0);

  // Camera transition state between side-view Birthday Cake & top-down Tier Play
  const [cameraTransition, setCameraTransition] = useState<'idle' | 'zooming_in' | 'zooming_out'>('idle');
  const [transitionTier, setTransitionTier] = useState<TierNumber>(state.activeTier);
  const [pausedFromScreen, setPausedFromScreen] = useState<'CAKE_VIEW' | 'PLAYING'>('PLAYING');
  const [justCompletedTier, setJustCompletedTier] = useState<TierNumber | null>(null);
  const [completionBanner, setCompletionBanner] = useState<{
    tier: TierNumber;
    tierName: string;
    segmentCount: number;
    pureSolves: number;
    isGrandVictory: boolean;
  } | null>(null);

  // Unified Account & Leaderboard modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('leaderboards');

  const openAuthModal = useCallback((tab: 'account' | 'leaderboards') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const feedbackTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const completionDelayTimerRef = useRef<number | null>(null);
  const screenBeforePauseRef = useRef<'CAKE_VIEW' | 'PLAYING'>('PLAYING');
  const lastSubmittedScoreRef = useRef<number>(0);

  // Cloud hydration + user switch listener
  useEffect(() => {
    const refreshFromStorage = () => {
      setStats(loadGrandTierStats());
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

  const dailyStreak = useDailyStreak('grandtier', todayDateKey, solvedToday);

  const activeTierProgress = state.tiers[state.activeTier];
  const activeSegment = activeTierProgress.segments[state.selectedSegmentIndex];
  const activeTotalLetters = getLetterCount(activeSegment.clue.answer);

  // Sync mute state & persist board progress
  useEffect(() => {
    soundEngine.setMuted(state.muted);
    saveGrandTierPrefs({ muted: state.muted });
    saveGameState(state);
  }, [state]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (completionDelayTimerRef.current) {
        window.clearTimeout(completionDelayTimerRef.current);
      }
    };
  }, []);

  const clearTransitionTimers = useCallback(() => {
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (completionDelayTimerRef.current) {
      window.clearTimeout(completionDelayTimerRef.current);
      completionDelayTimerRef.current = null;
    }
  }, []);

  const prefersReducedMotion = useCallback(() => {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }, []);

  const flashFeedback = useCallback((kind: 'wrong' | 'solved', durationMs: number) => {
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setFeedbackState(kind);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackState('idle');
      feedbackTimerRef.current = null;
    }, durationMs);
  }, []);

  const syncScoreToLeaderboard = useCallback(
    (nextState: GameState, updatedStats: GrandTierStats, forceSubmit: boolean) => {
      const scoreToSubmit = Math.max(nextState.totalScore, updatedStats.bestScore);
      if (scoreToSubmit <= 0) return;
      if (!forceSubmit && scoreToSubmit <= lastSubmittedScoreRef.current) return;
      lastSubmittedScoreRef.current = scoreToSubmit;

      const accuracy =
        nextState.totalAttempts > 0
          ? Math.round((nextState.totalCorrect / nextState.totalAttempts) * 100)
          : 100;

      const modeCfg = DIFFICULTY_MODES[nextState.difficultyMode];
      void saveUnifiedLeaderboardScore({
        user,
        gameId: 'grandtier',
        puzzleId: `grandtier_${nextState.difficultyMode}`,
        puzzleTitle: `Grand Tier · ${modeCfg.label} (${modeCfg.topSegments})`,
        score: scoreToSubmit,
        metricLabel: `${scoreToSubmit.toLocaleString()} pts`,
        subMetricLabel: `${modeCfg.label} · Tier ${nextState.activeTier} · ${updatedStats.segmentsSolved} seg · ${accuracy}%`,
      });
    },
    [user],
  );

  const handleSelectSegment = useCallback((index: number) => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => ({
      ...prev,
      selectedSegmentIndex: index,
    }));
  }, []);

  const handleStepSegment = useCallback((direction: 1 | -1) => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => {
      const segs = prev.tiers[prev.activeTier].segments;
      const hasUnsolved = segs.some((s) => s.status === 'unsolved');
      const nextIdx = hasUnsolved
        ? direction === 1
          ? findNextUnsolvedIndex(segs, prev.selectedSegmentIndex)
          : findPrevUnsolvedIndex(segs, prev.selectedSegmentIndex)
        : (prev.selectedSegmentIndex + direction + segs.length) % segs.length;

      return {
        ...prev,
        selectedSegmentIndex: nextIdx,
      };
    });
  }, []);

  const enterTierWithZoom = useCallback(
    (tier: TierNumber) => {
      clearTransitionTimers();
      setGuess('');
      setFeedbackState('idle');
      setLastPointsEarned(0);
      setCompletionBanner(null);
      setJustCompletedTier(null);
      soundEngine.playCakeZoomIn();

      if (prefersReducedMotion()) {
        setCameraTransition('idle');
        setState((prev) => switchActiveTier(prev, tier));
        return;
      }

      setTransitionTier(tier);
      setCameraTransition('zooming_in');
      setState((prev) => switchActiveTier(prev, tier));

      transitionTimerRef.current = window.setTimeout(() => {
        setCameraTransition('idle');
        transitionTimerRef.current = null;
      }, 740);
    },
    [clearTransitionTimers, prefersReducedMotion],
  );

  const zoomOutToCake = useCallback(
    (
      fromTier: TierNumber,
      completedInfo?: {
        tier: TierNumber;
        tierName: string;
        segmentCount: number;
        pureSolves: number;
        isGrandVictory: boolean;
      },
    ) => {
      clearTransitionTimers();
      setGuess('');
      setFeedbackState('idle');
      soundEngine.playCakeZoomOut();

      if (prefersReducedMotion()) {
        setCameraTransition('idle');
        setState((prev) => ({ ...prev, screen: 'CAKE_VIEW' }));
        if (completedInfo) {
          setJustCompletedTier(completedInfo.tier);
          setCompletionBanner(completedInfo);
        }
        return;
      }

      setTransitionTier(fromTier);
      setCameraTransition('zooming_out');

      transitionTimerRef.current = window.setTimeout(() => {
        setState((prev) => ({ ...prev, screen: 'CAKE_VIEW' }));
        setCameraTransition('idle');
        transitionTimerRef.current = null;
        if (completedInfo) {
          setJustCompletedTier(completedInfo.tier);
          setCompletionBanner(completedInfo);
          if (completedInfo.isGrandVictory) {
            fireRoyalConfetti(true);
          }
        }
      }, 720);
    },
    [clearTransitionTimers, prefersReducedMotion],
  );

  const handleOpenCakeView = useCallback(() => {
    clearTransitionTimers();
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setCompletionBanner(null);
    setJustCompletedTier(null);
    setCameraTransition('idle');
    setState((prev) => ({
      ...prev,
      screen: 'CAKE_VIEW',
    }));
  }, [clearTransitionTimers]);

  const handleSelectDifficulty = useCallback((mode: DifficultyMode) => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setCompletionBanner(null);
    setJustCompletedTier(null);
    setState((prev) => changeDifficultyMode(prev, mode, false));
  }, []);

  const handleStepUpDifficulty = useCallback(
    (nextMode: DifficultyMode) => {
      clearTransitionTimers();
      soundEngine.playSelectTick();
      setGuess('');
      setFeedbackState('idle');
      setLastPointsEarned(0);
      setCompletionBanner(null);
      setJustCompletedTier(null);
      setCameraTransition('idle');
      setState((prev) => ({
        ...changeDifficultyMode(prev, nextMode, true),
        screen: 'CAKE_VIEW',
      }));
    },
    [clearTransitionTimers],
  );

  const handleSelectTier = useCallback(
    (tier: TierNumber) => {
      if (state.screen === 'CAKE_VIEW' || state.screen === 'TITLE_MENU') {
        enterTierWithZoom(tier);
        return;
      }
      soundEngine.playSelectTick();
      setGuess('');
      setFeedbackState('idle');
      setLastPointsEarned(0);
      setState((prev) => switchActiveTier(prev, tier));
    },
    [state.screen, enterTierWithZoom],
  );

  const handleContinue = useCallback(() => {
    enterTierWithZoom(state.activeTier);
  }, [enterTierWithZoom, state.activeTier]);

  const handleChangeGuess = useCallback((nextRaw: string) => {
    const clean = normalizeAnswer(nextRaw);
    soundEngine.playKeyTap();
    setGuess(clean);
    setFeedbackState('idle');
  }, []);

  const handleSubmitGuess = useCallback(() => {
    if (state.screen !== 'PLAYING' || cameraTransition !== 'idle') return;
    if (activeSegment.status !== 'unsolved') return;
    if (normalizeAnswer(guess).length < activeTotalLetters) return;

    const result = submitSegmentAnswer(state, guess);
    if (result.outcome === 'incorrect') {
      soundEngine.playWrongGuess();
      setState(result.nextState);
      flashFeedback('wrong', 650);
      return;
    }

    const isTierDone = result.outcome === 'tier_complete' || result.outcome === 'grand_victory';
    const isGrandVictory = result.outcome === 'grand_victory';

    const { stats: nextStats } = recordGrandTierProgress({
      runScore: result.nextState.totalScore,
      pointsEarned: result.pointsEarned,
      currentStreak: result.nextState.currentStreak,
      tierCompleted: isTierDone,
      cakeCompleted: isGrandVictory,
      difficultyMode: result.nextState.difficultyMode,
      todayDateKey,
    });
    setStats(nextStats);
    recordDailyPuzzleSolved('grandtier', todayDateKey);
    syncScoreToLeaderboard(result.nextState, nextStats, isTierDone);

    if (isTierDone) {
      const completedTierNum = state.activeTier;
      const completedCfg = TIER_CONFIGS[completedTierNum];
      const completedProg = result.nextState.tiers[completedTierNum];

      soundEngine.playTierComplete();
      fireRoyalConfetti(isGrandVictory);
      setLastPointsEarned(result.pointsEarned);
      setLastSolvedStamp(Date.now());
      setGuess('');
      setFeedbackState('solved');
      // Keep the wheel visible for a brief celebratory beat before zooming back out to the Birthday Cake
      setState({ ...result.nextState, screen: 'PLAYING' });

      clearTransitionTimers();
      completionDelayTimerRef.current = window.setTimeout(() => {
        completionDelayTimerRef.current = null;
        zoomOutToCake(completedTierNum, {
          tier: completedTierNum,
          tierName: completedCfg.name,
          segmentCount: completedCfg.segmentCount,
          pureSolves: completedProg.pureSolves,
          isGrandVictory,
        });
      }, 720);
      return;
    }

    if (result.outcome === 'correct') {
      soundEngine.playSegmentSolve(result.nextState.currentStreak);
      setLastPointsEarned(result.pointsEarned);
      setLastSolvedStamp(Date.now());
      setGuess('');
      setState(result.nextState);
      flashFeedback('solved', 1200);
    }
  }, [
    state,
    cameraTransition,
    activeSegment.status,
    guess,
    activeTotalLetters,
    flashFeedback,
    todayDateKey,
    syncScoreToLeaderboard,
    clearTransitionTimers,
    zoomOutToCake,
  ]);

  const handleUseClueNote = useCallback(() => {
    soundEngine.playHintChime();
    setState((prev) => applyClueNoteHint(prev));
  }, []);

  const handleUseLetterHint = useCallback(() => {
    soundEngine.playHintChime();
    setState((prev) => applyLetterRevealHint(prev));
  }, []);

  const handleRevealAnswer = useCallback(() => {
    if (state.screen !== 'PLAYING' || cameraTransition !== 'idle') return;
    soundEngine.playHintChime();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);

    const res = revealCurrentSegment(state);
    const isTierDone = res.outcome === 'tier_complete' || res.outcome === 'grand_victory';
    const isGrandVictory = res.outcome === 'grand_victory';
    setLastSolvedStamp(Date.now());

    if (isTierDone) {
      const completedTierNum = state.activeTier;
      const completedCfg = TIER_CONFIGS[completedTierNum];
      const completedProg = res.nextState.tiers[completedTierNum];

      soundEngine.playTierComplete();
      fireRoyalConfetti(isGrandVictory);
      setState({ ...res.nextState, screen: 'PLAYING' });

      clearTransitionTimers();
      completionDelayTimerRef.current = window.setTimeout(() => {
        completionDelayTimerRef.current = null;
        zoomOutToCake(completedTierNum, {
          tier: completedTierNum,
          tierName: completedCfg.name,
          segmentCount: completedCfg.segmentCount,
          pureSolves: completedProg.pureSolves,
          isGrandVictory,
        });
      }, 720);
      return;
    }

    setState(res.nextState);
  }, [state, cameraTransition, clearTransitionTimers, zoomOutToCake]);

  const handleToggleLoupe = useCallback(() => {
    soundEngine.playSelectTick();
    setState((prev) => ({ ...prev, loupeZoom: !prev.loupeZoom }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setState((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleTogglePause = useCallback(() => {
    setState((prev) => {
      if (prev.screen === 'PAUSED') {
        return { ...prev, screen: screenBeforePauseRef.current };
      }
      if (prev.screen === 'CAKE_VIEW' || prev.screen === 'PLAYING') {
        screenBeforePauseRef.current = prev.screen;
        setPausedFromScreen(prev.screen);
      }
      return { ...prev, screen: 'PAUSED' };
    });
  }, []);

  const handleReshuffleCurrentTier = useCallback(() => {
    clearTransitionTimers();
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setCompletionBanner(null);
    setJustCompletedTier(null);
    setCameraTransition('idle');
    setState((prev) => reshuffleTier(prev, prev.activeTier));
  }, [clearTransitionTimers]);

  const handleResetAll = useCallback(() => {
    clearTransitionTimers();
    clearSavedGameState();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setCompletionBanner(null);
    setJustCompletedTier(null);
    setCameraTransition('idle');
    setState((prev) => {
      const fresh = createInitialGameState(
        Math.floor(Date.now() % 100000),
        1,
        prev.difficultyMode,
      );
      return { ...fresh, muted: prev.muted, screen: 'CAKE_VIEW' };
    });
  }, [clearTransitionTimers]);

  const handleReturnToTitle = useCallback(() => {
    clearTransitionTimers();
    setCameraTransition('idle');
    setCompletionBanner(null);
    setJustCompletedTier(null);
    setState((prev) => ({ ...prev, screen: 'TITLE_MENU' }));
  }, [clearTransitionTimers]);

  // Global Keyboard Controls across Title Screen and Active Play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (authModalOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isTypingInInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (state.screen === 'TITLE_MENU') {
        if (isTypingInInput) return;
        if (e.key === 'Enter' || e.key === ' ') {
          const isButton = target?.tagName === 'BUTTON' || target?.tagName === 'A';
          if (isButton) return;
          e.preventDefault();
          handleOpenCakeView();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (
          state.screen === 'PLAYING' ||
          state.screen === 'CAKE_VIEW' ||
          state.screen === 'PAUSED'
        ) {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (state.screen === 'CAKE_VIEW') {
        if (isTypingInInput || cameraTransition !== 'idle') return;
        if (/^[1-5]$/.test(e.key)) {
          const num = Number(e.key) as TierNumber;
          const chain = DIFFICULTY_MODES[state.difficultyMode].tierChain;
          if (chain.includes(num)) {
            e.preventDefault();
            enterTierWithZoom(num);
          }
        }
        return;
      }

      if (state.screen !== 'PLAYING' || cameraTransition !== 'idle') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        handleStepSegment(e.shiftKey ? -1 : 1);
        return;
      }

      // Let native <input> handle text editing, Backspace, arrows, and form submit cleanly
      if (isTypingInInput) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepSegment(1);
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepSegment(-1);
        return;
      }

      if (activeSegment.status !== 'unsolved') {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleStepSegment(1);
        }
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setGuess((g) => g.slice(0, -1));
        setFeedbackState('idle');
        soundEngine.playKeyTap();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitGuess();
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        setGuess((g) => {
          const clean = normalizeAnswer(g);
          if (clean.length >= activeTotalLetters) return clean;
          soundEngine.playKeyTap();
          setFeedbackState('idle');
          return clean + e.key.toUpperCase();
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    authModalOpen,
    state,
    cameraTransition,
    activeSegment.status,
    activeTotalLetters,
    handleOpenCakeView,
    enterTierWithZoom,
    handleStepSegment,
    handleSubmitGuess,
    handleTogglePause,
  ]);

  if (state.screen === 'TITLE_MENU') {
    return (
      <>
        <TitleScreen
          state={state}
          stats={stats}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          muted={state.muted}
          onToggleMute={handleToggleMute}
          user={user}
          dailyStreak={dailyStreak.streak}
          solvedToday={dailyStreak.solvedToday}
          onOpenAuthModal={openAuthModal}
          onSelectDifficulty={handleSelectDifficulty}
          onStartTier={handleSelectTier}
          onOpenCakeView={handleOpenCakeView}
          onContinue={handleContinue}
        />
        <UnifiedAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          user={user}
          initialGameId="grandtier"
          initialTab={authModalTab}
        />
      </>
    );
  }

  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  const totalSolved = getTotalSolvedSegments(state);
  const totalSegments = getTotalSegmentCount(state.difficultyMode);

  return (
    <div
      className={`relative w-full min-h-screen lg:h-screen lg:overflow-hidden flex flex-col transition-colors duration-300 ${
        darkMode ? 'bg-[#12031E] text-[#F5F1FA]' : 'bg-[#F8F3FC] text-[#2B0938]'
      }`}
    >
      {/* Subtle Velvet Texture Layer with Royal Purple Scrim */}
      <img
        src={velvetBackdropUrl}
        alt=""
        aria-hidden="true"
        className={`fixed inset-0 w-full h-full object-cover pointer-events-none ${
          darkMode ? 'opacity-20 saturate-0 mix-blend-luminosity' : 'opacity-[0.06] saturate-0'
        }`}
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: darkMode
            ? 'radial-gradient(circle at 38% 52%, rgba(74, 18, 108, 0.36) 0%, rgba(15, 3, 25, 0.92) 80%)'
            : 'radial-gradient(circle at 38% 52%, rgba(246, 201, 21, 0.1) 0%, rgba(248, 243, 252, 0.94) 80%)',
        }}
      />

      {/* World-Matched Perimeter HUD Bar */}
      <header
        data-mobile-header-custom="true"
        className={`sticky top-0 lg:relative z-20 h-13 sm:h-14 px-2.5 sm:px-5 flex items-center justify-between gap-2 border-b shrink-0 backdrop-blur-md ${
          darkMode
            ? 'border-[#D4A437]/25 bg-[#19052B]/95'
            : 'border-[#D4A437]/40 bg-white/95'
        }`}
      >
        {/* Left Cluster: Back to Solo Games + Brand Mark + Tier Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <Link
            to="/solo-games"
            title="Back to Solo Games"
            className={`inline-flex items-center justify-center w-8 h-8 sm:w-auto sm:px-2.5 sm:h-8 rounded-lg text-xs font-semibold border transition-colors shrink-0 ${
              darkMode
                ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F1E8FA] border-[#D4A437]/25'
                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/40'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden xl:inline ml-1">Solo</span>
          </Link>

          <button
            type="button"
            onClick={handleReturnToTitle}
            title="Return to Grand Tier Title Screen"
            className="flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer group"
          >
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 rounded-full object-contain border border-[#D4A437]/60 bg-[#1B062E] p-0.5 shrink-0"
            />
            <span
              className={`gt-font-display text-sm sm:text-base font-bold whitespace-nowrap transition-colors ${
                darkMode
                  ? 'text-[#F7F2FC] group-hover:text-[#F6C915]'
                  : 'text-[#2B0938] group-hover:text-[#8C5F00]'
              }`}
            >
              Grand Tier
            </span>
          </button>

          {state.screen === 'PLAYING' && cameraTransition === 'idle' && (
            <button
              type="button"
              onClick={() => zoomOutToCake(state.activeTier)}
              title="Zoom out to Birthday Cake overview"
              className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                darkMode
                  ? 'bg-[#2C0C4A] hover:bg-[#3B1161] text-[#F6C915] border-[#D4A437]/40'
                  : 'bg-[#FEF9E6] hover:bg-[#FCEFB8] text-[#8C5F00] border-[#D4A437]/55'
              }`}
            >
              <Cake className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Cake</span>
            </button>
          )}

          <nav
            aria-label="Puzzle tiers"
            className={`flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-lg border overflow-x-auto ${
              darkMode
                ? 'bg-[#23083A] border-[#D4A437]/25'
                : 'bg-[#F2E9FA] border-[#D4A437]/40'
            }`}
          >
            {modeCfg.tierChain.map((t) => {
              const cfg = TIER_CONFIGS[t];
              const progress = state.tiers[t];
              const solved = getTierSolvedCount(progress);
              const isActive = t === state.activeTier && state.screen === 'PLAYING';
              const isDone = progress.completed;

              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleSelectTier(t)}
                  title={`Tier ${t}: ${cfg.name} (${cfg.segmentCount} segments)`}
                  className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs gt-font-mono-num font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#F6C915] text-[#1D062E]'
                      : isDone
                        ? darkMode
                          ? 'text-[#7CE0AD] hover:bg-[#310E52]'
                          : 'text-[#0D7A48] hover:bg-white'
                        : darkMode
                          ? 'text-[#CDBBE0] hover:text-white hover:bg-[#310E52]'
                          : 'text-[#5A3A70] hover:text-[#2B0938] hover:bg-white'
                  }`}
                >
                  <span>{cfg.segmentCount}</span>
                  <span className="hidden 2xl:inline font-sans text-[11px] opacity-85">
                    {isDone ? '✓' : `${solved}/${cfg.segmentCount}`}
                  </span>
                </button>
              );
            })}
          </nav>

          <span
            className={`hidden xl:inline text-xs font-semibold whitespace-nowrap shrink-0 ${
              darkMode ? 'text-[#B29BC8]' : 'text-[#6A4A80]'
            }`}
          >
            {modeCfg.label} · {modeCfg.topSegments}
          </span>
        </div>

        {/* Right Cluster: Tabular Metrics + Streak + Controls */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div
            className={`hidden lg:flex items-center gap-3 text-xs ${
              darkMode ? 'text-[#BFAAD6]' : 'text-[#63437A]'
            }`}
          >
            <div>
              <span className="opacity-75 mr-1">Score</span>
              <span
                className={`gt-font-mono-num font-bold ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
                }`}
              >
                {state.totalScore.toLocaleString()}
              </span>
            </div>
            <span aria-hidden="true" className="opacity-35">
              ·
            </span>
            <div>
              <span className="opacity-75 mr-1">Streak</span>
              <span className="gt-font-mono-num font-bold">{state.currentStreak}</span>
            </div>
            <span aria-hidden="true" className="opacity-35">
              ·
            </span>
            <div>
              <span className="opacity-75 mr-1">Cake</span>
              <span
                className={`gt-font-mono-num font-bold ${
                  darkMode ? 'text-[#7CE0AD]' : 'text-[#0D7A48]'
                }`}
              >
                {totalSolved}/{totalSegments}
              </span>
            </div>
          </div>

          <div className="hidden sm:flex">
            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
              variant={darkMode ? 'amber-dark' : 'amber-light'}
              compact
            />
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => openAuthModal('leaderboards')}
              aria-label="Open Leaderboard"
              title="Public Leaderboard"
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F6C915] border-[#D4A437]/30'
                  : 'bg-[#FEF9E6] hover:bg-[#FCEFB8] text-[#8C5F00] border-[#D4A437]/50'
              }`}
            >
              <Trophy className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={state.muted ? 'Unmute sound' : 'Mute sound'}
              title={state.muted ? 'Unmute sound' : 'Mute sound'}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-[#280A42] hover:bg-[#37105A] text-[#E6DAF2] border-[#D4A437]/25'
                  : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/40'
              }`}
            >
              {state.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`hidden sm:flex w-8 h-8 sm:w-9 sm:h-9 rounded-lg border items-center justify-center transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F6C915] border-[#D4A437]/25'
                  : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#4A1259] border-[#D4A437]/40'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleTogglePause}
              aria-label="Pause and view difficulty scaling"
              title="Pause / Difficulty Scaling (Esc)"
              className={`px-2 sm:px-3 h-8 sm:h-9 rounded-lg border flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F1E8FA] border-[#D4A437]/30'
                  : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/45'
              }`}
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Menu</span>
            </button>

            <button
              type="button"
              onClick={() => openAuthModal('account')}
              title={user ? getCleanDisplayName(user) : 'Sign In'}
              className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                user
                  ? darkMode
                    ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F5F1FA] border-[#D4A437]/30'
                    : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#2B0938] border-[#D4A437]/40'
                  : 'bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] border-[#D4A437] font-bold'
              }`}
            >
              {user ? (
                <UserProfileIcon
                  user={user}
                  size={20}
                />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Stage: Birthday Cake Overview OR Synchronized 3D Zoom/Rotate Transition OR Active Tier Play */}
      {(() => {
        const effectiveScreen = state.screen === 'PAUSED' ? pausedFromScreen : state.screen;
        const isCakeIdle = effectiveScreen === 'CAKE_VIEW' && cameraTransition === 'idle';
        const isZoomingIn = cameraTransition === 'zooming_in';
        const isZoomingOut = cameraTransition === 'zooming_out';
        const showPlayLayer = effectiveScreen !== 'CAKE_VIEW' || isZoomingIn || isZoomingOut;
        const showCakeLayer = isCakeIdle || isZoomingIn || isZoomingOut;
        const zoomOriginY = getTierCenterYPercent(transitionTier, modeCfg.tierChain);
        const accuracy =
          state.totalAttempts > 0
            ? Math.round((state.totalCorrect / state.totalAttempts) * 100)
            : 100;
        const nextIncompleteTier =
          modeCfg.tierChain.find((t) => !state.tiers[t].completed) ?? null;
        const nextMode: DifficultyMode | null =
          state.difficultyMode === 'easy'
            ? 'medium'
            : state.difficultyMode === 'medium'
              ? 'hard'
              : null;
        const nextModeCfg = nextMode ? DIFFICULTY_MODES[nextMode] : null;
        const allTiersComplete = modeCfg.tierChain.every((t) => state.tiers[t].completed);

        return (
          <div className="relative z-10 flex-1 flex flex-col lg:flex-row lg:min-h-0 overflow-hidden">
            {/* Layer 1: Active Top-Down Radial Tier Playfield + Solving Deck */}
            {showPlayLayer && (
              <div className="relative flex-1 flex flex-col lg:flex-row lg:min-h-0 w-full">
                {/* Radial Cake Playfield */}
                <section
                  aria-label="Radial cake puzzle board"
                  className="relative h-[240px] sm:h-[320px] lg:h-auto lg:flex-1 lg:min-h-0 flex items-center justify-center p-2 sm:p-6 overflow-hidden shrink-0 lg:shrink"
                >
                  {/* Quiet Top-Left Active Tier Caption */}
                  <div className="absolute top-2.5 left-3 sm:top-4 sm:left-5 pointer-events-none z-10">
                    <div
                      className={`text-[11px] sm:text-xs font-semibold ${
                        darkMode ? 'text-[#B9A4D0]' : 'text-[#6A4A80]'
                      }`}
                    >
                      {modeCfg.label} · Tier {state.activeTier}/{modeCfg.maxTier}
                    </div>
                    <div
                      className={`gt-font-display text-base sm:text-xl font-bold leading-tight ${
                        darkMode ? 'text-[#F7F2FC]' : 'text-[#2B0938]'
                      }`}
                    >
                      {TIER_CONFIGS[state.activeTier].name}
                    </div>
                  </div>

                  {/* Quiet Top-Right Mobile Tabular Readout */}
                  <div className="lg:hidden absolute top-2.5 right-3 pointer-events-none z-10 text-right">
                    <div
                      className={`gt-font-mono-num text-xs font-bold ${
                        darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
                      }`}
                    >
                      {state.totalScore.toLocaleString()} pts
                    </div>
                    <div
                      className={`gt-font-mono-num text-[11px] font-semibold ${
                        darkMode ? 'text-[#7CE0AD]' : 'text-[#0D7A48]'
                      }`}
                    >
                      {totalSolved}/{totalSegments} solved
                    </div>
                  </div>

                  <div
                    className={`w-full h-full flex items-center justify-center ${
                      isZoomingIn ? 'gt-wheel-enter' : isZoomingOut ? 'gt-wheel-exit' : ''
                    }`}
                  >
                    <CakeWheel
                      tiers={state.tiers}
                      visibleTiers={modeCfg.tierChain}
                      totalModeSegments={modeCfg.totalSegments}
                      activeTier={state.activeTier}
                      selectedSegmentIndex={state.selectedSegmentIndex}
                      loupeZoom={state.loupeZoom}
                      lastSolvedStamp={lastSolvedStamp}
                      darkMode={darkMode}
                      onSelectSegment={handleSelectSegment}
                      onSelectTier={handleSelectTier}
                      onToggleLoupe={handleToggleLoupe}
                      interactive={cameraTransition === 'idle'}
                    />
                  </div>
                </section>

                {/* Dedicated Side Solving Deck */}
                <div
                  className={`flex flex-col flex-1 lg:flex-none lg:h-full ${
                    isZoomingIn ? 'gt-deck-enter' : isZoomingOut ? 'gt-deck-exit' : ''
                  }`}
                >
                  <SolvingDeck
                    tierProgress={activeTierProgress}
                    selectedIndex={state.selectedSegmentIndex}
                    guess={guess}
                    feedbackState={feedbackState}
                    lastPointsEarned={lastPointsEarned}
                    darkMode={darkMode}
                    onChangeGuess={handleChangeGuess}
                    onSubmitGuess={handleSubmitGuess}
                    onPrevSegment={() => handleStepSegment(-1)}
                    onNextSegment={() => handleStepSegment(1)}
                    onSelectSegment={handleSelectSegment}
                    onUseClueNote={handleUseClueNote}
                    onUseLetterHint={handleUseLetterHint}
                    onRevealAnswer={handleRevealAnswer}
                  />
                </div>
              </div>
            )}

            {/* Layer 2: Side-View Decorated Birthday Cake Stage (Interactive in CAKE_VIEW, Animated Overlay during Zoom Transitions) */}
            {showCakeLayer && (
              <section
                aria-label="Birthday cake tier selector"
                className={`${
                  isCakeIdle
                    ? 'relative flex-1 flex flex-col items-center justify-between w-full px-4 sm:px-8 py-4 sm:py-6 overflow-y-auto lg:overflow-hidden'
                    : 'absolute inset-0 z-30 flex items-center justify-center pointer-events-none px-4 sm:px-8 py-4 sm:py-6 overflow-hidden'
                }`}
              >
                {/* Top Controls & Completion Celebration Bar (Cake Overview only) */}
                {isCakeIdle && (
                  <div className="w-full max-w-5xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 z-10">
                    <div>
                      <h1
                        className={`gt-font-display text-2xl sm:text-3xl font-bold leading-tight ${
                          darkMode ? 'text-[#F7F2FC]' : 'text-[#2B0938]'
                        }`}
                      >
                        {allTiersComplete
                          ? `${modeCfg.label} Cake Complete`
                          : 'Select a Cake Tier'}
                      </h1>
                      <p
                        className={`text-xs sm:text-sm mt-0.5 ${
                          darkMode ? 'text-[#C2AED6]' : 'text-[#6A4A80]'
                        }`}
                      >
                        {allTiersComplete
                          ? `All ${modeCfg.totalSegments} segments sealed · ${state.totalScore.toLocaleString()} pts · ${accuracy}% accuracy`
                          : `Tap or click any tier on the cake to zoom in and rotate it into play · ${totalSolved}/${totalSegments} solved`}
                      </p>
                    </div>

                    {/* Difficulty Mode Segmented Switcher */}
                    <div
                      role="radiogroup"
                      aria-label="Cake size difficulty"
                      className={`inline-flex items-center gap-1 p-1 rounded-xl border self-start sm:self-auto shrink-0 ${
                        darkMode
                          ? 'bg-[#200836]/90 border-[#D4A437]/30'
                          : 'bg-[#EFE4F8] border-[#D4A437]/45'
                      }`}
                    >
                      {DIFFICULTY_MODE_ORDER.map((modeId) => {
                        const cfg = DIFFICULTY_MODES[modeId];
                        const isSelected = state.difficultyMode === modeId;
                        return (
                          <button
                            key={modeId}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => handleSelectDifficulty(modeId)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              isSelected
                                ? 'bg-[#F6C915] text-[#1D062E]'
                                : darkMode
                                  ? 'text-[#DFD1EE] hover:bg-[#2F0E4F]'
                                  : 'text-[#4A1259] hover:bg-white/80'
                            }`}
                          >
                            {cfg.label} · {cfg.tierChain.length}T
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Center Decorated Birthday Cake + Optional Celebration Card */}
                <div
                  className={`w-full max-w-6xl flex-1 min-h-0 flex flex-col lg:flex-row items-center justify-center gap-4 lg:gap-8 ${
                    isCakeIdle ? 'my-2' : ''
                  }`}
                >
                  <div
                    className={`w-full flex-1 min-h-[340px] sm:min-h-[420px] lg:min-h-0 h-full flex items-center justify-center ${
                      isZoomingIn
                        ? 'gt-cake-zoom-in'
                        : isZoomingOut
                          ? 'gt-cake-zoom-out'
                          : ''
                    }`}
                    style={{
                      transformOrigin: `50% ${zoomOriginY}%`,
                    }}
                  >
                    <BirthdayCake
                      tiers={state.tiers}
                      visibleTiers={modeCfg.tierChain}
                      activeTier={state.activeTier}
                      highlightedTier={
                        isZoomingIn || isZoomingOut ? transitionTier : null
                      }
                      justCompletedTier={isCakeIdle ? justCompletedTier : null}
                      darkMode={darkMode}
                      onSelectTier={enterTierWithZoom}
                      interactive={isCakeIdle}
                    />
                  </div>

                  {/* Non-blocking Tier Complete / Grand Victory Summary Panel beside the Cake */}
                  {isCakeIdle && (completionBanner || allTiersComplete) && (
                    <aside
                      aria-live="polite"
                      className={`w-full lg:w-[340px] shrink-0 rounded-2xl border p-5 sm:p-6 shadow-xl ${
                        darkMode
                          ? 'bg-[#1D0632]/94 border-[#D4A437]/55 text-[#F5F1FA]'
                          : 'bg-[#FFFDFA]/96 border-[#D4A437]/75 text-[#2B0938]'
                      }`}
                    >
                      <div
                        className={`text-xs font-bold tracking-wide ${
                          darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
                        }`}
                      >
                        {allTiersComplete || completionBanner?.isGrandVictory
                          ? `${modeCfg.label} Cake Sealed`
                          : `Tier ${completionBanner?.tier} Sealed`}
                      </div>
                      <h2 className="gt-font-display text-2xl font-bold mt-1">
                        {allTiersComplete || completionBanner?.isGrandVictory
                          ? state.difficultyMode === 'hard'
                            ? 'Grand XXL Masterpiece'
                            : `${modeCfg.label} Cake Complete`
                          : `${completionBanner?.tierName} Complete`}
                      </h2>
                      <p
                        className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                          darkMode ? 'text-[#CEBBE3]' : 'text-[#5C3475]'
                        }`}
                      >
                        {allTiersComplete || completionBanner?.isGrandVictory
                          ? `Every segment across all ${modeCfg.tierChain.length} tiers is sealed in gold.`
                          : `All ${completionBanner?.segmentCount} segments locked in place. Tap another tier on the cake to keep climbing.`}
                      </p>

                      <div
                        className={`grid grid-cols-3 gap-2 my-4 py-3 border-t border-b text-center ${
                          darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/40'
                        }`}
                      >
                        <div>
                          <div
                            className={`text-[11px] ${
                              darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'
                            }`}
                          >
                            {completionBanner ? 'Pure Solves' : 'Solved'}
                          </div>
                          <div
                            className={`gt-font-mono-num text-base font-bold mt-0.5 ${
                              darkMode ? 'text-[#7CE0AD]' : 'text-[#0D7A48]'
                            }`}
                          >
                            {completionBanner
                              ? `${completionBanner.pureSolves}/${completionBanner.segmentCount}`
                              : `${totalSolved}/${totalSegments}`}
                          </div>
                        </div>
                        <div>
                          <div
                            className={`text-[11px] ${
                              darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'
                            }`}
                          >
                            Score
                          </div>
                          <div
                            className={`gt-font-mono-num text-base font-bold mt-0.5 ${
                              darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
                            }`}
                          >
                            {state.totalScore.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div
                            className={`text-[11px] ${
                              darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'
                            }`}
                          >
                            Accuracy
                          </div>
                          <div className="gt-font-mono-num text-base font-bold mt-0.5">
                            {accuracy}%
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        {!allTiersComplete && nextIncompleteTier ? (
                          <button
                            type="button"
                            onClick={() => enterTierWithZoom(nextIncompleteTier)}
                            className="w-full px-4 py-2.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
                          >
                            Play Tier {nextIncompleteTier} ·{' '}
                            {TIER_CONFIGS[nextIncompleteTier].name}
                          </button>
                        ) : nextMode && nextModeCfg ? (
                          <button
                            type="button"
                            onClick={() => handleStepUpDifficulty(nextMode)}
                            className="w-full px-4 py-2.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
                          >
                            Grow Cake to {nextModeCfg.label} ({nextModeCfg.tierChain.length} Tiers)
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleResetAll}
                            className="w-full px-4 py-2.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
                          >
                            Play Again
                          </button>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openAuthModal('leaderboards')}
                            className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              darkMode
                                ? 'bg-[#2C0C4A] hover:bg-[#3C1263] text-[#F6C915] border-[#D4A437]/40'
                                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#4A1259] border-[#D4A437]/55'
                            }`}
                          >
                            <Trophy className="w-3.5 h-3.5 text-[#D4A437]" />
                            <span>Leaderboard</span>
                          </button>
                          {completionBanner && !allTiersComplete && (
                            <button
                              type="button"
                              onClick={() => setCompletionBanner(null)}
                              className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                                darkMode
                                  ? 'bg-[#23083B] hover:bg-[#310D52] text-[#DFD1EE] border-[#D4A437]/25'
                                  : 'bg-white hover:bg-[#F5EEFA] text-[#4A1259] border-[#D4A437]/45'
                              }`}
                            >
                              Dismiss
                            </button>
                          )}
                        </div>
                      </div>
                    </aside>
                  )}
                </div>

                {/* Quiet Bottom Hint Strip on Cake Overview */}
                {isCakeIdle && (
                  <div
                    className={`text-xs text-center shrink-0 ${
                      darkMode ? 'text-[#A68FC0]' : 'text-[#6E4E86]'
                    }`}
                  >
                    Tap a Tier or Press 1–{modeCfg.maxTier} to Zoom In · Esc Menu
                  </div>
                )}
              </section>
            )}
          </div>
        );
      })()}

      {/* Pause & Difficulty Scaling Modal */}
      {state.screen === 'PAUSED' && (
        <PauseModal
          state={state}
          darkMode={darkMode}
          onResume={handleTogglePause}
          onSelectDifficulty={handleSelectDifficulty}
          onReshuffleTier={handleReshuffleCurrentTier}
          onReturnToTitle={handleReturnToTitle}
          onResetAll={handleResetAll}
        />
      )}

      {/* Unified Account & Public Leaderboard Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        initialGameId="grandtier"
        initialTab={authModalTab}
      />
    </div>
  );
}
