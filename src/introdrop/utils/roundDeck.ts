import type { QuizPack, QuizTrack } from '../types/quiz';
import { normalizeMusicString } from './fuzzyMatch';

export const SONGS_PER_ROUND = 10;
export const VOTE_COOLDOWN_ROUNDS = 3;

const LIVE_USED_TRACKS_KEY = 'mp_introdrop_live_used_tracks_v1';
const SOLO_USED_TRACKS_KEY = 'mp_introdrop_solo_used_tracks_v1';
const LIVE_RECENT_PACKS_KEY = 'mp_introdrop_live_recent_packs_v1';

type UsedTrackMap = Record<string, string[]>;

function getStorageKey(soloOnly: boolean): string {
  return soloOnly ? SOLO_USED_TRACKS_KEY : LIVE_USED_TRACKS_KEY;
}

/**
 * Stable identity key for a track inside a category/playlist so songs are not repeated
 * even if a pack is re-imported or refreshed from the server.
 */
export function getTrackHistoryKey(track: QuizTrack): string {
  const title = normalizeMusicString(track.selectedMatch?.trackName || track.queryTitle || '');
  const artist = normalizeMusicString(track.selectedMatch?.artistName || track.queryArtist || '');
  if (title && artist) return `${artist}::${title}`;
  if (title) return title;
  if (track.selectedMatch?.trackId) return `itunes:${track.selectedMatch.trackId}`;
  return track.id;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function loadUsedTrackMap(soloOnly: boolean): UsedTrackMap {
  try {
    const raw = localStorage.getItem(getStorageKey(soloOnly));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as UsedTrackMap;
  } catch {
    return {};
  }
}

function saveUsedTrackMap(map: UsedTrackMap, soloOnly: boolean): void {
  try {
    localStorage.setItem(getStorageKey(soloOnly), JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function getUsedTrackKeysForPack(packId: string, soloOnly: boolean): Set<string> {
  const map = loadUsedTrackMap(soloOnly);
  const list = Array.isArray(map[packId]) ? map[packId] : [];
  return new Set(list);
}

export function markTrackUsedInPack(packId: string, track: QuizTrack, soloOnly: boolean): void {
  if (!packId) return;
  const key = getTrackHistoryKey(track);
  if (!key) return;
  const map = loadUsedTrackMap(soloOnly);
  const existing = new Set<string>(Array.isArray(map[packId]) ? map[packId] : []);
  if (existing.has(key)) return;
  existing.add(key);
  map[packId] = Array.from(existing);
  saveUsedTrackMap(map, soloOnly);
}

export function resetUsedTracksForPack(packId: string, soloOnly: boolean): void {
  if (!packId) return;
  const map = loadUsedTrackMap(soloOnly);
  delete map[packId];
  saveUsedTrackMap(map, soloOnly);
}

export function clearAllUsedTracks(soloOnly: boolean): void {
  try {
    localStorage.removeItem(getStorageKey(soloOnly));
    if (!soloOnly) {
      localStorage.removeItem(LIVE_RECENT_PACKS_KEY);
    }
  } catch {
    // noop
  }
}

export function loadRecentPlayedPackIds(): string[] {
  try {
    const raw = localStorage.getItem(LIVE_RECENT_PACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
      .slice(0, VOTE_COOLDOWN_ROUNDS);
  } catch {
    return [];
  }
}

export function recordPlayedPackForVoteCooldown(packId: string): string[] {
  if (!packId) return loadRecentPlayedPackIds();
  const prev = loadRecentPlayedPackIds();
  const next = [packId, ...prev.filter((id) => id !== packId)].slice(0, VOTE_COOLDOWN_ROUNDS);
  try {
    localStorage.setItem(LIVE_RECENT_PACKS_KEY, JSON.stringify(next));
  } catch {
    // noop
  }
  return next;
}

/**
 * Picks randomized next-round vote options while excluding the last played category
 * for at least 3 consecutive votes (i.e. keeping the most recent 3 played categories off
 * the ballot). Only relaxes the oldest cooled-down category if fewer than 2 options
 * would otherwise exist on a very small playlist library.
 */
export function pickNextRoundVotePacks(
  allPacks: QuizPack[],
  currentPackId: string,
  recentPackIds: string[],
  maxOptions = 4
): { picked: QuizPack[]; excludedIds: string[] } {
  const nonEmptyOtherPacks = allPacks.filter((p) => p.id !== currentPackId && p.tracks.length > 0);
  if (nonEmptyOtherPacks.length === 0) {
    return { picked: [], excludedIds: currentPackId ? [currentPackId] : [] };
  }

  const cooldownOrder = [
    ...(currentPackId ? [currentPackId] : []),
    ...recentPackIds.filter((id) => id !== currentPackId),
  ].slice(0, VOTE_COOLDOWN_ROUNDS);
  const cooldownSet = new Set(cooldownOrder);

  const strictlyEligible = nonEmptyOtherPacks.filter((p) => !cooldownSet.has(p.id));
  const picked: QuizPack[] = shuffleArray(strictlyEligible).slice(0, maxOptions);

  if (picked.length < 2 && nonEmptyOtherPacks.length >= 2) {
    const pickedIds = new Set(picked.map((p) => p.id));
    const oldestFirstCooldown = [...cooldownOrder]
      .reverse()
      .filter((id) => id !== currentPackId);
    for (const oldId of oldestFirstCooldown) {
      if (picked.length >= 2) break;
      const candidate = nonEmptyOtherPacks.find((p) => p.id === oldId && !pickedIds.has(p.id));
      if (candidate) {
        picked.push(candidate);
        pickedIds.add(candidate.id);
      }
    }
  }

  if (picked.length === 0) {
    picked.push(shuffleArray(nonEmptyOtherPacks)[0]);
  }

  const pickedSet = new Set(picked.map((p) => p.id));
  const excludedIds = cooldownOrder.filter((id) => !pickedSet.has(id));
  return { picked: shuffleArray(picked), excludedIds };
}

/**
 * Randomizes a pack's tracks so unused tracks come first in random order,
 * followed by previously used tracks in random order.
 * If all tracks in the pack have already been used, resets the pack's used history.
 */
export function prepareRandomizedPackOrder(pack: QuizPack, soloOnly: boolean): QuizPack {
  if (!pack.tracks || pack.tracks.length === 0) return pack;

  const usedSet = getUsedTrackKeysForPack(pack.id, soloOnly);
  const unused: QuizTrack[] = [];
  const used: QuizTrack[] = [];

  for (const track of pack.tracks) {
    if (usedSet.has(getTrackHistoryKey(track))) {
      used.push(track);
    } else {
      unused.push(track);
    }
  }

  if (unused.length === 0) {
    // All songs in this category have been used — reset cycle and shuffle everything fresh
    resetUsedTracksForPack(pack.id, soloOnly);
    return {
      ...pack,
      tracks: shuffleArray(pack.tracks),
    };
  }

  return {
    ...pack,
    tracks: [...shuffleArray(unused), ...shuffleArray(used)],
  };
}

/**
 * Deals a randomized round of up to 10 playable tracks from a pack without repeating
 * any song in that category until every song in the category has been used.
 * If fewer than 10 unused songs remain, plays all remaining unused songs first, resets
 * the category's used cycle, and tops up the round with fresh randomized tracks
 * (never duplicating a song within the same 10-song round).
 */
export function dealRoundTracks(
  packId: string,
  playableTracks: QuizTrack[],
  soloOnly: boolean,
  maxSongs = SONGS_PER_ROUND
): { roundTracks: QuizTrack[]; cycleWasReset: boolean } {
  if (playableTracks.length === 0) {
    return { roundTracks: [], cycleWasReset: false };
  }

  const targetCount = Math.min(maxSongs, playableTracks.length);
  const usedSet = getUsedTrackKeysForPack(packId, soloOnly);

  const unused: QuizTrack[] = [];
  const used: QuizTrack[] = [];
  for (const t of playableTracks) {
    if (usedSet.has(getTrackHistoryKey(t))) {
      used.push(t);
    } else {
      unused.push(t);
    }
  }

  if (unused.length >= targetCount) {
    return {
      roundTracks: shuffleArray(unused).slice(0, targetCount),
      cycleWasReset: false,
    };
  }

  // Either 0 unused remain, or fewer than targetCount remain:
  // Take all remaining unused tracks first, reset the category's used pool, and top up cleanly.
  const firstBatch = shuffleArray(unused);
  const firstBatchKeys = new Set(firstBatch.map(getTrackHistoryKey));
  resetUsedTracksForPack(packId, soloOnly);

  const refillPool = shuffleArray(
    playableTracks.filter((t) => !firstBatchKeys.has(getTrackHistoryKey(t)))
  );
  const needed = targetCount - firstBatch.length;
  const combined = [...firstBatch, ...refillPool.slice(0, Math.max(0, needed))];

  return {
    roundTracks: combined,
    cycleWasReset: true,
  };
}

/**
 * Sorts a playlist's tracks so missing / failed tracks and tracks needing review
 * appear at the very top of the list for fast admin/uploader triage.
 */
export function sortTracksNeedsAttentionFirst(tracks: QuizTrack[]): QuizTrack[] {
  const rankOf = (t: QuizTrack): number => {
    if (t.status === 'not_found') return 0;
    if (t.status !== 'pending' && t.status !== 'searching' && !t.selectedMatch?.previewUrl) return 0;
    if (t.status === 'low_confidence') return 1;
    if (t.status === 'pending' || t.status === 'searching') return 2;
    return 3;
  };

  return tracks
    .map((track, idx) => ({ track, idx, rank: rankOf(track) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
    .map((entry) => entry.track);
}
