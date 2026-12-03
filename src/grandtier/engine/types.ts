export type GameScreen =
  | 'TITLE_MENU'
  | 'CAKE_VIEW'
  | 'PLAYING'
  | 'PAUSED'
  | 'TIER_COMPLETE'
  | 'GRAND_VICTORY';

export type TierNumber = 1 | 2 | 3 | 4 | 5;

export type DifficultyMode = 'easy' | 'medium' | 'hard';

export interface DifficultyModeConfig {
  id: DifficultyMode;
  label: 'Easy' | 'Medium' | 'Hard';
  maxTier: TierNumber;
  topSegments: 16 | 32 | 64;
  tierChain: TierNumber[];
  totalSegments: number;
  summary: string;
  hintPenaltyMultiplier: number;
}

export type ClueStyle =
  | 'Direct'
  | 'Associative'
  | 'Descriptive'
  | 'Compound'
  | 'Wordplay'
  | 'Multi-Word'
  | 'Idiom'
  | 'Cryptic Anagram'
  | 'Cryptic Hidden'
  | 'Cryptic Reversal'
  | 'Cryptic Double Def'
  | 'Cryptic Charade'
  | 'Cryptic Phrase';

export interface ClueEntry {
  id: string;
  tier: TierNumber;
  answer: string; // Uppercase A-Z and spaces for multi-word answers
  clue: string;
  style: ClueStyle;
  hintNote: string; // Stage 1 hint: category or wordplay mechanism explanation
  complexity: number; // 1.0 (easiest) to 5.0 (hardest), used by Difficulty Scaling Engine
}

export interface TierConfig {
  tier: TierNumber;
  name: string;
  subtitle: string;
  segmentCount: 4 | 8 | 16 | 32 | 64;
  wordProfile: string;
  clueProfile: string;
  basePoints: number;
  hintPenalty: number;
  sectorCount: number; // Logical grouping for quick navigation on larger rings
  ringInnerRadius: number;
  ringOuterRadius: number;
  defaultZoom: number;
  complexityRange: [number, number];
}

export type SegmentStatus = 'unsolved' | 'solved' | 'revealed';

export interface PuzzleSegment {
  index: number; // 0 .. segmentCount - 1 (clockwise from 12 o'clock)
  tier: TierNumber;
  clue: ClueEntry;
  status: SegmentStatus;
  revealedIndices: number[]; // Letter positions unlocked via progressive hints (counting letters only)
  stage1HintUsed: boolean; // Mechanism / category note shown
  hintsUsedCount: number;
  attempts: number;
  pointsAwarded: number;
  solvedAt?: number;
}

export interface TierProgress {
  tier: TierNumber;
  unlocked: boolean;
  completed: boolean;
  segments: PuzzleSegment[];
  score: number;
  pureSolves: number;
  revealedSolves: number;
  completedAt?: number;
}

export interface GameState {
  screen: GameScreen;
  difficultyMode: DifficultyMode;
  activeTier: TierNumber;
  selectedSegmentIndex: number;
  tiers: Record<TierNumber, TierProgress>;
  totalScore: number;
  currentStreak: number;
  bestStreak: number;
  totalAttempts: number;
  totalCorrect: number;
  seed: number;
  muted: boolean;
  loupeZoom: boolean;
}

export interface DifficultyMetrics {
  tier: TierNumber;
  segmentCount: number;
  averageComplexity: number;
  minWordLength: number;
  maxWordLength: number;
  multiWordRatio: number;
  crypticRatio: number;
  estimatedDifficultyIndex: number; // 1..100 normalized scale
}
