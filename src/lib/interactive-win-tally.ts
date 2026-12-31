import {
  captureLiveTikTokPlayerAvatar,
  findAccountByTikTokHandle,
  getCachedTikTokAvatar,
  isPlaceholderAvatarUrl,
} from './unified-game-auth';
import {
  recordInteractiveAllTimeWin,
  recordInteractiveAllTimeWins,
  resetInteractiveAllTimeGame,
} from './interactive-all-time';
import type { InteractiveGameSlug } from './interactive-daily-limits';

const STORAGE_PREFIX = 'mp_interactive_win_tally_v1_';
const CHANNEL_NAME = 'mp_interactive_win_tally_sync_v1';

export interface WinTallyEntry {
  key: string;
  name: string;
  wins: number;
  avatarUrl?: string;
  lastWonAt: number;
}

type WinTallyMap = Record<string, WinTallyEntry>;

export function normalizeWinnerKey(name: string): string {
  return name.trim().replace(/^@+/, '').toLowerCase();
}

export function cleanWinnerDisplayName(name: string): string {
  const trimmed = name.trim();
  return trimmed.replace(/^@+/, '') || trimmed;
}

function getStorageKey(gameId: string): string {
  return `${STORAGE_PREFIX}${gameId}`;
}

const winTallyMemoryCache = new Map<string, WinTallyMap>();
let winTallyStorageHooked = false;

function ensureWinTallyStorageListener(): void {
  if (winTallyStorageHooked || typeof window === 'undefined') return;
  winTallyStorageHooked = true;
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith(STORAGE_PREFIX)) {
      winTallyMemoryCache.delete(e.key.slice(STORAGE_PREFIX.length));
    }
  });
}

function readMap(gameId: string): WinTallyMap {
  ensureWinTallyStorageListener();
  const cached = winTallyMemoryCache.get(gameId);
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(getStorageKey(gameId));
    if (!raw) {
      const empty: WinTallyMap = {};
      winTallyMemoryCache.set(gameId, empty);
      return empty;
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const map = parsed as WinTallyMap;
      winTallyMemoryCache.set(gameId, map);
      return map;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function writeMap(gameId: string, map: WinTallyMap): void {
  winTallyMemoryCache.set(gameId, { ...map });
  try {
    window.localStorage.setItem(getStorageKey(gameId), JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ gameId, map });
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
  try {
    window.dispatchEvent(new CustomEvent('mp-win-tally-updated', { detail: { gameId } }));
  } catch {
    // ignore
  }
}

function resolveDurableWinnerAvatar(
  winnerName: string,
  incomingAvatarUrl?: string,
  existingAvatarUrl?: string
): string | undefined {
  const cleanKey = normalizeWinnerKey(winnerName);
  if (cleanKey) {
    captureLiveTikTokPlayerAvatar(cleanKey, incomingAvatarUrl);
    const cached = getCachedTikTokAvatar(cleanKey);
    if (cached && cached.startsWith('data:image/')) {
      return cached;
    }
    if (findAccountByTikTokHandle(cleanKey) && /^[a-z0-9_.-]+$/.test(cleanKey)) {
      return `/api/tiktok/avatar/${encodeURIComponent(cleanKey)}`;
    }
  }
  if (incomingAvatarUrl && !isPlaceholderAvatarUrl(incomingAvatarUrl)) {
    return incomingAvatarUrl;
  }
  if (existingAvatarUrl && !isPlaceholderAvatarUrl(existingAvatarUrl)) {
    return existingAvatarUrl;
  }
  return incomingAvatarUrl || existingAvatarUrl;
}

export function recordInteractiveWin(
  gameId: string,
  winnerName: string,
  avatarUrl?: string
): number {
  const key = normalizeWinnerKey(winnerName);
  if (!key) return 0;
  const map = readMap(gameId);
  const existing = map[key];
  const nextWins = (existing?.wins ?? 0) + 1;
  const resolvedAvatar = resolveDurableWinnerAvatar(winnerName, avatarUrl, existing?.avatarUrl);
  map[key] = {
    key,
    name: cleanWinnerDisplayName(winnerName),
    wins: nextWins,
    avatarUrl: resolvedAvatar,
    lastWonAt: Date.now(),
  };
  writeMap(gameId, map);
  recordInteractiveAllTimeWin(gameId, winnerName, resolvedAvatar);
  return nextWins;
}

export function recordInteractiveWins(
  gameId: string,
  winners: Array<{ name: string; avatarUrl?: string }>
): Record<string, number> {
  const map = readMap(gameId);
  const counts: Record<string, number> = {};
  const seenInRound = new Set<string>();

  const recordedList: Array<{ name: string; avatarUrl?: string }> = [];

  for (const w of winners) {
    const key = normalizeWinnerKey(w.name);
    if (!key || seenInRound.has(key)) continue;
    seenInRound.add(key);
    const existing = map[key];
    const nextWins = (existing?.wins ?? 0) + 1;
    const resolvedAvatar = resolveDurableWinnerAvatar(w.name, w.avatarUrl, existing?.avatarUrl);
    map[key] = {
      key,
      name: cleanWinnerDisplayName(w.name),
      wins: nextWins,
      avatarUrl: resolvedAvatar,
      lastWonAt: Date.now(),
    };
    counts[key] = nextWins;
    recordedList.push({ name: w.name, avatarUrl: resolvedAvatar });
  }

  if (seenInRound.size > 0) {
    writeMap(gameId, map);
    recordInteractiveAllTimeWins(gameId, recordedList);
  }
  return counts;
}

export function getInteractiveWinCount(gameId: string, winnerName: string): number {
  const key = normalizeWinnerKey(winnerName);
  if (!key) return 0;
  const map = readMap(gameId);
  return map[key]?.wins ?? 0;
}

export function getInteractiveWinLeaderboard(gameId: string): WinTallyEntry[] {
  const map = readMap(gameId);
  return Object.values(map).sort((a, b) => b.wins - a.wins || b.lastWonAt - a.lastWonAt);
}

export function resetInteractiveWinTally(gameId: string): void {
  writeMap(gameId, {});
  resetInteractiveAllTimeGame(gameId as InteractiveGameSlug);
}

export function subscribeInteractiveWinTally(
  gameId: string,
  onChange: () => void
): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === getStorageKey(gameId)) onChange();
  };
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<{ gameId?: string }>).detail;
    if (!detail?.gameId || detail.gameId === gameId) onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('mp-win-tally-updated', onCustom);

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (ev.data?.gameId === gameId) onChange();
      };
    }
  } catch {
    // ignore
  }

  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('mp-win-tally-updated', onCustom);
    try {
      ch?.close();
    } catch {
      // ignore
    }
  };
}
