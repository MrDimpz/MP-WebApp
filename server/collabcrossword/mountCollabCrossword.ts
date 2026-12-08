import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import type { Server as SocketIOServer, Socket } from 'socket.io';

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

const VALID_COLOR_ID_RE = /^c(0[1-9]|[12][0-9]|30)$/;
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

  // Preview/dev relay state snapshot (returns empty on production hosts, where Firestore is authoritative)
  app.get('/api/collab-crossword/state', (req, res) => {
    if (!isPreviewRelayHost(req)) {
      res.json({ seats: [], cells: {}, chat: [] });
      return;
    }
    res.json({
      seats: listSortedSeats(),
      cells: relayState.cells,
      chat: relayState.chat,
    });
  });

  // Preview/dev atomic exclusive color seat claim (strictly gated to preview/dev hosts)
  app.post('/api/collab-crossword/claim-color', (req, res) => {
    if (!isPreviewRelayHost(req)) {
      res.status(403).json({ ok: false, reason: 'ERROR', message: 'Sign in with Firebase Auth required.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const userId = String(body.userId || '').trim();
    const colorId = String(body.colorId || '').trim();
    const colorHex = String(body.colorHex || '').trim();
    const previousColorId = typeof body.previousColorId === 'string' ? body.previousColorId.trim() : '';

    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex)) {
      res.status(400).json({ ok: false, reason: 'ERROR', message: 'Invalid color selection.' });
      return;
    }

    const existingTarget = relayState.seats[colorId];
    if (existingTarget && existingTarget.userId !== userId) {
      res.status(409).json({
        ok: false,
        reason: 'TAKEN',
        message: `That color was just claimed by ${existingTarget.displayName}. Please choose another color.`,
      });
      return;
    }

    let carriedLetters = existingTarget?.userId === userId ? existingTarget.lettersPlaced : 0;
    let carriedWords = existingTarget?.userId === userId ? existingTarget.wordsSolved : 0;
    const createdAtMs = existingTarget?.userId === userId ? existingTarget.createdAtMs : Date.now();

    if (previousColorId && previousColorId !== colorId && VALID_COLOR_ID_RE.test(previousColorId)) {
      const prevSeat = relayState.seats[previousColorId];
      if (prevSeat && prevSeat.userId === userId) {
        carriedLetters = Math.max(carriedLetters, prevSeat.lettersPlaced);
        carriedWords = Math.max(carriedWords, prevSeat.wordsSolved);
        delete relayState.seats[previousColorId];
      }
    }

    // Ensure one seat per user
    for (const [cid, s] of Object.entries(relayState.seats)) {
      if (cid !== colorId && s.userId === userId) {
        carriedLetters = Math.max(carriedLetters, s.lettersPlaced);
        carriedWords = Math.max(carriedWords, s.wordsSolved);
        delete relayState.seats[cid];
      }
    }

    const now = Date.now();
    const seat: RelayCollabSeat = {
      colorId,
      colorHex,
      userId,
      displayName: sanitizeDisplayName(body.displayName),
      avatarUrl: sanitizeAvatarUrl(body.avatarUrl),
      lettersPlaced: Math.max(0, Math.min(1000000, Math.floor(carriedLetters))),
      wordsSolved: Math.max(0, Math.min(100000, Math.floor(carriedWords))),
      lastActiveMs: now,
      createdAtMs,
    };

    relayState.seats[colorId] = seat;
    saveRelayState(relayState);
    nsp.emit('collab:seats', { seats: listSortedSeats() });
    res.json({ ok: true, seat });
  });

  app.post('/api/collab-crossword/release-color', (req, res) => {
    if (!isPreviewRelayHost(req)) {
      res.status(403).json({ ok: false });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const userId = String(body.userId || '').trim();
    const colorId = String(body.colorId || '').trim();
    if (!VALID_UID_RE.test(userId) || !VALID_COLOR_ID_RE.test(colorId)) {
      res.status(400).json({ ok: false });
      return;
    }
    const existing = relayState.seats[colorId];
    if (existing && existing.userId === userId) {
      delete relayState.seats[colorId];
      saveRelayState(relayState);
      nsp.emit('collab:seats', { seats: listSortedSeats() });
    }
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/seat-stats', (req, res) => {
    if (!isPreviewRelayHost(req)) {
      res.status(403).json({ ok: false });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const userId = String(body.userId || '').trim();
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
    saveRelayState(relayState);
    nsp.emit('collab:seats', { seats: listSortedSeats() });
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/cells', (req, res) => {
    if (!isPreviewRelayHost(req)) {
      res.status(403).json({ ok: false });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const userId = String(body.userId || '').trim();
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
      } else {
        delete relayState.cells[key];
        patch[key] = null;
      }
    }

    saveRelayState(relayState);
    nsp.emit('collab:cells-patch', { patch });
    res.json({ ok: true });
  });

  app.post('/api/collab-crossword/chat', (req, res) => {
    if (!isPreviewRelayHost(req)) {
      res.status(403).json({ ok: false });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const userId = String(body.userId || '').trim();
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
    saveRelayState(relayState);
    nsp.emit('collab:chat-message', { message: msg });
    res.json({ ok: true, message: msg });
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
