import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { isTestAuthBypassActive } from '../../lib/test-auth-bypass';
import { getCleanDisplayName, type UnifiedPlayerUser } from '../../lib/unified-game-auth';
import { getCollabColor } from '../data/colorPalette';

export enum CollabOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: CollabOperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleCollabFirestoreError(
  error: unknown,
  operationType: CollabOperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface CollabPlayerSeat {
  colorId: string;
  colorHex: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  lettersPlaced: number;
  wordsSolved: number;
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

export interface PreviewRelaySnapshot {
  seats: CollabPlayerSeat[];
  cells: Record<string, CollabCellEntry>;
  chat: CollabChatMessage[];
}

const PLAYERS_COLLECTION = 'collabCrosswordPlayers';
const SECTORS_COLLECTION = 'collabCrosswordSectors';
const CHAT_COLLECTION = 'collabCrosswordChat';
const VALID_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * True only when the current browser session has a live, non-anonymous Firebase Auth
 * token matching `user.uid` (required by hardened Firestore security rules).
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

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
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

export function makeSectorDocId(sectorId: number): string {
  return `s${Math.max(0, Math.min(35, Math.floor(sectorId)))}`;
}

export function makeSectorCellKey(row: number, col: number): string {
  return `r${row}_c${col}`;
}

export function parseSectorCellKey(key: string): { row: number; col: number } | null {
  const m = /^r(\d+)_c(\d+)$/.exec(key);
  if (!m) return null;
  return { row: Number(m[1]), col: Number(m[2]) };
}

export function encodeCollabCell(
  letter: string,
  colorId: string,
  userId: string,
  displayName: string
): string {
  const ch = letter.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
  if (!ch) return '';
  const safeName = displayName.replace(/\|/g, '').trim().slice(0, 32) || 'Player';
  return `${ch}|${colorId}|${userId}|${safeName}`;
}

export function decodeCollabCell(raw: unknown): CollabCellEntry | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const parts = raw.split('|');
  const letter = (parts[0] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
  if (!letter) return null;
  const colorId = parts[1] || 'c01';
  const userId = parts[2] || '';
  const displayName = parts[3] || 'Player';
  const palette = getCollabColor(colorId);
  return {
    letter,
    colorId,
    colorHex: palette?.inkHex || '#1F2937',
    userId,
    displayName,
  };
}

/**
 * Fetch dev/preview relay state when running under the test-auth preview bypass.
 * Returns null on production hosts.
 */
export async function fetchPreviewRelayState(): Promise<PreviewRelaySnapshot | null> {
  if (!isTestAuthBypassActive()) return null;
  try {
    const res = await fetch('/api/collab-crossword/state', { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<PreviewRelaySnapshot>;
    return {
      seats: Array.isArray(data.seats) ? data.seats : [],
      cells: data.cells && typeof data.cells === 'object' ? data.cells : {},
      chat: Array.isArray(data.chat) ? data.chat : [],
    };
  } catch {
    return null;
  }
}

/**
 * Subscribe in real time to all claimed player seats (max 30).
 */
export function subscribeCollabPlayers(
  onUpdate: (seats: CollabPlayerSeat[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colRef = collection(db, PLAYERS_COLLECTION);
  return onSnapshot(
    colRef,
    (snap) => {
      const list: CollabPlayerSeat[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d || typeof d.userId !== 'string' || typeof d.colorId !== 'string') return;
        list.push({
          colorId: d.colorId,
          colorHex: typeof d.colorHex === 'string' ? d.colorHex : '#1F2937',
          userId: d.userId,
          displayName: typeof d.displayName === 'string' ? d.displayName : 'Player',
          avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : '',
          lettersPlaced: typeof d.lettersPlaced === 'number' ? d.lettersPlaced : 0,
          wordsSolved: typeof d.wordsSolved === 'number' ? d.wordsSolved : 0,
          lastActiveMs: tsToMs(d.lastActiveAt),
          createdAtMs: tsToMs(d.createdAt),
        });
      });
      list.sort((a, b) => a.colorId.localeCompare(b.colorId));
      onUpdate(list);
    },
    (error) => {
      try {
        handleCollabFirestoreError(error, CollabOperationType.LIST, PLAYERS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

/**
 * Subscribe in real time to all 36 sharded board sectors.
 * Emits incremental sector updates so the React board updates cleanly without lag.
 */
export function subscribeCollabSectors(
  onUpdate: (sectorCellsByKey: Record<string, CollabCellEntry>) => void,
  onError?: (err: Error) => void
): () => void {
  const colRef = collection(db, SECTORS_COLLECTION);
  const sectorCache = new Map<string, Record<string, CollabCellEntry>>();

  const emitMerged = () => {
    const merged: Record<string, CollabCellEntry> = {};
    for (const sectorMap of sectorCache.values()) {
      for (const [k, v] of Object.entries(sectorMap)) {
        merged[k] = v;
      }
    }
    onUpdate(merged);
  };

  return onSnapshot(
    colRef,
    (snap) => {
      snap.docChanges().forEach((change) => {
        const docId = change.doc.id;
        if (change.type === 'removed') {
          sectorCache.delete(docId);
          return;
        }
        const d = change.doc.data();
        const rawCells = d?.cells && typeof d.cells === 'object' ? (d.cells as Record<string, unknown>) : {};
        const parsedSector: Record<string, CollabCellEntry> = {};
        for (const [cellKey, rawVal] of Object.entries(rawCells)) {
          const pos = parseSectorCellKey(cellKey);
          if (!pos) continue;
          const decoded = decodeCollabCell(rawVal);
          if (decoded) {
            parsedSector[`${pos.row},${pos.col}`] = decoded;
          }
        }
        sectorCache.set(docId, parsedSector);
      });
      emitMerged();
    },
    (error) => {
      try {
        handleCollabFirestoreError(error, CollabOperationType.LIST, SECTORS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

/**
 * Subscribe in real time to persistent collaborative chat messages (latest 150).
 */
export function subscribeCollabChat(
  onUpdate: (messages: CollabChatMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, CHAT_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CollabChatMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d || typeof d.text !== 'string') return;
        list.push({
          messageId: typeof d.messageId === 'string' ? d.messageId : docSnap.id,
          userId: typeof d.userId === 'string' ? d.userId : '',
          displayName: typeof d.displayName === 'string' ? d.displayName : 'Player',
          avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : '',
          colorId: typeof d.colorId === 'string' ? d.colorId : '',
          colorHex: typeof d.colorHex === 'string' ? d.colorHex : '#6D28D9',
          text: d.text,
          createdAtMs: tsToMs(d.createdAt),
        });
      });
      list.reverse();
      onUpdate(list);
    },
    (error) => {
      try {
        handleCollabFirestoreError(error, CollabOperationType.LIST, CHAT_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

/**
 * Atomically claim an exclusive palette color (c01..c30).
 * Uses Firestore transaction for Firebase-authenticated players and the preview server relay
 * when running under the dev/preview test-auth bypass.
 */
export async function claimCollabColorSeat(
  user: UnifiedPlayerUser,
  targetColorId: string,
  previousColorId?: string | null
): Promise<
  | { ok: true; seat: CollabPlayerSeat }
  | { ok: false; reason: 'TAKEN' | 'AUTH_REQUIRED' | 'ERROR'; message: string }
> {
  const palette = getCollabColor(targetColorId);
  if (!palette) {
    return { ok: false, reason: 'ERROR', message: 'Invalid color selection.' };
  }
  const displayName = sanitizeDisplayName(user);
  const avatarUrl = sanitizeAvatarUrl(user.photoURL);

  if (!hasVerifiedFirebaseAuth(user)) {
    if (shouldUsePreviewRelay(user)) {
      try {
        const res = await fetch('/api/collab-crossword/claim-color', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            userId: user.uid,
            displayName,
            avatarUrl,
            colorId: targetColorId,
            colorHex: palette.inkHex,
            previousColorId: previousColorId || '',
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          seat?: CollabPlayerSeat;
          reason?: 'TAKEN' | 'ERROR';
          message?: string;
        };
        if (res.ok && data.ok && data.seat) {
          return { ok: true, seat: data.seat };
        }
        return {
          ok: false,
          reason: data.reason === 'TAKEN' ? 'TAKEN' : 'ERROR',
          message: data.message || 'Could not claim that ink color.',
        };
      } catch {
        return {
          ok: false,
          reason: 'ERROR',
          message: 'Unable to reach the game server right now. Please try again.',
        };
      }
    }

    return {
      ok: false,
      reason: 'AUTH_REQUIRED',
      message: 'Please sign in to your account to claim an ink color and play.',
    };
  }

  const targetPath = `${PLAYERS_COLLECTION}/${targetColorId}`;

  try {
    const result = await runTransaction(db, async (tx) => {
      const targetRef = doc(db, PLAYERS_COLLECTION, targetColorId);
      const targetSnap = await tx.get(targetRef);

      if (targetSnap.exists() && targetSnap.data().userId !== user.uid) {
        return { takenBy: String(targetSnap.data().displayName || 'another player') } as const;
      }

      let carriedLetters = 0;
      let carriedWords = 0;

      if (previousColorId && previousColorId !== targetColorId) {
        const prevRef = doc(db, PLAYERS_COLLECTION, previousColorId);
        const prevSnap = await tx.get(prevRef);
        if (prevSnap.exists() && prevSnap.data().userId === user.uid) {
          carriedLetters = Math.max(0, Math.min(1000000, Math.floor(Number(prevSnap.data().lettersPlaced || 0))));
          carriedWords = Math.max(0, Math.min(100000, Math.floor(Number(prevSnap.data().wordsSolved || 0))));
          tx.delete(prevRef);
        }
      }

      if (targetSnap.exists() && targetSnap.data().userId === user.uid) {
        const existingData = targetSnap.data();
        carriedLetters = Math.max(
          carriedLetters,
          Math.max(0, Math.min(1000000, Math.floor(Number(existingData.lettersPlaced || 0))))
        );
        carriedWords = Math.max(
          carriedWords,
          Math.max(0, Math.min(100000, Math.floor(Number(existingData.wordsSolved || 0))))
        );
        tx.update(targetRef, {
          displayName,
          avatarUrl,
          colorHex: palette.inkHex,
          lettersPlaced: carriedLetters,
          wordsSolved: carriedWords,
          lastActiveAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(targetRef, {
          colorId: targetColorId,
          colorHex: palette.inkHex,
          userId: user.uid,
          displayName,
          avatarUrl,
          lettersPlaced: carriedLetters,
          wordsSolved: carriedWords,
          lastActiveAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return {
        takenBy: null,
        lettersPlaced: carriedLetters,
        wordsSolved: carriedWords,
      } as const;
    });

    if (result.takenBy) {
      return {
        ok: false,
        reason: 'TAKEN',
        message: `${palette.name} was just claimed by ${result.takenBy}. Please choose another color.`,
      };
    }

    const now = Date.now();
    return {
      ok: true,
      seat: {
        colorId: targetColorId,
        colorHex: palette.inkHex,
        userId: user.uid,
        displayName,
        avatarUrl,
        lettersPlaced: result.lettersPlaced ?? 0,
        wordsSolved: result.wordsSolved ?? 0,
        lastActiveMs: now,
        createdAtMs: now,
      },
    };
  } catch (error) {
    handleCollabFirestoreError(error, CollabOperationType.WRITE, targetPath);
  }
}

/**
 * Release the current user's color seat so another player can claim it.
 */
export async function releaseCollabColorSeat(
  user: UnifiedPlayerUser | null | undefined,
  colorId: string
): Promise<void> {
  if (!user) return;
  if (!hasVerifiedFirebaseAuth(user)) {
    if (shouldUsePreviewRelay(user)) {
      await fetch('/api/collab-crossword/release-color', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ userId: user.uid, colorId }),
      });
    }
    return;
  }

  const path = `${PLAYERS_COLLECTION}/${colorId}`;
  try {
    await deleteDoc(doc(db, PLAYERS_COLLECTION, colorId));
  } catch (error) {
    handleCollabFirestoreError(error, CollabOperationType.DELETE, path);
  }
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

  const safeLetters = Math.max(0, Math.min(1000000, Math.floor(lettersPlaced)));
  const safeWords = Math.max(0, Math.min(100000, Math.floor(wordsSolved)));

  if (!hasVerifiedFirebaseAuth(user)) {
    if (shouldUsePreviewRelay(user)) {
      await fetch('/api/collab-crossword/seat-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          userId: user.uid,
          colorId,
          displayName: sanitizeDisplayName(user),
          lettersPlaced: safeLetters,
          wordsSolved: safeWords,
        }),
      });
    }
    return;
  }

  const path = `${PLAYERS_COLLECTION}/${colorId}`;
  try {
    await updateDoc(doc(db, PLAYERS_COLLECTION, colorId), {
      displayName: sanitizeDisplayName(user),
      avatarUrl: sanitizeAvatarUrl(user.photoURL),
      colorHex: palette.inkHex,
      lettersPlaced: safeLetters,
      wordsSolved: safeWords,
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleCollabFirestoreError(error, CollabOperationType.UPDATE, path);
  }
}

/**
 * Atomically merge one or more cell edits into a sector document without clobbering
 * edits made by other players to neighboring cells in the same sector.
 */
export async function writeCollabSectorCells(
  sectorIndex: number,
  edits: Array<{ row: number; col: number; letter: string }>,
  user: UnifiedPlayerUser,
  colorId: string,
  activeWordId?: string | null
): Promise<void> {
  if (edits.length === 0) return;
  const displayName = sanitizeDisplayName(user);
  const palette = getCollabColor(colorId);

  if (!hasVerifiedFirebaseAuth(user)) {
    if (shouldUsePreviewRelay(user) && palette) {
      await fetch('/api/collab-crossword/cells', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          userId: user.uid,
          displayName,
          colorId,
          colorHex: palette.inkHex,
          activeWordId: activeWordId || null,
          edits,
        }),
      });
    }
    return;
  }

  const sectorId = makeSectorDocId(sectorIndex);
  const path = `${SECTORS_COLLECTION}/${sectorId}`;
  const cellsPatch: Record<string, string> = {};

  for (const edit of edits) {
    const key = makeSectorCellKey(edit.row, edit.col);
    cellsPatch[key] = encodeCollabCell(edit.letter, colorId, user.uid, displayName);
  }

  try {
    await setDoc(
      doc(db, SECTORS_COLLECTION, sectorId),
      {
        sectorId,
        cells: cellsPatch,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleCollabFirestoreError(error, CollabOperationType.WRITE, path);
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
  const palette = getCollabColor(colorId);

  if (!hasVerifiedFirebaseAuth(user)) {
    if (shouldUsePreviewRelay(user)) {
      const res = await fetch('/api/collab-crossword/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          userId: user.uid,
          displayName: sanitizeDisplayName(user),
          avatarUrl: sanitizeAvatarUrl(user.photoURL),
          colorId: palette ? palette.id : '',
          colorHex: palette ? palette.inkHex : '#6D28D9',
          text: cleanText,
        }),
      });
      return res.ok;
    }
    return false;
  }

  const messageId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `${CHAT_COLLECTION}/${messageId}`;

  try {
    await setDoc(doc(db, CHAT_COLLECTION, messageId), {
      messageId,
      userId: user.uid,
      displayName: sanitizeDisplayName(user),
      avatarUrl: sanitizeAvatarUrl(user.photoURL),
      colorId: palette ? palette.id : '',
      colorHex: palette ? palette.inkHex : '#6D28D9',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleCollabFirestoreError(error, CollabOperationType.CREATE, path);
  }
}

/**
 * Admin-only utility to clear a single sector or reset the entire collaborative board.
 */
export async function adminResetCollabBoard(): Promise<void> {
  if (!auth.currentUser || auth.currentUser.isAnonymous) return;
  for (let s = 0; s < 36; s++) {
    const sectorId = makeSectorDocId(s);
    const path = `${SECTORS_COLLECTION}/${sectorId}`;
    try {
      await deleteDoc(doc(db, SECTORS_COLLECTION, sectorId));
    } catch (error) {
      handleCollabFirestoreError(error, CollabOperationType.DELETE, path);
    }
  }
}
