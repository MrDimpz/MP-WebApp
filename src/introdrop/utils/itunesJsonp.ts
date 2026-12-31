import type { ITunesTrackCandidate, MatchStatus, QuizTrack, StorefrontCountry } from '../types/quiz';
import { normalizeMusicString, stringSimilarity } from './fuzzyMatch';

interface RawITunesItem {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
}

interface RawITunesResponse {
  resultCount: number;
  results: RawITunesItem[];
}

const CACHE_STORAGE_KEY = 'mp_introdrop_itunes_cache_v1';
const MAX_CACHE_ENTRIES = 350;
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

interface CacheEntry {
  timestamp: number;
  candidates: ITunesTrackCandidate[];
}

type CacheMap = Record<string, CacheEntry>;

let memoryCache: CacheMap | null = null;
let saveCacheTimer: number | null = null;

function loadCache(): CacheMap {
  if (memoryCache !== null) return memoryCache;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) {
      memoryCache = {};
      return memoryCache;
    }
    const parsed = JSON.parse(raw) as CacheMap;
    memoryCache = parsed && typeof parsed === 'object' ? parsed : {};
    return memoryCache;
  } catch {
    memoryCache = {};
    return memoryCache;
  }
}

function flushCacheToStorage(): void {
  if (saveCacheTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(saveCacheTimer);
    saveCacheTimer = null;
  }
  if (!memoryCache) return;
  try {
    const keys = Object.keys(memoryCache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      const sorted = keys.sort(
        (a, b) => (memoryCache?.[a]?.timestamp ?? 0) - (memoryCache?.[b]?.timestamp ?? 0)
      );
      for (let i = 0; i < keys.length - MAX_CACHE_ENTRIES; i++) {
        delete memoryCache[sorted[i]];
      }
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(memoryCache));
  } catch {
    // Ignore quota errors cleanly
  }
}

function saveCache(cache: CacheMap): void {
  memoryCache = cache;
  if (typeof window === 'undefined') {
    flushCacheToStorage();
    return;
  }
  if (saveCacheTimer !== null) return;
  saveCacheTimer = window.setTimeout(() => {
    saveCacheTimer = null;
    flushCacheToStorage();
  }, 2000);
}

export function clearITunesCache(): void {
  if (saveCacheTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(saveCacheTimer);
    saveCacheTimer = null;
  }
  memoryCache = {};
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // noop
  }
}

export function getITunesCacheCount(): number {
  return Object.keys(loadCache()).length;
}

export function upgradeArtworkUrl(url?: string): string {
  if (!url) return '';
  return url.replace(/\/(\d+)x(\d+)bb\./i, '/600x600bb.');
}

export function fetchITunesJsonp(
  term: string,
  country: StorefrontCountry = 'GB',
  limit = 5,
  timeoutMs = 9500
): Promise<RawITunesResponse> {
  return new Promise((resolve, reject) => {
    const callbackName = `__mp_introdrop_jsonp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const win = window as unknown as Record<string, unknown>;
    let settled = false;
    let scriptEl: HTMLScriptElement | null = null;

    const cleanup = () => {
      try {
        delete win[callbackName];
      } catch {
        win[callbackName] = undefined;
      }
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      scriptEl = null;
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('iTunes lookup timed out'));
    }, timeoutMs);

    win[callbackName] = (data: RawITunesResponse) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve(data);
    };

    const params = new URLSearchParams({
      term,
      media: 'music',
      entity: 'song',
      limit: String(limit),
      country,
      callback: callbackName,
    });

    scriptEl = document.createElement('script');
    scriptEl.src = `https://itunes.apple.com/search?${params.toString()}`;
    scriptEl.async = true;
    scriptEl.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Network or rate-limit error contacting iTunes Search API'));
    };

    document.head.appendChild(scriptEl);
  });
}

async function fetchITunesViaServerProxy(
  term: string,
  country: StorefrontCountry = 'GB',
  limit = 8,
  bypassCache = false,
  timeoutMs = 9500
): Promise<{ response: RawITunesResponse; serverCached: boolean }> {
  const params = new URLSearchParams({
    term,
    country,
    limit: String(limit),
  });
  if (bypassCache) params.set('bypassCache', '1');

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/introdrop/itunes-search?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Proxy returned ${res.status}`);
    }
    const data = (await res.json()) as {
      ok?: boolean;
      cached?: boolean;
      resultCount?: number;
      results?: RawITunesItem[];
    };
    if (!data?.ok || !Array.isArray(data.results)) {
      throw new Error('Invalid proxy payload');
    }
    return {
      response: {
        resultCount: data.resultCount ?? data.results.length,
        results: data.results,
      },
      serverCached: Boolean(data.cached),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

const PENALTY_VERSION_REGEX =
  /\b(karaoke|tribute|instrumental|cover|lullaby|ringtone|8-bit|piano version|acoustic cover|made famous by|originally performed)\b/i;
const LIVE_REMIX_REGEX =
  /\b(live|remix|club mix|extended mix|dub mix|sped up|slowed)\b/i;

function scoreCandidate(
  item: RawITunesItem,
  queryArtist: string,
  queryTitle: string
): number {
  const trackName = item.trackName ?? '';
  const artistName = item.artistName ?? '';

  let score = 0;
  if (queryArtist && queryTitle) {
    const titleSim = stringSimilarity(queryTitle, trackName);
    const artistSim = stringSimilarity(queryArtist, artistName);
    score = titleSim * 0.58 + artistSim * 0.42;
  } else {
    const fullQuery = `${queryArtist} ${queryTitle}`.trim();
    const combinedSim = stringSimilarity(fullQuery, `${artistName} ${trackName}`);
    const titleOnlySim = stringSimilarity(fullQuery, trackName);
    score = Math.max(combinedSim, titleOnlySim * 0.92);
  }

  const queryCombined = `${queryArtist} ${queryTitle}`.toLowerCase();
  const candidateCombined = `${artistName} ${trackName} ${item.collectionName ?? ''}`.toLowerCase();

  if (PENALTY_VERSION_REGEX.test(candidateCombined) && !PENALTY_VERSION_REGEX.test(queryCombined)) {
    score -= 0.42;
  }

  if (LIVE_REMIX_REGEX.test(trackName) && !LIVE_REMIX_REGEX.test(queryCombined)) {
    score -= 0.16;
  }

  if (!item.previewUrl) {
    score -= 0.6;
  }

  return Math.max(0, Math.min(1, Number(score.toFixed(3))));
}

function mapAndRankResults(
  rawItems: RawITunesItem[],
  queryArtist: string,
  queryTitle: string
): ITunesTrackCandidate[] {
  const withPreview = rawItems.filter((item) => Boolean(item.previewUrl && item.trackName));
  const pool =
    withPreview.length > 0 ? withPreview : rawItems.filter((item) => Boolean(item.trackName));

  const mapped: ITunesTrackCandidate[] = pool.map((item, idx) => {
    const yearMatch = (item.releaseDate ?? '').match(/^(\d{4})/);
    return {
      trackId: item.trackId ?? Date.now() + idx,
      trackName: item.trackName ?? 'Unknown Track',
      artistName: item.artistName ?? 'Unknown Artist',
      collectionName: item.collectionName ?? 'Single',
      previewUrl: item.previewUrl ?? '',
      artworkUrl100: item.artworkUrl100 ?? '',
      artworkUrl600: upgradeArtworkUrl(item.artworkUrl100),
      releaseYear: yearMatch ? yearMatch[1] : '—',
      trackTimeMillis: item.trackTimeMillis,
      confidenceScore: scoreCandidate(item, queryArtist, queryTitle),
    };
  });

  mapped.sort((a, b) => {
    const aHas = a.previewUrl ? 1 : 0;
    const bHas = b.previewUrl ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;
    return b.confidenceScore - a.confidenceScore;
  });

  return mapped.slice(0, 5);
}

export interface SearchTrackOutcome {
  status: MatchStatus;
  selectedMatch: ITunesTrackCandidate | null;
  alternatives: ITunesTrackCandidate[];
  fromCache: boolean;
  statusNote?: string;
}

export async function searchTrackOnITunes(
  queryArtist: string,
  queryTitle: string,
  country: StorefrontCountry,
  options?: { bypassCache?: boolean; customSearchTerm?: string }
): Promise<SearchTrackOutcome> {
  const term = (options?.customSearchTerm ?? `${queryArtist} ${queryTitle}`).trim();
  if (!term) {
    return {
      status: 'not_found',
      selectedMatch: null,
      alternatives: [],
      fromCache: false,
      statusNote: 'Empty query',
    };
  }

  const cacheKey = `${country}:${normalizeMusicString(term)}`;
  const cache = loadCache();
  const cachedEntry = cache[cacheKey];
  if (
    !options?.bypassCache &&
    cachedEntry &&
    Date.now() - (cachedEntry.timestamp ?? 0) < CACHE_TTL_MS &&
    Array.isArray(cachedEntry.candidates) &&
    cachedEntry.candidates.some((c) => Boolean(c.previewUrl))
  ) {
    const cached = cachedEntry.candidates;
    const top = cached[0];
    const hasAudio = Boolean(top?.previewUrl);
    if (hasAudio) {
      const status: MatchStatus =
        top.confidenceScore >= 0.65 ? 'matched' : 'low_confidence';
      return {
        status,
        selectedMatch: top,
        alternatives: cached,
        fromCache: true,
      };
    }
  }

  let lastError: Error | null = null;
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      let response: RawITunesResponse;
      let serverCached = false;

      try {
        const proxied = await fetchITunesViaServerProxy(
          term,
          country,
          8,
          Boolean(options?.bypassCache) || attempt > 0
        );
        response = proxied.response;
        serverCached = proxied.serverCached;
      } catch {
        // Fallback to direct JSONP if server proxy is unavailable
        response = await fetchITunesJsonp(term, country, 8);
      }

      const ranked = mapAndRankResults(response.results ?? [], queryArtist, queryTitle);

      // Only cache lookups that returned at least one playable audio preview
      if (ranked.some((c) => Boolean(c.previewUrl))) {
        cache[cacheKey] = {
          timestamp: Date.now(),
          candidates: ranked,
        };
        saveCache(cache);
      }

      if (ranked.length === 0) {
        return {
          status: 'not_found',
          selectedMatch: null,
          alternatives: [],
          fromCache: false,
          statusNote: 'No matching tracks returned',
        };
      }

      const best = ranked[0];
      if (!best.previewUrl) {
        return {
          status: 'not_found',
          selectedMatch: null,
          alternatives: ranked,
          fromCache: false,
          statusNote: 'No 30s audio preview available',
        };
      }

      const status: MatchStatus = best.confidenceScore >= 0.65 ? 'matched' : 'low_confidence';
      return {
        status,
        selectedMatch: best,
        alternatives: ranked,
        fromCache: serverCached,
        statusNote: status === 'low_confidence' ? 'Check version or swap match' : undefined,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Lookup failed');
      if (attempt < maxAttempts - 1) {
        const backoffMs = 700 * Math.pow(2, attempt);
        await sleep(backoffMs);
      }
    }
  }

  return {
    status: 'not_found',
    selectedMatch: null,
    alternatives: [],
    fromCache: false,
    statusNote: lastError?.message ?? 'Lookup failed',
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface BatchFetchCallbacks {
  onTrackUpdate: (trackId: string, patch: Partial<QuizTrack>) => void;
  onProgress: (completed: number, total: number, currentLabel: string) => void;
  signal?: AbortSignal;
}

export async function runSequentialTrackLookup(
  tracks: QuizTrack[],
  country: StorefrontCountry,
  delayMs: number,
  callbacks: BatchFetchCallbacks
): Promise<{ matched: number; lowConfidence: number; failed: number; cancelled: boolean }> {
  const queue = tracks.filter((t) => t.status !== 'matched' || !t.selectedMatch?.previewUrl);
  const total = queue.length;
  let matched = 0;
  let lowConfidence = 0;
  let failed = 0;

  for (let i = 0; i < queue.length; i++) {
    if (callbacks.signal?.aborted) {
      return { matched, lowConfidence, failed, cancelled: true };
    }

    const track = queue[i];
    const label = `Loading audio clip ${i + 1} of ${total}…`;

    callbacks.onTrackUpdate(track.id, { status: 'searching', statusNote: undefined });
    callbacks.onProgress(i, total, label);

    const outcome = await searchTrackOnITunes(track.queryArtist, track.queryTitle, country);

    if (callbacks.signal?.aborted) {
      callbacks.onTrackUpdate(track.id, { status: 'pending' });
      return { matched, lowConfidence, failed, cancelled: true };
    }

    callbacks.onTrackUpdate(track.id, {
      status: outcome.status,
      selectedMatch: outcome.selectedMatch,
      alternatives: outcome.alternatives,
      statusNote: outcome.statusNote,
    });

    if (outcome.status === 'matched') matched++;
    else if (outcome.status === 'low_confidence') lowConfidence++;
    else failed++;

    callbacks.onProgress(i + 1, total, `Loaded ${i + 1} of ${total} audio clips`);

    if (!outcome.fromCache && i < queue.length - 1) {
      await sleep(Math.max(250, delayMs));
    } else if (outcome.fromCache && i % 5 === 4 && i < queue.length - 1) {
      // Yield back to the browser event loop during rapid cache hits so timers and audio stay smooth
      await sleep(16);
    }
  }

  return { matched, lowConfidence, failed, cancelled: false };
}
