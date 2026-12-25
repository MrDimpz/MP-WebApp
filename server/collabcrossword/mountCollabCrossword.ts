import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import type { RowDataPacket } from 'mysql2';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import { getMysqlPool, initMysqlDatabase, isMysqlConfigured } from '../mysql-db.ts';
import { isVerifiedAdminUser, verifyFirebaseBearerToken } from '../firebase-token.ts';
import {
  generateCollabCrossword,
  type CollabEditionId,
} from '../../src/collabcrossword/utils/collabGenerator.ts';

export interface LiveCollabPresence {
  socketId: string;
  edition: CollabEditionId;
  userId: string;
  displayName: string;
  avatarUrl: string;
  colorId: string;
  colorHex: string;
  darkHex: string;
  row: number;
  col: number;
  direction: 'across' | 'down';
  activeWordId: string | null;
  updatedAt: number;
}

export interface ClueLockDeniedPayload {
  wordId: string;
  lockedBy: {
    userId: string;
    displayName: string;
    colorId: string;
    colorHex: string;
  };
  fallbackRow?: number;
  fallbackCol?: number;
  fallbackDirection?: 'across' | 'down';
  fallbackWordId?: string | null;
}

export interface RelayCollabSeat {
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

export interface RelayCollabCell {
  letter: string;
  colorId: string;
  colorHex: string;
  userId: string;
  displayName: string;
  updatedAtMs: number;
}

export interface RelayCollabChatMessage {
  messageId: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  colorId: string;
  colorHex: string;
  text: string;
  createdAtMs: number;
}

interface PersistedRelayState {
  seats: Record<string, RelayCollabSeat>;
  cells: Record<string, RelayCollabCell>;
  chat: RelayCollabChatMessage[];
}

interface PersistedEditionMeta {
  activeEdition: CollabEditionId;
  v1Completed: boolean;
  v1CompletedAtMs: number | null;
  updatedAtMs: number;
}

export interface PublicEditionStatus {
  activeEdition: CollabEditionId;
  v1Completed: boolean;
  v1CompletedAtMs: number | null;
  v1TotalWords: number;
  v1TotalWhiteCells: number;
  v1SolvedWhiteCells: number;
}

const VALID_COLOR_ID_RE = /^c(0[1-9]|[1-3][0-9]|4[0-8])$/;
const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const AI_STUDIO_TEST_HOST_RE = /^ais-(dev|pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i;
const BARE_CLUE_NUMBER_ONLY_RE = /^\s*#?\d{1,5}\s*(?:[ad]|across|down)\s*$/i;
const BARE_CLUE_NUMBER_MYSQL_REGEX =
  '^#?[0-9]{1,5}[ ]*([AaDd]|[Aa][Cc][Rr][Oo][Ss][Ss]|[Dd][Oo][Ww][Nn])$';

function isBareClueNumberMessage(text: string): boolean {
  return BARE_CLUE_NUMBER_ONLY_RE.test(text);
}

const RELAY_BASE_DIR = path.resolve(process.cwd(), '.relay_data');
const RELAY_STATE_FILES: Record<CollabEditionId, string> = {
  v1: path.resolve(RELAY_BASE_DIR, 'collab_crossword_state.json'),
  v2: path.resolve(RELAY_BASE_DIR, 'collab_crossword_v2_state.json'),
};
const RELAY_META_FILE = path.resolve(RELAY_BASE_DIR, 'collab_crossword_meta.json');

interface EditionTableNames {
  seats: 'collab_crossword_seats' | 'collab_crossword_v2_seats';
  cells: 'collab_crossword_cells' | 'collab_crossword_v2_cells';
  chat: 'collab_crossword_chat' | 'collab_crossword_v2_chat';
}

function getEditionTables(edition: CollabEditionId): EditionTableNames {
  return edition === 'v2'
    ? {
        seats: 'collab_crossword_v2_seats',
        cells: 'collab_crossword_v2_cells',
        chat: 'collab_crossword_v2_chat',
      }
    : {
        seats: 'collab_crossword_seats',
        cells: 'collab_crossword_cells',
        chat: 'collab_crossword_chat',
      };
}

function roomForEdition(edition: CollabEditionId): string {
  return `edition:${edition}`;
}

interface EditionPuzzleLookup {
  solutionMap: Map<string, string>;
  cellWords: Map<string, string[]>;
  wordCells: Map<string, Array<{ key: string; letter: string }>>;
  totalWords: number;
  totalWhiteCells: number;
}

const cachedPuzzleLookups: Partial<Record<CollabEditionId, EditionPuzzleLookup>> = {};
let cachedV1TotalWords = 4535;
let cachedV1TotalWhiteCells = 22849;

function getEditionPuzzleLookup(edition: CollabEditionId): EditionPuzzleLookup {
  const existing = cachedPuzzleLookups[edition];
  if (existing) return existing;

  const puzzle = generateCollabCrossword(edition);
  const solutionMap = new Map<string, string>();
  const cellWords = new Map<string, string[]>();
  const wordCells = new Map<string, Array<{ key: string; letter: string }>>();

  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      const cell = puzzle.cells[r][c];
      if (!cell.solution) continue;
      const key = `${r},${c}`;
      solutionMap.set(key, cell.solution.toUpperCase());
      const ids: string[] = [];
      if (cell.acrossWordId) ids.push(cell.acrossWordId);
      if (cell.downWordId) ids.push(cell.downWordId);
      if (ids.length > 0) cellWords.set(key, ids);
    }
  }

  for (const w of puzzle.words) {
    const dr = w.direction === 'down' ? 1 : 0;
    const dc = w.direction === 'across' ? 1 : 0;
    const list: Array<{ key: string; letter: string }> = [];
    for (let i = 0; i < w.length; i++) {
      list.push({
        key: `${w.row + dr * i},${w.col + dc * i}`,
        letter: w.word[i].toUpperCase(),
      });
    }
    wordCells.set(w.id, list);
  }

  const lookup: EditionPuzzleLookup = {
    solutionMap,
    cellWords,
    wordCells,
    totalWords: puzzle.words.length,
    totalWhiteCells: solutionMap.size,
  };
  cachedPuzzleLookups[edition] = lookup;
  if (edition === 'v1') {
    cachedV1TotalWords = lookup.totalWords;
    cachedV1TotalWhiteCells = lookup.totalWhiteCells;
  }
  return lookup;
}

function getV1SolutionMap(): Map<string, string> {
  return getEditionPuzzleLookup('v1').solutionMap;
}

function isCellLockedBySolvedWord(
  edition: CollabEditionId,
  cellKey: string,
  cells: Record<string, RelayCollabCell>
): boolean {
  const current = cells[cellKey];
  if (!current || !current.letter) return false;
  const lookup = getEditionPuzzleLookup(edition);
  const expectedLetter = lookup.solutionMap.get(cellKey);
  if (!expectedLetter || current.letter.toUpperCase() !== expectedLetter) {
    return false;
  }
  const wordIds = lookup.cellWords.get(cellKey);
  if (!wordIds || wordIds.length === 0) return false;

  for (const wordId of wordIds) {
    const expectedCells = lookup.wordCells.get(wordId);
    if (!expectedCells || expectedCells.length === 0) continue;
    let allCorrect = true;
    for (let i = 0; i < expectedCells.length; i++) {
      const item = expectedCells[i];
      const placed = cells[item.key];
      if (!placed || placed.letter.toUpperCase() !== item.letter) {
        allCorrect = false;
        break;
      }
    }
    if (allCorrect) return true;
  }
  return false;
}

const TRANSIENT_MYSQL_CODES = new Set([
  'ECONNRESET',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'ETIMEDOUT',
  'EPIPE',
  'ECONNREFUSED',
  'ER_LOCK_DEADLOCK',
  'ER_LOCK_WAIT_TIMEOUT',
  'ER_QUERY_INTERRUPTED',
]);

function isTransientMysqlError(err: unknown): boolean {
  const errObj = err as { code?: string; errno?: number; message?: string } | null;
  const code = String(errObj?.code || '').toUpperCase();
  if (TRANSIENT_MYSQL_CODES.has(code)) return true;
  const msg = String(errObj?.message || '').toLowerCase();
  return (
    msg.includes('connection lost') ||
    msg.includes('closed state') ||
    msg.includes('deadlock') ||
    msg.includes('lock wait timeout') ||
    msg.includes('econnreset')
  );
}

function countV1SolvedWhiteCells(cells: Record<string, RelayCollabCell>): number {
  const placedKeys = Object.keys(cells);
  if (placedKeys.length === 0) return 0;
  const solutionMap = getV1SolutionMap();
  let solved = 0;
  for (const key of placedKeys) {
    const expected = solutionMap.get(key);
    if (expected && cells[key]?.letter?.toUpperCase() === expected) {
      solved++;
    }
  }
  return solved;
}

function extractHostname(rawHeader: string): string {
  const first = rawHeader.split(',')[0].trim().toLowerCase();
  if (!first) return '';
  return first.startsWith('[')
    ? first.slice(0, first.indexOf(']') + 1)
    : first.split(':')[0];
}

function isAllowedPreviewHostname(hostname: string): boolean {
  if (!hostname) return false;
  if (hostname === 'missingpiecepuzzles.fun' || hostname.endsWith('.missingpiecepuzzles.fun')) {
    return false;
  }
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
    return true;
  }
  return AI_STUDIO_TEST_HOST_RE.test(hostname);
}

function isPreviewRelayHost(req: express.Request): boolean {
  const candidates = [req.get('host'), req.get('x-forwarded-host')]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(extractHostname);
  if (candidates.length === 0) return false;
  return candidates.every(isAllowedPreviewHostname);
}

function sanitizeAvatarUrl(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().slice(0, 512) : '';
  if (!s) return '';
  if (s.startsWith('https://') && !s.includes(' ')) return s;
  if (/^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/.test(s)) return s;
  return '';
}

function sanitizeDisplayName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/\|/g, '').trim().slice(0, 60) : '';
  return s || 'Player';
}

function loadRelayState(edition: CollabEditionId): PersistedRelayState {
  const empty: PersistedRelayState = { seats: {}, cells: {}, chat: [] };
  const filePath = RELAY_STATE_FILES[edition];
  try {
    if (!filePath.startsWith(RELAY_BASE_DIR + path.sep)) return empty;
    if (!fs.existsSync(filePath)) return empty;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedRelayState>;
    return {
      seats: parsed && typeof parsed.seats === 'object' && parsed.seats ? parsed.seats : {},
      cells: parsed && typeof parsed.cells === 'object' && parsed.cells ? parsed.cells : {},
      chat: Array.isArray(parsed?.chat)
        ? parsed.chat
            .filter(
              (m) =>
                m &&
                typeof m.text === 'string' &&
                m.text.trim().length > 0 &&
                !isBareClueNumberMessage(m.text)
            )
            .slice(-150)
        : [],
    };
  } catch {
    return empty;
  }
}

function saveRelayState(edition: CollabEditionId, state: PersistedRelayState): void {
  const filePath = RELAY_STATE_FILES[edition];
  try {
    if (!filePath.startsWith(RELAY_BASE_DIR + path.sep)) return;
    if (!fs.existsSync(RELAY_BASE_DIR)) {
      fs.mkdirSync(RELAY_BASE_DIR, { recursive: true });
    }
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Non-fatal in ephemeral containers
  }
}

function loadEditionMeta(): PersistedEditionMeta {
  const fallback: PersistedEditionMeta = {
    activeEdition: 'v1',
    v1Completed: false,
    v1CompletedAtMs: null,
    updatedAtMs: Date.now(),
  };
  try {
    if (!RELAY_META_FILE.startsWith(RELAY_BASE_DIR + path.sep)) return fallback;
    if (!fs.existsSync(RELAY_META_FILE)) return fallback;
    const raw = fs.readFileSync(RELAY_META_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedEditionMeta>;
    const v1Completed = Boolean(parsed?.v1Completed);
    return {
      activeEdition: v1Completed ? 'v2' : 'v1',
      v1Completed,
      v1CompletedAtMs:
        v1Completed && Number.isFinite(Number(parsed?.v1CompletedAtMs))
          ? Math.floor(Number(parsed?.v1CompletedAtMs))
          : null,
      updatedAtMs:
        Number.isFinite(Number(parsed?.updatedAtMs)) && Number(parsed?.updatedAtMs) > 0
          ? Math.floor(Number(parsed?.updatedAtMs))
          : Date.now(),
    };
  } catch {
    return fallback;
  }
}

function saveEditionMeta(meta: PersistedEditionMeta): void {
  try {
    if (!RELAY_META_FILE.startsWith(RELAY_BASE_DIR + path.sep)) return;
    if (!fs.existsSync(RELAY_BASE_DIR)) {
      fs.mkdirSync(RELAY_BASE_DIR, { recursive: true });
    }
    const tmpPath = `${RELAY_META_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(meta), 'utf8');
    fs.renameSync(tmpPath, RELAY_META_FILE);
  } catch {
    // Non-fatal in ephemeral containers
  }
}

function sanitizePresencePayload(
  socketId: string,
  edition: CollabEditionId,
  raw: Record<string, unknown>
): LiveCollabPresence | null {
  const userId = String(raw.userId || '').trim().slice(0, 128);
  const displayName = sanitizeDisplayName(raw.displayName);
  const colorId = String(raw.colorId || '').trim();
  const colorHex = String(raw.colorHex || '').trim();
  const darkHex = String(raw.darkHex || colorHex).trim();
  if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex)) {
    return null;
  }

  const row = Number(raw.row);
  const col = Number(raw.col);
  const safeRow = Number.isFinite(row) ? Math.max(0, Math.min(400, Math.floor(row))) : 0;
  const safeCol = Number.isFinite(col) ? Math.max(0, Math.min(400, Math.floor(col))) : 0;
  const direction = raw.direction === 'down' ? 'down' : 'across';
  const activeWordId =
    typeof raw.activeWordId === 'string' ? raw.activeWordId.trim().slice(0, 32) : null;
  const avatarUrl = sanitizeAvatarUrl(raw.avatarUrl);

  return {
    socketId,
    edition,
    userId,
    displayName,
    avatarUrl,
    colorId,
    colorHex,
    darkHex: VALID_HEX_RE.test(darkHex) ? darkHex : colorHex,
    row: safeRow,
    col: safeCol,
    direction,
    activeWordId,
    updatedAt: Date.now(),
  };
}

export function mountCollabCrossword(app: express.Express, io: SocketIOServer) {
  const nsp = io.of('/collab-crossword');
  const activeSockets = new Map<string, LiveCollabPresence>();
  const socketEditions = new Map<string, CollabEditionId>();
  const editionStates: Record<CollabEditionId, PersistedRelayState> = {
    v1: loadRelayState('v1'),
    v2: loadRelayState('v2'),
  };
  const editionCellMeta: Record<CollabEditionId, { count: number; maxUpdatedAtMs: number }> = {
    v1: { count: Object.keys(editionStates.v1.cells).length, maxUpdatedAtMs: 0 },
    v2: { count: Object.keys(editionStates.v2.cells).length, maxUpdatedAtMs: 0 },
  };
  let editionMeta: PersistedEditionMeta = loadEditionMeta();
  let mysqlHydrated = false;
  let hydrationPromise: Promise<ReturnType<typeof getMysqlPool>> | null = null;
  const editionSyncPromises: Partial<Record<CollabEditionId, Promise<void>>> = {};

  async function resolveMysqlPool() {
    if (!isMysqlConfigured()) return null;
    let pool = getMysqlPool();
    if (!pool) {
      await initMysqlDatabase();
      pool = getMysqlPool();
    }
    return pool;
  }

  async function persistEditionMeta(pool: ReturnType<typeof getMysqlPool>) {
    if (pool) {
      await pool.execute(
        `INSERT INTO collab_crossword_meta
           (meta_key, active_edition, v1_completed, v1_completed_at_ms, updated_at_ms)
         VALUES ('primary', ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           active_edition = VALUES(active_edition),
           v1_completed = VALUES(v1_completed),
           v1_completed_at_ms = VALUES(v1_completed_at_ms),
           updated_at_ms = VALUES(updated_at_ms)`,
        [
          editionMeta.activeEdition,
          editionMeta.v1Completed ? 1 : 0,
          editionMeta.v1CompletedAtMs,
          editionMeta.updatedAtMs,
        ]
      );
    } else {
      saveEditionMeta(editionMeta);
    }
  }

  function buildPublicEditionStatus(includeSolvedCount = true): PublicEditionStatus {
    const v1Solved = editionMeta.v1Completed
      ? cachedV1TotalWhiteCells
      : includeSolvedCount
        ? countV1SolvedWhiteCells(editionStates.v1.cells)
        : 0;
    return {
      activeEdition: editionMeta.v1Completed ? 'v2' : 'v1',
      v1Completed: editionMeta.v1Completed,
      v1CompletedAtMs: editionMeta.v1CompletedAtMs,
      v1TotalWords: cachedV1TotalWords,
      v1TotalWhiteCells: cachedV1TotalWhiteCells,
      v1SolvedWhiteCells: v1Solved,
    };
  }

  async function checkAndPromoteV1Completion(pool: ReturnType<typeof getMysqlPool>): Promise<boolean> {
    if (editionMeta.v1Completed) return false;
    // Fast-path: Edition 1 cannot be complete until at least all white cells have a placed letter
    if (Object.keys(editionStates.v1.cells).length < cachedV1TotalWhiteCells) {
      return false;
    }
    const solutionMap = getV1SolutionMap();
    if (Object.keys(editionStates.v1.cells).length < solutionMap.size) {
      return false;
    }
    for (const [key, expected] of solutionMap.entries()) {
      const placed = editionStates.v1.cells[key];
      if (!placed || placed.letter.toUpperCase() !== expected) {
        return false;
      }
    }

    const now = Date.now();
    editionMeta = {
      activeEdition: 'v2',
      v1Completed: true,
      v1CompletedAtMs: now,
      updatedAtMs: now,
    };
    try {
      await persistEditionMeta(pool);
    } catch (err) {
      console.error('[CollabCrossword] Failed persisting V1 completion meta:', err);
    }
    const status = buildPublicEditionStatus(false);
    status.v1SolvedWhiteCells = cachedV1TotalWhiteCells;
    nsp.emit('collab:edition-status', status);
    nsp.emit('collab:v1-completed', status);
    console.log('[CollabCrossword] Edition 1 completed! Archived Vol. 1 and unlocked Edition 2.');
    return true;
  }

  async function hydrateEditionFromMysql(
    pool: NonNullable<ReturnType<typeof getMysqlPool>>,
    edition: CollabEditionId
  ) {
    const tables = getEditionTables(edition);
    const [seatRows] = await pool.query<RowDataPacket[]>(
      `SELECT color_id, color_hex, user_id, display_name, avatar_url, letters_placed, words_solved, color_changed, last_active_ms, created_at_ms
         FROM ${tables.seats}`
    );
    const [cellRows] = await pool.query<RowDataPacket[]>(
      `SELECT cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms
         FROM ${tables.cells}`
    );
    let chatRows: RowDataPacket[];
    try {
      const [filteredChatRows] = await pool.query<RowDataPacket[]>(
        `SELECT message_id, user_id, display_name, avatar_url, color_id, color_hex, text, created_at_ms
           FROM ${tables.chat}
          WHERE TRIM(text) NOT REGEXP ?
          ORDER BY created_at_ms DESC
          LIMIT 150`,
        [BARE_CLUE_NUMBER_MYSQL_REGEX]
      );
      chatRows = filteredChatRows;
    } catch {
      const [fallbackChatRows] = await pool.query<RowDataPacket[]>(
        `SELECT message_id, user_id, display_name, avatar_url, color_id, color_hex, text, created_at_ms
           FROM ${tables.chat}
          ORDER BY created_at_ms DESC
          LIMIT 500`
      );
      chatRows = fallbackChatRows;
    }

    const seats: Record<string, RelayCollabSeat> = {};
    for (const r of seatRows) {
      const cid = String(r.color_id || '');
      if (!cid) continue;
      seats[cid] = {
        colorId: cid,
        colorHex: String(r.color_hex || '#1F2937'),
        userId: String(r.user_id || ''),
        displayName: String(r.display_name || 'Player'),
        avatarUrl: String(r.avatar_url || ''),
        lettersPlaced: Number(r.letters_placed) || 0,
        wordsSolved: Number(r.words_solved) || 0,
        colorChanged: Boolean(r.color_changed),
        lastActiveMs: Number(r.last_active_ms) || Date.now(),
        createdAtMs: Number(r.created_at_ms) || Date.now(),
      };
    }

    let maxUpdatedAtMs = 0;
    const cells: Record<string, RelayCollabCell> = {};
    for (const r of cellRows) {
      const key = String(r.cell_key || '');
      const letter = String(r.letter || '').toUpperCase().slice(0, 1);
      if (!key || !letter) continue;
      const updatedAtMs = Number(r.updated_at_ms) || Date.now();
      if (updatedAtMs > maxUpdatedAtMs) maxUpdatedAtMs = updatedAtMs;
      cells[key] = {
        letter,
        colorId: String(r.color_id || 'c01'),
        colorHex: String(r.color_hex || '#1F2937'),
        userId: String(r.user_id || ''),
        displayName: String(r.display_name || 'Player'),
        updatedAtMs,
      };
    }

    const chat: RelayCollabChatMessage[] = chatRows
      .map((r) => ({
        messageId: String(r.message_id || ''),
        userId: String(r.user_id || ''),
        displayName: String(r.display_name || 'Player'),
        avatarUrl: String(r.avatar_url || ''),
        colorId: String(r.color_id || ''),
        colorHex: String(r.color_hex || '#6D28D9'),
        text: String(r.text || ''),
        createdAtMs: Number(r.created_at_ms) || Date.now(),
      }))
      .filter((m) => m.messageId && m.text && !isBareClueNumberMessage(m.text))
      .slice(0, 150)
      .reverse();

    editionStates[edition].seats = seats;
    editionStates[edition].cells = cells;
    editionStates[edition].chat = chat;
    editionCellMeta[edition] = {
      count: Object.keys(cells).length,
      maxUpdatedAtMs,
    };
  }

  async function ensureMysqlHydrated(): Promise<ReturnType<typeof getMysqlPool>> {
    const pool = await resolveMysqlPool();
    if (!pool) return null;
    if (mysqlHydrated) return pool;
    if (hydrationPromise) return hydrationPromise;

    hydrationPromise = (async () => {
      try {
        const [metaRows] = await pool.query<RowDataPacket[]>(
          `SELECT active_edition, v1_completed, v1_completed_at_ms, updated_at_ms
             FROM collab_crossword_meta
            WHERE meta_key = 'primary'
            LIMIT 1`
        );
        if (metaRows.length > 0) {
          const m = metaRows[0];
          const v1Completed = Boolean(m.v1_completed);
          editionMeta = {
            activeEdition: v1Completed ? 'v2' : 'v1',
            v1Completed,
            v1CompletedAtMs:
              v1Completed && m.v1_completed_at_ms != null ? Number(m.v1_completed_at_ms) : null,
            updatedAtMs: Number(m.updated_at_ms) || Date.now(),
          };
        }

        await hydrateEditionFromMysql(pool, 'v1');
        await hydrateEditionFromMysql(pool, 'v2');
        mysqlHydrated = true;
        await checkAndPromoteV1Completion(pool);
        return pool;
      } catch (err) {
        console.error('[CollabCrossword] Failed hydrating from MySQL:', err);
        return null;
      } finally {
        hydrationPromise = null;
      }
    })();

    return hydrationPromise;
  }

  /**
   * Fast O(1) freshness check against MySQL so multi-worker deployments or external
   * database updates never serve a stale in-memory cell cache on /state fetches.
   */
  async function syncEditionFromMysqlIfStale(
    pool: NonNullable<ReturnType<typeof getMysqlPool>>,
    edition: CollabEditionId
  ): Promise<void> {
    if (editionSyncPromises[edition]) {
      await editionSyncPromises[edition];
      return;
    }
    const tables = getEditionTables(edition);
    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt, COALESCE(MAX(updated_at_ms), 0) AS max_ts FROM ${tables.cells}`
      );
      const dbCount = Number(rows[0]?.cnt) || 0;
      const dbMaxTs = Number(rows[0]?.max_ts) || 0;
      const localMeta = editionCellMeta[edition];
      const localCount = Object.keys(editionStates[edition].cells).length;
      if (dbCount === localCount && dbMaxTs === localMeta.maxUpdatedAtMs) {
        return;
      }
      const syncTask = hydrateEditionFromMysql(pool, edition).finally(() => {
        delete editionSyncPromises[edition];
      });
      editionSyncPromises[edition] = syncTask;
      await syncTask;
    } catch (err) {
      console.error('[CollabCrossword] Freshness check failed:', err);
    }
  }

  function resolveRequestedEdition(raw: unknown): CollabEditionId {
    if (raw === 'v1' || raw === 'v2') return raw;
    return editionMeta.v1Completed ? 'v2' : 'v1';
  }

  async function isRequestFromAdmin(req: express.Request): Promise<boolean> {
    const verified = await verifyFirebaseBearerToken(req);
    if (isVerifiedAdminUser(verified)) return true;
    return false;
  }

  /**
   * Authorizes a collaborative crossword write request.
   * - Always verifies a supplied Firebase Bearer token and enforces uid match.
   * - On production hosts, requires Hostinger MySQL + verified Firebase Auth (returns 503 if MySQL is reconnecting).
   * - On local / AI Studio preview hosts where MySQL localhost isn't reachable, uses the server-side preview relay
   *   with verified Firebase Auth (or preview bypass uid when unauthenticated).
   */
  async function authorizeWriteRequest(
    req: express.Request,
    res: express.Response,
    claimedUserId: string,
    requestedEditionRaw: unknown
  ): Promise<{ ok: boolean; userId: string; useMysql: boolean; edition: CollabEditionId }> {
    const pool = await ensureMysqlHydrated();
    const preview = isPreviewRelayHost(req);
    const edition = resolveRequestedEdition(requestedEditionRaw);

    if (edition === 'v2' && !editionMeta.v1Completed) {
      res.status(403).json({
        ok: false,
        reason: 'EDITION_LOCKED',
        message: 'This board is not unlocked yet.',
      });
      return { ok: false, userId: '', useMysql: false, edition };
    }

    if (edition === 'v1' && editionMeta.v1Completed) {
      res.status(403).json({
        ok: false,
        reason: 'EDITION_ARCHIVED',
        message: 'Volume 1 is complete and permanently archived in read-only mode.',
      });
      return { ok: false, userId: '', useMysql: false, edition };
    }

    if (!pool && !preview) {
      res.status(503).json({
        ok: false,
        reason: 'ERROR',
        message: 'Hostinger database is temporarily reconnecting. Please try again in a moment.',
      });
      return { ok: false, userId: '', useMysql: false, edition };
    }

    const useMysql = Boolean(pool);
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      const verified = await verifyFirebaseBearerToken(req);
      if (verified && verified.uid) {
        if (claimedUserId && verified.uid !== claimedUserId) {
          res.status(403).json({ ok: false, reason: 'ERROR', message: 'Account mismatch.' });
          return { ok: false, userId: '', useMysql, edition };
        }
        return { ok: true, userId: verified.uid, useMysql, edition };
      }
      if (!preview) {
        res.status(401).json({
          ok: false,
          reason: 'AUTH_REQUIRED',
          message: 'Your session needs a quick refresh. Please try again or sign in.',
        });
        return { ok: false, userId: '', useMysql, edition };
      }
    }

    if (preview && VALID_UID_RE.test(claimedUserId)) {
      return { ok: true, userId: claimedUserId, useMysql, edition };
    }

    res.status(401).json({
      ok: false,
      reason: 'AUTH_REQUIRED',
      message: 'Sign in required to claim a colour and play Co-Op.',
    });
    return { ok: false, userId: '', useMysql, edition };
  }

  const listSortedSeats = (edition: CollabEditionId): RelayCollabSeat[] =>
    Object.values(editionStates[edition].seats).sort((a, b) => a.colorId.localeCompare(b.colorId));

  const buildDeduplicatedPresence = (edition: CollabEditionId): LiveCollabPresence[] => {
    const byUser = new Map<string, LiveCollabPresence>();
    for (const entry of activeSockets.values()) {
      if (entry.edition !== edition) continue;
      const prev = byUser.get(entry.userId);
      if (!prev || entry.updatedAt >= prev.updatedAt) {
        byUser.set(entry.userId, entry);
      }
    }
    return Array.from(byUser.values()).sort((a, b) => a.colorId.localeCompare(b.colorId));
  };

  const findClueOwner = (
    edition: CollabEditionId,
    wordId: string | null | undefined,
    excludeUserId?: string
  ): LiveCollabPresence | null => {
    if (!wordId) return null;
    for (const entry of buildDeduplicatedPresence(edition)) {
      if (excludeUserId && entry.userId === excludeUserId) continue;
      if (entry.activeWordId === wordId) return entry;
    }
    return null;
  };

  const broadcastPresence = (edition: CollabEditionId) => {
    nsp.to(roomForEdition(edition)).emit('presence:snapshot', {
      edition,
      players: buildDeduplicatedPresence(edition),
      serverTime: Date.now(),
    });
  };

  // Authoritative Edition 1 completion & active edition status (reveals no Edition 2 details while V1 is active)
  app.get('/api/collab-crossword/status', async (req, res) => {
    const pool = await ensureMysqlHydrated();
    await checkAndPromoteV1Completion(pool);
    const status = buildPublicEditionStatus(true);
    res.json({
      ...status,
      backend: pool ? 'mysql' : isPreviewRelayHost(req) ? 'preview' : 'mysql-reconnecting',
    });
  });

  // Lightweight HTTP summary for quick online count inspection
  app.get('/api/collab-crossword/presence', async (req, res) => {
    await ensureMysqlHydrated();
    const edition = resolveRequestedEdition(req.query.edition);
    if (edition === 'v2' && !editionMeta.v1Completed) {
      res.status(403).json({ ok: false, reason: 'EDITION_LOCKED' });
      return;
    }
    const players = buildDeduplicatedPresence(edition);
    res.json({
      edition,
      onlineCount: players.length,
      players: players.map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        colorId: p.colorId,
        colorHex: p.colorHex,
        activeWordId: p.activeWordId,
      })),
    });
  });

  // Authoritative Hostinger MySQL snapshot (or preview server relay when running in local/preview)
  app.get('/api/collab-crossword/state', async (req, res) => {
    const pool = await ensureMysqlHydrated();
    await checkAndPromoteV1Completion(pool);
    const edition = resolveRequestedEdition(req.query.edition);

    if (edition === 'v2' && !editionMeta.v1Completed) {
      const adminAllowed = await isRequestFromAdmin(req);
      if (!adminAllowed) {
        res.status(403).json({
          ok: false,
          reason: 'EDITION_LOCKED',
          message: 'This edition is not unlocked yet.',
        });
        return;
      }
    }

    if (pool) {
      await syncEditionFromMysqlIfStale(pool, edition);
    }
    const state = editionStates[edition];
    if (!pool && !isPreviewRelayHost(req)) {
      res.status(503).json({
        edition,
        seats: listSortedSeats(edition),
        cells: state.cells,
        chat: state.chat,
        v1Completed: editionMeta.v1Completed,
        readOnly: edition === 'v1' && editionMeta.v1Completed,
        backend: 'mysql-reconnecting',
      });
      return;
    }
    res.json({
      edition,
      seats: listSortedSeats(edition),
      cells: state.cells,
      chat: state.chat,
      v1Completed: editionMeta.v1Completed,
      readOnly: edition === 'v1' && editionMeta.v1Completed,
      backend: pool ? 'mysql' : 'preview',
    });
  });

  // Atomic exclusive color seat claim & one-time color change with full answer recoloring
  app.post('/api/collab-crossword/claim-color', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId, body.edition ?? req.query.edition);
    if (!authRes.ok) return;

    const { edition, userId } = authRes;
    const state = editionStates[edition];
    const tables = getEditionTables(edition);
    const room = roomForEdition(edition);

    const colorId = String(body.colorId || '').trim();
    const colorHex = String(body.colorHex || '').trim();
    const darkHexRaw = String(body.darkHex || '').trim();
    const darkHex = VALID_HEX_RE.test(darkHexRaw) ? darkHexRaw : colorHex;
    const displayName = sanitizeDisplayName(body.displayName);
    const avatarUrl = sanitizeAvatarUrl(body.avatarUrl);

    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex)) {
      res.status(400).json({ ok: false, reason: 'ERROR', message: 'Invalid colour selection.' });
      return;
    }

    const now = Date.now();
    const pool = authRes.useMysql ? getMysqlPool() : null;
    let isColorChange = false;
    let oldColorId: string | null = null;
    let finalSeat: RelayCollabSeat | null = null;

    if (pool) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT color_id, color_hex, user_id, display_name, avatar_url, letters_placed, words_solved, color_changed, last_active_ms, created_at_ms
             FROM ${tables.seats}
            WHERE color_id = ? OR user_id = ?
            FOR UPDATE`,
          [colorId, userId]
        );

        const targetRow = rows.find((r) => String(r.color_id) === colorId);
        if (targetRow && String(targetRow.user_id) !== userId) {
          await conn.rollback();
          state.seats[colorId] = {
            colorId,
            colorHex: String(targetRow.color_hex || '#1F2937'),
            userId: String(targetRow.user_id || ''),
            displayName: String(targetRow.display_name || 'Player'),
            avatarUrl: String(targetRow.avatar_url || ''),
            lettersPlaced: Number(targetRow.letters_placed) || 0,
            wordsSolved: Number(targetRow.words_solved) || 0,
            colorChanged: Boolean(targetRow.color_changed),
            lastActiveMs: Number(targetRow.last_active_ms) || now,
            createdAtMs: Number(targetRow.created_at_ms) || now,
          };
          nsp.to(room).emit('collab:seats', { edition, seats: listSortedSeats(edition) });
          res.status(409).json({
            ok: false,
            reason: 'TAKEN',
            message: `That colour was just claimed by ${String(targetRow.display_name || 'another player')}. Please choose another colour.`,
          });
          return;
        }

        const existingUserRow = rows.find((r) => String(r.user_id) === userId);
        const alreadyChanged = Boolean(existingUserRow?.color_changed);
        if (existingUserRow && String(existingUserRow.color_id) !== colorId) {
          if (alreadyChanged) {
            await conn.rollback();
            res.status(403).json({
              ok: false,
              reason: 'CHANGE_USED',
              message: 'You have already used your one-time colour change.',
            });
            return;
          }
          isColorChange = true;
          oldColorId = String(existingUserRow.color_id);
        }

        const carriedLetters = existingUserRow
          ? Math.max(0, Math.min(1000000, Math.floor(Number(existingUserRow.letters_placed) || 0)))
          : 0;
        const carriedWords = existingUserRow
          ? Math.max(0, Math.min(100000, Math.floor(Number(existingUserRow.words_solved) || 0)))
          : 0;
        const createdAtMs = existingUserRow ? Number(existingUserRow.created_at_ms) || now : now;
        const nextColorChanged = alreadyChanged || isColorChange;

        if (isColorChange) {
          await conn.execute(`DELETE FROM ${tables.seats} WHERE user_id = ? AND color_id != ?`, [
            userId,
            colorId,
          ]);
        }

        await conn.execute(
          `INSERT INTO ${tables.seats}
             (color_id, color_hex, user_id, display_name, avatar_url, letters_placed, words_solved, color_changed, last_active_ms, created_at_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             color_hex = VALUES(color_hex),
             user_id = VALUES(user_id),
             display_name = VALUES(display_name),
             avatar_url = VALUES(avatar_url),
             letters_placed = GREATEST(letters_placed, VALUES(letters_placed)),
             words_solved = GREATEST(words_solved, VALUES(words_solved)),
             color_changed = GREATEST(color_changed, VALUES(color_changed)),
             last_active_ms = VALUES(last_active_ms)`,
          [
            colorId,
            colorHex,
            userId,
            displayName,
            avatarUrl,
            carriedLetters,
            carriedWords,
            nextColorChanged ? 1 : 0,
            now,
            createdAtMs,
          ]
        );

        if (isColorChange) {
          await conn.execute(
            `UPDATE ${tables.cells} SET color_id = ?, color_hex = ? WHERE user_id = ?`,
            [colorId, colorHex, userId]
          );
          await conn.execute(
            `UPDATE ${tables.chat} SET color_id = ?, color_hex = ? WHERE user_id = ?`,
            [colorId, colorHex, userId]
          );
        }

        await conn.commit();

        finalSeat = {
          colorId,
          colorHex,
          userId,
          displayName,
          avatarUrl,
          lettersPlaced: carriedLetters,
          wordsSolved: carriedWords,
          colorChanged: nextColorChanged,
          lastActiveMs: now,
          createdAtMs,
        };
      } catch (err) {
        await conn.rollback().catch(() => {});
        console.error('[CollabCrossword] MySQL claim-color error:', err);
        res.status(500).json({
          ok: false,
          reason: 'ERROR',
          message: 'Could not save your colour choice right now. Please try again.',
        });
        return;
      } finally {
        conn.release();
      }
    } else {
      const existingTarget = state.seats[colorId];
      if (existingTarget && existingTarget.userId !== userId) {
        res.status(409).json({
          ok: false,
          reason: 'TAKEN',
          message: `That colour was just claimed by ${existingTarget.displayName}. Please choose another colour.`,
        });
        return;
      }

      const existingUserSeat = Object.values(state.seats).find((s) => s.userId === userId) || null;
      const alreadyChanged = Boolean(existingUserSeat?.colorChanged);
      if (existingUserSeat && existingUserSeat.colorId !== colorId) {
        if (alreadyChanged) {
          res.status(403).json({
            ok: false,
            reason: 'CHANGE_USED',
            message: 'You have already used your one-time colour change.',
          });
          return;
        }
        isColorChange = true;
        oldColorId = existingUserSeat.colorId;
      }

      const carriedLetters = existingUserSeat
        ? Math.max(0, Math.min(1000000, Math.floor(existingUserSeat.lettersPlaced)))
        : 0;
      const carriedWords = existingUserSeat
        ? Math.max(0, Math.min(100000, Math.floor(existingUserSeat.wordsSolved)))
        : 0;
      const createdAtMs = existingUserSeat ? existingUserSeat.createdAtMs : now;

      finalSeat = {
        colorId,
        colorHex,
        userId,
        displayName,
        avatarUrl,
        lettersPlaced: carriedLetters,
        wordsSolved: carriedWords,
        colorChanged: alreadyChanged || isColorChange,
        lastActiveMs: now,
        createdAtMs,
      };
    }

    if (oldColorId && oldColorId !== colorId) {
      delete state.seats[oldColorId];
    }
    for (const [cid, s] of Object.entries(state.seats)) {
      if (cid !== colorId && s.userId === userId) {
        delete state.seats[cid];
      }
    }
    state.seats[colorId] = finalSeat;

    const recoloredPatch: Record<string, RelayCollabCell> = {};
    if (isColorChange) {
      for (const [cellKey, cell] of Object.entries(state.cells)) {
        if (cell.userId === userId) {
          const updatedCell: RelayCollabCell = {
            ...cell,
            colorId,
            colorHex,
          };
          state.cells[cellKey] = updatedCell;
          recoloredPatch[cellKey] = updatedCell;
        }
      }
      for (let i = 0; i < state.chat.length; i++) {
        if (state.chat[i].userId === userId) {
          state.chat[i] = {
            ...state.chat[i],
            colorId,
            colorHex,
          };
        }
      }
    }

    let presenceUpdated = false;
    for (const entry of activeSockets.values()) {
      if (entry.edition === edition && entry.userId === userId) {
        entry.colorId = colorId;
        entry.colorHex = colorHex;
        entry.darkHex = darkHex;
        entry.displayName = displayName;
        entry.updatedAt = now;
        presenceUpdated = true;
      }
    }

    if (!pool) {
      saveRelayState(edition, state);
    }

    nsp.to(room).emit('collab:seats', { edition, seats: listSortedSeats(edition) });
    const recoloredCellsCount = Object.keys(recoloredPatch).length;
    if (recoloredCellsCount > 0) {
      nsp.to(room).emit('collab:cells-patch', { edition, patch: recoloredPatch });
    }
    if (isColorChange) {
      nsp.to(room).emit('collab:chat-recolor', { edition, userId, colorId, colorHex });
    }
    if (presenceUpdated) {
      broadcastPresence(edition);
    }

    res.json({
      ok: true,
      edition,
      seat: finalSeat,
      changedColor: isColorChange,
      recoloredCellsCount,
      recoloredPatch,
    });
  });

  app.post('/api/collab-crossword/release-color', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId, body.edition ?? req.query.edition);
    if (!authRes.ok) return;

    const { edition, userId } = authRes;
    const state = editionStates[edition];
    const tables = getEditionTables(edition);
    const room = roomForEdition(edition);

    const colorId = String(body.colorId || '').trim();
    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId)) {
      res.status(400).json({ ok: false });
      return;
    }
    const existing = state.seats[colorId];
    if (existing && existing.userId === userId) {
      if (existing.colorChanged || existing.lettersPlaced > 0) {
        res.status(403).json({
          ok: false,
          message: 'Colour seats cannot be released after placing answers or using your one-time change.',
        });
        return;
      }
      delete state.seats[colorId];
      const pool = authRes.useMysql ? getMysqlPool() : null;
      if (pool) {
        await pool
          .execute(`DELETE FROM ${tables.seats} WHERE color_id = ? AND user_id = ?`, [
            colorId,
            userId,
          ])
          .catch((err) => console.error('[CollabCrossword] MySQL release-color error:', err));
      } else {
        saveRelayState(edition, state);
      }
      nsp.to(room).emit('collab:seats', { edition, seats: listSortedSeats(edition) });
    }
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/seat-stats', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId, body.edition ?? req.query.edition);
    if (!authRes.ok) return;

    const { edition, userId } = authRes;
    const state = editionStates[edition];
    const tables = getEditionTables(edition);
    const room = roomForEdition(edition);

    const colorId = String(body.colorId || '').trim();
    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId)) {
      res.status(400).json({ ok: false });
      return;
    }
    const existing = state.seats[colorId];
    if (!existing || existing.userId !== userId) {
      res.status(404).json({ ok: false });
      return;
    }
    const lettersPlaced = Number(body.lettersPlaced);
    const wordsSolved = Number(body.wordsSolved);
    if (Number.isFinite(lettersPlaced)) {
      existing.lettersPlaced = Math.max(0, Math.min(1000000, Math.floor(lettersPlaced)));
    }
    if (Number.isFinite(wordsSolved)) {
      existing.wordsSolved = Math.max(0, Math.min(100000, Math.floor(wordsSolved)));
    }
    existing.displayName = sanitizeDisplayName(body.displayName ?? existing.displayName);
    existing.lastActiveMs = Date.now();

    const pool = authRes.useMysql ? getMysqlPool() : null;
    if (pool) {
      await pool
        .execute(
          `UPDATE ${tables.seats}
              SET letters_placed = ?, words_solved = ?, display_name = ?, last_active_ms = ?
            WHERE color_id = ? AND user_id = ?`,
          [
            existing.lettersPlaced,
            existing.wordsSolved,
            existing.displayName,
            existing.lastActiveMs,
            colorId,
            userId,
          ]
        )
        .catch((err) => console.error('[CollabCrossword] MySQL seat-stats error:', err));
    } else {
      saveRelayState(edition, state);
    }

    nsp.to(room).emit('collab:seats', { edition, seats: listSortedSeats(edition) });
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/cells', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId, body.edition ?? req.query.edition);
    if (!authRes.ok) return;

    const { edition, userId } = authRes;
    const state = editionStates[edition];
    const tables = getEditionTables(edition);
    const room = roomForEdition(edition);
    const lookup = getEditionPuzzleLookup(edition);

    const colorId = String(body.colorId || '').trim();
    const colorHex = String(body.colorHex || '').trim();
    const displayName = sanitizeDisplayName(body.displayName);
    const edits = Array.isArray(body.edits) ? body.edits.slice(0, 200) : [];
    const fallbackWordId =
      typeof body.activeWordId === 'string' && body.activeWordId.trim()
        ? body.activeWordId.trim().slice(0, 32)
        : null;

    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex)) {
      res.status(400).json({ ok: false });
      return;
    }

    // Deduplicate edits by cell key (last edit in batch wins) while preserving per-edit wordId
    const dedupedEdits = new Map<
      string,
      { row: number; col: number; letter: string; wordId: string | null }
    >();
    for (const rawEdit of edits) {
      if (!rawEdit || typeof rawEdit !== 'object') continue;
      const e = rawEdit as Record<string, unknown>;
      const row = Number(e.row);
      const col = Number(e.col);
      if (!Number.isFinite(row) || !Number.isFinite(col)) continue;
      const r = Math.max(0, Math.min(400, Math.floor(row)));
      const c = Math.max(0, Math.min(400, Math.floor(col)));
      const key = `${r},${c}`;
      if (!lookup.solutionMap.has(key)) continue;
      const letter = String(e.letter || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
      const editWordId =
        typeof e.wordId === 'string' && e.wordId.trim()
          ? e.wordId.trim().slice(0, 32)
          : fallbackWordId;
      dedupedEdits.set(key, { row: r, col: c, letter, wordId: editWordId });
    }

    const broadcastPatch: Record<string, RelayCollabCell | null> = {};
    const appliedPatch: Record<string, RelayCollabCell | null> = {};
    const upserts: Array<{ key: string; entry: RelayCollabCell }> = [];
    const deletes: string[] = [];
    const now = Date.now();
    let blockedByClueOwner: LiveCollabPresence | null = null;
    let blockedCount = 0;

    for (const [key, edit] of dedupedEdits.entries()) {
      // Never allow erasing or overwriting a cell that already belongs to a solved word
      if (isCellLockedBySolvedWord(edition, key, state.cells)) {
        appliedPatch[key] = state.cells[key] ?? null;
        continue;
      }

      // Check per-cell clue lock (only block if the specific word containing this cell is actively locked by someone else
      // AND the cell isn't also part of an unlocked intersecting word the player may be working on)
      const containingWords = lookup.cellWords.get(key) || [];
      const relevantWordId =
        edit.wordId && containingWords.includes(edit.wordId) ? edit.wordId : null;
      const clueOwner = relevantWordId ? findClueOwner(edition, relevantWordId, userId) : null;
      if (clueOwner) {
        const hasOtherOpenWord = containingWords.some(
          (wid) => wid !== relevantWordId && !findClueOwner(edition, wid, userId)
        );
        if (!hasOtherOpenWord) {
          blockedByClueOwner = clueOwner;
          blockedCount++;
          appliedPatch[key] = state.cells[key] ?? null;
          continue;
        }
      }

      if (edit.letter) {
        const entry: RelayCollabCell = {
          letter: edit.letter,
          colorId,
          colorHex,
          userId,
          displayName,
          updatedAtMs: now,
        };
        broadcastPatch[key] = entry;
        appliedPatch[key] = entry;
        upserts.push({ key, entry });
      } else {
        broadcastPatch[key] = null;
        appliedPatch[key] = null;
        deletes.push(key);
      }
    }

    // If every submitted edit was blocked by another player's active clue lock, return 409 with authoritative cells
    if (upserts.length === 0 && deletes.length === 0 && blockedCount > 0 && blockedByClueOwner) {
      res.status(409).json({
        ok: false,
        reason: 'CLUE_IN_USE',
        message: `That clue is currently being used by ${blockedByClueOwner.displayName}.`,
        appliedPatch,
      });
      return;
    }

    // Persist to MySQL atomically BEFORE mutating in-memory state or broadcasting to clients
    const pool = authRes.useMysql ? getMysqlPool() : null;
    if (pool && (upserts.length > 0 || deletes.length > 0)) {
      const MAX_ATTEMPTS = 3;
      let lastWriteErr: unknown = null;
      let persisted = false;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let conn: Awaited<ReturnType<typeof pool.getConnection>> | null = null;
        try {
          conn = await pool.getConnection();
          await conn.beginTransaction();

          const CHUNK_SIZE = 100;
          for (let i = 0; i < upserts.length; i += CHUNK_SIZE) {
            const chunk = upserts.slice(i, i + CHUNK_SIZE);
            const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
            const params: Array<string | number> = [];
            for (const item of chunk) {
              params.push(
                item.key,
                item.entry.letter,
                item.entry.colorId,
                item.entry.colorHex,
                item.entry.userId,
                item.entry.displayName,
                item.entry.updatedAtMs
              );
            }
            await conn.execute(
              `INSERT INTO ${tables.cells}
                 (cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms)
               VALUES ${placeholders}
               ON DUPLICATE KEY UPDATE
                 letter = VALUES(letter),
                 color_id = VALUES(color_id),
                 color_hex = VALUES(color_hex),
                 user_id = VALUES(user_id),
                 display_name = VALUES(display_name),
                 updated_at_ms = VALUES(updated_at_ms)`,
              params
            );
          }

          for (let i = 0; i < deletes.length; i += CHUNK_SIZE) {
            const chunk = deletes.slice(i, i + CHUNK_SIZE);
            const placeholders = chunk.map(() => '?').join(', ');
            await conn.execute(
              `DELETE FROM ${tables.cells} WHERE cell_key IN (${placeholders})`,
              chunk
            );
          }

          await conn.commit();
          persisted = true;
          break;
        } catch (err) {
          lastWriteErr = err;
          if (conn) {
            await conn.rollback().catch(() => {});
          }
          if (attempt < MAX_ATTEMPTS && isTransientMysqlError(err)) {
            await new Promise((resolve) => setTimeout(resolve, attempt * 140));
            continue;
          }
          break;
        } finally {
          if (conn) {
            conn.release();
          }
        }
      }

      if (!persisted) {
        console.error('[CollabCrossword] MySQL cells write failed after retries:', lastWriteErr);
        res.status(503).json({
          ok: false,
          reason: 'DB_RETRY',
          message: 'Database temporarily busy — retrying your letters automatically.',
        });
        return;
      }
    }

    // Apply confirmed mutations to in-memory state after durable persistence succeeded
    for (const item of upserts) {
      state.cells[item.key] = item.entry;
    }
    for (const key of deletes) {
      delete state.cells[key];
    }
    editionCellMeta[edition] = {
      count: Object.keys(state.cells).length,
      maxUpdatedAtMs:
        upserts.length > 0
          ? Math.max(editionCellMeta[edition].maxUpdatedAtMs, now)
          : editionCellMeta[edition].maxUpdatedAtMs,
    };

    if (!pool && (upserts.length > 0 || deletes.length > 0)) {
      saveRelayState(edition, state);
    }

    if (Object.keys(broadcastPatch).length > 0) {
      nsp.to(room).emit('collab:cells-patch', { edition, patch: broadcastPatch });
    }

    let v1JustCompleted = false;
    if (edition === 'v1' && upserts.length > 0) {
      v1JustCompleted = await checkAndPromoteV1Completion(pool);
    }

    res.json({ ok: true, appliedPatch, v1JustCompleted });
  });

  app.post('/api/collab-crossword/chat', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId, body.edition ?? req.query.edition);
    if (!authRes.ok) return;

    const { edition, userId } = authRes;
    const state = editionStates[edition];
    const tables = getEditionTables(edition);
    const room = roomForEdition(edition);

    const rawColorId = String(body.colorId || '').trim();
    const colorId = rawColorId && VALID_COLOR_ID_RE.test(rawColorId) ? rawColorId : '';
    const rawHex = String(body.colorHex || '').trim();
    const colorHex = VALID_HEX_RE.test(rawHex) ? rawHex : '#6D28D9';
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 400) : '';

    if (!VALID_UID_RE.test(userId) || !text) {
      res.status(400).json({ ok: false, message: 'Message cannot be empty.' });
      return;
    }

    if (isBareClueNumberMessage(text)) {
      res.status(400).json({
        ok: false,
        reason: 'CLUE_ONLY',
        message: "Add a short message with the clue number (e.g. 'Check 42A').",
      });
      return;
    }

    const msg: RelayCollabChatMessage = {
      messageId: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      userId,
      displayName: sanitizeDisplayName(body.displayName),
      avatarUrl: sanitizeAvatarUrl(body.avatarUrl),
      colorId,
      colorHex,
      text,
      createdAtMs: Date.now(),
    };

    state.chat.push(msg);
    if (state.chat.length > 150) {
      state.chat = state.chat.slice(-150);
    }

    const pool = authRes.useMysql ? getMysqlPool() : null;
    if (pool) {
      await pool
        .execute(
          `INSERT INTO ${tables.chat}
             (message_id, user_id, display_name, avatar_url, color_id, color_hex, text, created_at_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            msg.messageId,
            msg.userId,
            msg.displayName,
            msg.avatarUrl,
            msg.colorId,
            msg.colorHex,
            msg.text,
            msg.createdAtMs,
          ]
        )
        .catch((err) => console.error('[CollabCrossword] MySQL chat write error:', err));
    } else {
      saveRelayState(edition, state);
    }

    nsp.to(room).emit('collab:chat-message', { edition, message: msg });
    res.json({ ok: true, message: msg });
  });

  // Admin-only endpoint to toggle or verify Volume 1 Archive -> Volume 2 Live status
  app.post('/api/collab-crossword/admin-edition-status', async (req, res) => {
    const pool = await ensureMysqlHydrated();
    const preview = isPreviewRelayHost(req);
    const verified = await verifyFirebaseBearerToken(req);

    if (!isVerifiedAdminUser(verified)) {
      if (!preview) {
        res.status(403).json({ ok: false, message: 'Verified admin account required.' });
        return;
      }
      const authHeader = String(req.headers.authorization || '').trim();
      if (authHeader.toLowerCase().startsWith('bearer ')) {
        res.status(403).json({ ok: false, message: 'Verified admin account required.' });
        return;
      }
    }

    if (!pool && !preview) {
      res.status(503).json({
        ok: false,
        message: 'Hostinger database is temporarily reconnecting. Please try again in a moment.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const nextV1Completed = Boolean(body.v1Completed);
    const wasCompleted = editionMeta.v1Completed;
    const now = Date.now();

    editionMeta = {
      activeEdition: nextV1Completed ? 'v2' : 'v1',
      v1Completed: nextV1Completed,
      v1CompletedAtMs: nextV1Completed ? editionMeta.v1CompletedAtMs ?? now : null,
      updatedAtMs: now,
    };

    try {
      await persistEditionMeta(pool);
    } catch (err) {
      console.error('[CollabCrossword] MySQL admin-edition-status error:', err);
      res.status(500).json({ ok: false, message: 'Could not update edition status right now.' });
      return;
    }

    const status = buildPublicEditionStatus(true);
    nsp.emit('collab:edition-status', status);
    if (!wasCompleted && nextV1Completed) {
      nsp.emit('collab:v1-completed', status);
    }

    res.json({ ok: true, status });
  });

  // Admin-only endpoint to reset all placed letters on a specific edition board
  app.post('/api/collab-crossword/admin-reset', async (req, res) => {
    const pool = await ensureMysqlHydrated();
    const preview = isPreviewRelayHost(req);
    const verified = await verifyFirebaseBearerToken(req);

    if (!isVerifiedAdminUser(verified)) {
      if (!preview) {
        res.status(403).json({ ok: false, message: 'Admin privileges required.' });
        return;
      }
      const authHeader = String(req.headers.authorization || '').trim();
      if (authHeader.toLowerCase().startsWith('bearer ')) {
        res.status(403).json({ ok: false, message: 'Admin privileges required.' });
        return;
      }
    }

    if (!pool && !preview) {
      res.status(503).json({
        ok: false,
        message: 'Hostinger database is temporarily reconnecting. Please try again in a moment.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const edition = resolveRequestedEdition(body.edition ?? req.query.edition);
    const tables = getEditionTables(edition);
    const state = editionStates[edition];
    const room = roomForEdition(edition);

    if (pool) {
      try {
        await pool.execute(`DELETE FROM ${tables.cells}`);
      } catch (err) {
        console.error('[CollabCrossword] MySQL admin-reset error:', err);
        res.status(500).json({ ok: false, message: 'Could not reset board right now.' });
        return;
      }
    }

    state.cells = {};
    editionCellMeta[edition] = { count: 0, maxUpdatedAtMs: 0 };
    if (!pool) {
      saveRelayState(edition, state);
    }

    nsp.to(room).emit('collab:board-reset', { edition, serverTime: Date.now() });
    res.json({ ok: true, edition });
  });

  // Admin-only endpoint to restore Colossal Co-Op seats, cells, and chat from a backup or Firestore snapshot
  // directly into Hostinger MySQL (or preview server relay) without losing newer progress.
  app.post('/api/collab-crossword/admin-import', async (req, res) => {
    const pool = await ensureMysqlHydrated();
    const preview = isPreviewRelayHost(req);
    const verified = await verifyFirebaseBearerToken(req);

    if (!isVerifiedAdminUser(verified)) {
      if (!preview) {
        res.status(403).json({ ok: false, message: 'Verified admin account required.' });
        return;
      }
      const authHeader = String(req.headers.authorization || '').trim();
      if (authHeader.toLowerCase().startsWith('bearer ')) {
        res.status(403).json({ ok: false, message: 'Verified admin account required.' });
        return;
      }
    }

    if (!pool && !preview) {
      res.status(503).json({
        ok: false,
        message: 'Hostinger database is temporarily reconnecting. Please try again in a moment.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const edition: CollabEditionId =
      body.edition === 'v2' ? 'v2' : body.edition === 'v1' ? 'v1' : 'v1';
    const tables = getEditionTables(edition);
    const state = editionStates[edition];
    const room = roomForEdition(edition);

    const rawSeats = Array.isArray(body.seats) ? body.seats.slice(0, 64) : [];
    const rawCellsObj =
      body.cells && typeof body.cells === 'object' && !Array.isArray(body.cells)
        ? (body.cells as Record<string, unknown>)
        : {};
    const rawChat = Array.isArray(body.chat) ? body.chat.slice(0, 300) : [];

    const now = Date.now();
    const cleanSeats: RelayCollabSeat[] = [];
    for (const item of rawSeats) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const colorId = String(s.colorId || '').trim();
      const colorHex = String(s.colorHex || '').trim();
      const userId = String(s.userId || '').trim();
      if (!VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex) || !VALID_UID_RE.test(userId)) {
        continue;
      }
      cleanSeats.push({
        colorId,
        colorHex,
        userId,
        displayName: sanitizeDisplayName(s.displayName),
        avatarUrl: sanitizeAvatarUrl(s.avatarUrl),
        lettersPlaced: Math.max(0, Math.min(1000000, Math.floor(Number(s.lettersPlaced) || 0))),
        wordsSolved: Math.max(0, Math.min(100000, Math.floor(Number(s.wordsSolved) || 0))),
        colorChanged: Boolean(s.colorChanged),
        lastActiveMs:
          Number.isFinite(Number(s.lastActiveMs)) && Number(s.lastActiveMs) > 0
            ? Math.floor(Number(s.lastActiveMs))
            : now,
        createdAtMs:
          Number.isFinite(Number(s.createdAtMs)) && Number(s.createdAtMs) > 0
            ? Math.floor(Number(s.createdAtMs))
            : now,
      });
    }

    const CELL_KEY_RE = /^(\d{1,3}),(\d{1,3})$/;
    const cleanCells: Array<{ key: string; entry: RelayCollabCell }> = [];
    for (const [rawKey, rawVal] of Object.entries(rawCellsObj)) {
      if (cleanCells.length >= 120000) break;
      const m = CELL_KEY_RE.exec(rawKey.trim());
      if (!m || !rawVal || typeof rawVal !== 'object') continue;
      const r = Number(m[1]);
      const c = Number(m[2]);
      if (r < 0 || r > 400 || c < 0 || c > 400) continue;
      const v = rawVal as Record<string, unknown>;
      const letter = String(v.letter || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
      if (!letter) continue;
      const colorIdRaw = String(v.colorId || '').trim();
      const colorId = VALID_COLOR_ID_RE.test(colorIdRaw) ? colorIdRaw : 'c01';
      const colorHexRaw = String(v.colorHex || '').trim();
      const colorHex = VALID_HEX_RE.test(colorHexRaw) ? colorHexRaw : '#1F2937';
      const userIdRaw = String(v.userId || '').trim().slice(0, 128);
      const userId = VALID_UID_RE.test(userIdRaw) ? userIdRaw : 'recovered';
      cleanCells.push({
        key: `${r},${c}`,
        entry: {
          letter,
          colorId,
          colorHex,
          userId,
          displayName: sanitizeDisplayName(v.displayName),
          updatedAtMs:
            Number.isFinite(Number(v.updatedAtMs)) && Number(v.updatedAtMs) > 0
              ? Math.floor(Number(v.updatedAtMs))
              : now,
        },
      });
    }

    const cleanChat: RelayCollabChatMessage[] = [];
    for (const item of rawChat) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const messageId = String(m.messageId || '').trim().slice(0, 64);
      const userId = String(m.userId || '').trim();
      const text = typeof m.text === 'string' ? m.text.trim().slice(0, 400) : '';
      if (!messageId || !VALID_UID_RE.test(userId) || !text || isBareClueNumberMessage(text)) continue;
      const rawColorId = String(m.colorId || '').trim();
      const rawHex = String(m.colorHex || '').trim();
      cleanChat.push({
        messageId,
        userId,
        displayName: sanitizeDisplayName(m.displayName),
        avatarUrl: sanitizeAvatarUrl(m.avatarUrl),
        colorId: VALID_COLOR_ID_RE.test(rawColorId) ? rawColorId : '',
        colorHex: VALID_HEX_RE.test(rawHex) ? rawHex : '#6D28D9',
        text,
        createdAtMs:
          Number.isFinite(Number(m.createdAtMs)) && Number(m.createdAtMs) > 0
            ? Math.floor(Number(m.createdAtMs))
            : now,
      });
    }

    if (pool) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        for (const s of cleanSeats) {
          await conn.execute(
            `INSERT IGNORE INTO ${tables.seats}
               (color_id, color_hex, user_id, display_name, avatar_url, letters_placed, words_solved, color_changed, last_active_ms, created_at_ms)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              s.colorId,
              s.colorHex,
              s.userId,
              s.displayName,
              s.avatarUrl,
              s.lettersPlaced,
              s.wordsSolved,
              s.colorChanged ? 1 : 0,
              s.lastActiveMs,
              s.createdAtMs,
            ]
          );
          await conn.execute(
            `UPDATE ${tables.seats}
                SET letters_placed = GREATEST(letters_placed, ?),
                    words_solved = GREATEST(words_solved, ?),
                    color_changed = GREATEST(color_changed, ?),
                    last_active_ms = GREATEST(last_active_ms, ?)
              WHERE user_id = ?`,
            [s.lettersPlaced, s.wordsSolved, s.colorChanged ? 1 : 0, s.lastActiveMs, s.userId]
          );
        }

        const CHUNK_SIZE = 200;
        for (let i = 0; i < cleanCells.length; i += CHUNK_SIZE) {
          const chunk = cleanCells.slice(i, i + CHUNK_SIZE);
          const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
          const params: Array<string | number> = [];
          for (const item of chunk) {
            params.push(
              item.key,
              item.entry.letter,
              item.entry.colorId,
              item.entry.colorHex,
              item.entry.userId,
              item.entry.displayName,
              item.entry.updatedAtMs
            );
          }
          await conn.execute(
            `INSERT IGNORE INTO ${tables.cells}
               (cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms)
             VALUES ${placeholders}`,
            params
          );
        }

        for (const msg of cleanChat) {
          await conn.execute(
            `INSERT IGNORE INTO ${tables.chat}
               (message_id, user_id, display_name, avatar_url, color_id, color_hex, text, created_at_ms)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              msg.messageId,
              msg.userId,
              msg.displayName,
              msg.avatarUrl,
              msg.colorId,
              msg.colorHex,
              msg.text,
              msg.createdAtMs,
            ]
          );
        }

        await conn.commit();
      } catch (err) {
        await conn.rollback().catch(() => {});
        console.error('[CollabCrossword] MySQL admin-import error:', err);
        res.status(500).json({
          ok: false,
          message: 'Could not import Colossal Co-Op progress into Hostinger MySQL right now.',
        });
        return;
      } finally {
        conn.release();
      }
      mysqlHydrated = false;
      await ensureMysqlHydrated();
    } else {
      for (const s of cleanSeats) {
        const userTaken = Object.values(state.seats).find((x) => x.userId === s.userId);
        if (userTaken) {
          userTaken.lettersPlaced = Math.max(userTaken.lettersPlaced, s.lettersPlaced);
          userTaken.wordsSolved = Math.max(userTaken.wordsSolved, s.wordsSolved);
          userTaken.colorChanged = Boolean(userTaken.colorChanged || s.colorChanged);
          userTaken.lastActiveMs = Math.max(userTaken.lastActiveMs, s.lastActiveMs);
        } else if (!state.seats[s.colorId]) {
          state.seats[s.colorId] = s;
        }
      }
      for (const item of cleanCells) {
        if (!state.cells[item.key]) {
          state.cells[item.key] = item.entry;
        }
      }
      const chatById = new Map<string, RelayCollabChatMessage>();
      for (const m of state.chat) chatById.set(m.messageId, m);
      for (const m of cleanChat) {
        if (!chatById.has(m.messageId)) chatById.set(m.messageId, m);
      }
      state.chat = Array.from(chatById.values())
        .sort((a, b) => a.createdAtMs - b.createdAtMs)
        .slice(-150);
      saveRelayState(edition, state);
      if (edition === 'v1') {
        await checkAndPromoteV1Completion(null);
      }
    }

    const sortedSeats = listSortedSeats(edition);
    nsp.to(room).emit('collab:seats', { edition, seats: sortedSeats });
    nsp.to(room).emit('collab:cells-patch', { edition, patch: editionStates[edition].cells });

    res.json({
      ok: true,
      edition,
      imported: {
        seats: cleanSeats.length,
        cells: cleanCells.length,
        chat: cleanChat.length,
      },
      state: {
        edition,
        seats: sortedSeats,
        cells: editionStates[edition].cells,
        chat: editionStates[edition].chat,
      },
    });
  });

  nsp.on('connection', (socket: Socket) => {
    const rawQueryEdition = socket.handshake.query?.edition;
    const requestedEdition: CollabEditionId =
      rawQueryEdition === 'v2' && editionMeta.v1Completed
        ? 'v2'
        : rawQueryEdition === 'v1'
          ? 'v1'
          : editionMeta.v1Completed
            ? 'v2'
            : 'v1';

    socketEditions.set(socket.id, requestedEdition);
    void socket.join(roomForEdition(requestedEdition));

    socket.emit('collab:edition-status', buildPublicEditionStatus(false));
    socket.emit('presence:snapshot', {
      edition: requestedEdition,
      players: buildDeduplicatedPresence(requestedEdition),
      serverTime: Date.now(),
    });

    socket.on('edition:switch', (payload: Record<string, unknown>) => {
      if (!payload || typeof payload !== 'object') return;
      const targetRaw = payload.edition;
      const nextEdition: CollabEditionId =
        targetRaw === 'v2' && editionMeta.v1Completed
          ? 'v2'
          : targetRaw === 'v1'
            ? 'v1'
            : editionMeta.v1Completed
              ? 'v2'
              : 'v1';

      const prevEdition = socketEditions.get(socket.id) ?? 'v1';
      if (prevEdition !== nextEdition) {
        void socket.leave(roomForEdition(prevEdition));
        void socket.join(roomForEdition(nextEdition));
        socketEditions.set(socket.id, nextEdition);
        if (activeSockets.delete(socket.id)) {
          broadcastPresence(prevEdition);
        }
      }
      socket.emit('presence:snapshot', {
        edition: nextEdition,
        players: buildDeduplicatedPresence(nextEdition),
        serverTime: Date.now(),
      });
    });

    socket.on('presence:join', (payload: Record<string, unknown>) => {
      if (!payload || typeof payload !== 'object') return;
      const currentEdition = socketEditions.get(socket.id) ?? (editionMeta.v1Completed ? 'v2' : 'v1');
      if (currentEdition === 'v1' && editionMeta.v1Completed) return;
      if (currentEdition === 'v2' && !editionMeta.v1Completed) return;

      const clean = sanitizePresencePayload(socket.id, currentEdition, payload);
      if (!clean) return;
      const requestedWordId = clean.activeWordId;
      const owner = findClueOwner(currentEdition, requestedWordId, clean.userId);
      if (owner && requestedWordId) {
        clean.activeWordId = null;
        activeSockets.set(socket.id, clean);
        broadcastPresence(currentEdition);
        const denied: ClueLockDeniedPayload = {
          wordId: requestedWordId,
          lockedBy: {
            userId: owner.userId,
            displayName: owner.displayName,
            colorId: owner.colorId,
            colorHex: owner.colorHex,
          },
        };
        socket.emit('clue:denied', denied);
        return;
      }
      activeSockets.set(socket.id, clean);
      broadcastPresence(currentEdition);
    });

    socket.on('presence:cursor', (payload: Record<string, unknown>) => {
      const existing = activeSockets.get(socket.id);
      if (!existing || !payload || typeof payload !== 'object') return;
      const currentEdition = existing.edition;
      const row = Number(payload.row);
      const col = Number(payload.col);
      if (!Number.isFinite(row) || !Number.isFinite(col)) return;
      const requestedWordId =
        typeof payload.activeWordId === 'string' && payload.activeWordId.trim()
          ? payload.activeWordId.trim().slice(0, 32)
          : null;
      const owner = findClueOwner(currentEdition, requestedWordId, existing.userId);
      if (owner && requestedWordId) {
        const denied: ClueLockDeniedPayload = {
          wordId: requestedWordId,
          lockedBy: {
            userId: owner.userId,
            displayName: owner.displayName,
            colorId: owner.colorId,
            colorHex: owner.colorHex,
          },
          fallbackRow: existing.row,
          fallbackCol: existing.col,
          fallbackDirection: existing.direction,
          fallbackWordId: existing.activeWordId,
        };
        socket.emit('clue:denied', denied);
        return;
      }
      existing.row = Math.max(0, Math.min(400, Math.floor(row)));
      existing.col = Math.max(0, Math.min(400, Math.floor(col)));
      existing.direction = payload.direction === 'down' ? 'down' : 'across';
      existing.activeWordId = requestedWordId;
      existing.updatedAt = Date.now();
      socket.to(roomForEdition(currentEdition)).emit('presence:cursor-update', existing);
    });

    // Sub-50ms optimistic cell broadcast (MySQL remains authoritative durable persistence)
    socket.on('cell:update', (payload: Record<string, unknown>) => {
      const existing = activeSockets.get(socket.id);
      if (!existing || !payload || typeof payload !== 'object') return;
      const currentEdition = existing.edition;
      if (currentEdition === 'v1' && editionMeta.v1Completed) return;
      if (currentEdition === 'v2' && !editionMeta.v1Completed) return;

      const requestedWordId =
        typeof payload.wordId === 'string' && payload.wordId.trim()
          ? payload.wordId.trim().slice(0, 32)
          : existing.activeWordId;
      const owner = findClueOwner(currentEdition, requestedWordId, existing.userId);
      if (owner && requestedWordId) {
        const denied: ClueLockDeniedPayload = {
          wordId: requestedWordId,
          lockedBy: {
            userId: owner.userId,
            displayName: owner.displayName,
            colorId: owner.colorId,
            colorHex: owner.colorHex,
          },
          fallbackRow: existing.row,
          fallbackCol: existing.col,
          fallbackDirection: existing.direction,
          fallbackWordId: existing.activeWordId,
        };
        socket.emit('clue:denied', denied);
        return;
      }
      const row = Number(payload.row);
      const col = Number(payload.col);
      const letter = String(payload.letter || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
      if (!Number.isFinite(row) || !Number.isFinite(col)) return;
      const safeRow = Math.max(0, Math.min(400, Math.floor(row)));
      const safeCol = Math.max(0, Math.min(400, Math.floor(col)));
      // Never broadcast optimistic overwrites/deletes for cells already locked by a solved word
      if (isCellLockedBySolvedWord(currentEdition, `${safeRow},${safeCol}`, editionStates[currentEdition].cells)) {
        return;
      }
      socket.to(roomForEdition(currentEdition)).emit('cell:remote', {
        edition: currentEdition,
        row: safeRow,
        col: safeCol,
        letter,
        userId: existing.userId,
        displayName: existing.displayName,
        colorId: existing.colorId,
        colorHex: existing.colorHex,
        updatedAt: Date.now(),
      });
    });

    socket.on('presence:leave', () => {
      const existing = activeSockets.get(socket.id);
      if (existing && activeSockets.delete(socket.id)) {
        broadcastPresence(existing.edition);
      }
    });

    socket.on('disconnect', () => {
      const existing = activeSockets.get(socket.id);
      socketEditions.delete(socket.id);
      if (existing && activeSockets.delete(socket.id)) {
        broadcastPresence(existing.edition);
      }
    });
  });

  return { nsp };
}
