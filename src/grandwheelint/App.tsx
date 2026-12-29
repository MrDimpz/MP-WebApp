import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Radio,
  Sliders,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Edit3,
  Eye,
  SkipForward,
  Trophy,
  Crown,
  Sparkles,
  Send,
  Bot,
  MessageSquare,
  Zap,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Vote,
  Check,
  Menu,
  X,
  Home,
  KeyRound,
} from 'lucide-react';
import '@/grandwheel/index.css';
import {
  PUZZLE_BANK,
  PUZZLE_CATEGORIES,
  PuzzleItem,
  layoutPuzzleToGrid,
  normalizeForSolve,
  isVowel,
  getUniqueLettersInPhrase,
} from '@/grandwheel/data/puzzles';
import { soundEngine } from '@/grandwheel/utils/soundEngine';
import { PuzzleBoard } from '@/grandwheel/components/PuzzleBoard';
import { ConfettiOverlay } from '@/grandwheel/components/ConfettiOverlay';
import { CustomPuzzleModal } from '@/grandwheel/components/Modals';
import { DecoratedAvatar } from '@/components/decorated-avatar';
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
import {
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import {
  clearActiveInteractiveStreamerSession,
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
  useInteractiveDailyLimit,
} from '@/lib/interactive-daily-limits';
import {
  getInteractiveWinLeaderboard,
  recordInteractiveWin,
  subscribeInteractiveWinTally,
} from '@/lib/interactive-win-tally';
import {
  BannerTone,
  ChatFeedItem,
  GwIntHofEntry,
  GwIntLastActionViewer,
  GwIntLeaderboardPopupPage,
  GwIntOverlaySnapshot,
  GwIntPhase,
  GwIntSettings,
  GwIntVoteEntry,
  GwIntVoteResultPopup,
  GwIntVoteTally,
  GwIntWinnerInfo,
  ViewerStanding,
  WsConnectionStatus,
} from './types';
import {
  IncomingTikTokChatEvent,
  parseGrandWheelChatComment,
  parseIncomingTikFinityMessage,
  pickRandomSimViewer,
} from './utils/chatParser';
import { HostDrawer } from './components/HostDrawer';
import { OverlayStage } from './components/OverlayStage';
import { VoteTickerPill } from './components/VoteTickerPill';
import { SolvePopupModal } from './components/SolvePopupModal';
import { LeaderboardPopupModal } from './components/LeaderboardPopupModal';
import { GoalSwitchBar } from './components/GoalSwitchBar';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const SOLVE_LAG_GRACE_MS = 4000;

const DEFAULT_SETTINGS: GwIntSettings = {
  selectedCategory: 'All',
  voteDurationSec: 20,
  letterValue: 500,
  autoMode: false,
  autoNextDelaySec: 6,
  autoNextRound: true,
  freeVowelsInChat: false,
  roundSolveBonus: 1000,
  likeGoalForFreeLetter: 500,
  roseSingleGoal: 5,
  roseCumulativeGoal: 10,
};

function pickNextPuzzle(
  usedIds: Set<string>,
  selectedCategory: string
): PuzzleItem {
  const categoryPool =
    selectedCategory === 'All'
      ? PUZZLE_BANK
      : PUZZLE_BANK.filter((p) => p.category === selectedCategory);
  const activePool = categoryPool.length > 0 ? categoryPool : PUZZLE_BANK;
  const fresh = activePool.filter((p) => !usedIds.has(p.id));
  const pool = fresh.length > 0 ? fresh : activePool;
  return pool[Math.floor(Math.random() * pool.length)];
}

function getAllRevealableKeys(phrase: string): string[] {
  const { grid } = layoutPuzzleToGrid(phrase);
  const keys: string[] = [];
  grid.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.char && !cell.isAutoRevealed) {
        keys.push(`${r}-${c}`);
      }
    })
  );
  return keys;
}

function computeVoteTallies(votes: Record<string, GwIntVoteEntry>): {
  totalVotes: number;
  tallies: GwIntVoteTally[];
  byLetter: Record<string, GwIntVoteEntry[]>;
} {
  const byLetter: Record<string, GwIntVoteEntry[]> = {};
  const earliestByLetter: Record<string, number> = {};
  const entries = Object.values(votes);
  const totalVotes = entries.length;

  for (const entry of entries) {
    if (!byLetter[entry.letter]) {
      byLetter[entry.letter] = [];
      earliestByLetter[entry.letter] = entry.votedAt;
    } else if (entry.votedAt < earliestByLetter[entry.letter]) {
      earliestByLetter[entry.letter] = entry.votedAt;
    }
    byLetter[entry.letter].push(entry);
  }

  const tallies: GwIntVoteTally[] = Object.entries(byLetter)
    .map(([letter, voters]) => ({
      letter,
      count: voters.length,
      pct: totalVotes > 0 ? Math.round((voters.length / totalVotes) * 100) : 0,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (earliestByLetter[a.letter] || 0) - (earliestByLetter[b.letter] || 0)
    );

  return { totalVotes, tallies, byLetter };
}

export default function GrandWheelInteractiveApp() {
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;

  const { user: currentUser } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const dailyStreak = useDailyStreak('grandwheelint');
  const activeStreamerSession = useInteractiveAuthStore().activeStreamer;
  const dailyLimit = useInteractiveDailyLimit('grandwheelint');

  // Refs for timers and WebSocket
  const revealTimersRef = useRef<number[]>([]);
  const autoNextIntervalRef = useRef<number | null>(null);
  const autoNextSecsRef = useRef<number>(0);
  const votePopupTimerRef = useRef<number | null>(null);
  const solveGraceRef = useRef<{
    firstSolvedAt: number;
    lastSolvedAt: number;
    expiresAt: number;
    answerNorm: string;
    phrase: string;
    category: string;
    baseSolvePrize: number;
    creditedUsers: Set<string>;
  } | null>(null);
  const usedPuzzleIdsRef = useRef<Set<string>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);

  // Settings
  const [settings, setSettings] = useState<GwIntSettings>(DEFAULT_SETTINGS);

  // Core Round & Democratic Voting State
  const [puzzleSeq, setPuzzleSeq] = useState<number>(1);
  const [currentPuzzle, setCurrentPuzzle] = useState<PuzzleItem>(() => {
    const first = pickNextPuzzle(new Set(), 'All');
    usedPuzzleIdsRef.current.add(first.id);
    return first;
  });
  const [phase, setPhase] = useState<GwIntPhase>('PLAYING');
  const [voteTimeRemaining, setVoteTimeRemaining] = useState<number>(
    DEFAULT_SETTINGS.voteDurationSec
  );
  const [timerPaused, setTimerPaused] = useState<boolean>(false);
  const [letterVotes, setLetterVotes] = useState<Record<string, GwIntVoteEntry>>(
    {}
  );
  const [revealedPositions, setRevealedPositions] = useState<Set<string>>(
    () => new Set()
  );
  const [highlightedPositions, setHighlightedPositions] = useState<Set<string>>(
    () => new Set()
  );
  const [guessedLetters, setGuessedLetters] = useState<Set<string>>(
    () => new Set()
  );

  // Stage feedback & winner
  const [bannerText, setBannerText] = useState<string>(
    'Voting is LIVE! Chat: vote a CONSONANT · 🌹 5 Roses (1 person) or 10 Total = Random Vowel · Type FULL PHRASE!'
  );
  const [bannerTone, setBannerTone] = useState<BannerTone>('gold');
  const [lastActionViewer, setLastActionViewer] =
    useState<GwIntLastActionViewer | null>(null);
  const [voteResultPopup, setVoteResultPopup] =
    useState<GwIntVoteResultPopup | null>(null);
  const [winner, setWinner] = useState<GwIntWinnerInfo | null>(null);
  const [solvePopupDismissed, setSolvePopupDismissed] = useState<boolean>(false);
  const [autoNextCountdown, setAutoNextCountdown] = useState<number | null>(null);

  // Viewer standings, feed, HOF, likes & rose vowel unlock tracker
  const [viewersMap, setViewersMap] = useState<Record<string, ViewerStanding>>({});
  const [chatFeed, setChatFeed] = useState<ChatFeedItem[]>([]);
  const [likeProgress, setLikeProgress] = useState<number>(0);
  const [roseProgress, setRoseProgress] = useState<number>(0);
  const perUserRosesRef = useRef<Record<string, number>>({});
  const [goalPulse, setGoalPulse] = useState<{
    mode: 'likes' | 'roses' | null;
    seq: number;
  }>({ mode: null, seq: 0 });
  const [hofEntries, setHofEntries] = useState<GwIntHofEntry[]>(() =>
    getInteractiveWinLeaderboard('grandwheelint')
      .slice(0, 10)
      .map((e) => ({
        key: e.key,
        name: e.name,
        wins: e.wins,
        avatarUrl: e.avatarUrl,
      }))
  );

  // UI & Audio state (starts muted by default)
  const [muted, setMuted] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [leaderboardTab, setLeaderboardTab] = useState<'session' | 'hof'>('session');
  const [leaderboardPopupPage, setLeaderboardPopupPage] =
    useState<GwIntLeaderboardPopupPage | null>(null);
  const [quickChatInput, setQuickChatInput] = useState<string>('');
  const [simRunning, setSimRunning] = useState<boolean>(false);

  // TikTok LIVE Bridge & Local WS state
  const [liveHandle, setLiveHandle] = useState<string>(
    () => activeStreamerSession?.username || ''
  );
  const liveSessionId = useMemo(
    () => getLiveConnectionSessionId('grandwheelint'),
    []
  );
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  const [isLiveConnecting, setIsLiveConnecting] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [wsUrl, setWsUrl] = useState<string>('ws://localhost:21213');
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('DISCONNECTED');
  const [wsError, setWsError] = useState<string | null>(null);
  const [wsMessageCount, setWsMessageCount] = useState<number>(0);

  // Overlay synced snapshot state (when running on /overlay)
  const [syncedSnapshot, setSyncedSnapshot] =
    useState<GwIntOverlaySnapshot | null>(null);

  // Keep refs of mutable state for callbacks & timers
  const stateRef = useRef({
    phase,
    currentPuzzle,
    revealedPositions,
    guessedLetters,
    voteTimeRemaining,
    timerPaused,
    letterVotes,
    viewersMap,
    settings,
    puzzleSeq,
    likeProgress,
    roseProgress,
  });
  stateRef.current = {
    phase,
    currentPuzzle,
    revealedPositions,
    guessedLetters,
    voteTimeRemaining,
    timerPaused,
    letterVotes,
    viewersMap,
    settings,
    puzzleSeq,
    likeProgress,
    roseProgress,
  };

  // Sync active streamer handle when authenticated
  useEffect(() => {
    if (activeStreamerSession?.username && !liveHandle) {
      setLiveHandle(activeStreamerSession.username);
    }
  }, [activeStreamerSession?.username, liveHandle]);

  // Subscribe to Hall of Fame updates
  useEffect(() => {
    const refreshHof = () => {
      setHofEntries(
        getInteractiveWinLeaderboard('grandwheelint')
          .slice(0, 10)
          .map((e) => ({
            key: e.key,
            name: e.name,
            wins: e.wins,
            avatarUrl: e.avatarUrl,
          }))
      );
    };
    refreshHof();
    return subscribeInteractiveWinTally('grandwheelint', refreshHof);
  }, []);

  const clearTimers = useCallback(() => {
    revealTimersRef.current.forEach((id) => window.clearTimeout(id));
    revealTimersRef.current = [];
    if (autoNextIntervalRef.current !== null) {
      window.clearInterval(autoNextIntervalRef.current);
      autoNextIntervalRef.current = null;
    }
    if (votePopupTimerRef.current !== null) {
      window.clearTimeout(votePopupTimerRef.current);
      votePopupTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [clearTimers]);

  // Sync sound engine mute state immediately on mount & whenever toggled
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  // Unlock Web Audio on first gesture
  useEffect(() => {
    if (isOverlay) return;
    const unlock = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isOverlay]);

  const puzzleLayout = useMemo(
    () => layoutPuzzleToGrid(currentPuzzle.phrase),
    [currentPuzzle.phrase]
  );

  const remainingVowelsCount = useMemo(() => {
    const unique = Array.from(getUniqueLettersInPhrase(currentPuzzle.phrase));
    return unique.filter((ch) => isVowel(ch) && !guessedLetters.has(ch)).length;
  }, [currentPuzzle.phrase, guessedLetters]);

  const triggerGoalPulse = useCallback((mode: 'likes' | 'roses') => {
    setGoalPulse((prev) => ({ mode, seq: prev.seq + 1 }));
  }, []);

  const voteSummary = useMemo(
    () => computeVoteTallies(letterVotes),
    [letterVotes]
  );

  const recentVotes = useMemo(
    () =>
      Object.values(letterVotes)
        .sort((a, b) => b.votedAt - a.votedAt)
        .slice(0, 24),
    [letterVotes]
  );

  const voteCountByLetter = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of voteSummary.tallies) {
      map[t.letter] = t.count;
    }
    return map;
  }, [voteSummary.tallies]);

  const leadingVote =
    voteSummary.tallies.length > 0 ? voteSummary.tallies[0] : null;

  const sortedViewers = useMemo(() => {
    return Object.values(viewersMap).sort(
      (a, b) =>
        b.totalBank - a.totalBank ||
        b.roundsWon - a.roundsWon ||
        b.roundBank - a.roundBank
    );
  }, [viewersMap]);

  const pushFeed = useCallback(
    (item: Omit<ChatFeedItem, 'id' | 'timestamp'>) => {
      const entry: ChatFeedItem = {
        ...item,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };
      setChatFeed((prev) => [entry, ...prev].slice(0, 30));
    },
    []
  );

  const upsertViewer = useCallback(
    (
      username: string,
      nickname: string,
      avatarUrl: string | undefined,
      updater: (existing: ViewerStanding) => ViewerStanding
    ) => {
      const cleanKey = username.trim().replace(/^@+/, '').toLowerCase();
      if (!cleanKey) return;
      setViewersMap((prev) => {
        const existing: ViewerStanding = prev[cleanKey] || {
          key: cleanKey,
          username: cleanKey,
          nickname: nickname || cleanKey,
          avatarUrl,
          roundBank: 0,
          totalBank: 0,
          lettersFound: 0,
          roundsWon: 0,
          lastActiveAt: Date.now(),
        };
        const updated = updater({
          ...existing,
          nickname: nickname || existing.nickname,
          avatarUrl: avatarUrl || existing.avatarUrl,
          lastActiveAt: Date.now(),
        });
        return {
          ...prev,
          [cleanKey]: updated,
        };
      });
    },
    []
  );

  const startRoundWithPuzzle = useCallback(
    (puzzle: PuzzleItem, nextSeq: number, customAnnouncement?: string) => {
      clearTimers();
      const duration = Math.max(3, stateRef.current.settings.voteDurationSec || 20);
      setCurrentPuzzle(puzzle);
      setPuzzleSeq(nextSeq);
      setRevealedPositions(new Set());
      setHighlightedPositions(new Set());
      setGuessedLetters(new Set());
      setLetterVotes({});
      setVoteResultPopup(null);
      solveGraceRef.current = null;
      setWinner(null);
      setSolvePopupDismissed(false);
      setAutoNextCountdown(null);
      setLastActionViewer(null);
      setVoteTimeRemaining(duration);
      setTimerPaused(false);
      setPhase('PLAYING');
      setBannerTone('gold');
      setBannerText(
        customAnnouncement ||
          `New Puzzle · ${puzzle.category}! Chat: vote a CONSONANT · 🌹 5/10 Roses = Vowel · Type FULL PHRASE!`
      );
      setViewersMap((prev) => {
        const next: Record<string, ViewerStanding> = {};
        for (const [k, v] of Object.entries(prev)) {
          next[k] = { ...v, roundBank: 0 };
        }
        return next;
      });
    },
    [clearTimers]
  );

  const advanceToNextPuzzle = useCallback(() => {
    const allowed = tryConsumeOrCheckNextRound('grandwheelint');
    if (!allowed) return;
    const next = pickNextPuzzle(
      usedPuzzleIdsRef.current,
      stateRef.current.settings.selectedCategory
    );
    usedPuzzleIdsRef.current.add(next.id);
    startRoundWithPuzzle(next, stateRef.current.puzzleSeq + 1);
  }, [startRoundWithPuzzle]);

  // Complete Round (Viewer Solved or Host Reveal)
  const finishRound = useCallback(
    (
      winnerUsername: string,
      winnerNickname: string,
      winnerAvatar: string | undefined,
      mode: 'solved' | 'host_reveal'
    ) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      clearTimers();

      const puzzle = stateRef.current.currentPuzzle;
      const allKeys = getAllRevealableKeys(puzzle.phrase);
      const alreadyRevealed = stateRef.current.revealedPositions;
      const unrevealedCount = allKeys.filter((k) => !alreadyRevealed.has(k)).length;

      setRevealedPositions(new Set(allKeys));
      setHighlightedPositions(new Set());
      setLetterVotes({});
      setVoteResultPopup(null);
      setPhase('ROUND_WON');

      const cleanKey = winnerUsername.trim().replace(/^@+/, '').toLowerCase();
      const existingViewer = stateRef.current.viewersMap[cleanKey];
      const baseSolvePrize =
        mode === 'solved'
          ? stateRef.current.settings.roundSolveBonus + unrevealedCount * 150
          : 0;
      const solvePrize =
        mode === 'solved'
          ? baseSolvePrize + (existingViewer?.roundBank || 0)
          : 0;

      let totalWins = 0;
      if (mode === 'solved' && cleanKey) {
        soundEngine.playVictoryFanfare();
        totalWins = recordInteractiveWin(
          'grandwheelint',
          winnerNickname || winnerUsername,
          winnerAvatar
        );
        upsertViewer(winnerUsername, winnerNickname, winnerAvatar, (v) => ({
          ...v,
          totalBank: v.totalBank + solvePrize - v.roundBank,
          roundBank: solvePrize,
          roundsWon: v.roundsWon + 1,
        }));
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: winnerUsername,
          gameId: 'grandwheelint',
          pointsEarned: Math.max(100, Math.round(solvePrize / 10)),
          reason: `Solved Grand Wheel Live: "${puzzle.phrase}" (£${solvePrize.toLocaleString()})`,
        });
        recordDailyPuzzleSolved('grandwheelint');

        // Start 4-second window so every viewer who gets the correct answer within 4 seconds of each other is credited & shown
        const solvedNow = Date.now();
        solveGraceRef.current = {
          firstSolvedAt: solvedNow,
          lastSolvedAt: solvedNow,
          expiresAt: solvedNow + SOLVE_LAG_GRACE_MS,
          answerNorm: normalizeForSolve(puzzle.phrase),
          phrase: puzzle.phrase,
          category: puzzle.category,
          baseSolvePrize,
          creditedUsers: new Set([cleanKey]),
        };
      } else {
        solveGraceRef.current = null;
        soundEngine.playTileChime(0);
      }

      recordInteractiveRoundCompleted(
        'grandwheelint',
        `gw_${stateRef.current.puzzleSeq}_${puzzle.id}`
      );

      const firstSolvedTimestamp = solveGraceRef.current?.firstSolvedAt || Date.now();
      setSolvePopupDismissed(false);
      setWinner({
        nickname:
          mode === 'host_reveal'
            ? 'Host Reveal'
            : winnerNickname || winnerUsername,
        username: winnerUsername,
        avatarUrl: winnerAvatar,
        phrase: puzzle.phrase,
        category: puzzle.category,
        prize: solvePrize,
        totalWins,
        isHostReveal: mode === 'host_reveal',
        solvers:
          mode === 'solved' && cleanKey
            ? [
                {
                  username: winnerUsername,
                  nickname: winnerNickname || winnerUsername,
                  avatarUrl: winnerAvatar,
                  prize: solvePrize,
                  totalWins,
                  solvedAt: firstSolvedTimestamp,
                },
              ]
            : [],
      });

      if (mode === 'host_reveal') {
        setBannerTone('plum');
        setBannerText(`Answer revealed: ${puzzle.phrase}`);
      } else {
        setBannerTone('emerald');
        setBannerText(
          `${winnerNickname} SOLVED IT for £${solvePrize.toLocaleString()}!`
        );
        setLastActionViewer({
          nickname: winnerNickname,
          username: winnerUsername,
          avatarUrl: winnerAvatar,
          detail: `SOLVED "${puzzle.phrase}"`,
          amount: solvePrize,
          tone: 'emerald',
        });
        pushFeed({
          username: winnerUsername,
          nickname: winnerNickname,
          avatarUrl: winnerAvatar,
          text: `SOLVED: ${puzzle.phrase}`,
          kind: 'solve',
          reward: solvePrize,
        });
      }

      if (
        stateRef.current.settings.autoNextRound ||
        stateRef.current.settings.autoMode
      ) {
        autoNextSecsRef.current = Math.max(
          6,
          stateRef.current.settings.autoNextDelaySec || 6
        );
        setAutoNextCountdown(autoNextSecsRef.current);
        autoNextIntervalRef.current = window.setInterval(() => {
          autoNextSecsRef.current -= 1;
          if (autoNextSecsRef.current <= 0) {
            if (autoNextIntervalRef.current !== null) {
              window.clearInterval(autoNextIntervalRef.current);
              autoNextIntervalRef.current = null;
            }
            setAutoNextCountdown(null);
            advanceToNextPuzzle();
          } else {
            setAutoNextCountdown(autoNextSecsRef.current);
          }
        }, 1000);
      }
    },
    [clearTimers, upsertViewer, pushFeed, advanceToNextPuzzle]
  );

  // Reveal a random unrevealed letter (from Likes Goal, Gift, Auto Mode, or Host button)
  const revealBonusLetter = useCallback(
    (
      sourceLabel: string,
      awardTo?: { username: string; nickname: string; avatarUrl?: string }
    ) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      const puzzle = stateRef.current.currentPuzzle;
      const unique = Array.from(getUniqueLettersInPhrase(puzzle.phrase));
      const unguessed = unique.filter(
        (ch) => !stateRef.current.guessedLetters.has(ch)
      );
      if (unguessed.length === 0) return;

      const unguessedConsonants = unguessed.filter((ch) => !isVowel(ch));
      const candidatePool =
        sourceLabel === 'Auto Mode' && unguessedConsonants.length > 0
          ? unguessedConsonants
          : unguessed;
      const picked =
        candidatePool[Math.floor(Math.random() * candidatePool.length)];
      const { grid } = layoutPuzzleToGrid(puzzle.phrase);
      const positions: string[] = [];
      grid.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.char === picked && !cell.isAutoRevealed) {
            positions.push(`${r}-${c}`);
          }
        })
      );

      setGuessedLetters((prev) => {
        const next = new Set(prev);
        next.add(picked);
        return next;
      });
      // Remove any pending votes for the newly revealed bonus letter
      setLetterVotes((prev) => {
        const next: Record<string, GwIntVoteEntry> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.letter !== picked) next[k] = v;
        }
        return next;
      });
      setHighlightedPositions(new Set(positions));

      const expectedSeq = stateRef.current.puzzleSeq;
      positions.forEach((pos, idx) => {
        const t = window.setTimeout(() => {
          if (
            stateRef.current.puzzleSeq !== expectedSeq ||
            stateRef.current.phase !== 'PLAYING'
          ) {
            return;
          }
          soundEngine.playTileChime(idx);
          setRevealedPositions((prev) => {
            const next = new Set(prev);
            next.add(pos);
            return next;
          });
          setHighlightedPositions((prev) => {
            const next = new Set(prev);
            next.delete(pos);
            return next;
          });
        }, 220 + idx * 270);
        revealTimersRef.current.push(t);
      });

      setBannerTone('gold');
      setBannerText(
        `${sourceLabel} revealed "${picked}" (${positions.length} tile${
          positions.length === 1 ? '' : 's'
        })!`
      );

      pushFeed({
        username: awardTo?.username || 'studio',
        nickname: awardTo?.nickname || sourceLabel,
        avatarUrl: awardTo?.avatarUrl,
        text: `Bonus Letter "${picked}" (${positions.length}×)`,
        kind: 'system',
      });

      const allKeys = getAllRevealableKeys(puzzle.phrase);
      const afterCount = new Set([
        ...Array.from(stateRef.current.revealedPositions),
        ...positions,
      ]).size;
      if (afterCount >= allKeys.length) {
        const t = window.setTimeout(() => {
          if (
            stateRef.current.puzzleSeq !== expectedSeq ||
            stateRef.current.phase !== 'PLAYING'
          ) {
            return;
          }
          finishRound(
            awardTo?.username || 'studio',
            awardTo?.nickname || sourceLabel,
            awardTo?.avatarUrl,
            awardTo ? 'solved' : 'host_reveal'
          );
        }, 450 + positions.length * 270);
        revealTimersRef.current.push(t);
      }
    },
    [pushFeed, finishRound]
  );

  // Reveal a random unrevealed vowel present in the current answer (unlocked via 5 solo / 10 cumulative Roses)
  const revealRandomVowel = useCallback(
    (
      sourceLabel: string,
      awardTo?: { username: string; nickname: string; avatarUrl?: string },
      excludeLetters?: Set<string>
    ): string | null => {
      if (stateRef.current.phase !== 'PLAYING') return null;
      const puzzle = stateRef.current.currentPuzzle;
      const uniqueVowels = Array.from(
        getUniqueLettersInPhrase(puzzle.phrase)
      ).filter(
        (ch) =>
          isVowel(ch) &&
          !stateRef.current.guessedLetters.has(ch) &&
          !excludeLetters?.has(ch)
      );
      if (uniqueVowels.length === 0) return null;

      const picked =
        uniqueVowels[Math.floor(Math.random() * uniqueVowels.length)];
      const { grid } = layoutPuzzleToGrid(puzzle.phrase);
      const positions: string[] = [];
      grid.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.char === picked && !cell.isAutoRevealed) {
            positions.push(`${r}-${c}`);
          }
        })
      );

      setGuessedLetters((prev) => {
        const next = new Set(prev);
        next.add(picked);
        return next;
      });
      setHighlightedPositions(new Set(positions));

      const expectedSeq = stateRef.current.puzzleSeq;
      positions.forEach((pos, idx) => {
        const t = window.setTimeout(() => {
          if (
            stateRef.current.puzzleSeq !== expectedSeq ||
            stateRef.current.phase !== 'PLAYING'
          ) {
            return;
          }
          soundEngine.playTileChime(idx);
          setRevealedPositions((prev) => {
            const next = new Set(prev);
            next.add(pos);
            return next;
          });
          setHighlightedPositions((prev) => {
            const next = new Set(prev);
            next.delete(pos);
            return next;
          });
        }, 220 + idx * 270);
        revealTimersRef.current.push(t);
      });

      setBannerTone('plum');
      setBannerText(
        `🌹 ${sourceLabel} unlocked VOWEL "${picked}" (${positions.length} tile${
          positions.length === 1 ? '' : 's'
        })!`
      );
      setLastActionViewer({
        nickname: awardTo?.nickname || sourceLabel,
        username: awardTo?.username || 'roses',
        avatarUrl: awardTo?.avatarUrl,
        detail: `🌹 Unlocked Vowel "${picked}" ×${positions.length}`,
        tone: 'plum',
      });

      const allKeys = getAllRevealableKeys(puzzle.phrase);
      const afterCount = new Set([
        ...Array.from(stateRef.current.revealedPositions),
        ...positions,
      ]).size;
      if (afterCount >= allKeys.length) {
        const t = window.setTimeout(() => {
          if (
            stateRef.current.puzzleSeq !== expectedSeq ||
            stateRef.current.phase !== 'PLAYING'
          ) {
            return;
          }
          finishRound(
            awardTo?.username || 'studio',
            awardTo?.nickname || sourceLabel,
            awardTo?.avatarUrl,
            awardTo ? 'solved' : 'host_reveal'
          );
        }, 450 + positions.length * 270);
        revealTimersRef.current.push(t);
      }

      return picked;
    },
    [finishRound]
  );

  // Reveal a letter (either the winning democratically voted letter OR a direct Host tap)
  const revealLetterOnBoard = useCallback(
    (
      letterRaw: string,
      voters: GwIntVoteEntry[],
      options?: { isHost?: boolean; totalBallotVotes?: number }
    ) => {
      const letter = letterRaw.toUpperCase();
      if (!/^[A-Z]$/.test(letter)) return;
      const cur = stateRef.current;
      if (cur.phase !== 'PLAYING') return;
      if (cur.guessedLetters.has(letter)) return;

      const isHost = Boolean(options?.isHost);
      const vowel = isVowel(letter);
      const leadVoter = voters[0];
      const voteCount = voters.length;

      const { grid } = layoutPuzzleToGrid(cur.currentPuzzle.phrase);
      const matchingPositions: string[] = [];
      grid.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.char === letter && !cell.isAutoRevealed) {
            matchingPositions.push(`${r}-${c}`);
          }
        })
      );

      setGuessedLetters((prev) => {
        const next = new Set(prev);
        next.add(letter);
        return next;
      });

      const triggerVotePopup = (popup: GwIntVoteResultPopup) => {
        if (votePopupTimerRef.current !== null) {
          window.clearTimeout(votePopupTimerRef.current);
        }
        setVoteResultPopup(popup);
        votePopupTimerRef.current = window.setTimeout(() => {
          setVoteResultPopup(null);
          votePopupTimerRef.current = null;
        }, 3200);
      };

      if (matchingPositions.length === 0) {
        soundEngine.playBuzzer();
        setBannerTone('danger');
        if (isHost) {
          setBannerText(`Host called "${letter}" — none on the board!`);
        } else {
          setBannerText(
            `CHAT VOTED "${letter}" (${voteCount} ${
              voteCount === 1 ? 'vote' : 'votes'
            }) — none on the board!`
          );
          triggerVotePopup({
            id: Date.now(),
            letter,
            votes: voteCount,
            matches: 0,
            reward: 0,
            tone: 'danger',
            headline: `CHAT VOTED "${letter}"`,
            detail: 'None on the board!',
          });
        }
        setLastActionViewer({
          nickname: isHost
            ? 'Host'
            : voteCount > 1
            ? `${voteCount} Voters`
            : leadVoter?.nickname || 'Chat Vote',
          username: isHost ? 'host' : leadVoter?.username || 'vote',
          avatarUrl: isHost ? undefined : leadVoter?.avatarUrl,
          detail: isHost
            ? `Called "${letter}" — Miss`
            : `Voted "${letter}" (${voteCount} ${
                voteCount === 1 ? 'vote' : 'votes'
              }) — Miss`,
          tone: 'danger',
        });
        pushFeed({
          username: isHost ? 'host' : leadVoter?.username || 'vote',
          nickname: isHost
            ? 'Host'
            : voteCount > 1
            ? `Chat (${voteCount}v)`
            : leadVoter?.nickname || 'Chat Vote',
          avatarUrl: isHost ? undefined : leadVoter?.avatarUrl,
          text: isHost
            ? `Host called "${letter}" — Miss`
            : `Voted "${letter}" (${voteCount}v) — Miss`,
          kind: 'miss',
        });
        return;
      }

      // HIT!
      const perTile = cur.settings.letterValue || 500;
      const earned = vowel
        ? cur.settings.freeVowelsInChat
          ? matchingPositions.length * Math.round(perTile * 0.5)
          : 0
        : matchingPositions.length * perTile;

      const expectedSeq = cur.puzzleSeq;
      setHighlightedPositions(new Set(matchingPositions));
      matchingPositions.forEach((pos, idx) => {
        const t = window.setTimeout(() => {
          if (
            stateRef.current.puzzleSeq !== expectedSeq ||
            stateRef.current.phase !== 'PLAYING'
          ) {
            return;
          }
          soundEngine.playTileChime(idx);
          setRevealedPositions((prev) => {
            const next = new Set(prev);
            next.add(pos);
            return next;
          });
          setHighlightedPositions((prev) => {
            const next = new Set(prev);
            next.delete(pos);
            return next;
          });
        }, 180 + idx * 250);
        revealTimersRef.current.push(t);
      });

      if (!isHost && voters.length > 0) {
        for (const voter of voters) {
          upsertViewer(voter.username, voter.nickname, voter.avatarUrl, (v) => ({
            ...v,
            roundBank: v.roundBank + earned,
            totalBank: v.totalBank + earned,
            lettersFound: v.lettersFound + matchingPositions.length,
          }));

          if (earned > 0) {
            creditInteractiveScoreByTikTokHandle({
              tiktokUsername: voter.username,
              gameId: 'grandwheelint',
              pointsEarned: Math.max(10, Math.round(earned / 25)),
              reason: `Voted winning letter "${letter}" (${matchingPositions.length}×) on Grand Wheel Live (+£${earned.toLocaleString()})`,
            });
          }
        }
      }

      setBannerTone(vowel ? 'plum' : 'emerald');
      if (isHost) {
        setBannerText(
          `Host revealed ${matchingPositions.length} "${letter}"${
            matchingPositions.length === 1 ? '' : 's'
          }!`
        );
      } else {
        setBannerText(
          `CHAT VOTED "${letter}" (${voteCount} ${
            voteCount === 1 ? 'vote' : 'votes'
          }) — ${matchingPositions.length} on the board!${
            earned > 0
              ? ` (+£${earned.toLocaleString()}${voteCount > 1 ? ' each' : ''})`
              : ''
          }`
        );
        triggerVotePopup({
          id: Date.now(),
          letter,
          votes: voteCount,
          matches: matchingPositions.length,
          reward: earned,
          tone: vowel ? 'plum' : 'emerald',
          headline: `CHAT VOTED "${letter}"`,
          detail: `${matchingPositions.length} on the board!${
            earned > 0
              ? ` (+£${earned.toLocaleString()}${voteCount > 1 ? ' each' : ''})`
              : ''
          }`,
        });
      }

      setLastActionViewer({
        nickname: isHost
          ? 'Host'
          : voteCount > 1
          ? `${voteCount} Voters`
          : leadVoter?.nickname || 'Chat Vote',
        username: isHost ? 'host' : leadVoter?.username || 'vote',
        avatarUrl: isHost ? undefined : leadVoter?.avatarUrl,
        detail: isHost
          ? `Revealed "${letter}" ×${matchingPositions.length}`
          : `Voted "${letter}" ×${matchingPositions.length}`,
        amount: isHost ? 0 : earned,
        tone: vowel ? 'plum' : 'emerald',
      });

      pushFeed({
        username: isHost ? 'host' : leadVoter?.username || 'vote',
        nickname: isHost
          ? 'Host'
          : voteCount > 1
          ? `Chat (${voteCount}v)`
          : leadVoter?.nickname || 'Chat Vote',
        avatarUrl: isHost ? undefined : leadVoter?.avatarUrl,
        text: isHost
          ? `Host "${letter}" (${matchingPositions.length}×)`
          : `Vote Winner "${letter}" (${matchingPositions.length}×)`,
        kind: vowel ? 'vowel' : 'hit',
        reward: isHost ? undefined : earned,
      });

      const allKeys = getAllRevealableKeys(cur.currentPuzzle.phrase);
      const nextRevealedSize = new Set([
        ...Array.from(cur.revealedPositions),
        ...matchingPositions,
      ]).size;

      if (nextRevealedSize >= allKeys.length) {
        const t = window.setTimeout(() => {
          if (
            stateRef.current.puzzleSeq !== expectedSeq ||
            stateRef.current.phase !== 'PLAYING'
          ) {
            return;
          }
          finishRound(
            isHost ? 'host' : leadVoter?.username || 'chat',
            isHost ? 'Host' : leadVoter?.nickname || 'Chat Vote',
            isHost ? undefined : leadVoter?.avatarUrl,
            isHost ? 'host_reveal' : 'solved'
          );
        }, 380 + matchingPositions.length * 250);
        revealTimersRef.current.push(t);
      }
    },
    [pushFeed, upsertViewer, finishRound]
  );

  // Tally the current democratic ballot & reveal the most popular letter
  const resolveLetterVote = useCallback(() => {
    const cur = stateRef.current;
    if (cur.phase !== 'PLAYING') return;

    const capturedVotes = cur.letterVotes;
    const duration = Math.max(3, cur.settings.voteDurationSec || 20);

    // Clear ballot and reset countdown for the next letter vote
    setLetterVotes({});
    setVoteTimeRemaining(duration);

    const { totalVotes, tallies, byLetter } = computeVoteTallies(capturedVotes);

    if (totalVotes === 0 || tallies.length === 0) {
      if (cur.settings.autoMode) {
        revealBonusLetter('Auto Mode');
      } else {
        setBannerTone('gold');
        setBannerText(
          'No votes cast — new vote open! Type a CONSONANT in chat!'
        );
      }
      return;
    }

    const winningLetter = tallies[0].letter;
    const voters = byLetter[winningLetter] || [];
    revealLetterOnBoard(winningLetter, voters, {
      isHost: false,
      totalBallotVotes: totalVotes,
    });
  }, [revealBonusLetter, revealLetterOnBoard]);

  // Main Democratic Letter Choice Countdown Timer Loop
  useEffect(() => {
    if (isOverlay) return;
    if (phase !== 'PLAYING' || timerPaused) return;

    const intervalId = window.setInterval(() => {
      const cur = stateRef.current;
      if (cur.phase !== 'PLAYING' || cur.timerPaused) return;
      const next = cur.voteTimeRemaining - 1;
      if (next > 0) {
        if (next <= 3) {
          soundEngine.playPegTick(0.8);
        }
        setVoteTimeRemaining(next);
      } else {
        resolveLetterVote();
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isOverlay, phase, timerPaused, puzzleSeq, resolveLetterVote]);

  // Automatic Mode: If turned ON while sitting on a solved puzzle, kick off next-puzzle countdown
  useEffect(() => {
    if (isOverlay) return;
    if (
      settings.autoMode &&
      phase === 'ROUND_WON' &&
      autoNextIntervalRef.current === null
    ) {
      let secs = Math.max(3, settings.autoNextDelaySec || 6);
      setAutoNextCountdown(secs);
      autoNextIntervalRef.current = window.setInterval(() => {
        secs -= 1;
        if (secs <= 0) {
          if (autoNextIntervalRef.current !== null) {
            window.clearInterval(autoNextIntervalRef.current);
            autoNextIntervalRef.current = null;
          }
          setAutoNextCountdown(null);
          advanceToNextPuzzle();
        } else {
          setAutoNextCountdown(secs);
        }
      }, 1000);
    }
  }, [
    isOverlay,
    settings.autoMode,
    settings.autoNextDelaySec,
    phase,
    advanceToNextPuzzle,
  ]);

  // Cast a democratic consonant vote from a TikTok chat viewer (vowels are Rose-only)
  const castLetterVote = useCallback(
    (
      letterRaw: string,
      voter: { username: string; nickname: string; avatarUrl?: string }
    ) => {
      const letter = letterRaw.toUpperCase();
      if (!/^[A-Z]$/.test(letter)) return;
      if (isVowel(letter)) return;
      const cur = stateRef.current;
      if (cur.phase !== 'PLAYING') return;
      if (cur.guessedLetters.has(letter)) return;

      const cleanKey = voter.username.trim().replace(/^@+/, '').toLowerCase();
      if (!cleanKey) return;

      setLetterVotes((prev) => ({
        ...prev,
        [cleanKey]: {
          letter,
          username: voter.username,
          nickname: voter.nickname || voter.username,
          avatarUrl: voter.avatarUrl,
          votedAt: Date.now(),
        },
      }));
    },
    []
  );

  // Unified Incoming TikTok Event Handler (Chat / Likes / Gifts)
  const handleIncomingEvent = useCallback(
    (ev: IncomingTikTokChatEvent) => {
      if (isOverlay) return;
      const cur = stateRef.current;

      if (ev.type === 'like') {
        if (cur.settings.likeGoalForFreeLetter <= 0) {
          return;
        }
        const count = Math.max(1, ev.likeCount || 1);
        const goal = Math.max(10, cur.settings.likeGoalForFreeLetter);
        const total = cur.likeProgress + count;
        triggerGoalPulse('likes');
        if (total >= goal) {
          const remainder = total % goal;
          stateRef.current.likeProgress = remainder;
          setLikeProgress(remainder);
          revealBonusLetter(`${goal.toLocaleString()} LIKES GOAL`, {
            username: ev.username,
            nickname: ev.nickname,
            avatarUrl: ev.avatarUrl,
          });
        } else {
          stateRef.current.likeProgress = total;
          setLikeProgress(total);
        }
        return;
      }

      if (ev.type === 'gift') {
        const repeatCount = Math.max(1, Math.round(ev.repeatCount || 1));
        const unitDiamonds = Math.max(1, Math.round(ev.diamondCount || 1));
        const totalDiamonds = unitDiamonds * repeatCount;
        const isRoseGift = /rose/i.test(ev.giftName || '');
        const rosesAdded = isRoseGift
          ? Math.max(repeatCount, totalDiamonds)
          : totalDiamonds;
        const bonus = Math.max(100, Math.min(5000, totalDiamonds * 50));

        upsertViewer(ev.username, ev.nickname, ev.avatarUrl, (v) => ({
          ...v,
          roundBank: v.roundBank + bonus,
          totalBank: v.totalBank + bonus,
        }));
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: ev.username,
          gameId: 'grandwheelint',
          pointsEarned: Math.max(15, Math.round(bonus / 10)),
          reason: `Sent ${rosesAdded}× ${ev.giftName || 'Rose'} on Grand Wheel Live (+£${bonus.toLocaleString()})`,
        });

        triggerGoalPulse('roses');

        const singleGoal = Math.max(1, cur.settings.roseSingleGoal || 5);
        const cumulativeGoal = Math.max(
          singleGoal,
          cur.settings.roseCumulativeGoal || 10
        );
        const cleanKey =
          ev.username.trim().replace(/^@+/, '').toLowerCase() || 'gifter';

        let userRoses = (perUserRosesRef.current[cleanKey] || 0) + rosesAdded;
        let totalRoses = cur.roseProgress + rosesAdded;

        const availableVowelsCount =
          cur.phase === 'PLAYING'
            ? Array.from(
                getUniqueLettersInPhrase(cur.currentPuzzle.phrase)
              ).filter((ch) => isVowel(ch) && !cur.guessedLetters.has(ch)).length
            : 0;
        let remainingCanUnlock = availableVowelsCount;
        const excludedThisTick = new Set<string>();
        const unlockedVowels: string[] = [];

        // 1) Check single-viewer 5-rose unlock threshold
        while (remainingCanUnlock > 0 && userRoses >= singleGoal) {
          const picked = revealRandomVowel(
            `${ev.nickname} (${singleGoal} Roses)`,
            {
              username: ev.username,
              nickname: ev.nickname,
              avatarUrl: ev.avatarUrl,
            },
            excludedThisTick
          );
          if (!picked) break;
          excludedThisTick.add(picked);
          unlockedVowels.push(picked);
          userRoses -= singleGoal;
          totalRoses = Math.max(0, totalRoses - singleGoal);
          remainingCanUnlock -= 1;
        }
        perUserRosesRef.current[cleanKey] = userRoses;

        // 2) Check 10-rose cumulative chat unlock threshold
        while (remainingCanUnlock > 0 && totalRoses >= cumulativeGoal) {
          const picked = revealRandomVowel(
            `${cumulativeGoal} Cumulative Roses`,
            {
              username: ev.username,
              nickname: ev.nickname,
              avatarUrl: ev.avatarUrl,
            },
            excludedThisTick
          );
          if (!picked) break;
          excludedThisTick.add(picked);
          unlockedVowels.push(picked);
          totalRoses -= cumulativeGoal;
          perUserRosesRef.current = {};
          remainingCanUnlock -= 1;
        }

        stateRef.current.roseProgress = totalRoses;
        setRoseProgress(totalRoses);

        const roseLabel = `${rosesAdded} ${rosesAdded === 1 ? 'Rose' : 'Roses'}`;
        if (unlockedVowels.length > 0) {
          pushFeed({
            username: ev.username,
            nickname: ev.nickname,
            avatarUrl: ev.avatarUrl,
            text: `🌹 ${roseLabel} → Vowel${unlockedVowels.length > 1 ? 's' : ''} ${unlockedVowels.join(', ')}!`,
            kind: 'vowel',
            reward: bonus,
          });
        } else if (cur.phase === 'PLAYING' && availableVowelsCount === 0) {
          setBannerTone('plum');
          setBannerText(
            `🌹 ${ev.nickname} sent ${roseLabel} — all vowels are already revealed! (${totalRoses}/${cumulativeGoal} roses saved)`
          );
          pushFeed({
            username: ev.username,
            nickname: ev.nickname,
            avatarUrl: ev.avatarUrl,
            text: `🌹 ${roseLabel} saved (all vowels open)`,
            kind: 'gift',
            reward: bonus,
          });
        } else {
          const toSingle = Math.max(
            0,
            singleGoal - (perUserRosesRef.current[cleanKey] || 0)
          );
          const toTotal = Math.max(0, cumulativeGoal - totalRoses);
          pushFeed({
            username: ev.username,
            nickname: ev.nickname,
            avatarUrl: ev.avatarUrl,
            text: `🌹 ${roseLabel} (${totalRoses}/${cumulativeGoal} total${
              toSingle > 0 && toSingle < toTotal
                ? ` · ${toSingle} more for solo vowel`
                : ''
            })`,
            kind: 'gift',
            reward: bonus,
          });
        }
        return;
      }

      // Chat comment
      const comment = (ev.comment || '').trim();
      if (!comment) return;

      // 4-second multi-winner window: credit every viewer who answers correctly within 4 seconds of the previous solver (up to 12s max)
      if (cur.phase === 'ROUND_WON') {
        const grace = solveGraceRef.current;
        const now = Date.now();
        if (
          grace &&
          now - grace.lastSolvedAt <= SOLVE_LAG_GRACE_MS &&
          now - grace.firstSolvedAt <= 12000
        ) {
          const parsedLate = parseGrandWheelChatComment(comment);
          const candidateText =
            parsedLate?.kind === 'phrase' ? parsedLate.rawText : comment;
          const attemptNorm = normalizeForSolve(candidateText);
          if (attemptNorm && attemptNorm === grace.answerNorm) {
            const cleanKey = ev.username
              .trim()
              .replace(/^@+/, '')
              .toLowerCase();
            if (cleanKey && !grace.creditedUsers.has(cleanKey)) {
              grace.creditedUsers.add(cleanKey);
              grace.lastSolvedAt = now;
              grace.expiresAt = now + SOLVE_LAG_GRACE_MS;
              const existingViewer = cur.viewersMap[cleanKey];
              const solverPrize =
                grace.baseSolvePrize + (existingViewer?.roundBank || 0);
              const totalWins = recordInteractiveWin(
                'grandwheelint',
                ev.nickname || ev.username,
                ev.avatarUrl
              );
              upsertViewer(ev.username, ev.nickname, ev.avatarUrl, (v) => ({
                ...v,
                totalBank: v.totalBank + solverPrize - v.roundBank,
                roundBank: solverPrize,
                roundsWon: v.roundsWon + 1,
              }));
              creditInteractiveScoreByTikTokHandle({
                tiktokUsername: ev.username,
                gameId: 'grandwheelint',
                pointsEarned: Math.max(100, Math.round(solverPrize / 10)),
                reason: `Solved Grand Wheel Live: "${grace.phrase}" (£${solverPrize.toLocaleString()})`,
              });
              soundEngine.playTileChime(2);
              setWinner((prev) => {
                if (!prev) return prev;
                const nextSolvers = [
                  ...(prev.solvers || []),
                  {
                    username: ev.username,
                    nickname: ev.nickname || ev.username,
                    avatarUrl: ev.avatarUrl,
                    prize: solverPrize,
                    totalWins,
                    solvedAt: now,
                  },
                ];
                setBannerText(
                  `${nextSolvers.length} WINNERS SOLVED IT! ${nextSolvers
                    .map((s) => s.nickname)
                    .join(', ')}`
                );
                return {
                  ...prev,
                  solvers: nextSolvers,
                };
              });
              // Ensure popup stays visible long enough for newly added co-winners to be seen
              if (
                autoNextIntervalRef.current !== null &&
                autoNextSecsRef.current < 4
              ) {
                autoNextSecsRef.current = 4;
                setAutoNextCountdown(4);
              }
              pushFeed({
                username: ev.username,
                nickname: ev.nickname,
                avatarUrl: ev.avatarUrl,
                text: `SOLVED: ${grace.phrase}`,
                kind: 'solve',
                reward: solverPrize,
              });
            }
          }
        }
        return;
      }

      if (cur.phase !== 'PLAYING') return;

      const parsed = parseGrandWheelChatComment(comment);
      if (!parsed) return;

      if (parsed.kind === 'letter' && parsed.letter) {
        castLetterVote(parsed.letter, {
          username: ev.username,
          nickname: ev.nickname,
          avatarUrl: ev.avatarUrl,
        });
        return;
      }

      if (parsed.kind === 'phrase') {
        const attemptNorm = normalizeForSolve(parsed.rawText);
        const answerNorm = normalizeForSolve(cur.currentPuzzle.phrase);
        if (attemptNorm && attemptNorm === answerNorm) {
          finishRound(ev.username, ev.nickname, ev.avatarUrl, 'solved');
        }
      }
    },
    [
      isOverlay,
      revealBonusLetter,
      revealRandomVowel,
      triggerGoalPulse,
      upsertViewer,
      pushFeed,
      castLetterVote,
      finishRound,
    ]
  );

  // Keep latest incoming-event handler in a ref so live chat listeners never detach/re-attach mid-stream
  const handleIncomingEventRef = useRef(handleIncomingEvent);
  handleIncomingEventRef.current = handleIncomingEvent;

  // Attach Site Resilient TikTok LIVE Chat Listeners
  useEffect(() => {
    if (isOverlay) return;
    const deduplicator = createEventDeduplicator();
    const detach = attachResilientChatListeners({
      gameId: 'grandwheelint',
      deduplicator,
      onStatus: (status) => {
        if (status.reconnecting) {
          setIsLiveConnected(true);
          setIsLiveConnecting(false);
          if (status.notice) {
            setLiveError(status.notice);
          }
          if (status.username) {
            setLiveHandle(status.username);
          }
          return;
        }
        setIsLiveConnected(Boolean(status.connected));
        setIsLiveConnecting(false);
        if (status.error) {
          setLiveError(status.error);
        } else if (status.rateLimited || (status.connectionMode === 'relay' && status.notice)) {
          setLiveError(status.notice || 'Direct TikTok connection unavailable — webhook relay active.');
          if (status.username) {
            setLiveHandle(status.username);
          }
        } else if (status.connected) {
          setLiveError(null);
          if (status.username) {
            setLiveHandle(status.username);
          }
        }
      },
      onChat: (ev) => {
        touchActiveInteractiveStreamerSession();
        setWsMessageCount((c) => c + 1);
        const handle = String(ev?.uniqueId || ev?.nickname || '').trim();
        const comment = String(ev?.comment || '').trim();
        if (!handle || !comment) return;
        handleIncomingEventRef.current({
          type: 'chat',
          username: handle,
          nickname: String(ev?.nickname || handle),
          avatarUrl: ev?.profilePictureUrl || undefined,
          comment,
        });
      },
      onLike: (ev) => {
        touchActiveInteractiveStreamerSession();
        const handle = String(ev?.uniqueId || ev?.nickname || 'viewer').trim();
        handleIncomingEventRef.current({
          type: 'like',
          username: handle,
          nickname: String(ev?.nickname || handle),
          avatarUrl: ev?.profilePictureUrl || undefined,
          likeCount: Number(ev?.likeCount || 1),
        });
      },
      onGift: (ev) => {
        touchActiveInteractiveStreamerSession();
        const handle = String(ev?.uniqueId || ev?.nickname || 'gifter').trim();
        handleIncomingEventRef.current({
          type: 'gift',
          username: handle,
          nickname: String(ev?.nickname || handle),
          avatarUrl: ev?.profilePictureUrl || undefined,
          giftName: String(ev?.giftName || 'Gift'),
          diamondCount: Number(ev?.diamondCount || 1),
          repeatCount: Math.max(1, Number(ev?.repeatCount || 1)),
        });
      },
    });
    return () => {
      detach();
    };
  }, [isOverlay]);

  // Global window.onTikTokChatMessage hook
  useEffect(() => {
    if (isOverlay) return;
    (window as any).onTikTokChatMessage = (payload: any) => {
      if (!payload || typeof payload !== 'object') return;
      const username = String(payload.username || payload.nickname || '').trim();
      const comment = String(payload.comment || '').trim();
      if (!username || !comment) return;
      handleIncomingEventRef.current({
        type: 'chat',
        username,
        nickname: String(payload.nickname || username),
        avatarUrl: payload.avatarUrl,
        comment,
      });
    };
    return () => {
      delete (window as any).onTikTokChatMessage;
    };
  }, [isOverlay]);

  // Built-in Democratic Bot Simulator
  const runSimulatedAction = useCallback(
    (action: 'consonant' | 'solve' | 'likes' | 'rose1' | 'rose5') => {
      const bot = pickRandomSimViewer();
      const cur = stateRef.current;

      if (action === 'likes') {
        handleIncomingEvent({
          type: 'like',
          username: bot.username,
          nickname: bot.nickname,
          avatarUrl: bot.avatarUrl,
          likeCount: 100,
        });
        return;
      }

      if (action === 'rose1' || action === 'rose5') {
        handleIncomingEvent({
          type: 'gift',
          username: bot.username,
          nickname: bot.nickname,
          avatarUrl: bot.avatarUrl,
          giftName: 'Rose',
          diamondCount: 1,
          repeatCount: action === 'rose5' ? 5 : 1,
        });
        return;
      }

      if (cur.phase !== 'PLAYING') return;

      if (action === 'solve') {
        handleIncomingEvent({
          type: 'chat',
          username: bot.username,
          nickname: bot.nickname,
          avatarUrl: bot.avatarUrl,
          comment: cur.currentPuzzle.phrase,
        });
        return;
      }

      const remaining = ALPHABET.filter((ch) => !cur.guessedLetters.has(ch));
      const inPuzzle = Array.from(
        getUniqueLettersInPhrase(cur.currentPuzzle.phrase)
      ).filter((ch) => !cur.guessedLetters.has(ch));

      // Occasionally rally behind a currently voted consonant to mimic crowd consensus
      const currentTallies = computeVoteTallies(cur.letterVotes).tallies;
      if (
        action === 'consonant' &&
        currentTallies.length > 0 &&
        Math.random() < 0.42
      ) {
        const rallyLetter =
          currentTallies[
            Math.min(currentTallies.length - 1, Math.floor(Math.random() * 2))
          ].letter;
        if (!cur.guessedLetters.has(rallyLetter) && !isVowel(rallyLetter)) {
          handleIncomingEvent({
            type: 'chat',
            username: bot.username,
            nickname: bot.nickname,
            avatarUrl: bot.avatarUrl,
            comment: rallyLetter,
          });
          return;
        }
      }

      const availCons = remaining.filter((ch) => !isVowel(ch));
      const inPuzzleCons = inPuzzle.filter((ch) => !isVowel(ch));
      const pool =
        inPuzzleCons.length > 0 && Math.random() < 0.72
          ? inPuzzleCons
          : availCons;
      if (pool.length === 0) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      handleIncomingEvent({
        type: 'chat',
        username: bot.username,
        nickname: bot.nickname,
        avatarUrl: bot.avatarUrl,
        comment: pick,
      });
    },
    [handleIncomingEvent]
  );

  useEffect(() => {
    if (!simRunning || isOverlay) return;
    const id = window.setInterval(() => {
      const cur = stateRef.current;
      if (cur.phase !== 'PLAYING' || cur.timerPaused) return;
      const allKeys = getAllRevealableKeys(cur.currentPuzzle.phrase);
      const pct =
        allKeys.length > 0 ? cur.revealedPositions.size / allKeys.length : 0;
      if (pct >= 0.62 && Math.random() < 0.25) {
        runSimulatedAction('solve');
      } else {
        runSimulatedAction('consonant');
      }
    }, 850);
    return () => window.clearInterval(id);
  }, [simRunning, isOverlay, runSimulatedAction]);

  // Direct TikTok LIVE Bridge Connect/Disconnect Handlers
  const handleConnectLive = useCallback(() => {
    const clean = liveHandle.trim().replace(/^@+/, '');
    if (!clean) {
      setLiveError('Enter your TikTok @handle first.');
      return;
    }
    setLiveError(null);
    setIsLiveConnecting(true);
    triggerResilientConnect(
      null,
      {
        username: clean,
        sessionId: liveSessionId,
        gameId: 'grandwheelint',
      },
      () => {
        setIsLiveConnecting(false);
      }
    );
  }, [liveHandle, liveSessionId]);

  const handleDisconnectLive = useCallback(() => {
    setIsLiveConnecting(false);
    setIsLiveConnected(false);
    setLiveError(null);
    void liveChatBridge.disconnectStream('grandwheelint', liveSessionId);
  }, [liveSessionId]);

  const handleForceReconnectLive = useCallback(() => {
    const clean = liveHandle.trim().replace(/^@+/, '');
    if (!clean) return;
    setLiveError(null);
    setIsLiveConnecting(true);
    forceReconnectBridge(
      null,
      {
        username: clean,
        sessionId: liveSessionId,
        gameId: 'grandwheelint',
      },
      () => {
        setIsLiveConnecting(false);
      }
    );
  }, [liveHandle, liveSessionId]);

  // Local TikFinity WebSocket Bridge Handlers
  const handleDisconnectWs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsStatus('DISCONNECTED');
    setWsError(null);
  }, []);

  const handleConnectWs = useCallback(() => {
    const trimmed = wsUrl.trim();
    if (!/^wss?:\/\/.+/.test(trimmed)) {
      setWsError('URL must start with ws:// or wss://');
      return;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsError(null);
    setWsStatus('CONNECTING');
    try {
      const socket = new WebSocket(trimmed);
      wsRef.current = socket;
      socket.onopen = () => {
        setWsStatus('CONNECTED');
        setWsError(null);
      };
      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        const parsed = parseIncomingTikFinityMessage(event.data);
        if (parsed) {
          if (parsed.username) {
            captureLiveTikTokPlayerAvatar(parsed.username, parsed.avatarUrl);
          }
          setWsMessageCount((c) => c + 1);
          handleIncomingEventRef.current(parsed);
        }
      };
      socket.onerror = () => {
        setWsError('Unable to reach local TikFinity / TikTok-Live-Connector bridge.');
        setWsStatus('ERROR');
      };
      socket.onclose = () => {
        setWsStatus((prev) => (prev === 'ERROR' ? 'ERROR' : 'DISCONNECTED'));
        if (wsRef.current === socket) {
          wsRef.current = null;
        }
      };
    } catch {
      setWsError('Failed to open WebSocket connection.');
      setWsStatus('ERROR');
    }
  }, [wsUrl]);

  // Build Overlay Snapshot & Sync with /overlay Browser Source
  const localOverlaySnapshot = useMemo<GwIntOverlaySnapshot>(() => {
    return {
      puzzleSeq,
      category: currentPuzzle.category,
      phrase: currentPuzzle.phrase,
      revealedPositions: Array.from(revealedPositions),
      highlightedPositions: Array.from(highlightedPositions),
      guessedLetters: Array.from(guessedLetters),
      phase,
      voteTimeRemaining,
      voteDurationSec: settings.voteDurationSec,
      timerPaused,
      totalVotes: voteSummary.totalVotes,
      topVotedLetters: voteSummary.tallies.slice(0, 6),
      recentVotes,
      voteResultPopup,
      bannerText,
      bannerTone,
      lastActionViewer,
      winner,
      topViewers: sortedViewers.slice(0, 10).map((v) => ({
        key: v.key,
        username: v.username,
        nickname: v.nickname,
        avatarUrl: v.avatarUrl,
        roundBank: v.roundBank,
        totalBank: v.totalBank,
        roundsWon: v.roundsWon,
        lettersFound: v.lettersFound,
      })),
      hofTop3: hofEntries.slice(0, 3),
      hofTop10: hofEntries.slice(0, 10),
      leaderboardPopupPage,
      recentFeed: chatFeed.slice(0, 4),
      likeProgress,
      likeGoal: settings.likeGoalForFreeLetter,
      roseProgress,
      roseSingleGoal: settings.roseSingleGoal,
      roseCumulativeGoal: settings.roseCumulativeGoal,
      remainingVowelsCount,
      autoMode: settings.autoMode,
      autoNextCountdown,
      freeVowelsInChat: settings.freeVowelsInChat,
      isLiveConnected,
      liveHandle,
      darkMode,
    };
  }, [
    puzzleSeq,
    currentPuzzle,
    revealedPositions,
    highlightedPositions,
    guessedLetters,
    phase,
    voteTimeRemaining,
    settings.voteDurationSec,
    timerPaused,
    voteSummary,
    recentVotes,
    voteResultPopup,
    bannerText,
    bannerTone,
    lastActionViewer,
    winner,
    sortedViewers,
    hofEntries,
    leaderboardPopupPage,
    chatFeed,
    likeProgress,
    settings.likeGoalForFreeLetter,
    roseProgress,
    settings.roseSingleGoal,
    settings.roseCumulativeGoal,
    remainingVowelsCount,
    settings.autoMode,
    settings.freeVowelsInChat,
    autoNextCountdown,
    isLiveConnected,
    liveHandle,
    darkMode,
  ]);

  useOverlaySync<GwIntOverlaySnapshot>({
    gameId: 'grandwheelint',
    streamer:
      overlayConfig.streamer ||
      liveHandle ||
      activeStreamerSession?.username ||
      '',
    channel: overlayConfig.channel,
    isOverlay,
    localState: isOverlay ? null : localOverlaySnapshot,
    onSyncedState: (incoming) => {
      if (!incoming) return;
      setSyncedSnapshot(incoming);
    },
  });

  // Render Pure Transparent/Dark 9:16 Overlay when in LIVE Studio Overlay Mode
  if (isOverlay) {
    return (
      <OverlayStage
        snapshot={syncedSnapshot || localOverlaySnapshot}
        isTransparent={overlayConfig.bg === 'transparent'}
      />
    );
  }

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.unlock();
    }
  };

  const handleLoadCustomPuzzle = (category: string, phrase: string) => {
    const customItem: PuzzleItem = {
      id: `custom_${Date.now()}`,
      category,
      phrase,
    };
    setCustomModalOpen(false);
    startRoundWithPuzzle(
      customItem,
      puzzleSeq + 1,
      `Host Custom Puzzle Loaded · ${category}! Vote a letter or solve!`
    );
  };

  const handleQuickChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickChatInput.trim();
    if (!text) return;
    const bot = pickRandomSimViewer();
    handleIncomingEvent({
      type: 'chat',
      username: bot.username,
      nickname: bot.nickname,
      avatarUrl: bot.avatarUrl,
      comment: text,
    });
    setQuickChatInput('');
  };

  const totalDur = Math.max(1, settings.voteDurationSec || 20);
  const timePct = Math.max(0, Math.min(100, (voteTimeRemaining / totalDur) * 100));
  const isLowTime = phase === 'PLAYING' && voteTimeRemaining <= 3;
  const isMidTime = phase === 'PLAYING' && voteTimeRemaining <= 5 && !isLowTime;
  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - timePct / 100);
  const mobileRingRadius = 48;
  const mobileRingCircumference = 2 * Math.PI * mobileRingRadius;
  const mobileRingOffset = mobileRingCircumference * (1 - timePct / 100);
  const ringColor = isLowTime ? '#FB7185' : isMidTime ? '#FBBF24' : '#F6C915';

  const memberLabel = currentUser ? getCleanDisplayName(currentUser) : 'Sign In';
  const isRoundEnded = phase === 'ROUND_WON';

  return (
    <main
      className={`grandwheel-root min-h-dvh md:min-h-[calc(100dvh-46px)] w-full flex flex-col transition-colors ${
        darkMode
          ? 'bg-[#12031E] text-[#FAF7FF]'
          : 'bg-[#F5EFFC] text-[#220636]'
      }`}
    >
      <ConfettiOverlay active={phase === 'ROUND_WON'} />

      {/* Host Studio Top Header (Desktop / Tablet only — moved to Mobile Menu Drawer on < 768px) */}
      <header
        data-mobile-header-custom="true"
        className={`hidden md:flex sticky top-0 z-30 w-full backdrop-blur-md border-b px-2.5 sm:px-4 py-1.5 flex-wrap items-center justify-between gap-2 ${
          darkMode
            ? 'bg-[#160524]/95 border-[#F6C915]/25'
            : 'bg-white/95 border-[#DFCEEE]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/interactive-games"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors shrink-0 ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Interactive Games</span>
            <span className="sm:hidden">Back</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/40 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <h1 className="font-gw-display text-sm sm:text-base font-bold tracking-[0.1em] uppercase truncate">
                GRAND WHEEL{' '}
                <span className="text-emerald-500 dark:text-emerald-400">LIVE</span>
              </h1>
              <p
                className={`text-[10px] font-semibold tracking-wider uppercase truncate hidden sm:block ${
                  darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
                }`}
              >
                {PUZZLE_BANK.length} Puzzles · {PUZZLE_CATEGORIES.length} Categories · Democratic Letter Vote
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({ ...prev, autoMode: !prev.autoMode }))
            }
            title="Toggle Hands-Free Automatic Mode (auto-hints on 0 votes, auto-advances)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-all ${
              settings.autoMode
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-700 dark:text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/35 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <Zap
              className={`w-3.5 h-3.5 ${
                settings.autoMode ? 'fill-emerald-400 text-emerald-400 animate-pulse' : ''
              }`}
            />
            <span>{settings.autoMode ? 'Auto: ON' : 'Auto Mode'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
              isLiveConnected
                ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-600 dark:text-emerald-300'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/35 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${isLiveConnected ? 'animate-pulse' : ''}`}
            />
            <span className="hidden md:inline">
              {isLiveConnected && liveHandle ? `@${liveHandle}` : 'Connect TikTok LIVE'}
            </span>
            <span className="md:hidden">{isLiveConnected ? 'LIVE' : 'TikTok'}</span>
          </button>

          <LiveOverlayButton
            gameTitle="Grand Wheel Live"
            gameSlug="grandwheel"
            streamerHandle={liveHandle || activeStreamerSession?.username || ''}
            recommendedSize="715 × 760 or 1430 × 1520"
            label="LIVE Overlay"
          />

          <button
            type="button"
            onClick={() =>
              setLeaderboardPopupPage((prev) => (prev ? null : 'session'))
            }
            title="Pop up Top 10 Session & All-Time Leaderboard over the main board"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-all ${
              leaderboardPopupPage
                ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830] shadow-[0_0_14px_rgba(246,201,21,0.45)]'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/45 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Leaderboard</span>
          </button>

          <DailyStreakBadge
            streak={dailyStreak.streak}
            solvedToday={dailyStreak.solvedToday}
            variant={darkMode ? 'amber-dark' : 'amber-light'}
            compact
          />

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer max-w-[130px] ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-white'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#220636]'
            }`}
          >
            <UserProfileIcon user={currentUser} className="w-4 h-4 text-[#F6C915] shrink-0" />
            <span className="truncate hidden sm:inline">{memberLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] text-xs font-extrabold cursor-pointer shadow"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Host Controls</span>
          </button>
        </div>
      </header>

      {/* Mobile Portrait Broadcast Stage (< 768px) — strictly fits on one screen (100dvh) */}
      <section
        aria-label="Grand Wheel Live Mobile Stage"
        className="md:hidden w-full h-dvh min-h-[540px] max-h-dvh flex flex-col bg-[#11021C] px-1.5 pt-[max(0.25rem,env(safe-area-inset-top))] pb-1.5 text-white overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 24%, rgba(96, 22, 152, 0.52) 0%, rgba(28, 5, 48, 0.95) 58%, #10021B 100%)',
        }}
      >
        <div className="relative flex-1 min-h-0 w-full rounded-2xl border border-[#F6C915]/35 bg-gradient-to-b from-[#23063B]/95 via-[#170428]/96 to-[#10021C]/98 px-1.5 pt-1.5 pb-1.5 flex flex-col gap-1.5 overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.68)]">
          {/* Centered Missing Piece 3D Emblem Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 overflow-hidden"
          >
            <img
              src="/assets/aistudio/3d_logo_944e5372.png"
              alt=""
              className="w-[74%] max-w-[300px] object-contain opacity-[0.16]"
            />
          </div>

          {/* 0. Slim Inline Mobile Header Bar (keeps Menu cleanly above the board so long answers never get covered) */}
          <div className="relative z-10 shrink-0 flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-5 h-5 rounded-md object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/45 shrink-0"
              />
              <span className="font-gw-display text-xs font-bold tracking-[0.12em] uppercase text-[#FFE47A] truncate">
                GRAND WHEEL <span className="text-emerald-400">LIVE</span>
              </span>
              {isLiveConnected && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-extrabold uppercase text-emerald-300 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="relative inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#160524]/85 border border-[#F6C915]/50 text-[#FFE47A] shadow-sm cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <Menu className="w-4 h-4" />
              {(isLiveConnected || settings.autoMode) && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-[#160524]" />
              )}
            </button>
          </div>

          {/* 1. Maximized Full-Bleed Puzzle Board (no blank squares — letter tiles expand to fill all available space) */}
          <div className="relative z-10 flex-1 min-h-[165px] w-full flex flex-col">
            <PuzzleBoard
              grid={puzzleLayout.grid}
              category={currentPuzzle.category}
              revealedPositions={revealedPositions}
              highlightedPositions={highlightedPositions}
              puzzleKey={`${puzzleSeq}-${currentPuzzle.id}`}
              compact
              darkMode
              darkTiles
              expandTiles
              fillHeight
            />
            <div className="shrink-0 flex justify-center -mt-1">
              <div className="px-4 py-0.5 rounded-b-lg bg-[#1A042C] border-x border-b border-[#F6C915]/55 font-gw-display text-[11px] sm:text-xs font-bold tracking-[0.16em] uppercase text-[#FFE47A] shadow-md max-w-[85%] truncate">
                {currentPuzzle.category}
              </div>
            </div>
          </div>

          {/* 2. Live Vote / Status Banner Pill */}
          <div className="relative z-10 shrink-0">
            <VoteTickerPill
              phase={phase}
              recentVotes={recentVotes}
              totalVotes={voteSummary.totalVotes}
              leadingVote={leadingVote}
              voteResultPopup={voteResultPopup}
              bannerText={bannerText}
              bannerTone={bannerTone}
              lastActionViewer={lastActionViewer}
              darkMode
              compact
            />
          </div>

          {/* 3. Side-by-Side Circular Vote Timer & Top Letter Votes Panel (compact so board gets maximum space) */}
          <div className="relative z-10 shrink-0 grid grid-cols-12 items-center gap-2">
            {/* Circular Countdown Clock (tap to pause/resume) */}
            <div className="col-span-5 flex items-center justify-center">
              <button
                type="button"
                disabled={isRoundEnded}
                onClick={() => setTimerPaused((p) => !p)}
                aria-label={timerPaused ? 'Resume vote timer' : 'Pause vote timer'}
                className="relative flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] disabled:cursor-default"
              >
                <svg
                  viewBox="0 0 118 118"
                  className="w-[88px] h-[88px] min-[390px]:w-[98px] min-[390px]:h-[98px] drop-shadow-[0_0_18px_rgba(246,201,21,0.2)]"
                >
                  <circle
                    cx="59"
                    cy="59"
                    r="55"
                    fill="rgba(22, 5, 36, 0.8)"
                    stroke="rgba(246, 201, 21, 0.28)"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx="59"
                    cy="59"
                    r={mobileRingRadius}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="59"
                    cy="59"
                    r={mobileRingRadius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={mobileRingCircumference}
                    strokeDashoffset={mobileRingOffset}
                    transform="rotate(-90 59 59)"
                    className="transition-[stroke-dashoffset,stroke] duration-500 ease-linear"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#C8B2DE]">
                    {timerPaused ? (
                      <>
                        <Pause className="w-2.5 h-2.5 text-amber-300" /> PAUSE
                      </>
                    ) : (
                      <>
                        <Timer className="w-2.5 h-2.5 text-[#F6C915]" /> VOTE
                      </>
                    )}
                  </span>
                  <span
                    className={`font-gw-display text-[1.7rem] min-[390px]:text-[1.9rem] font-bold leading-none mt-0.5 tabular-nums ${
                      isLowTime
                        ? 'text-rose-400 animate-pulse'
                        : isMidTime
                        ? 'text-amber-300'
                        : 'text-[#FFE47A]'
                    }`}
                  >
                    {Math.max(0, Math.ceil(voteTimeRemaining))}s
                  </span>
                  <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-400">
                    {leadingVote ? `TOP: ${leadingVote.letter}` : 'VOTE B–Z'}
                  </span>
                </div>
              </button>
            </div>

            {/* Top Letter Votes Box */}
            <div className="col-span-7 min-h-[88px] max-h-[106px] rounded-2xl bg-[#130321]/90 border border-[#F6C915]/25 px-2.5 py-1.5 flex flex-col justify-between shadow-lg overflow-hidden">
              <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                <span className="inline-flex items-center gap-1 text-[#FFE47A] truncate">
                  <Vote className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="truncate">Top Letter Votes</span>
                </span>
                <span className="text-emerald-400 tabular-nums shrink-0">
                  {voteSummary.totalVotes}{' '}
                  {voteSummary.totalVotes === 1 ? 'VOTE' : 'VOTES'}
                </span>
              </div>

              {voteSummary.tallies.length > 0 ? (
                <div className="space-y-1 my-auto pt-0.5">
                  {voteSummary.tallies.slice(0, 3).map((item, idx) => (
                    <div key={item.letter} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10.5px] font-extrabold leading-none">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center font-gw-display text-[11px] font-bold ${
                              idx === 0
                                ? 'bg-[#F6C915] text-[#1D0830]'
                                : 'bg-[#340A54] text-[#FFE47A] border border-[#F6C915]/35'
                            }`}
                          >
                            {item.letter}
                          </span>
                          <span className="text-white/90">
                            {idx === 0 ? 'Leading' : `#${idx + 1}`}
                          </span>
                        </span>
                        <span className="text-[#FFE47A] tabular-nums">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            idx === 0
                              ? 'bg-gradient-to-r from-[#F6C915] to-emerald-400'
                              : 'bg-[#9333EA]'
                          }`}
                          style={{ width: `${Math.max(8, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-1 space-y-0.5">
                  <p className="text-[11px] font-semibold text-[#B39AC9]">
                    Waiting for chat votes...
                  </p>
                  <p className="text-[11px] font-extrabold text-[#FFE47A]">
                    Most popular letter wins!
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 4. Alternating Likes (Free Letter) & Roses (Random Vowel) Bar */}
          <GoalSwitchBar
            likeProgress={likeProgress}
            likeGoal={settings.likeGoalForFreeLetter}
            roseProgress={roseProgress}
            roseSingleGoal={settings.roseSingleGoal}
            roseCumulativeGoal={settings.roseCumulativeGoal}
            remainingVowelsCount={remainingVowelsCount}
            pulseMode={goalPulse.mode}
            pulseSeq={goalPulse.seq}
            darkMode
            compact
            interactive
          />

          {/* 5. Compact 13x2 Interactive A-Z Letter Board (A-M / N-Z) */}
          <div className="relative z-10 shrink-0 p-1.5 rounded-xl bg-[#140322]/92 border border-[#F6C915]/25">
            <div className="grid grid-cols-13 gap-1">
              {ALPHABET.map((letter) => {
                const used = guessedLetters.has(letter);
                const vowel = isVowel(letter);
                const votes = voteCountByLetter[letter] || 0;
                const isTop = leadingVote?.letter === letter && votes > 0;
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={used || isRoundEnded}
                    title={
                      vowel
                        ? `Vowel (${letter}) — 🌹 ${settings.roseSingleGoal} Roses (1 person) or ${settings.roseCumulativeGoal} Total · Host tap to reveal`
                        : `Consonant (${letter}) — Chat vote or Host tap`
                    }
                    onClick={() => {
                      setLetterVotes((prev) => {
                        const next: Record<string, GwIntVoteEntry> = {};
                        for (const [k, v] of Object.entries(prev)) {
                          if (v.letter !== letter) next[k] = v;
                        }
                        return next;
                      });
                      revealLetterOnBoard(letter, [], { isHost: true });
                    }}
                    className={`relative h-8 min-[390px]:h-9 rounded-md font-gw-display text-[12px] min-[390px]:text-[13px] font-bold flex items-center justify-center transition-all cursor-pointer active:scale-95 disabled:cursor-default ${
                      used
                        ? 'bg-[#1A082A]/70 text-white/25 line-through border border-white/5'
                        : isTop
                        ? 'bg-[#F6C915] text-[#1D0830] border border-white shadow-[0_0_8px_rgba(246,201,21,0.75)]'
                        : votes > 0
                        ? 'bg-emerald-500/30 text-emerald-100 border border-emerald-400/75'
                        : vowel
                        ? 'bg-rose-950/75 text-rose-200 border border-rose-400/65'
                        : 'bg-[#260740] text-white border border-[#F6C915]/35'
                    }`}
                  >
                    {letter}
                    {!used && votes > 0 && (
                      <span
                        className={`absolute -top-1.5 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full text-[9px] font-sans font-black flex items-center justify-center shadow ${
                          isTop
                            ? 'bg-emerald-500 text-white'
                            : 'bg-[#F6C915] text-[#1D0830]'
                        }`}
                      >
                        {votes}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Centered Top 10 Leaderboard Pop-Up over Mobile Main Board */}
          <LeaderboardPopupModal
            page={leaderboardPopupPage}
            sessionPlayers={sortedViewers}
            allTimePlayers={hofEntries}
            compact
            onChangePage={setLeaderboardPopupPage}
            onClose={() => setLeaderboardPopupPage(null)}
          />
        </div>
      </section>

      {/* Main Responsive Studio Stage (on mobile, sits cleanly below the 1-screen main game: Hint/Host Bar + Live Standings + Chat) */}
      <div className="flex-1 w-full max-w-[1600px] mx-auto px-2 sm:px-3 py-1.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Compact Mobile Quick Host Bar — moved below the one-screen game stage, right above Live Standings */}
        <div className="md:hidden grid grid-cols-5 gap-1.5">
          <button
            type="button"
            disabled={isRoundEnded}
            onClick={() => revealBonusLetter('Host Hint')}
            className="min-h-[40px] px-1.5 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" /> Hint
          </button>
          <button
            type="button"
            disabled={isRoundEnded || voteSummary.totalVotes === 0}
            onClick={resolveLetterVote}
            className="min-h-[40px] px-1.5 py-1.5 rounded-xl bg-[#2B0944] border border-[#F6C915]/40 text-[#FFE47A] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
          >
            <Check className="w-3.5 h-3.5 shrink-0" /> Lock
          </button>
          <button
            type="button"
            disabled={isRoundEnded}
            onClick={() => finishRound('host', 'Host', undefined, 'host_reveal')}
            className="min-h-[40px] px-1.5 py-1.5 rounded-xl bg-sky-950/65 border border-sky-400/35 text-sky-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" /> Reveal
          </button>
          <button
            type="button"
            onClick={() =>
              setLeaderboardPopupPage((prev) => (prev ? null : 'session'))
            }
            className={`min-h-[40px] px-1.5 py-1.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              leaderboardPopupPage
                ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830]'
                : 'bg-[#2B0944] border-[#F6C915]/45 text-[#FFE47A]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" /> Top 10
          </button>
          <button
            type="button"
            onClick={advanceToNextPuzzle}
            className="min-h-[40px] px-1.5 py-1.5 rounded-xl bg-[#2B0944] border border-white/20 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 shrink-0" /> Next
          </button>
        </div>

        {/* LEFT / CENTER STAGE (9 cols on desktop; hidden on mobile since dedicated portrait broadcast stage renders above) */}
        <div className="relative hidden md:flex lg:col-span-9 flex-col gap-2 min-w-0">
          {/* 1. Maximized Expanded Studio Puzzle Board (no blank squares — letter tiles fill full board space) */}
          <div className="flex-1 min-h-[280px] lg:min-h-[340px] flex flex-col">
            <PuzzleBoard
              grid={puzzleLayout.grid}
              category={currentPuzzle.category}
              revealedPositions={revealedPositions}
              highlightedPositions={highlightedPositions}
              puzzleKey={`${puzzleSeq}-${currentPuzzle.id}`}
              darkMode={darkMode}
              large
              expandTiles
              fillHeight
            />
          </div>

          {/* 2. Live Scrolling Votes Pill, Most-Voted Right Pill & Vote Result Pop-Up + Likes Goal */}
          <div className="space-y-1.5">
            <VoteTickerPill
              phase={phase}
              recentVotes={recentVotes}
              totalVotes={voteSummary.totalVotes}
              leadingVote={leadingVote}
              voteResultPopup={voteResultPopup}
              bannerText={bannerText}
              bannerTone={bannerTone}
              lastActionViewer={lastActionViewer}
              darkMode={darkMode}
            />

            {/* Alternating Likes (Free Letter) & Roses (Random Vowel) Bar */}
            <GoalSwitchBar
              likeProgress={likeProgress}
              likeGoal={settings.likeGoalForFreeLetter}
              roseProgress={roseProgress}
              roseSingleGoal={settings.roseSingleGoal}
              roseCumulativeGoal={settings.roseCumulativeGoal}
              remainingVowelsCount={remainingVowelsCount}
              pulseMode={goalPulse.mode}
              pulseSeq={goalPulse.seq}
              darkMode={darkMode}
              interactive
            />
          </div>

          {/* 3. Compact Letter Vote Timer + Expanded Live A-Z Ballot & Quick Host Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
            {/* Compact Studio Letter Vote Timer + Live Ballot Column */}
            <div
              className={`md:col-span-4 rounded-2xl border p-2.5 flex flex-col justify-between gap-2 ${
                darkMode
                  ? 'bg-[#1A052C]/90 border-[#F6C915]/25'
                  : 'bg-white border-[#DFCEEE] shadow-sm'
              }`}
            >
              <div className="w-full flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider">
                <span className="inline-flex items-center gap-1 text-[#9A6E00] dark:text-[#FFE47A]">
                  <Timer className="w-3.5 h-3.5" /> Vote Timer
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                    timerPaused
                      ? 'bg-amber-500/20 text-amber-500 dark:text-amber-300'
                      : phase === 'PLAYING'
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                      : 'bg-purple-500/20 text-purple-500 dark:text-purple-300'
                  }`}
                >
                  {timerPaused
                    ? 'PAUSED'
                    : phase === 'PLAYING'
                    ? 'VOTING'
                    : 'SOLVED'}
                </span>
              </div>

              {/* Compact Timer Clock + Live Ballot Side-by-Side */}
              <div className="w-full flex items-center gap-2.5">
                <div className="relative flex items-center justify-center shrink-0">
                  <svg
                    width="84"
                    height="84"
                    viewBox="0 0 88 88"
                    className="drop-shadow-[0_0_14px_rgba(246,201,21,0.18)]"
                  >
                    <circle
                      cx="44"
                      cy="44"
                      r="40"
                      fill={darkMode ? '#140322' : '#FAF6FE'}
                      stroke={darkMode ? 'rgba(246, 201, 21, 0.25)' : '#DFCEEE'}
                      strokeWidth="1.5"
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke={darkMode ? 'rgba(255,255,255,0.1)' : '#E9DDF5'}
                      strokeWidth="6.5"
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      transform="rotate(-90 44 44)"
                      className="transition-[stroke-dashoffset,stroke] duration-500 ease-linear"
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span
                      className={`font-gw-display text-2xl font-bold leading-none tabular-nums ${
                        isLowTime
                          ? 'text-rose-500 dark:text-rose-400 animate-pulse'
                          : isMidTime
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-[#2B0944] dark:text-[#FFE47A]'
                      }`}
                    >
                      {Math.max(0, Math.ceil(voteTimeRemaining))}s
                    </span>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider mt-0.5 ${
                        leadingVote
                          ? 'text-emerald-600 dark:text-emerald-300'
                          : darkMode
                          ? 'text-[#C8B2DE]'
                          : 'text-[#6B4A8A]'
                      }`}
                    >
                      {leadingVote
                        ? `"${leadingVote.letter}" (${leadingVote.count})`
                        : `of ${settings.voteDurationSec}s`}
                    </span>
                  </div>
                </div>

                {/* Live Top-Voted Letters Ballot */}
                <div
                  className={`flex-1 min-w-0 rounded-xl border p-2 space-y-1 ${
                    darkMode
                      ? 'bg-[#130320] border-[#F6C915]/20'
                      : 'bg-[#FAF6FE] border-[#E3D4F4]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[9px] font-extrabold uppercase tracking-wider">
                    <span className="inline-flex items-center gap-1 text-[#9A6E00] dark:text-[#FFE47A]">
                      <Vote className="w-3 h-3 text-emerald-500" /> Ballot
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-300 tabular-nums">
                      {voteSummary.totalVotes}{' '}
                      {voteSummary.totalVotes === 1 ? 'vote' : 'votes'}
                    </span>
                  </div>

                  {voteSummary.tallies.length > 0 ? (
                    <div className="space-y-1">
                      {voteSummary.tallies.slice(0, 3).map((item, idx) => (
                        <div key={item.letter} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="inline-flex items-center gap-1">
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center font-gw-display text-[11px] font-bold ${
                                  idx === 0
                                    ? 'bg-[#F6C915] text-[#1D0830]'
                                    : darkMode
                                    ? 'bg-[#340A54] text-[#FFE47A]'
                                    : 'bg-[#EADBF9] text-[#3B0F5E]'
                                }`}
                              >
                                {item.letter}
                              </span>
                              <span className="truncate">
                                {idx === 0 ? 'Top' : `#${idx + 1}`}
                              </span>
                            </span>
                            <span className="tabular-nums font-extrabold">
                              {item.count} ({item.pct}%)
                            </span>
                          </div>
                          <div className="h-1 w-full rounded-full bg-black/15 dark:bg-black/50 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                idx === 0
                                  ? 'bg-gradient-to-r from-[#F6C915] to-emerald-400'
                                  : 'bg-purple-500'
                              }`}
                              style={{ width: `${Math.max(8, item.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p
                      className={`text-[10px] font-semibold text-center py-2.5 ${
                        darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'
                      }`}
                    >
                      Waiting for chat votes…
                    </p>
                  )}
                </div>
              </div>

              {/* Timer Controls */}
              <div className="w-full grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={isRoundEnded}
                  onClick={() => setTimerPaused((p) => !p)}
                  className="py-1.5 px-1.5 rounded-lg bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] hover:brightness-105 disabled:opacity-45 text-[#1D0830] text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer shadow"
                >
                  {timerPaused ? (
                    <>
                      <Play className="w-3 h-3" /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="w-3 h-3" /> Pause
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isRoundEnded || voteSummary.totalVotes === 0}
                  onClick={resolveLetterVote}
                  className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 ${
                    darkMode
                      ? 'bg-emerald-950/70 hover:bg-emerald-900/80 border-emerald-400/45 text-emerald-200'
                      : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                  }`}
                  title="Tally and reveal the leading voted letter now"
                >
                  <Check className="w-3 h-3" /> Lock
                </button>
                <button
                  type="button"
                  disabled={isRoundEnded}
                  onClick={() => {
                    setLetterVotes({});
                    setVoteTimeRemaining(settings.voteDurationSec);
                  }}
                  className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 ${
                    darkMode
                      ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-white/20 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  }`}
                  title="Reset Vote Timer & Clear Votes"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            {/* Interactive Letter Ballot Keyboard & Host Controls Column */}
            <div
              className={`md:col-span-8 rounded-2xl border p-2.5 flex flex-col gap-2 justify-between ${
                darkMode
                  ? 'bg-[#1A052C]/90 border-[#F6C915]/25'
                  : 'bg-white border-[#DFCEEE] shadow-sm'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A6E00] dark:text-[#FFE47A]">
                    Live Letter Ballot (Consonant Votes · Host Tap)
                  </span>
                  <span className="text-[10px] font-bold text-[#6B4A8A] dark:text-[#C8B2DE]">
                    🌹 Vowels = {settings.roseSingleGoal}/{settings.roseCumulativeGoal} Roses · Gold = Vote Consonants
                  </span>
                </div>

                <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5">
                  {ALPHABET.map((letter) => {
                    const used = guessedLetters.has(letter);
                    const vowel = isVowel(letter);
                    const votes = voteCountByLetter[letter] || 0;
                    const isTop = leadingVote?.letter === letter && votes > 0;
                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={used || isRoundEnded}
                        title={
                          vowel
                            ? `Vowel (${letter}) — 🌹 ${settings.roseSingleGoal} Roses (1 person) or ${settings.roseCumulativeGoal} Total · Host tap to reveal`
                            : `Consonant (${letter}) — Chat vote or Host tap`
                        }
                        onClick={() => {
                          setLetterVotes((prev) => {
                            const next: Record<string, GwIntVoteEntry> = {};
                            for (const [k, v] of Object.entries(prev)) {
                              if (v.letter !== letter) next[k] = v;
                            }
                            return next;
                          });
                          revealLetterOnBoard(letter, [], { isHost: true });
                        }}
                        className={`relative h-9 rounded-lg font-gw-display text-sm sm:text-base font-bold transition-all cursor-pointer disabled:cursor-default ${
                          used
                            ? darkMode
                              ? 'bg-black/40 text-white/20 line-through border border-white/5'
                              : 'bg-slate-100 text-slate-300 line-through border border-slate-200'
                            : isTop
                            ? 'bg-[#F6C915] text-[#1D0830] border-2 border-white shadow-[0_0_12px_rgba(246,201,21,0.6)]'
                            : votes > 0
                            ? darkMode
                              ? 'bg-emerald-600/35 hover:bg-emerald-600/50 text-emerald-100 border border-emerald-400/75'
                              : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border border-emerald-400'
                            : vowel
                            ? darkMode
                              ? 'bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-400/55'
                              : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300'
                            : darkMode
                            ? 'bg-[#340A54] hover:bg-[#491273] text-[#FFE47A] border border-[#F6C915]/40'
                            : 'bg-[#F4ECFC] hover:bg-[#EADBF9] text-[#3B0F5E] border border-[#C9AEE6]'
                        }`}
                      >
                        {letter}
                        {!used && vowel && (
                          <span
                            aria-hidden="true"
                            className="absolute -top-1 -right-1 text-[9px] leading-none pointer-events-none"
                          >
                            🌹
                          </span>
                        )}
                        {!used && votes > 0 && (
                          <span
                            className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-sans font-black flex items-center justify-center shadow ${
                              isTop
                                ? 'bg-emerald-500 text-white'
                                : 'bg-[#F6C915] text-[#1D0830]'
                            }`}
                          >
                            {votes}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Host Action Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => revealBonusLetter('Host Hint')}
                  disabled={isRoundEnded}
                  className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 transition-colors ${
                    darkMode
                      ? 'bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-400/40 text-emerald-200'
                      : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" /> Free Letter
                </button>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(true)}
                  className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    darkMode
                      ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/35 text-[#FFE47A]'
                      : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Custom
                </button>
                <button
                  type="button"
                  onClick={() => finishRound('host', 'Host', undefined, 'host_reveal')}
                  disabled={isRoundEnded}
                  className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 transition-colors ${
                    darkMode
                      ? 'bg-sky-950/50 hover:bg-sky-900/60 border-sky-400/35 text-sky-200'
                      : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-800'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Reveal
                </button>
                <button
                  type="button"
                  onClick={advanceToNextPuzzle}
                  className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    darkMode
                      ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-white/20 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  }`}
                >
                  <SkipForward className="w-3.5 h-3.5" /> Next
                </button>
              </div>

              {/* Chat Command Guide Footer */}
              <div
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-center border ${
                  darkMode
                    ? 'bg-[#12031E] border-[#F6C915]/25 text-[#D8C5EC]'
                    : 'bg-[#FAF6FE] border-[#E3D4F4] text-[#4C266D]'
                }`}
              >
                TikTok Chat: Vote a <strong className="text-[#F6C915]">CONSONANT</strong> ·{' '}
                <strong className="text-rose-400">
                  🌹 {settings.roseSingleGoal} Roses (1 person) or {settings.roseCumulativeGoal} Total = Random Vowel
                </strong>{' '}
                · Type <strong className="text-emerald-500">FULL PHRASE</strong> to solve!
              </div>
            </div>
          </div>

          {/* Centered Top 10 Leaderboard Pop-Up over Desktop Main Board */}
          <LeaderboardPopupModal
            page={leaderboardPopupPage}
            sessionPlayers={sortedViewers}
            allTimePlayers={hofEntries}
            onChangePage={setLeaderboardPopupPage}
            onClose={() => setLeaderboardPopupPage(null)}
          />
        </div>

        {/* RIGHT SIDEBAR: LEADERBOARD & LIVE CHAT FEED (3 cols on desktop) */}
        <div className="lg:col-span-3 flex flex-col gap-2.5 min-w-0">
          {/* Puzzle Solved Card */}
          {isRoundEnded && winner && (
            <div className="rounded-2xl p-[2px] gw-gold-bezel shadow-xl">
              <div className="rounded-[14px] bg-gradient-to-b from-[#2E0B4A] to-[#160524] p-3 text-center space-y-2 text-white">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border bg-emerald-500/20 border-emerald-400/50 text-emerald-300">
                  <Sparkles className="w-3 h-3" />{' '}
                  {winner.solvers && winner.solvers.length > 1
                    ? `${winner.solvers.length} Winners (4s)!`
                    : 'Puzzle Solved!'}
                </div>

                {winner.solvers && winner.solvers.length > 1 ? (
                  <div className="flex flex-wrap items-center justify-center gap-2 max-h-[140px] overflow-y-auto py-0.5">
                    {winner.solvers.map((solver) => (
                      <div
                        key={solver.username}
                        className="flex flex-col items-center gap-0.5 min-w-[68px] max-w-[90px] bg-black/30 rounded-xl px-2 py-1.5 border border-[#F6C915]/35"
                      >
                        <DecoratedAvatar
                          src={solver.avatarUrl}
                          handle={solver.username}
                          displayName={solver.nickname}
                          alt={solver.nickname}
                          sizeClass="w-9 h-9"
                          borderClass="border-2 border-[#F6C915]"
                          fallbackClass="bg-[#3B105E] text-[#FFE47A] text-xs font-extrabold"
                          hatScale={1.08}
                        />
                        <span className="text-[11px] font-bold truncate max-w-full">
                          {solver.nickname}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2.5">
                    {!winner.isHostReveal && (
                      <DecoratedAvatar
                        src={winner.avatarUrl}
                        handle={winner.username}
                        displayName={winner.nickname}
                        alt={winner.nickname}
                        sizeClass="w-11 h-11"
                        borderClass="border-2 border-[#F6C915]"
                        fallbackClass="bg-[#3B105E] text-[#FFE47A] text-base font-extrabold"
                        hatScale={1.08}
                      />
                    )}
                    <div className="text-left min-w-0">
                      <div className="font-gw-display text-base font-bold leading-tight truncate">
                        {winner.nickname}
                      </div>
                      {winner.prize > 0 && (
                        <div className="text-[11px] font-extrabold text-[#FFE47A]">
                          +£{winner.prize.toLocaleString()} · {winner.totalWins} Wins
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="font-gw-display text-sm font-bold tracking-wider text-[#FFE47A] bg-black/35 rounded-lg py-1.5 px-2 border border-[#F6C915]/30">
                  {winner.phrase}
                </div>
                <button
                  type="button"
                  onClick={advanceToNextPuzzle}
                  className="w-full py-1.5 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] text-xs font-extrabold uppercase tracking-wider cursor-pointer shadow"
                >
                  {autoNextCountdown !== null
                    ? `Next Puzzle (${autoNextCountdown}s) →`
                    : 'Next Puzzle →'}
                </button>
              </div>
            </div>
          )}

          {/* 1. Viewer Leaderboard / Hall of Fame Panel */}
          <div
            className={`rounded-2xl border p-3.5 space-y-2.5 ${
              darkMode
                ? 'bg-[#1A052C]/90 border-[#F6C915]/25'
                : 'bg-white border-[#DFCEEE] shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Trophy className="w-4 h-4 text-[#F6C915] shrink-0" />
                <h2 className="font-gw-display text-sm font-bold uppercase tracking-wider truncate">
                  {leaderboardTab === 'session'
                    ? 'Live Standings'
                    : 'Hall of Fame'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLeaderboardPopupPage((prev) => (prev ? null : 'session'))
                  }
                  title="Pop up Top 10 Leaderboard over the main board"
                  className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                    leaderboardPopupPage
                      ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830]'
                      : darkMode
                      ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/40 text-[#FFE47A]'
                      : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  Pop Up
                </button>
                <div className="flex rounded-lg overflow-hidden border border-[#F6C915]/30 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setLeaderboardTab('session')}
                    className={`px-2 py-1 cursor-pointer ${
                      leaderboardTab === 'session'
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : darkMode
                        ? 'bg-[#2B0944] text-[#D8C5EC]'
                        : 'bg-[#F4ECFC] text-[#4C266D]'
                    }`}
                  >
                    Session
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeaderboardTab('hof')}
                    className={`px-2 py-1 cursor-pointer ${
                      leaderboardTab === 'hof'
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : darkMode
                        ? 'bg-[#2B0944] text-[#D8C5EC]'
                        : 'bg-[#F4ECFC] text-[#4C266D]'
                    }`}
                  >
                    HOF
                  </button>
                </div>
              </div>
            </div>

            {leaderboardTab === 'session' ? (
              sortedViewers.length === 0 ? (
                <p
                  className={`text-xs py-4 text-center ${
                    darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'
                  }`}
                >
                  No winning votes yet. Connect TikTok LIVE or press Auto-Bots below!
                </p>
              ) : (
                <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                  {sortedViewers.slice(0, 8).map((viewer, idx) => (
                    <div
                      key={viewer.key}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                        darkMode
                          ? 'bg-[#24083B] border-white/10'
                          : 'bg-[#FAF6FE] border-[#E3D4F4]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-black text-[#F6C915] w-5 shrink-0">
                          #{idx + 1}
                        </span>
                        <DecoratedAvatar
                          src={viewer.avatarUrl}
                          handle={viewer.username || viewer.key}
                          displayName={viewer.nickname}
                          sizeClass="w-7 h-7"
                          borderClass="border border-[#F6C915]/50"
                          fallbackClass="bg-[#3B105E] text-[#FFE47A] text-xs font-bold"
                          hatScale={1.1}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {viewer.nickname}
                          </div>
                          <div
                            className={`text-[10px] font-semibold ${
                              darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
                            }`}
                          >
                            {viewer.lettersFound} letters · {viewer.roundsWon}W
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-gw-display text-sm font-bold text-emerald-500 dark:text-emerald-300">
                          £{viewer.totalBank.toLocaleString()}
                        </div>
                        {viewer.roundBank > 0 && (
                          <div className="text-[10px] font-bold text-[#D97706] dark:text-[#FFE47A]">
                            Now: £{viewer.roundBank.toLocaleString()}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : hofEntries.length === 0 ? (
              <p
                className={`text-xs py-4 text-center ${
                  darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'
                }`}
              >
                Solve a puzzle to crown the first Grand Wheel Live Champion!
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                {hofEntries.map((entry, idx) => (
                  <div
                    key={`${entry.key || entry.name}_${idx}`}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                      darkMode
                        ? 'bg-[#24083B] border-[#F6C915]/25'
                        : 'bg-[#FAF6FE] border-[#E3D4F4]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Crown className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                      <span className="text-xs font-black text-[#F6C915]">
                        #{idx + 1}
                      </span>
                      <DecoratedAvatar
                        src={entry.avatarUrl}
                        handle={entry.key || entry.name}
                        displayName={entry.name}
                        sizeClass="w-6 h-6"
                        borderClass="border border-[#F6C915]/50"
                        fallbackClass="bg-[#3B105E] text-[#FFE47A] text-[10px] font-bold"
                        hatScale={1.12}
                      />
                      <span className="text-xs font-bold truncate">
                        {entry.name}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-500 dark:text-emerald-300 shrink-0">
                      {entry.wins} {entry.wins === 1 ? 'Win' : 'Wins'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Live Chat Activity & Quick Simulator Box */}
          <div
            className={`flex-1 rounded-2xl border p-3.5 flex flex-col gap-2.5 min-h-[260px] ${
              darkMode
                ? 'bg-[#1A052C]/90 border-[#F6C915]/25'
                : 'bg-white border-[#DFCEEE] shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <h2 className="font-gw-display text-sm font-bold uppercase tracking-wider">
                  Live Vote & Solve Feed
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSimRunning((s) => !s)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  simRunning
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                {simRunning ? 'Stop Bots' : 'Auto-Bots'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[220px] pr-0.5">
              {chatFeed.length === 0 ? (
                <div
                  className={`text-xs py-8 text-center ${
                    darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'
                  }`}
                >
                  Voted letter results, gifts, and solves appear here live.
                </div>
              ) : (
                chatFeed.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs border ${
                      item.kind === 'solve'
                        ? 'bg-emerald-600/20 border-emerald-400/50 text-emerald-800 dark:text-emerald-100'
                        : item.kind === 'miss'
                        ? 'bg-rose-500/10 border-rose-400/30 text-rose-800 dark:text-rose-200'
                        : darkMode
                        ? 'bg-[#24083B] border-white/10 text-[#FAF7FF]'
                        : 'bg-[#FAF6FE] border-[#E3D4F4] text-[#220636]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <DecoratedAvatar
                        src={item.avatarUrl}
                        handle={item.username}
                        displayName={item.nickname}
                        sizeClass="w-5 h-5"
                        borderClass="border border-white/15"
                        fallbackClass="bg-[#3B105E] text-[#FFE47A] text-[9px] font-bold"
                        hatScale={1.15}
                      />
                      <span className="font-extrabold truncate max-w-[96px]">
                        {item.nickname}
                      </span>
                      <span className="truncate opacity-90">{item.text}</span>
                    </div>
                    {item.reward && item.reward > 0 ? (
                      <span className="font-gw-display font-bold text-emerald-600 dark:text-emerald-300 shrink-0">
                        +£{item.reward.toLocaleString()}
                      </span>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {/* Quick Inline Test Chat Input */}
            <form onSubmit={handleQuickChatSubmit} className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={quickChatInput}
                onChange={(e) => setQuickChatInput(e.target.value)}
                placeholder="Simulate consonant vote or full phrase..."
                className={`flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#F6C915] ${
                  darkMode
                    ? 'bg-[#12031E] border-[#5B2C82]/70 text-white placeholder-[#8B6FA3]'
                    : 'bg-[#FAF6FE] border-[#D7C4EC] text-[#220636] placeholder-[#8B6FA3]'
                }`}
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-bold cursor-pointer shrink-0"
                aria-label="Send simulated chat message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Host Studio Drawer */}
      <HostDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        liveHandle={liveHandle}
        isLiveConnected={isLiveConnected}
        isLiveConnecting={isLiveConnecting}
        liveError={liveError}
        onLiveHandleChange={setLiveHandle}
        onConnectLive={handleConnectLive}
        onDisconnectLive={handleDisconnectLive}
        onForceReconnectLive={handleForceReconnectLive}
        wsUrl={wsUrl}
        wsStatus={wsStatus}
        wsError={wsError}
        wsMessageCount={wsMessageCount}
        onWsUrlChange={setWsUrl}
        onConnectWs={handleConnectWs}
        onDisconnectWs={handleDisconnectWs}
        simRunning={simRunning}
        onToggleSim={() => setSimRunning((s) => !s)}
        onSimulateAction={runSimulatedAction}
        onManualChatSubmit={(username, message) =>
          handleIncomingEvent({
            type: 'chat',
            username,
            nickname: username,
            comment: message,
          })
        }
        settings={settings}
        onUpdateSettings={(patch) => {
          setSettings((prev) => ({ ...prev, ...patch }));
          if (patch.voteDurationSec && stateRef.current.phase === 'PLAYING') {
            setVoteTimeRemaining(patch.voteDurationSec);
          }
        }}
        onOpenCustomPuzzle={() => setCustomModalOpen(true)}
        onRevealRandomLetter={() => revealBonusLetter('Host Hint')}
        onSolveRevealBoard={() =>
          finishRound('host', 'Host', undefined, 'host_reveal')
        }
        onNextRound={advanceToNextPuzzle}
        onResetSessionScores={() => {
          setViewersMap({});
          setChatFeed([]);
          setRoseProgress(0);
          stateRef.current.roseProgress = 0;
          perUserRosesRef.current = {};
        }}
      />

      {/* Custom Host Puzzle Modal */}
      <CustomPuzzleModal
        isOpen={customModalOpen}
        darkMode={darkMode}
        onClose={() => setCustomModalOpen(false)}
        onLoadCustomPuzzle={handleLoadCustomPuzzle}
      />

      {/* Final Answer Winner Pop-Up Modal (with profile picture & nickname + 4s lag grace solvers) */}
      {isRoundEnded && winner && !solvePopupDismissed && (
        <SolvePopupModal
          winner={winner}
          autoNextCountdown={autoNextCountdown}
          onNextPuzzle={advanceToNextPuzzle}
          onDismiss={() => setSolvePopupDismissed(true)}
        />
      )}

      {/* Unified Mobile Header Menu Drawer (< 768px) */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-[70] flex justify-end bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Grand Wheel Live Menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className={`w-[86vw] max-w-xs h-full border-l shadow-2xl flex flex-col overflow-hidden ${
              darkMode
                ? 'bg-[#160524] border-[#F6C915]/30 text-[#FAF7FF]'
                : 'bg-[#FAF7FF] border-[#DFCEEE] text-[#220636]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div
              className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${
                darkMode
                  ? 'bg-gradient-to-r from-[#2B0944] to-[#1B052C] border-[#F6C915]/25'
                  : 'bg-[#F2E9FB] border-[#DFCEEE]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/brand-logo.png"
                  alt="The Missing Piece"
                  className="w-8 h-8 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/45 shrink-0"
                />
                <div className="leading-tight min-w-0">
                  <div className="font-gw-display text-sm font-bold tracking-[0.1em] uppercase truncate">
                    GRAND WHEEL{' '}
                    <span className="text-emerald-500 dark:text-emerald-400">
                      LIVE
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold opacity-75 truncate">
                    The Missing Piece
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                  darkMode
                    ? 'bg-white/10 text-white hover:bg-white/20'
                    : 'bg-[#2B0944]/10 text-[#220636] hover:bg-[#2B0944]/20'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Mobile Menu Controls */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
              {/* Navigation */}
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/interactive-games"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold ${
                    darkMode
                      ? 'bg-[#2B0944] border-[#F6C915]/30 text-[#FFE47A]'
                      : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Interactive
                </Link>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold ${
                    darkMode
                      ? 'bg-[#2B0944] border-[#F6C915]/30 text-[#FFE47A]'
                      : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" /> Home
                </Link>
              </div>

              {/* Studio & Broadcast Controls */}
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-65 px-0.5">
                  Studio Controls
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setDrawerOpen(true);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-extrabold flex items-center justify-center gap-2 shadow cursor-pointer"
                >
                  <Sliders className="w-4 h-4" /> Host Studio Controls
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLeaderboardPopupPage('session');
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                    darkMode
                      ? 'bg-[#24083B] border-[#F6C915]/45 text-[#FFE47A]'
                      : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-[#F6C915]" /> Top 10 Leaderboard Pop-Up
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      autoMode: !prev.autoMode,
                    }))
                  }
                  className={`w-full py-2.5 px-3 rounded-xl border font-extrabold flex items-center justify-between cursor-pointer ${
                    settings.autoMode
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-700 dark:text-emerald-300'
                      : darkMode
                      ? 'bg-[#24083B] border-[#F6C915]/30 text-[#FFE47A]'
                      : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Zap
                      className={`w-4 h-4 ${
                        settings.autoMode
                          ? 'fill-emerald-400 text-emerald-400 animate-pulse'
                          : ''
                      }`}
                    />
                    Automatic Mode
                  </span>
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/20">
                    {settings.autoMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setDrawerOpen(true);
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border font-bold flex items-center justify-between cursor-pointer ${
                    isLiveConnected
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-600 dark:text-emerald-300'
                      : darkMode
                      ? 'bg-[#24083B] border-[#F6C915]/30 text-[#FFE47A]'
                      : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Radio
                      className={`w-4 h-4 shrink-0 ${
                        isLiveConnected ? 'animate-pulse' : ''
                      }`}
                    />
                    <span className="truncate">
                      {isLiveConnected && liveHandle
                        ? `@${liveHandle}`
                        : 'Connect TikTok LIVE'}
                    </span>
                  </span>
                  <span className="text-[10px] uppercase font-extrabold">
                    {isLiveConnected ? 'LIVE' : 'Setup'}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <LiveOverlayButton
                    gameTitle="Grand Wheel Live"
                    gameSlug="grandwheel"
                    streamerHandle={
                      liveHandle || activeStreamerSession?.username || ''
                    }
                    recommendedSize="715 × 760 or 1430 × 1520"
                    label="LIVE Overlay"
                  />
                  <DailyStreakBadge
                    streak={dailyStreak.streak}
                    solvedToday={dailyStreak.solvedToday}
                    variant={darkMode ? 'amber-dark' : 'amber-light'}
                    compact
                  />
                </div>
              </div>

              {/* Stream Key / Daily Play Limit */}
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-65 px-0.5">
                  Stream Access
                </div>

                {activeStreamerSession ? (
                  <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/50 p-3 space-y-2 text-emerald-700 dark:text-emerald-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold truncate">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        {activeStreamerSession.username}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20">
                        Unlimited
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearActiveInteractiveStreamerSession();
                        setMobileMenuOpen(false);
                      }}
                      className="w-full py-1.5 rounded-lg bg-rose-500/20 text-rose-700 dark:text-rose-200 font-bold cursor-pointer"
                    >
                      Switch Stream Key
                    </button>
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-3 space-y-2 ${
                      darkMode
                        ? 'bg-[#24083B] border-[#F6C915]/30'
                        : 'bg-amber-50 border-amber-300'
                    }`}
                  >
                    <div className="font-bold text-amber-800 dark:text-[#FFE47A]">
                      {dailyLimit.remaining > 0
                        ? `Free Play: ${dailyLimit.remaining}/${dailyLimit.limit} rounds left today`
                        : `Daily Limit Reached (0/${dailyLimit.limit} left)`}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        window.dispatchEvent(
                          new CustomEvent('open-interactive-stream-key-modal')
                        );
                      }}
                      className="w-full py-2 rounded-lg bg-[#F6C915] text-[#1D0830] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Enter Stream Key
                    </button>
                  </div>
                )}
              </div>

              {/* Account, Audio & Theme */}
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-65 px-0.5">
                  Account & Preferences
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowAuthModal(true);
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border font-bold flex items-center justify-center gap-2 cursor-pointer ${
                    darkMode
                      ? 'bg-[#24083B] border-[#F6C915]/30 text-white'
                      : 'bg-white border-[#D7C4EC] text-[#220636]'
                  }`}
                >
                  <UserProfileIcon user={currentUser} className="w-4 h-4 text-[#F6C915] shrink-0" />
                  <span className="truncate">{memberLabel}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className={`py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      darkMode
                        ? 'bg-[#24083B] border-[#F6C915]/30 text-[#FFE47A]'
                        : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                    }`}
                  >
                    {muted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" /> Muted
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" /> Sound On
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className={`py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      darkMode
                        ? 'bg-[#24083B] border-[#F6C915]/30 text-[#FFE47A]'
                        : 'bg-white border-[#D7C4EC] text-[#4C266D]'
                    }`}
                  >
                    {darkMode ? (
                      <>
                        <Sun className="w-3.5 h-3.5" /> Light
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" /> Dark
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Account & Interactive Score Modal */}
      <UnifiedAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        user={currentUser}
        initialTab="account"
      />
    </main>
  );
}
