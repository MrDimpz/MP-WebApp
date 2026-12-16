import type { BoardSize, TileState } from './types';

export interface SymbolDescriptor {
  id: number;
  key: string;
  label: string;
  accent: string;
  tintBg: string;
}

export const TILE_SYMBOLS: readonly SymbolDescriptor[] = [
  { id: 0, key: 'crown', label: 'Crown', accent: '#B45309', tintBg: '#FEF3C7' },
  { id: 1, key: 'bolt', label: 'Bolt', accent: '#0369A1', tintBg: '#E0F2FE' },
  { id: 2, key: 'flame', label: 'Flame', accent: '#C2410C', tintBg: '#FFEDD5' },
  { id: 3, key: 'diamond', label: 'Gem', accent: '#BE123C', tintBg: '#FFE4E6' },
  { id: 4, key: 'anchor', label: 'Anchor', accent: '#1D4ED8', tintBg: '#DBEAFE' },
  { id: 5, key: 'clover', label: 'Clover', accent: '#047857', tintBg: '#D1FAE5' },
  { id: 6, key: 'crescent', label: 'Moon', accent: '#5B21B6', tintBg: '#EDE9FE' },
  { id: 7, key: 'compass', label: 'Compass', accent: '#0F766E', tintBg: '#CCFBF1' },
  { id: 8, key: 'star', label: 'Star', accent: '#A16207', tintBg: '#FEF9C3' },
  { id: 9, key: 'shield', label: 'Shield', accent: '#334155', tintBg: '#E2E8F0' },
  { id: 10, key: 'hourglass', label: 'Timer', accent: '#9A3412', tintBg: '#FED7AA' },
  { id: 11, key: 'key', label: 'Key', accent: '#854D0E', tintBg: '#FEF08A' },
  { id: 12, key: 'feather', label: 'Plume', accent: '#6D28D9', tintBg: '#EDE9FE' },
  { id: 13, key: 'sun', label: 'Sun', accent: '#D97706', tintBg: '#FEF3C7' },
  { id: 14, key: 'bell', label: 'Bell', accent: '#9F1239', tintBg: '#FCE7F3' },
  { id: 15, key: 'trident', label: 'Wave', accent: '#0E7490', tintBg: '#CFFAFE' },
  { id: 16, key: 'prism', label: 'Prism', accent: '#4F46E5', tintBg: '#E0E7FF' },
  { id: 17, key: 'target', label: 'Target', accent: '#B91C1C', tintBg: '#FEE2E2' },
] as const;

export const COLUMNS_ALL = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export function getGridDimension(boardSize: BoardSize): 4 | 6 {
  return boardSize === 16 ? 4 : 6;
}

export function getColumnLabels(boardSize: BoardSize): string[] {
  return COLUMNS_ALL.slice(0, getGridDimension(boardSize));
}

export function getRowLabels(boardSize: BoardSize): number[] {
  const dim = getGridDimension(boardSize);
  return Array.from({ length: dim }, (_, i) => i + 1);
}

export function formatPairNumber(pairId: number): string {
  return String(pairId + 1).padStart(2, '0');
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildShuffledTiles(boardSize: BoardSize, seedKey?: string): TileState[] {
  const dim = getGridDimension(boardSize);
  const totalPairs = boardSize / 2;
  const rng = seedKey ? mulberry32(hashStringToSeed(seedKey)) : Math.random;

  // Pick a random subset of symbol IDs when playing 4x4 so every round has fresh symbols
  const allPairIds = Array.from({ length: TILE_SYMBOLS.length }, (_, i) => i);
  const chosenIds =
    totalPairs < TILE_SYMBOLS.length
      ? shuffleArray(allPairIds, rng).slice(0, totalPairs)
      : allPairIds.slice(0, totalPairs);

  const pairIds: number[] = [];
  for (const pid of chosenIds) {
    pairIds.push(pid, pid);
  }
  const shuffled = shuffleArray(pairIds, rng);
  const cols = getColumnLabels(boardSize);
  const rows = getRowLabels(boardSize);
  const tiles: TileState[] = [];
  let idx = 0;

  for (let r = 0; r < dim; r++) {
    for (let c = 0; c < dim; c++) {
      const coord = `${cols[c]}${rows[r]}`;
      tiles.push({
        id: coord,
        coord,
        row: r,
        col: c,
        pairId: shuffled[idx],
        status: 'hidden',
      });
      idx++;
    }
  }
  return tiles;
}

/**
 * Extracts two board coordinates from a chat message.
 * Supports flexible live-chat formats:
 *   "A1 B3", "a1 b3", "A1,B3", "A1-B3", "A1/B3", "a1b3", "flip A1 and B3"
 */
export function parseGuessCoordinates(
  rawMessage: string,
  boardSize: BoardSize
): [string, string] | null {
  const dim = getGridDimension(boardSize);
  const maxColChar = dim === 4 ? 'D' : 'F';
  const maxRowChar = dim === 4 ? '4' : '6';
  const trimmed = rawMessage.trim();
  if (!trimmed || trimmed.startsWith('!')) {
    return null;
  }

  // Case 1: Compact pair like "A1B3" or "a1b3" (optionally with punctuation separator)
  const compactRegex = new RegExp(
    `^([A-${maxColChar}])([1-${maxRowChar}])\\s*[,\\-/&+]*\\s*([A-${maxColChar}])([1-${maxRowChar}])$`,
    'i'
  );
  const compactMatch = trimmed.match(compactRegex);
  if (compactMatch) {
    return [
      `${compactMatch[1].toUpperCase()}${compactMatch[2]}`,
      `${compactMatch[3].toUpperCase()}${compactMatch[4]}`,
    ];
  }

  // Case 2: Two standalone coordinate tokens inside a short chat message
  const tokenRegex = new RegExp(
    `\\b([A-${maxColChar}])\\s*([1-${maxRowChar}])\\b`,
    'gi'
  );
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(trimmed)) !== null) {
    matches.push(`${match[1].toUpperCase()}${match[2]}`);
    if (matches.length === 2) {
      break;
    }
  }
  if (matches.length === 2) {
    return [matches[0], matches[1]];
  }
  return null;
}

export interface ChatCommandInfo {
  command: string;
  example: string;
  description: string;
}

export const CHAT_COMMANDS: readonly ChatCommandInfo[] = [
  {
    command: 'A1 B3',
    example: 'b2 d4',
    description: 'Flip two tiles to try for a matching pair (spaces, commas, or A1B3 all work).',
  },
  {
    command: '!score',
    example: '!score',
    description: 'Check your current round score, matches, accuracy, and active streak.',
  },
  {
    command: '!top',
    example: '!top',
    description: 'Show the top 3 players on the live leaderboard in chat.',
  },
  {
    command: '!board',
    example: '!board',
    description: 'Check the grid size, active tile mode, and how many pairs remain.',
  },
  {
    command: '!help',
    example: '!help',
    description: 'Post a quick coordinate example and gameplay tip in chat.',
  },
] as const;
