import { scheduleCloudProgressSync } from '@/lib/cloud-progress';
import { getCurrentUserSessionPrefix } from '@/lib/unified-game-auth';

export interface GrandWheelStats {
  bestScore: number;
  roundsSolved: number;
  gamesPlayed: number;
  totalBanked: number;
  bestRoundBank: number;
  lastSolvedDate: string | null;
  solvedDates: string[];
}

export interface GrandWheelPrefs {
  soundEnabled: boolean;
}

const LEGACY_HIGH_SCORE_KEY = 'grand_wheel_solo_high_score';
const PREFS_KEY = 'grandwheel_prefs_v1';

const DEFAULT_STATS: GrandWheelStats = {
  bestScore: 0,
  roundsSolved: 0,
  gamesPlayed: 0,
  totalBanked: 0,
  bestRoundBank: 0,
  lastSolvedDate: null,
  solvedDates: [],
};

const DEFAULT_PREFS: GrandWheelPrefs = {
  soundEnabled: true,
};

function getStatsStorageKey(): string {
  return `grandwheel_stats_v1_${getCurrentUserSessionPrefix()}`;
}

export function loadGrandWheelStats(): GrandWheelStats {
  try {
    const raw = localStorage.getItem(getStatsStorageKey());
    let legacyBest = 0;
    try {
      const legacyRaw = localStorage.getItem(LEGACY_HIGH_SCORE_KEY);
      const parsedLegacy = legacyRaw ? parseInt(legacyRaw, 10) : 0;
      if (Number.isFinite(parsedLegacy) && parsedLegacy > 0) {
        legacyBest = parsedLegacy;
      }
    } catch {
      // ignore
    }

    if (!raw) {
      return {
        ...DEFAULT_STATS,
        bestScore: legacyBest,
        solvedDates: [],
      };
    }

    const parsed = JSON.parse(raw) as Partial<GrandWheelStats>;
    const solvedDates = Array.isArray(parsed.solvedDates)
      ? Array.from(
          new Set(
            parsed.solvedDates.filter(
              (d): d is string => typeof d === 'string' && d.length >= 8
            )
          )
        ).sort()
      : [];

    const bestScore = Math.max(
      legacyBest,
      typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
        ? parsed.bestScore
        : 0
    );

    return {
      bestScore,
      roundsSolved:
        typeof parsed.roundsSolved === 'number' && Number.isFinite(parsed.roundsSolved)
          ? parsed.roundsSolved
          : 0,
      gamesPlayed:
        typeof parsed.gamesPlayed === 'number' && Number.isFinite(parsed.gamesPlayed)
          ? parsed.gamesPlayed
          : 0,
      totalBanked:
        typeof parsed.totalBanked === 'number' && Number.isFinite(parsed.totalBanked)
          ? parsed.totalBanked
          : 0,
      bestRoundBank:
        typeof parsed.bestRoundBank === 'number' && Number.isFinite(parsed.bestRoundBank)
          ? parsed.bestRoundBank
          : 0,
      lastSolvedDate:
        typeof parsed.lastSolvedDate === 'string' ? parsed.lastSolvedDate : null,
      solvedDates,
    };
  } catch {
    return { ...DEFAULT_STATS, solvedDates: [] };
  }
}

function persistGrandWheelStats(next: GrandWheelStats): GrandWheelStats {
  try {
    localStorage.setItem(getStatsStorageKey(), JSON.stringify(next));
    localStorage.setItem(LEGACY_HIGH_SCORE_KEY, String(next.bestScore));
    scheduleCloudProgressSync('grandwheel', { stats: next });
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function recordGrandWheelGameStart(): GrandWheelStats {
  const current = loadGrandWheelStats();
  return persistGrandWheelStats({
    ...current,
    gamesPlayed: current.gamesPlayed + 1,
  });
}

export function recordGrandWheelRoundWin(params: {
  roundBank: number;
  newSoloTotal: number | null;
  todayDateKey: string;
}): { stats: GrandWheelStats; isNewBest: boolean } {
  const current = loadGrandWheelStats();
  const prevBest = current.bestScore;
  const candidateBest =
    params.newSoloTotal !== null ? params.newSoloTotal : params.roundBank;
  const isNewBest = params.newSoloTotal !== null && params.newSoloTotal > prevBest;
  const solvedDates = Array.from(
    new Set([...current.solvedDates, params.todayDateKey])
  ).sort();

  const next: GrandWheelStats = {
    ...current,
    bestScore: Math.max(prevBest, candidateBest),
    roundsSolved: current.roundsSolved + 1,
    totalBanked: current.totalBanked + Math.max(0, params.roundBank),
    bestRoundBank: Math.max(current.bestRoundBank, Math.max(0, params.roundBank)),
    lastSolvedDate: params.todayDateKey,
    solvedDates,
  };

  return {
    stats: persistGrandWheelStats(next),
    isNewBest,
  };
}

export function loadGrandWheelPrefs(): GrandWheelPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<GrandWheelPrefs>;
    return {
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveGrandWheelPrefs(prefs: GrandWheelPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
