import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { getActiveInteractiveStreamerSession } from './interactive-key-auth';
import { isTestAuthBypassActive, TEST_BYPASS_UID } from './test-auth-bypass';

export type InteractiveGameSlug =
  | 'wikirec'
  | 'wikicon'
  | 'squaredint'
  | 'lexi'
  | 'destackint'
  | 'crowdle'
  | 'mpsearchint'
  | 'inkstream'
  | 'mpwh'
  | 'wbr'
  | 'tow'
  | 'grandwheelint'
  | 'feudint'
  | 'pointlessint'
  | 'flipgridint'
  | 'introdrop'
  | 'multiworm'
  | 'quizcity';

export const MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY = 3;
export const FREE_ROUND_PROMO_DURATION_MS = 5000;
export const INTERACTIVE_CONTACT_EMAIL = 'admin@missingpiecepuzzles.fun';
export const INTERACTIVE_CONTACT_TIKTOK_HANDLE = '@luverlycuppatea';
export const INTERACTIVE_CONTACT_TIKTOK_URL = 'https://www.tiktok.com/@luverlycuppatea';

const DAILY_ROUNDS_STORAGE_KEY = 'mp_interactive_daily_rounds_v1';
const LIMITS_UPDATED_EVENT = 'mp-interactive-daily-limits-updated';
const LIMIT_LOCK_NOW_EVENT = 'mp-interactive-daily-limit-lock-now';
const FREE_ROUND_PROMO_SPLASH_EVENT = 'mp-interactive-free-round-promo-splash';
const AUTH_SYNC_EVENT = 'mp-interactive-auth-updated';
const SITE_AUTH_SYNC_EVENT = 'mp-site-auth-updated';
const UNIFIED_AUTH_SYNC_EVENT = 'unified-auth-updated';

interface StoredDailyRounds {
  date: string;
  counts: Partial<Record<InteractiveGameSlug, number>>;
  recordedTokens: Partial<Record<InteractiveGameSlug, string[]>>;
}

export interface InteractiveDailyUsage {
  date: string;
  used: number;
  remaining: number;
  limit: number;
  isLimitReached: boolean;
  isUnlimited: boolean;
  requiresAuth: boolean;
}

export function getSignedInInteractiveUid(): string | null {
  const fbUser = auth.currentUser;
  if (fbUser && !fbUser.isAnonymous && fbUser.uid) {
    return fbUser.uid;
  }
  if (isTestAuthBypassActive()) {
    return TEST_BYPASS_UID;
  }
  return null;
}

export function hasRegisteredInteractiveAccount(): boolean {
  return Boolean(getSignedInInteractiveUid());
}

function getDailyRoundsStorageKey(uid: string): string {
  return `${DAILY_ROUNDS_STORAGE_KEY}_${uid}`;
}

export function getInteractiveLimitDateStr(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

function createEmptyStore(date: string): StoredDailyRounds {
  return {
    date,
    counts: {},
    recordedTokens: {},
  };
}

function readDailyRoundsStore(uid: string | null): StoredDailyRounds {
  const today = getInteractiveLimitDateStr();
  if (typeof window === 'undefined' || !uid) {
    return createEmptyStore(today);
  }
  const storageKey = getDailyRoundsStorageKey(uid);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return createEmptyStore(today);
    const parsed = JSON.parse(raw) as Partial<StoredDailyRounds>;
    if (!parsed || parsed.date !== today) {
      const fresh = createEmptyStore(today);
      window.localStorage.setItem(storageKey, JSON.stringify(fresh));
      return fresh;
    }
    return {
      date: today,
      counts: parsed.counts && typeof parsed.counts === 'object' ? parsed.counts : {},
      recordedTokens:
        parsed.recordedTokens && typeof parsed.recordedTokens === 'object'
          ? parsed.recordedTokens
          : {},
    };
  } catch {
    return createEmptyStore(today);
  }
}

function writeDailyRoundsStore(uid: string, store: StoredDailyRounds): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(getDailyRoundsStorageKey(uid), JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function dispatchLimitsUpdated(gameSlug?: InteractiveGameSlug): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(LIMITS_UPDATED_EVENT, { detail: { gameSlug } })
  );
}

export function triggerImmediateLimitLock(gameSlug: InteractiveGameSlug): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(LIMIT_LOCK_NOW_EVENT, { detail: { gameSlug } })
  );
}

export interface FreeRoundPromoSplashDetail {
  gameSlug: InteractiveGameSlug;
  durationMs: number;
  triggeredAt: number;
}

export function triggerFreeRoundPromoSplash(
  gameSlug: InteractiveGameSlug,
  durationMs: number = FREE_ROUND_PROMO_DURATION_MS
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<FreeRoundPromoSplashDetail>(FREE_ROUND_PROMO_SPLASH_EVENT, {
      detail: {
        gameSlug,
        durationMs,
        triggeredAt: Date.now(),
      },
    })
  );
}

export function subscribeFreeRoundPromoSplash(
  gameSlug: InteractiveGameSlug,
  onTrigger: (detail: FreeRoundPromoSplashDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<FreeRoundPromoSplashDetail>).detail;
    if (!detail || detail.gameSlug !== gameSlug) return;
    onTrigger(detail);
  };
  window.addEventListener(FREE_ROUND_PROMO_SPLASH_EVENT, handler);
  return () => {
    window.removeEventListener(FREE_ROUND_PROMO_SPLASH_EVENT, handler);
  };
}

export function hasUnlimitedInteractiveAccess(): boolean {
  if (isTestAuthBypassActive()) return true;
  return hasRegisteredInteractiveAccount() && Boolean(getActiveInteractiveStreamerSession());
}

export function getInteractiveGameDailyUsage(
  gameSlug: InteractiveGameSlug
): InteractiveDailyUsage {
  const today = getInteractiveLimitDateStr();
  const uid = getSignedInInteractiveUid();

  if (!uid) {
    return {
      date: today,
      used: 0,
      remaining: 0,
      limit: MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
      isLimitReached: true,
      isUnlimited: false,
      requiresAuth: true,
    };
  }

  const isUnlimited = hasUnlimitedInteractiveAccess();
  const store = readDailyRoundsStore(uid);
  const used = Math.max(0, Number(store.counts[gameSlug] || 0));

  if (isUnlimited) {
    return {
      date: today,
      used,
      remaining: Number.POSITIVE_INFINITY,
      limit: MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
      isLimitReached: false,
      isUnlimited: true,
      requiresAuth: false,
    };
  }

  const remaining = Math.max(0, MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY - used);
  return {
    date: today,
    used,
    remaining,
    limit: MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
    isLimitReached: used >= MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
    isUnlimited: false,
    requiresAuth: false,
  };
}

/**
 * Records a completed (or consumed) round for a signed-in non-key user.
 * Deduplicated by `roundToken` so completion + clicking "Next Round"
 * for the same round never double-counts.
 */
export function recordInteractiveRoundCompleted(
  gameSlug: InteractiveGameSlug,
  roundToken?: string,
  options?: { skipPromoSplash?: boolean }
): InteractiveDailyUsage & { didIncrement: boolean; justReachedLimit: boolean } {
  const uid = getSignedInInteractiveUid();
  if (!uid) {
    return {
      ...getInteractiveGameDailyUsage(gameSlug),
      didIncrement: false,
      justReachedLimit: false,
    };
  }

  if (hasUnlimitedInteractiveAccess()) {
    return {
      ...getInteractiveGameDailyUsage(gameSlug),
      didIncrement: false,
      justReachedLimit: false,
    };
  }

  const store = readDailyRoundsStore(uid);
  const prevUsed = Math.max(0, Number(store.counts[gameSlug] || 0));
  const tokens = Array.isArray(store.recordedTokens[gameSlug])
    ? [...store.recordedTokens[gameSlug]!]
    : [];

  if (roundToken && tokens.includes(roundToken)) {
    const usage = getInteractiveGameDailyUsage(gameSlug);
    return { ...usage, didIncrement: false, justReachedLimit: false };
  }

  const nextUsed = prevUsed + 1;
  store.counts[gameSlug] = nextUsed;
  if (roundToken) {
    tokens.push(roundToken);
    store.recordedTokens[gameSlug] = tokens.slice(-24);
  }
  writeDailyRoundsStore(uid, store);
  dispatchLimitsUpdated(gameSlug);

  if (!options?.skipPromoSplash) {
    triggerFreeRoundPromoSplash(gameSlug, FREE_ROUND_PROMO_DURATION_MS);
  }

  const usage = getInteractiveGameDailyUsage(gameSlug);
  return {
    ...usage,
    didIncrement: true,
    justReachedLimit:
      prevUsed < MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY &&
      nextUsed >= MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
  };
}

/**
 * Called right before starting / advancing to a new round.
 * - Unauthenticated users are always denied (`false`).
 * - Signed-in Stream Key holders always pass (`true`).
 * - If `prevRoundToken` was active and not yet counted (e.g. player skipped mid-round),
 *   counts that round so skipping cannot bypass the 3-round daily limit.
 * - If the daily 3-round limit is now reached, signals immediate lock and returns `false`.
 */
export function tryConsumeOrCheckNextRound(
  gameSlug: InteractiveGameSlug,
  prevRoundToken?: string
): boolean {
  if (!hasRegisteredInteractiveAccount()) {
    return false;
  }

  if (hasUnlimitedInteractiveAccess()) {
    return true;
  }

  if (prevRoundToken) {
    recordInteractiveRoundCompleted(gameSlug, prevRoundToken, {
      skipPromoSplash: true,
    });
  }

  const usage = getInteractiveGameDailyUsage(gameSlug);
  if (usage.isLimitReached) {
    triggerImmediateLimitLock(gameSlug);
    return false;
  }

  return true;
}

export function useInteractiveDailyLimit(
  gameSlug: InteractiveGameSlug
): InteractiveDailyUsage & { lockImmediately: boolean } {
  const [usage, setUsage] = useState<InteractiveDailyUsage>(() =>
    getInteractiveGameDailyUsage(gameSlug)
  );
  const [lockImmediately, setLockImmediately] = useState<boolean>(() => {
    const initial = getInteractiveGameDailyUsage(gameSlug);
    return !initial.requiresAuth && initial.isLimitReached && !initial.isUnlimited;
  });

  useEffect(() => {
    const refresh = () => {
      const next = getInteractiveGameDailyUsage(gameSlug);
      setUsage(next);
      if (next.requiresAuth || next.isUnlimited || !next.isLimitReached) {
        setLockImmediately(false);
      }
    };

    const onLockNow = (e: Event) => {
      const detail = (e as CustomEvent<{ gameSlug?: InteractiveGameSlug }>).detail;
      if (!detail?.gameSlug || detail.gameSlug === gameSlug) {
        const next = getInteractiveGameDailyUsage(gameSlug);
        setUsage(next);
        if (!next.requiresAuth && next.isLimitReached && !next.isUnlimited) {
          setLockImmediately(true);
        }
      }
    };

    refresh();
    window.addEventListener(LIMITS_UPDATED_EVENT, refresh);
    window.addEventListener(AUTH_SYNC_EVENT, refresh);
    window.addEventListener(SITE_AUTH_SYNC_EVENT, refresh);
    window.addEventListener(UNIFIED_AUTH_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener(LIMIT_LOCK_NOW_EVENT, onLockNow);

    return () => {
      window.removeEventListener(LIMITS_UPDATED_EVENT, refresh);
      window.removeEventListener(AUTH_SYNC_EVENT, refresh);
      window.removeEventListener(SITE_AUTH_SYNC_EVENT, refresh);
      window.removeEventListener(UNIFIED_AUTH_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener(LIMIT_LOCK_NOW_EVENT, onLockNow);
    };
  }, [gameSlug]);

  return { ...usage, lockImmediately };
}

export function useAllInteractiveDailyLimits(): Record<
  InteractiveGameSlug,
  InteractiveDailyUsage
> {
  const readAll = (): Record<InteractiveGameSlug, InteractiveDailyUsage> => ({
    wikirec: getInteractiveGameDailyUsage('wikirec'),
    wikicon: getInteractiveGameDailyUsage('wikicon'),
    squaredint: getInteractiveGameDailyUsage('squaredint'),
    lexi: getInteractiveGameDailyUsage('lexi'),
    destackint: getInteractiveGameDailyUsage('destackint'),
    crowdle: getInteractiveGameDailyUsage('crowdle'),
    mpsearchint: getInteractiveGameDailyUsage('mpsearchint'),
    inkstream: getInteractiveGameDailyUsage('inkstream'),
    mpwh: getInteractiveGameDailyUsage('mpwh'),
    wbr: getInteractiveGameDailyUsage('wbr'),
    tow: getInteractiveGameDailyUsage('tow'),
    grandwheelint: getInteractiveGameDailyUsage('grandwheelint'),
    feudint: getInteractiveGameDailyUsage('feudint'),
    pointlessint: getInteractiveGameDailyUsage('pointlessint'),
    flipgridint: getInteractiveGameDailyUsage('flipgridint'),
    introdrop: getInteractiveGameDailyUsage('introdrop'),
    multiworm: getInteractiveGameDailyUsage('multiworm'),
    quizcity: getInteractiveGameDailyUsage('quizcity'),
  });

  const [allUsage, setAllUsage] = useState<
    Record<InteractiveGameSlug, InteractiveDailyUsage>
  >(() => readAll());

  useEffect(() => {
    const refresh = () => setAllUsage(readAll());
    refresh();
    window.addEventListener(LIMITS_UPDATED_EVENT, refresh);
    window.addEventListener(AUTH_SYNC_EVENT, refresh);
    window.addEventListener(SITE_AUTH_SYNC_EVENT, refresh);
    window.addEventListener(UNIFIED_AUTH_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(LIMITS_UPDATED_EVENT, refresh);
      window.removeEventListener(AUTH_SYNC_EVENT, refresh);
      window.removeEventListener(SITE_AUTH_SYNC_EVENT, refresh);
      window.removeEventListener(UNIFIED_AUTH_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return allUsage;
}
