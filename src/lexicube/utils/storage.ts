import { scheduleCloudProgressSync } from '@/lib/cloud-progress';
import { getCurrentUserSessionPrefix } from '@/lib/unified-game-auth';
import { CubeSize } from '../types/cube';

export interface LexiCubeStats {
  bestScore: number;
  totalScore: number;
  cubesSolved: number;
  bestTimes: Partial<Record<'3' | '4' | '5', number>>;
  lastSolvedDate: string | null;
  solvedDates: string[];
}

export interface LexiCubePrefs {
  soundEnabled: boolean;
}

const PREFS_KEY = 'lexicube_prefs_v1';

const DEFAULT_STATS: LexiCubeStats = {
  bestScore: 0,
  totalScore: 0,
  cubesSolved: 0,
  bestTimes: {},
  lastSolvedDate: null,
  solvedDates: [],
};

function getStatsStorageKey(): string {
  return `lexicube_stats_v1_${getCurrentUserSessionPrefix()}`;
}

export function computeLexiCubeSolveScore(params: {
  size: CubeSize;
  moves: number;
  elapsedSec: number;
  hintsUsed: number;
}): number {
  const { size, moves, elapsedSec, hintsUsed } = params;
  const baseBySize: Record<CubeSize, number> = { 3: 1000, 4: 2400, 5: 4500 };
  const parMovesBySize: Record<CubeSize, number> = { 3: 24, 4: 44, 5: 72 };
  const maxSpeedBySize: Record<CubeSize, number> = { 3: 500, 4: 1000, 5: 1500 };
  const noHintBonusBySize: Record<CubeSize, number> = { 3: 300, 4: 600, 5: 1000 };
  const minFloorBySize: Record<CubeSize, number> = { 3: 350, 4: 900, 5: 1800 };

  const base = baseBySize[size];
  const speedBonus = Math.max(0, Math.round(maxSpeedBySize[size] - elapsedSec * (size === 3 ? 2.5 : 1.5)));
  const efficiencyBonus = Math.max(0, (parMovesBySize[size] - moves) * (size === 3 ? 12 : 16));
  const hintAdjustment = hintsUsed === 0 ? noHintBonusBySize[size] : -(hintsUsed * 120);

  return Math.max(minFloorBySize[size], base + speedBonus + efficiencyBonus + hintAdjustment);
}

export function loadLexiCubeStats(): LexiCubeStats {
  if (typeof window === 'undefined') return { ...DEFAULT_STATS, bestTimes: {}, solvedDates: [] };
  try {
    const raw = window.localStorage.getItem(getStatsStorageKey());
    if (!raw) return { ...DEFAULT_STATS, bestTimes: {}, solvedDates: [] };
    const parsed = JSON.parse(raw) as Partial<LexiCubeStats>;
    const solvedDates = Array.isArray(parsed.solvedDates)
      ? Array.from(
          new Set(
            parsed.solvedDates.filter(
              (d): d is string => typeof d === 'string' && d.length >= 8,
            ),
          ),
        ).sort()
      : [];
    const bestTimes: Partial<Record<'3' | '4' | '5', number>> = {};
    if (parsed.bestTimes && typeof parsed.bestTimes === 'object') {
      for (const k of ['3', '4', '5'] as const) {
        const val = Number(parsed.bestTimes[k]);
        if (Number.isFinite(val) && val > 0) {
          bestTimes[k] = val;
        }
      }
    }
    return {
      bestScore:
        typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
          ? parsed.bestScore
          : 0,
      totalScore:
        typeof parsed.totalScore === 'number' && Number.isFinite(parsed.totalScore)
          ? parsed.totalScore
          : 0,
      cubesSolved:
        typeof parsed.cubesSolved === 'number' && Number.isFinite(parsed.cubesSolved)
          ? parsed.cubesSolved
          : 0,
      bestTimes,
      lastSolvedDate:
        typeof parsed.lastSolvedDate === 'string' ? parsed.lastSolvedDate : null,
      solvedDates,
    };
  } catch {
    return { ...DEFAULT_STATS, bestTimes: {}, solvedDates: [] };
  }
}

function persistLexiCubeStats(next: LexiCubeStats): LexiCubeStats {
  try {
    window.localStorage.setItem(getStatsStorageKey(), JSON.stringify(next));
    scheduleCloudProgressSync('lexicube', { stats: next });
  } catch {
    // ignore quota errors
  }
  return next;
}

export function recordLexiCubeSolve(params: {
  size: CubeSize;
  moves: number;
  elapsedSec: number;
  hintsUsed: number;
  todayDateKey: string;
}): { stats: LexiCubeStats; solveScore: number; isNewBest: boolean } {
  const current = loadLexiCubeStats();
  const solveScore = computeLexiCubeSolveScore(params);
  const nextTotalScore = current.totalScore + solveScore;
  const prevBest = current.bestScore;
  const isNewBest = nextTotalScore > prevBest;
  const sizeKey = String(params.size) as '3' | '4' | '5';
  const prevTime = current.bestTimes[sizeKey];
  const nextBestTimes = { ...current.bestTimes };
  if (params.elapsedSec > 0 && (!prevTime || params.elapsedSec < prevTime)) {
    nextBestTimes[sizeKey] = params.elapsedSec;
  }

  const solvedDates = Array.from(
    new Set([...current.solvedDates, params.todayDateKey]),
  ).sort();

  const next: LexiCubeStats = {
    bestScore: Math.max(prevBest, nextTotalScore),
    totalScore: nextTotalScore,
    cubesSolved: current.cubesSolved + 1,
    bestTimes: nextBestTimes,
    lastSolvedDate: params.todayDateKey,
    solvedDates,
  };

  return {
    stats: persistLexiCubeStats(next),
    solveScore,
    isNewBest,
  };
}

export function loadLexiCubePrefs(): LexiCubePrefs {
  if (typeof window === 'undefined') return { soundEnabled: true };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { soundEnabled: true };
    const parsed = JSON.parse(raw) as Partial<LexiCubePrefs>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return { soundEnabled: true };
  }
}

export function saveLexiCubePrefs(prefs: LexiCubePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
