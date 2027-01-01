import { CLOUD_HYDRATED_EVENT, scheduleCloudProgressSync } from './cloud-progress';
import type { InteractiveGameSlug } from './interactive-daily-limits';
import {
  isMysqlBackendActiveSync,
  mysqlGetInteractiveAllTime,
  mysqlRecordInteractiveAllTime,
  mysqlResetInteractiveAllTime,
  shouldUseMysqlBackend,
} from './mysql-client';

export const INTERACTIVE_ALL_TIME_STORAGE_KEY = 'mp_interactive_all_time_v1';
const CHANNEL_NAME = 'mp_interactive_all_time_sync_v1';
const UPDATED_EVENT = 'mp-interactive-all-time-updated';
const WIN_TALLY_PREFIX = 'mp_interactive_win_tally_v1_';
const MAX_PLAYERS_PER_GAME = 120;
const MAX_CLOUD_PLAYERS_PER_GAME = 60;

export interface InteractiveGameMeta {
  id: InteractiveGameSlug;
  title: string;
  shortTitle: string;
  route: string;
  defaultSort: 'points' | 'wins';
  pointsLabel: string;
  winsLabel: string;
}

export const INTERACTIVE_GAMES_META: InteractiveGameMeta[] = [
  {
    id: 'wikirec',
    title: 'WiKirecTangled',
    shortTitle: 'WiKirecTangled',
    route: '/interactive-games/wikirec',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'wikicon',
    title: 'WikiContexto',
    shortTitle: 'WikiContexto',
    route: '/interactive-games/wikicon',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'squaredint',
    title: 'Squared Interactive',
    shortTitle: 'Squared',
    route: '/interactive-games/squared',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'destackint',
    title: 'DeStack Interactive',
    shortTitle: 'DeStack',
    route: '/interactive-games/destack',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'crowdle',
    title: 'Crowdle',
    shortTitle: 'Crowdle',
    route: '/interactive-games/crowdle',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'mpsearchint',
    title: 'MP Search Interactive',
    shortTitle: 'MP Search',
    route: '/interactive-games/mpsearch',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'inkstream',
    title: 'InkStream',
    shortTitle: 'InkStream',
    route: '/interactive-games/inkstream',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'mpwh',
    title: 'Word Hunt Extreme',
    shortTitle: 'Word Hunt',
    route: '/interactive-games/mpwh',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'wbr',
    title: 'Short Fuse',
    shortTitle: 'Short Fuse',
    route: '/interactive-games/short-fuse',
    defaultSort: 'wins',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'tow',
    title: 'Tug of Words',
    shortTitle: 'Tug of Words',
    route: '/interactive-games/tow',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'grandwheelint',
    title: 'Grand Wheel Live',
    shortTitle: 'Grand Wheel',
    route: '/interactive-games/grandwheel',
    defaultSort: 'wins',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'feudint',
    title: 'Feud Live',
    shortTitle: 'Feud Live',
    route: '/interactive-games/feud',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'pointlessint',
    title: 'Pointless Live',
    shortTitle: 'Pointless',
    route: '/interactive-games/pointless',
    defaultSort: 'wins',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'flipgridint',
    title: 'FlipGrid Live',
    shortTitle: 'FlipGrid',
    route: '/interactive-games/flipgrid',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'introdrop',
    title: 'IntroDrop Live',
    shortTitle: 'IntroDrop',
    route: '/interactive-games/introdrop',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'multiworm',
    title: 'MultiWorm Live',
    shortTitle: 'MultiWorm',
    route: '/interactive-games/multiworm',
    defaultSort: 'wins',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'quizcity',
    title: 'Quiz City',
    shortTitle: 'Quiz City',
    route: '/interactive-games/quizcity',
    defaultSort: 'wins',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
  {
    id: 'lexi',
    title: 'Lexi Tiles',
    shortTitle: 'Lexi Tiles',
    route: '/interactive-games/lexi',
    defaultSort: 'points',
    pointsLabel: 'Points',
    winsLabel: 'Wins',
  },
];

const VALID_GAME_ID_SET = new Set<string>(INTERACTIVE_GAMES_META.map((g) => g.id));

export function getInteractiveGameMeta(gameId: string): InteractiveGameMeta {
  return (
    INTERACTIVE_GAMES_META.find((g) => g.id === gameId) || {
      id: 'wikirec',
      title: gameId,
      shortTitle: gameId,
      route: '/interactive-games',
      defaultSort: 'points',
      pointsLabel: 'Points',
      winsLabel: 'Wins',
    }
  );
}

export interface InteractiveAllTimePlayerRecord {
  key: string;
  name: string;
  avatarUrl?: string;
  wins: number;
  points: number;
  bestScore: number;
  roundsScored: number;
  lastActiveAt: number;
}

export interface InteractiveAllTimeStore {
  games: Partial<Record<InteractiveGameSlug, Record<string, InteractiveAllTimePlayerRecord>>>;
  updatedAt: number;
}

export interface CombinedAllTimePlayerEntry {
  key: string;
  name: string;
  avatarUrl?: string;
  totalWins: number;
  totalPoints: number;
  totalRoundsScored: number;
  gamesPlayedCount: number;
  perGame: Array<{
    gameId: InteractiveGameSlug;
    shortTitle: string;
    wins: number;
    points: number;
  }>;
  lastActiveAt: number;
}

export function normalizeAllTimePlayerKey(name: string): string {
  return name.trim().replace(/^@+/, '').toLowerCase();
}

export function cleanAllTimeDisplayName(name: string): string {
  const trimmed = name.trim();
  return (trimmed.replace(/^@+/, '') || trimmed).slice(0, 60);
}

function sanitizeAvatarForCloud(url?: string): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:')) return undefined;
  if (trimmed.length > 320) return undefined;
  if (/^(https:\/\/[^ ]+|\/api\/tiktok\/avatar\/[a-z0-9_.-]+)$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function resolveBestAvatar(incoming?: string, existing?: string): string | undefined {
  if (incoming && incoming.trim() && !incoming.includes('dicebear.com')) {
    return incoming.trim();
  }
  if (existing && existing.trim() && !existing.includes('dicebear.com')) {
    return existing.trim();
  }
  return incoming?.trim() || existing?.trim() || undefined;
}

function pruneGameMap(
  gameMap: Record<string, InteractiveAllTimePlayerRecord>,
  maxCount = MAX_PLAYERS_PER_GAME
): Record<string, InteractiveAllTimePlayerRecord> {
  const entries = Object.values(gameMap);
  if (entries.length <= maxCount) return gameMap;
  entries.sort(
    (a, b) =>
      b.wins * 500 + b.points - (a.wins * 500 + a.points) ||
      b.lastActiveAt - a.lastActiveAt
  );
  const pruned: Record<string, InteractiveAllTimePlayerRecord> = {};
  for (const item of entries.slice(0, maxCount)) {
    pruned[item.key] = item;
  }
  return pruned;
}

function buildCloudSafePayload(store: InteractiveAllTimeStore): Record<string, unknown> {
  const safeGames: Record<string, Record<string, Record<string, unknown>>> = {};
  for (const [gameId, playerMap] of Object.entries(store.games || {})) {
    if (!VALID_GAME_ID_SET.has(gameId) || !playerMap) continue;
    const pruned = pruneGameMap(playerMap, MAX_CLOUD_PLAYERS_PER_GAME);
    const outMap: Record<string, Record<string, unknown>> = {};
    for (const [playerKey, rec] of Object.entries(pruned)) {
      if (!playerKey || !rec) continue;
      const cloudAvatar = sanitizeAvatarForCloud(rec.avatarUrl);
      outMap[playerKey] = {
        key: rec.key,
        name: rec.name.slice(0, 60),
        wins: Math.max(0, Math.floor(Number(rec.wins) || 0)),
        points: Math.max(0, Math.floor(Number(rec.points) || 0)),
        bestScore: Math.max(0, Math.floor(Number(rec.bestScore) || 0)),
        roundsScored: Math.max(0, Math.floor(Number(rec.roundsScored) || 0)),
        lastActiveAt: Number(rec.lastActiveAt) || Date.now(),
        ...(cloudAvatar ? { avatarUrl: cloudAvatar } : {}),
      };
    }
    if (Object.keys(outMap).length > 0) {
      safeGames[gameId] = outMap;
    }
  }
  return {
    games: safeGames,
    updatedAt: store.updatedAt || Date.now(),
  };
}

let hasMigratedWinTallies = false;
let memoryStoreCache: InteractiveAllTimeStore | null = null;
let memoryStoreVersion = 0;
let pendingPersistTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPersistStore: InteractiveAllTimeStore | null = null;
let sharedBroadcastChannel: BroadcastChannel | null = null;
const overlayTopMemo = new Map<string, { version: number; entries: OverlayAllTimeSyncEntry[] }>();

function getSharedBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!sharedBroadcastChannel) {
    try {
      sharedBroadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedBroadcastChannel;
}

function flushPendingStoreToLocalStorage(): void {
  if (pendingPersistTimer !== null) {
    clearTimeout(pendingPersistTimer);
    pendingPersistTimer = null;
  }
  const toWrite = pendingPersistStore;
  pendingPersistStore = null;
  if (!toWrite || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INTERACTIVE_ALL_TIME_STORAGE_KEY, JSON.stringify(toWrite));
  } catch {
    // ignore quota errors
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPendingStoreToLocalStorage);
  window.addEventListener('beforeunload', flushPendingStoreToLocalStorage);
}

function readRawStore(): InteractiveAllTimeStore {
  if (typeof window === 'undefined') {
    return { games: {}, updatedAt: 0 };
  }
  if (memoryStoreCache) {
    return memoryStoreCache;
  }
  try {
    const raw = window.localStorage.getItem(INTERACTIVE_ALL_TIME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<InteractiveAllTimeStore>;
      if (parsed && typeof parsed === 'object' && parsed.games && typeof parsed.games === 'object') {
        memoryStoreCache = {
          games: parsed.games,
          updatedAt: Number(parsed.updatedAt) || 0,
        };
        return memoryStoreCache;
      }
    }
  } catch {
    // ignore storage errors
  }
  memoryStoreCache = { games: {}, updatedAt: 0 };
  return memoryStoreCache;
}

function readStoreWithMigration(): InteractiveAllTimeStore {
  const store = readRawStore();
  if (typeof window === 'undefined' || hasMigratedWinTallies) {
    return store;
  }
  hasMigratedWinTallies = true;
  let dirty = false;

  // One-time seamless backfill from existing per-game win tallies so prior champions appear immediately
  for (const meta of INTERACTIVE_GAMES_META) {
    try {
      const raw = window.localStorage.getItem(`${WIN_TALLY_PREFIX}${meta.id}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Record<
        string,
        { key?: string; name?: string; wins?: number; avatarUrl?: string; lastWonAt?: number }
      >;
      if (!parsed || typeof parsed !== 'object') continue;
      const targetMap: Record<string, InteractiveAllTimePlayerRecord> = {
        ...(store.games[meta.id] || {}),
      };
      let gameDirty = false;
      for (const item of Object.values(parsed)) {
        if (!item || !item.name) continue;
        const key = normalizeAllTimePlayerKey(item.key || item.name);
        if (!key) continue;
        const wins = Math.max(0, Math.floor(Number(item.wins) || 0));
        if (wins <= 0) continue;
        const existing = targetMap[key];
        if (!existing || existing.wins < wins) {
          targetMap[key] = {
            key,
            name: existing?.name || cleanAllTimeDisplayName(item.name),
            avatarUrl: resolveBestAvatar(item.avatarUrl, existing?.avatarUrl),
            wins: Math.max(existing?.wins || 0, wins),
            points: existing?.points || 0,
            bestScore: existing?.bestScore || 0,
            roundsScored: Math.max(existing?.roundsScored || 0, wins),
            lastActiveAt: Math.max(existing?.lastActiveAt || 0, Number(item.lastWonAt) || Date.now()),
          };
          gameDirty = true;
        }
      }
      if (gameDirty) {
        store.games[meta.id] = pruneGameMap(targetMap);
        dirty = true;
      }
    } catch {
      // ignore malformed legacy key
    }
  }

  // Also backfill Short Fuse's legacy wbr_hof_v1 Hall of Fame
  try {
    const rawWbrHof = window.localStorage.getItem('wbr_hof_v1');
    if (rawWbrHof) {
      const parsed = JSON.parse(rawWbrHof) as Array<{
        id?: string;
        username?: string;
        avatarUrl?: string;
        wins?: number;
        lastWonAt?: number;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const targetMap: Record<string, InteractiveAllTimePlayerRecord> = {
          ...(store.games.wbr || {}),
        };
        let wbrDirty = false;
        for (const item of parsed) {
          if (!item || !item.username) continue;
          const key = normalizeAllTimePlayerKey(item.username);
          const wins = Math.max(0, Math.floor(Number(item.wins) || 0));
          if (!key || wins <= 0) continue;
          const existing = targetMap[key];
          if (!existing || existing.wins < wins) {
            targetMap[key] = {
              key,
              name: existing?.name || cleanAllTimeDisplayName(item.username),
              avatarUrl: resolveBestAvatar(item.avatarUrl, existing?.avatarUrl),
              wins: Math.max(existing?.wins || 0, wins),
              points: existing?.points || 0,
              bestScore: existing?.bestScore || 0,
              roundsScored: Math.max(existing?.roundsScored || 0, wins),
              lastActiveAt: Math.max(existing?.lastActiveAt || 0, Number(item.lastWonAt) || Date.now()),
            };
            wbrDirty = true;
          }
        }
        if (wbrDirty) {
          store.games.wbr = pruneGameMap(targetMap);
          dirty = true;
        }
      }
    }
  } catch {
    // ignore malformed wbr_hof_v1
  }

  // Also backfill Pointless Live's legacy pointlessint_live_hof_v1 Hall of Fame
  try {
    const rawPlHof = window.localStorage.getItem('pointlessint_live_hof_v1');
    if (rawPlHof) {
      const parsed = JSON.parse(rawPlHof) as Array<{
        key?: string;
        name?: string;
        avatarUrl?: string;
        trophies?: number;
        totalJackpotWon?: number;
        gamesPlayed?: number;
        lastPlayed?: number;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const targetMap: Record<string, InteractiveAllTimePlayerRecord> = {
          ...(store.games.pointlessint || {}),
        };
        let plDirty = false;
        for (const item of parsed) {
          if (!item || !item.name) continue;
          const key = normalizeAllTimePlayerKey(item.key || item.name);
          const wins = Math.max(0, Math.floor(Number(item.trophies) || 0));
          const points = Math.max(0, Math.floor(Number(item.totalJackpotWon) || 0));
          if (!key || (wins <= 0 && points <= 0)) continue;
          const existing = targetMap[key];
          if (!existing || existing.wins < wins || existing.points < points) {
            targetMap[key] = {
              key,
              name: existing?.name || cleanAllTimeDisplayName(item.name),
              avatarUrl: resolveBestAvatar(item.avatarUrl, existing?.avatarUrl),
              wins: Math.max(existing?.wins || 0, wins),
              points: Math.max(existing?.points || 0, points),
              bestScore: Math.max(existing?.bestScore || 0, points),
              roundsScored: Math.max(
                existing?.roundsScored || 0,
                Math.floor(Number(item.gamesPlayed) || 0),
                wins
              ),
              lastActiveAt: Math.max(existing?.lastActiveAt || 0, Number(item.lastPlayed) || Date.now()),
            };
            plDirty = true;
          }
        }
        if (plDirty) {
          store.games.pointlessint = pruneGameMap(targetMap);
          dirty = true;
        }
      }
    }
  } catch {
    // ignore malformed pointlessint_live_hof_v1
  }

  if (dirty) {
    store.updatedAt = Date.now();
    writeStore(store, false);
  }
  return store;
}

function writeStore(store: InteractiveAllTimeStore, syncCloud = true): void {
  if (typeof window === 'undefined') return;
  memoryStoreCache = store;
  memoryStoreVersion += 1;
  pendingPersistStore = store;
  if (pendingPersistTimer === null) {
    pendingPersistTimer = setTimeout(flushPendingStoreToLocalStorage, 350);
  }

  if (syncCloud) {
    try {
      scheduleCloudProgressSync('interactive_all_time', buildCloudSafePayload(store));
    } catch {
      // ignore cloud scheduling errors
    }
  }

  try {
    const ch = getSharedBroadcastChannel();
    ch?.postMessage({ updatedAt: store.updatedAt });
  } catch {
    // ignore BroadcastChannel errors
  }

  try {
    window.dispatchEvent(new CustomEvent(UPDATED_EVENT, { detail: { updatedAt: store.updatedAt } }));
  } catch {
    // ignore
  }
}

/**
 * Records all-time points scored by any viewer or player in an interactive game.
 */
export function recordInteractiveAllTimePoints(
  gameId: string,
  playerName: string,
  pointsEarned: number,
  avatarUrl?: string
): void {
  if (!VALID_GAME_ID_SET.has(gameId)) return;
  const pts = Math.floor(Number(pointsEarned) || 0);
  if (pts <= 0) return;
  const key = normalizeAllTimePlayerKey(playerName);
  if (!key) return;

  const slug = gameId as InteractiveGameSlug;
  const store = readStoreWithMigration();
  const gameMap: Record<string, InteractiveAllTimePlayerRecord> = {
    ...(store.games[slug] || {}),
  };
  const existing = gameMap[key];
  const now = Date.now();

  gameMap[key] = {
    key,
    name: cleanAllTimeDisplayName(playerName),
    avatarUrl: resolveBestAvatar(avatarUrl, existing?.avatarUrl),
    wins: existing?.wins || 0,
    points: (existing?.points || 0) + pts,
    bestScore: Math.max(existing?.bestScore || 0, pts),
    roundsScored: (existing?.roundsScored || 0) + 1,
    lastActiveAt: now,
  };

  store.games[slug] = pruneGameMap(gameMap);
  store.updatedAt = now;
  writeStore(store, true);

  // Push to Hostinger MySQL global All-Time table
  const pushPayload = {
    gameId: slug,
    entries: [{ playerName, pointsEarned: pts, avatarUrl }],
  };
  if (isMysqlBackendActiveSync()) {
    void mysqlRecordInteractiveAllTime(pushPayload);
  } else {
    void shouldUseMysqlBackend().then((useMysql) => {
      if (useMysql) void mysqlRecordInteractiveAllTime(pushPayload);
    });
  }
}

/**
 * Records an all-time win by a viewer or player in an interactive game.
 */
export function recordInteractiveAllTimeWin(
  gameId: string,
  winnerName: string,
  avatarUrl?: string
): void {
  if (!VALID_GAME_ID_SET.has(gameId)) return;
  const key = normalizeAllTimePlayerKey(winnerName);
  if (!key) return;

  const slug = gameId as InteractiveGameSlug;
  const store = readStoreWithMigration();
  const gameMap: Record<string, InteractiveAllTimePlayerRecord> = {
    ...(store.games[slug] || {}),
  };
  const existing = gameMap[key];
  const now = Date.now();

  gameMap[key] = {
    key,
    name: cleanAllTimeDisplayName(winnerName),
    avatarUrl: resolveBestAvatar(avatarUrl, existing?.avatarUrl),
    wins: (existing?.wins || 0) + 1,
    points: existing?.points || 0,
    bestScore: existing?.bestScore || 0,
    roundsScored: Math.max((existing?.roundsScored || 0), (existing?.wins || 0) + 1),
    lastActiveAt: now,
  };

  store.games[slug] = pruneGameMap(gameMap);
  store.updatedAt = now;
  writeStore(store, true);

  const pushPayload = {
    gameId: slug,
    entries: [{ playerName: winnerName, winsEarned: 1, avatarUrl }],
  };
  if (isMysqlBackendActiveSync()) {
    void mysqlRecordInteractiveAllTime(pushPayload);
  } else {
    void shouldUseMysqlBackend().then((useMysql) => {
      if (useMysql) void mysqlRecordInteractiveAllTime(pushPayload);
    });
  }
}

/**
 * Records multiple winners in one round with a single storage write & cloud sync.
 */
export function recordInteractiveAllTimeWins(
  gameId: string,
  winners: Array<{ name: string; avatarUrl?: string }>
): void {
  if (!VALID_GAME_ID_SET.has(gameId) || winners.length === 0) return;
  const slug = gameId as InteractiveGameSlug;
  const store = readStoreWithMigration();
  const gameMap: Record<string, InteractiveAllTimePlayerRecord> = {
    ...(store.games[slug] || {}),
  };
  const now = Date.now();
  const seen = new Set<string>();

  for (const w of winners) {
    const key = normalizeAllTimePlayerKey(w.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const existing = gameMap[key];
    gameMap[key] = {
      key,
      name: cleanAllTimeDisplayName(w.name),
      avatarUrl: resolveBestAvatar(w.avatarUrl, existing?.avatarUrl),
      wins: (existing?.wins || 0) + 1,
      points: existing?.points || 0,
      bestScore: existing?.bestScore || 0,
      roundsScored: Math.max(existing?.roundsScored || 0, (existing?.wins || 0) + 1),
      lastActiveAt: now,
    };
  }

  if (seen.size > 0) {
    store.games[slug] = pruneGameMap(gameMap);
    store.updatedAt = now;
    writeStore(store, true);

    const pushPayload = {
      gameId: slug,
      entries: winners.map((w) => ({
        playerName: w.name,
        winsEarned: 1,
        avatarUrl: w.avatarUrl,
      })),
    };
    if (isMysqlBackendActiveSync()) {
      void mysqlRecordInteractiveAllTime(pushPayload);
    } else {
      void shouldUseMysqlBackend().then((useMysql) => {
        if (useMysql) void mysqlRecordInteractiveAllTime(pushPayload);
      });
    }
  }
}

function sanitizeAllTimeRecord(
  rec: Partial<InteractiveAllTimePlayerRecord> | null | undefined
): InteractiveAllTimePlayerRecord | null {
  if (!rec || typeof rec !== 'object') return null;
  const key = String(rec.key || rec.name || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  if (!key) return null;
  return {
    key,
    name: String(rec.name || key),
    avatarUrl: typeof rec.avatarUrl === 'string' && rec.avatarUrl.trim() ? rec.avatarUrl : undefined,
    wins: Math.max(0, Math.floor(Number(rec.wins) || 0)),
    points: Math.max(0, Math.floor(Number(rec.points) || 0)),
    bestScore: Math.max(0, Math.floor(Number(rec.bestScore) || 0)),
    roundsScored: Math.max(0, Math.floor(Number(rec.roundsScored) || 0)),
    lastActiveAt: Math.max(0, Number(rec.lastActiveAt) || 0),
  };
}

export function getInteractiveAllTimeLeaderboard(
  gameId: InteractiveGameSlug,
  sortBy?: 'points' | 'wins'
): InteractiveAllTimePlayerRecord[] {
  const store = readStoreWithMigration();
  const gameMap = store.games[gameId] || {};
  const list = Object.values(gameMap)
    .map((rec) => sanitizeAllTimeRecord(rec))
    .filter((rec): rec is InteractiveAllTimePlayerRecord => rec !== null);
  const mode = sortBy || getInteractiveGameMeta(gameId).defaultSort;

  return list.sort((a, b) => {
    if (mode === 'wins') {
      return (
        b.wins - a.wins ||
        b.points - a.points ||
        b.lastActiveAt - a.lastActiveAt
      );
    }
    return (
      b.points - a.points ||
      b.wins - a.wins ||
      b.lastActiveAt - a.lastActiveAt
    );
  });
}

export function getCombinedInteractiveAllTimeLeaderboard(
  sortBy: 'points' | 'wins' = 'points'
): CombinedAllTimePlayerEntry[] {
  const store = readStoreWithMigration();
  const combined = new Map<string, CombinedAllTimePlayerEntry>();

  for (const meta of INTERACTIVE_GAMES_META) {
    const gameMap = store.games[meta.id];
    if (!gameMap) continue;
    for (const rawRec of Object.values(gameMap)) {
      const rec = sanitizeAllTimeRecord(rawRec);
      if (!rec) continue;
      if (rec.wins <= 0 && rec.points <= 0) continue;
      const existing = combined.get(rec.key);
      if (!existing) {
        combined.set(rec.key, {
          key: rec.key,
          name: rec.name,
          avatarUrl: rec.avatarUrl,
          totalWins: rec.wins,
          totalPoints: rec.points,
          totalRoundsScored: rec.roundsScored,
          gamesPlayedCount: 1,
          perGame: [
            {
              gameId: meta.id,
              shortTitle: meta.shortTitle,
              wins: rec.wins,
              points: rec.points,
            },
          ],
          lastActiveAt: rec.lastActiveAt,
        });
      } else {
        existing.totalWins += rec.wins;
        existing.totalPoints += rec.points;
        existing.totalRoundsScored += rec.roundsScored;
        existing.gamesPlayedCount += 1;
        existing.avatarUrl = resolveBestAvatar(rec.avatarUrl, existing.avatarUrl);
        if (rec.lastActiveAt > existing.lastActiveAt) {
          existing.lastActiveAt = rec.lastActiveAt;
          existing.name = rec.name;
        }
        existing.perGame.push({
          gameId: meta.id,
          shortTitle: meta.shortTitle,
          wins: rec.wins,
          points: rec.points,
        });
      }
    }
  }

  const list = Array.from(combined.values());
  for (const entry of list) {
    entry.perGame.sort((a, b) => b.points - a.points || b.wins - a.wins);
  }

  return list.sort((a, b) => {
    if (sortBy === 'wins') {
      return (
        b.totalWins - a.totalWins ||
        b.totalPoints - a.totalPoints ||
        b.lastActiveAt - a.lastActiveAt
      );
    }
    return (
      b.totalPoints - a.totalPoints ||
      b.totalWins - a.totalWins ||
      b.lastActiveAt - a.lastActiveAt
    );
  });
}

export function getInteractiveAllTimeGameCounts(): Record<InteractiveGameSlug, number> {
  const store = readStoreWithMigration();
  const counts = {} as Record<InteractiveGameSlug, number>;
  for (const meta of INTERACTIVE_GAMES_META) {
    counts[meta.id] = Object.keys(store.games[meta.id] || {}).length;
  }
  return counts;
}

export function resetInteractiveAllTimeGame(gameId: InteractiveGameSlug): void {
  const store = readStoreWithMigration();
  if (store.games[gameId]) {
    delete store.games[gameId];
  }
  store.updatedAt = Date.now();
  writeStore(store, true);
  void shouldUseMysqlBackend().then((useMysql) => {
    if (useMysql) void mysqlResetInteractiveAllTime(gameId);
  });

  // Also clear legacy win-tally key for this game so old wins don't reappear
  try {
    window.localStorage.setItem(`${WIN_TALLY_PREFIX}${gameId}`, JSON.stringify({}));
    window.dispatchEvent(new CustomEvent('mp-win-tally-updated', { detail: { gameId } }));
  } catch {
    // ignore
  }
}

export function resetAllInteractiveAllTime(): void {
  const empty: InteractiveAllTimeStore = { games: {}, updatedAt: Date.now() };
  writeStore(empty, true);
  void shouldUseMysqlBackend().then((useMysql) => {
    if (useMysql) void mysqlResetInteractiveAllTime('all');
  });
  for (const meta of INTERACTIVE_GAMES_META) {
    try {
      window.localStorage.setItem(`${WIN_TALLY_PREFIX}${meta.id}`, JSON.stringify({}));
      window.dispatchEvent(new CustomEvent('mp-win-tally-updated', { detail: { gameId: meta.id } }));
    } catch {
      // ignore
    }
  }
}

/**
 * Fetches live global All-Time scoreboard entries from Hostinger MySQL and merges
 * them into local storage so overlays (even in clean OBS/TikTok LIVE Studio browsers)
 * always render accurate All-Time rankings.
 */
export async function hydrateInteractiveAllTimeFromMysql(
  gameId?: InteractiveGameSlug
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!(await shouldUseMysqlBackend())) return false;
  const remoteGames = await mysqlGetInteractiveAllTime(gameId);
  if (!remoteGames) return false;

  const store = readStoreWithMigration();
  let changed = false;

  for (const [gid, remoteMap] of Object.entries(remoteGames)) {
    if (!VALID_GAME_ID_SET.has(gid) || !remoteMap) continue;
    const slug = gid as InteractiveGameSlug;
    const localMap: Record<string, InteractiveAllTimePlayerRecord> = {
      ...(store.games[slug] || {}),
    };
    for (const [playerKey, remoteRec] of Object.entries(remoteMap)) {
      if (!playerKey || !remoteRec) continue;
      const existing = localMap[playerKey];
      const nextWins = Math.max(existing?.wins || 0, Number(remoteRec.wins) || 0);
      const nextPoints = Math.max(existing?.points || 0, Number(remoteRec.points) || 0);
      const nextBest = Math.max(existing?.bestScore || 0, Number(remoteRec.bestScore) || 0);
      const nextRounds = Math.max(existing?.roundsScored || 0, Number(remoteRec.roundsScored) || 0);
      const nextActive = Math.max(existing?.lastActiveAt || 0, Number(remoteRec.lastActiveAt) || 0);
      const nextAvatar = resolveBestAvatar(remoteRec.avatarUrl, existing?.avatarUrl);
      const nextName =
        (remoteRec.lastActiveAt || 0) >= (existing?.lastActiveAt || 0)
          ? cleanAllTimeDisplayName(remoteRec.name || playerKey)
          : existing?.name || cleanAllTimeDisplayName(remoteRec.name || playerKey);

      if (
        !existing ||
        existing.wins !== nextWins ||
        existing.points !== nextPoints ||
        existing.bestScore !== nextBest ||
        existing.roundsScored !== nextRounds ||
        existing.avatarUrl !== nextAvatar ||
        existing.name !== nextName
      ) {
        localMap[playerKey] = {
          key: playerKey,
          name: nextName,
          avatarUrl: nextAvatar,
          wins: nextWins,
          points: nextPoints,
          bestScore: nextBest,
          roundsScored: nextRounds,
          lastActiveAt: nextActive || Date.now(),
        };
        changed = true;
      }
    }
    store.games[slug] = pruneGameMap(localMap);
  }

  if (changed) {
    store.updatedAt = Date.now();
    writeStore(store, false);
  }
  return changed;
}

export interface OverlayAllTimeSyncEntry {
  key: string;
  name: string;
  wins: number;
  points: number;
  avatarUrl?: string;
}

/**
 * Returns a compact top-6 HOF payload for embedding inside host-to-overlay sync packets.
 */
export function getOverlayAllTimeTopEntries(gameId: string): OverlayAllTimeSyncEntry[] {
  if (!VALID_GAME_ID_SET.has(gameId)) return [];
  const cached = overlayTopMemo.get(gameId);
  if (cached && cached.version === memoryStoreVersion && memoryStoreCache !== null) {
    return cached.entries;
  }
  const slug = gameId as InteractiveGameSlug;
  const meta = getInteractiveGameMeta(slug);
  const store = readStoreWithMigration();
  const entries = Object.values(store.games[slug] || {}).filter(
    (rec) => rec.wins > 0 || rec.points > 0
  );
  if (entries.length === 0) {
    overlayTopMemo.set(gameId, { version: memoryStoreVersion, entries: [] });
    return [];
  }
  const hasAnyPoints = entries.some((e) => e.points > 0);
  const effectiveSort = meta.defaultSort === 'points' && !hasAnyPoints ? 'wins' : meta.defaultSort;
  entries.sort((a, b) => {
    if (effectiveSort === 'wins') {
      return b.wins - a.wins || b.points - a.points || b.lastActiveAt - a.lastActiveAt;
    }
    return b.points - a.points || b.wins - a.wins || b.lastActiveAt - a.lastActiveAt;
  });
  const top = entries.slice(0, 6).map((e) => ({
    key: e.key,
    name: e.name,
    wins: e.wins,
    points: e.points,
    ...(sanitizeAvatarForCloud(e.avatarUrl) ? { avatarUrl: sanitizeAvatarForCloud(e.avatarUrl) } : {}),
  }));
  overlayTopMemo.set(gameId, { version: memoryStoreVersion, entries: top });
  return top;
}

/**
 * Merges top HOF entries delivered live from the host via Socket.IO / overlay state sync
 * so clean OBS/TikTok LIVE Studio overlays always render current All-Time rankings.
 */
export function mergeRemoteInteractiveAllTimeEntries(
  gameId: string,
  entries: OverlayAllTimeSyncEntry[]
): boolean {
  if (typeof window === 'undefined' || !VALID_GAME_ID_SET.has(gameId)) return false;
  if (!Array.isArray(entries) || entries.length === 0) return false;

  const slug = gameId as InteractiveGameSlug;
  const store = readStoreWithMigration();
  const localMap: Record<string, InteractiveAllTimePlayerRecord> = {
    ...(store.games[slug] || {}),
  };
  let changed = false;

  for (const item of entries.slice(0, 10)) {
    if (!item || (!item.key && !item.name)) continue;
    const key = normalizeAllTimePlayerKey(item.key || item.name);
    if (!key) continue;
    const wins = Math.max(0, Math.floor(Number(item.wins) || 0));
    const points = Math.max(0, Math.floor(Number(item.points) || 0));
    if (wins <= 0 && points <= 0) continue;

    const existing = localMap[key];
    const nextWins = Math.max(existing?.wins || 0, wins);
    const nextPoints = Math.max(existing?.points || 0, points);
    const nextAvatar = resolveBestAvatar(item.avatarUrl, existing?.avatarUrl);
    const nextName = existing?.name || cleanAllTimeDisplayName(item.name || key);

    if (
      !existing ||
      existing.wins !== nextWins ||
      existing.points !== nextPoints ||
      existing.avatarUrl !== nextAvatar
    ) {
      localMap[key] = {
        key,
        name: nextName,
        avatarUrl: nextAvatar,
        wins: nextWins,
        points: nextPoints,
        bestScore: Math.max(existing?.bestScore || 0, nextPoints),
        roundsScored: Math.max(existing?.roundsScored || 0, nextWins, 1),
        lastActiveAt: existing?.lastActiveAt || Date.now(),
      };
      changed = true;
    }
  }

  if (changed) {
    store.games[slug] = pruneGameMap(localMap);
    store.updatedAt = Date.now();
    writeStore(store, false);
  }
  return changed;
}

export function subscribeInteractiveAllTime(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === INTERACTIVE_ALL_TIME_STORAGE_KEY) {
      memoryStoreCache = null;
      memoryStoreVersion += 1;
      onChange();
    } else if (e.key && e.key.startsWith(WIN_TALLY_PREFIX)) {
      hasMigratedWinTallies = false;
      memoryStoreVersion += 1;
      onChange();
    }
  };
  const onUpdated = () => {
    onChange();
  };
  const onLegacyOrCloud = () => {
    memoryStoreCache = null;
    hasMigratedWinTallies = false;
    memoryStoreVersion += 1;
    onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(UPDATED_EVENT, onUpdated);
  window.addEventListener('mp-win-tally-updated', onLegacyOrCloud);
  window.addEventListener(CLOUD_HYDRATED_EVENT, onLegacyOrCloud);

  const ch = getSharedBroadcastChannel();
  const onBroadcastMessage = () => {
    memoryStoreCache = null;
    memoryStoreVersion += 1;
    onChange();
  };
  if (ch) {
    ch.addEventListener('message', onBroadcastMessage);
  }

  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(UPDATED_EVENT, onUpdated);
    window.removeEventListener('mp-win-tally-updated', onLegacyOrCloud);
    window.removeEventListener(CLOUD_HYDRATED_EVENT, onLegacyOrCloud);
    if (ch) {
      ch.removeEventListener('message', onBroadcastMessage);
    }
  };
}
