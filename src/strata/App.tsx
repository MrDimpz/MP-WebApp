import './index.css';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Delete,
  Layers,
  Lightbulb,
  LogIn,
  Map as MapIcon,
  Menu,
  Moon,
  RotateCcw,
  Send,
  Shuffle,
  Star,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

import { useSiteTheme } from '@/lib/site-theme';
import {
  getCleanDisplayName,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import {
  getLondonTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { CLOUD_HYDRATED_EVENT } from '@/lib/cloud-progress';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';

import { StrataEngine, type EngineSnapshot } from './game/StrataEngine';
import {
  LEVELS,
  TIER_META,
  computeStars,
  getCampaignScore,
  getLevelsClearedCount,
  getTotalStars,
  isLevelUnlocked,
  loadProgression,
  recordLevelWin,
  saveProgression,
  type LevelConfig,
  type ProgressionState,
} from './game/levels';
import { strataAudio } from './game/audio';
import { ProgressionModal } from './components/ProgressionModal';
import { ResultModal } from './components/ResultModal';
import { WordsDrawer } from './components/WordsDrawer';

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const INITIAL_SNAPSHOT: EngineSnapshot = {
  levelId: 1,
  score: 0,
  combo: 0,
  trayLetters: [],
  currentWord: '',
  isCurrentWordValid: false,
  projectedScore: 0,
  wordsFound: [],
  tilesRemaining: LEVELS[0].tiles.length,
  totalTiles: LEVELS[0].tiles.length,
  exploded: false,
  trayDropHover: false,
  feedbackMessage: null,
  feedbackTone: null,
  contextLost: false,
};

export default function StrataApp() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StrataEngine | null>(null);

  const { darkMode, toggleDarkMode } = useSiteTheme();
  const { user } = useUnifiedAuth();
  const userRef = useRef(user);
  userRef.current = user;

  const dailyStreak = useDailyStreak('strata', getLondonTodayDateStr());

  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [currentLevel, setCurrentLevel] = useState<LevelConfig>(LEVELS[0]);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(INITIAL_SNAPSHOT);
  const [timeRemaining, setTimeRemaining] = useState<number>(LEVELS[0].timeLimitSec);
  const [outcome, setOutcome] = useState<'won' | 'timeout' | null>(null);
  const [starsEarned, setStarsEarned] = useState<0 | 1 | 2 | 3>(0);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progressionOpen, setProgressionOpen] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('account');

  // Refs to avoid stale closures inside Three.js callbacks and timer
  const currentLevelRef = useRef(currentLevel);
  currentLevelRef.current = currentLevel;
  const timeRemainingRef = useRef(timeRemaining);
  timeRemainingRef.current = timeRemaining;
  const outcomeRef = useRef(outcome);
  outcomeRef.current = outcome;
  const darkModeRef = useRef(darkMode);
  darkModeRef.current = darkMode;

  // Re-hydrate per-user progression when auth or cloud sync updates
  useEffect(() => {
    const refreshProgression = () => {
      setProgression(loadProgression());
    };
    refreshProgression();
    window.addEventListener(CLOUD_HYDRATED_EVENT, refreshProgression);
    window.addEventListener('unified-auth-updated', refreshProgression);
    window.addEventListener('mp-site-auth-updated', refreshProgression);
    return () => {
      window.removeEventListener(CLOUD_HYDRATED_EVENT, refreshProgression);
      window.removeEventListener('unified-auth-updated', refreshProgression);
      window.removeEventListener('mp-site-auth-updated', refreshProgression);
    };
  }, [user?.uid]);

  const startLevel = useCallback((level: LevelConfig) => {
    setCurrentLevel(level);
    currentLevelRef.current = level;
    setTimeRemaining(level.timeLimitSec);
    timeRemainingRef.current = level.timeLimitSec;
    setOutcome(null);
    outcomeRef.current = null;
    setStarsEarned(0);
    engineRef.current?.loadLevel(level);
  }, []);

  const handleLevelWinCheck = useCallback((snap: EngineSnapshot) => {
    if (outcomeRef.current !== null) return;
    const lvl = currentLevelRef.current;
    // Win when target score is reached OR all board tiles are cleared
    const clearedAll = snap.tilesRemaining === 0;
    const reachedTarget = snap.score >= lvl.targetScore;
    if (clearedAll || reachedTarget) {
      const remaining = timeRemainingRef.current;
      const earned = computeStars(
        snap.score,
        lvl.targetScore,
        remaining,
        lvl.timeLimitSec,
        snap.tilesRemaining
      );
      setStarsEarned(earned);
      setOutcome('won');
      outcomeRef.current = 'won';
      engineRef.current?.setLevelActive(false);
      strataAudio.playLevelComplete();

      const todayKey = getLondonTodayDateStr();
      recordDailyPuzzleSolved('strata', todayKey);

      setProgression((prev) => {
        const nextProg = recordLevelWin(
          prev,
          lvl.id,
          snap.score,
          remaining,
          earned,
          snap.wordsFound.length,
          todayKey
        );
        const activeUser = userRef.current;
        if (activeUser) {
          const totalStars = getTotalStars(nextProg);
          const levelsCleared = getLevelsClearedCount(nextProg);
          const campaignScore = getCampaignScore(nextProg);
          void saveUnifiedLeaderboardScore({
            user: activeUser,
            gameId: 'strata',
            puzzleId: 'strata_campaign',
            puzzleTitle: 'Strata — 3D Physics Anagrams',
            score: campaignScore,
            metricLabel: `${totalStars}/${LEVELS.length * 3}★ · ${levelsCleared}/${LEVELS.length} strata`,
          });
        }
        return nextProg;
      });
    }
  }, []);

  // Mount isolated Three.js + Cannon.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new StrataEngine(
      mount,
      (snap) => setSnapshot(snap),
      (snap) => handleLevelWinCheck(snap)
    );
    engineRef.current = engine;
    engine.setTheme(darkModeRef.current);
    engine.loadLevel(LEVELS[0]);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleLevelWinCheck]);

  // Sync live Light / Dark mode to WebGL 3D studio scene
  useEffect(() => {
    engineRef.current?.setTheme(darkMode);
  }, [darkMode]);

  // Countdown timer (pauses cleanly while modals/menus are open or round finished)
  useEffect(() => {
    if (outcome !== null || progressionOpen || wordsOpen || authModalOpen || mobileMenuOpen) return;
    let lastTick = performance.now();
    let lastWarnSec = -1;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      setTimeRemaining((prev) => {
        const next = Math.max(0, prev - dt);
        timeRemainingRef.current = next;
        const ceilSec = Math.ceil(next);
        if (ceilSec <= 15 && ceilSec > 0 && ceilSec !== lastWarnSec) {
          lastWarnSec = ceilSec;
          strataAudio.playTick();
        }
        if (next <= 0 && outcomeRef.current === null) {
          outcomeRef.current = 'timeout';
          setOutcome('timeout');
          engineRef.current?.setLevelActive(false);
          strataAudio.playSubmitInvalid();
        }
        return next;
      });
    }, 200);

    return () => window.clearInterval(interval);
  }, [outcome, progressionOpen, wordsOpen, authModalOpen, mobileMenuOpen]);

  // Desktop keyboard shortcuts (mobile users have full touch + dock controls)
  useEffect(() => {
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

      if (progressionOpen || wordsOpen || authModalOpen || mobileMenuOpen || outcome !== null) {
        if (e.key === 'Escape') {
          setProgressionOpen(false);
          setWordsOpen(false);
          setAuthModalOpen(false);
          setMobileMenuOpen(false);
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        engineRef.current?.submitCurrentWord();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        engineRef.current?.removeLastTrayTile();
      } else if (e.key === ' ') {
        e.preventDefault();
        engineRef.current?.jostle();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        engineRef.current?.toggleExplode();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        engineRef.current?.selectLetterByKey(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [progressionOpen, wordsOpen, authModalOpen, mobileMenuOpen, outcome]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    strataAudio.setMuted(next);
  };

  const handleToggleSandbox = () => {
    setProgression((prev) => {
      const next = { ...prev, sandboxUnlocked: !prev.sandboxUnlocked };
      saveProgression(next);
      return next;
    });
  };

  const openAuthModal = (tab: 'account' | 'leaderboards') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
    setMobileMenuOpen(false);
  };

  const nextLevelObj = LEVELS.find((l) => l.id === currentLevel.id + 1) ?? null;
  const nextLevelUnlocked = nextLevelObj
    ? isLevelUnlocked(nextLevelObj.id, progression)
    : false;
  const tierMeta = TIER_META[currentLevel.tier];
  const isLowTime = timeRemaining <= 15 && outcome === null;
  const scorePct = Math.min(100, Math.round((snapshot.score / currentLevel.targetScore) * 100));
  const totalStars = getTotalStars(progression);
  const displayName = user ? getCleanDisplayName(user) : '';

  const hudShell = darkMode
    ? 'bg-[#200735]/96 border-[#D4A437]/45 text-[#F5F1FA] shadow-[0_12px_32px_rgba(12,2,22,0.55),inset_0_1px_0_rgba(246,201,21,0.14)]'
    : 'bg-[#FFFDFA]/96 border-[#D4A437]/65 text-[#2B0938] shadow-[0_10px_28px_rgba(43,9,56,0.15)]';

  const subtleBtn = darkMode
    ? 'text-[#E3D4F4] hover:text-white hover:bg-[#361055] border-transparent'
    : 'text-[#4B2365] hover:text-[#2B0938] hover:bg-[#EFE4F9] border-transparent';

  const iconBtnBorder = darkMode
    ? 'border-[#D4A437]/30 bg-[#2C0B48]/90 text-[#F5F1FA] hover:bg-[#3A115C] hover:border-[#F6C915]/60'
    : 'border-[#D4A437]/50 bg-[#F6F0FA] text-[#2B0938] hover:bg-[#ECE0F6]';

  const mutedText = darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]';
  const tierAccentDisplay =
    currentLevel.tier === 2 && !darkMode ? '#9E6E04' : tierMeta.accentHex;

  return (
    <div
      className={`strata-root relative w-full h-[100dvh] overflow-hidden select-none ${
        darkMode ? 'bg-[#160524] text-[#F5F1FA]' : 'bg-[#F3ECF9] text-[#2B0938]'
      }`}
    >
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Strata 3D Physics Anagram Board"
      />

      {/* Graceful WebGL Context Loss Fallback */}
      {snapshot.contextLost && (
        <div
          className={`absolute inset-0 z-40 flex items-center justify-center p-6 text-center ${
            darkMode ? 'bg-[#160524]' : 'bg-[#F3ECF9]'
          }`}
        >
          <div className="max-w-sm space-y-3">
            <h2 className="font-display text-lg font-bold">
              3D Graphics Context Paused
            </h2>
            <p className={`text-xs ${mutedText}`}>
              WebGL context was temporarily interrupted. Tap below to restore the board.
            </p>
            <button
              type="button"
              onClick={() => startLevel(currentLevel)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFD942] text-[#2B0938] text-xs font-bold cursor-pointer"
            >
              Restore Board
            </button>
          </div>
        </div>
      )}

      {/* Branded Top Bar HUD (Solid/Translucent Royal Purple — Zero backdrop-blur over WebGL) */}
      <header
        data-mobile-header-custom="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-20 px-2.5 sm:px-5 pt-2.5 sm:pt-3.5"
      >
        {/* Desktop & Tablet Unified Header (>= md) */}
        <div
          className={`pointer-events-auto mx-auto hidden md:flex max-w-6xl items-center justify-between gap-3 px-3.5 h-[56px] rounded-2xl border ${hudShell}`}
        >
          {/* Zone 1: Back + The Missing Piece Brand + Stage */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/solo-games"
              title="Back to Solo Games"
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors shrink-0 ${iconBtnBorder}`}
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#D4A437]" />
              <span className="hidden lg:inline">Solo Games</span>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="h-7 w-7 rounded-full object-contain shrink-0"
              />
              <div className="leading-tight">
                <div className="font-display text-sm font-extrabold tracking-tight">
                  Strata
                </div>
                <div
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    darkMode ? 'text-[#F6C915]/90' : 'text-[#9E6E04]'
                  }`}
                >
                  The Missing Piece
                </div>
              </div>
            </div>

            <span className="opacity-25 shrink-0" aria-hidden="true">/</span>

            <button
              type="button"
              onClick={() => setProgressionOpen(true)}
              className="min-h-[40px] flex items-center gap-1.5 text-left min-w-0 hover:opacity-85 transition-opacity cursor-pointer"
              title="Open Tiers & Levels"
            >
              <span
                className="font-mono-num text-xs font-bold shrink-0"
                style={{ color: tierAccentDisplay }}
              >
                0{currentLevel.id}
              </span>
              <span className="text-xs lg:text-sm font-semibold truncate">
                {currentLevel.name}
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Unboxed Tabular Score, Target Progress & Countdown Timer */}
          <div className="flex items-center gap-4 font-mono-num text-xs sm:text-sm shrink-0">
            <div className="flex flex-col items-end">
              <div className="flex items-baseline gap-1 whitespace-nowrap">
                <span className="font-bold">{snapshot.score}</span>
                <span className={`text-[11px] ${mutedText}`}>/ {currentLevel.targetScore}</span>
              </div>
              <div
                className={`w-20 h-1.5 rounded-full overflow-hidden mt-0.5 ${
                  darkMode ? 'bg-white/12' : 'bg-[#2B0938]/12'
                }`}
              >
                <div
                  className="h-full bg-[#F6C915] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${scorePct / 100})` }}
                />
              </div>
            </div>

            <div
              className={`flex items-center gap-1 font-bold whitespace-nowrap ${
                isLowTime
                  ? 'text-[#F87171]'
                  : darkMode
                  ? 'text-[#F5F1FA]'
                  : 'text-[#2B0938]'
              }`}
              aria-label={`Time remaining ${formatClock(timeRemaining)}`}
            >
              {isLowTime && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
              <span>{formatClock(timeRemaining)}</span>
            </div>

            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
              compact
            />
          </div>

          {/* Zone 3: Controls + Leaderboard + Theme + Sound + Account */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setProgressionOpen(true)}
              aria-label="Levels and Difficulty Tiers"
              title="Levels & Tiers"
              className={`min-h-[40px] min-w-[40px] px-2 flex items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${subtleBtn}`}
            >
              <MapIcon className="w-4 h-4 text-[#F6C915]" />
              <span className="hidden xl:inline text-xs font-semibold font-mono-num">
                {totalStars}/{LEVELS.length * 3}★
              </span>
            </button>
            <button
              type="button"
              onClick={() => setWordsOpen(true)}
              aria-label="Level Brief and Discovered Words"
              title="Words & Stage Rules"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${subtleBtn}`}
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('leaderboards')}
              aria-label="Strata Leaderboard"
              title="Leaderboard"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${subtleBtn}`}
            >
              <Trophy className="w-4 h-4 text-[#F6C915]" />
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${subtleBtn}`}
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#F6C915]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute' : 'Mute'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${subtleBtn}`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 opacity-55" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openAuthModal('account')}
              className={`ml-1 inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${iconBtnBorder}`}
              title={user ? `Account: ${displayName}` : 'Sign in to save progress & scores'}
            >
              {user ? (
                <>
                  <UserProfileIcon
                    user={user}
                    className="w-5 h-5 shrink-0"
                  />
                  <span className="hidden lg:inline max-w-[84px] truncate">{displayName}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-[#F6C915]" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Compact Bar (< md) — maximises 3D workspace */}
        <div
          className={`pointer-events-auto flex md:hidden items-center justify-between gap-2 px-3 h-[48px] rounded-2xl border ${hudShell}`}
        >
          <button
            type="button"
            onClick={() => setProgressionOpen(true)}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="h-6 w-6 rounded-full object-contain shrink-0"
            />
            <div className="min-w-0 text-left leading-tight">
              <div className="flex items-center gap-1">
                <span className="font-display text-xs font-extrabold">Strata</span>
                <span
                  className="font-mono-num text-[11px] font-bold"
                  style={{ color: tierAccentDisplay }}
                >
                  0{currentLevel.id}
                </span>
              </div>
              <div className={`text-[10px] truncate max-w-[110px] ${mutedText}`}>
                {currentLevel.name}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2.5 font-mono-num text-xs shrink-0">
            <div className="flex flex-col items-end">
              <div className="whitespace-nowrap">
                <span className="font-bold">{snapshot.score}</span>
                <span className={`text-[10px] ${mutedText}`}>/{currentLevel.targetScore}</span>
              </div>
              <div
                className={`w-12 h-1 rounded-full overflow-hidden ${
                  darkMode ? 'bg-white/12' : 'bg-[#2B0938]/12'
                }`}
              >
                <div
                  className="h-full bg-[#F6C915] origin-left"
                  style={{ transform: `scaleX(${scorePct / 100})` }}
                />
              </div>
            </div>
            <span
              className={`font-bold whitespace-nowrap ${
                isLowTime ? 'text-[#F87171]' : ''
              }`}
            >
              {formatClock(timeRemaining)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open Strata menu"
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border cursor-pointer ${iconBtnBorder}`}
          >
            <Menu className="w-4 h-4 text-[#F6C915]" />
          </button>
        </div>

        {/* Quiet Single-Line Contextual Feedback Toast (below top bar, never blocks center 3D stack) */}
        {(snapshot.feedbackMessage || snapshot.trayDropHover) && (
          <div className="mt-2 flex justify-center">
            <div
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border shadow-md ${
                snapshot.trayDropHover
                  ? 'bg-[#2B0B46]/95 border-[#F6C915]/75 text-[#FFE57F]'
                  : snapshot.feedbackTone === 'success'
                  ? 'bg-[#102922]/95 border-[#34D399]/60 text-[#6EE7B7]'
                  : snapshot.feedbackTone === 'error'
                  ? 'bg-[#331020]/95 border-[#F87171]/60 text-[#FCA5A5]'
                  : darkMode
                  ? 'bg-[#200735]/95 border-[#D4A437]/40 text-[#F5F1FA]'
                  : 'bg-[#FFFDFA]/96 border-[#D4A437]/60 text-[#2B0938]'
              }`}
            >
              {snapshot.trayDropHover
                ? 'Release to snap tile into Word Tray'
                : snapshot.feedbackMessage}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Slide-Over Menu (< md) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#0F031A]/75"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Strata menu"
            className={`relative z-10 flex h-full w-[min(320px,88vw)] flex-col border-l shadow-2xl ${
              darkMode
                ? 'border-[#D4A437]/45 bg-[#1B062E] text-[#F5F1FA]'
                : 'border-[#D4A437]/60 bg-[#FFFDFA] text-[#2B0938]'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-4 py-3.5 ${
                darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/35'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/brand-logo.png"
                  alt="The Missing Piece"
                  className="h-8 w-8 rounded-full object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold truncate">Strata</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4A437]">
                    The Missing Piece
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between">
                <DailyStreakBadge
                  streak={dailyStreak.streak}
                  solvedToday={dailyStreak.solvedToday}
                />
                <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#F6C915]">
                  <Star className="w-3.5 h-3.5 fill-[#F6C915]" />
                  {totalStars}/{LEVELS.length * 3}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setProgressionOpen(true);
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${iconBtnBorder}`}
              >
                <MapIcon className="w-4 h-4 text-[#F6C915]" />
                <span>Levels & 3 Difficulty Tiers</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWordsOpen(true);
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${iconBtnBorder}`}
              >
                <BookOpen className="w-4 h-4 text-[#F6C915]" />
                <span>Words Found & Controls</span>
              </button>

              <button
                type="button"
                onClick={() => openAuthModal('leaderboards')}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${iconBtnBorder}`}
              >
                <Trophy className="w-4 h-4 text-[#F6C915]" />
                <span>Strata Leaderboard</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${iconBtnBorder}`}
                >
                  {darkMode ? (
                    <>
                      <Sun className="w-4 h-4 text-[#F6C915]" />
                      <span>Light</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4" />
                      <span>Dark</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${iconBtnBorder}`}
                >
                  {muted ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-[#F6C915]" />
                      <span>Sound On</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => openAuthModal('account')}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${iconBtnBorder}`}
              >
                {user ? (
                  <>
                    <UserProfileIcon
                      user={user}
                      className="w-5 h-5 shrink-0"
                    />
                    <span className="truncate">{displayName}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 text-[#F6C915]" />
                    <span>Sign In / Cloud Sync</span>
                  </>
                )}
              </button>

              <Link
                to="/solo-games"
                onClick={() => setMobileMenuOpen(false)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 ${iconBtnBorder}`}
              >
                <ArrowLeft className="w-4 h-4 text-[#D4A437]" />
                <span>Back to Solo Games</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion + Mobile Thumb Ergonomics) */}
      <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 px-3 sm:px-5 pb-3 sm:pb-5 flex flex-col items-center">
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          aria-expanded={!dockCollapsed}
          className={`pointer-events-auto mb-1.5 min-h-[34px] px-3.5 py-1 rounded-t-xl rounded-b-md border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            darkMode
              ? 'bg-[#200735]/96 border-[#D4A437]/40 text-[#CBB9DF] hover:text-white'
              : 'bg-[#FFFDFA]/96 border-[#D4A437]/60 text-[#6B4C80] hover:text-[#2B0938]'
          }`}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Show Controls</span>
              {snapshot.currentWord && (
                <span className="font-mono-num text-[#F6C915] ml-1 font-bold">
                  · {snapshot.currentWord}
                </span>
              )}
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {/* Main Dock Panel */}
        <div
          className={`pointer-events-auto w-full max-w-[660px] rounded-2xl border shadow-2xl transition-transform duration-200 ease-out overflow-hidden ${hudShell} ${
            dockCollapsed ? 'translate-y-[120%] h-0 border-0' : 'translate-y-0'
          }`}
        >
          {/* Row 1: Word Readout & Submit Action */}
          <div
            className={`flex items-center justify-between gap-2 px-3 py-2.5 border-b ${
              darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/30'
            }`}
          >
            {/* Interactive Tray Letters Readout */}
            <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto strata-scroll py-0.5">
              {snapshot.trayLetters.length === 0 ? (
                <span className={`text-xs truncate pl-1 ${mutedText}`}>
                  Tap or drag tiles to form {currentLevel.minWordLength}+ letter words
                </span>
              ) : (
                <>
                  {snapshot.trayLetters.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => engineRef.current?.undockTileById(item.id)}
                      title="Tap to return tile to board"
                      className={`min-w-[34px] h-[36px] px-2 rounded-lg border font-display font-bold text-sm flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        darkMode
                          ? 'bg-[#310E4E] border-[#D4A437]/45 hover:border-[#F6C915] text-[#F5F1FA]'
                          : 'bg-[#F6F0FA] border-[#D4A437]/60 hover:border-[#2B0938] text-[#2B0938]'
                      }`}
                    >
                      {item.letter}
                    </button>
                  ))}
                  {snapshot.isCurrentWordValid && (
                    <span
                      className={`inline-flex items-center gap-1 pl-1.5 font-mono-num text-xs font-bold whitespace-nowrap shrink-0 ${
                        darkMode ? 'text-[#34D399]' : 'text-[#059669]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />+{snapshot.projectedScore}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Clear & Submit Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={snapshot.trayLetters.length === 0}
                onClick={() => engineRef.current?.clearTray()}
                aria-label="Clear word tray"
                title="Clear Tray"
                className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer ${iconBtnBorder}`}
              >
                <Delete className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={snapshot.trayLetters.length === 0}
                onClick={() => engineRef.current?.submitCurrentWord()}
                className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  snapshot.isCurrentWordValid
                    ? 'bg-[#F6C915] hover:bg-[#FFD942] text-[#2B0938] shadow-md'
                    : darkMode
                    ? 'bg-[#310E4E] hover:bg-[#3F1364] text-[#F5F1FA] border border-[#D4A437]/30'
                    : 'bg-[#ECE0F6] hover:bg-[#E1CFF2] text-[#2B0938] border border-[#D4A437]/45'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit</span>
              </button>
            </div>
          </div>

          {/* Row 2: Physics & Layer Spatial Controls (All 44px mobile touch targets) */}
          <div className="grid grid-cols-5 gap-1 p-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.jostle()}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${subtleBtn}`}
            >
              <Shuffle className="w-4 h-4 text-[#F6C915]" />
              <span>Jostle</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleExplode()}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                snapshot.exploded
                  ? darkMode
                    ? 'bg-[#F6C915]/20 text-[#FFE57F] border border-[#F6C915]/50'
                    : 'bg-[#FFF5D1] text-[#8C6103] border border-[#D4A437]'
                  : subtleBtn
              }`}
            >
              <Layers className="w-4 h-4 text-[#F6C915]" />
              <span>{snapshot.exploded ? 'Drop' : 'Layers'}</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.triggerHint()}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${subtleBtn}`}
            >
              <Lightbulb className="w-4 h-4 text-[#F6C915]" />
              <span>Hint</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.resetCamera()}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${subtleBtn}`}
            >
              <Compass className={`w-4 h-4 ${mutedText}`} />
              <span>Center</span>
            </button>

            <button
              type="button"
              onClick={() => startLevel(currentLevel)}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${subtleBtn}`}
            >
              <RotateCcw className={`w-4 h-4 ${mutedText}`} />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modals & Drawers */}
      <ProgressionModal
        open={progressionOpen}
        darkMode={darkMode}
        currentLevelId={currentLevel.id}
        progression={progression}
        onClose={() => setProgressionOpen(false)}
        onSelectLevel={(lvl) => startLevel(lvl)}
        onToggleSandbox={handleToggleSandbox}
      />

      <WordsDrawer
        open={wordsOpen}
        darkMode={darkMode}
        level={currentLevel}
        wordsFound={snapshot.wordsFound}
        onClose={() => setWordsOpen(false)}
      />

      <ResultModal
        outcome={outcome}
        darkMode={darkMode}
        level={currentLevel}
        score={snapshot.score}
        starsEarned={starsEarned}
        timeRemaining={timeRemaining}
        wordsFound={snapshot.wordsFound}
        hasNextLevel={Boolean(nextLevelObj)}
        nextLevelUnlocked={nextLevelUnlocked}
        onRetry={() => startLevel(currentLevel)}
        onNextLevel={() => {
          if (nextLevelObj) startLevel(nextLevelObj);
        }}
        onOpenLevels={() => {
          setOutcome(null);
          setProgressionOpen(true);
        }}
        onOpenLeaderboard={() => openAuthModal('leaderboards')}
      />

      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        initialTab={authModalTab}
        initialGameId="strata"
      />
    </div>
  );
}
