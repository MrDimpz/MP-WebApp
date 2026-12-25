import {
  collection,
  disableNetwork,
  enableNetwork,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { isTestAuthBypassActive } from '../../lib/test-auth-bypass';
import { getCleanDisplayName, type UnifiedPlayerUser } from '../../lib/unified-game-auth';
import { getCollabColor } from '../data/colorPalette';
import type { CollabEditionId } from '../utils/collabGenerator';

export type { CollabEditionId };

export interface CollabEditionStatus {
  activeEdition: CollabEditionId;
  v1Completed: boolean;
  v1CompletedAtMs: number | null;
  v1TotalWords: number;
  v1TotalWhiteCells: number;
  v1SolvedWhiteCells: number;
}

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
  edition?: CollabEditionId;
  v1Completed?: boolean;
  readOnly?: boolean;
  seats: CollabPlayerSeat[];
  cells: Record<string, CollabCellEntry>;
  chat: CollabChatMessage[];
}

export type PreviewRelaySnapshot = CollabServerSnapshot;

const VALID_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const BARE_CLUE_NUMBER_ONLY_RE = /^\s*#?\d{1,5}\s*(?:[ad]|across|down)\s*$/i;

export function isBareClueNumberMessage(text: string): boolean {
  return BARE_CLUE_NUMBER_ONLY_RE.test(text);
}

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
        new Promise<void>((resolve) => setTimeout(resolve, 4000)),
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
  payload: Record<string, unknown>,
  options?: { keepalive?: boolean }
): Promise<Response> {
  const body = JSON.stringify(payload);
  const keepalive = Boolean(options?.keepalive);
  const headers = await getCollabAuthHeaders(false);
  let res = await fetch(url, {
    method: 'POST',
    headers,
    credentials: 'same-origin',
    keepalive,
    body,
  });
  if (res.status === 401 && auth.currentUser && !auth.currentUser.isAnonymous) {
    const refreshedHeaders = await getCollabAuthHeaders(true);
    res = await fetch(url, {
      method: 'POST',
      headers: refreshedHeaders,
      credentials: 'same-origin',
      keepalive,
      body,
    });
  }
  return res;
}

/**
 * Fetch authoritative Edition 1 completion & active edition status.
 * Never reveals Edition 2 metadata while Edition 1 is still active.
 */
export async function fetchCollabEditionStatus(): Promise<CollabEditionStatus> {
  const fallback: CollabEditionStatus = {
    activeEdition: 'v1',
    v1Completed: false,
    v1CompletedAtMs: null,
    v1TotalWords: 4535,
    v1TotalWhiteCells: 22849,
    v1SolvedWhiteCells: 0,
  };
  try {
    const res = await fetch('/api/collab-crossword/status', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<CollabEditionStatus>;
    const v1Completed = Boolean(data.v1Completed);
    return {
      activeEdition: v1Completed ? 'v2' : 'v1',
      v1Completed,
      v1CompletedAtMs:
        v1Completed && typeof data.v1CompletedAtMs === 'number' ? data.v1CompletedAtMs : null,
      v1TotalWords: Number(data.v1TotalWords) || 4535,
      v1TotalWhiteCells: Number(data.v1TotalWhiteCells) || 22849,
      v1SolvedWhiteCells: Number(data.v1SolvedWhiteCells) || 0,
    };
  } catch {
    return fallback;
  }
}

/**
 * Fetch authoritative Colossal Co-Op state snapshot from the server
 * (backed by Hostinger MySQL on production, or server relay in local/preview).
 * Never uses Firestore.
 */
export async function fetchCollabState(
  edition?: CollabEditionId
): Promise<CollabServerSnapshot | null> {
  try {
    const qs = edition ? `?edition=${encodeURIComponent(edition)}` : '';
    const headers: Record<string, string> = {};
    if (edition === 'v2' && auth.currentUser && !auth.currentUser.isAnonymous) {
      try {
        const token = await auth.currentUser.getIdToken(false);
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // ignore token error
      }
    }
    const res = await fetch(`/api/collab-crossword/state${qs}`, {
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<CollabServerSnapshot>;
    return {
      edition: data.edition === 'v2' ? 'v2' : data.edition === 'v1' ? 'v1' : edition,
      v1Completed: Boolean(data.v1Completed),
      readOnly: Boolean(data.readOnly),
      seats: Array.isArray(data.seats) ? data.seats : [],
      cells: data.cells && typeof data.cells === 'object' ? data.cells : {},
      chat: Array.isArray(data.chat)
        ? data.chat.filter(
            (m) => m && typeof m.text === 'string' && !isBareClueNumberMessage(m.text)
          )
        : [],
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
  previousColorId?: string | null,
  edition?: CollabEditionId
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
      reason: 'TAKEN' | 'CHANGE_USED' | 'AUTH_REQUIRED' | 'EDITION_LOCKED' | 'EDITION_ARCHIVED' | 'ERROR';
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
      edition,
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
      reason?: 'TAKEN' | 'CHANGE_USED' | 'AUTH_REQUIRED' | 'EDITION_LOCKED' | 'EDITION_ARCHIVED' | 'ERROR';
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
      data.reason === 'AUTH_REQUIRED' ||
      data.reason === 'EDITION_LOCKED' ||
      data.reason === 'EDITION_ARCHIVED'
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
  colorId: string,
  edition?: CollabEditionId
): Promise<void> {
  if (!user) return;
  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) return;
  await postCollabApiWithRetry('/api/collab-crossword/release-color', {
    edition,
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
  wordsSolved: number,
  edition?: CollabEditionId
): Promise<void> {
  const palette = getCollabColor(colorId);
  if (!palette) return;

  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) return;

  const safeLetters = Math.max(0, Math.min(1000000, Math.floor(lettersPlaced)));
  const safeWords = Math.max(0, Math.min(100000, Math.floor(wordsSolved)));

  await postCollabApiWithRetry('/api/collab-crossword/seat-stats', {
    edition,
    userId: user.uid,
    colorId,
    displayName: sanitizeDisplayName(user),
    lettersPlaced: safeLetters,
    wordsSolved: safeWords,
  });
}

export interface CollabCellEditPayload {
  row: number;
  col: number;
  letter: string;
  wordId?: string | null;
}

export class CollabCellWriteError extends Error {
  status: number;
  reason: string;
  retryable: boolean;
  appliedPatch?: Record<string, CollabCellEntry | null>;

  constructor(
    message: string,
    status: number,
    reason: string,
    retryable: boolean,
    appliedPatch?: Record<string, CollabCellEntry | null>
  ) {
    super(message);
    this.name = 'CollabCellWriteError';
    this.status = status;
    this.reason = reason;
    this.retryable = retryable;
    this.appliedPatch = appliedPatch;
  }
}

/**
 * Persist one or more cell edits to Hostinger MySQL (or preview server relay)
 * and broadcast via Socket.IO. Returns the authoritative applied patch so the
 * posting client locks saved cells immediately without relying on Socket.IO bounce-back.
 */
export async function writeCollabSectorCells(
  _sectorIndex: number,
  edits: CollabCellEditPayload[],
  user: UnifiedPlayerUser,
  colorId: string,
  activeWordId?: string | null,
  edition?: CollabEditionId,
  options?: { keepalive?: boolean }
): Promise<{
  appliedPatch: Record<string, CollabCellEntry | null>;
  v1JustCompleted?: boolean;
}> {
  if (edits.length === 0) return { appliedPatch: {} };
  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) {
    throw new CollabCellWriteError(
      'Your sign-in session needs a quick refresh before letters can be saved.',
      401,
      'AUTH_REQUIRED',
      false
    );
  }

  const palette = getCollabColor(colorId);
  if (!palette) {
    throw new CollabCellWriteError('Invalid ink colour selected.', 400, 'INVALID_COLOR', false);
  }

  let res: Response;
  try {
    res = await postCollabApiWithRetry(
      '/api/collab-crossword/cells',
      {
        edition,
        userId: user.uid,
        displayName: sanitizeDisplayName(user),
        colorId,
        colorHex: palette.inkHex,
        activeWordId: activeWordId || null,
        edits,
      },
      options
    );
  } catch {
    throw new CollabCellWriteError(
      'Connection interrupted — retrying your letters automatically.',
      0,
      'NETWORK_ERROR',
      true
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    reason?: string;
    message?: string;
    appliedPatch?: Record<string, CollabCellEntry | null>;
    v1JustCompleted?: boolean;
  };

  if (!res.ok) {
    const reason = String(
      data.reason || (res.status === 401 ? 'AUTH_REQUIRED' : res.status >= 500 ? 'DB_RETRY' : 'ERROR')
    );
    const retryable =
      res.status === 408 ||
      res.status === 429 ||
      res.status >= 500 ||
      reason === 'DB_RETRY';
    throw new CollabCellWriteError(
      data.message || `Cell write failed (${res.status})`,
      res.status,
      reason,
      retryable,
      data.appliedPatch && typeof data.appliedPatch === 'object' ? data.appliedPatch : undefined
    );
  }

  return {
    appliedPatch:
      data.appliedPatch && typeof data.appliedPatch === 'object' ? data.appliedPatch : {},
    v1JustCompleted: Boolean(data.v1JustCompleted),
  };
}

/**
 * Post a real-time persistent chat message visible across both Full Atlas and Stream modes.
 */
export async function sendCollabChatMessage(
  user: UnifiedPlayerUser,
  colorId: string,
  text: string,
  edition?: CollabEditionId
): Promise<{ ok: true } | { ok: false; authRequired?: boolean; message: string }> {
  const cleanText = text.trim().slice(0, 400);
  if (!cleanText) {
    return { ok: false, message: 'Message cannot be empty.' };
  }
  if (isBareClueNumberMessage(cleanText)) {
    return {
      ok: false,
      message: "Add a short message with the clue number (e.g. 'Check 42A').",
    };
  }
  await waitForFirebaseAuthReady();
  if (!hasVerifiedFirebaseAuth(user) && !shouldUsePreviewRelay(user)) {
    return { ok: false, authRequired: true, message: 'Sign in required to send messages.' };
  }

  const palette = getCollabColor(colorId);
  const res = await postCollabApiWithRetry('/api/collab-crossword/chat', {
    edition,
    userId: user.uid,
    displayName: sanitizeDisplayName(user),
    avatarUrl: sanitizeAvatarUrl(user.photoURL),
    colorId: palette ? palette.id : '',
    colorHex: palette ? palette.inkHex : '#6D28D9',
    text: cleanText,
  });
  if (res.ok) {
    return { ok: true };
  }
  const data = (await res.json().catch(() => ({}))) as { reason?: string; message?: string };
  if (res.status === 401 || data.reason === 'AUTH_REQUIRED') {
    return {
      ok: false,
      authRequired: true,
      message: data.message || 'Sign in required to send messages.',
    };
  }
  return {
    ok: false,
    message: data.message || 'Message could not be sent right now.',
  };
}

/**
 * Admin-only utility to reset all placed letters on a specific edition board.
 */
export async function adminResetCollabBoard(edition?: CollabEditionId): Promise<void> {
  await waitForFirebaseAuthReady();
  const res = await postCollabApiWithRetry('/api/collab-crossword/admin-reset', { edition });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message || `Board reset failed (${res.status})`);
  }
}

/**
 * Admin-only utility to toggle/manage Volume 1 Archive -> Edition 2 Live transition.
 */
export async function adminSetCollabEditionStatus(v1Completed: boolean): Promise<{
  ok: boolean;
  status?: CollabEditionStatus;
  message: string;
}> {
  await waitForFirebaseAuthReady();
  try {
    const res = await postCollabApiWithRetry('/api/collab-crossword/admin-edition-status', {
      v1Completed,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      status?: CollabEditionStatus;
      message?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message: data.message || `Failed to update edition status (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      status: data.status,
      message: v1Completed
        ? 'Volume 1 moved to Archive and Edition 2 (10,173 clues) is now LIVE!'
        : 'Reverted to Volume 1 as the active board (Edition 2 hidden again).',
    };
  } catch {
    return {
      ok: false,
      message: 'Could not reach the server to update edition status.',
    };
  }
}

function parseFirestoreMillis(raw: unknown, fallback: number): number {
  if (raw instanceof Timestamp) return raw.toMillis();
  if (
    raw &&
    typeof raw === 'object' &&
    'toMillis' in raw &&
    typeof (raw as { toMillis?: () => number }).toMillis === 'function'
  ) {
    return (raw as { toMillis: () => number }).toMillis();
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  return fallback;
}

/**
 * Admin-only one-time recovery: temporarily enables Firestore reads (zero Firestore writes),
 * loads previous Colossal Co-Op player seats, solved/placed letters, and chat history from
 * Firestore, re-disables Firestore network immediately, and imports everything into
 * Hostinger MySQL (or preview server state) while broadcasting live to all connected players.
 */
export async function adminRestoreCollabFromFirestore(
  edition: CollabEditionId = 'v1'
): Promise<{
  ok: boolean;
  imported: { seats: number; cells: number; chat: number };
  state?: CollabServerSnapshot;
  message: string;
}> {
  await waitForFirebaseAuthReady();

  const seats: CollabPlayerSeat[] = [];
  const cells: Record<string, CollabCellEntry & { updatedAtMs?: number }> = {};
  const chat: CollabChatMessage[] = [];
  const now = Date.now();

  try {
    await enableNetwork(db).catch(() => {});

    const [playersSnap, sectorsSnap, chatSnap] = await Promise.all([
      getDocs(query(collection(db, 'collabCrosswordPlayers'), limit(64))),
      getDocs(query(collection(db, 'collabCrosswordSectors'), limit(48))),
      getDocs(
        query(collection(db, 'collabCrosswordChat'), orderBy('createdAt', 'desc'), limit(150))
      ),
    ]);

    playersSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.userId !== 'string') return;
      const colorId = typeof d.colorId === 'string' && d.colorId.trim() ? d.colorId.trim() : docSnap.id;
      const palette = getCollabColor(colorId);
      seats.push({
        colorId,
        colorHex: typeof d.colorHex === 'string' && d.colorHex ? d.colorHex : palette?.inkHex || '#1F2937',
        userId: d.userId,
        displayName: typeof d.displayName === 'string' ? d.displayName : 'Player',
        avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : '',
        lettersPlaced: typeof d.lettersPlaced === 'number' ? d.lettersPlaced : 0,
        wordsSolved: typeof d.wordsSolved === 'number' ? d.wordsSolved : 0,
        colorChanged: Boolean(d.colorChanged),
        lastActiveMs: parseFirestoreMillis(d.lastActiveAt, now),
        createdAtMs: parseFirestoreMillis(d.createdAt, now),
      });
    });

    const CELL_KEY_RE = /^r(\d+)_c(\d+)$/;
    sectorsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const updatedAtMs = parseFirestoreMillis(d?.updatedAt, now);
      const rawCells =
        d?.cells && typeof d.cells === 'object' ? (d.cells as Record<string, unknown>) : {};
      for (const [sectorKey, rawVal] of Object.entries(rawCells)) {
        const m = CELL_KEY_RE.exec(sectorKey);
        if (!m || typeof rawVal !== 'string' || !rawVal.trim()) continue;
        const parts = rawVal.split('|');
        const letter = (parts[0] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
        if (!letter) continue;
        const colorId = parts[1] || 'c01';
        const userId = parts[2] || 'recovered';
        const displayName = parts[3] || 'Player';
        const palette = getCollabColor(colorId);
        cells[`${Number(m[1])},${Number(m[2])}`] = {
          letter,
          colorId,
          colorHex: palette?.inkHex || '#1F2937',
          userId,
          displayName,
          updatedAtMs,
        };
      }
    });

    chatSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.text !== 'string' || !d.text.trim()) return;
      chat.push({
        messageId: typeof d.messageId === 'string' && d.messageId ? d.messageId : docSnap.id,
        userId: typeof d.userId === 'string' ? d.userId : '',
        displayName: typeof d.displayName === 'string' ? d.displayName : 'Player',
        avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : '',
        colorId: typeof d.colorId === 'string' ? d.colorId : '',
        colorHex: typeof d.colorHex === 'string' ? d.colorHex : '#6D28D9',
        text: d.text,
        createdAtMs: parseFirestoreMillis(d.createdAt, now),
      });
    });
    chat.reverse();
  } catch (err) {
    return {
      ok: false,
      imported: { seats: 0, cells: 0, chat: 0 },
      message:
        err instanceof Error
          ? `Could not read Firestore backup: ${err.message}`
          : 'Could not read Firestore backup right now.',
    };
  } finally {
    await disableNetwork(db).catch(() => {});
  }

  const totalCells = Object.keys(cells).length;
  if (seats.length === 0 && totalCells === 0 && chat.length === 0) {
    return {
      ok: true,
      imported: { seats: 0, cells: 0, chat: 0 },
      message: 'No previous Colossal Co-Op progress was found in Firestore.',
    };
  }

  try {
    const res = await postCollabApiWithRetry('/api/collab-crossword/admin-import', {
      edition,
      seats,
      cells,
      chat,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      imported?: { seats: number; cells: number; chat: number };
      state?: CollabServerSnapshot;
      message?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        imported: { seats: 0, cells: 0, chat: 0 },
        message: data.message || `Import failed (HTTP ${res.status}).`,
      };
    }
    const imp = data.imported || { seats: seats.length, cells: totalCells, chat: chat.length };
    return {
      ok: true,
      imported: imp,
      state: data.state,
      message: `Restored ${imp.seats} players, ${imp.cells.toLocaleString()} letters, and ${imp.chat} chat messages into your Hostinger database!`,
    };
  } catch {
    return {
      ok: false,
      imported: { seats: 0, cells: 0, chat: 0 },
      message: 'Could not reach the server to save restored progress. Please try again.',
    };
  }
}

/**
 * Admin-only utility to restore a previously downloaded Colossal Co-Op JSON backup
 * (seats, placed letters, and chat messages) into Hostinger MySQL / server state.
 */
export async function adminImportCollabBackup(backup: {
  edition?: CollabEditionId;
  seats?: unknown[];
  cells?: Record<string, unknown>;
  chat?: unknown[];
}): Promise<{
  ok: boolean;
  imported: { seats: number; cells: number; chat: number };
  state?: CollabServerSnapshot;
  message: string;
}> {
  await waitForFirebaseAuthReady();
  const seats = Array.isArray(backup?.seats) ? backup.seats : [];
  const cells =
    backup?.cells && typeof backup.cells === 'object' && !Array.isArray(backup.cells)
      ? backup.cells
      : {};
  const chat = Array.isArray(backup?.chat) ? backup.chat : [];
  const edition: CollabEditionId = backup?.edition === 'v2' ? 'v2' : 'v1';

  if (seats.length === 0 && Object.keys(cells).length === 0 && chat.length === 0) {
    return {
      ok: false,
      imported: { seats: 0, cells: 0, chat: 0 },
      message: 'That backup file did not contain any Colossal Co-Op seats, letters, or chat.',
    };
  }

  try {
    const res = await postCollabApiWithRetry('/api/collab-crossword/admin-import', {
      edition,
      seats,
      cells,
      chat,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      imported?: { seats: number; cells: number; chat: number };
      state?: CollabServerSnapshot;
      message?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        imported: { seats: 0, cells: 0, chat: 0 },
        message: data.message || `Restore failed (HTTP ${res.status}).`,
      };
    }
    const imp = data.imported || {
      seats: seats.length,
      cells: Object.keys(cells).length,
      chat: chat.length,
    };
    return {
      ok: true,
      imported: imp,
      state: data.state,
      message: `Restored ${imp.seats} players, ${imp.cells.toLocaleString()} letters, and ${imp.chat} chat messages into ${edition === 'v2' ? 'Edition 2' : 'Volume 1'}!`,
    };
  } catch {
    return {
      ok: false,
      imported: { seats: 0, cells: 0, chat: 0 },
      message: 'Could not reach the server to restore the backup right now.',
    };
  }
}
