import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Bot,
  Eye,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sliders,
  Sun,
  Terminal,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import '@/flipgrid/shared/flipgrid.css';
import type {
  ActiveTurn,
  BoardSize,
  ChatFeedItem,
  ChatSource,
  FlipGridOverlaySnapshot,
  GamePhase,
  HostSettings,
  PlayerScore,
  QueuedGuess,
  SoundCue,
  TileMode,
  TileState,
} from '@/flipgrid/shared/types';
import {
  buildShuffledTiles,
  getColumnLabels,
  getGridDimension,
  parseGuessCoordinates,
} from '@/flipgrid/shared/tiles';
import { flipGridAudio } from '@/flipgrid/shared/sound';
import { MemoryBoard } from './components/MemoryBoard';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { ChatCommandsPanel } from './components/ChatCommandsPanel';
import { HostStudioDrawer } from './components/HostStudioDrawer';
import { OverlayStage } from './components/OverlayStage';
import { useOverlayConfig, useOverlaySync } from '@/lib/live-overlay';
import {
  createEventDeduplicator,
  liveChatBridge,
  scheduleAutoConnectForStreamer,
} from '@/lib/live-chat-bridge';
import { useSiteTheme } from '@/lib/site-theme';
import {
  captureLiveTikTokPlayerAvatar,
  creditInteractiveScoreByTikTokHandle,
  getCachedTikTokAvatar,
  getCleanDisplayName,
  getLiveConnectionSessionId,
  getUserProfileAvatarUrl,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import {
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import { recordInteractiveWin } from '@/lib/interactive-win-tally';
import { recordInteractiveAllTimePoints } from '@/lib/interactive-all-time';
import { recordDailyPuzzleSolved } from '@/lib/daily-streak';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';

const MATCH_HOLD_MS = 1350;
const PEEK_DURATION_MS = 2000;
const MAX_CHAT_FEED = 80;
const MAX_QUEUE_LENGTH = 24;
const HANDLE_STORAGE_KEY = 'mp_flipgrid_handle_v1';
const SESSION_SCORES_STORAGE_KEY = 'mp_flipgrid_session_scores_v1';

const DEFAULT_SETTINGS: HostSettings = {
  boardSize: 16,
  tileMode: 'symbols',
  revealDurationMs: 1800,
  playerCooldownMs: 2500,
  autoNextRound: true,
  autoNextRoundSec: 12,
};

const BOT_PLAYERS: Array<{ username: string; displayName: string; avatar: string }> = [
  {
    username: 'gridwizard',
    displayName: 'Grid Wizard',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=GridWizard',
  },
  {
    username: 'puzzlenova',
    displayName: 'Puzzle Nova',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=PuzzleNova',
  },
  {
    username: 'lucy_flips',
    displayName: 'Lucy Flips',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=LucyFlips',
  },
  {
    username: 'tilehunter',
    displayName: 'Tile Hunter',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=TileHunter',
  },
  {
    username: 'mrdimpz_fan',
    displayName: 'Dimpz Fan',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=DimpzFan',
  },
  {
    username: 'pairmaster',
    displayName: 'Pair Master',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=PairMaster',
  },
  {
    username: 'nightowl_uk',
    displayName: 'Night Owl',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=NightOwlUK',
  },
  {
    username: 'swiftmatch',
    displayName: 'Swift Match',
    avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=SwiftMatch',
  },
];

function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 24);
  return cleaned || 'viewer';
}

function sortLeaderboard(map: Map<string, PlayerScore>): PlayerScore[] {
  return Array.from(map.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.matches !== a.matches) return b.matches - a.matches;
    if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
    return a.lastActiveAt - b.lastActiveAt;
  });
}

function loadSessionScores(): Map<string, PlayerScore> {
  const map = new Map<string, PlayerScore>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.localStorage.getItem(SESSION_SCORES_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return map;
    for (const item of parsed) {
      if (item && typeof item.username === 'string' && typeof item.score === 'number') {
        map.set(item.username.toLowerCase(), {
          username: item.username,
          displayName: item.displayName || item.username,
          avatar: item.avatar,
          score: Number(item.score) || 0,
          matches: Number(item.matches) || 0,
          attempts: Number(item.attempts) || 0,
          streak: Number(item.streak) || 0,
          bestStreak: Number(item.bestStreak) || 0,
          lastActiveAt: Number(item.lastActiveAt) || Date.now(),
        });
      }
    }
  } catch {
    // Ignore storage errors
  }
  return map;
}

function persistSessionScores(map: Map<string, PlayerScore>): void {
  if (typeof window === 'undefined') return;
  try {
    const list = sortLeaderboard(map).slice(0, 120);
    window.localStorage.setItem(SESSION_SCORES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function fireFlipGridConfetti() {
  try {
    confetti({
      particleCount: 95,
      spread: 80,
      origin: { y: 0.6 },
      colors: ['#F6C915', '#FFE47A', '#9333EA', '#10B981', '#FFFFFF'],
    });
  } catch {
    // Ignore in headless environments
  }
}

export default function FlipGridInteractiveApp() {
  const {
    isOverlay,
    bg,
    streamer: overlayStreamer,
    channel: overlayChannel,
  } = useOverlayConfig();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const { user: siteUser } = useUnifiedAuth();
  const { activeStreamer } = useInteractiveAuthStore();
  const [remoteOverlaySnapshot, setRemoteOverlaySnapshot] =
    useState<FlipGridOverlaySnapshot | null>(null);

  const [roundNumber, setRoundNumber] = useState(1);
  const [phase, setPhase] = useState<GamePhase>('PLAYING');
  const [settings, setSettings] = useState<HostSettings>(DEFAULT_SETTINGS);
  const [tiles, setTiles] = useState<TileState[]>(() => buildShuffledTiles(16));
  const [activeTurn, setActiveTurn] = useState<ActiveTurn | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [queue, setQueue] = useState<QueuedGuess[]>([]);
  const [roundLeaderboard, setRoundLeaderboard] = useState<PlayerScore[]>([]);
  const [sessionLeaderboard, setSessionLeaderboard] = useState<PlayerScore[]>(() =>
    sortLeaderboard(loadSessionScores())
  );
  const [chatFeed, setChatFeed] = useState<ChatFeedItem[]>(() => [
    {
      id: makeId(),
      username: 'FlipGrid',
      displayName: 'FlipGrid',
      message:
        'Round 1 is live! Type two coordinates like A1 B3 in chat, tap any two tiles, or type !help for commands.',
      source: 'system',
      kind: 'system',
      timestamp: Date.now(),
    },
  ]);
  const [nextRoundAt, setNextRoundAt] = useState<number | null>(null);

  // UI state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [broadcastClean, setBroadcastClean] = useState(false);
  const [rightTab, setRightTab] = useState<'chat' | 'commands'>('chat');
  const [mobileTab, setMobileTab] = useState<'board' | 'chat' | 'leaderboard' | 'commands'>(
    'board'
  );
  const [soundMuted, setSoundMuted] = useState(false);
  const [botSimActive, setBotSimActive] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');
  const [playerHandle, setPlayerHandle] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(HANDLE_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch {
      // Ignore
    }
    return activeStreamer?.username || 'host_player';
  });

  // TikTok LIVE Bridge state
  const [tiktokUsername, setTiktokUsername] = useState<string>(
    () => activeStreamer?.username || ''
  );
  const [tiktokState, setTiktokState] = useState<
    'disconnected' | 'connecting' | 'connected' | 'error'
  >('disconnected');
  const [tiktokError, setTiktokError] = useState<string | null>(null);

  // Authoritative mutable refs for timer/chat callbacks
  const roundNumberRef = useRef(roundNumber);
  const phaseRef = useRef(phase);
  const settingsRef = useRef(settings);
  const tilesRef = useRef(tiles);
  const activeTurnRef = useRef<ActiveTurn | null>(activeTurn);
  const peekingRef = useRef(peeking);
  const queueRef = useRef<QueuedGuess[]>(queue);
  const roundScoresRef = useRef<Map<string, PlayerScore>>(new Map());
  const sessionScoresRef = useRef<Map<string, PlayerScore>>(loadSessionScores());
  const lastGuessAtRef = useRef<Map<string, number>>(new Map());
  const botMemoryRef = useRef<Map<string, number>>(new Map());
  const turnTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const nextRoundTimerRef = useRef<number | null>(null);
  const roundTokenRef = useRef<string>(`flipgrid_r1_${Date.now()}`);

  roundNumberRef.current = roundNumber;
  phaseRef.current = phase;
  settingsRef.current = settings;
  tilesRef.current = tiles;
  activeTurnRef.current = activeTurn;
  peekingRef.current = peeking;
  queueRef.current = queue;

  useEffect(() => {
    flipGridAudio.setMuted(soundMuted);
  }, [soundMuted]);

  useEffect(() => {
    if (siteUser && !window.localStorage.getItem(HANDLE_STORAGE_KEY)) {
      const clean = getCleanDisplayName(siteUser).trim().slice(0, 24);
      if (clean) setPlayerHandle(clean);
    }
  }, [siteUser]);

  const playCue = useCallback((cue: SoundCue) => {
    flipGridAudio.play(cue);
  }, []);

  const pushChat = useCallback((entry: Omit<ChatFeedItem, 'id' | 'timestamp'>) => {
    setChatFeed((prev) => {
      const next: ChatFeedItem[] = [
        ...prev,
        {
          ...entry,
          id: makeId(),
          timestamp: Date.now(),
        },
      ];
      return next.length > MAX_CHAT_FEED ? next.slice(-MAX_CHAT_FEED) : next;
    });
  }, []);

  const clearAllTimers = useCallback(() => {
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current);
      turnTimerRef.current = null;
    }
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    if (nextRoundTimerRef.current !== null) {
      window.clearTimeout(nextRoundTimerRef.current);
      nextRoundTimerRef.current = null;
    }
    setNextRoundAt(null);
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const syncLeaderboardsState = useCallback(() => {
    setRoundLeaderboard(sortLeaderboard(roundScoresRef.current).slice(0, 25));
    setSessionLeaderboard(sortLeaderboard(sessionScoresRef.current).slice(0, 25));
  }, []);

  const startNewRoundInternal = useCallback(
    (incrementRound = true, overrideSize?: BoardSize) => {
      if (incrementRound && !isOverlay) {
        const canContinue = tryConsumeOrCheckNextRound(
          'flipgridint',
          roundTokenRef.current
        );
        if (!canContinue) return;
      }

      clearAllTimers();
      const targetSize = overrideSize ?? settingsRef.current.boardSize;
      const nextRound = incrementRound ? roundNumberRef.current + 1 : roundNumberRef.current;
      const freshTiles = buildShuffledTiles(targetSize);

      roundTokenRef.current = `flipgrid_r${nextRound}_${Date.now()}`;
      roundNumberRef.current = nextRound;
      phaseRef.current = 'PLAYING';
      tilesRef.current = freshTiles;
      activeTurnRef.current = null;
      peekingRef.current = false;
      queueRef.current = [];
      roundScoresRef.current.clear();
      lastGuessAtRef.current.clear();
      botMemoryRef.current.clear();

      setRoundNumber(nextRound);
      setPhase('PLAYING');
      setTiles(freshTiles);
      setActiveTurn(null);
      setPeeking(false);
      setQueue([]);
      setRoundLeaderboard([]);

      const cols = getColumnLabels(targetSize);
      const maxCoord = `${cols[cols.length - 1]}${getGridDimension(targetSize)}`;
      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message: `Round ${nextRound} dealt (${targetSize} tiles · ${
          settingsRef.current.tileMode === 'symbols' ? 'Symbols' : 'Numbers'
        }). Coordinates A1–${maxCoord}.`,
        source: 'system',
        kind: 'system',
      });
    },
    [clearAllTimers, isOverlay, pushChat]
  );

  const ensureScoreRecord = useCallback(
    (
      map: Map<string, PlayerScore>,
      username: string,
      displayName: string,
      avatar?: string
    ): PlayerScore => {
      const key = username.toLowerCase();
      let existing = map.get(key);
      if (!existing) {
        existing = {
          username,
          displayName,
          avatar,
          score: 0,
          matches: 0,
          attempts: 0,
          streak: 0,
          bestStreak: 0,
          lastActiveAt: Date.now(),
        };
        map.set(key, existing);
      } else {
        existing.displayName = displayName;
        if (avatar) existing.avatar = avatar;
        existing.lastActiveAt = Date.now();
      }
      return existing;
    },
    []
  );

  const processNextGuessRef = useRef<() => void>(() => {});

  const completeActiveTurn = useCallback(() => {
    const turn = activeTurnRef.current;
    if (!turn) return;

    let nextTiles = tilesRef.current.map((t) => ({ ...t }));
    const idxA = nextTiles.findIndex((t) => t.coord === turn.coordA);
    const idxB = nextTiles.findIndex((t) => t.coord === turn.coordB);

    if (turn.outcome === 'match') {
      const winnerLabel = turn.displayName || turn.username;
      if (idxA >= 0) {
        nextTiles[idxA] = {
          ...nextTiles[idxA],
          status: 'matched',
          matchedBy: winnerLabel,
          matchedByHandle: turn.username,
          matchedByAvatar: turn.avatar,
          flippedBy: undefined,
        };
      }
      if (idxB >= 0) {
        nextTiles[idxB] = {
          ...nextTiles[idxB],
          status: 'matched',
          matchedBy: winnerLabel,
          matchedByHandle: turn.username,
          matchedByAvatar: turn.avatar,
          flippedBy: undefined,
        };
      }
    } else {
      if (idxA >= 0 && nextTiles[idxA].status === 'flipped') {
        nextTiles[idxA] = { ...nextTiles[idxA], status: 'hidden', flippedBy: undefined };
      }
      if (idxB >= 0 && nextTiles[idxB].status === 'flipped') {
        nextTiles[idxB] = { ...nextTiles[idxB], status: 'hidden', flippedBy: undefined };
      }
      playCue('mismatch');
    }

    tilesRef.current = nextTiles;
    activeTurnRef.current = null;
    setTiles(nextTiles);
    setActiveTurn(null);

    const allMatched = nextTiles.every((t) => t.status === 'matched');
    if (allMatched) {
      phaseRef.current = 'ROUND_COMPLETE';
      setPhase('ROUND_COMPLETE');
      queueRef.current = [];
      setQueue([]);
      playCue('victory');
      fireFlipGridConfetti();

      const sortedRound = sortLeaderboard(roundScoresRef.current);
      const winner = sortedRound[0];
      const winnerDisplayName = winner ? winner.displayName || winner.username : '';

      if (!isOverlay) {
        recordInteractiveRoundCompleted('flipgridint', roundTokenRef.current);
        recordDailyPuzzleSolved('flipgridint');
        if (winner) {
          recordInteractiveWin('flipgridint', winnerDisplayName, winner.avatar);
          creditInteractiveScoreByTikTokHandle({
            tiktokUsername: winner.username,
            gameId: 'flipgridint',
            pointsEarned: winner.score,
            reason: `FlipGrid Live Round ${roundNumberRef.current} Winner`,
            avatarUrl: winner.avatar,
          });
        }
      }

      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message: winner
          ? `Round ${roundNumberRef.current} complete! Champion: ${winnerDisplayName} with ${winner.score} pts (${winner.matches} pairs).`
          : `Round ${roundNumberRef.current} complete!`,
        source: 'system',
        kind: 'system',
      });

      if (settingsRef.current.autoNextRound) {
        const delayMs = settingsRef.current.autoNextRoundSec * 1000;
        setNextRoundAt(Date.now() + delayMs);
        nextRoundTimerRef.current = window.setTimeout(() => {
          nextRoundTimerRef.current = null;
          setNextRoundAt(null);
          startNewRoundInternal(true);
        }, delayMs);
      }
      return;
    }

    if (phaseRef.current === 'PLAYING') {
      processNextGuessRef.current();
    }
  }, [isOverlay, playCue, pushChat, startNewRoundInternal]);

  const scheduleTurnCompletion = useCallback(
    (delayMs: number) => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
      turnTimerRef.current = window.setTimeout(() => {
        turnTimerRef.current = null;
        completeActiveTurn();
      }, delayMs);
    },
    [completeActiveTurn]
  );

  const processNextGuess = useCallback(() => {
    if (phaseRef.current !== 'PLAYING' || activeTurnRef.current) return;

    const currentQueue = [...queueRef.current];
    let next: QueuedGuess | undefined;
    while (currentQueue.length > 0) {
      const candidate = currentQueue.shift()!;
      const tileA = tilesRef.current.find((t) => t.coord === candidate.coordA);
      const tileB = tilesRef.current.find((t) => t.coord === candidate.coordB);
      if (tileA && tileB && tileA.status === 'hidden' && tileB.status === 'hidden') {
        next = candidate;
        break;
      }
    }

    queueRef.current = currentQueue;
    setQueue(currentQueue);

    if (!next) return;

    const nextTiles = tilesRef.current.map((t) => {
      if (t.coord === next!.coordA || t.coord === next!.coordB) {
        return { ...t, status: 'flipped' as const, flippedBy: next!.username };
      }
      return t;
    });
    const tileA = nextTiles.find((t) => t.coord === next!.coordA)!;
    const tileB = nextTiles.find((t) => t.coord === next!.coordB)!;

    // Bots can memorize revealed tiles
    botMemoryRef.current.set(tileA.coord, tileA.pairId);
    botMemoryRef.current.set(tileB.coord, tileB.pairId);

    tilesRef.current = nextTiles;
    setTiles(nextTiles);

    const isMatch = tileA.pairId === tileB.pairId;
    const roundRec = ensureScoreRecord(
      roundScoresRef.current,
      next.username,
      next.displayName,
      next.avatar
    );
    const sessionRec = ensureScoreRecord(
      sessionScoresRef.current,
      next.username,
      next.displayName,
      next.avatar
    );
    roundRec.attempts += 1;
    sessionRec.attempts += 1;

    const now = Date.now();
    if (isMatch) {
      roundRec.matches += 1;
      roundRec.streak += 1;
      roundRec.bestStreak = Math.max(roundRec.bestStreak, roundRec.streak);
      sessionRec.matches += 1;
      sessionRec.streak += 1;
      sessionRec.bestStreak = Math.max(sessionRec.bestStreak, sessionRec.streak);

      const streakBonus = Math.min(150, (roundRec.streak - 1) * 25);
      const points = 100 + streakBonus;
      roundRec.score += points;
      sessionRec.score += points;
      persistSessionScores(sessionScoresRef.current);
      syncLeaderboardsState();

      if (!isOverlay && next.source !== 'bot') {
        recordInteractiveAllTimePoints(
          'flipgridint',
          next.displayName || next.username,
          points,
          next.avatar
        );
      }

      if (next.source === 'tiktok' && !isOverlay) {
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: next.username,
          gameId: 'flipgridint',
          pointsEarned: points,
          reason: `Matched ${next.coordA} & ${next.coordB}`,
          avatarUrl: next.avatar,
        });
      }

      const turn: ActiveTurn = {
        username: next.username,
        displayName: next.displayName,
        avatar: next.avatar,
        coordA: next.coordA,
        coordB: next.coordB,
        outcome: 'match',
        pointsAwarded: points,
        streak: roundRec.streak,
        startedAt: now,
        resolvesAt: now + MATCH_HOLD_MS,
      };
      activeTurnRef.current = turn;
      setActiveTurn(turn);

      pushChat({
        username: next.username,
        displayName: next.displayName,
        avatar: next.avatar,
        message:
          roundRec.streak >= 2
            ? `Matched ${next.coordA} & ${next.coordB}! +${points} pts (${roundRec.streak}× streak)`
            : `Matched ${next.coordA} & ${next.coordB}! +${points} pts`,
        source: next.source,
        kind: 'match',
        coords: [next.coordA, next.coordB],
        points,
      });

      playCue(roundRec.streak >= 2 ? 'streak' : 'match');
      scheduleTurnCompletion(MATCH_HOLD_MS);
    } else {
      roundRec.streak = 0;
      sessionRec.streak = 0;
      persistSessionScores(sessionScoresRef.current);
      syncLeaderboardsState();

      const turn: ActiveTurn = {
        username: next.username,
        displayName: next.displayName,
        avatar: next.avatar,
        coordA: next.coordA,
        coordB: next.coordB,
        outcome: 'mismatch',
        startedAt: now,
        resolvesAt: now + settingsRef.current.revealDurationMs,
      };
      activeTurnRef.current = turn;
      setActiveTurn(turn);

      playCue('flip');
      scheduleTurnCompletion(settingsRef.current.revealDurationMs);
    }
  }, [
    ensureScoreRecord,
    isOverlay,
    playCue,
    pushChat,
    scheduleTurnCompletion,
    syncLeaderboardsState,
  ]);

  processNextGuessRef.current = processNextGuess;

  const handleChatCommand = useCallback(
    (
      username: string,
      displayName: string,
      message: string,
      source: Exclude<ChatSource, 'system'>,
      avatar?: string
    ) => {
      const cmd = message.trim().split(/\s+/)[0].toLowerCase();
      pushChat({ username, displayName, avatar, message, source, kind: 'chat' });

      if (cmd === '!score' || cmd === '!rank') {
        const roundList = sortLeaderboard(roundScoresRef.current);
        const idx = roundList.findIndex(
          (p) => p.username.toLowerCase() === username.toLowerCase()
        );
        const sessionEntry = sessionScoresRef.current.get(username.toLowerCase());
        const label = displayName || username;
        if (idx === -1 && !sessionEntry) {
          pushChat({
            username: 'FlipGrid',
            displayName: 'FlipGrid',
            message: `${label} has no score yet. Type two coordinates like A1 B3 to play!`,
            source: 'system',
            kind: 'command',
          });
        } else {
          const roundEntry = idx >= 0 ? roundList[idx] : null;
          const roundPart = roundEntry
            ? `Round #${idx + 1}: ${roundEntry.score} pts (${roundEntry.matches} pairs, ${roundEntry.streak}× streak)`
            : '0 pts this round';
          const sessionPart = sessionEntry ? ` · Session: ${sessionEntry.score} pts` : '';
          pushChat({
            username: 'FlipGrid',
            displayName: 'FlipGrid',
            message: `${label} — ${roundPart}${sessionPart}`,
            source: 'system',
            kind: 'command',
          });
        }
        return;
      }

      if (cmd === '!top' || cmd === '!leaderboard') {
        const top = sortLeaderboard(roundScoresRef.current).slice(0, 3);
        const list = top.length > 0 ? top : sortLeaderboard(sessionScoresRef.current).slice(0, 3);
        const label = top.length > 0 ? `Round ${roundNumberRef.current} Leaders` : 'Session Leaders';
        pushChat({
          username: 'FlipGrid',
          displayName: 'FlipGrid',
          message:
            list.length === 0
              ? 'No scores yet — match a pair to claim #1!'
              : `${label}: ${list
                  .map((p, i) => `#${i + 1} ${p.displayName || p.username} (${p.score})`)
                  .join(' · ')}`,
          source: 'system',
          kind: 'command',
        });
        return;
      }

      if (cmd === '!board') {
        const totalPairs = settingsRef.current.boardSize / 2;
        const matchedPairs = tilesRef.current.filter((t) => t.status === 'matched').length / 2;
        const remaining = totalPairs - matchedPairs;
        const dim = getGridDimension(settingsRef.current.boardSize);
        const maxCol = dim === 4 ? 'D' : 'F';
        pushChat({
          username: 'FlipGrid',
          displayName: 'FlipGrid',
          message: `Round ${roundNumberRef.current}: ${dim}×${dim} (${settingsRef.current.boardSize} tiles) · ${
            settingsRef.current.tileMode === 'symbols' ? 'Symbols' : 'Numbers'
          } · ${remaining}/${totalPairs} pairs left · Coords A1–${maxCol}${dim}`,
          source: 'system',
          kind: 'command',
        });
        return;
      }

      if (cmd === '!help' || cmd === '!commands') {
        const dim = getGridDimension(settingsRef.current.boardSize);
        const exB = dim === 4 ? 'C4' : 'E5';
        pushChat({
          username: 'FlipGrid',
          displayName: 'FlipGrid',
          message: `Type two coordinates like "A1 ${exB}" to match pairs. Commands: !score · !top · !board · !help`,
          source: 'system',
          kind: 'command',
        });
      }
    },
    [pushChat]
  );

  const handleIncomingChat = useCallback(
    (
      rawUsername: string,
      rawDisplayName: string | undefined,
      rawMessage: string,
      source: Exclude<ChatSource, 'system'>,
      avatar?: string
    ) => {
      const message = rawMessage.trim().slice(0, 180);
      if (!message) return;

      const username = sanitizeHandle(rawUsername);
      const displayName = (rawDisplayName || username).trim().slice(0, 32) || username;
      const resolvedAvatar =
        avatar || (source === 'tiktok' ? getCachedTikTokAvatar(username) || undefined : undefined);

      if (message.startsWith('!')) {
        handleChatCommand(username, displayName, message, source, resolvedAvatar);
        return;
      }

      const coords = parseGuessCoordinates(message, settingsRef.current.boardSize);
      if (!coords) {
        if (source !== 'tiktok' || message.length <= 60) {
          pushChat({
            username,
            displayName,
            avatar: resolvedAvatar,
            message,
            source,
            kind: 'chat',
          });
        }
        return;
      }

      const [coordA, coordB] = coords;
      if (phaseRef.current !== 'PLAYING') {
        pushChat({
          username,
          displayName,
          avatar: resolvedAvatar,
          message,
          source,
          kind: 'chat',
        });
        return;
      }

      if (coordA === coordB) {
        pushChat({
          username,
          displayName,
          avatar: resolvedAvatar,
          message: `${message} — pick two different tiles.`,
          source,
          kind: 'chat',
        });
        return;
      }

      const tileA = tilesRef.current.find((t) => t.coord === coordA);
      const tileB = tilesRef.current.find((t) => t.coord === coordB);
      if (!tileA || !tileB || tileA.status === 'matched' || tileB.status === 'matched') {
        pushChat({
          username,
          displayName,
          avatar: resolvedAvatar,
          message: `${coordA} ${coordB} (tile already matched)`,
          source,
          kind: 'chat',
        });
        return;
      }

      const userKey = username.toLowerCase();
      const now = Date.now();
      const lastGuessAt = lastGuessAtRef.current.get(userKey) ?? 0;
      const isBoardBusy = activeTurnRef.current !== null || queueRef.current.length > 0;
      if (isBoardBusy && now - lastGuessAt < settingsRef.current.playerCooldownMs) {
        return;
      }

      const alreadyQueued = queueRef.current.some(
        (q) => q.username.toLowerCase() === userKey
      );
      if (alreadyQueued || queueRef.current.length >= MAX_QUEUE_LENGTH) {
        return;
      }

      lastGuessAtRef.current.set(userKey, now);
      const guess: QueuedGuess = {
        id: makeId(),
        username,
        displayName,
        avatar: resolvedAvatar,
        coordA,
        coordB,
        source,
        timestamp: now,
      };
      const updatedQueue = [...queueRef.current, guess];
      queueRef.current = updatedQueue;
      setQueue(updatedQueue);

      pushChat({
        username,
        displayName,
        avatar: resolvedAvatar,
        message: `${coordA} + ${coordB}`,
        source,
        kind: 'guess_queued',
        coords: [coordA, coordB],
      });

      if (!activeTurnRef.current) {
        processNextGuess();
      }
    },
    [handleChatCommand, processNextGuess, pushChat]
  );

  // TikTok LIVE Bridge integration (Skipped in passive Overlay mode)
  const dedupRef = useRef(createEventDeduplicator());
  useEffect(() => {
    if (isOverlay) return;
    liveChatBridge.setActiveGame('flipgridint');

    const offChat = liveChatBridge.onChat((event) => {
      if (!dedupRef.current.shouldProcess('chat', event)) return;
      const uname = event.uniqueId || event.username || 'viewer';
      const dname = event.nickname || uname;
      const avatar = event.profilePictureUrl || event.avatar || undefined;
      if (avatar) {
        captureLiveTikTokPlayerAvatar(uname, avatar);
      }
      handleIncomingChat(uname, dname, event.comment || '', 'tiktok', avatar);
    });

    const offStatus = liveChatBridge.onStatus((status) => {
      if (status.connected) {
        setTiktokState('connected');
        setTiktokError(null);
        if (status.username) setTiktokUsername(status.username);
        touchActiveInteractiveStreamerSession();
      } else if (status.reconnecting) {
        setTiktokState('connecting');
      } else if (status.error) {
        setTiktokState('error');
        setTiktokError(status.error);
      } else {
        setTiktokState('disconnected');
      }
    });

    const cancelAuto = activeStreamer?.username
      ? scheduleAutoConnectForStreamer('flipgridint', activeStreamer.username)
      : () => {};

    return () => {
      offChat();
      offStatus();
      cancelAuto();
    };
  }, [activeStreamer?.username, handleIncomingChat, isOverlay]);

  const handleConnectTikTok = useCallback(
    (username: string) => {
      const cleaned = sanitizeHandle(username);
      setTiktokUsername(cleaned);
      setTiktokState('connecting');
      setTiktokError(null);
      const sessionId = getLiveConnectionSessionId('flipgridint');
      void liveChatBridge.connectStream(cleaned, 'flipgridint', {
        sessionId,
        isTestMode: false,
        forceReconnect: false,
      });
      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message: `Connecting to TikTok LIVE chat for @${cleaned}...`,
        source: 'system',
        kind: 'system',
      });
    },
    [pushChat]
  );

  const handleDisconnectTikTok = useCallback(() => {
    void liveChatBridge.disconnectStream('flipgridint');
    setTiktokState('disconnected');
    setTiktokError(null);
    pushChat({
      username: 'FlipGrid',
      displayName: 'FlipGrid',
      message: 'Disconnected from TikTok LIVE chat.',
      source: 'system',
      kind: 'system',
    });
  }, [pushChat]);

  const handleReconnectTikTok = useCallback(() => {
    if (!tiktokUsername) return;
    setTiktokState('connecting');
    void liveChatBridge.reconnectNow('flipgridint');
  }, [tiktokUsername]);

  // Smart Bot Chat Simulator
  useEffect(() => {
    if (!botSimActive || isOverlay) return;
    const interval = window.setInterval(() => {
      if (phaseRef.current !== 'PLAYING') return;
      const hiddenTiles = tilesRef.current.filter((t) => t.status === 'hidden');
      if (hiddenTiles.length < 2) return;

      const bot = BOT_PLAYERS[Math.floor(Math.random() * BOT_PLAYERS.length)];

      // 45% chance a bot remembers a previously seen matching pair
      let coordA = '';
      let coordB = '';
      if (Math.random() < 0.45) {
        const byPair = new Map<number, string[]>();
        for (const t of hiddenTiles) {
          if (botMemoryRef.current.has(t.coord)) {
            const list = byPair.get(t.pairId) || [];
            list.push(t.coord);
            byPair.set(t.pairId, list);
          }
        }
        for (const coords of byPair.values()) {
          if (coords.length >= 2) {
            coordA = coords[0];
            coordB = coords[1];
            break;
          }
        }
      }

      if (!coordA || !coordB) {
        const idx1 = Math.floor(Math.random() * hiddenTiles.length);
        let idx2 = Math.floor(Math.random() * hiddenTiles.length);
        if (idx2 === idx1) idx2 = (idx1 + 1) % hiddenTiles.length;
        coordA = hiddenTiles[idx1].coord;
        coordB = hiddenTiles[idx2].coord;
      }

      handleIncomingChat(bot.username, bot.displayName, `${coordA} ${coordB}`, 'bot', bot.avatar);
    }, 2400);

    return () => window.clearInterval(interval);
  }, [botSimActive, handleIncomingChat, isOverlay]);

  // Host actions
  const handleTogglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
        turnTimerRef.current = null;
      }
      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message: 'Game paused by host.',
        source: 'system',
        kind: 'system',
      });
    } else if (phaseRef.current === 'PAUSED') {
      phaseRef.current = 'PLAYING';
      setPhase('PLAYING');
      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message: 'Game resumed.',
        source: 'system',
        kind: 'system',
      });
      if (activeTurnRef.current) {
        scheduleTurnCompletion(
          activeTurnRef.current.outcome === 'match'
            ? MATCH_HOLD_MS
            : settingsRef.current.revealDurationMs
        );
      } else {
        processNextGuess();
      }
    } else {
      startNewRoundInternal(true);
    }
  }, [processNextGuess, pushChat, scheduleTurnCompletion, startNewRoundInternal]);

  const handleSetBoardSize = useCallback(
    (boardSize: BoardSize) => {
      if (settingsRef.current.boardSize === boardSize) return;
      const nextSettings = { ...settingsRef.current, boardSize };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      startNewRoundInternal(true, boardSize);
    },
    [startNewRoundInternal]
  );

  const handleSetTileMode = useCallback(
    (tileMode: TileMode) => {
      if (settingsRef.current.tileMode === tileMode) return;
      const nextSettings = { ...settingsRef.current, tileMode };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message: `Host switched tiles to ${tileMode === 'symbols' ? 'Symbols' : 'Numbers'} mode.`,
        source: 'system',
        kind: 'system',
      });
    },
    [pushChat]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<HostSettings>) => {
      const nextSettings: HostSettings = {
        ...settingsRef.current,
        ...patch,
      };
      if (patch.autoNextRound === false && nextRoundTimerRef.current !== null) {
        window.clearTimeout(nextRoundTimerRef.current);
        nextRoundTimerRef.current = null;
        setNextRoundAt(null);
      }
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
    },
    []
  );

  const handleTriggerPeek = useCallback(() => {
    if (phaseRef.current !== 'PLAYING' || peekingRef.current) return;
    peekingRef.current = true;
    setPeeking(true);
    playCue('flip');
    pushChat({
      username: 'FlipGrid',
      displayName: 'FlipGrid',
      message: 'Host triggered a 2-second board peek!',
      source: 'system',
      kind: 'system',
    });
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
    }
    peekTimerRef.current = window.setTimeout(() => {
      peekTimerRef.current = null;
      peekingRef.current = false;
      setPeeking(false);
    }, PEEK_DURATION_MS);
  }, [playCue, pushChat]);

  const handleResetScores = useCallback(
    (scope: 'round' | 'all') => {
      roundScoresRef.current.clear();
      if (scope === 'all') {
        sessionScoresRef.current.clear();
        persistSessionScores(sessionScoresRef.current);
      }
      syncLeaderboardsState();
      pushChat({
        username: 'FlipGrid',
        displayName: 'FlipGrid',
        message:
          scope === 'all'
            ? 'Session and round leaderboards cleared.'
            : 'Round leaderboard cleared.',
        source: 'system',
        kind: 'system',
      });
    },
    [pushChat, syncLeaderboardsState]
  );

  const handlePlayerHandleChange = (next: string) => {
    const cleaned = next.replace(/^@+/, '').slice(0, 24);
    setPlayerHandle(cleaned);
    try {
      window.localStorage.setItem(HANDLE_STORAGE_KEY, cleaned);
    } catch {
      // Ignore
    }
  };

  const handleSendWebChat = useCallback(
    (msg: string) => {
      const displayName =
        playerHandle.trim() ||
        (siteUser ? getCleanDisplayName(siteUser) : '') ||
        'Host Player';
      const handle = sanitizeHandle(displayName);
      const avatar = siteUser ? getUserProfileAvatarUrl(siteUser) || undefined : undefined;
      handleIncomingChat(handle, displayName, msg, 'web', avatar);
    },
    [handleIncomingChat, playerHandle, siteUser]
  );

  const handleSubmitBoardCoords = useCallback(
    (coordA: string, coordB: string) => {
      const displayName =
        playerHandle.trim() ||
        (siteUser ? getCleanDisplayName(siteUser) : '') ||
        'Host Player';
      const handle = sanitizeHandle(displayName);
      const avatar = siteUser ? getUserProfileAvatarUrl(siteUser) || undefined : undefined;
      handleIncomingChat(handle, displayName, `${coordA} ${coordB}`, 'web', avatar);
    },
    [handleIncomingChat, playerHandle, siteUser]
  );

  const totalPairs = settings.boardSize / 2;
  const matchedPairs = useMemo(
    () => tiles.filter((t) => t.status === 'matched').length / 2,
    [tiles]
  );

  // Synced LIVE Overlay snapshot
  const overlaySnapshot: FlipGridOverlaySnapshot = useMemo(
    () => ({
      roundNumber,
      phase,
      boardSize: settings.boardSize,
      tileMode: settings.tileMode,
      tiles,
      totalPairs,
      matchedPairs,
      activeTurn,
      peeking,
      queueCount: queue.length,
      nextInQueue: queue.slice(0, 3).map((q) => ({
        username: q.username,
        displayName: q.displayName || q.username,
        avatar: q.avatar,
        coordA: q.coordA,
        coordB: q.coordB,
      })),
      roundLeaderboard: roundLeaderboard.slice(0, 5).map((p) => ({
        username: p.username,
        displayName: p.displayName || p.username,
        avatar: p.avatar,
        score: p.score,
        matches: p.matches,
        attempts: p.attempts,
        streak: p.streak,
        bestStreak: p.bestStreak,
      })),
      nextRoundAt,
      isLiveConnected: tiktokState === 'connected',
      streamerHandle: tiktokUsername,
      updatedAt: Date.now(),
    }),
    [
      activeTurn,
      matchedPairs,
      nextRoundAt,
      peeking,
      phase,
      queue,
      roundLeaderboard,
      roundNumber,
      settings.boardSize,
      settings.tileMode,
      tiktokState,
      tiktokUsername,
      tiles,
      totalPairs,
    ]
  );

  useOverlaySync<FlipGridOverlaySnapshot>({
    gameId: 'flipgridint',
    streamer: overlayStreamer || activeStreamer?.username || tiktokUsername || undefined,
    channel: overlayChannel || undefined,
    isOverlay,
    localState: isOverlay ? null : overlaySnapshot,
    onSyncedState: setRemoteOverlaySnapshot,
  });

  if (isOverlay) {
    return <OverlayStage snapshot={remoteOverlaySnapshot} bgMode={bg} />;
  }

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        darkMode
          ? 'bg-[#160524] text-[#F5F3F7]'
          : 'bg-[#F8F5FC] text-[#1D0830]'
      }`}
    >
      {/* Compact Branded Top Bar (fits <= 56px on mobile) */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode
            ? 'border-[#D4A437]/35 bg-[#1B052E]/95'
            : 'border-purple-200 bg-white/95'
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-14">
          {/* Left: Back + Brand */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              to="/interactive-games"
              aria-label="Back to Interactive Games"
              className={`inline-flex h-9 w-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                darkMode
                  ? 'bg-white/10 text-[#F5F3F7] hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Games</span>
            </Link>

            <Link to="/" className="flex items-center gap-2 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-contain shrink-0"
              />
              <span
                className={`text-sm sm:text-lg font-extrabold tracking-tight truncate ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#23063A]'
                }`}
              >
                FlipGrid Live
              </span>
            </Link>
          </div>

          {/* Center / Right Quick Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 sm:px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tiktokState === 'connected'
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                  : darkMode
                    ? 'bg-[#2B0948] border border-[#D4A437]/45 text-[#F6C915] hover:bg-[#3A0E61]'
                    : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">
                {tiktokState === 'connected' ? `@${tiktokUsername}` : 'LIVE'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('open-interactive-all-time-scoreboard', {
                    detail: { scope: 'flipgridint' },
                  })
                )
              }
              title="Open FlipGrid Live All-Time Scoreboard (shows live on Overlay)"
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 sm:px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#F6C915]/20 border border-[#D4A437]/55 text-[#FFE47A] hover:bg-[#F6C915]/30'
                  : 'bg-amber-100 border border-amber-300 text-[#23063A] hover:bg-amber-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span className="hidden sm:inline">All-Time</span>
            </button>

            <div className="hidden md:block">
              <LiveOverlayButton
                gameTitle="FlipGrid Live"
                gameSlug="flipgrid"
                streamerHandle={activeStreamer?.username || tiktokUsername}
                recommendedSize="715 × 760 or 1430 × 1520"
                label="Overlay"
              />
            </div>

            <button
              type="button"
              onClick={() => setSoundMuted((m) => !m)}
              aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-[#E9DDF5] hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle theme"
              className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-[#F6C915] hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label="Profile and Account"
              className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-purple-100 text-[#23063A] hover:bg-purple-200'
              }`}
            >
              <UserProfileIcon user={siteUser} className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => startNewRoundInternal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] px-3 text-xs font-extrabold text-[#1D0830] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Round</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-2.5 sm:px-6 py-3 sm:py-5 pb-20 lg:pb-6">
        {/* Host Workspace Strip (compact on mobile, full on desktop) */}
        {!broadcastClean && (
          <div
            className={`mb-3 sm:mb-5 flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b ${
              darkMode ? 'border-white/10' : 'border-purple-200'
            }`}
          >
            {/* Unboxed Metadata Line */}
            <div
              className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm ${
                darkMode ? 'text-[#D6CBE2]' : 'text-purple-900/80'
              }`}
            >
              <span
                className={`font-extrabold font-mono tabular-nums ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#23063A]'
                }`}
              >
                Round {roundNumber}
              </span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span>{settings.boardSize === 16 ? '4×4 (16 Tiles)' : '6×6 (36 Tiles)'}</span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span>{settings.tileMode === 'symbols' ? 'Symbols' : 'Numbers'}</span>
              {botSimActive && (
                <>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span className="font-bold text-emerald-400">Bots Active</span>
                </>
              )}
            </div>

            {/* Quick Host Action Bar */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {/* Board Size Segmented Switch */}
              <div
                className={`inline-flex items-center p-0.5 rounded-lg border ${
                  darkMode
                    ? 'bg-[#210738] border-white/15'
                    : 'bg-purple-100 border-purple-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSetBoardSize(16)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.boardSize === 16
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900'
                  }`}
                >
                  4×4
                </button>
                <button
                  type="button"
                  onClick={() => handleSetBoardSize(36)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.boardSize === 36
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900'
                  }`}
                >
                  6×6
                </button>
              </div>

              {/* Tile Mode Switch */}
              <div
                className={`inline-flex items-center p-0.5 rounded-lg border ${
                  darkMode
                    ? 'bg-[#210738] border-white/15'
                    : 'bg-purple-100 border-purple-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSetTileMode('symbols')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.tileMode === 'symbols'
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900'
                  }`}
                >
                  Symbols
                </button>
                <button
                  type="button"
                  onClick={() => handleSetTileMode('numbers')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.tileMode === 'numbers'
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : darkMode
                        ? 'text-[#D6CBE2] hover:text-white'
                        : 'text-purple-900'
                  }`}
                >
                  Numbers
                </button>
              </div>

              <button
                type="button"
                onClick={handleTriggerPeek}
                disabled={phase !== 'PLAYING' || peeking}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'bg-[#2B0948] border border-[#D4A437]/40 text-[#F6C915] hover:bg-[#3C1063]'
                    : 'bg-white border border-purple-200 text-[#23063A] hover:bg-purple-50'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Peek
              </button>

              <button
                type="button"
                onClick={handleTogglePause}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'bg-[#2B0948] border border-white/15 text-white hover:bg-[#3C1063]'
                    : 'bg-white border border-purple-200 text-[#23063A] hover:bg-purple-50'
                }`}
              >
                {phase === 'PAUSED' ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setBotSimActive((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  botSimActive
                    ? 'bg-emerald-500 text-white'
                    : darkMode
                      ? 'bg-[#2B0948] border border-white/15 text-[#D6CBE2] hover:text-white'
                      : 'bg-white border border-purple-200 text-[#23063A]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                {botSimActive ? 'Bots ON' : 'Bots'}
              </button>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'bg-[#2B0948] border border-[#D4A437]/40 text-white hover:bg-[#3C1063]'
                    : 'bg-white border border-purple-200 text-[#23063A]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-[#F6C915]" />
                <span className="hidden sm:inline">Studio</span>
              </button>

              <button
                type="button"
                onClick={() => setBroadcastClean(true)}
                className={`hidden xl:inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  darkMode
                    ? 'bg-white/10 text-[#D6CBE2] hover:text-white'
                    : 'bg-purple-100 text-purple-900'
                }`}
              >
                Clean View
              </button>
            </div>
          </div>
        )}

        {broadcastClean && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => setBroadcastClean(false)}
              className="px-3 py-1.5 rounded-lg bg-[#2B0948] border border-[#D4A437]/50 text-xs font-bold text-[#F6C915] cursor-pointer"
            >
              Show Host Bar
            </button>
          </div>
        )}

        {/* Responsive Grid: Desktop 2-Column Studio | Mobile Tabbed Single-Focus */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Primary Board Column */}
          <div
            className={`lg:col-span-7 xl:col-span-8 ${
              mobileTab === 'board' ? 'block' : 'hidden lg:block'
            }`}
          >
            <MemoryBoard
              roundNumber={roundNumber}
              phase={phase}
              boardSize={settings.boardSize}
              tileMode={settings.tileMode}
              tiles={tiles}
              totalPairs={totalPairs}
              matchedPairs={matchedPairs}
              activeTurn={activeTurn}
              peeking={peeking}
              queue={queue}
              roundLeaderboard={roundLeaderboard}
              nextRoundAt={nextRoundAt}
              onSubmitCoords={handleSubmitBoardCoords}
              onTogglePause={handleTogglePause}
              onNewRound={() => startNewRoundInternal(true)}
              isDark={darkMode}
            />

            {/* Quick Mobile Coordinate Strip under Board so thumb players can also type without switching tabs */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!draftMessage.trim()) return;
                handleSendWebChat(draftMessage.trim());
                setDraftMessage('');
              }}
              className={`mt-2.5 flex lg:hidden items-center gap-2 rounded-xl border p-2 ${
                darkMode
                  ? 'bg-[#210738] border-[#D4A437]/35'
                  : 'bg-white border-purple-200'
              }`}
            >
              <input
                type="text"
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                placeholder={`Type "${settings.boardSize === 16 ? 'A1 B3' : 'A1 E5'}" or tap 2 tiles...`}
                className={`flex-1 min-w-0 h-10 rounded-lg px-3 text-sm focus:outline-none ${
                  darkMode
                    ? 'bg-[#160524] text-white placeholder:text-[#9E8BB5]'
                    : 'bg-purple-50 text-[#23063A] placeholder:text-purple-400'
                }`}
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                Flip
              </button>
            </form>
          </div>

          {/* Right Column: Leaderboard + Chat & Commands */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-4">
            <div className={mobileTab === 'leaderboard' ? 'block' : 'hidden lg:block'}>
              <LeaderboardPanel
                roundLeaderboard={roundLeaderboard}
                sessionLeaderboard={sessionLeaderboard}
                roundNumber={roundNumber}
                isDark={darkMode}
              />
            </div>

            <div
              className={
                mobileTab === 'chat' || mobileTab === 'commands'
                  ? 'block'
                  : 'hidden lg:block'
              }
            >
              <ChatCommandsPanel
                chatFeed={chatFeed}
                boardSize={settings.boardSize}
                activeTab={
                  mobileTab === 'commands'
                    ? 'commands'
                    : mobileTab === 'chat'
                      ? 'chat'
                      : rightTab
                }
                onTabChange={(t) => {
                  setRightTab(t);
                  if (mobileTab === 'chat' || mobileTab === 'commands') {
                    setMobileTab(t);
                  }
                }}
                playerHandle={playerHandle}
                onPlayerHandleChange={handlePlayerHandleChange}
                draftMessage={draftMessage}
                onDraftMessageChange={setDraftMessage}
                onSendChat={handleSendWebChat}
                isDark={darkMode}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (44px+ ergonomic thumb targets, hidden on lg+) */}
      <nav
        aria-label="Mobile game navigation"
        className={`fixed bottom-0 left-0 right-0 z-30 lg:hidden border-t backdrop-blur-md ${
          darkMode
            ? 'bg-[#1B052E]/95 border-[#D4A437]/35'
            : 'bg-white/95 border-purple-200'
        }`}
      >
        <div className="grid grid-cols-4 h-14">
          {[
            { id: 'board' as const, label: 'Board', icon: Eye },
            { id: 'chat' as const, label: 'Chat', icon: MessageSquare },
            { id: 'leaderboard' as const, label: 'Leaders', icon: Trophy },
            { id: 'commands' as const, label: 'Commands', icon: Terminal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMobileTab(tab.id);
                  if (tab.id === 'chat' || tab.id === 'commands') {
                    setRightTab(tab.id);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F6C915]'
                    : darkMode
                      ? 'text-[#B5A1CC]'
                      : 'text-purple-700/70'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Host Studio Drawer */}
      <HostStudioDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        phase={phase}
        peeking={peeking}
        settings={settings}
        tiktokUsername={tiktokUsername}
        tiktokState={tiktokState}
        tiktokError={tiktokError}
        botSimActive={botSimActive}
        onToggleBotSim={() => setBotSimActive((v) => !v)}
        onConnectTikTok={handleConnectTikTok}
        onDisconnectTikTok={handleDisconnectTikTok}
        onReconnectTikTok={handleReconnectTikTok}
        onSetBoardSize={handleSetBoardSize}
        onSetTileMode={handleSetTileMode}
        onUpdateSettings={handleUpdateSettings}
        onTriggerPeek={handleTriggerPeek}
        onTogglePause={handleTogglePause}
        onResetScores={handleResetScores}
      />

      {showProfileModal && (
        <UnifiedAuthModal
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          user={siteUser}
          initialTab="account"
        />
      )}
    </div>
  );
}
