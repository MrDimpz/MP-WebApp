import { scheduleCloudProgressSync } from '@/lib/cloud-progress';
import { getCurrentUserSessionPrefix } from '@/lib/unified-game-auth';
import { DifficultyMode } from '../engine/types';

export interface GrandTierStats {
  bestScore: number;
  totalScore: number;
  segmentsSolved: number;
  tiersCompleted: number;
  cakesCompleted: number;
  bestStreak: number;
  highestModeCompleted: DifficultyMode | null;
  lastSolvedDate: string | null;
  solvedDates: string[];
}

export interface GrandTierPrefs {
  muted: boolean;
}

const PREFS_KEY = 'grandtier_prefs_v1';

const DEFAULT_STATS: GrandTierStats = {
  bestScore: 0,
  totalScore: 0,
  segmentsSolved: 0,
  tiersCompleted: 0,
  cakesCompleted: 0,
  bestStreak: 0,
  highestModeCompleted: null,
  lastSolvedDate: null,
  solvedDates: [],
};

const MODE_RANK: Record<DifficultyMode, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

function getStatsStorageKey(): string {
  return `grandtier_stats_v1_${getCurrentUserSessionPrefix()}`;
}

export function loadGrandTierStats(): GrandTierStats {
  if (typeof window === 'undefined') return { ...DEFAULT_STATS, solvedDates: [] };
  try {
    const raw = window.localStorage.getItem(getStatsStorageKey());
    if (!raw) return { ...DEFAULT_STATS, solvedDates: [] };
    const parsed = JSON.parse(raw) as Partial<GrandTierStats>;
    const solvedDates = Array.isArray(parsed.solvedDates)
      ? Array.from(
          new Set(
            parsed.solvedDates.filter(
              (d): d is string => typeof d === 'string' && d.length >= 8,
            ),
          ),
        ).sort()
      : [];
    const mode =
      parsed.highestModeCompleted === 'easy' ||
      parsed.highestModeCompleted === 'medium' ||
      parsed.highestModeCompleted === 'hard'
        ? parsed.highestModeCompleted
        : null;
    return {
      bestScore:
        typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
          ? parsed.bestScore
          : 0,
      totalScore:
        typeof parsed.totalScore === 'number' && Number.isFinite(parsed.totalScore)
          ? parsed.totalScore
          : 0,
      segmentsSolved:
        typeof parsed.segmentsSolved === 'number' && Number.isFinite(parsed.segmentsSolved)
          ? parsed.segmentsSolved
          : 0,
      tiersCompleted:
        typeof parsed.tiersCompleted === 'number' && Number.isFinite(parsed.tiersCompleted)
          ? parsed.tiersCompleted
          : 0,
      cakesCompleted:
        typeof parsed.cakesCompleted === 'number' && Number.isFinite(parsed.cakesCompleted)
          ? parsed.cakesCompleted
          : 0,
      bestStreak:
        typeof parsed.bestStreak === 'number' && Number.isFinite(parsed.bestStreak)
          ? parsed.bestStreak
          : 0,
      highestModeCompleted: mode,
      lastSolvedDate: typeof parsed.lastSolvedDate === 'string' ? parsed.lastSolvedDate : null,
      solvedDates,
    };
  } catch {
    return { ...DEFAULT_STATS, solvedDates: [] };
  }
}

function persistGrandTierStats(next: GrandTierStats): GrandTierStats {
  try {
    window.localStorage.setItem(getStatsStorageKey(), JSON.stringify(next));
    scheduleCloudProgressSync('grandtier', { stats: next });
  } catch {
    // ignore quota errors
  }
  return next;
}

export function recordGrandTierProgress(params: {
  runScore: number;
  pointsEarned: number;
  currentStreak: number;
  tierCompleted: boolean;
  cakeCompleted: boolean;
  difficultyMode: DifficultyMode;
  todayDateKey: string;
}): { stats: GrandTierStats; isNewBest: boolean } {
  const current = loadGrandTierStats();
  const prevBest = current.bestScore;
  const nextBest = Math.max(prevBest, params.runScore);
  const isNewBest = params.runScore > prevBest && params.runScore > 0;

  let highestMode = current.highestModeCompleted;
  if (params.cakeCompleted) {
    if (!highestMode || MODE_RANK[params.difficultyMode] > MODE_RANK[highestMode]) {
      highestMode = params.difficultyMode;
    }
  }

  const solvedDates = Array.from(
    new Set([...current.solvedDates, params.todayDateKey]),
  ).sort();

  const next: GrandTierStats = {
    bestScore: nextBest,
    totalScore: current.totalScore + Math.max(0, params.pointsEarned),
    segmentsSolved: current.segmentsSolved + 1,
    tiersCompleted: current.tiersCompleted + (params.tierCompleted ? 1 : 0),
    cakesCompleted: current.cakesCompleted + (params.cakeCompleted ? 1 : 0),
    bestStreak: Math.max(current.bestStreak, params.currentStreak),
    highestModeCompleted: highestMode,
    lastSolvedDate: params.todayDateKey,
    solvedDates,
  };

  return {
    stats: persistGrandTierStats(next),
    isNewBest,
  };
}

export function loadGrandTierPrefs(): GrandTierPrefs {
  if (typeof window === 'undefined') return { muted: false };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { muted: false };
    const parsed = JSON.parse(raw) as Partial<GrandTierPrefs>;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    };
  } catch {
    return { muted: false };
  }
}

export function saveGrandTierPrefs(prefs: GrandTierPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
