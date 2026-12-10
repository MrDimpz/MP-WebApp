import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import type { RowDataPacket } from 'mysql2';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import { getMysqlPool, initMysqlDatabase, isMysqlConfigured } from '../mysql-db.ts';
import { isVerifiedAdminUser, verifyFirebaseBearerToken } from '../firebase-token.ts';

export interface LiveCollabPresence {
  socketId: string;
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

const VALID_COLOR_ID_RE = /^c(0[1-9]|[1-3][0-9]|4[0-8])$/;
const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const AI_STUDIO_TEST_HOST_RE = /^ais-(dev|pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i;

const RELAY_BASE_DIR = path.resolve(process.cwd(), '.relay_data');
const RELAY_STATE_FILE = path.resolve(RELAY_BASE_DIR, 'collab_crossword_state.json');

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

function loadRelayState(): PersistedRelayState {
  const empty: PersistedRelayState = { seats: {}, cells: {}, chat: [] };
  try {
    if (!RELAY_STATE_FILE.startsWith(RELAY_BASE_DIR + path.sep)) return empty;
    if (!fs.existsSync(RELAY_STATE_FILE)) return empty;
    const raw = fs.readFileSync(RELAY_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedRelayState>;
    return {
      seats: parsed && typeof parsed.seats === 'object' && parsed.seats ? parsed.seats : {},
      cells: parsed && typeof parsed.cells === 'object' && parsed.cells ? parsed.cells : {},
      chat: Array.isArray(parsed?.chat) ? parsed.chat.slice(-150) : [],
    };
  } catch {
    return empty;
  }
}

function saveRelayState(state: PersistedRelayState): void {
  try {
    if (!RELAY_STATE_FILE.startsWith(RELAY_BASE_DIR + path.sep)) return;
    if (!fs.existsSync(RELAY_BASE_DIR)) {
      fs.mkdirSync(RELAY_BASE_DIR, { recursive: true });
    }
    const tmpPath = `${RELAY_STATE_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state), 'utf8');
    fs.renameSync(tmpPath, RELAY_STATE_FILE);
  } catch {
    // Non-fatal in ephemeral containers
  }
}

function sanitizePresencePayload(
  socketId: string,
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
  const relayState = loadRelayState();
  let mysqlHydrated = false;

  async function resolveMysqlPool() {
    if (!isMysqlConfigured()) return null;
    let pool = getMysqlPool();
    if (!pool) {
      await initMysqlDatabase();
      pool = getMysqlPool();
    }
    return pool;
  }

  async function ensureMysqlHydrated() {
    const pool = await resolveMysqlPool();
    if (!pool || mysqlHydrated) return pool;
    try {
      const [seatRows] = await pool.query<RowDataPacket[]>(
        `SELECT color_id, color_hex, user_id, display_name, avatar_url, letters_placed, words_solved, color_changed, last_active_ms, created_at_ms
           FROM collab_crossword_seats`
      );
      const [cellRows] = await pool.query<RowDataPacket[]>(
        `SELECT cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms
           FROM collab_crossword_cells`
      );
      const [chatRows] = await pool.query<RowDataPacket[]>(
        `SELECT message_id, user_id, display_name, avatar_url, color_id, color_hex, text, created_at_ms
           FROM collab_crossword_chat
          ORDER BY created_at_ms DESC
          LIMIT 150`
      );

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

      const cells: Record<string, RelayCollabCell> = {};
      for (const r of cellRows) {
        const key = String(r.cell_key || '');
        const letter = String(r.letter || '').toUpperCase().slice(0, 1);
        if (!key || !letter) continue;
        cells[key] = {
          letter,
          colorId: String(r.color_id || 'c01'),
          colorHex: String(r.color_hex || '#1F2937'),
          userId: String(r.user_id || ''),
          displayName: String(r.display_name || 'Player'),
          updatedAtMs: Number(r.updated_at_ms) || Date.now(),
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
        .filter((m) => m.messageId && m.text)
        .reverse();

      relayState.seats = seats;
      relayState.cells = cells;
      relayState.chat = chat;
      mysqlHydrated = true;
    } catch (err) {
      console.error('[CollabCrossword] Failed hydrating from MySQL:', err);
    }
    return pool;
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
    claimedUserId: string
  ): Promise<{ ok: boolean; userId: string; useMysql: boolean }> {
    const pool = await ensureMysqlHydrated();
    const preview = isPreviewRelayHost(req);

    if (!pool && !preview) {
      res.status(503).json({
        ok: false,
        reason: 'ERROR',
        message: 'Hostinger database is temporarily reconnecting. Please try again in a moment.',
      });
      return { ok: false, userId: '', useMysql: false };
    }

    const useMysql = Boolean(pool);
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      const verified = await verifyFirebaseBearerToken(req);
      if (verified && verified.uid) {
        if (claimedUserId && verified.uid !== claimedUserId) {
          res.status(403).json({ ok: false, reason: 'ERROR', message: 'Account mismatch.' });
          return { ok: false, userId: '', useMysql };
        }
        return { ok: true, userId: verified.uid, useMysql };
      }
      if (!preview) {
        res.status(401).json({
          ok: false,
          reason: 'AUTH_REQUIRED',
          message: 'Your session needs a quick refresh. Please try again or sign in.',
        });
        return { ok: false, userId: '', useMysql };
      }
    }

    if (preview && VALID_UID_RE.test(claimedUserId)) {
      return { ok: true, userId: claimedUserId, useMysql };
    }

    res.status(401).json({
      ok: false,
      reason: 'AUTH_REQUIRED',
      message: 'Sign in required to claim a colour and play Co-Op.',
    });
    return { ok: false, userId: '', useMysql };
  }

  const listSortedSeats = (): RelayCollabSeat[] =>
    Object.values(relayState.seats).sort((a, b) => a.colorId.localeCompare(b.colorId));

  const buildDeduplicatedPresence = (): LiveCollabPresence[] => {
    const byUser = new Map<string, LiveCollabPresence>();
    for (const entry of activeSockets.values()) {
      const prev = byUser.get(entry.userId);
      if (!prev || entry.updatedAt >= prev.updatedAt) {
        byUser.set(entry.userId, entry);
      }
    }
    return Array.from(byUser.values()).sort((a, b) => a.colorId.localeCompare(b.colorId));
  };

  const findClueOwner = (
    wordId: string | null | undefined,
    excludeUserId?: string
  ): LiveCollabPresence | null => {
    if (!wordId) return null;
    for (const entry of buildDeduplicatedPresence()) {
      if (excludeUserId && entry.userId === excludeUserId) continue;
      if (entry.activeWordId === wordId) return entry;
    }
    return null;
  };

  const broadcastPresence = () => {
    nsp.emit('presence:snapshot', {
      players: buildDeduplicatedPresence(),
      serverTime: Date.now(),
    });
  };

  // Lightweight HTTP summary for quick online count inspection
  app.get('/api/collab-crossword/presence', (_req, res) => {
    const players = buildDeduplicatedPresence();
    res.json({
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
    if (!pool && !isPreviewRelayHost(req)) {
      res.status(503).json({
        seats: listSortedSeats(),
        cells: relayState.cells,
        chat: relayState.chat,
        backend: 'mysql-reconnecting',
      });
      return;
    }
    res.json({
      seats: listSortedSeats(),
      cells: relayState.cells,
      chat: relayState.chat,
      backend: pool ? 'mysql' : 'preview',
    });
  });

  // Atomic exclusive color seat claim & one-time color change with full answer recoloring
  app.post('/api/collab-crossword/claim-color', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId);
    if (!authRes.ok) return;

    const userId = authRes.userId;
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
             FROM collab_crossword_seats
            WHERE color_id = ? OR user_id = ?
            FOR UPDATE`,
          [colorId, userId]
        );

        const targetRow = rows.find((r) => String(r.color_id) === colorId);
        if (targetRow && String(targetRow.user_id) !== userId) {
          await conn.rollback();
          // Keep in-memory cache accurate so other clients see the owner
          relayState.seats[colorId] = {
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
          nsp.emit('collab:seats', { seats: listSortedSeats() });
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
          await conn.execute(`DELETE FROM collab_crossword_seats WHERE user_id = ? AND color_id != ?`, [
            userId,
            colorId,
          ]);
        }

        await conn.execute(
          `INSERT INTO collab_crossword_seats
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
            `UPDATE collab_crossword_cells SET color_id = ?, color_hex = ? WHERE user_id = ?`,
            [colorId, colorHex, userId]
          );
          await conn.execute(
            `UPDATE collab_crossword_chat SET color_id = ?, color_hex = ? WHERE user_id = ?`,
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
      // Preview / file relay mode
      const existingTarget = relayState.seats[colorId];
      if (existingTarget && existingTarget.userId !== userId) {
        res.status(409).json({
          ok: false,
          reason: 'TAKEN',
          message: `That colour was just claimed by ${existingTarget.displayName}. Please choose another colour.`,
        });
        return;
      }

      const existingUserSeat = Object.values(relayState.seats).find((s) => s.userId === userId) || null;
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

    // Update authoritative in-memory state after durable persistence succeeds
    if (oldColorId && oldColorId !== colorId) {
      delete relayState.seats[oldColorId];
    }
    for (const [cid, s] of Object.entries(relayState.seats)) {
      if (cid !== colorId && s.userId === userId) {
        delete relayState.seats[cid];
      }
    }
    relayState.seats[colorId] = finalSeat;

    // Recolor all of this player's existing answers and chat messages when changing colour
    const recoloredPatch: Record<string, RelayCollabCell> = {};
    if (isColorChange) {
      for (const [cellKey, cell] of Object.entries(relayState.cells)) {
        if (cell.userId === userId) {
          const updatedCell: RelayCollabCell = {
            ...cell,
            colorId,
            colorHex,
          };
          relayState.cells[cellKey] = updatedCell;
          recoloredPatch[cellKey] = updatedCell;
        }
      }
      for (let i = 0; i < relayState.chat.length; i++) {
        if (relayState.chat[i].userId === userId) {
          relayState.chat[i] = {
            ...relayState.chat[i],
            colorId,
            colorHex,
          };
        }
      }
    }

    // Update any live Socket.IO presence entries for this player
    let presenceUpdated = false;
    for (const entry of activeSockets.values()) {
      if (entry.userId === userId) {
        entry.colorId = colorId;
        entry.colorHex = colorHex;
        entry.darkHex = darkHex;
        entry.displayName = displayName;
        entry.updatedAt = now;
        presenceUpdated = true;
      }
    }

    if (!pool) {
      saveRelayState(relayState);
    }

    nsp.emit('collab:seats', { seats: listSortedSeats() });
    const recoloredCellsCount = Object.keys(recoloredPatch).length;
    if (recoloredCellsCount > 0) {
      nsp.emit('collab:cells-patch', { patch: recoloredPatch });
    }
    if (isColorChange) {
      nsp.emit('collab:chat-recolor', { userId, colorId, colorHex });
    }
    if (presenceUpdated) {
      broadcastPresence();
    }

    res.json({
      ok: true,
      seat: finalSeat,
      changedColor: isColorChange,
      recoloredCellsCount,
      recoloredPatch,
    });
  });

  app.post('/api/collab-crossword/release-color', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId);
    if (!authRes.ok) return;

    const userId = authRes.userId;
    const colorId = String(body.colorId || '').trim();
    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId)) {
      res.status(400).json({ ok: false });
      return;
    }
    const existing = relayState.seats[colorId];
    if (existing && existing.userId === userId) {
      if (existing.colorChanged || existing.lettersPlaced > 0) {
        res.status(403).json({
          ok: false,
          message: 'Colour seats cannot be released after placing answers or using your one-time change.',
        });
        return;
      }
      delete relayState.seats[colorId];
      const pool = authRes.useMysql ? getMysqlPool() : null;
      if (pool) {
        await pool
          .execute(`DELETE FROM collab_crossword_seats WHERE color_id = ? AND user_id = ?`, [
            colorId,
            userId,
          ])
          .catch((err) => console.error('[CollabCrossword] MySQL release-color error:', err));
      } else {
        saveRelayState(relayState);
      }
      nsp.emit('collab:seats', { seats: listSortedSeats() });
    }
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/seat-stats', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId);
    if (!authRes.ok) return;

    const userId = authRes.userId;
    const colorId = String(body.colorId || '').trim();
    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId)) {
      res.status(400).json({ ok: false });
      return;
    }
    const existing = relayState.seats[colorId];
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
          `UPDATE collab_crossword_seats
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
      saveRelayState(relayState);
    }

    nsp.emit('collab:seats', { seats: listSortedSeats() });
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/cells', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId);
    if (!authRes.ok) return;

    const userId = authRes.userId;
    const colorId = String(body.colorId || '').trim();
    const colorHex = String(body.colorHex || '').trim();
    const displayName = sanitizeDisplayName(body.displayName);
    const edits = Array.isArray(body.edits) ? body.edits.slice(0, 200) : [];
    const activeWordId =
      typeof body.activeWordId === 'string' && body.activeWordId.trim()
        ? body.activeWordId.trim().slice(0, 32)
        : null;

    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex)) {
      res.status(400).json({ ok: false });
      return;
    }

    const clueOwner = findClueOwner(activeWordId, userId);
    if (clueOwner) {
      res.status(409).json({
        ok: false,
        reason: 'CLUE_IN_USE',
        message: `That clue is currently being used by ${clueOwner.displayName}.`,
      });
      return;
    }

    const patch: Record<string, RelayCollabCell | null> = {};
    const upserts: Array<{ key: string; entry: RelayCollabCell }> = [];
    const deletes: string[] = [];
    const now = Date.now();
    for (const rawEdit of edits) {
      if (!rawEdit || typeof rawEdit !== 'object') continue;
      const e = rawEdit as Record<string, unknown>;
      const row = Number(e.row);
      const col = Number(e.col);
      if (!Number.isFinite(row) || !Number.isFinite(col)) continue;
      const r = Math.max(0, Math.min(400, Math.floor(row)));
      const c = Math.max(0, Math.min(400, Math.floor(col)));
      const letter = String(e.letter || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
      const key = `${r},${c}`;
      if (letter) {
        const entry: RelayCollabCell = {
          letter,
          colorId,
          colorHex,
          userId,
          displayName,
          updatedAtMs: now,
        };
        relayState.cells[key] = entry;
        patch[key] = entry;
        upserts.push({ key, entry });
      } else {
        delete relayState.cells[key];
        patch[key] = null;
        deletes.push(key);
      }
    }

    const pool = authRes.useMysql ? getMysqlPool() : null;
    if (pool) {
      try {
        for (const item of upserts) {
          await pool.execute(
            `INSERT INTO collab_crossword_cells
               (cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               letter = VALUES(letter),
               color_id = VALUES(color_id),
               color_hex = VALUES(color_hex),
               user_id = VALUES(user_id),
               display_name = VALUES(display_name),
               updated_at_ms = VALUES(updated_at_ms)`,
            [
              item.key,
              item.entry.letter,
              item.entry.colorId,
              item.entry.colorHex,
              item.entry.userId,
              item.entry.displayName,
              item.entry.updatedAtMs,
            ]
          );
        }
        for (const key of deletes) {
          await pool.execute(`DELETE FROM collab_crossword_cells WHERE cell_key = ?`, [key]);
        }
      } catch (err) {
        console.error('[CollabCrossword] MySQL cells write error:', err);
      }
    } else {
      saveRelayState(relayState);
    }

    nsp.emit('collab:cells-patch', { patch });
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/chat', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const claimedUserId = String(body.userId || '').trim();
    const authRes = await authorizeWriteRequest(req, res, claimedUserId);
    if (!authRes.ok) return;

    const userId = authRes.userId;
    const rawColorId = String(body.colorId || '').trim();
    const colorId = rawColorId && VALID_COLOR_ID_RE.test(rawColorId) ? rawColorId : '';
    const rawHex = String(body.colorHex || '').trim();
    const colorHex = VALID_HEX_RE.test(rawHex) ? rawHex : '#6D28D9';
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 400) : '';

    if (!VALID_UID_RE.test(userId) || !text) {
      res.status(400).json({ ok: false });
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

    relayState.chat.push(msg);
    if (relayState.chat.length > 150) {
      relayState.chat = relayState.chat.slice(-150);
    }

    const pool = authRes.useMysql ? getMysqlPool() : null;
    if (pool) {
      await pool
        .execute(
          `INSERT INTO collab_crossword_chat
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
      saveRelayState(relayState);
    }

    nsp.emit('collab:chat-message', { message: msg });
    res.json({ ok: true, message: msg });
  });

  // Admin-only endpoint to reset all placed letters on the shared collaborative board
  app.post('/api/collab-crossword/admin-reset', async (req, res) => {
    const pool = await ensureMysqlHydrated();
    const preview = isPreviewRelayHost(req);
    const verified = await verifyFirebaseBearerToken(req);

    if (!isVerifiedAdminUser(verified)) {
      if (!preview) {
        res.status(403).json({ ok: false, message: 'Admin privileges required.' });
        return;
      }
      // On preview hosts without a Bearer token, reject non-admin tokens if one was supplied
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

    if (pool) {
      try {
        await pool.execute('DELETE FROM collab_crossword_cells');
      } catch (err) {
        console.error('[CollabCrossword] MySQL admin-reset error:', err);
        res.status(500).json({ ok: false, message: 'Could not reset board right now.' });
        return;
      }
    }

    relayState.cells = {};
    if (!pool) {
      saveRelayState(relayState);
    }

    nsp.emit('collab:board-reset', { serverTime: Date.now() });
    res.json({ ok: true });
  });

  // Admin-only endpoint to restore Colossal Co-Op seats, cells, and chat from a Firestore snapshot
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
        lastActiveMs: Number.isFinite(Number(s.lastActiveMs)) && Number(s.lastActiveMs) > 0 ? Math.floor(Number(s.lastActiveMs)) : now,
        createdAtMs: Number.isFinite(Number(s.createdAtMs)) && Number(s.createdAtMs) > 0 ? Math.floor(Number(s.createdAtMs)) : now,
      });
    }

    const CELL_KEY_RE = /^(\d{1,3}),(\d{1,3})$/;
    const cleanCells: Array<{ key: string; entry: RelayCollabCell }> = [];
    for (const [rawKey, rawVal] of Object.entries(rawCellsObj)) {
      if (cleanCells.length >= 60000) break;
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
      if (!messageId || !VALID_UID_RE.test(userId) || !text) continue;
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
            `INSERT IGNORE INTO collab_crossword_seats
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
            `UPDATE collab_crossword_seats
                SET letters_placed = GREATEST(letters_placed, ?),
                    words_solved = GREATEST(words_solved, ?),
                    color_changed = GREATEST(color_changed, ?),
                    last_active_ms = GREATEST(last_active_ms, ?)
              WHERE user_id = ?`,
            [s.lettersPlaced, s.wordsSolved, s.colorChanged ? 1 : 0, s.lastActiveMs, s.userId]
          );
        }

        // Batch-insert restored cells in chunks of 200 (never overwrites newer MySQL edits)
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
            `INSERT IGNORE INTO collab_crossword_cells
               (cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms)
             VALUES ${placeholders}`,
            params
          );
        }

        for (const msg of cleanChat) {
          await conn.execute(
            `INSERT IGNORE INTO collab_crossword_chat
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
      // Re-hydrate in-memory state cleanly from MySQL so cache matches DB 100%
      mysqlHydrated = false;
      await ensureMysqlHydrated();
    } else {
      // Merge into preview relayState without overwriting existing entries
      for (const s of cleanSeats) {
        const userTaken = Object.values(relayState.seats).find((x) => x.userId === s.userId);
        if (userTaken) {
          userTaken.lettersPlaced = Math.max(userTaken.lettersPlaced, s.lettersPlaced);
          userTaken.wordsSolved = Math.max(userTaken.wordsSolved, s.wordsSolved);
          userTaken.colorChanged = Boolean(userTaken.colorChanged || s.colorChanged);
          userTaken.lastActiveMs = Math.max(userTaken.lastActiveMs, s.lastActiveMs);
        } else if (!relayState.seats[s.colorId]) {
          relayState.seats[s.colorId] = s;
        }
      }
      for (const item of cleanCells) {
        if (!relayState.cells[item.key]) {
          relayState.cells[item.key] = item.entry;
        }
      }
      const chatById = new Map<string, RelayCollabChatMessage>();
      for (const m of relayState.chat) chatById.set(m.messageId, m);
      for (const m of cleanChat) {
        if (!chatById.has(m.messageId)) chatById.set(m.messageId, m);
      }
      relayState.chat = Array.from(chatById.values())
        .sort((a, b) => a.createdAtMs - b.createdAtMs)
        .slice(-150);
      saveRelayState(relayState);
    }

    const sortedSeats = listSortedSeats();
    nsp.emit('collab:seats', { seats: sortedSeats });
    nsp.emit('collab:cells-patch', { patch: relayState.cells });

    res.json({
      ok: true,
      imported: {
        seats: cleanSeats.length,
        cells: cleanCells.length,
        chat: cleanChat.length,
      },
      state: {
        seats: sortedSeats,
        cells: relayState.cells,
        chat: relayState.chat,
      },
    });
  });

  nsp.on('connection', (socket: Socket) => {
    // Immediately send current online player cursors to newly connected viewer/player
    socket.emit('presence:snapshot', {
      players: buildDeduplicatedPresence(),
      serverTime: Date.now(),
    });

    socket.on('presence:join', (payload: Record<string, unknown>) => {
      if (!payload || typeof payload !== 'object') return;
      const clean = sanitizePresencePayload(socket.id, payload);
      if (!clean) return;
      const requestedWordId = clean.activeWordId;
      const owner = findClueOwner(requestedWordId, clean.userId);
      if (owner && requestedWordId) {
        clean.activeWordId = null;
        activeSockets.set(socket.id, clean);
        broadcastPresence();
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
      broadcastPresence();
    });

    socket.on('presence:cursor', (payload: Record<string, unknown>) => {
      const existing = activeSockets.get(socket.id);
      if (!existing || !payload || typeof payload !== 'object') return;
      const row = Number(payload.row);
      const col = Number(payload.col);
      if (!Number.isFinite(row) || !Number.isFinite(col)) return;
      const requestedWordId =
        typeof payload.activeWordId === 'string' && payload.activeWordId.trim()
          ? payload.activeWordId.trim().slice(0, 32)
          : null;
      const owner = findClueOwner(requestedWordId, existing.userId);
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
      socket.broadcast.emit('presence:cursor-update', existing);
    });

    // Sub-50ms optimistic cell broadcast (Firestore remains authoritative durable persistence)
    socket.on('cell:update', (payload: Record<string, unknown>) => {
      const existing = activeSockets.get(socket.id);
      if (!existing || !payload || typeof payload !== 'object') return;
      const requestedWordId =
        typeof payload.wordId === 'string' && payload.wordId.trim()
          ? payload.wordId.trim().slice(0, 32)
          : existing.activeWordId;
      const owner = findClueOwner(requestedWordId, existing.userId);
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
      socket.broadcast.emit('cell:remote', {
        row: Math.max(0, Math.min(400, Math.floor(row))),
        col: Math.max(0, Math.min(400, Math.floor(col))),
        letter,
        userId: existing.userId,
        displayName: existing.displayName,
        colorId: existing.colorId,
        colorHex: existing.colorHex,
        updatedAt: Date.now(),
      });
    });

    socket.on('presence:leave', () => {
      if (activeSockets.delete(socket.id)) {
        broadcastPresence();
      }
    });

    socket.on('disconnect', () => {
      if (activeSockets.delete(socket.id)) {
        broadcastPresence();
      }
    });
  });

  return { nsp };
}
