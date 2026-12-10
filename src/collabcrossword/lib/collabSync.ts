import { auth } from '../../firebase';
import { isTestAuthBypassActive } from '../../lib/test-auth-bypass';
import { getCleanDisplayName, type UnifiedPlayerUser } from '../../lib/unified-game-auth';
import { getCollabColor } from '../data/colorPalette';

export interface CollabPlayerSeat {
  colorId: string;
  colorHex: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  lettersPlaced: number;
  wordsSolved: number;
  colorChanged?: boolean;
  lastActiveMs: number;
  createdAtMs: number;
}

export interface CollabCellEntry {
  letter: string;
  colorId: string;
  colorHex: string;
  userId: string;
  displayName: string;
}

export interface CollabChatMessage {
  messageId: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  colorId: string;
  colorHex: string;
  text: string;
  createdAtMs: number;
}

export interface CollabServerSnapshot {
  seats: CollabPlayerSeat[];
  cells: Record<string, CollabCellEntry>;
  chat: CollabChatMessage[];
}

export type PreviewRelaySnapshot = CollabServerSnapshot;

const VALID_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Wait for Firebase Auth to finish restoring any persisted user session before
 * checking `auth.currentUser` or minting ID tokens. Prevents race conditions
 * where `useUnifiedAuth` hydrates from localStorage before `auth.currentUser` settles.
 */
async function waitForFirebaseAuthReady(): Promise<void> {
  if (auth.currentUser && !auth.currentUser.isAnonymous) return;
  try {
    if (typeof auth.authStateReady === 'function') {
      await Promise.race([
        auth.authStateReady(),
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
    }
  } catch {
    // Ignore auth readiness timeout
  }
}

/**
 * True only when the current browser session has a live, non-anonymous Firebase Auth
 * token matching `user.uid`.
 */
export function hasVerifiedFirebaseAuth(user: UnifiedPlayerUser | null | undefined): boolean {
  if (!user || !user.uid || !VALID_UID_RE.test(user.uid)) return false;
  const fbUser = auth.currentUser;
  return Boolean(fbUser && !fbUser.isAnonymous && fbUser.uid === user.uid);
}

/**
 * True in local dev / AI Studio preview when the automatic test-auth bypass is active
 * and no Firebase Auth session is signed in.
 */
export function shouldUsePreviewRelay(user: UnifiedPlayerUser | null | undefined): boolean {
  return Boolean(user && !hasVerifiedFirebaseAuth(user) && isTestAuthBypassActive());
}

function sanitizeAvatarUrl(url?: string | null): string {
  const s = String(url || '').trim().slice(0, 512);
  if (!s) return '';
  if (s.startsWith('https://') && !s.includes(' ')) return s;
  if (/^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/.test(s)) return s;
  return '';
}

function sanitizeDisplayName(user: UnifiedPlayerUser): string {
  const clean = getCleanDisplayName(user).replace(/\|/g, '').trim().slice(0, 60);
  return clean || 'Player';
}

async function getCollabAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  await waitForFirebaseAuthReady();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const fbUser = auth.currentUser;
  if (fbUser && !fbUser.isAnonymous) {
    try {
      const token = await fbUser.getIdToken(forceRefresh);
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // ignore token error
    }
  }
  return headers;
}

async function postCollabApiWithRetry(
  url: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const body = JSON.stringify(payload);
  const headers = await getCollabAuthHeaders(false);
  let res = await fetch(url, {
    method: 'POST',
    headers,
    credentials: 'same-origin',
    body,
  });
  if (res.status === 401 && auth.currentUser && !auth.currentUser.isAnonymous) {
    const refreshedHeaders = await getCollabAuthHeaders(true);
    res = await fetch(url, {
      method: 'POST',
      headers: refreshedHeaders,
      credentials: 'same-origin',
      body,
    });
  }
  return res;
}

/**
 * Fetch authoritative Colossal Co-Op state snapshot from the server
 * (backed by Hostinger MySQL on production, or server relay in local/preview).
 * Never uses Firestore.
 */
export async function fetchCollabState(): Promise<CollabServerSnapshot | null> {
  try {
    const res = await fetch('/api/collab-crossword/state', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<CollabServerSnapshot>;
    return {
      seats: Array.isArray(data.seats) ? data.seats : [],
      cells: data.cells && typeof data.cells === 'object' ? data.cells : {},
      chat: Array.isArray(data.chat) ? data.chat : [],
    };
  } catch {
    return null;
  }
}

export const fetchPreviewRelayState = fetchCollabState;

/**
 * Atomically claim an exclusive palette colour (c01..c48) or perform a one-time colour change
 * that recolours all of the player's existing answers on the board.
 * Always backed by Hostinger MySQL / server API (never Firestore).
 */
export async function claimCollabColorSeat(
  user: UnifiedPlayerUser,
  targetColorId: string,
  previousColorId?: string | null
): Promise<
  | {
      ok: true;
      seat: CollabPlayerSeat;
      changedColor: boolean;
      recoloredCellsCount: number;
      recoloredPatch: Record<string, CollabCellEntry>;
    }
  | {
      ok: false;
      reason: 'TAKEN' | 'CHANGE_USED' | 'AUTH_REQUIRED' | 'ERROR';
      message: string;
    }
> {
  const palette = getCollabColor(targetColorId);
  if (!palette) {
    return { ok: false, reason: 'ERROR', message: 'Invalid colour selection.' };
  }

  await waitForFirebaseAuthReady();

  const isVerified = hasVerifiedFirebaseAuth(user);
  const isPreview = shouldUsePreviewRelay(user);

  if (!isVerified && !isPreview) {
    return {
      ok: false,
      reason: 'AUTH_REQUIRED',
      message: 'Please sign in to your account to claim an ink colour and play.',
    };
  }

  const displayName = sanitizeDisplayName(user);
  const avatarUrl = sanitizeAvatarUrl(user.photoURL);

  try {
    const res = await postCollabApiWithRetry('/api/collab-crossword/claim-color', {
      userId: user.uid,
      displayName,
      avatarUrl,
      colorId: targetColorId,
      colorHex: palette.inkHex,
      darkHex: palette.darkHex,
      previousColorId: previousColorId || '',
    });
    let data: {
      ok?: boolean;
      seat?: CollabPlayerSeat;
      changedColor?: boolean;
      recoloredCellsCount?: number;
      recoloredPatch?: Record<string, CollabCellEntry>;
      reason?: 'TAKEN' | 'CHANGE_USED' | 'AUTH_REQUIRED' | 'ERROR';
      message?: string;
    } = {};
    try {
      data = (await res.json()) as typeof data;
    } catch {
      data = {};
    }
    if (res.ok && data.ok && data.seat) {
      return {
        ok: true,
        seat: data.seat,
        changedColor: Boolean(data.changedColor),
        recoloredCellsCount: Number(data.recoloredCellsCount) || 0,
        recoloredPatch:
          data.recoloredPatch && typeof data.recoloredPatch === 'object'
            ? data.recoloredPatch
            : {},
      };
    }
    const mappedReason =
      data.reason === 'TAKEN' ||
      data.reason === 'CHANGE_USED' ||
      data.reason === 'AUTH_REQUIRED'
        ? data.reason
        : res.status === 401
        ? 'AUTH_REQUIRED'
        : 'ERROR';
    return {
      ok: false,
      reason: mappedReason,
      message:
        data.message ||
        (res.status === 401
          ? 'Please sign in again to claim your ink colour.'
          : 'Could not claim that ink colour. Please try again.'),
    };
  } catch {
    return {
      ok: false,
      reason: 'ERROR',
      message: 'Unable to reach the game server right now. Please try again.',
    };
  }
}

/**
 * Release the current user's colour seat so another player can claim it.
 */
export async function releaseCollabColorSeat(
  user: UnifiedPlayerUser | null | undefined,
  colorId: string
): Promise<void> {
  if (!user) return;
  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) return;
  await postCollabApiWithRetry('/api/collab-crossword/release-color', {
    userId: user.uid,
    colorId,
  });
}

/**
 * Update the player's seat contribution counters & heartbeat.
 */
export async function updateCollabSeatStats(
  user: UnifiedPlayerUser,
  colorId: string,
  lettersPlaced: number,
  wordsSolved: number
): Promise<void> {
  const palette = getCollabColor(colorId);
  if (!palette) return;

  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) return;

  const safeLetters = Math.max(0, Math.min(1000000, Math.floor(lettersPlaced)));
  const safeWords = Math.max(0, Math.min(100000, Math.floor(wordsSolved)));

  await postCollabApiWithRetry('/api/collab-crossword/seat-stats', {
    userId: user.uid,
    colorId,
    displayName: sanitizeDisplayName(user),
    lettersPlaced: safeLetters,
    wordsSolved: safeWords,
  });
}

/**
 * Persist one or more cell edits to Hostinger MySQL (or preview server relay)
 * and broadcast via Socket.IO.
 */
export async function writeCollabSectorCells(
  _sectorIndex: number,
  edits: Array<{ row: number; col: number; letter: string }>,
  user: UnifiedPlayerUser,
  colorId: string,
  activeWordId?: string | null
): Promise<void> {
  if (edits.length === 0) return;
  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) return;

  const palette = getCollabColor(colorId);
  if (!palette) return;

  const res = await postCollabApiWithRetry('/api/collab-crossword/cells', {
    userId: user.uid,
    displayName: sanitizeDisplayName(user),
    colorId,
    colorHex: palette.inkHex,
    activeWordId: activeWordId || null,
    edits,
  });
  if (!res.ok) {
    throw new Error(`Cell write failed (${res.status})`);
  }
}

/**
 * Post a real-time persistent chat message visible across both Full Atlas and Stream modes.
 */
export async function sendCollabChatMessage(
  user: UnifiedPlayerUser,
  colorId: string,
  text: string
): Promise<boolean> {
  const cleanText = text.trim().slice(0, 400);
  if (!cleanText) return false;
  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) return false;

  const palette = getCollabColor(colorId);
  const res = await postCollabApiWithRetry('/api/collab-crossword/chat', {
    userId: user.uid,
    displayName: sanitizeDisplayName(user),
    avatarUrl: sanitizeAvatarUrl(user.photoURL),
    colorId: palette ? palette.id : '',
    colorHex: palette ? palette.inkHex : '#6D28D9',
    text: cleanText,
  });
  return res.ok;
}

/**
 * Admin-only utility to reset the entire collaborative board in Hostinger MySQL / server relay.
 */
export async function adminResetCollabBoard(): Promise<void> {
  await waitForFirebaseAuthReady();
  const res = await postCollabApiWithRetry('/api/collab-crossword/admin-reset', {});
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message || `Board reset failed (${res.status})`);
  }
}
