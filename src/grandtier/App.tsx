import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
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
import { CakeWheel } from './components/CakeWheel';
import { PauseModal, TierCompleteModal } from './components/GameModals';
import { SolvingDeck } from './components/SolvingDeck';
import { TitleScreen } from './components/TitleScreen';
import {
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

  // Unified Account & Leaderboard modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('leaderboards');

  const openAuthModal = useCallback((tab: 'account' | 'leaderboards') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const feedbackTimerRef = useRef<number | null>(null);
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
    };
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

  const handleSelectDifficulty = useCallback((mode: DifficultyMode) => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => changeDifficultyMode(prev, mode, false));
  }, []);

  const handleStepUpDifficulty = useCallback((nextMode: DifficultyMode) => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => ({
      ...changeDifficultyMode(prev, nextMode, true),
      screen: 'PLAYING',
    }));
  }, []);

  const handleSelectTier = useCallback((tier: TierNumber) => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => switchActiveTier(prev, tier));
  }, []);

  const handleContinue = useCallback(() => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setState((prev) => ({
      ...prev,
      screen: 'PLAYING',
    }));
  }, []);

  const handleChangeGuess = useCallback((nextRaw: string) => {
    const clean = normalizeAnswer(nextRaw);
    soundEngine.playKeyTap();
    setGuess(clean);
    setFeedbackState('idle');
  }, []);

  const handleSubmitGuess = useCallback(() => {
    if (state.screen !== 'PLAYING') return;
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
      soundEngine.playTierComplete();
      fireRoyalConfetti(isGrandVictory);
      setLastPointsEarned(result.pointsEarned);
      setLastSolvedStamp(Date.now());
      setGuess('');
      setFeedbackState('idle');
      setState(result.nextState);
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
    activeSegment.status,
    guess,
    activeTotalLetters,
    flashFeedback,
    todayDateKey,
    syncScoreToLeaderboard,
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
    soundEngine.playHintChime();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => {
      const res = revealCurrentSegment(prev);
      if (res.outcome === 'tier_complete' || res.outcome === 'grand_victory') {
        soundEngine.playTierComplete();
        fireRoyalConfetti(res.outcome === 'grand_victory');
      }
      setLastSolvedStamp(Date.now());
      return res.nextState;
    });
  }, []);

  const handleToggleLoupe = useCallback(() => {
    soundEngine.playSelectTick();
    setState((prev) => ({ ...prev, loupeZoom: !prev.loupeZoom }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setState((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleTogglePause = useCallback(() => {
    setState((prev) => ({
      ...prev,
      screen: prev.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED',
    }));
  }, []);

  const handleReshuffleCurrentTier = useCallback(() => {
    soundEngine.playSelectTick();
    setGuess('');
    setFeedbackState('idle');
    setState((prev) => reshuffleTier(prev, prev.activeTier));
  }, []);

  const handleResetAll = useCallback(() => {
    clearSavedGameState();
    setGuess('');
    setFeedbackState('idle');
    setLastPointsEarned(0);
    setState((prev) => {
      const fresh = createInitialGameState(
        Math.floor(Date.now() % 100000),
        1,
        prev.difficultyMode,
      );
      return { ...fresh, muted: prev.muted, screen: 'PLAYING' };
    });
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setState((prev) => ({ ...prev, screen: 'TITLE_MENU' }));
  }, []);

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
          const hasProg = getTotalSolvedSegments(state) > 0;
          if (hasProg) {
            handleContinue();
          } else {
            handleSelectTier(1);
          }
        }
        return;
      }

      if (e.key === 'Escape') {
        if (state.screen === 'PLAYING' || state.screen === 'PAUSED') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (state.screen !== 'PLAYING') return;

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
    activeSegment.status,
    activeTotalLetters,
    handleContinue,
    handleSelectTier,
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
              const isActive = t === state.activeTier;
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

      {/* Main Play Stage: Unobstructed Radial Cake Board + Side Solving Deck */}
      <div className="relative z-10 flex-1 flex flex-col lg:flex-row lg:min-h-0">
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
            interactive={true}
          />
        </section>

        {/* Dedicated Side Solving Deck */}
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

      {/* Tier Complete / Grand Victory Summary Modal */}
      {(state.screen === 'TIER_COMPLETE' || state.screen === 'GRAND_VICTORY') && (
        <TierCompleteModal
          state={state}
          isGrandVictory={state.screen === 'GRAND_VICTORY'}
          darkMode={darkMode}
          onAdvanceTier={handleSelectTier}
          onStepUpDifficulty={handleStepUpDifficulty}
          onPlayAgain={handleResetAll}
          onReturnToTitle={handleReturnToTitle}
          onOpenLeaderboard={() => openAuthModal('leaderboards')}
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
