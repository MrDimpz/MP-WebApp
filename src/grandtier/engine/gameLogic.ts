import { getCurrentUserSessionPrefix } from '@/lib/unified-game-auth';
import {
  calculateSegmentPoints,
  DIFFICULTY_MODES,
  generateSegmentsForTier,
  getActiveTierOrder,
  getWordStartLetterIndices,
  normalizeAnswer,
  pickNextRevealLetterIndex,
  TIER_ORDER,
} from './difficultyEngine';
import { DifficultyMode, GameState, PuzzleSegment, TierNumber, TierProgress } from './types';

const LEGACY_STORAGE_KEY = 'grand_tier_xxl_puzzle_state_v1';

function getBoardStorageKey(): string {
  return `grandtier_board_v1_${getCurrentUserSessionPrefix()}`;
}

export function createInitialTierProgress(
  tier: TierNumber,
  seed: number,
  unlocked: boolean,
  excludeIds?: ReadonlySet<string>
): TierProgress {
  return {
    tier,
    unlocked,
    completed: false,
    segments: generateSegmentsForTier(tier, seed, excludeIds),
    score: 0,
    pureSolves: 0,
    revealedSolves: 0,
  };
}

export function createInitialGameState(
  seed: number = Math.floor(Date.now() % 100000),
  startTier: TierNumber = 1,
  difficultyMode: DifficultyMode = 'medium'
): GameState {
  const modeCfg = DIFFICULTY_MODES[difficultyMode];
  const clampedStart = Math.min(startTier, modeCfg.maxTier) as TierNumber;
  const tiers = {} as Record<TierNumber, TierProgress>;
  for (const tier of TIER_ORDER) {
    tiers[tier] = createInitialTierProgress(tier, seed, tier <= clampedStart);
  }

  return {
    screen: 'TITLE_MENU',
    difficultyMode,
    activeTier: clampedStart,
    selectedSegmentIndex: 0,
    tiers,
    totalScore: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalAttempts: 0,
    totalCorrect: 0,
    seed,
    muted: false,
    loupeZoom: clampedStart >= 4,
  };
}

export function getTierSolvedCount(progress: TierProgress): number {
  return progress.segments.filter((s) => s.status !== 'unsolved').length;
}

export function getTotalSolvedSegments(state: GameState): number {
  return getActiveTierOrder(state.difficultyMode).reduce(
    (sum, t) => sum + getTierSolvedCount(state.tiers[t]),
    0
  );
}

export function getTotalSegmentCount(mode: DifficultyMode = 'hard'): number {
  return DIFFICULTY_MODES[mode].totalSegments;
}

export function findNextUnsolvedIndex(
  segments: PuzzleSegment[],
  fromIndex: number
): number {
  const len = segments.length;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (fromIndex + offset) % len;
    if (segments[idx].status === 'unsolved') {
      return idx;
    }
  }
  return fromIndex;
}

export function findPrevUnsolvedIndex(
  segments: PuzzleSegment[],
  fromIndex: number
): number {
  const len = segments.length;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (fromIndex - offset + len) % len;
    if (segments[idx].status === 'unsolved') {
      return idx;
    }
  }
  return fromIndex;
}

export interface SubmitAnswerResult {
  nextState: GameState;
  outcome: 'correct' | 'incorrect' | 'tier_complete' | 'grand_victory' | 'already_solved';
  pointsEarned: number;
  solvedSegmentIndex: number;
}

/**
 * Core mechanism: Solving a word clue unlocks/integrates the active cake segment.
 * Completing all segments in a tier locks the ring and unlocks the next tier
 * (4 -> 8 -> 16 -> 32 -> 64).
 */
export function submitSegmentAnswer(
  state: GameState,
  rawGuess: string
): SubmitAnswerResult {
  const tierProgress = state.tiers[state.activeTier];
  const segment = tierProgress.segments[state.selectedSegmentIndex];

  if (!segment || segment.status !== 'unsolved') {
    return {
      nextState: state,
      outcome: 'already_solved',
      pointsEarned: 0,
      solvedSegmentIndex: state.selectedSegmentIndex,
    };
  }

  const normalizedGuess = normalizeAnswer(rawGuess);
  const normalizedTarget = normalizeAnswer(segment.clue.answer);

  if (normalizedGuess !== normalizedTarget) {
    const updatedSegments = tierProgress.segments.map((seg, i) =>
      i === state.selectedSegmentIndex ? { ...seg, attempts: seg.attempts + 1 } : seg
    );
    return {
      nextState: {
        ...state,
        currentStreak: 0,
        totalAttempts: state.totalAttempts + 1,
        tiers: {
          ...state.tiers,
          [state.activeTier]: {
            ...tierProgress,
            segments: updatedSegments,
          },
        },
      },
      outcome: 'incorrect',
      pointsEarned: 0,
      solvedSegmentIndex: state.selectedSegmentIndex,
    };
  }

  // Correct answer: integrate segment into the cake tier
  const nextStreak = state.currentStreak + 1;
  const pointsEarned = calculateSegmentPoints(
    state.activeTier,
    segment.hintsUsedCount,
    state.currentStreak,
    false,
    state.difficultyMode
  );

  const updatedSegments = tierProgress.segments.map((seg, i) =>
    i === state.selectedSegmentIndex
      ? {
          ...seg,
          status: 'solved' as const,
          attempts: seg.attempts + 1,
          pointsAwarded: pointsEarned,
          solvedAt: Date.now(),
        }
      : seg
  );

  const allSegmentsDone = updatedSegments.every((s) => s.status !== 'unsolved');
  const updatedTierProgress: TierProgress = {
    ...tierProgress,
    segments: updatedSegments,
    score: tierProgress.score + pointsEarned,
    pureSolves: tierProgress.pureSolves + 1,
    completed: allSegmentsDone,
    completedAt: allSegmentsDone ? Date.now() : tierProgress.completedAt,
  };

  const nextTiers: Record<TierNumber, TierProgress> = {
    ...state.tiers,
    [state.activeTier]: updatedTierProgress,
  };

  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  // Unlock next tier upon completing current tier (within mode's max tier)
  if (allSegmentsDone && state.activeTier < modeCfg.maxTier) {
    const nextTier = (state.activeTier + 1) as TierNumber;
    nextTiers[nextTier] = {
      ...nextTiers[nextTier],
      unlocked: true,
    };
  }

  const allModeTiersCompleted = modeCfg.tierChain.every((t) => nextTiers[t].completed);
  const nextSelectedIndex = allSegmentsDone
    ? state.selectedSegmentIndex
    : findNextUnsolvedIndex(updatedSegments, state.selectedSegmentIndex);

  const nextScreen = allModeTiersCompleted
    ? 'GRAND_VICTORY'
    : allSegmentsDone
      ? 'TIER_COMPLETE'
      : state.screen;

  return {
    nextState: {
      ...state,
      screen: nextScreen,
      selectedSegmentIndex: nextSelectedIndex,
      tiers: nextTiers,
      totalScore: state.totalScore + pointsEarned,
      currentStreak: nextStreak,
      bestStreak: Math.max(state.bestStreak, nextStreak),
      totalAttempts: state.totalAttempts + 1,
      totalCorrect: state.totalCorrect + 1,
    },
    outcome: allModeTiersCompleted
      ? 'grand_victory'
      : allSegmentsDone
        ? 'tier_complete'
        : 'correct',
    pointsEarned,
    solvedSegmentIndex: state.selectedSegmentIndex,
  };
}

/**
 * Stage 1 Hint: Reveals the wordplay/category breakdown note.
 */
export function applyClueNoteHint(state: GameState): GameState {
  const tierProgress = state.tiers[state.activeTier];
  const segment = tierProgress.segments[state.selectedSegmentIndex];
  if (!segment || segment.status !== 'unsolved' || segment.stage1HintUsed) {
    return state;
  }

  const updatedSegments = tierProgress.segments.map((seg, i) =>
    i === state.selectedSegmentIndex
      ? {
          ...seg,
          stage1HintUsed: true,
          hintsUsedCount: seg.hintsUsedCount + 1,
        }
      : seg
  );

  return {
    ...state,
    tiers: {
      ...state.tiers,
      [state.activeTier]: {
        ...tierProgress,
        segments: updatedSegments,
      },
    },
  };
}

/**
 * Stage 2 / 3 Hint: Reveals initial letters (or next strategic letter).
 */
export function applyLetterRevealHint(state: GameState): GameState {
  const tierProgress = state.tiers[state.activeTier];
  const segment = tierProgress.segments[state.selectedSegmentIndex];
  if (!segment || segment.status !== 'unsolved') {
    return state;
  }

  const starts = getWordStartLetterIndices(segment.clue.answer);
  const hasAllStarts = starts.every((idx) => segment.revealedIndices.includes(idx));

  let nextRevealed: number[];
  if (!hasAllStarts) {
    // Stage 2: reveal first letter of each word
    const merged = new Set([...segment.revealedIndices, ...starts]);
    nextRevealed = Array.from(merged).sort((a, b) => a - b);
  } else {
    // Stage 3: reveal one more strategic letter
    const nextIdx = pickNextRevealLetterIndex(segment.clue.answer, segment.revealedIndices);
    if (nextIdx === null) return state;
    nextRevealed = [...segment.revealedIndices, nextIdx].sort((a, b) => a - b);
  }

  const updatedSegments = tierProgress.segments.map((seg, i) =>
    i === state.selectedSegmentIndex
      ? {
          ...seg,
          revealedIndices: nextRevealed,
          hintsUsedCount: seg.hintsUsedCount + 1,
        }
      : seg
  );

  return {
    ...state,
    tiers: {
      ...state.tiers,
      [state.activeTier]: {
        ...tierProgress,
        segments: updatedSegments,
      },
    },
  };
}

/**
 * Stage 4 Hint: Reveals the full answer and locks the segment so a player
 * can never get permanently deadlocked on a cryptic clue.
 */
export function revealCurrentSegment(state: GameState): SubmitAnswerResult {
  const tierProgress = state.tiers[state.activeTier];
  const segment = tierProgress.segments[state.selectedSegmentIndex];
  if (!segment || segment.status !== 'unsolved') {
    return {
      nextState: state,
      outcome: 'already_solved',
      pointsEarned: 0,
      solvedSegmentIndex: state.selectedSegmentIndex,
    };
  }

  const updatedSegments = tierProgress.segments.map((seg, i) =>
    i === state.selectedSegmentIndex
      ? {
          ...seg,
          status: 'revealed' as const,
          stage1HintUsed: true,
          pointsAwarded: 0,
          solvedAt: Date.now(),
        }
      : seg
  );

  const allSegmentsDone = updatedSegments.every((s) => s.status !== 'unsolved');
  const updatedTierProgress: TierProgress = {
    ...tierProgress,
    segments: updatedSegments,
    revealedSolves: tierProgress.revealedSolves + 1,
    completed: allSegmentsDone,
    completedAt: allSegmentsDone ? Date.now() : tierProgress.completedAt,
  };

  const nextTiers: Record<TierNumber, TierProgress> = {
    ...state.tiers,
    [state.activeTier]: updatedTierProgress,
  };

  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  if (allSegmentsDone && state.activeTier < modeCfg.maxTier) {
    const nextTier = (state.activeTier + 1) as TierNumber;
    nextTiers[nextTier] = {
      ...nextTiers[nextTier],
      unlocked: true,
    };
  }

  const allModeTiersCompleted = modeCfg.tierChain.every((t) => nextTiers[t].completed);
  const nextSelectedIndex = allSegmentsDone
    ? state.selectedSegmentIndex
    : findNextUnsolvedIndex(updatedSegments, state.selectedSegmentIndex);

  return {
    nextState: {
      ...state,
      screen: allModeTiersCompleted
        ? 'GRAND_VICTORY'
        : allSegmentsDone
          ? 'TIER_COMPLETE'
          : state.screen,
      selectedSegmentIndex: nextSelectedIndex,
      tiers: nextTiers,
      currentStreak: 0,
    },
    outcome: allModeTiersCompleted
      ? 'grand_victory'
      : allSegmentsDone
        ? 'tier_complete'
        : 'correct',
    pointsEarned: 0,
    solvedSegmentIndex: state.selectedSegmentIndex,
  };
}

/**
 * Switches active difficulty mode (Easy: 16, Medium: 32, Hard: 64)
 * while preserving solved progress on overlapping tiers.
 */
export function changeDifficultyMode(
  state: GameState,
  mode: DifficultyMode,
  jumpToTopTier: boolean = false
): GameState {
  const modeCfg = DIFFICULTY_MODES[mode];
  const nextTier = jumpToTopTier
    ? modeCfg.maxTier
    : (Math.min(state.activeTier, modeCfg.maxTier) as TierNumber);
  const target = state.tiers[nextTier];
  const firstUnsolved = target.segments.findIndex((s) => s.status === 'unsolved');

  return {
    ...state,
    difficultyMode: mode,
    activeTier: nextTier,
    selectedSegmentIndex: firstUnsolved >= 0 ? firstUnsolved : 0,
    loupeZoom: nextTier >= 4,
    tiers: {
      ...state.tiers,
      [nextTier]: {
        ...target,
        unlocked: true,
      },
    },
  };
}

/**
 * Switches active tier (unlocking it if the player explicitly jumps to it)
 * and focuses the first unsolved segment on that ring.
 */
export function switchActiveTier(state: GameState, targetTier: TierNumber): GameState {
  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  const clampedTier = Math.min(targetTier, modeCfg.maxTier) as TierNumber;
  const target = state.tiers[clampedTier];
  const firstUnsolved = target.segments.findIndex((s) => s.status === 'unsolved');

  return {
    ...state,
    screen: 'PLAYING',
    activeTier: clampedTier,
    selectedSegmentIndex: firstUnsolved >= 0 ? firstUnsolved : 0,
    loupeZoom: clampedTier >= 4,
    tiers: {
      ...state.tiers,
      [clampedTier]: {
        ...target,
        unlocked: true,
      },
    },
  };
}

/**
 * Resets a single tier with a fresh seeded clue ordering while keeping other tiers intact.
 */
export function reshuffleTier(state: GameState, targetTier: TierNumber): GameState {
  const newSeed = ((state.seed + 137 + Math.floor(Date.now() % 10000)) % 999983) + 1;
  const previousIds = new Set(state.tiers[targetTier].segments.map((s) => s.clue.id));
  const freshTier = createInitialTierProgress(targetTier, newSeed, true, previousIds);

  return {
    ...state,
    seed: newSeed,
    activeTier: targetTier,
    selectedSegmentIndex: 0,
    screen: 'PLAYING',
    tiers: {
      ...state.tiers,
      [targetTier]: freshTier,
    },
  };
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(getBoardStorageKey(), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function loadSavedGameState(): GameState | null {
  try {
    const key = getBoardStorageKey();
    const raw = localStorage.getItem(key) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.tiers ||
      !parsed.tiers[1] ||
      !parsed.tiers[5] ||
      parsed.tiers[5].segments.length !== 64
    ) {
      return null;
    }
    const validMode: DifficultyMode =
      parsed.difficultyMode === 'easy' ||
      parsed.difficultyMode === 'medium' ||
      parsed.difficultyMode === 'hard'
        ? parsed.difficultyMode
        : 'hard';

    return {
      ...parsed,
      difficultyMode: validMode,
      activeTier: Math.min(parsed.activeTier, DIFFICULTY_MODES[validMode].maxTier) as TierNumber,
      screen: 'TITLE_MENU',
    };
  } catch {
    return null;
  }
}

export function clearSavedGameState(): void {
  try {
    localStorage.removeItem(getBoardStorageKey());
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
