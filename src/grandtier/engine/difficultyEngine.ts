import { PUZZLE_BANK } from './puzzleBank';
import {
  ClueEntry,
  DifficultyMetrics,
  DifficultyMode,
  DifficultyModeConfig,
  PuzzleSegment,
  TierConfig,
  TierNumber,
} from './types';

export const DIFFICULTY_MODES: Record<DifficultyMode, DifficultyModeConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    maxTier: 3,
    topSegments: 16,
    tierChain: [1, 2, 3],
    totalSegments: 4 + 8 + 16,
    summary: '3 tiers up to 16 segments · Direct & wordplay clues',
    hintPenaltyMultiplier: 0.5,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    maxTier: 4,
    topSegments: 32,
    tierChain: [1, 2, 3, 4],
    totalSegments: 4 + 8 + 16 + 32,
    summary: '4 tiers up to 32 segments · Includes multi-word idioms',
    hintPenaltyMultiplier: 0.85,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    maxTier: 5,
    topSegments: 64,
    tierChain: [1, 2, 3, 4, 5],
    totalSegments: 4 + 8 + 16 + 32 + 64,
    summary: '5 tiers up to 64 segments · Full cryptic XXL challenge',
    hintPenaltyMultiplier: 1.0,
  },
};

export const DIFFICULTY_MODE_ORDER: DifficultyMode[] = ['easy', 'medium', 'hard'];

export function getActiveTierOrder(mode: DifficultyMode): TierNumber[] {
  return DIFFICULTY_MODES[mode].tierChain;
}

/**
 * Concentric 5-Tier XXL Cake Architecture:
 * Tier 1 (Crown):     4 segments  — inner ring
 * Tier 2 (Ribbon):    8 segments  — second ring
 * Tier 3 (Biscuit):  16 segments  — third ring
 * Tier 4 (Ganache):  32 segments  — fourth ring
 * Tier 5 (Grand XXL): 64 segments — outer grand ring
 * Total cake segments across all 5 tiers: 124
 */
export const TIER_CONFIGS: Record<TierNumber, TierConfig> = {
  1: {
    tier: 1,
    name: 'Crown',
    subtitle: 'Short everyday words with direct clues',
    segmentCount: 4,
    wordProfile: '3–5 letters',
    clueProfile: 'Direct definitions',
    basePoints: 100,
    hintPenalty: 15,
    sectorCount: 1,
    ringInnerRadius: 56,
    ringOuterRadius: 112,
    defaultZoom: 2.35,
    complexityRange: [1.0, 1.4],
  },
  2: {
    tier: 2,
    name: 'Ribbon',
    subtitle: 'Medium vocabulary with descriptive associations',
    segmentCount: 8,
    wordProfile: '5–7 letters',
    clueProfile: 'Descriptive & associative',
    basePoints: 175,
    hintPenalty: 25,
    sectorCount: 2,
    ringInnerRadius: 118,
    ringOuterRadius: 172,
    defaultZoom: 1.72,
    complexityRange: [1.7, 2.3],
  },
  3: {
    tier: 3,
    name: 'Biscuit',
    subtitle: 'Compound words, lateral angles, and clever wordplay',
    segmentCount: 16,
    wordProfile: '6–10 letters',
    clueProfile: 'Compounds & wordplay',
    basePoints: 250,
    hintPenalty: 35,
    sectorCount: 4,
    ringInnerRadius: 178,
    ringOuterRadius: 232,
    defaultZoom: 1.32,
    complexityRange: [2.5, 3.4],
  },
  4: {
    tier: 4,
    name: 'Ganache',
    subtitle: 'Multi-word expressions, idioms, and indirect phrasing',
    segmentCount: 32,
    wordProfile: '2–3 word phrases',
    clueProfile: 'Idioms & multi-word',
    basePoints: 350,
    hintPenalty: 50,
    sectorCount: 4,
    ringInnerRadius: 238,
    ringOuterRadius: 292,
    defaultZoom: 1.08,
    complexityRange: [3.4, 4.25],
  },
  5: {
    tier: 5,
    name: 'Grand XXL',
    subtitle: 'Cryptic anagrams, hidden words, reversals, charades, and phrases',
    segmentCount: 64,
    wordProfile: 'Mixed & multi-word',
    clueProfile: 'Full cryptic crossword',
    basePoints: 500,
    hintPenalty: 75,
    sectorCount: 8,
    ringInnerRadius: 298,
    ringOuterRadius: 360,
    defaultZoom: 1.0,
    complexityRange: [4.3, 5.0],
  },
};

export const TIER_ORDER: TierNumber[] = [1, 2, 3, 4, 5];

/**
 * Deterministic PRNG (Mulberry32) so each board seed generates a repeatable
 * segment arrangement while still allowing fresh shuffles on replay.
 */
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

/**
 * Normalizes user input or canonical answer for fair comparison
 * (strips spaces, punctuation, and case differences).
 */
export function normalizeAnswer(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, '');
}

/**
 * Formats crossword-style enumeration, e.g. "WILD GOOSE CHASE" -> "(4, 5, 5)"
 */
export function getAnswerEnumeration(answer: string): string {
  const words = answer.trim().split(/\s+/);
  return `(${words.map((w) => w.replace(/[^A-Z]/gi, '').length).join(', ')})`;
}

/**
 * Returns total alpha characters in an answer (excluding spaces).
 */
export function getLetterCount(answer: string): number {
  return normalizeAnswer(answer).length;
}

/**
 * Difficulty Scaling Engine:
 * Selects `segmentCount` clues for the given tier, applies a controlled
 * intra-tier complexity ramp (easier entry wedges near 12 o'clock progressing
 * smoothly toward peak difficulty around the ring), and preserves seeded
 * variety within complexity bands.
 */
function shuffleInPlace<T>(items: T[], rand: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function generateSegmentsForTier(
  tier: TierNumber,
  seed: number,
  excludeIds?: ReadonlySet<string>
): PuzzleSegment[] {
  const config = TIER_CONFIGS[tier];
  const pool = PUZZLE_BANK.filter((entry) => entry.tier === tier);
  const rand = mulberry32(seed * 9973 + tier * 7919);

  // Prioritize clues not currently on this tier when reshuffling so players always get fresh questions
  const freshEntries =
    excludeIds && excludeIds.size > 0
      ? pool.filter((entry) => !excludeIds.has(entry.id))
      : pool;
  const repeatEntries =
    excludeIds && excludeIds.size > 0
      ? pool.filter((entry) => excludeIds.has(entry.id))
      : [];

  const shuffledFresh = shuffleInPlace([...freshEntries], rand);
  const shuffledRepeats = shuffleInPlace([...repeatEntries], rand);
  const selectedEntries = [...shuffledFresh, ...shuffledRepeats].slice(0, config.segmentCount);

  // Order the selected segments clockwise along a gentle difficulty ramp with subtle jitter
  const pickedPool = selectedEntries.map((entry) => ({
    entry,
    sortKey: entry.complexity + (rand() - 0.5) * 0.28,
  }));
  pickedPool.sort((a, b) => a.sortKey - b.sortKey);

  return pickedPool.map(({ entry }, index) => ({
    index,
    tier,
    clue: entry,
    status: 'unsolved',
    revealedIndices: [],
    stage1HintUsed: false,
    hintsUsedCount: 0,
    attempts: 0,
    pointsAwarded: 0,
  }));
}

/**
 * Computes real quantitative difficulty scaling metrics for a given tier
 * based on its active clue set.
 */
export function computeTierDifficultyMetrics(
  tier: TierNumber,
  clues?: ClueEntry[]
): DifficultyMetrics {
  const config = TIER_CONFIGS[tier];
  const list = clues && clues.length > 0 ? clues : PUZZLE_BANK.filter((c) => c.tier === tier);

  const lengths = list.map((c) => getLetterCount(c.answer));
  const avgComplexity =
    list.reduce((sum, c) => sum + c.complexity, 0) / Math.max(1, list.length);
  const multiWordCount = list.filter((c) => c.answer.trim().includes(' ')).length;
  const crypticCount = list.filter((c) => c.style.startsWith('Cryptic')).length;

  // Normalized 1..100 difficulty score combining segment load (log2 scale) and clue complexity
  const segmentLoadFactor = Math.log2(config.segmentCount) / Math.log2(64); // 0.33 .. 1.0
  const complexityFactor = (avgComplexity - 1) / 4; // 0.0 .. 1.0
  const estimatedDifficultyIndex = Math.round(
    Math.min(100, Math.max(12, segmentLoadFactor * 42 + complexityFactor * 58))
  );

  return {
    tier,
    segmentCount: config.segmentCount,
    averageComplexity: Number(avgComplexity.toFixed(2)),
    minWordLength: Math.min(...lengths),
    maxWordLength: Math.max(...lengths),
    multiWordRatio: multiWordCount / Math.max(1, list.length),
    crypticRatio: crypticCount / Math.max(1, list.length),
    estimatedDifficultyIndex,
  };
}

/**
 * Returns the letter indices (0..letterCount-1) corresponding to the first
 * letter of each word in the answer (used by Hint Stage 2).
 */
export function getWordStartLetterIndices(answer: string): number[] {
  const words = answer.trim().split(/\s+/);
  const indices: number[] = [];
  let cursor = 0;
  for (const w of words) {
    const cleanLen = w.replace(/[^A-Z]/gi, '').length;
    if (cleanLen > 0) {
      indices.push(cursor);
      cursor += cleanLen;
    }
  }
  return indices;
}

/**
 * Picks the next unrevealed letter index for Hint Stage 3.
 * Prefers word-boundary letters first, then evenly spaced interior letters.
 */
export function pickNextRevealLetterIndex(
  answer: string,
  alreadyRevealed: number[]
): number | null {
  const total = getLetterCount(answer);
  const revealedSet = new Set(alreadyRevealed);

  // First check word starts
  const starts = getWordStartLetterIndices(answer);
  for (const idx of starts) {
    if (!revealedSet.has(idx)) {
      return idx;
    }
  }

  // Then check word ends
  const words = answer.trim().split(/\s+/);
  let cursor = 0;
  for (const w of words) {
    const cleanLen = w.replace(/[^A-Z]/gi, '').length;
    const endIdx = cursor + cleanLen - 1;
    if (cleanLen > 1 && !revealedSet.has(endIdx)) {
      return endIdx;
    }
    cursor += cleanLen;
  }

  // Otherwise pick the first remaining unrevealed index
  for (let i = 0; i < total; i++) {
    if (!revealedSet.has(i)) {
      return i;
    }
  }
  return null;
}

/**
 * Calculates awarded points for solving a segment based on tier scale,
 * streak bonus, and progressive hint penalties.
 */
export function calculateSegmentPoints(
  tier: TierNumber,
  hintsUsedCount: number,
  currentStreak: number,
  wasRevealed: boolean,
  mode: DifficultyMode = 'hard'
): number {
  if (wasRevealed) return 0;
  const config = TIER_CONFIGS[tier];
  const modeConfig = DIFFICULTY_MODES[mode];
  const streakBonus = Math.min(currentStreak, 12) * Math.round(config.basePoints * 0.1);
  const penalty = Math.round(hintsUsedCount * config.hintPenalty * modeConfig.hintPenaltyMultiplier);
  return Math.max(Math.round(config.basePoints * 0.25), config.basePoints + streakBonus - penalty);
}
