import { GridScale, SCALE_CONFIG } from './crosswordGenerator';

export interface SavedScaleState {
  userGrid: Record<string, string>;
  revealedCells: Record<string, boolean>;
  hintsUsed: number;
  elapsedSeconds: number;
  solvedTodayDate?: string;
  secretRevealed?: boolean;
  secretCompleted?: boolean;
  lastCompletedWordId?: string;
  lastCompletedAt?: number;
}

export interface MpColossalTransferFile {
  format: 'mp-colossal-save';
  version: 1 | 2;
  exportedAt: string;
  exportedBy?: string;
  scale: GridScale;
  scaleLabel: string;
  gridSize: number;
  summary: {
    filledCells: number;
    solvedWords: number;
    totalWords: number;
    hintsUsed: number;
    elapsedSeconds: number;
  };
  state: SavedScaleState;
}

const MAGIC = [0x4d, 0x50, 0x43, 0x32] as const; // "MPC2"
const FLAG_RAW = 0x00;
const FLAG_GZIP = 0x01;

const VALID_SCALES: ReadonlySet<string> = new Set<GridScale>([
  'colossal2',
  'colossal',
  'grand',
  'district',
]);
const CELL_KEY_REGEX = /^(\d{1,3}),(\d{1,3})$/;
const SINGLE_LETTER_REGEX = /^[A-Z]$/;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB raw/compressed input guard
const MAX_DECOMPRESSED_BYTES = 4 * 1024 * 1024; // 4 MB decompressed guard (prevents zip bombs)
const MAX_TOTAL_CELLS = 160_000; // Upper bound safely above 320x320 (102,400)

interface CompactMetaV2 {
  v: 2;
  s: GridScale;
  t: number;
  b?: string;
  h: number;
  e: number;
  sw: number;
  tw: number;
  fc: number;
  sd?: string;
  sr?: 1;
  sc?: 1;
  lw?: string;
  la?: number;
}

function getBoundsForScale(scale: GridScale): { maxRow: number; maxCol: number } {
  const cfg = SCALE_CONFIG[scale];
  // Account for the hidden 25-row bonus extension on colossal (200 + 25 = 225)
  const maxRow = scale === 'colossal' ? cfg.size + 30 : cfg.size;
  const maxCol = cfg.size;
  return { maxRow, maxCol };
}

function writeVarint(out: number[], value: number): void {
  let v = value >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

function readVarint(bytes: Uint8Array, offset: number): { value: number; nextOffset: number } | null {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < bytes.length && shift <= 28) {
    const b = bytes[pos++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return { value: result >>> 0, nextOffset: pos };
    }
    shift += 7;
  }
  return null;
}

async function gzipCompress(data: Uint8Array): Promise<Uint8Array | null> {
  // Small saves are already tiny (< 1 KB raw) — skip gzip for instant <1 ms downloads
  if (data.byteLength < 1024 || typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([data as unknown as BlobPart])
      .stream()
      .pipeThrough(new CompressionStream('gzip'));

    const compressPromise = new Response(stream).arrayBuffer().then((buf) => new Uint8Array(buf));
    const timeoutPromise = new Promise<null>((resolve) => {
      globalThis.setTimeout(() => resolve(null), 1500);
    });
    return await Promise.race([compressPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

async function gzipDecompress(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([data as unknown as BlobPart])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_DECOMPRESSED_BYTES) {
          await reader.cancel();
          return null;
        }
        chunks.push(value);
      }
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged;
  } catch {
    return null;
  }
}

/**
 * Encodes an MP Colossal transfer state into the compact binary MPC2 format:
 * - Row-major contiguous runs of ASCII letters ('A'-'Z' unrevealed, 'a'-'z' revealed, '_' revealed-empty)
 * - Varint-encoded gap offsets between runs
 * - Browser-native gzip compression (reduces a fully filled 320x320 board from ~600 KB+ down to ~10-15 KB)
 */
export async function encodeCompactTransferFile(
  payload: MpColossalTransferFile
): Promise<Uint8Array> {
  const { maxRow, maxCol } = getBoundsForScale(payload.scale);
  const st = payload.state;

  // Collect all occupied/revealed cells sorted by linear index (row * maxCol + col)
  const cellMap = new Map<number, number>();
  for (const [key, val] of Object.entries(st.userGrid || {})) {
    const m = CELL_KEY_REGEX.exec(key);
    if (!m) continue;
    const r = Number(m[1]);
    const c = Number(m[2]);
    if (r < 0 || r >= maxRow || c < 0 || c >= maxCol) continue;
    const upper = typeof val === 'string' ? val.trim().toUpperCase() : '';
    if (!SINGLE_LETTER_REGEX.test(upper)) continue;
    const revealed = st.revealedCells?.[key] === true;
    const code = revealed ? upper.charCodeAt(0) + 32 : upper.charCodeAt(0); // 'a'-'z' if revealed, 'A'-'Z' otherwise
    cellMap.set(r * maxCol + c, code);
  }
  for (const [key, val] of Object.entries(st.revealedCells || {})) {
    if (val !== true) continue;
    const m = CELL_KEY_REGEX.exec(key);
    if (!m) continue;
    const r = Number(m[1]);
    const c = Number(m[2]);
    if (r < 0 || r >= maxRow || c < 0 || c >= maxCol) continue;
    const idx = r * maxCol + c;
    if (!cellMap.has(idx)) {
      cellMap.set(idx, 95); // '_' = revealed cell without letter
    }
  }

  const sortedIndices = Array.from(cellMap.keys()).sort((a, b) => a - b);

  // Build contiguous runs
  const runs: Array<{ startIdx: number; bytes: number[] }> = [];
  for (let i = 0; i < sortedIndices.length; i++) {
    const idx = sortedIndices[i];
    const code = cellMap.get(idx)!;
    const prevRun = runs[runs.length - 1];
    if (prevRun && idx === prevRun.startIdx + prevRun.bytes.length) {
      prevRun.bytes.push(code);
    } else {
      runs.push({ startIdx: idx, bytes: [code] });
    }
  }

  const meta: CompactMetaV2 = {
    v: 2,
    s: payload.scale,
    t: Date.parse(payload.exportedAt) || Date.now(),
    ...(payload.exportedBy ? { b: payload.exportedBy.slice(0, 48) } : {}),
    h: Math.max(0, Math.floor(st.hintsUsed || 0)),
    e: Math.max(0, Math.floor(st.elapsedSeconds || 0)),
    sw: Math.max(0, Math.floor(payload.summary.solvedWords || 0)),
    tw: Math.max(0, Math.floor(payload.summary.totalWords || 0)),
    fc: Object.keys(st.userGrid || {}).length,
    ...(st.solvedTodayDate ? { sd: st.solvedTodayDate } : {}),
    ...(payload.scale === 'colossal' && st.secretRevealed ? { sr: 1 } : {}),
    ...(payload.scale === 'colossal' && st.secretCompleted ? { sc: 1 } : {}),
    ...(st.lastCompletedWordId ? { lw: st.lastCompletedWordId.slice(0, 64) } : {}),
    ...(st.lastCompletedAt ? { la: Math.floor(st.lastCompletedAt) } : {}),
  };

  const encoder = new TextEncoder();
  const metaBytes = encoder.encode(JSON.stringify(meta));

  const body: number[] = [];
  writeVarint(body, metaBytes.length);
  for (let i = 0; i < metaBytes.length; i++) {
    body.push(metaBytes[i]);
  }

  writeVarint(body, runs.length);
  let cursor = 0;
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    const gap = i === 0 ? run.startIdx : run.startIdx - cursor - 1;
    writeVarint(body, gap);
    writeVarint(body, run.bytes.length);
    for (let j = 0; j < run.bytes.length; j++) {
      body.push(run.bytes[j]);
    }
    cursor = run.startIdx + run.bytes.length - 1;
  }

  const rawBody = new Uint8Array(body);
  const compressed = await gzipCompress(rawBody);
  const useGzip = compressed !== null && compressed.byteLength < rawBody.byteLength;
  const finalPayload = useGzip ? compressed : rawBody;

  const out = new Uint8Array(5 + finalPayload.byteLength);
  out[0] = MAGIC[0];
  out[1] = MAGIC[1];
  out[2] = MAGIC[2];
  out[3] = MAGIC[3];
  out[4] = useGzip ? FLAG_GZIP : FLAG_RAW;
  out.set(finalPayload, 5);
  return out;
}

function parseLegacyJsonTransfer(rawText: string): {
  data: MpColossalTransferFile | null;
  error: string | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      data: null,
      error: 'Invalid save file. Please select a save file downloaded from MP Colossal.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { data: null, error: 'Unrecognised save file format.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'mp-colossal-save' || obj.version !== 1) {
    return {
      data: null,
      error: 'This file is not a valid MP Colossal crossword save (.mpcolossal or .mpcolossal.json).',
    };
  }

  const rawScale = typeof obj.scale === 'string' ? obj.scale : '';
  if (!VALID_SCALES.has(rawScale)) {
    return { data: null, error: 'The save file specifies an unsupported grid scale.' };
  }
  const scale = rawScale as GridScale;
  const cfg = SCALE_CONFIG[scale];
  const { maxRow, maxCol } = getBoundsForScale(scale);

  const rawState = obj.state;
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    return { data: null, error: 'Save file is missing crossword board state.' };
  }
  const st = rawState as Record<string, unknown>;

  const sanitizedUserGrid: Record<string, string> = {};
  if (st.userGrid && typeof st.userGrid === 'object' && !Array.isArray(st.userGrid)) {
    for (const [key, val] of Object.entries(st.userGrid as Record<string, unknown>)) {
      const m = CELL_KEY_REGEX.exec(key);
      if (!m) continue;
      const r = Number(m[1]);
      const c = Number(m[2]);
      if (r < 0 || r >= maxRow || c < 0 || c >= maxCol) continue;
      if (typeof val !== 'string') continue;
      const upper = val.trim().toUpperCase();
      if (SINGLE_LETTER_REGEX.test(upper)) {
        sanitizedUserGrid[`${r},${c}`] = upper;
      }
    }
  }

  const sanitizedRevealed: Record<string, boolean> = {};
  if (
    st.revealedCells &&
    typeof st.revealedCells === 'object' &&
    !Array.isArray(st.revealedCells)
  ) {
    for (const [key, val] of Object.entries(st.revealedCells as Record<string, unknown>)) {
      if (val !== true) continue;
      const m = CELL_KEY_REGEX.exec(key);
      if (!m) continue;
      const r = Number(m[1]);
      const c = Number(m[2]);
      if (r < 0 || r >= maxRow || c < 0 || c >= maxCol) continue;
      sanitizedRevealed[`${r},${c}`] = true;
    }
  }

  const hintsUsed = Number.isFinite(Number(st.hintsUsed))
    ? Math.max(0, Math.min(100000, Math.floor(Number(st.hintsUsed))))
    : 0;
  const elapsedSeconds = Number.isFinite(Number(st.elapsedSeconds))
    ? Math.max(0, Math.min(36000000, Math.floor(Number(st.elapsedSeconds))))
    : 0;
  const lastCompletedAt = Number.isFinite(Number(st.lastCompletedAt))
    ? Math.max(0, Math.floor(Number(st.lastCompletedAt)))
    : undefined;
  const lastCompletedWordId =
    typeof st.lastCompletedWordId === 'string' && st.lastCompletedWordId.length <= 64
      ? st.lastCompletedWordId
      : undefined;
  const solvedTodayDate =
    typeof st.solvedTodayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.solvedTodayDate)
      ? st.solvedTodayDate
      : undefined;

  const cleanState: SavedScaleState = {
    userGrid: sanitizedUserGrid,
    revealedCells: sanitizedRevealed,
    hintsUsed,
    elapsedSeconds,
    ...(solvedTodayDate ? { solvedTodayDate } : {}),
    ...(scale === 'colossal' && st.secretRevealed === true ? { secretRevealed: true } : {}),
    ...(scale === 'colossal' && st.secretCompleted === true ? { secretCompleted: true } : {}),
    ...(lastCompletedWordId ? { lastCompletedWordId } : {}),
    ...(lastCompletedAt ? { lastCompletedAt } : {}),
  };

  const rawSummary =
    obj.summary && typeof obj.summary === 'object' && !Array.isArray(obj.summary)
      ? (obj.summary as Record<string, unknown>)
      : {};

  const filledCells = Object.keys(sanitizedUserGrid).length;
  const solvedWords = Number.isFinite(Number(rawSummary.solvedWords))
    ? Math.max(0, Math.floor(Number(rawSummary.solvedWords)))
    : 0;
  const totalWords = Number.isFinite(Number(rawSummary.totalWords))
    ? Math.max(0, Math.floor(Number(rawSummary.totalWords)))
    : 0;

  const exportedBy =
    typeof obj.exportedBy === 'string' && obj.exportedBy.trim().length > 0
      ? obj.exportedBy.trim().slice(0, 48)
      : undefined;

  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : new Date().toISOString();

  return {
    data: {
      format: 'mp-colossal-save',
      version: 1,
      exportedAt,
      exportedBy,
      scale,
      scaleLabel: cfg.label,
      gridSize: cfg.size,
      summary: {
        filledCells,
        solvedWords,
        totalWords,
        hintsUsed,
        elapsedSeconds,
      },
      state: cleanState,
    },
    error: null,
  };
}

async function parseCompactTransferV2(bytes: Uint8Array): Promise<{
  data: MpColossalTransferFile | null;
  error: string | null;
}> {
  if (bytes.byteLength < 6) {
    return { data: null, error: 'Corrupted MP Colossal save file (too short).' };
  }
  const flag = bytes[4];
  if (flag !== FLAG_RAW && flag !== FLAG_GZIP) {
    return { data: null, error: 'Unsupported compression flag in save file.' };
  }

  let body: Uint8Array;
  const payloadSlice = bytes.subarray(5);
  if (flag === FLAG_GZIP) {
    const inflated = await gzipDecompress(payloadSlice);
    if (!inflated) {
      return {
        data: null,
        error: 'Could not decompress save file. The file may be corrupted or incomplete.',
      };
    }
    body = inflated;
  } else {
    body = payloadSlice;
  }

  const metaLenRes = readVarint(body, 0);
  if (!metaLenRes || metaLenRes.value === 0 || metaLenRes.value > 16_384) {
    return { data: null, error: 'Corrupted save file metadata header.' };
  }
  const metaStart = metaLenRes.nextOffset;
  const metaEnd = metaStart + metaLenRes.value;
  if (metaEnd > body.byteLength) {
    return { data: null, error: 'Truncated save file metadata.' };
  }

  let metaObj: Record<string, unknown>;
  try {
    const decoder = new TextDecoder();
    const parsed = JSON.parse(decoder.decode(body.subarray(metaStart, metaEnd)));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { data: null, error: 'Invalid save file metadata object.' };
    }
    metaObj = parsed as Record<string, unknown>;
  } catch {
    return { data: null, error: 'Malformed save file metadata.' };
  }

  if (metaObj.v !== 2) {
    return { data: null, error: 'Unsupported MP Colossal save version.' };
  }
  const rawScale = typeof metaObj.s === 'string' ? metaObj.s : '';
  if (!VALID_SCALES.has(rawScale)) {
    return { data: null, error: 'The save file specifies an unsupported grid scale.' };
  }
  const scale = rawScale as GridScale;
  const cfg = SCALE_CONFIG[scale];
  const { maxRow, maxCol } = getBoundsForScale(scale);
  const maxIndex = maxRow * maxCol;

  const runCountRes = readVarint(body, metaEnd);
  if (!runCountRes || runCountRes.value > MAX_TOTAL_CELLS) {
    return { data: null, error: 'Invalid board run table in save file.' };
  }

  const userGrid: Record<string, string> = {};
  const revealedCells: Record<string, boolean> = {};
  let pos = runCountRes.nextOffset;
  let cursor = 0;
  let decodedCount = 0;

  for (let i = 0; i < runCountRes.value; i++) {
    const gapRes = readVarint(body, pos);
    if (!gapRes) return { data: null, error: 'Corrupted cell gap in save file.' };
    pos = gapRes.nextOffset;

    const lenRes = readVarint(body, pos);
    if (!lenRes || lenRes.value === 0) {
      return { data: null, error: 'Corrupted cell run length in save file.' };
    }
    pos = lenRes.nextOffset;

    const runStart = i === 0 ? gapRes.value : cursor + 1 + gapRes.value;
    const runLen = lenRes.value;
    if (
      pos + runLen > body.byteLength ||
      runStart + runLen > maxIndex ||
      decodedCount + runLen > MAX_TOTAL_CELLS
    ) {
      return { data: null, error: 'Save file cell coordinates exceed grid bounds.' };
    }

    for (let j = 0; j < runLen; j++) {
      const code = body[pos++];
      const idx = runStart + j;
      const r = Math.floor(idx / maxCol);
      const c = idx % maxCol;
      const key = `${r},${c}`;
      if (code >= 65 && code <= 90) {
        // 'A'-'Z' unrevealed
        userGrid[key] = String.fromCharCode(code);
      } else if (code >= 97 && code <= 122) {
        // 'a'-'z' revealed
        userGrid[key] = String.fromCharCode(code - 32);
        revealedCells[key] = true;
      } else if (code === 95) {
        // '_' revealed-only
        revealedCells[key] = true;
      } else {
        return { data: null, error: 'Invalid letter encoding inside save file.' };
      }
    }

    cursor = runStart + runLen - 1;
    decodedCount += runLen;
  }

  const hintsUsed = Number.isFinite(Number(metaObj.h))
    ? Math.max(0, Math.min(100000, Math.floor(Number(metaObj.h))))
    : 0;
  const elapsedSeconds = Number.isFinite(Number(metaObj.e))
    ? Math.max(0, Math.min(36000000, Math.floor(Number(metaObj.e))))
    : 0;
  const solvedWords = Number.isFinite(Number(metaObj.sw))
    ? Math.max(0, Math.floor(Number(metaObj.sw)))
    : 0;
  const totalWords = Number.isFinite(Number(metaObj.tw))
    ? Math.max(0, Math.floor(Number(metaObj.tw)))
    : 0;
  const lastCompletedAt = Number.isFinite(Number(metaObj.la))
    ? Math.max(0, Math.floor(Number(metaObj.la)))
    : undefined;
  const lastCompletedWordId =
    typeof metaObj.lw === 'string' && metaObj.lw.length <= 64 ? metaObj.lw : undefined;
  const solvedTodayDate =
    typeof metaObj.sd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(metaObj.sd)
      ? metaObj.sd
      : undefined;
  const exportedBy =
    typeof metaObj.b === 'string' && metaObj.b.trim().length > 0
      ? metaObj.b.trim().slice(0, 48)
      : undefined;
  const exportedMs = Number(metaObj.t);
  const exportedAt =
    Number.isFinite(exportedMs) && exportedMs > 0
      ? new Date(exportedMs).toISOString()
      : new Date().toISOString();

  const cleanState: SavedScaleState = {
    userGrid,
    revealedCells,
    hintsUsed,
    elapsedSeconds,
    ...(solvedTodayDate ? { solvedTodayDate } : {}),
    ...(scale === 'colossal' && metaObj.sr === 1 ? { secretRevealed: true } : {}),
    ...(scale === 'colossal' && metaObj.sc === 1 ? { secretCompleted: true } : {}),
    ...(lastCompletedWordId ? { lastCompletedWordId } : {}),
    ...(lastCompletedAt ? { lastCompletedAt } : {}),
  };

  return {
    data: {
      format: 'mp-colossal-save',
      version: 2,
      exportedAt,
      exportedBy,
      scale,
      scaleLabel: cfg.label,
      gridSize: cfg.size,
      summary: {
        filledCells: Object.keys(userGrid).length,
        solvedWords,
        totalWords,
        hintsUsed,
        elapsedSeconds,
      },
      state: cleanState,
    },
    error: null,
  };
}

/**
 * Decodes either the compact binary MPC2 format (.mpcolossal) or legacy v1 JSON (.mpcolossal.json).
 */
export async function decodeTransferBuffer(buffer: ArrayBuffer): Promise<{
  data: MpColossalTransferFile | null;
  error: string | null;
}> {
  if (!buffer || buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    return { data: null, error: 'File is empty or exceeds the 5 MB safety limit.' };
  }

  const bytes = new Uint8Array(buffer);
  const isMpc2 =
    bytes.byteLength >= 5 &&
    bytes[0] === MAGIC[0] &&
    bytes[1] === MAGIC[1] &&
    bytes[2] === MAGIC[2] &&
    bytes[3] === MAGIC[3];

  if (isMpc2) {
    return parseCompactTransferV2(bytes);
  }

  // Fallback to legacy v1 JSON format (.mpcolossal.json)
  try {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return parseLegacyJsonTransfer(text);
  } catch {
    return {
      data: null,
      error: 'Unrecognised file format. Please select a save file downloaded from MP Colossal.',
    };
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
