import './index.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Flag, Moon, Radio, Sun, Swords } from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { triggerVictoryConfetti } from '@/lib/confetti';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getLocalTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import {
  getActiveInteractiveStreamerSession,
  touchActiveInteractiveStreamerSession,
} from '@/lib/interactive-key-auth';
import { recordInteractiveWin } from '@/lib/interactive-win-tally';
import {
  attachResilientChatListeners,
  createEventDeduplicator,
  forceReconnectBridge,
  liveChatBridge,
  triggerResilientConnect,
} from '@/lib/live-chat-bridge';
import { useOverlayConfig, useOverlaySync } from '@/lib/live-overlay';
import {
  creditInteractiveScoreByTikTokHandle,
  getCleanDisplayName,
  getLiveConnectionSessionId,
  isPlaceholderAvatarUrl,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { refreshWbrCosmeticsBucketFromCloud } from '@/lib/cloud-progress';
import {
  refreshRegisteredUserLoadouts,
  resolvePlayerAvatarUrlForViewer,
  resolvePlayerLoadoutForViewer,
  useShortFuseCosmetics,
  WBR_COSMETICS_UPDATED_EVENT,
} from '@/lib/shortfuse-cosmetics';
import { BottomDock, HostDrawerTab } from './components/BottomDock';
import { CommandDeck } from './components/CommandDeck';
import { HostDrawer } from './components/HostDrawer';
import { PhysicsArenaCanvas } from './components/PhysicsArenaCanvas';
import { TopHeader } from './components/TopHeader';
import { RuleGuideModal } from './components/RuleGuideContent';
import { generateProfilePicture } from './data/avatarGenerator';
import { DEFAULT_LOADOUT, randomBotLoadout } from './data/cosmetics';
import { isValidEnglishWord } from './data/dictionary';
import {
  AVATAR_PALETTE,
  BOT_POOL,
  computeBotRaceActions,
  computeBotWaveAction,
  getBotSubset,
  pickBotWordForRace,
  pickBotWordForWave,
  pickRandomJoinMessage,
} from './engine/botSimulator';
import {
  ALL_PROMPT_RULES,
  DEFAULT_CUSTOM_RULES,
  getWaveDurationSec,
  hasBannedLetter,
  pickNextPromptRule,
  validatePromptRule,
} from './engine/prompts';
import { computeRaceStandings, computeRaceWordDistance } from './engine/raceLogic';
import { soundEngine } from './engine/soundEngine';
import { TikTokBridgeClient } from './engine/tiktokBridge';
import {
  ArenaFeedbackEvent,
  ChatMessagePayload,
  CosmeticItem,
  CustomGameRules,
  GameMode,
  GamePhase,
  HallOfFameEntry,
  IncomingChatLog,
  Player,
  PlayerLoadout,
  PromptRule,
  WordFlashEvent,
  WsConnectionState,
} from './types/game';

const STORAGE_KEYS = {
  HOF: 'wbr_hof_v1',
  LIVE_HANDLE: 'wbr_live_handle_v1',
  GAME_MODE: 'wbr_game_mode_v1',
};

const WAVE_INTRO_DURATION = 2.5;
const POST_MEMORIAL_INTRO_DURATION = 6.0;
const LAG_GRACE_DURATION = 3.0;
const BATTLE_DURATION = 2.6;
const RACE_ELIM_DURATION = 1.8;
const MEMORIAL_DURATION = 3.0;
const VICTORY_DURATION = 8.0;

interface WbrOverlaySnapshot {
  phase: GamePhase;
  wave: number;
  timeRemaining: number;
  totalPhaseDuration: number;
  isPaused: boolean;
  waitingForStart: boolean;
  players: Player[];
  currentRule: PromptRule | null;
  spinDisplayRule: PromptRule | null;
  feedbackEvent: ArenaFeedbackEvent | null;
  wordFlashes: WordFlashEvent[];
  waveEliminatedPlayers: Player[];
  wipeoutMessage: string | null;
  hallOfFame: HallOfFameEntry[];
  customRules: CustomGameRules;
  isLiveConnected: boolean;
  liveHandle: string;
}

function makePlayerId(username: string): string {
  return username.trim().replace(/^@/, '').toLowerCase();
}

/**
 * Extracts a single candidate answer word from a live chat comment:
 * - Normalizes accented Unicode characters (e.g. café -> CAFE, spárk -> SPARK)
 * - Skips leading @mentions (TikTok replies) and pure emoji/symbol/number tokens
 * - Skips a leading 1-2 letter filler (e.g. "a spark", "my spark") without scanning multi-word spam
 */
function extractSubmittedWord(rawComment: string): { displayToken: string; cleanWord: string } {
  const tokens = rawComment.trim().split(/\s+/).filter(Boolean);
  let fallbackDisplay = tokens[0] || '';
  let fallbackClean = '';

  for (let i = 0; i < tokens.length; i++) {
    const rawToken = tokens[i];
    if (rawToken.startsWith('@')) continue;

    const normalized = rawToken
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase();

    if (!normalized) continue;

    if (!fallbackClean) {
      fallbackDisplay = rawToken;
      fallbackClean = normalized;
    }

    if (normalized.length >= 3) {
      return { displayToken: rawToken, cleanWord: normalized };
    }

    // Only allow skipping up to 2 short filler words ("a", "my", "is") right before the real word
    if (i >= 2) break;
  }

  return { displayToken: fallbackDisplay, cleanWord: fallbackClean };
}

function makeInitials(username: string): string {
  const clean = username.replace(/^@/, '').replace(/[^a-zA-Z0-9]/g, '');
  if (clean.length >= 2) return clean.slice(0, 2).toUpperCase();
  if (clean.length === 1) return clean.toUpperCase();
  const unicodeChars = Array.from(username.replace(/^@/, '').trim()).filter((c) => c.trim().length > 0);
  if (unicodeChars.length > 0) return unicodeChars.slice(0, 2).join('').toUpperCase();
  return 'PL';
}

function hashColor(username: string): string {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = (hash * 31 + username.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  // Platform Overlay, Unified Auth & Daily Streak Hooks
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;
  const { user: currentUser } = useUnifiedAuth();
  const dailyStreak = useDailyStreak('wbr');
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showRuleGuide, setShowRuleGuide] = useState<boolean>(false);

  // Core Game State Machine
  const [phase, setPhase] = useState<GamePhase>('LOBBY');
  const [lobbySyncNonce, setLobbySyncNonce] = useState(0);
  const [wave, setWave] = useState<number>(1);
  const [customRules, setCustomRules] = useState<CustomGameRules>(() => {
    try {
      const savedMode = localStorage.getItem(STORAGE_KEYS.GAME_MODE);
      if (savedMode === 'RACE' || savedMode === 'BATTLE') {
        return { ...DEFAULT_CUSTOM_RULES, gameMode: savedMode };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CUSTOM_RULES;
  });
  const [timeRemaining, setTimeRemaining] = useState<number>(DEFAULT_CUSTOM_RULES.lobbyDurationSec);
  const [totalPhaseDuration, setTotalPhaseDuration] = useState<number>(
    DEFAULT_CUSTOM_RULES.lobbyDurationSec
  );
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [waitingForStart, setWaitingForStart] = useState<boolean>(false);

  const [players, setPlayers] = useState<Player[]>([]);
  const [currentRule, setCurrentRule] = useState<PromptRule | null>(null);
  const [spinDisplayRule, setSpinDisplayRule] = useState<PromptRule | null>(null);
  const [feedbackEvent, setFeedbackEvent] = useState<ArenaFeedbackEvent | null>(null);
  const [wordFlashes, setWordFlashes] = useState<WordFlashEvent[]>([]);
  const wordFlashTimersRef = useRef<Map<string, number>>(new Map());
  const nextFlashSlotRef = useRef<number>(0);
  const [waveEliminatedPlayers, setWaveEliminatedPlayers] = useState<Player[]>([]);
  const pendingElimIdsRef = useRef<string[]>([]);
  const [wipeoutMessage, setWipeoutMessage] = useState<string | null>(null);

  // Audio & UI Controls
  const [muted, setMuted] = useState<boolean>(true);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<HostDrawerTab>('chat');

  // Hall of Fame
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(() =>
    loadJson<HallOfFameEntry[]>(STORAGE_KEYS.HOF, [])
  );

  // Avatar Store & Economy (synced with Member Profile & Cloud Progress)
  const {
    coins,
    unlockedCosmetics,
    loadout: playerLoadout,
    buyOrEquip: buyOrEquipCosmetic,
    addCoins,
    syncEarnedCoins,
    syncingCoins,
  } = useShortFuseCosmetics(currentUser);
  const [botCosmeticsEnabled, setBotCosmeticsEnabled] = useState<boolean>(true);
  const isLiveConnectedRef = useRef(false);

  // Built-in Site TikTok LIVE Server Connection State
  const activeStreamerSession = getActiveInteractiveStreamerSession();
  const hasStreamerSession = Boolean(activeStreamerSession?.username);

  // Simulator & Manual Chat State (bots disabled automatically when a streamer is logged in)
  const [testUsername, setTestUsername] = useState<string>('You Live');
  const [simEnabled, setSimEnabled] = useState<boolean>(() => !hasStreamerSession);
  const [botCount, setBotCount] = useState<number>(35);
  const [chatLogs, setChatLogs] = useState<IncomingChatLog[]>([]);

  const [liveHandle, setLiveHandle] = useState<string>(() => {
    const fromSession = getActiveInteractiveStreamerSession()?.username || '';
    if (fromSession) return fromSession;
    try {
      return localStorage.getItem(STORAGE_KEYS.LIVE_HANDLE) || '';
    } catch {
      return '';
    }
  });
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  isLiveConnectedRef.current = isLiveConnected;
  const [isLiveConnecting, setIsLiveConnecting] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const liveSessionId = useMemo(
    () => getLiveConnectionSessionId('wbr'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUser?.uid, activeStreamerSession?.username]
  );

  // Local WebSocket Bridge State (TikFinity / EulerStream / Local Relay)
  const [wsUrl, setWsUrl] = useState<string>('ws://localhost:21213');
  const [wsState, setWsState] = useState<WsConnectionState>('DISCONNECTED');
  const [wsError, setWsError] = useState<string | null>(null);
  const [wsMessageCount, setWsMessageCount] = useState<number>(0);

  // Interactive Daily Round Tracking Refs
  const roundCounterRef = useRef<number>(1);
  const roundStartedRef = useRef<boolean>(false);

  // Mutable Refs for Zero-Stale-Closure High-Frequency Loop & Chat Ingestion
  const phaseRef = useRef<GamePhase>(phase);
  const waveRef = useRef<number>(wave);
  const playersRef = useRef<Player[]>(players);
  const currentRuleRef = useRef<PromptRule | null>(currentRule);
  const ruleLockedInIntroRef = useRef<boolean>(false);
  const recentRuleIdsRef = useRef<string[]>([]);
  const burnedWordsSetRef = useRef<Set<string>>(new Set());
  const burnedWordsListRef = useRef<string[]>([]);
  const customRulesRef = useRef<CustomGameRules>(customRules);
  const waveComboRef = useRef<number>(0);
  const lastTickSecRef = useRef<number>(99);
  const isPausedRef = useRef<boolean>(isPaused);
  const testUsernameRef = useRef<string>(testUsername);
  testUsernameRef.current = testUsername;
  const playerLoadoutRef = useRef<PlayerLoadout>(playerLoadout);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const addCoinsRef = useRef(addCoins);

  const isLocalHostPlayer = useCallback((handleOrName: string): boolean => {
    const cleanTarget = handleOrName.trim().replace(/^@+/, '').toLowerCase();
    if (!cleanTarget) return false;
    const u = currentUserRef.current;
    const linked =
      u && 'linkedTikTokHandle' in u && u.linkedTikTokHandle
        ? u.linkedTikTokHandle.trim().replace(/^@+/, '').toLowerCase()
        : '';
    if (linked && linked === cleanTarget) return true;
    const testClean = testUsernameRef.current.trim().replace(/^@+/, '').toLowerCase();
    if (!isLiveConnectedRef.current && testClean && testClean === cleanTarget) return true;
    return false;
  }, []);
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const botCosmeticsRef = useRef<boolean>(botCosmeticsEnabled);
  const botTimersRef = useRef<number[]>([]);
  const bridgeRef = useRef<TikTokBridgeClient | null>(null);
  const lastLobbyJoinRefreshRef = useRef<number>(0);

  // Keep refs synchronized with state
  phaseRef.current = phase;
  waveRef.current = wave;
  playersRef.current = players;
  currentRuleRef.current = currentRule;
  customRulesRef.current = customRules;
  isPausedRef.current = isPaused;
  testUsernameRef.current = testUsername;
  playerLoadoutRef.current = playerLoadout;
  currentUserRef.current = currentUser;
  addCoinsRef.current = addCoins;
  botCosmeticsRef.current = botCosmeticsEnabled;

  const applyLatestViewerDecorations = useCallback(() => {
    const myTestId = makePlayerId(testUsernameRef.current);
    const signedInUser = currentUserRef.current;
    const myLinkedId = signedInUser?.linkedTikTokHandle
      ? makePlayerId(signedInUser.linkedTikTokHandle)
      : '';
    const myCleanName = signedInUser ? getCleanDisplayName(signedInUser) : '';
    const myNameId =
      myCleanName && myCleanName !== 'Guest Solver' && myCleanName !== 'Player'
        ? makePlayerId(myCleanName)
        : '';
    const ownProfileAvatar =
      signedInUser?.photoURL && !isPlaceholderAvatarUrl(signedInUser.photoURL)
        ? signedInUser.photoURL
        : null;

    setPlayers((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        if (p.isBot) return p;
        const isMe =
          p.id === myTestId ||
          (myLinkedId !== '' && p.id === myLinkedId) ||
          (myNameId !== '' && p.id === myNameId);
        const resolvedLoadout = isMe
          ? playerLoadoutRef.current
          : resolvePlayerLoadoutForViewer(p.tiktokHandle, p.username) || DEFAULT_LOADOUT;
        const resolvedAvatar =
          (isMe ? ownProfileAvatar : null) ||
          resolvePlayerAvatarUrlForViewer(p.tiktokHandle, p.username);

        const loadoutChanged =
          p.loadout.hat !== resolvedLoadout.hat ||
          p.loadout.trail !== resolvedLoadout.trail ||
          p.loadout.elimEffect !== resolvedLoadout.elimEffect;
        const avatarChanged = Boolean(resolvedAvatar && resolvedAvatar !== p.avatarUrl);

        if (!loadoutChanged && !avatarChanged) {
          return p;
        }
        changed = true;
        return {
          ...p,
          loadout: loadoutChanged ? { ...resolvedLoadout } : p.loadout,
          avatarUrl: avatarChanged && resolvedAvatar ? resolvedAvatar : p.avatarUrl,
        };
      });
      if (changed) {
        playersRef.current = next;
        return next;
      }
      return prev;
    });
  }, []);

  const syncViewerLoadouts = useCallback(async () => {
    await Promise.allSettled([
      refreshRegisteredUserLoadouts(true),
      refreshWbrCosmeticsBucketFromCloud({ force: true }),
    ]);
    applyLatestViewerDecorations();
  }, [applyLatestViewerDecorations]);

  // Check for updated player decorations at the start of every LOBBY (for any streamer)
  // and gently re-check mid-lobby so players joining or editing gear mid-lobby update cleanly.
  useEffect(() => {
    if (isOverlay) return;
    let cancelled = false;
    const runSync = async () => {
      await Promise.allSettled([
        refreshRegisteredUserLoadouts(true),
        refreshWbrCosmeticsBucketFromCloud({ force: true }),
      ]);
      if (cancelled) return;
      applyLatestViewerDecorations();
    };

    if (phase === 'LOBBY') {
      void runSync();
    }

    const handleLocalCosmeticsUpdate = () => {
      if (!cancelled) applyLatestViewerDecorations();
    };
    window.addEventListener(WBR_COSMETICS_UPDATED_EVENT, handleLocalCosmeticsUpdate);
    window.addEventListener('storage', handleLocalCosmeticsUpdate);

    const pollIntervalMs = phase === 'LOBBY' ? 15_000 : 0;
    const interval =
      pollIntervalMs > 0
        ? window.setInterval(() => {
            void runSync();
          }, pollIntervalMs)
        : null;

    return () => {
      cancelled = true;
      window.removeEventListener(WBR_COSMETICS_UPDATED_EVENT, handleLocalCosmeticsUpdate);
      window.removeEventListener('storage', handleLocalCosmeticsUpdate);
      if (interval !== null) {
        window.clearInterval(interval);
      }
    };
  }, [isOverlay, phase, lobbySyncNonce, applyLatestViewerDecorations]);

  useEffect(() => {
    if (isOverlay) return;
    try {
      localStorage.setItem(STORAGE_KEYS.HOF, JSON.stringify(hallOfFame));
    } catch {
      // ignore
    }
  }, [hallOfFame, isOverlay]);

  useEffect(() => {
    if (isOverlay) return;
    try {
      localStorage.setItem(STORAGE_KEYS.LIVE_HANDLE, liveHandle);
    } catch {
      // ignore
    }
  }, [liveHandle, isOverlay]);

  useEffect(() => {
    if (isOverlay) return;
    try {
      localStorage.setItem(STORAGE_KEYS.GAME_MODE, customRules.gameMode);
    } catch {
      // ignore
    }
  }, [customRules.gameMode, isOverlay]);

  // Sync testUsername with signed-in member name if untouched
  useEffect(() => {
    if (currentUser && testUsername === 'You Live') {
      const cleanName = getCleanDisplayName(currentUser);
      if (cleanName && cleanName !== 'Guest Solver' && cleanName !== 'Player') {
        setTestUsername(cleanName);
      }
    }
  }, [currentUser, testUsername]);

  // Unlock Web Audio on first user interaction anywhere in viewport
  useEffect(() => {
    if (isOverlay) return;
    const unlockAudio = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [isOverlay]);

  // Immediately reflect loadout changes onto the signed-in player's live avatar in the arena
  useEffect(() => {
    if (isOverlay) return;
    const targetIds = new Set<string>();
    const testId = makePlayerId(testUsername);
    if (testId) targetIds.add(testId);
    if (currentUser?.linkedTikTokHandle) {
      const handleId = makePlayerId(currentUser.linkedTikTokHandle);
      if (handleId) targetIds.add(handleId);
    }
    if (currentUser) {
      const cleanName = getCleanDisplayName(currentUser);
      if (cleanName && cleanName !== 'Guest Solver' && cleanName !== 'Player') {
        const nameId = makePlayerId(cleanName);
        if (nameId) targetIds.add(nameId);
      }
    }
    if (targetIds.size === 0) return;
    const ownProfileAvatar =
      currentUser?.photoURL && !isPlaceholderAvatarUrl(currentUser.photoURL)
        ? currentUser.photoURL
        : null;
    setPlayers((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        if (!targetIds.has(p.id)) return p;
        const loadoutChanged =
          p.loadout.hat !== playerLoadout.hat ||
          p.loadout.trail !== playerLoadout.trail ||
          p.loadout.elimEffect !== playerLoadout.elimEffect;
        const avatarChanged = Boolean(ownProfileAvatar && ownProfileAvatar !== p.avatarUrl);
        if (!loadoutChanged && !avatarChanged) return p;
        changed = true;
        return {
          ...p,
          loadout: { ...playerLoadout },
          avatarUrl: avatarChanged && ownProfileAvatar ? ownProfileAvatar : p.avatarUrl,
        };
      });
      if (changed) {
        playersRef.current = next;
        return next;
      }
      return prev;
    });
  }, [playerLoadout, testUsername, currentUser, isOverlay]);

  const clearBotTimers = useCallback(() => {
    for (const tid of botTimersRef.current) {
      window.clearTimeout(tid);
    }
    botTimersRef.current = [];
  }, []);

  // Automatically disable and remove bots whenever a streamer is logged in or LIVE connected
  useEffect(() => {
    if (isOverlay) return;
    if (isLiveConnected || hasStreamerSession) {
      setSimEnabled(false);
      clearBotTimers();
      const nonBots = playersRef.current.filter((p) => !p.isBot);
      if (nonBots.length !== playersRef.current.length) {
        playersRef.current = nonBots;
        setPlayers(nonBots);
      }
    }
  }, [isLiveConnected, hasStreamerSession, isOverlay, clearBotTimers]);

  const clearAllWordFlashes = useCallback(() => {
    for (const tid of wordFlashTimersRef.current.values()) {
      window.clearTimeout(tid);
    }
    wordFlashTimersRef.current.clear();
    nextFlashSlotRef.current = 0;
    setWordFlashes([]);
  }, []);

  // Clean up word flash timers on unmount
  useEffect(() => {
    return () => {
      for (const tid of wordFlashTimersRef.current.values()) {
        window.clearTimeout(tid);
      }
      wordFlashTimersRef.current.clear();
    };
  }, []);

  const pushChatLog = useCallback(
    (username: string, comment: string, result: IncomingChatLog['result']) => {
      setChatLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          username,
          comment,
          result,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  /**
   * Core Incoming Chat Validation Pipeline
   * Used identically by Built-in Site TikTok LIVE Bridge, Manual Test Chat,
   * Built-In 35-Bot Simulator, Local WebSocket Bridge, and window.onTikTokChatMessage()
   */
  const processChatMessage = useCallback(
    (payload: ChatMessagePayload) => {
      if (isOverlay) return;
      const displayName = (payload.nickname || payload.username || '').trim().replace(/^@/, '');
      const rawHandle = (payload.handle || payload.username || displayName).trim().replace(/^@/, '');
      const rawComment = (payload.comment || '').trim();
      if (!displayName || !rawComment) return;

      const playerId = makePlayerId(rawHandle || displayName);
      const currentPhase = phaseRef.current;
      const rules = customRulesRef.current;
      const myTestId = makePlayerId(testUsernameRef.current);

      const currentPlayers = playersRef.current;
      let existingPlayer = currentPlayers.find((p) => p.id === playerId);

      // Helper to spawn a new player into the arena
      const spawnPlayer = (): Player | null => {
        if (currentPlayers.length >= rules.maxPlayers) return null;
        const identityKey = rawHandle || displayName;
        const color = hashColor(identityKey);
        const signedInUser = currentUserRef.current;
        const myLinkedId = signedInUser?.linkedTikTokHandle
          ? makePlayerId(signedInUser.linkedTikTokHandle)
          : '';
        const myCleanName = signedInUser ? getCleanDisplayName(signedInUser) : '';
        const myNameId =
          myCleanName && myCleanName !== 'Guest Solver' && myCleanName !== 'Player'
            ? makePlayerId(myCleanName)
            : '';
        const isCurrentMember =
          !payload.isBot &&
          (playerId === myTestId ||
            (myLinkedId !== '' && playerId === myLinkedId) ||
            (myNameId !== '' && playerId === myNameId));

        const resolvedLoadout = isCurrentMember
          ? { ...playerLoadoutRef.current }
          : payload.isBot
            ? randomBotLoadout(botCosmeticsRef.current)
            : resolvePlayerLoadoutForViewer(rawHandle, displayName) || { ...DEFAULT_LOADOUT };

        const memberAvatar =
          isCurrentMember && signedInUser?.photoURL && !isPlaceholderAvatarUrl(signedInUser.photoURL)
            ? signedInUser.photoURL
            : !payload.isBot
              ? resolvePlayerAvatarUrlForViewer(rawHandle, displayName)
              : null;
        const incomingAvatar =
          payload.avatarUrl && !isPlaceholderAvatarUrl(payload.avatarUrl) ? payload.avatarUrl : null;

        const newPlayer: Player = {
          id: playerId,
          username: displayName,
          tiktokHandle: rawHandle,
          avatarUrl: memberAvatar || incomingAvatar || generateProfilePicture(identityKey),
          color,
          accentColor: color,
          initials: makeInitials(displayName),
          alive: true,
          safe: false,
          raceDistance: 0,
          raceTotalDistance: 0,
          raceWordsCount: 0,
          isBot: payload.isBot ?? false,
          loadout: resolvedLoadout,
        };
        const updated = [...playersRef.current, newPlayer];
        playersRef.current = updated;
        setPlayers(updated);
        soundEngine.playJoin();
        return newPlayer;
      };

      // 1) LOBBY PHASE: Any incoming message joins the player or refreshes their picture & decorations
      if (currentPhase === 'LOBBY') {
        if (!existingPlayer) {
          const spawned = spawnPlayer();
          if (spawned) {
            pushChatLog(displayName, rawComment, 'JOINED');
          }
        } else {
          const signedInUser = currentUserRef.current;
          const myLinkedId = signedInUser?.linkedTikTokHandle
            ? makePlayerId(signedInUser.linkedTikTokHandle)
            : '';
          const myCleanName = signedInUser ? getCleanDisplayName(signedInUser) : '';
          const myNameId =
            myCleanName && myCleanName !== 'Guest Solver' && myCleanName !== 'Player'
              ? makePlayerId(myCleanName)
              : '';
          const isCurrentMember =
            !payload.isBot &&
            (playerId === myTestId ||
              (myLinkedId !== '' && playerId === myLinkedId) ||
              (myNameId !== '' && playerId === myNameId));

          const resolvedLoadout = isCurrentMember
            ? playerLoadoutRef.current
            : !payload.isBot
              ? resolvePlayerLoadoutForViewer(rawHandle, displayName)
              : null;
          const memberAvatar =
            isCurrentMember && signedInUser?.photoURL && !isPlaceholderAvatarUrl(signedInUser.photoURL)
              ? signedInUser.photoURL
              : !payload.isBot
                ? resolvePlayerAvatarUrlForViewer(rawHandle, displayName)
                : null;
          const incomingAvatar =
            payload.avatarUrl && !isPlaceholderAvatarUrl(payload.avatarUrl) ? payload.avatarUrl : null;
          const nextAvatar = memberAvatar || incomingAvatar || existingPlayer.avatarUrl;

          const nameChanged = existingPlayer.username !== displayName;
          const avatarChanged = nextAvatar !== existingPlayer.avatarUrl;
          const loadoutChanged = Boolean(
            resolvedLoadout &&
              (existingPlayer.loadout.hat !== resolvedLoadout.hat ||
                existingPlayer.loadout.trail !== resolvedLoadout.trail ||
                existingPlayer.loadout.elimEffect !== resolvedLoadout.elimEffect)
          );

          if (nameChanged || avatarChanged || loadoutChanged) {
            const updated = playersRef.current.map((p) =>
              p.id === playerId
                ? {
                    ...p,
                    username: displayName,
                    initials: makeInitials(displayName),
                    avatarUrl: nextAvatar,
                    loadout: loadoutChanged && resolvedLoadout ? { ...resolvedLoadout } : p.loadout,
                  }
                : p
            );
            playersRef.current = updated;
            setPlayers(updated);
          }
        }

        if (!payload.isBot) {
          const nowMs = Date.now();
          if (nowMs - lastLobbyJoinRefreshRef.current >= 2_500) {
            lastLobbyJoinRefreshRef.current = nowMs;
            void syncViewerLoadouts();
          }
        }
        return;
      }

      // 2) LOCKED INTRO PREVIEW, ACTIVE WAVE & STREAM LAG GRACE PHASE:
      // Once the slot spin locks the real rule on screen during WAVE_INTRO, accept valid answers right away
      // (without buzzing red errors for casual pre-wave chatter) so eager chat answers aren't silently dropped!
      const isLockedIntroPreview =
        currentPhase === 'WAVE_INTRO' && ruleLockedInIntroRef.current;
      if (
        currentPhase !== 'ACTIVE_WAVE' &&
        currentPhase !== 'LAG_GRACE' &&
        !isLockedIntroPreview
      ) {
        return;
      }

      if (!existingPlayer) {
        if (waveRef.current === 1 && rules.allowWave1LateJoin) {
          existingPlayer = spawnPlayer() ?? undefined;
        }
        if (!existingPlayer) {
          return;
        }
      }

      if (!existingPlayer.alive) {
        return;
      }

      const isRaceMode = rules.gameMode === 'RACE';
      // In normal Battle mode, once a player has landed a correct word for this round,
      // ignore further guesses from them so they cannot burn words and block other players.
      if (!isRaceMode && existingPlayer.safe) {
        return;
      }

      const activeRule = currentRuleRef.current;
      if (!activeRule) return;

      // Clean and uppercase the submitted word token (handles @mentions, leading emojis, accents & short fillers)
      const { displayToken, cleanWord } = extractSubmittedWord(rawComment);

      if (cleanWord.length < 3) {
        if (isLockedIntroPreview) return;
        soundEngine.playError();
        setFeedbackEvent({
          type: 'INVALID',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        pushChatLog(displayName, displayToken || rawComment, 'INVALID');
        return;
      }

      // Check globally banned letters first
      const bannedHit = hasBannedLetter(cleanWord, rules.bannedLetters);
      if (bannedHit) {
        if (isLockedIntroPreview) return;
        soundEngine.playError();
        setFeedbackEvent({
          type: 'BANNED',
          playerId,
          text: `NO "${bannedHit}"!`,
          timestamp: Date.now() + Math.random(),
        });
        pushChatLog(displayName, cleanWord, 'BANNED');
        return;
      }

      // Check Burned Words Set
      if (burnedWordsSetRef.current.has(cleanWord)) {
        if (isLockedIntroPreview) return;
        soundEngine.playError();
        setFeedbackEvent({
          type: 'TAKEN',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        pushChatLog(displayName, cleanWord, 'TAKEN');
        return;
      }

      // Check Dictionary + Current Wave Prompt Rule
      const validDict = isValidEnglishWord(cleanWord, rules.globalCategory);
      const validRule = validatePromptRule(cleanWord, activeRule);

      if (!validDict || !validRule) {
        if (isLockedIntroPreview) return;
        soundEngine.playError();
        setFeedbackEvent({
          type: 'INVALID',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        pushChatLog(displayName, cleanWord, 'INVALID');
        return;
      }

      // VALID & UNIQUE WORD -> In Race Mode climb upwards proportional to word length; in Battle Mode mark SAFE!
      burnedWordsSetRef.current.add(cleanWord);
      const nextBurned = [cleanWord, ...burnedWordsListRef.current];
      burnedWordsListRef.current = nextBurned;

      const gainedMeters = isRaceMode ? computeRaceWordDistance(cleanWord) : 0;

      const nextPlayers = playersRef.current.map((p) => {
        if (p.id !== playerId) return p;
        if (isRaceMode) {
          const nextDist = (p.raceDistance ?? 0) + gainedMeters;
          const nextTotal = (p.raceTotalDistance ?? 0) + gainedMeters;
          const nextBest =
            !p.raceBestWord || cleanWord.length >= p.raceBestWord.length
              ? cleanWord
              : p.raceBestWord;
          return {
            ...p,
            username: displayName,
            tiktokHandle: p.tiktokHandle || rawHandle,
            safe: true,
            lastWord: cleanWord,
            lastWordTimestamp: Date.now(),
            raceDistance: nextDist,
            raceTotalDistance: nextTotal,
            raceWordsCount: (p.raceWordsCount ?? 0) + 1,
            raceBestWord: nextBest,
          };
        }
        return {
          ...p,
          username: displayName,
          tiktokHandle: p.tiktokHandle || rawHandle,
          safe: true,
          lastWord: cleanWord,
          lastWordTimestamp: Date.now(),
        };
      });
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);

      waveComboRef.current += 1;
      soundEngine.playSafe(waveComboRef.current);

      setFeedbackEvent(
        isRaceMode
          ? {
              type: 'RACE_CLIMB',
              playerId,
              text: cleanWord,
              distanceDelta: gainedMeters,
              timestamp: Date.now() + Math.random(),
            }
          : {
              type: 'SAFE',
              playerId,
              text: cleanWord,
              timestamp: Date.now() + Math.random(),
            }
      );

      // Flash used word across the arena in Race Mode only (Normal Battle Mode keeps above-player word bubbles only)
      if (isRaceMode) {
        const flashedAvatar =
          existingPlayer.avatarUrl || payload.avatarUrl || generateProfilePicture(rawHandle || displayName);
        const flashId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const nowMs = Date.now();
        setWordFlashes((prev) => {
          const occupied = new Set(prev.map((f) => f.slot));
          let chosenSlot: number | null = null;
          for (let offset = 0; offset < 10; offset += 1) {
            const candidate = (nextFlashSlotRef.current + offset) % 10;
            if (!occupied.has(candidate)) {
              chosenSlot = candidate;
              break;
            }
          }
          if (chosenSlot === null) {
            const oldest = [...prev].sort((a, b) => a.timestamp - b.timestamp)[0];
            chosenSlot = oldest ? oldest.slot : nextFlashSlotRef.current % 10;
          }
          nextFlashSlotRef.current = (chosenSlot + 1) % 10;

          const replaced = prev.find((f) => f.slot === chosenSlot);
          if (replaced) {
            const oldTid = wordFlashTimersRef.current.get(replaced.id);
            if (oldTid !== undefined) {
              window.clearTimeout(oldTid);
              wordFlashTimersRef.current.delete(replaced.id);
            }
          }

          const nextFlash: WordFlashEvent = {
            id: flashId,
            slot: chosenSlot,
            word: cleanWord,
            username: displayName,
            avatarUrl: flashedAvatar,
            color: existingPlayer.color,
            distanceDelta: gainedMeters,
            timestamp: nowMs,
          };
          return [...prev.filter((f) => f.slot !== chosenSlot), nextFlash];
        });
        const tid = window.setTimeout(() => {
          wordFlashTimersRef.current.delete(flashId);
          setWordFlashes((curr) => curr.filter((f) => f.id !== flashId));
        }, 2200);
        wordFlashTimersRef.current.set(flashId, tid);
      }

      pushChatLog(
        displayName,
        isRaceMode ? `${cleanWord} (+${gainedMeters}m · +25c)` : `${cleanWord} (+25c)`,
        'SAFE'
      );

      // Award Fuse Coins + credit each real viewer's linked Missing Piece account accurately
      if (!payload.isBot) {
        const viewerHandle = existingPlayer.tiktokHandle || rawHandle || displayName;
        const isSelf = isLocalHostPlayer(viewerHandle) || isLocalHostPlayer(displayName);
        if (isSelf) {
          addCoinsRef.current(25);
        }
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: viewerHandle,
          gameId: 'wbr',
          pointsEarned: 25,
          // Credit viewer's Hostinger MySQL Fuse Coin wallet for remote players (avoid double-counting self)
          fuseCoinsEarned: isSelf ? 0 : 25,
          avatarUrl: existingPlayer.avatarUrl,
          reason: isRaceMode
            ? `Short Fuse race word (${cleanWord} +${gainedMeters}m)`
            : `Short Fuse safe word (${cleanWord})`,
        });
      }

      // Early Wave End (Battle Mode only — in Race Mode players keep racing until timer ends)
      if (!isRaceMode && !isLockedIntroPreview) {
        const aliveList = nextPlayers.filter((p) => p.alive);
        if (aliveList.length > 1 && aliveList.every((p) => p.safe)) {
          setTimeRemaining((prev) => (prev > 0.5 ? 0.5 : prev));
        }
      }
    },
    [pushChatLog, isOverlay, syncViewerLoadouts]
  );

  // Attach Built-in Site TikTok LIVE Resilient Bridge (Socket.IO + HTTP Poll + Webhook)
  useEffect(() => {
    if (isOverlay) return;
    const deduplicator = createEventDeduplicator();
    const detach = attachResilientChatListeners({
      gameId: 'wbr',
      deduplicator,
      onStatus: (status) => {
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
        const nickname = (ev.nickname || ev.uniqueId || '').trim();
        const handle = (ev.uniqueId || ev.nickname || '').trim();
        const comment = (ev.comment || '').trim();
        if (!nickname || !comment) return;
        processChatMessage({
          username: nickname,
          nickname,
          handle,
          avatarUrl: ev.profilePictureUrl || undefined,
          comment,
          isBot: false,
        });
      },
    });
    return () => {
      detach();
    };
  }, [isOverlay, processChatMessage]);

  // Attach global window.onTikTokChatMessage & Local WebSocket Bridge client
  useEffect(() => {
    if (isOverlay) return;
    const client = new TikTokBridgeClient(
      (msg) => {
        setWsMessageCount((c) => c + 1);
        processChatMessage(msg);
      },
      (status, error) => {
        setWsState(status);
        setWsError(error ?? null);
      }
    );
    bridgeRef.current = client;
    const detachHook = client.attachWindowHook();

    return () => {
      detachHook();
      client.disconnect();
      bridgeRef.current = null;
    };
  }, [processChatMessage, isOverlay]);

  // Built-in Site TikTok LIVE Connect / Disconnect / Force Reconnect Handlers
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
        gameId: 'wbr',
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
    void liveChatBridge.disconnectStream('wbr', liveSessionId);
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
        gameId: 'wbr',
      },
      () => {
        setIsLiveConnecting(false);
      }
    );
  }, [liveHandle, liveSessionId]);

  // Phase Transition Helpers
  const startLobbyPhase = useCallback(() => {
    if (roundStartedRef.current) {
      const token = `wbr-round-${roundCounterRef.current}`;
      const canContinue = tryConsumeOrCheckNextRound('wbr', token);
      if (!canContinue) {
        clearBotTimers();
        setIsPaused(true);
        return;
      }
      roundCounterRef.current += 1;
      roundStartedRef.current = false;
    }

    clearBotTimers();
    const dur = customRulesRef.current.lobbyDurationSec;
    playersRef.current = [];
    setPlayers([]);
    burnedWordsSetRef.current = new Set();
    burnedWordsListRef.current = [];
    pendingElimIdsRef.current = [];
    setWaveEliminatedPlayers([]);
    setCurrentRule(null);
    currentRuleRef.current = null;
    // Keep a short cross-match tail so back-to-back games also stay fresh
    if (recentRuleIdsRef.current.length > 10) {
      recentRuleIdsRef.current = recentRuleIdsRef.current.slice(-10);
    }
    setSpinDisplayRule(null);
    setWipeoutMessage(null);
    clearAllWordFlashes();
    setWaitingForStart(false);
    setWave(1);
    setPhase('LOBBY');
    setLobbySyncNonce((n) => n + 1);
    setTotalPhaseDuration(dur);
    setTimeRemaining(dur);
    lastTickSecRef.current = 99;
  }, [clearBotTimers, clearAllWordFlashes]);

  // Reset to Lobby and HOLD (paused) until the host presses Start
  const handleResetToLobby = useCallback(() => {
    clearBotTimers();
    clearAllWordFlashes();
    const dur = customRulesRef.current.lobbyDurationSec;
    playersRef.current = [];
    setPlayers([]);
    burnedWordsSetRef.current = new Set();
    burnedWordsListRef.current = [];
    pendingElimIdsRef.current = [];
    setWaveEliminatedPlayers([]);
    setCurrentRule(null);
    currentRuleRef.current = null;
    if (recentRuleIdsRef.current.length > 10) {
      recentRuleIdsRef.current = recentRuleIdsRef.current.slice(-10);
    }
    setSpinDisplayRule(null);
    setWipeoutMessage(null);
    setWave(1);
    setPhase('LOBBY');
    setLobbySyncNonce((n) => n + 1);
    setTotalPhaseDuration(dur);
    setTimeRemaining(dur);
    setIsPaused(true);
    setWaitingForStart(true);
    lastTickSecRef.current = 99;
  }, [clearBotTimers, clearAllWordFlashes]);

  const startWaveIntroPhase = useCallback(
    (nextWave: number, introDuration: number = WAVE_INTRO_DURATION) => {
      if (nextWave === 1) {
        roundStartedRef.current = true;
        // One final decoration sync as Wave 1 starts so mid-lobby changes are applied
        void syncViewerLoadouts();
      }
      clearBotTimers();
      clearAllWordFlashes();
      pendingElimIdsRef.current = [];
      setWaveEliminatedPlayers([]);
      setWipeoutMessage(null);
      burnedWordsSetRef.current = new Set();
      burnedWordsListRef.current = [];
      waveComboRef.current = 0;

      // Reset safe status & per-round race climb distance for all alive players
      const resetPlayers = playersRef.current.map((p) =>
        p.alive
          ? {
              ...p,
              safe: false,
              lastWord: undefined,
              lastWordTimestamp: undefined,
              raceDistance: 0,
              raceWordsCount: 0,
              raceBestWord: undefined,
            }
          : p
      );
      playersRef.current = resetPlayers;
      setPlayers(resetPlayers);

      const chosen = pickNextPromptRule(
        nextWave,
        customRulesRef.current,
        currentRuleRef.current?.id,
        recentRuleIdsRef.current
      );
      recentRuleIdsRef.current = [...recentRuleIdsRef.current, chosen.id].slice(-28);
      currentRuleRef.current = chosen;
      ruleLockedInIntroRef.current = false;
      setCurrentRule(chosen);
      setWave(nextWave);
      setPhase('WAVE_INTRO');
      setTotalPhaseDuration(introDuration);
      setTimeRemaining(introDuration);
      lastTickSecRef.current = 99;
    },
    [clearBotTimers, clearAllWordFlashes, syncViewerLoadouts]
  );

  const startActiveWavePhase = useCallback(() => {
    const dur = getWaveDurationSec(waveRef.current, customRulesRef.current);
    ruleLockedInIntroRef.current = false;
    setSpinDisplayRule(null);
    setPhase('ACTIVE_WAVE');
    setTotalPhaseDuration(dur);
    setTimeRemaining(dur);
    lastTickSecRef.current = 99;
  }, []);

  const startVictoryPhase = useCallback(
    (winner: Player) => {
      clearBotTimers();
      setPhase('VICTORY');
      setTotalPhaseDuration(VICTORY_DURATION);
      setTimeRemaining(VICTORY_DURATION);
      soundEngine.playVictory();
      triggerVictoryConfetti();
      setFeedbackEvent({
        type: 'VICTORY',
        playerId: winner.id,
        timestamp: Date.now() + Math.random(),
      });

      // Record Daily Limit Round Completion + Daily Streak + Interactive Win Tally
      recordInteractiveRoundCompleted('wbr', `wbr-round-${roundCounterRef.current}`);
      recordDailyPuzzleSolved('wbr', getLocalTodayDateStr());
      recordInteractiveWin('wbr', winner.username, winner.avatarUrl);

      // Credit winner's linked Missing Piece account & Fuse Coin wallet accurately
      if (!winner.isBot) {
        const winnerHandle = winner.tiktokHandle || winner.username;
        const isSelf = isLocalHostPlayer(winnerHandle) || isLocalHostPlayer(winner.username);
        if (isSelf) {
          addCoinsRef.current(150);
        }
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: winnerHandle,
          gameId: 'wbr',
          pointsEarned: 150,
          fuseCoinsEarned: isSelf ? 0 : 150,
          avatarUrl: winner.avatarUrl,
          reason: `Short Fuse Champion (Wave ${waveRef.current})`,
        });
      } else {
        // Demo / bot round participation reward for the host
        addCoinsRef.current(35);
      }

      // Update Live Hall of Fame
      setHallOfFame((prev) => {
        const idx = prev.findIndex(
          (e) => e.username.toLowerCase() === winner.username.toLowerCase()
        );
        let updated: HallOfFameEntry[];
        if (idx >= 0) {
          updated = prev.map((entry, i) =>
            i === idx ? { ...entry, wins: entry.wins + 1 } : entry
          );
        } else {
          updated = [
            ...prev,
            {
              username: winner.username,
              avatarUrl: winner.avatarUrl,
              color: winner.color,
              initials: winner.initials,
              wins: 1,
            },
          ];
        }
        return updated.sort((a, b) => b.wins - a.wins).slice(0, 12);
      });
    },
    [clearBotTimers]
  );

  const runEliminationResolution = useCallback(() => {
    clearBotTimers();
    clearAllWordFlashes();
    const rules = customRulesRef.current;

    // RACE MODE: No fighting — eliminate the rear players below the vertical climb cutoff!
    if (rules.gameMode === 'RACE') {
      const standings = computeRaceStandings(playersRef.current, rules.raceElimPercent);

      if (standings.isTotalWipeout) {
        pendingElimIdsRef.current = [];
        setWaveEliminatedPlayers([]);
        soundEngine.playRevive();
        setWipeoutMessage('NO MOVEMENT! RESTARTING ROUND!');
        setFeedbackEvent({
          type: 'REVIVE',
          timestamp: Date.now() + Math.random(),
        });
        setPhase('ELIMINATION');
        setTotalPhaseDuration(2.2);
        setTimeRemaining(2.2);
        return;
      }

      if (standings.eliminated.length === 0) {
        pendingElimIdsRef.current = [];
        setWaveEliminatedPlayers([]);
        setPhase('ELIMINATION');
        setTotalPhaseDuration(0.8);
        setTimeRemaining(0.8);
        return;
      }

      const eliminatedIds = standings.eliminated.map((p) => p.id);
      pendingElimIdsRef.current = eliminatedIds;
      setWaveEliminatedPlayers(standings.eliminated);
      soundEngine.playSlotTick();
      setFeedbackEvent({
        type: 'RACE_ELIM',
        playerIds: eliminatedIds,
        timestamp: Date.now() + Math.random(),
      });

      setPhase('ELIMINATION');
      setTotalPhaseDuration(RACE_ELIM_DURATION);
      setTimeRemaining(RACE_ELIM_DURATION);
      return;
    }

    // BATTLE MODE: Classic arena clash eliminating unsafe players
    const alivePlayers = playersRef.current.filter((p) => p.alive);
    const unsafePlayers = alivePlayers.filter((p) => !p.safe);
    const safePlayers = alivePlayers.filter((p) => p.safe);

    // Edge case: 0 survivors -> TOTAL WIPEOUT REVIVE!
    if (alivePlayers.length > 0 && safePlayers.length === 0) {
      pendingElimIdsRef.current = [];
      setWaveEliminatedPlayers([]);
      soundEngine.playRevive();
      setWipeoutMessage('TOTAL WIPEOUT! REVIVING LAST WAVE!');
      setFeedbackEvent({
        type: 'REVIVE',
        timestamp: Date.now() + Math.random(),
      });
      setPhase('ELIMINATION');
      setTotalPhaseDuration(2.2);
      setTimeRemaining(2.2);
      return;
    }

    // Edge case: 100% survived -> quick transition straight to next wave
    if (unsafePlayers.length === 0) {
      pendingElimIdsRef.current = [];
      setWaveEliminatedPlayers([]);
      setPhase('ELIMINATION');
      setTotalPhaseDuration(0.8);
      setTimeRemaining(0.8);
      return;
    }

    // Battle Sequence: keep unsafe players in the arena while all balls collide & destroy those who are out!
    const eliminatedIds = unsafePlayers.map((p) => p.id);
    pendingElimIdsRef.current = eliminatedIds;
    setWaveEliminatedPlayers(unsafePlayers);
    soundEngine.playSlotTick();
    setFeedbackEvent({
      type: 'BATTLE',
      playerIds: eliminatedIds,
      timestamp: Date.now() + Math.random(),
    });

    setPhase('ELIMINATION');
    setTotalPhaseDuration(BATTLE_DURATION);
    setTimeRemaining(BATTLE_DURATION);
  }, [clearBotTimers, clearAllWordFlashes]);

  // Handle transition when a phase timer reaches 0.0s
  const advanceFromCurrentPhase = useCallback(() => {
    const current = phaseRef.current;

    if (current === 'LOBBY') {
      const alive = playersRef.current.filter((p) => p.alive);
      if (alive.length < 2) {
        if (alive.length === 1 && !simEnabled) {
          startWaveIntroPhase(1);
        } else {
          const dur = customRulesRef.current.lobbyDurationSec;
          setTotalPhaseDuration(dur);
          setTimeRemaining(dur);
        }
        return;
      }
      startWaveIntroPhase(1);
      return;
    }

    if (current === 'WAVE_INTRO') {
      startActiveWavePhase();
      return;
    }

    if (current === 'ACTIVE_WAVE') {
      const alivePlayers = playersRef.current.filter((p) => p.alive);
      const isRaceMode = customRulesRef.current.gameMode === 'RACE';
      const allMultiplayerSafe =
        !isRaceMode && alivePlayers.length > 1 && alivePlayers.every((p) => p.safe);
      if (allMultiplayerSafe) {
        runEliminationResolution();
      } else {
        clearBotTimers();
        setPhase('LAG_GRACE');
        setTotalPhaseDuration(LAG_GRACE_DURATION);
        setTimeRemaining(LAG_GRACE_DURATION);
        lastTickSecRef.current = 99;
      }
      return;
    }

    if (current === 'LAG_GRACE') {
      runEliminationResolution();
      return;
    }

    if (current === 'ELIMINATION') {
      setWipeoutMessage(null);
      const pendingIds = pendingElimIdsRef.current;
      if (pendingIds.length > 0) {
        // Finalize knocked-out players & flash the 3-second Memorial popup
        const elimSet = new Set(pendingIds);
        const elimTime = Date.now();
        const elimWave = waveRef.current;
        const knockedOutList = playersRef.current
          .filter((p) => elimSet.has(p.id))
          .map((p) => ({
            ...p,
            alive: false,
            safe: false,
            eliminatedAt: elimTime,
            eliminatedWave: elimWave,
          }));
        const nextPlayers = playersRef.current.map((p) =>
          elimSet.has(p.id)
            ? { ...p, alive: false, safe: false, eliminatedAt: elimTime, eliminatedWave: elimWave }
            : p
        );
        pendingElimIdsRef.current = [];
        playersRef.current = nextPlayers;
        setPlayers(nextPlayers);
        setWaveEliminatedPlayers(knockedOutList);
        setPhase('MEMORIAL');
        setTotalPhaseDuration(MEMORIAL_DURATION);
        setTimeRemaining(MEMORIAL_DURATION);
        return;
      }

      const survivors = playersRef.current.filter((p) => p.alive);
      if (survivors.length === 1) {
        startVictoryPhase(survivors[0]);
      } else if (survivors.length === 0) {
        startLobbyPhase();
      } else {
        startWaveIntroPhase(waveRef.current + 1);
      }
      return;
    }

    if (current === 'MEMORIAL') {
      setWaveEliminatedPlayers([]);
      const survivors = playersRef.current.filter((p) => p.alive);
      if (survivors.length === 1) {
        startVictoryPhase(survivors[0]);
      } else if (survivors.length === 0) {
        startLobbyPhase();
      } else {
        startWaveIntroPhase(waveRef.current + 1, POST_MEMORIAL_INTRO_DURATION);
      }
      return;
    }

    if (current === 'VICTORY') {
      startLobbyPhase();
    }
  }, [
    clearBotTimers,
    runEliminationResolution,
    simEnabled,
    startActiveWavePhase,
    startLobbyPhase,
    startVictoryPhase,
    startWaveIntroPhase,
  ]);

  // Master 100ms Precision State Machine Countdown Clock (Host only)
  useEffect(() => {
    if (isPaused || isOverlay) return;

    const interval = window.setInterval(() => {
      setTimeRemaining((prev) => {
        const next = Math.max(0, Math.round((prev - 0.1) * 10) / 10);

        if (phaseRef.current === 'ACTIVE_WAVE' && next <= 3.0 && next > 0) {
          const wholeSec = Math.ceil(next);
          if (wholeSec < lastTickSecRef.current) {
            lastTickSecRef.current = wholeSec;
            soundEngine.playTick(wholeSec === 1);
          }
        }

        if (next <= 0) {
          window.setTimeout(() => advanceFromCurrentPhase(), 0);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [isPaused, isOverlay, advanceFromCurrentPhase]);

  // Dramatic Slot-Machine Spin Animation during WAVE_INTRO (Host only)
  useEffect(() => {
    if (phase !== 'WAVE_INTRO' || isPaused || isOverlay) return;

    ruleLockedInIntroRef.current = false;
    let ticks = 0;
    const maxTicks = 17;
    const spinInterval = window.setInterval(() => {
      ticks += 1;
      if (ticks >= maxTicks) {
        ruleLockedInIntroRef.current = true;
        setSpinDisplayRule(currentRuleRef.current);
        window.clearInterval(spinInterval);
        return;
      }
      const randomRule =
        ALL_PROMPT_RULES[Math.floor(Math.random() * ALL_PROMPT_RULES.length)];
      setSpinDisplayRule(randomRule);
      soundEngine.playSlotTick();
    }, 105);

    return () => window.clearInterval(spinInterval);
  }, [phase, isPaused, isOverlay]);

  // Built-In Realistic Bot Simulator (Host only)
  useEffect(() => {
    clearBotTimers();
    if (!simEnabled || isPaused || isOverlay) return;

    if (phase === 'LOBBY') {
      const targetBots = getBotSubset(
        Math.min(botCount, customRulesRef.current.maxPlayers)
      );
      const joinWindowMs = Math.max(
        3500,
        (customRulesRef.current.lobbyDurationSec - 3.5) * 1000
      );

      targetBots.forEach((bot, idx) => {
        const delayMs =
          idx < 4
            ? 250 + idx * 240
            : 800 + Math.random() * Math.max(1500, joinWindowMs - 800);

        const tid = window.setTimeout(() => {
          if (phaseRef.current !== 'LOBBY' || isPausedRef.current) return;
          processChatMessage({
            username: bot.username,
            avatarUrl: bot.avatarUrl,
            comment: pickRandomJoinMessage(),
            isBot: true,
          });
        }, delayMs);
        botTimersRef.current.push(tid);
      });
    } else if (phase === 'ACTIVE_WAVE') {
      const activeRule = currentRuleRef.current;
      if (!activeRule) return;

      const aliveBots = playersRef.current.filter((p) => p.alive && p.isBot);
      const waveDurSec = getWaveDurationSec(waveRef.current, customRulesRef.current);
      const isRaceMode = customRulesRef.current.gameMode === 'RACE';

      aliveBots.forEach((botPlayer) => {
        const profile = BOT_POOL.find(
          (b) => makePlayerId(b.username) === botPlayer.id
        );
        const skill = profile?.skill ?? 0.65;

        if (isRaceMode) {
          const raceActions = computeBotRaceActions(skill, waveDurSec);
          raceActions.forEach((action) => {
            const tid = window.setTimeout(() => {
              if (phaseRef.current !== 'ACTIVE_WAVE' || isPausedRef.current) return;
              const livePlayer = playersRef.current.find((p) => p.id === botPlayer.id);
              if (!livePlayer || !livePlayer.alive) return;

              if (action.willSubmitValid) {
                const word = pickBotWordForRace(
                  activeRule,
                  customRulesRef.current,
                  burnedWordsSetRef.current,
                  burnedWordsListRef.current,
                  skill
                );
                if (word) {
                  processChatMessage({
                    username: botPlayer.username,
                    comment: word,
                    isBot: true,
                  });
                }
              } else {
                const panicWord =
                  burnedWordsListRef.current[0] ||
                  ['WAIT', 'NOOO', 'HELP', 'UHHH'][Math.floor(Math.random() * 4)];
                processChatMessage({
                  username: botPlayer.username,
                  comment: panicWord,
                  isBot: true,
                });
              }
            }, action.delayMs);
            botTimersRef.current.push(tid);
          });
          return;
        }

        const plan = computeBotWaveAction(
          skill,
          waveRef.current,
          waveDurSec,
          aliveBots.length
        );

        const tid = window.setTimeout(() => {
          if (phaseRef.current !== 'ACTIVE_WAVE' || isPausedRef.current) return;
          const livePlayer = playersRef.current.find((p) => p.id === botPlayer.id);
          if (!livePlayer || !livePlayer.alive || livePlayer.safe) return;

          if (plan.willSubmitValid) {
            const word = pickBotWordForWave(
              activeRule,
              customRulesRef.current,
              burnedWordsSetRef.current,
              burnedWordsListRef.current
            );
            if (word) {
              processChatMessage({
                username: botPlayer.username,
                comment: word,
                isBot: true,
              });
            }

            if (plan.retryDelayMs) {
              const retryTid = window.setTimeout(() => {
                if (phaseRef.current !== 'ACTIVE_WAVE' || isPausedRef.current) return;
                const stillUnsafe = playersRef.current.find(
                  (p) => p.id === botPlayer.id && p.alive && !p.safe
                );
                if (!stillUnsafe || !currentRuleRef.current) return;
                const retryWord = pickBotWordForWave(
                  currentRuleRef.current,
                  customRulesRef.current,
                  burnedWordsSetRef.current,
                  []
                );
                if (retryWord) {
                  processChatMessage({
                    username: botPlayer.username,
                    comment: retryWord,
                    isBot: true,
                  });
                }
              }, Math.max(700, plan.retryDelayMs - plan.delayMs));
              botTimersRef.current.push(retryTid);
            }
          } else if (Math.random() < 0.35) {
            const panicWord =
              burnedWordsListRef.current[0] ||
              ['WAIT', 'NOOO', 'HELP', 'UHHH'][Math.floor(Math.random() * 4)];
            processChatMessage({
              username: botPlayer.username,
              comment: panicWord,
              isBot: true,
            });
          }
        }, plan.delayMs);

        botTimersRef.current.push(tid);
      });
    }

    return () => {
      clearBotTimers();
    };
  }, [phase, wave, customRules.gameMode, simEnabled, botCount, isPaused, isOverlay, clearBotTimers, processChatMessage]);

  // TikTok LIVE Studio Overlay Real-Time Sync (Host broadcasts -> Overlay mirrors)
  const overlaySnapshot = useMemo<WbrOverlaySnapshot | null>(
    () =>
      isOverlay
        ? null
        : {
            phase,
            wave,
            timeRemaining,
            totalPhaseDuration,
            isPaused,
            waitingForStart,
            players,
            currentRule,
            spinDisplayRule,
            feedbackEvent,
            wordFlashes,
            waveEliminatedPlayers,
            wipeoutMessage,
            hallOfFame: hallOfFame.slice(0, 6),
            customRules,
            isLiveConnected,
            liveHandle,
          },
    [
      isOverlay,
      phase,
      wave,
      timeRemaining,
      totalPhaseDuration,
      isPaused,
      waitingForStart,
      players,
      currentRule,
      spinDisplayRule,
      feedbackEvent,
      wordFlashes,
      waveEliminatedPlayers,
      wipeoutMessage,
      hallOfFame,
      customRules,
      isLiveConnected,
      liveHandle,
    ]
  );

  useOverlaySync<WbrOverlaySnapshot>({
    gameId: 'wbr',
    streamer: overlayConfig.streamer || liveHandle || activeStreamerSession?.username || '',
    channel: overlayConfig.channel,
    isOverlay,
    localState: overlaySnapshot,
    onSyncedState: (synced) => {
      if (!synced) return;
      setPhase(synced.phase);
      setWave(synced.wave);
      setTimeRemaining(synced.timeRemaining);
      setTotalPhaseDuration(synced.totalPhaseDuration);
      setIsPaused(synced.isPaused);
      setWaitingForStart(Boolean(synced.waitingForStart));
      setPlayers(synced.players || []);
      setCurrentRule(synced.currentRule || null);
      setSpinDisplayRule(synced.spinDisplayRule || null);
      if (synced.feedbackEvent) {
        setFeedbackEvent(synced.feedbackEvent);
      }
      setWordFlashes(synced.wordFlashes || []);
      setWaveEliminatedPlayers(synced.waveEliminatedPlayers || []);
      setWipeoutMessage(synced.wipeoutMessage || null);
      setHallOfFame(synced.hallOfFame || []);
      if (synced.customRules) {
        setCustomRules({ ...DEFAULT_CUSTOM_RULES, ...synced.customRules });
      }
      setIsLiveConnected(Boolean(synced.isLiveConnected));
      if (synced.liveHandle) {
        setLiveHandle(synced.liveHandle);
      }
    },
  });

  // Switch cleanly between Fight Arena and Vertical Climb Race modes
  const handleChangeGameMode = useCallback(
    (nextMode: GameMode) => {
      if (customRulesRef.current.gameMode === nextMode) return;
      const updatedRules: CustomGameRules = {
        ...customRulesRef.current,
        gameMode: nextMode,
      };
      customRulesRef.current = updatedRules;
      setCustomRules(updatedRules);

      // If mid-match, reset cleanly to Lobby while keeping all joined viewers intact
      if (phaseRef.current !== 'LOBBY') {
        clearBotTimers();
        clearAllWordFlashes();
        pendingElimIdsRef.current = [];
        burnedWordsSetRef.current = new Set();
        burnedWordsListRef.current = [];
        setWaveEliminatedPlayers([]);
        setCurrentRule(null);
        setSpinDisplayRule(null);
        setWipeoutMessage(null);

        const restoredPlayers = playersRef.current.map((p) => ({
          ...p,
          alive: true,
          safe: false,
          lastWord: undefined,
          lastWordTimestamp: undefined,
          eliminatedAt: undefined,
          eliminatedWave: undefined,
          raceDistance: 0,
          raceTotalDistance: 0,
          raceWordsCount: 0,
          raceBestWord: undefined,
        }));
        playersRef.current = restoredPlayers;
        setPlayers(restoredPlayers);

        const dur = updatedRules.lobbyDurationSec;
        setWave(1);
        setPhase('LOBBY');
        setTotalPhaseDuration(dur);
        setTimeRemaining(dur);
        lastTickSecRef.current = 99;
      }
    },
    [clearBotTimers, clearAllWordFlashes]
  );

  // Host Control Handlers
  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.unlock();
  };

  const handleForceNewPrompt = () => {
    if (phase === 'LOBBY') {
      startWaveIntroPhase(1);
      return;
    }
    if (phase === 'VICTORY') {
      startLobbyPhase();
      return;
    }
    const nextRule = pickNextPromptRule(
      wave,
      customRulesRef.current,
      currentRuleRef.current?.id,
      recentRuleIdsRef.current
    );
    recentRuleIdsRef.current = [...recentRuleIdsRef.current, nextRule.id].slice(-28);
    currentRuleRef.current = nextRule;
    setCurrentRule(nextRule);
    burnedWordsSetRef.current = new Set();
    burnedWordsListRef.current = [];
    pendingElimIdsRef.current = [];
    setWaveEliminatedPlayers([]);
    clearAllWordFlashes();
    waveComboRef.current = 0;

    const resetPlayers = playersRef.current.map((p) =>
      p.alive
        ? {
            ...p,
            safe: false,
            lastWord: undefined,
            lastWordTimestamp: undefined,
            raceDistance: 0,
            raceWordsCount: 0,
            raceBestWord: undefined,
          }
        : p
    );
    playersRef.current = resetPlayers;
    setPlayers(resetPlayers);

    const dur = getWaveDurationSec(wave, customRulesRef.current);
    setPhase('ACTIVE_WAVE');
    setTotalPhaseDuration(dur);
    setTimeRemaining(dur);
    soundEngine.playSlotTick();
  };

  const handleSpawnBotsNow = (count: number) => {
    const existingIds = new Set(playersRef.current.map((p) => p.id));
    const available = BOT_POOL.filter((b) => !existingIds.has(makePlayerId(b.username)));
    const picks = available.slice(0, count);
    picks.forEach((bot, idx) => {
      window.setTimeout(() => {
        if (phaseRef.current === 'LOBBY' || (phaseRef.current === 'ACTIVE_WAVE' && waveRef.current === 1)) {
          processChatMessage({
            username: bot.username,
            avatarUrl: bot.avatarUrl,
            comment: pickRandomJoinMessage(),
            isBot: true,
          });
        } else {
          if (playersRef.current.length >= customRulesRef.current.maxPlayers) return;
          const color = hashColor(bot.username);
          const p: Player = {
            id: makePlayerId(bot.username),
            username: bot.username,
            avatarUrl: bot.avatarUrl,
            color,
            accentColor: color,
            initials: makeInitials(bot.username),
            alive: true,
            safe: false,
            isBot: true,
            loadout: randomBotLoadout(botCosmeticsRef.current),
          };
          const next = [...playersRef.current, p];
          playersRef.current = next;
          setPlayers(next);
          soundEngine.playJoin();
        }
      }, idx * 75);
    });
  };

  const handleBuyOrEquipCosmetic = (item: CosmeticItem) => {
    const res = buyOrEquipCosmetic(item);
    if (res.action === 'purchased') {
      soundEngine.playPurchase();
    } else if (res.action === 'equipped') {
      soundEngine.playJoin();
    }
  };

  // Derived counters for TopHeader & Arena
  const alivePlayers = useMemo(() => players.filter((p) => p.alive), [players]);
  const safeCount = useMemo(() => {
    if (customRules.gameMode === 'RACE') {
      const standings = computeRaceStandings(players, customRules.raceElimPercent);
      return standings.isTotalWipeout ? 0 : standings.survivors.length;
    }
    return alivePlayers.filter((p) => p.safe).length;
  }, [alivePlayers, customRules.gameMode, customRules.raceElimPercent, players]);
  const champion = phase === 'VICTORY' && alivePlayers.length === 1 ? alivePlayers[0] : null;
  const isTransparentOverlay = isOverlay && overlayConfig.bg === 'transparent';

  const memberLabel = currentUser
    ? getCleanDisplayName(currentUser)
    : 'Sign In';

  return (
    <main
      className={`w-full ${
        isOverlay ? 'h-dvh' : 'h-[calc(100dvh-46px)] max-h-[calc(100dvh-46px)]'
      } flex flex-col overflow-hidden relative select-none transition-colors ${
        isTransparentOverlay
          ? 'bg-transparent'
          : 'bg-[#F3ECFB] dark:bg-[#12031E]'
      }`}
    >
      {/* Ambient Royal Purple & Starlight Gold Studio Backdrop */}
      {!isTransparentOverlay && (
        <div
          className="hidden sm:block absolute inset-0 pointer-events-none"
          style={{
            background: darkMode
              ? 'radial-gradient(circle at 50% 45%, rgba(246, 201, 21, 0.10) 0%, rgba(43, 9, 56, 0.55) 45%, #12031E 100%)'
              : 'radial-gradient(circle at 50% 45%, rgba(246, 201, 21, 0.16) 0%, rgba(232, 218, 250, 0.72) 48%, #F3ECFB 100%)',
          }}
        />
      )}

      {/* 25% Opacity Missing Piece Background Watermark (hidden in transparent overlay) */}
      {!isTransparentOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-0 overflow-hidden"
        >
          <img
            src="/assets/aistudio/3d_logo_944e5372.png"
            alt=""
            className="w-[340px] h-[340px] sm:w-[600px] sm:h-[600px] object-contain opacity-25 select-none"
          />
        </div>
      )}

      {/* Host Studio Top Navigation Bar (Desktop/Tablet only — moved into Host Controls on Mobile; hidden in Overlay) */}
      {!isOverlay && (
        <header className="hidden sm:flex relative z-40 shrink-0 w-full bg-white/95 dark:bg-[#160524]/95 backdrop-blur-md border-b border-[#E3D4F4] dark:border-[#F6C915]/20 px-2.5 sm:px-3 py-1.5 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/interactive-games"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#4C266D] dark:text-[#F6C915] text-xs font-bold transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Interactive Games</span>
              <span className="sm:hidden">Back</span>
            </Link>

            <div className="hidden md:flex items-center gap-2 min-w-0 pl-1">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-6 h-6 rounded-md object-contain bg-[#2B0938] p-0.5 border border-[#F6C915]/35 shrink-0"
              />
              <div className="leading-tight min-w-0">
                <p className="text-xs font-black tracking-tight text-[#2B0938] dark:text-white truncate">
                  SHORT <span className="text-[#9A6E00] dark:text-[#F6C915]">FUSE</span>
                </p>
                <p className="text-[9px] font-bold tracking-widest uppercase text-[#6B4A8A] dark:text-[#E2C9F2]/60 truncate">
                  The Missing Piece · Live Arena
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {/* Desktop Quick Game Mode Switcher (Fight vs Race) */}
            <div
              role="group"
              aria-label="Game mode"
              className="inline-flex items-center rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] border border-[#D7C4EC] dark:border-[#F6C915]/35 p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => handleChangeGameMode('BATTLE')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  customRules.gameMode === 'BATTLE'
                    ? 'bg-[#2B0938] dark:bg-[#F6C915] text-white dark:text-[#180424]'
                    : 'text-[#4C266D] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white'
                }`}
                title="Classic Fight Arena mode"
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>Fight</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeGameMode('RACE')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  customRules.gameMode === 'RACE'
                    ? 'bg-[#2B0938] dark:bg-[#F6C915] text-white dark:text-[#180424]'
                    : 'text-[#4C266D] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white'
                }`}
                title="Vertical Climb Race mode"
              >
                <Flag className="w-3.5 h-3.5 shrink-0" />
                <span>Race</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerTab('bridge');
                setDrawerOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                isLiveConnected
                  ? 'bg-emerald-50 dark:bg-[#00F59B]/15 border-emerald-500/60 dark:border-[#00F59B]/55 text-emerald-700 dark:text-[#00F59B] hover:bg-emerald-100 dark:hover:bg-[#00F59B]/25'
                  : 'bg-[#F4ECFC] dark:bg-[#2B0938] border-[#D7C4EC] dark:border-[#F6C915]/35 text-[#4C266D] dark:text-[#F6C915] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D]'
              }`}
              title="Connect your TikTok LIVE chat"
            >
              <Radio className={`w-3.5 h-3.5 shrink-0 ${isLiveConnected ? 'animate-pulse' : ''}`} />
              <span className="hidden sm:inline">
                {isLiveConnected && liveHandle ? `@${liveHandle}` : 'Connect TikTok LIVE'}
              </span>
              <span className="sm:hidden">{isLiveConnected ? 'LIVE' : 'TikTok'}</span>
            </button>

            <LiveOverlayButton
              gameTitle="Short Fuse"
              gameSlug="short-fuse"
              streamerHandle={liveHandle || activeStreamerSession?.username || ''}
              recommendedSize="715 × 760 or 1430 × 1520"
              label="LIVE Overlay"
            />

            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
              variant={darkMode ? 'amber-dark' : 'amber-light'}
              compact
            />

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#4C266D] dark:text-[#F6C915] transition-colors cursor-pointer shrink-0"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#2B0938] dark:text-white text-xs font-bold transition-colors cursor-pointer max-w-[140px]"
              title="Account & Interactive Scores"
            >
              <UserProfileIcon user={currentUser} className="w-4 h-4 text-[#9A6E00] dark:text-[#F6C915] shrink-0" />
              <span className="truncate hidden sm:inline">{memberLabel}</span>
            </button>
          </div>
        </header>
      )}

      {/* Centered 9:16 Vertical Broadcast Viewport */}
      <div
        className={`relative z-10 flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden ${
          isOverlay ? 'p-0' : 'p-0 sm:p-2'
        }`}
      >
        <div
          className={`relative h-full max-h-full min-h-0 min-w-0 w-full ${
            isOverlay
              ? 'sm:w-auto sm:aspect-[715/760] max-w-full'
              : 'sm:w-auto sm:aspect-[9/16] max-w-full'
          } flex flex-col overflow-hidden ${
            isTransparentOverlay ? 'wbr-studio-grid-bg-transparent' : 'wbr-studio-grid-bg'
          } ${
            isOverlay
              ? ''
              : 'sm:rounded-[24px] sm:border sm:border-[#C5A8E8] dark:sm:border-[#F6C915]/25 sm:shadow-[0_18px_48px_rgba(43,9,56,0.25)] dark:sm:shadow-[0_0_60px_rgba(0,0,0,0.85),0_0_28px_rgba(246,201,21,0.14)]'
          }`}
        >
          {/* Subtle CRT Scanline Overlay (disabled in Overlay mode to eliminate lag) */}
          {!isOverlay && !isTransparentOverlay && (
            <div className="absolute inset-0 wbr-crt-scanlines z-30 opacity-40" />
          )}

          {/* ZONE 1: Top Header (12%) */}
          <TopHeader
            phase={phase}
            gameMode={customRules.gameMode}
            wave={wave}
            aliveCount={alivePlayers.length}
            totalJoinedCount={players.length}
            safeCount={safeCount}
            hallOfFame={hallOfFame}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenRuleGuide={() => setShowRuleGuide(true)}
            isLiveConnected={isLiveConnected}
            liveHandle={liveHandle}
            isOverlay={isOverlay}
          />

          {/* ZONE 2: Command & Timer Deck (22%) */}
          <CommandDeck
            phase={phase}
            wave={wave}
            currentRule={currentRule}
            spinDisplayRule={spinDisplayRule}
            timeRemaining={timeRemaining}
            totalPhaseDuration={totalPhaseDuration}
            customRules={customRules}
            isPaused={isPaused}
            waitingForStart={waitingForStart}
            isOverlay={isOverlay}
            wipeoutMessage={wipeoutMessage}
          />

          {/* ZONE 3: Physics Avatar Arena (flex-fills remaining viewport cleanly) */}
          <PhysicsArenaCanvas
            players={players}
            wave={wave}
            phase={phase}
            gameMode={customRules.gameMode}
            raceElimPercent={customRules.raceElimPercent}
            timeRemaining={timeRemaining}
            totalPhaseDuration={totalPhaseDuration}
            feedbackEvent={feedbackEvent}
            wordFlashes={wordFlashes}
            waveEliminatedPlayers={waveEliminatedPlayers}
            champion={champion}
            wipeoutMessage={wipeoutMessage}
            waitingForStart={waitingForStart}
            isOverlay={isOverlay}
          />

          {/* ZONE 4: Double-Layered Streamer Host Controls */}
          <BottomDock
            gameMode={customRules.gameMode}
            onChangeGameMode={handleChangeGameMode}
            isPaused={isPaused}
            waitingForStart={waitingForStart}
            controlsCollapsed={controlsCollapsed}
            coins={coins}
            simEnabled={simEnabled}
            isLiveConnected={isLiveConnected}
            isOverlay={isOverlay}
            darkMode={darkMode}
            streamerHandle={liveHandle || activeStreamerSession?.username || ''}
            onToggleDarkMode={toggleDarkMode}
            onOpenAccount={() => setShowAuthModal(true)}
            onTogglePause={() => {
              setIsPaused((p) => {
                const nextPaused = !p;
                if (!nextPaused) setWaitingForStart(false);
                return nextPaused;
              });
            }}
            onResetToLobby={handleResetToLobby}
            onSkipPhase={() => {
              setWaitingForStart(false);
              setIsPaused(false);
              advanceFromCurrentPhase();
            }}
            onForceNewPrompt={handleForceNewPrompt}
            onClearLeaderboard={() => setHallOfFame([])}
            onToggleCollapse={() => setControlsCollapsed((c) => !c)}
            onOpenDrawer={(tab) => {
              setDrawerTab(tab);
              setDrawerOpen(true);
            }}
          />

          {/* Slide-Up Host Studio Drawer (Hidden in Overlay Mode) */}
          {!isOverlay && (
            <HostDrawer
              open={drawerOpen}
              activeTab={drawerTab}
              onChangeTab={setDrawerTab}
              onClose={() => setDrawerOpen(false)}
              phase={phase}
              currentRule={currentRule}
              testUsername={testUsername}
              onChangeTestUsername={setTestUsername}
              onSendManualChat={(username, comment) =>
                processChatMessage({ username, comment, isBot: false })
              }
              simEnabled={simEnabled}
              onToggleSim={setSimEnabled}
              botCount={botCount}
              onChangeBotCount={setBotCount}
              onSpawnBotsNow={handleSpawnBotsNow}
              chatLogs={chatLogs}
              coins={coins}
              onSyncEarnedCoins={syncEarnedCoins}
              syncingCoins={syncingCoins}
              onGrantBonusCoins={() => {
                addCoins(250);
                soundEngine.playPurchase();
              }}
              unlockedCosmetics={unlockedCosmetics}
              playerLoadout={playerLoadout}
              botCosmeticsEnabled={botCosmeticsEnabled}
              onToggleBotCosmetics={setBotCosmeticsEnabled}
              onBuyOrEquipCosmetic={handleBuyOrEquipCosmetic}
              customRules={customRules}
              onUpdateCustomRules={setCustomRules}
              onChangeGameMode={handleChangeGameMode}
              liveHandle={liveHandle}
              onChangeLiveHandle={setLiveHandle}
              isLiveConnected={isLiveConnected}
              isLiveConnecting={isLiveConnecting}
              liveError={liveError}
              liveSessionId={liveSessionId}
              onConnectLive={handleConnectLive}
              onDisconnectLive={handleDisconnectLive}
              onForceReconnectLive={handleForceReconnectLive}
              wsUrl={wsUrl}
              onChangeWsUrl={setWsUrl}
              wsState={wsState}
              wsError={wsError}
              wsMessageCount={wsMessageCount}
              onConnectWs={() => bridgeRef.current?.connect(wsUrl)}
              onDisconnectWs={() => bridgeRef.current?.disconnect()}
            />
          )}

          {/* In-Game Special Rule Guide Modal */}
          {!isOverlay && (
            <RuleGuideModal
              open={showRuleGuide}
              onClose={() => setShowRuleGuide(false)}
            />
          )}
        </div>
      </div>

      {/* Unified Account & Interactive Score Modal */}
      {!isOverlay && (
        <UnifiedAuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          user={currentUser}
          initialTab="account"
        />
      )}
    </main>
  );
}
