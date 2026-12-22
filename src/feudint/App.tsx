import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Crown,
  FastForward,
  Flame,
  Moon,
  Radio,
  Repeat,
  Sliders,
  SlidersHorizontal,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import './index.css';
import { fetchNextFeudQuestion } from './lib/questionApi';
import type {
  ChatSubmission,
  FeudHofEntry,
  FeudLeaderboardPopupPage,
  FeudOverlaySnapshot,
  FeudWsStatus,
  FinalWinnerCelebrationData,
  GameConfig,
  GamePhase,
  Player,
  SurveyQuestion,
  TileGuesser,
  TileState,
} from './types/game';
import {
  createHostModePlayers,
  createSimulatedPlayers,
  generateBotFinalGuess,
  generateBotMainGuess,
  pickAvatarColor,
} from './utils/botEngine';
import { validateAnswer } from './utils/fuzzyMatch';
import { soundEngine } from './utils/soundEngine';
import { SetupScreen } from './components/SetupScreen';
import { FeudBoard } from './components/FeudBoard';
import { SidePanel } from './components/SidePanel';
import { RedXOverlay } from './components/RedXOverlay';
import { FinalTransitionModal } from './components/FinalTransitionModal';
import { FinalWinnerPopup } from './components/FinalWinnerPopup';
import { FinalScoreboardModal } from './components/FinalScoreboardModal';
import { HostDrawer } from './components/HostDrawer';
import { LeaderboardPopupModal } from './components/LeaderboardPopupModal';
import { OverlayStage } from './components/OverlayStage';
import { RoundReminderPopup } from './components/RoundReminderPopup';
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
import { recordDailyPuzzleSolved, useDailyStreak } from '@/lib/daily-streak';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import {
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import {
  getInteractiveWinLeaderboard,
  recordInteractiveWin,
  subscribeInteractiveWinTally,
} from '@/lib/interactive-win-tally';
import {
  IncomingTikTokChatEvent,
  parseIncomingTikFinityMessage,
} from '@/grandwheelint/utils/chatParser';

const DEFAULT_CONFIG: GameConfig = {
  threshold: 150,
  guessTimer: 20,
  finalTimer: 45,
  mode: 'tiktok',
  humanName: 'Host',
  selectedCategories: [],
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function startsWithPunctuation(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[\p{P}`~^+=<>|$%]/u.test(trimmed);
}

function createInitialTiles(question: SurveyQuestion): TileState[] {
  return question.answers.map((answer) => ({
    answer,
    revealed: false,
    missed: false,
    hitByNames: [],
    hitByPlayers: [],
    showGuesserAvatars: false,
  }));
}

function toTileGuesser(p: Player): TileGuesser {
  return {
    id: p.id,
    name: p.name,
    username: p.username,
    avatarUrl: p.avatarUrl,
    avatarColor: p.avatarColor,
    isFinalist: p.isFinalist,
  };
}

export default function FeudInteractiveApp() {
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;

  const { user: currentUser } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const dailyStreak = useDailyStreak('feudint');
  const activeStreamerSession = useInteractiveAuthStore().activeStreamer;

  const memberLabel = useMemo(() => {
    if (!currentUser) return 'Sign In';
    return getCleanDisplayName(currentUser);
  }, [currentUser]);

  // Config & Audio / UI State
  const [config, setConfig] = useState<GameConfig>(() => ({
    ...DEFAULT_CONFIG,
    humanName: currentUser ? getCleanDisplayName(currentUser) : 'You',
  }));
  const [muted, setMuted] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [hostDrawerOpen, setHostDrawerOpen] = useState<boolean>(false);
  const [leaderboardPopupPage, setLeaderboardPopupPage] =
    useState<FeudLeaderboardPopupPage | null>(null);

  // Core Game State
  const [phase, setPhase] = useState<GamePhase>('SETUP');
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [tryNumber, setTryNumber] = useState<1 | 2 | 3>(1);
  const [strikesCount, setStrikesCount] = useState<number>(0);
  const [redXOverlay, setRedXOverlay] = useState<1 | 2 | 3 | null>(null);
  const [roundReminderCountdown, setRoundReminderCountdown] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(DEFAULT_CONFIG.guessTimer);
  const [currentQuestion, setCurrentQuestion] = useState<SurveyQuestion | null>(null);
  const [tiles, setTiles] = useState<TileState[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [submissions, setSubmissions] = useState<ChatSubmission[]>([]);
  const [roundBannerNote, setRoundBannerNote] = useState<string | null>(null);
  const [finalistsRoundScore, setFinalistsRoundScore] = useState<number>(0);
  const [chatRoundScore, setChatRoundScore] = useState<number>(0);
  const [humanLastGuess, setHumanLastGuess] = useState<string | null>(null);
  const [roundEndCountdown, setRoundEndCountdown] = useState<number | null>(null);
  const [roundScoreboardTitle, setRoundScoreboardTitle] = useState<string | null>(null);
  const [pendingFinaleAfterPopup, setPendingFinaleAfterPopup] = useState<boolean>(false);
  const [winnerCelebration, setWinnerCelebration] =
    useState<FinalWinnerCelebrationData | null>(null);

  // Autonomous Show Mode (runs rounds, Top 10 Finale, and new shows hands-free)
  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('feudint_autoplay_v1') === '1';
    } catch {
      return false;
    }
  });
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);

  const toggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('feudint_autoplay_v1', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Hall of Fame (All-Time Win Tally)
  const [hofEntries, setHofEntries] = useState<FeudHofEntry[]>(() =>
    getInteractiveWinLeaderboard('feudint').map((e) => ({
      key: e.key,
      name: e.name,
      wins: e.wins,
      avatarUrl: e.avatarUrl,
    }))
  );

  useEffect(() => {
    const refresh = () => {
      setHofEntries(
        getInteractiveWinLeaderboard('feudint').map((e) => ({
          key: e.key,
          name: e.name,
          wins: e.wins,
          avatarUrl: e.avatarUrl,
        }))
      );
    };
    refresh();
    return subscribeInteractiveWinTally('feudint', refresh);
  }, []);

  // TikTok LIVE Direct Bridge & Local TikFinity WS State
  const liveSessionId = useMemo(() => getLiveConnectionSessionId('feudint'), []);
  const [liveHandle, setLiveHandle] = useState<string>(() => {
    const initial =
      activeStreamerSession?.username ||
      currentUser?.linkedTikTokHandle ||
      overlayConfig.streamer ||
      '';
    return initial.replace(/^@+/, '');
  });
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  const [isLiveConnecting, setIsLiveConnecting] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [wsUrl, setWsUrl] = useState<string>('ws://localhost:21213');
  const [wsStatus, setWsStatus] = useState<FeudWsStatus>('DISCONNECTED');
  const [wsError, setWsError] = useState<string | null>(null);
  const [wsMessageCount, setWsMessageCount] = useState<number>(0);
  const wsRef = useRef<WebSocket | null>(null);

  // Overlay sync snapshot (when in /overlay browser source mode)
  const [syncedSnapshot, setSyncedSnapshot] = useState<FeudOverlaySnapshot | null>(null);

  // Refs for synchronous access inside timers & live chat callbacks
  const configRef = useRef<GameConfig>(config);
  configRef.current = config;
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const roundNumberRef = useRef<number>(roundNumber);
  roundNumberRef.current = roundNumber;
  const tryNumberRef = useRef<1 | 2 | 3>(tryNumber);
  tryNumberRef.current = tryNumber;
  const currentQuestionRef = useRef<SurveyQuestion | null>(currentQuestion);
  currentQuestionRef.current = currentQuestion;
  const tilesRef = useRef<TileState[]>(tiles);
  tilesRef.current = tiles;
  const playersRef = useRef<Player[]>(players);
  playersRef.current = players;
  const submissionsRef = useRef<ChatSubmission[]>(submissions);
  submissionsRef.current = submissions;

  // Track last pulled categories so back-to-back rounds or fresh cycles never repeat immediately
  const lastMainCategoryRef = useRef<string | null>(null);
  const lastFinalCategoryRef = useRef<string | null>(null);

  // Per-try deduplication (1 guess per player per try in Main Round)
  const submittedThisTryRef = useRef<Set<string>>(new Set());

  // Timers & intervals
  const countdownIntervalRef = useRef<number | null>(null);
  const timeoutsRef = useRef<number[]>([]);
  // Separate timeout pool for 5s revealed-tile -> top-left+avatars transitions so Try 1->2 doesn't cancel them
  const tileAvatarTimeoutsRef = useRef<number[]>([]);
  const finalFinishedRef = useRef<boolean>(false);
  const winnerCelebrationStartedRef = useRef<boolean>(false);

  const registerTimeout = useCallback((fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      timeoutsRef.current = timeoutsRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const clearTileAvatarTimers = useCallback(() => {
    for (const id of tileAvatarTimeoutsRef.current) {
      window.clearTimeout(id);
    }
    tileAvatarTimeoutsRef.current = [];
  }, []);

  const scheduleTileAvatarReveal = useCallback((answerIds: string[], delayMs = 5000) => {
    if (answerIds.length === 0) return;
    const idSet = new Set(answerIds);
    const id = window.setTimeout(() => {
      tileAvatarTimeoutsRef.current = tileAvatarTimeoutsRef.current.filter((t) => t !== id);
      setTiles((prev) => {
        const next = prev.map((t) =>
          idSet.has(t.answer.id) && t.revealed && !t.missed
            ? { ...t, showGuesserAvatars: true }
            : t
        );
        tilesRef.current = next;
        return next;
      });
    }, delayMs);
    tileAvatarTimeoutsRef.current.push(id);
  }, []);

  const clearAllTimers = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    for (const id of timeoutsRef.current) {
      window.clearTimeout(id);
    }
    timeoutsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      clearTileAvatarTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [clearAllTimers, clearTileAvatarTimers]);

  // Pre-fill handle if streamer logs in after mount
  useEffect(() => {
    const candidate = (activeStreamerSession?.username || currentUser?.linkedTikTokHandle || '')
      .trim()
      .replace(/^@+/, '');
    if (candidate && !liveHandle) {
      setLiveHandle(candidate);
    }
  }, [activeStreamerSession?.username, currentUser?.linkedTikTokHandle, liveHandle]);

  const roundFetchInFlightRef = useRef(false);

  const pullNextMainQuestion = useCallback(async (): Promise<SurveyQuestion> => {
    const chosen = await fetchNextFeudQuestion(
      'main',
      configRef.current.selectedCategories ?? [],
      lastMainCategoryRef.current ?? currentQuestionRef.current?.category,
    );
    lastMainCategoryRef.current = chosen.category;
    return chosen;
  }, []);

  const pullNextFinalQuestion = useCallback(async (): Promise<SurveyQuestion> => {
    const chosen = await fetchNextFeudQuestion(
      'final',
      configRef.current.selectedCategories ?? [],
      lastFinalCategoryRef.current,
    );
    lastFinalCategoryRef.current = chosen.category;
    return chosen;
  }, []);

  const startCountdown = useCallback(
    (seconds: number, onComplete: () => void) => {
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      let remaining = seconds;
      setTimeLeft(remaining);

      countdownIntervalRef.current = window.setInterval(() => {
        remaining -= 1;
        setTimeLeft(Math.max(0, remaining));
        if (remaining > 0 && remaining <= 5) {
          soundEngine.playTick(true);
        } else if (remaining > 5 && remaining <= 10) {
          soundEngine.playTick(false);
        }

        if (remaining <= 0) {
          if (countdownIntervalRef.current !== null) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          onComplete();
        }
      }, 1000);
    },
    []
  );

  // Upsert or lookup a live / local player synchronously against playersRef
  const ensurePlayer = useCallback(
    (info: {
      username?: string;
      name: string;
      avatarUrl?: string;
      isHuman?: boolean;
      isBot?: boolean;
    }): Player => {
      const cleanUsername = (info.username || info.name)
        .trim()
        .replace(/^@+/, '')
        .toLowerCase();
      const displayName = info.name.trim() || cleanUsername || 'Viewer';

      const existing = playersRef.current.find(
        (p) =>
          (p.username && p.username.toLowerCase() === cleanUsername) ||
          p.name.toLowerCase() === displayName.toLowerCase()
      );
      if (existing) {
        if (info.avatarUrl && !existing.avatarUrl) {
          const updated = { ...existing, avatarUrl: info.avatarUrl };
          const next = playersRef.current.map((p) => (p.id === existing.id ? updated : p));
          playersRef.current = next;
          setPlayers(next);
          return updated;
        }
        return existing;
      }

      const created: Player = {
        id: makeId(info.isBot ? 'bot' : info.isHuman ? 'local' : 'viewer'),
        username: cleanUsername || undefined,
        name: displayName,
        avatarUrl: info.avatarUrl,
        isHuman: Boolean(info.isHuman),
        isBot: Boolean(info.isBot),
        score: 0,
        lastRoundDelta: 0,
        isFinalist: false,
        finalRoundScore: 0,
        avatarColor: pickAvatarColor(playersRef.current.length),
      };
      const next = [...playersRef.current, created];
      playersRef.current = next;
      setPlayers(next);
      return created;
    },
    []
  );

  // =========================================================================
  // FINAL ROUND LOGIC (TOP 10 HIDDEN RAPID FIRE -> SPLIT REVEAL -> 8s WINNER POPUP)
  // =========================================================================
  const openFinalScoreboardNow = useCallback(() => {
    clearAllTimers();
    setWinnerCelebration(null);
    setPhase('GAME_OVER');
    phaseRef.current = 'GAME_OVER';
    setRoundBannerNote('Top 10 Final Round Complete!');
  }, [clearAllTimers]);

  const launchWinnerCelebration = useCallback(
    (finalistsTeamPts: number, chatTeamPts: number) => {
      if (winnerCelebrationStartedRef.current) return;
      winnerCelebrationStartedRef.current = true;
      clearAllTimers();

      const ranked = [...playersRef.current].sort(
        (a, b) =>
          b.score - a.score ||
          b.finalRoundScore - a.finalRoundScore ||
          a.name.localeCompare(b.name)
      );
      const qualifiedFinalists = ranked.filter((p) => p.isFinalist);
      const champion = qualifiedFinalists[0] ?? ranked[0];

      const duelHeadline =
        finalistsTeamPts > chatTeamPts
          ? 'Finalists defended the board!'
          : chatTeamPts > finalistsTeamPts
          ? 'The Remaining Chat stole the Top 10!'
          : 'Dead heat between Finalists & Chat!';

      // Record Grand Champion in Hall of Fame & Daily Streak
      if (champion && champion.score > 0) {
        recordInteractiveWin('feudint', champion.name, champion.avatarUrl);
      }
      recordDailyPuzzleSolved('feudint');
      recordInteractiveRoundCompleted(
        'feudint',
        `feud_final_${currentQuestionRef.current?.id || Date.now()}`
      );

      const initialCelebration: FinalWinnerCelebrationData = {
        championId: champion?.id || 'champion',
        championName: champion?.name || 'Grand Champion',
        championUsername: champion?.username,
        championAvatarUrl: champion?.avatarUrl,
        championAvatarColor: champion?.avatarColor || '#F6C915',
        championScore: champion?.score ?? 0,
        championFinalScore: champion?.finalRoundScore ?? 0,
        finalistsRoundScore: finalistsTeamPts,
        chatRoundScore: chatTeamPts,
        duelHeadline,
        secondsLeft: 8,
      };

      setWinnerCelebration(initialCelebration);
      setPhase('FINAL_WINNER_CELEBRATION');
      phaseRef.current = 'FINAL_WINNER_CELEBRATION';
      setRoundBannerNote(
        `GRAND CHAMPION: ${initialCelebration.championName}! Full scoreboard in 8s...`
      );
      soundEngine.playVictoryFanfare();

      let secs = 8;
      countdownIntervalRef.current = window.setInterval(() => {
        secs -= 1;
        if (secs <= 0) {
          if (countdownIntervalRef.current !== null) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          openFinalScoreboardNow();
          return;
        }
        setWinnerCelebration((prev) => (prev ? { ...prev, secondsLeft: secs } : prev));
        setRoundBannerNote(
          `GRAND CHAMPION: ${initialCelebration.championName}! Full scoreboard in ${secs}s...`
        );
      }, 1000);
    },
    [clearAllTimers, openFinalScoreboardNow]
  );

  const finishFinalRound = useCallback(() => {
    if (finalFinishedRef.current) return;
    finalFinishedRef.current = true;
    clearAllTimers();

    const question = currentQuestionRef.current;
    if (!question) return;

    setPhase('FINAL_REVEALING');
    phaseRef.current = 'FINAL_REVEALING';
    setRoundBannerNote(
      'Time is up! Grading all Finalists & Chat guesses and colouring the Top 10 board...'
    );

    // Evaluate all final-round guesses together (unlimited guesses, deduplicated per player per answer)
    const finalistHittersByAnswer = new Map<string, Map<string, Player>>();
    const chatHittersByAnswer = new Map<string, Map<string, Player>>();
    const playerScoredAnswers = new Map<string, Set<string>>();
    const playerPointsGained = new Map<string, number>();

    const evaluatedSubs: ChatSubmission[] = submissionsRef.current.map((sub) => {
      if (sub.phase !== 'final') return sub;
      const validation = validateAnswer(sub.guess, question.answers);
      if (validation.matched && validation.answer) {
        const ans = validation.answer;
        const playerObj = playersRef.current.find((p) => p.id === sub.playerId);
        if (!playerObj) {
          return { ...sub, status: 'miss' };
        }

        let scoredSet = playerScoredAnswers.get(playerObj.id);
        if (!scoredSet) {
          scoredSet = new Set<string>();
          playerScoredAnswers.set(playerObj.id, scoredSet);
        }

        if (scoredSet.has(ans.id)) {
          return {
            ...sub,
            status: 'duplicate',
            matchedAnswerId: ans.id,
            matchedAnswerText: ans.text,
            similarity: validation.similarity,
          };
        }

        scoredSet.add(ans.id);
        playerPointsGained.set(
          playerObj.id,
          (playerPointsGained.get(playerObj.id) ?? 0) + ans.points
        );

        const targetMap = playerObj.isFinalist
          ? finalistHittersByAnswer
          : chatHittersByAnswer;
        let bucket = targetMap.get(ans.id);
        if (!bucket) {
          bucket = new Map<string, Player>();
          targetMap.set(ans.id, bucket);
        }
        bucket.set(playerObj.id, playerObj);

        return {
          ...sub,
          status: 'hit',
          matchedAnswerId: ans.id,
          matchedAnswerText: ans.text,
          pointsAwarded: ans.points,
          similarity: validation.similarity,
        };
      }
      return { ...sub, status: 'miss' };
    });

    submissionsRef.current = evaluatedSubs;
    setSubmissions(evaluatedSubs);

    // Compute Finalists vs Chat team totals & per-tile split coloring
    let finalistsTeamTotal = 0;
    let chatTeamTotal = 0;

    const tileRevealPlans = question.answers.map((ans) => {
      const fList = Array.from(finalistHittersByAnswer.get(ans.id)?.values() ?? []);
      const cList = Array.from(chatHittersByAnswer.get(ans.id)?.values() ?? []);
      const hasFinalists = fList.length > 0;
      const hasChat = cList.length > 0;
      if (hasFinalists) finalistsTeamTotal += ans.points;
      if (hasChat) chatTeamTotal += ans.points;

      const claimedBySide: TileState['claimedBySide'] =
        hasFinalists && hasChat
          ? 'both'
          : hasFinalists
          ? 'finalists'
          : hasChat
          ? 'chat'
          : undefined;
      const allHitters = [...fList, ...cList];

      return {
        answer: ans,
        missed: !hasFinalists && !hasChat,
        claimedBySide,
        hitByNames: allHitters.map((p) => p.name),
        hitByPlayers: allHitters.map(toTileGuesser),
      };
    });

    // Apply player score updates & credit linked TikTok accounts
    if (playerPointsGained.size > 0) {
      const nextPlayers = playersRef.current.map((p) => {
        const gained = playerPointsGained.get(p.id) ?? 0;
        if (gained <= 0) return p;
        return {
          ...p,
          score: p.score + gained,
          lastRoundDelta: p.lastRoundDelta + gained,
          finalRoundScore: p.finalRoundScore + gained,
        };
      });
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);

      for (const [pid, gained] of playerPointsGained.entries()) {
        const playerObj = nextPlayers.find((p) => p.id === pid);
        if (playerObj && !playerObj.isBot && playerObj.username && gained > 0) {
          creditInteractiveScoreByTikTokHandle({
            tiktokUsername: playerObj.username,
            gameId: 'feudint',
            pointsEarned: gained,
            reason: `Feud Live Top 10 Finale (+${gained} pts)`,
          });
        }
      }
    }

    setFinalistsRoundScore(finalistsTeamTotal);
    setChatRoundScore(chatTeamTotal);

    // Stagger-reveal all 10 Top 10 answers, then shrink hit words into top-left + show guesser avatars after 5s
    let hitDingIdx = 0;
    tileRevealPlans.forEach((plan, idx) => {
      const flipDelay = 300 + idx * 280;
      registerTimeout(() => {
        if (!plan.missed) {
          soundEngine.playDing(hitDingIdx);
          hitDingIdx += 1;
        } else {
          soundEngine.playRevealSoft();
        }

        setTiles((prev) => {
          const next = prev.map((t) =>
            t.answer.id === plan.answer.id
              ? {
                  ...t,
                  revealed: true,
                  missed: plan.missed,
                  claimedBySide: plan.claimedBySide,
                  hitByNames: plan.hitByNames,
                  hitByPlayers: plan.hitByPlayers,
                  showGuesserAvatars: false,
                }
              : t
          );
          tilesRef.current = next;
          return next;
        });

        if (!plan.missed && plan.hitByPlayers.length > 0) {
          scheduleTileAvatarReveal([plan.answer.id], 5000);
        }
      }, flipDelay);
    });

    const lastFlipDelay = 300 + Math.max(0, tileRevealPlans.length - 1) * 280;
    registerTimeout(() => {
      setRoundBannerNote(
        `Top 10 revealed! Finalists ${finalistsTeamTotal} pts vs. Chat ${chatTeamTotal} pts — crowning Grand Champion shortly...`
      );
    }, lastFlipDelay + 350);

    // Wait so viewers see all 10 answers + the 5s transition to guesser profile pictures, then launch 8s Winner Popup
    const celebrationDelay = lastFlipDelay + 7800;
    registerTimeout(() => {
      launchWinnerCelebration(finalistsTeamTotal, chatTeamTotal);
    }, celebrationDelay);
  }, [clearAllTimers, launchWinnerCelebration, registerTimeout, scheduleTileAvatarReveal]);

  const processFinalGuess = useCallback((player: Player, rawGuess: string) => {
    if (phaseRef.current !== 'FINAL_GUESSING') return;
    if (!currentQuestionRef.current) return;
    const trimmed = rawGuess.trim();
    if (!trimmed || startsWithPunctuation(trimmed)) return;

    // During FINAL_GUESSING: do NOT reveal answers or spoil hit/miss!
    // Store unlimited guesses silently until time expires.
    const sub: ChatSubmission = {
      id: makeId('sub'),
      playerId: player.id,
      playerName: player.name,
      avatarUrl: player.avatarUrl,
      isHuman: player.isHuman,
      isFinalist: player.isFinalist,
      guess: trimmed,
      timestamp: Date.now(),
      phase: 'final',
      status: 'pending',
    };
    const nextSubs = [...submissionsRef.current.slice(-399), sub];
    submissionsRef.current = nextSubs;
    setSubmissions(nextSubs);

    const finalCount = nextSubs.filter((s) => s.phase === 'final').length;
    setRoundBannerNote(
      `TOP 10 FINALE LIVE! Unlimited guesses — answers stay hidden until 0s (${finalCount} guesses locked in)`
    );
  }, []);

  const scheduleFinalBots = useCallback(
    (question: SurveyQuestion, durationSec: number) => {
      const bots = playersRef.current.filter((p) => p.isBot);
      if (bots.length === 0) return;

      const botPickedAnswers = new Map<string, Set<string>>();
      const totalMs = durationSec * 1000;
      let cursor = 1300;
      while (cursor < totalMs - 1200) {
        const delay = cursor + Math.floor(Math.random() * 800);
        registerTimeout(() => {
          if (phaseRef.current !== 'FINAL_GUESSING') return;
          const bot = bots[Math.floor(Math.random() * bots.length)];
          let picked = botPickedAnswers.get(bot.id);
          if (!picked) {
            picked = new Set<string>();
            botPickedAnswers.set(bot.id, picked);
          }
          const remainingForBot = question.answers.filter((a) => !picked!.has(a.id));
          const pool = remainingForBot.length > 0 ? remainingForBot : question.answers;
          const guess = generateBotFinalGuess(bot, question, pool);
          const matched = validateAnswer(guess, question.answers);
          if (matched.matched && matched.answer) {
            picked.add(matched.answer.id);
          }
          processFinalGuess(bot, guess);
        }, delay);
        cursor += 1350 + Math.floor(Math.random() * 1250);
      }
    },
    [processFinalGuess, registerTimeout]
  );

  const startFinalRound = useCallback(
    async (customFinalQuestion?: SurveyQuestion) => {
      if (!customFinalQuestion && roundFetchInFlightRef.current) return;
      roundFetchInFlightRef.current = true;
      try {
        clearAllTimers();
        clearTileAvatarTimers();
        finalFinishedRef.current = false;
        winnerCelebrationStartedRef.current = false;

        const question = customFinalQuestion || (await pullNextFinalQuestion());
        const initialTiles = createInitialTiles(question);
        const duration = configRef.current.finalTimer;

        currentQuestionRef.current = question;
        setCurrentQuestion(question);
        tilesRef.current = initialTiles;
        setTiles(initialTiles);
        setStrikesCount(0);
        setRedXOverlay(null);
        setRoundReminderCountdown(null);
        setSubmissions([]);
        submissionsRef.current = [];
        setFinalistsRoundScore(0);
        setChatRoundScore(0);
        setHumanLastGuess(null);
        setRoundEndCountdown(null);
        setRoundScoreboardTitle(null);
        setPendingFinaleAfterPopup(false);
        setWinnerCelebration(null);
        setLeaderboardPopupPage(null);

        // Reset finalRoundScore & lastRoundDelta for clean Finale tally
        const resetPlayers = playersRef.current.map((p) => ({
          ...p,
          lastRoundDelta: 0,
          finalRoundScore: 0,
        }));
        playersRef.current = resetPlayers;
        setPlayers(resetPlayers);

        setPhase('FINAL_GUESSING');
        phaseRef.current = 'FINAL_GUESSING';
        setRoundBannerNote(
          `TOP 10 FINALE LIVE! Fire as many guesses as possible in ${duration}s — answers stay hidden until time is up!`
        );
        soundEngine.playRoundStart();

        startCountdown(duration, () => finishFinalRound());
        if (configRef.current.mode === 'simulated') {
          scheduleFinalBots(question, duration);
        }
      } catch (err) {
        console.error('[Survey Feud Live] Failed to load final round:', err);
        setRoundBannerNote('Could not load Finale board — please try again.');
      } finally {
        roundFetchInFlightRef.current = false;
      }
    },
    [
      clearAllTimers,
      clearTileAvatarTimers,
      finishFinalRound,
      pullNextFinalQuestion,
      scheduleFinalBots,
      startCountdown,
    ]
  );

  // =========================================================================
  // MAIN ROUND LOOP (3 TRIES + 5s AVATAR SHRINK + 15s ANSWER HOLD -> SCOREBOARD)
  // =========================================================================
  const beginMainTryRef = useRef<
    (tryNum: 1 | 2 | 3, question: SurveyQuestion, currentTiles: TileState[]) => void
  >(() => {});

  const finalizeMainRound = useCallback(() => {
    clearAllTimers();
    setRoundEndCountdown(null);

    const q = currentQuestionRef.current;
    recordInteractiveRoundCompleted(
      'feudint',
      `feud_r${roundNumberRef.current}_${q?.id || Date.now()}`
    );

    const threshold = configRef.current.threshold;
    const qualifiers = playersRef.current.filter((p) => p.score >= threshold);

    if (qualifiers.length >= 2) {
      const updatedPlayers = playersRef.current.map((p) => ({
        ...p,
        isFinalist: p.score >= threshold,
      }));
      playersRef.current = updatedPlayers;
      setPlayers(updatedPlayers);
      setPendingFinaleAfterPopup(true);
      setPhase('MAIN_ROUND_END');
      phaseRef.current = 'MAIN_ROUND_END';
      setRoundScoreboardTitle(`Round ${roundNumberRef.current} · Top 10 Finale Unlocked!`);
      setLeaderboardPopupPage('session');
      setRoundBannerNote(
        `${qualifiers.length} players reached ${threshold}+ pts — Top 10 Final Round unlocked!`
      );
      soundEngine.playVictoryFanfare();
    } else {
      setPendingFinaleAfterPopup(false);
      setPhase('MAIN_ROUND_END');
      phaseRef.current = 'MAIN_ROUND_END';
      setRoundScoreboardTitle(`Round ${roundNumberRef.current} · Current Round Scores`);
      setLeaderboardPopupPage('session');
      setRoundBannerNote(
        qualifiers.length === 1
          ? `${qualifiers[0].name} hit ${threshold}+ pts! Need 1 more qualifier to launch the Top 10 Finale.`
          : `Round ${roundNumberRef.current} complete! Review current round scores or start the next survey.`
      );
    }
  }, [clearAllTimers]);

  const startRoundEndAnswerHold = useCallback(
    (leadMessage: string) => {
      clearAllTimers();
      let remaining = 15;
      setRoundEndCountdown(remaining);
      setRoundBannerNote(`${leadMessage} Round scoreboard pops up in ${remaining}s...`);

      countdownIntervalRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (countdownIntervalRef.current !== null) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          finalizeMainRound();
          return;
        }
        setRoundEndCountdown(remaining);
        setRoundBannerNote(`${leadMessage} Round scoreboard pops up in ${remaining}s...`);
      }, 1000);
    },
    [clearAllTimers, finalizeMainRound]
  );

  const resolveMainTry = useCallback(
    (tryNum: 1 | 2 | 3) => {
      if (phaseRef.current !== 'MAIN_GUESSING') return;
      clearAllTimers();

      const question = currentQuestionRef.current;
      if (!question) return;

      setPhase('MAIN_REVEALING');
      phaseRef.current = 'MAIN_REVEALING';
      setRoundBannerNote(`Survey says... checking Try ${tryNum} submissions!`);

      const currentTiles = tilesRef.current;
      const alreadyRevealedIds = new Set(
        currentTiles.filter((t) => t.revealed).map((t) => t.answer.id)
      );

      // Map answerId -> list of players who hit it in this try
      const newlyHitMap = new Map<
        string,
        { answer: TileState['answer']; hitPlayers: Player[] }
      >();

      const evaluatedSubs: ChatSubmission[] = submissionsRef.current.map((sub) => {
        if (sub.phase !== 'main' || sub.tryNumber !== tryNum || sub.status !== 'pending') {
          return sub;
        }
        const validation = validateAnswer(sub.guess, question.answers);
        if (validation.matched && validation.answer) {
          const ans = validation.answer;
          if (alreadyRevealedIds.has(ans.id)) {
            return {
              ...sub,
              status: 'duplicate',
              matchedAnswerId: ans.id,
              matchedAnswerText: ans.text,
              similarity: validation.similarity,
            };
          }
          const playerObj = playersRef.current.find((p) => p.id === sub.playerId);
          if (playerObj) {
            const existingBucket = newlyHitMap.get(ans.id);
            if (existingBucket) {
              if (!existingBucket.hitPlayers.some((p) => p.id === playerObj.id)) {
                existingBucket.hitPlayers.push(playerObj);
              }
            } else {
              newlyHitMap.set(ans.id, { answer: ans, hitPlayers: [playerObj] });
            }
          }
          return {
            ...sub,
            status: 'hit',
            matchedAnswerId: ans.id,
            matchedAnswerText: ans.text,
            pointsAwarded: ans.points,
            similarity: validation.similarity,
          };
        }
        return {
          ...sub,
          status: 'miss',
        };
      });

      submissionsRef.current = evaluatedSubs;
      setSubmissions(evaluatedSubs);

      // Sort newly matched answers by rank (top survey answer flips first!)
      const newlyHitList = Array.from(newlyHitMap.values()).sort(
        (a, b) => a.answer.rank - b.answer.rank
      );

      // Staggered 3D tile flips + ascending Ding + live score crediting + 5s word->top-left+avatars reveal
      newlyHitList.forEach((item, idx) => {
        registerTimeout(() => {
          soundEngine.playDing(idx);

          const names = item.hitPlayers.map((p) => p.name);
          const guessers = item.hitPlayers.map(toTileGuesser);
          const pts = item.answer.points;

          setTiles((prev) => {
            const next = prev.map((t) =>
              t.answer.id === item.answer.id
                ? {
                    ...t,
                    revealed: true,
                    missed: false,
                    hitByNames: names,
                    hitByPlayers: guessers,
                    showGuesserAvatars: false,
                  }
                : t
            );
            tilesRef.current = next;
            return next;
          });

          // Show full answer words for 5 seconds, then shrink to top-left & display guesser profile pictures
          scheduleTileAvatarReveal([item.answer.id], 5000);

          const hitIds = new Set(item.hitPlayers.map((p) => p.id));
          setPlayers((prev) => {
            const next = prev.map((p) =>
              hitIds.has(p.id)
                ? {
                    ...p,
                    score: p.score + pts,
                    lastRoundDelta: p.lastRoundDelta + pts,
                  }
                : p
            );
            playersRef.current = next;
            return next;
          });

          // Credit real TikTok viewers' linked accounts
          for (const hp of item.hitPlayers) {
            if (!hp.isBot && hp.username) {
              creditInteractiveScoreByTikTokHandle({
                tiktokUsername: hp.username,
                gameId: 'feudint',
                pointsEarned: pts,
                reason: `Feud Live survey match: "${item.answer.text}" (+${pts} pts)`,
              });
            }
          }
        }, 380 + idx * 440);
      });

      const afterFlipsDelay =
        newlyHitList.length > 0 ? 380 + newlyHitList.length * 440 + 550 : 480;

      registerTimeout(() => {
        const allRevealedNow = tilesRef.current.every((t) => t.revealed);
        if (allRevealedNow) {
          startRoundEndAnswerHold('Board cleared!');
          return;
        }

        // Dramatic Red X Strike Slam for end of Try 1, 2, or 3
        setStrikesCount(tryNum);
        setRedXOverlay(tryNum);
        soundEngine.playBuzzer(tryNum);

        registerTimeout(() => {
          setRedXOverlay(null);

          if (tryNum < 3) {
            const nextTry = (tryNum + 1) as 2 | 3;
            beginMainTryRef.current(nextTry, question, tilesRef.current);
          } else {
            // End of Try 3: softly reveal unclaimed answers for 0 points, then hold board for 15s before scoreboard popup
            const missedIds = tilesRef.current
              .filter((t) => !t.revealed)
              .map((t) => t.answer.id);

            if (missedIds.length > 0) {
              setRoundBannerNote(
                'Strike Three! Revealing unclaimed survey answers (0 points)...'
              );
              missedIds.forEach((ansId, mIdx) => {
                registerTimeout(() => {
                  soundEngine.playRevealSoft();
                  setTiles((prev) => {
                    const next = prev.map((t) =>
                      t.answer.id === ansId
                        ? { ...t, revealed: true, missed: true }
                        : t
                    );
                    tilesRef.current = next;
                    return next;
                  });
                }, 260 + mIdx * 260);
              });
              registerTimeout(
                () => startRoundEndAnswerHold(`Round ${roundNumberRef.current} answers revealed!`),
                260 + missedIds.length * 260 + 600
              );
            } else {
              startRoundEndAnswerHold(`Round ${roundNumberRef.current} answers revealed!`);
            }
          }
        }, 1500);
      }, afterFlipsDelay);
    },
    [clearAllTimers, registerTimeout, scheduleTileAvatarReveal, startRoundEndAnswerHold]
  );

  const scheduleMainBots = useCallback(
    (question: SurveyQuestion, currentTiles: TileState[], tryNum: 1 | 2 | 3) => {
      const bots = playersRef.current.filter((p) => p.isBot);
      if (bots.length === 0) return;

      const unrevealed = currentTiles.filter((t) => !t.revealed).map((t) => t.answer);
      const maxDelayMs = Math.max(2500, (configRef.current.guessTimer - 2) * 1000);

      bots.forEach((bot) => {
        const delay = 900 + Math.floor(Math.random() * maxDelayMs);
        registerTimeout(() => {
          if (phaseRef.current !== 'MAIN_GUESSING' || tryNumberRef.current !== tryNum) {
            return;
          }
          if (submittedThisTryRef.current.has(bot.id)) return;
          submittedThisTryRef.current.add(bot.id);

          const guess = generateBotMainGuess(bot, question, unrevealed, tryNum);
          const sub: ChatSubmission = {
            id: makeId('sub'),
            playerId: bot.id,
            playerName: bot.name,
            avatarUrl: bot.avatarUrl,
            isHuman: false,
            isFinalist: bot.isFinalist,
            guess,
            timestamp: Date.now(),
            phase: 'main',
            tryNumber: tryNum,
            status: 'pending',
          };
          submissionsRef.current = [...submissionsRef.current.slice(-119), sub];
          setSubmissions(submissionsRef.current);
        }, delay);
      });
    },
    [registerTimeout]
  );

  const beginMainTry = useCallback(
    (tryNum: 1 | 2 | 3, question: SurveyQuestion, currentTiles: TileState[]) => {
      clearAllTimers();
      setRoundReminderCountdown(null);
      submittedThisTryRef.current = new Set();
      setHumanLastGuess(null);
      setTryNumber(tryNum);
      tryNumberRef.current = tryNum;
      setPhase('MAIN_GUESSING');
      phaseRef.current = 'MAIN_GUESSING';

      const duration = configRef.current.guessTimer;
      setRoundBannerNote(
        configRef.current.mode === 'tiktok'
          ? `Try ${tryNum} of 3 is OPEN (${duration}s) — TikTok chat: type 1 survey guess now!`
          : `Try ${tryNum} of 3 is OPEN (${duration}s) — Submit your guess before the clock hits zero!`
      );

      startCountdown(duration, () => resolveMainTry(tryNum));

      if (configRef.current.mode === 'simulated') {
        scheduleMainBots(question, currentTiles, tryNum);
      }
    },
    [clearAllTimers, resolveMainTry, scheduleMainBots, startCountdown]
  );

  beginMainTryRef.current = beginMainTry;

  const startMainRound = useCallback(
    (question: SurveyQuestion, nextRoundNumber: number) => {
      clearAllTimers();
      clearTileAvatarTimers();
      const initialTiles = createInitialTiles(question);

      currentQuestionRef.current = question;
      setCurrentQuestion(question);
      tilesRef.current = initialTiles;
      setTiles(initialTiles);
      setRoundNumber(nextRoundNumber);
      roundNumberRef.current = nextRoundNumber;
      setTryNumber(1);
      tryNumberRef.current = 1;
      setTimeLeft(configRef.current.guessTimer);
      setStrikesCount(0);
      setRedXOverlay(null);
      setSubmissions([]);
      submissionsRef.current = [];
      setRoundEndCountdown(null);
      setRoundScoreboardTitle(null);
      setPendingFinaleAfterPopup(false);
      setLeaderboardPopupPage(null);

      const clearedDeltas = playersRef.current.map((p) => ({
        ...p,
        lastRoundDelta: 0,
      }));
      playersRef.current = clearedDeltas;
      setPlayers(clearedDeltas);

      // 5-second pre-round reminder before the round timer starts
      setPhase('MAIN_ROUND_REMINDER');
      phaseRef.current = 'MAIN_ROUND_REMINDER';
      setRoundBannerNote(
        'Reminder: Your first guess is taken — only one guess is allowed per strike!'
      );

      let remaining = 5;
      setRoundReminderCountdown(remaining);
      soundEngine.playTick(false);

      countdownIntervalRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (countdownIntervalRef.current !== null) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          setRoundReminderCountdown(null);
          soundEngine.playRoundStart();
          beginMainTry(1, question, initialTiles);
        } else {
          setRoundReminderCountdown(remaining);
          soundEngine.playTick(false);
        }
      }, 1000);
    },
    [beginMainTry, clearAllTimers, clearTileAvatarTimers]
  );

  // Start / Restart Full Show
  const startNewGame = useCallback(async () => {
    if (roundFetchInFlightRef.current) return;
    soundEngine.unlock();
    const allowed = tryConsumeOrCheckNextRound('feudint');
    if (!allowed) {
      setAutoPlay(false);
      return;
    }

    roundFetchInFlightRef.current = true;
    try {
      clearAllTimers();
      clearTileAvatarTimers();

      let initialPlayers: Player[] = [];
      if (configRef.current.mode === 'simulated') {
        initialPlayers = createSimulatedPlayers(configRef.current.humanName);
      } else if (configRef.current.mode === 'host') {
        initialPlayers = createHostModePlayers();
      } else {
        initialPlayers = [];
      }

      playersRef.current = initialPlayers;
      setPlayers(initialPlayers);
      setFinalistsRoundScore(0);
      setChatRoundScore(0);
      setLeaderboardPopupPage(null);
      setRoundEndCountdown(null);
      setRoundScoreboardTitle(null);
      setPendingFinaleAfterPopup(false);
      setWinnerCelebration(null);

      const firstQuestion = await pullNextMainQuestion();
      startMainRound(firstQuestion, 1);
    } catch (err) {
      console.error('[Survey Feud Live] Failed to start game:', err);
      setRoundBannerNote('Could not load survey board — please try again.');
    } finally {
      roundFetchInFlightRef.current = false;
    }
  }, [clearAllTimers, clearTileAvatarTimers, pullNextMainQuestion, startMainRound]);

  const startAutomatedGame = useCallback(() => {
    setAutoPlay(true);
    try {
      window.localStorage.setItem('feudint_autoplay_v1', '1');
    } catch {
      // Ignore storage errors
    }
    void startNewGame();
  }, [startNewGame]);

  const handleNextMainRound = useCallback(async () => {
    if (roundFetchInFlightRef.current) return;
    const allowed = tryConsumeOrCheckNextRound('feudint');
    if (!allowed) {
      setAutoPlay(false);
      return;
    }
    roundFetchInFlightRef.current = true;
    try {
      setLeaderboardPopupPage(null);
      const nextQ = await pullNextMainQuestion();
      startMainRound(nextQ, roundNumberRef.current + 1);
    } catch (err) {
      console.error('[Survey Feud Live] Failed to load next round:', err);
      setRoundBannerNote('Could not load next survey board — please try again.');
    } finally {
      roundFetchInFlightRef.current = false;
    }
  }, [pullNextMainQuestion, startMainRound]);

  const handleOpenFinalTransition = useCallback(() => {
    setLeaderboardPopupPage(null);
    setPendingFinaleAfterPopup(false);
    setPhase('FINAL_TRANSITION');
    phaseRef.current = 'FINAL_TRANSITION';
  }, []);

  // Stable refs for autonomous phase transitions
  const autoActionsRef = useRef({
    handleNextMainRound,
    handleOpenFinalTransition,
    startFinalRound,
    startNewGame,
  });
  autoActionsRef.current = {
    handleNextMainRound,
    handleOpenFinalTransition,
    startFinalRound,
    startNewGame,
  };

  // Autonomous progression through host pause points (MAIN_ROUND_END, FINAL_TRANSITION, GAME_OVER)
  useEffect(() => {
    if (isOverlay || !autoPlay) {
      setAutoAdvanceCountdown(null);
      return;
    }

    let delaySeconds: number | null = null;
    if (phase === 'MAIN_ROUND_END') {
      delaySeconds = 8;
    } else if (phase === 'FINAL_TRANSITION') {
      delaySeconds = 8;
    } else if (phase === 'GAME_OVER') {
      delaySeconds = 12;
    }

    if (delaySeconds === null) {
      setAutoAdvanceCountdown(null);
      return;
    }

    let remaining = delaySeconds;
    setAutoAdvanceCountdown(remaining);

    const intervalId = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setAutoAdvanceCountdown(null);
        if (phase === 'MAIN_ROUND_END') {
          if (pendingFinaleAfterPopup) {
            autoActionsRef.current.handleOpenFinalTransition();
          } else {
            autoActionsRef.current.handleNextMainRound();
          }
        } else if (phase === 'FINAL_TRANSITION') {
          autoActionsRef.current.startFinalRound();
        } else if (phase === 'GAME_OVER') {
          autoActionsRef.current.startNewGame();
        }
      } else {
        setAutoAdvanceCountdown(remaining);
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [autoPlay, isOverlay, pendingFinaleAfterPopup, phase]);

  // =========================================================================
  // SUBMISSIONS: LIVE TIKTOK CHAT, HUMAN PLAYER, HOST MANUAL & BULK PASTE
  // =========================================================================
  const submitGuessForPlayer = useCallback(
    (player: Player, rawGuess: string) => {
      const trimmed = rawGuess.trim();
      if (!trimmed || startsWithPunctuation(trimmed)) return;

      if (phaseRef.current === 'MAIN_GUESSING') {
        if (submittedThisTryRef.current.has(player.id)) return;
        submittedThisTryRef.current.add(player.id);
        if (player.isHuman && configRef.current.mode === 'simulated') {
          setHumanLastGuess(trimmed);
        }
        const sub: ChatSubmission = {
          id: makeId('sub'),
          playerId: player.id,
          playerName: player.name,
          avatarUrl: player.avatarUrl,
          isHuman: player.isHuman,
          isFinalist: player.isFinalist,
          guess: trimmed,
          timestamp: Date.now(),
          phase: 'main',
          tryNumber: tryNumberRef.current,
          status: 'pending',
        };
        submissionsRef.current = [...submissionsRef.current.slice(-119), sub];
        setSubmissions(submissionsRef.current);
        return;
      }

      if (phaseRef.current === 'FINAL_GUESSING') {
        processFinalGuess(player, trimmed);
      }
    },
    [processFinalGuess]
  );

  const handleHumanSubmit = useCallback(
    (guess: string) => {
      soundEngine.unlock();
      const human = playersRef.current.find((p) => p.isHuman);
      if (!human) return;
      submitGuessForPlayer(human, guess);
    },
    [submitGuessForPlayer]
  );

  const handleHostSubmitSingle = useCallback(
    (playerName: string, guess: string) => {
      const trimmedGuess = guess.trim();
      if (!trimmedGuess || startsWithPunctuation(trimmedGuess)) return;
      soundEngine.unlock();
      const player = ensurePlayer({
        username: playerName,
        name: playerName,
        isHuman: configRef.current.mode === 'host',
        isBot: false,
      });
      submitGuessForPlayer(player, trimmedGuess);
    },
    [ensurePlayer, submitGuessForPlayer]
  );

  const handleHostSubmitBulk = useCallback(
    (rawText: string): number => {
      soundEngine.unlock();
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let added = 0;
      for (const line of lines) {
        const sepIdx = line.indexOf(':');
        let name = 'Viewer';
        let guess = line;
        if (sepIdx > 0) {
          name = line.slice(0, sepIdx).trim() || 'Viewer';
          guess = line.slice(sepIdx + 1).trim();
        }
        if (!guess || startsWithPunctuation(guess)) continue;
        const player = ensurePlayer({
          username: name,
          name,
          isHuman: configRef.current.mode === 'host',
          isBot: false,
        });
        submitGuessForPlayer(player, guess);
        added += 1;
      }
      return added;
    },
    [ensurePlayer, submitGuessForPlayer]
  );

  // Incoming TikTok LIVE Chat Event Handler
  const handleIncomingTikTokEvent = useCallback(
    (ev: IncomingTikTokChatEvent) => {
      if (isOverlay) return;
      if (ev.username) {
        captureLiveTikTokPlayerAvatar(ev.username, ev.avatarUrl);
      }
      if (ev.type !== 'chat') return;
      const comment = (ev.comment || '').trim();
      if (!comment || startsWithPunctuation(comment)) return;
      if (
        phaseRef.current !== 'MAIN_GUESSING' &&
        phaseRef.current !== 'FINAL_GUESSING'
      ) {
        return;
      }

      const viewer = ensurePlayer({
        username: ev.username,
        name: ev.nickname || ev.username,
        avatarUrl: ev.avatarUrl,
        isHuman: false,
        isBot: false,
      });
      submitGuessForPlayer(viewer, comment);
    },
    [ensurePlayer, isOverlay, submitGuessForPlayer]
  );

  const handleIncomingRef = useRef(handleIncomingTikTokEvent);
  handleIncomingRef.current = handleIncomingTikTokEvent;

  // Attach Resilient TikTok LIVE Chat Listeners (stable across entire session)
  useEffect(() => {
    if (isOverlay) return;
    const deduplicator = createEventDeduplicator();
    const detach = attachResilientChatListeners({
      gameId: 'feudint',
      deduplicator,
      onStatus: (status) => {
        if (status.reconnecting) {
          setIsLiveConnected(true);
          setIsLiveConnecting(false);
          if (status.notice) setLiveError(status.notice);
          if (status.username) setLiveHandle(status.username);
          return;
        }
        setIsLiveConnected(Boolean(status.connected));
        setIsLiveConnecting(false);
        if (status.error) {
          setLiveError(status.error);
        } else if (
          status.rateLimited ||
          (status.connectionMode === 'relay' && status.notice)
        ) {
          setLiveError(
            status.notice || 'Direct TikTok connection unavailable — webhook relay active.'
          );
          if (status.username) setLiveHandle(status.username);
        } else if (status.connected) {
          setLiveError(null);
          if (status.username) setLiveHandle(status.username);
        }
      },
      onChat: (ev) => {
        touchActiveInteractiveStreamerSession();
        setWsMessageCount((c) => c + 1);
        const handle = String(ev?.uniqueId || ev?.nickname || '').trim();
        const comment = String(ev?.comment || '').trim();
        if (!handle || !comment) return;
        handleIncomingRef.current({
          type: 'chat',
          username: handle,
          nickname: String(ev?.nickname || handle),
          avatarUrl: ev?.profilePictureUrl || undefined,
          comment,
        });
      },
    });
    return () => detach();
  }, [isOverlay]);

  // Global window.onTikTokChatMessage hook
  useEffect(() => {
    if (isOverlay) return;
    (window as any).onTikTokChatMessage = (payload: any) => {
      if (!payload || typeof payload !== 'object') return;
      const username = String(payload.username || payload.nickname || '').trim();
      const comment = String(payload.comment || '').trim();
      if (!username || !comment) return;
      handleIncomingRef.current({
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

  // Direct TikTok LIVE Connect / Disconnect / Force Reconnect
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
        gameId: 'feudint',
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
    void liveChatBridge.disconnectStream('feudint', liveSessionId);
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
        gameId: 'feudint',
      },
      () => {
        setIsLiveConnecting(false);
      }
    );
  }, [liveHandle, liveSessionId]);

  // Local TikFinity WebSocket Connect / Disconnect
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
          handleIncomingRef.current(parsed);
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

  // Host Extra Utilities: Click-to-Reveal Tile, Custom Question, Test Chat Burst
  const handleHostRevealTile = useCallback((answerId: string) => {
    if (phaseRef.current === 'FINAL_GUESSING') return;
    soundEngine.unlock();
    soundEngine.playDing(0);
    setTiles((prev) => {
      const next = prev.map((t) =>
        t.answer.id === answerId
          ? {
              ...t,
              revealed: true,
              missed: false,
              hitByNames: t.hitByNames.length > 0 ? t.hitByNames : ['Host Reveal'],
            }
          : t
      );
      tilesRef.current = next;
      return next;
    });
  }, []);

  const handleLoadCustomQuestion = useCallback(
    (question: SurveyQuestion) => {
      soundEngine.unlock();
      if (question.type === 'final') {
        startFinalRound(question);
      } else {
        startMainRound(question, roundNumberRef.current + (phaseRef.current === 'SETUP' ? 0 : 1));
      }
    },
    [startFinalRound, startMainRound]
  );

  const handleTriggerBotBurst = useCallback(() => {
    const q = currentQuestionRef.current;
    if (!q) return;
    if (phaseRef.current !== 'MAIN_GUESSING' && phaseRef.current !== 'FINAL_GUESSING') {
      return;
    }
    const unrevealed = tilesRef.current.filter((t) => !t.revealed).map((t) => t.answer);
    const sampleNames = ['NoraLIVE', 'KaiPlayz', 'LunaQuiz', 'TheoVibes'];
    sampleNames.forEach((name, idx) => {
      registerTimeout(() => {
        if (phaseRef.current !== 'MAIN_GUESSING' && phaseRef.current !== 'FINAL_GUESSING') {
          return;
        }
        const p = ensurePlayer({ username: name.toLowerCase(), name, isBot: true });
        const guess =
          phaseRef.current === 'FINAL_GUESSING'
            ? generateBotFinalGuess(p, q, unrevealed)
            : generateBotMainGuess(p, q, unrevealed, tryNumberRef.current);
        submitGuessForPlayer(p, guess);
      }, idx * 260);
    });
  }, [ensurePlayer, registerTimeout, submitGuessForPlayer]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.unlock();
  };

  // Sorted players for Leaderboard & Overlay
  const sortedPlayers = useMemo(() => {
    return [...players].sort(
      (a, b) =>
        b.score - a.score ||
        b.finalRoundScore - a.finalRoundScore ||
        a.name.localeCompare(b.name)
    );
  }, [players]);

  const humanPlayer = useMemo(() => players.find((p) => p.isHuman), [players]);
  const humanSubmittedThisTry = Boolean(
    humanPlayer && submittedThisTryRef.current.has(humanPlayer.id)
  );
  const finalists = useMemo(() => sortedPlayers.filter((p) => p.isFinalist), [sortedPlayers]);
  const remainingChat = useMemo(
    () => sortedPlayers.filter((p) => !p.isFinalist),
    [sortedPlayers]
  );

  const isFinalPhase =
    phase === 'FINAL_TRANSITION' ||
    phase === 'FINAL_GUESSING' ||
    phase === 'FINAL_REVEALING' ||
    phase === 'FINAL_WINNER_CELEBRATION' ||
    phase === 'GAME_OVER';
  const isGuessing = phase === 'MAIN_GUESSING' || phase === 'FINAL_GUESSING';
  const maxTimer = isFinalPhase ? config.finalTimer : config.guessTimer;
  const timerPct =
    maxTimer > 0 ? Math.max(0, Math.min(100, (timeLeft / maxTimer) * 100)) : 0;
  const isUrgent = isGuessing && timeLeft <= 5 && timeLeft > 0;

  const autoAdvanceNote = useMemo(() => {
    if (!autoPlay || autoAdvanceCountdown === null) return null;
    if (phase === 'MAIN_ROUND_END') {
      return pendingFinaleAfterPopup
        ? `Auto-Run · Launching Top 10 Finale in ${autoAdvanceCountdown}s`
        : `Auto-Run · Next Survey Round in ${autoAdvanceCountdown}s`;
    }
    if (phase === 'FINAL_TRANSITION') {
      return `Auto-Run · Starting Top 10 Challenge in ${autoAdvanceCountdown}s`;
    }
    if (phase === 'GAME_OVER') {
      return `Auto-Run · Starting Next Show in ${autoAdvanceCountdown}s`;
    }
    return null;
  }, [autoAdvanceCountdown, autoPlay, pendingFinaleAfterPopup, phase]);

  // Build Overlay Snapshot & Sync with /overlay Browser Source
  const localOverlaySnapshot = useMemo<FeudOverlaySnapshot>(() => {
    return {
      phase,
      mode: config.mode,
      roundNumber,
      tryNumber,
      strikesCount,
      redXOverlay,
      roundReminderCountdown,
      timeLeft,
      maxTimer,
      threshold: config.threshold,
      prompt: currentQuestion?.prompt || 'Type your survey guess in TikTok chat!',
      category: currentQuestion?.category || 'Feud Live',
      roundBannerNote,
      tiles,
      finalistsRoundScore,
      chatRoundScore,
      topPlayers: sortedPlayers.slice(0, 10).map((p) => ({
        id: p.id,
        username: p.username,
        name: p.name,
        avatarUrl: p.avatarUrl,
        score: p.score,
        lastRoundDelta: p.lastRoundDelta,
        isFinalist: p.isFinalist,
        finalRoundScore: p.finalRoundScore,
      })),
      hofTop10: hofEntries.slice(0, 10),
      leaderboardPopupPage,
      roundScoreboardTitle,
      winnerCelebration,
      recentSubmissions: submissions.slice(-6).map((s) => ({
        id: s.id,
        playerName: s.playerName,
        avatarUrl: s.avatarUrl,
        guess: s.guess,
        status: s.status,
        matchedAnswerText: s.matchedAnswerText,
        pointsAwarded: s.pointsAwarded,
      })),
      isLiveConnected,
      liveHandle,
      darkMode,
      autoPlay,
      autoAdvanceCountdown,
      autoAdvanceNote,
    };
  }, [
    phase,
    config.mode,
    config.threshold,
    roundNumber,
    tryNumber,
    strikesCount,
    redXOverlay,
    roundReminderCountdown,
    timeLeft,
    maxTimer,
    currentQuestion,
    roundBannerNote,
    tiles,
    finalistsRoundScore,
    chatRoundScore,
    sortedPlayers,
    hofEntries,
    leaderboardPopupPage,
    roundScoreboardTitle,
    winnerCelebration,
    submissions,
    isLiveConnected,
    liveHandle,
    darkMode,
    autoPlay,
    autoAdvanceCountdown,
    autoAdvanceNote,
  ]);

  const effectiveStreamerHandle =
    overlayConfig.streamer || liveHandle || activeStreamerSession?.username || '';

  useOverlaySync<FeudOverlaySnapshot>({
    gameId: 'feudint',
    streamer: effectiveStreamerHandle,
    channel: overlayConfig.channel,
    isOverlay,
    localState: isOverlay ? null : localOverlaySnapshot,
    onSyncedState: (incoming) => {
      if (!incoming) return;
      setSyncedSnapshot(incoming);
    },
  });

  // Render Pure 9:16 TikTok LIVE Overlay when opened with /overlay
  if (isOverlay) {
    return (
      <OverlayStage
        snapshot={syncedSnapshot || localOverlaySnapshot}
        isTransparent={overlayConfig.bg === 'transparent'}
      />
    );
  }

  // Render Studio Setup Screen
  if (phase === 'SETUP') {
    return (
      <>
        <SetupScreen
          config={config}
          onChangeConfig={setConfig}
          onStartGame={startNewGame}
          muted={muted}
          onToggleMute={handleToggleMute}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          liveHandle={liveHandle}
          onChangeLiveHandle={setLiveHandle}
          isLiveConnected={isLiveConnected}
          isLiveConnecting={isLiveConnecting}
          liveError={liveError}
          onConnectLive={handleConnectLive}
          onDisconnectLive={handleDisconnectLive}
          memberLabel={memberLabel}
          onOpenAuth={() => setAuthModalOpen(true)}
          dailyStreak={dailyStreak}
          streamerHandle={effectiveStreamerHandle}
          autoPlay={autoPlay}
          onToggleAutoPlay={toggleAutoPlay}
          onStartAutomatedGame={startAutomatedGame}
        />
        <UnifiedAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          user={currentUser}
          initialTab="account"
        />
      </>
    );
  }

  return (
    <div
      className={`feudint-root min-h-dvh flex flex-col transition-colors ${
        darkMode ? 'feud-stage-dark' : 'feud-stage-light'
      }`}
    >
      {/* Top Missing Piece Broadcast Header */}
      <header
        className={`w-full border-b px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 backdrop-blur-md sticky top-0 z-30 ${
          darkMode
            ? 'border-[#F6C915]/25 bg-[#160524]/94 text-white'
            : 'border-[#DFCEEE] bg-white/94 text-[#220636]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/interactive-games"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Interactive</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/45 shrink-0"
            />
            <span className="font-feud-display text-lg sm:text-xl font-bold tracking-wider uppercase whitespace-nowrap shrink-0">
              FEUD <span className="text-[#F6C915]">LIVE</span>
            </span>
          </div>

          {/* Live Status Chip (opens Host Controls) */}
          <button
            type="button"
            onClick={() => setHostDrawerOpen(true)}
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
              isLiveConnected || wsStatus === 'CONNECTED'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-white/15 text-[#D8C5EC]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${
                isLiveConnected || wsStatus === 'CONNECTED'
                  ? 'text-emerald-400 animate-pulse'
                  : 'text-[#F6C915]'
              }`}
            />
            <span>
              {isLiveConnected && liveHandle
                ? `@${liveHandle} LIVE`
                : wsStatus === 'CONNECTED'
                ? 'TikFinity WS'
                : config.mode === 'simulated'
                ? 'Simulated Chat'
                : config.mode === 'host'
                ? 'Local Host'
                : 'Connect TikTok'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Autonomous Show Mode Toggle */}
          <button
            type="button"
            onClick={toggleAutoPlay}
            title="Automatically advance rounds, launch the Top 10 Finale, and start new shows hands-free"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
              autoPlay
                ? 'bg-emerald-500 border-emerald-300 text-[#052E16] shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-white/20 text-[#E5D8F5]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <Repeat className={`w-3.5 h-3.5 ${autoPlay ? 'animate-spin' : ''}`} style={autoPlay ? { animationDuration: '6s' } : undefined} />
            <span>
              {autoPlay
                ? autoAdvanceCountdown !== null
                  ? `Auto (${autoAdvanceCountdown}s)`
                  : 'Auto: ON'
                : 'Automate'}
            </span>
          </button>

          {/* Centered Top 10 Session / All-Time Leaderboard Pop-Up Trigger */}
          <button
            type="button"
            onClick={() =>
              setLeaderboardPopupPage((prev) => (prev ? null : 'session'))
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
              leaderboardPopupPage
                ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830]'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/40 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leaderboard</span>
          </button>

          <LiveOverlayButton
            gameTitle="Feud Live"
            gameSlug="feud"
            streamerHandle={effectiveStreamerHandle}
            recommendedSize="715 × 760 or 1430 × 1520"
            label="Overlay"
          />

          <DailyStreakBadge
            streak={dailyStreak.streak}
            solvedToday={dailyStreak.solvedToday}
            variant={darkMode ? 'amber-dark' : 'amber-light'}
            compact
          />

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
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
            onClick={() => setAuthModalOpen(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer max-w-[120px] ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/30 text-white'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#220636]'
            }`}
          >
            <UserProfileIcon user={currentUser} className="w-4 h-4 text-[#F6C915] shrink-0" />
            <span className="truncate hidden xl:inline">{memberLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearAllTimers();
              clearTileAvatarTimers();
              setRoundReminderCountdown(null);
              setRoundEndCountdown(null);
              setWinnerCelebration(null);
              setPhase('SETUP');
              phaseRef.current = 'SETUP';
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
              darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-white/15 text-[#E5D8F5]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Setup</span>
          </button>

          <button
            type="button"
            onClick={() => setHostDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] text-xs font-extrabold uppercase tracking-wider cursor-pointer shadow hover:brightness-105 whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Host</span>
          </button>
        </div>
      </header>

      {/* Main Broadcast Layout: Left Studio Board (8 cols) + Right Live Chat & Standings (4 cols) */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Main Stage (with centered Leaderboard Pop-Up container) */}
        <section className="lg:col-span-8 relative flex flex-col gap-3.5 min-w-0">
          {/* Prompt & Countdown Card */}
          <div
            className={`rounded-2xl border px-4 sm:px-5 py-3.5 space-y-2.5 ${
              darkMode
                ? 'bg-[#1A052C]/92 border-[#F6C915]/30 text-white'
                : 'bg-white border-[#DFCEEE] text-[#220636] shadow-sm'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#D97706] dark:text-[#FFE47A]">
                {isFinalPhase ? (
                  <Flame className="w-4 h-4 text-[#F6C915]" />
                ) : (
                  <Crown className="w-4 h-4 text-[#F6C915]" />
                )}
                <span>
                  {isFinalPhase
                    ? 'Top 10 Final Round'
                    : `Round ${roundNumber} · Try ${tryNumber} of 3`}
                </span>
                <span className="opacity-50">·</span>
                <span className={darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'}>
                  {currentQuestion?.category || 'Survey'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Host Reveal / End Early Button */}
                {phase === 'MAIN_GUESSING' && (
                  <button
                    type="button"
                    onClick={() => resolveMainTry(tryNumber)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                      darkMode
                        ? 'bg-[#2B0944] hover:bg-[#3E1063] border-[#F6C915]/45 text-[#FFE47A]'
                        : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
                    }`}
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>Reveal Now</span>
                  </button>
                )}

                {phase === 'FINAL_GUESSING' && (
                  <button
                    type="button"
                    onClick={finishFinalRound}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>End Finale</span>
                  </button>
                )}

                {/* Countdown Timer Pill */}
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-feud-mono text-sm sm:text-base font-bold tabular-nums ${
                    isUrgent
                      ? 'bg-red-950/85 border-red-400 text-red-200 animate-pulse'
                      : isGuessing
                      ? 'bg-[#2B0944] border-[#F6C915]/60 text-[#FFE47A]'
                      : darkMode
                      ? 'bg-[#140322] border-white/15 text-[#C8B2DE]'
                      : 'bg-[#F4ECFC] border-[#D7C4EC] text-[#4C266D]'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{String(timeLeft).padStart(2, '0')}s</span>
                </div>
              </div>
            </div>

            <h1 className="font-feud-display text-2xl sm:text-3xl font-bold uppercase tracking-wide leading-tight text-balance">
              {currentQuestion?.prompt}
            </h1>

            {/* Smooth Countdown Bar */}
            <div
              className={`w-full h-2 rounded-full overflow-hidden ${
                darkMode ? 'bg-[#12031E]' : 'bg-[#EFE6FA]'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-700 ease-linear ${
                  isUrgent
                    ? 'bg-red-500'
                    : isFinalPhase
                    ? 'bg-gradient-to-r from-emerald-400 to-[#F6C915]'
                    : 'bg-gradient-to-r from-[#D4A437] to-[#FFE47A]'
                }`}
                style={{ width: isGuessing ? `${timerPct}%` : '0%' }}
              />
            </div>
          </div>

          {/* Centerpiece Missing Piece Feud Board */}
          <FeudBoard
            tiles={tiles}
            isFinalRound={isFinalPhase}
            hideFinalScores={phase === 'FINAL_GUESSING'}
            strikesCount={strikesCount}
            finalistsRoundScore={finalistsRoundScore}
            chatRoundScore={chatRoundScore}
            onHostRevealTile={handleHostRevealTile}
          />

          {/* Bottom Stage Action Bar */}
          <div
            className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
              darkMode
                ? 'bg-[#1A052C]/92 border-[#F6C915]/25 text-white'
                : 'bg-white border-[#DFCEEE] text-[#220636] shadow-sm'
            }`}
          >
            <p className="text-xs sm:text-sm font-semibold">
              {roundBannerNote || 'Host tip: click any unrevealed tile to manually flip it open.'}
            </p>

            <div className="flex items-center gap-2 shrink-0">
              {roundEndCountdown !== null && phase === 'MAIN_REVEALING' && (
                <button
                  type="button"
                  onClick={finalizeMainRound}
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-sm font-bold uppercase tracking-wider shadow hover:brightness-105 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Show Scoreboard ({roundEndCountdown}s)</span>
                </button>
              )}

              {phase === 'FINAL_REVEALING' && (
                <button
                  type="button"
                  onClick={() =>
                    launchWinnerCelebration(finalistsRoundScore, chatRoundScore)
                  }
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-sm font-bold uppercase tracking-wider shadow hover:brightness-105 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Crown Winner Now</span>
                </button>
              )}

              {phase === 'MAIN_ROUND_END' && pendingFinaleAfterPopup && (
                <button
                  type="button"
                  onClick={handleOpenFinalTransition}
                  className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-base font-bold uppercase tracking-wider shadow-lg hover:brightness-105 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Flame className="w-4 h-4" />
                  <span>
                    {autoAdvanceCountdown !== null
                      ? `Launch Top 10 Finale (${autoAdvanceCountdown}s)`
                      : 'Launch Top 10 Finale'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {phase === 'MAIN_ROUND_END' && !pendingFinaleAfterPopup && (
                <button
                  type="button"
                  onClick={handleNextMainRound}
                  className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-base font-bold uppercase tracking-wider shadow-lg hover:brightness-105 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {autoAdvanceCountdown !== null
                      ? `Next Survey Round (${autoAdvanceCountdown}s)`
                      : 'Next Survey Round'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Centered Leaderboard Pop-Up over the Main Board */}
          <LeaderboardPopupModal
            page={leaderboardPopupPage}
            sessionPlayers={sortedPlayers.slice(0, 10)}
            allTimePlayers={hofEntries.slice(0, 10)}
            roundScoreboardTitle={roundScoreboardTitle}
            autoAdvanceNote={autoAdvanceNote}
            primaryActionLabel={
              phase === 'MAIN_ROUND_END'
                ? pendingFinaleAfterPopup
                  ? autoAdvanceCountdown !== null
                    ? `Launch Top 10 Finale (${autoAdvanceCountdown}s)`
                    : 'Launch Top 10 Finale'
                  : autoAdvanceCountdown !== null
                  ? `Next Survey Round (${autoAdvanceCountdown}s)`
                  : 'Next Survey Round'
                : null
            }
            primaryActionIsFinale={phase === 'MAIN_ROUND_END' && pendingFinaleAfterPopup}
            onPrimaryAction={
              phase === 'MAIN_ROUND_END'
                ? pendingFinaleAfterPopup
                  ? handleOpenFinalTransition
                  : handleNextMainRound
                : undefined
            }
            onChangePage={(p) => setLeaderboardPopupPage(p)}
            onClose={() => setLeaderboardPopupPage(null)}
          />
        </section>

        {/* Right Side Panel: Live Chat + Standings / HOF */}
        <div className="lg:col-span-4 min-w-0">
          <SidePanel
            mode={config.mode}
            phase={phase}
            tryNumber={tryNumber}
            threshold={config.threshold}
            players={players}
            hofEntries={hofEntries}
            submissions={submissions}
            humanPlayer={humanPlayer}
            humanSubmittedThisTry={humanSubmittedThisTry}
            humanLastGuess={humanLastGuess}
            darkMode={darkMode}
            isLeaderboardPopupOpen={Boolean(leaderboardPopupPage)}
            onToggleLeaderboardPopup={() =>
              setLeaderboardPopupPage((prev) => (prev ? null : 'session'))
            }
            onHumanSubmit={handleHumanSubmit}
            onHostSubmitSingle={handleHostSubmitSingle}
            onHostSubmitBulk={handleHostSubmitBulk}
          />
        </div>
      </main>

      {/* Full-Screen Dramatic Red X Strike Overlay */}
      <RedXOverlay count={redXOverlay} />

      {/* 3-Second Pre-Round Reminder Popup */}
      <RoundReminderPopup
        secondsLeft={roundReminderCountdown}
        roundNumber={roundNumber}
      />

      {/* Top 10 Final Transition Modal */}
      {phase === 'FINAL_TRANSITION' && (
        <FinalTransitionModal
          finalists={finalists}
          remainingChat={remainingChat}
          threshold={config.threshold}
          finalTimer={config.finalTimer}
          autoAdvanceCountdown={autoAdvanceCountdown}
          onStartFinal={() => startFinalRound()}
        />
      )}

      {/* 8-Second Final Winner Celebration Popup -> Auto-transitions to Scoreboard */}
      {phase === 'FINAL_WINNER_CELEBRATION' && winnerCelebration && (
        <FinalWinnerPopup
          data={winnerCelebration}
          onViewScoreboardNow={openFinalScoreboardNow}
        />
      )}

      {/* Celebratory Grand Champion & Finalists vs. Chat Scoreboard Modal */}
      {phase === 'GAME_OVER' && (
        <FinalScoreboardModal
          players={players}
          finalistsRoundScore={finalistsRoundScore}
          chatRoundScore={chatRoundScore}
          autoAdvanceCountdown={autoAdvanceCountdown}
          onPlayAgain={startNewGame}
          onBackToSetup={() => {
            clearAllTimers();
            clearTileAvatarTimers();
            setWinnerCelebration(null);
            setPhase('SETUP');
            phaseRef.current = 'SETUP';
          }}
        />
      )}

      {/* Host Studio Controls Drawer */}
      <HostDrawer
        open={hostDrawerOpen}
        onClose={() => setHostDrawerOpen(false)}
        config={config}
        onChangeConfig={setConfig}
        liveHandle={liveHandle}
        onChangeLiveHandle={setLiveHandle}
        isLiveConnected={isLiveConnected}
        isLiveConnecting={isLiveConnecting}
        liveError={liveError}
        onConnectLive={handleConnectLive}
        onDisconnectLive={handleDisconnectLive}
        onForceReconnectLive={handleForceReconnectLive}
        wsUrl={wsUrl}
        onChangeWsUrl={setWsUrl}
        wsStatus={wsStatus}
        wsError={wsError}
        wsMessageCount={wsMessageCount}
        onConnectWs={handleConnectWs}
        onDisconnectWs={handleDisconnectWs}
        onLoadCustomQuestion={handleLoadCustomQuestion}
        onTriggerBotBurst={handleTriggerBotBurst}
        onRestartMatch={startNewGame}
      />

      {/* Unified Missing Piece Account Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={currentUser}
        initialTab="account"
      />
    </div>
  );
}
