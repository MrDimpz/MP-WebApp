import { Player } from '../types/game';

/**
 * Computes how far (in meters) a valid word propels a player upwards in Race Mode.
 * Strongly rewards longer words with a quadratic progression:
 *  3 -> 3m, 4 -> 7m, 5 -> 13m, 6 -> 21m, 7 -> 31m,
 *  8 -> 43m, 9 -> 57m, 10 -> 73m, 11 -> 91m, 12 -> 111m
 */
export function computeRaceWordDistance(word: string): number {
  const len = Math.max(0, word.trim().length);
  if (len < 3) return 0;
  return (len - 2) * (len - 1) + 1;
}

export interface RaceStandingsResult {
  ranked: Player[];
  survivors: Player[];
  eliminated: Player[];
  dangerIds: Set<string>;
  safeIds: Set<string>;
  elimCount: number;
  cutoffDistance: number;
  maxDistance: number;
  isTotalWipeout: boolean;
}

/**
 * Deterministically ranks alive players in Race Mode (highest distance first)
 * and computes which rear players are slated for elimination this round.
 */
export function computeRaceStandings(
  players: Player[],
  raceElimPercent: number = 30
): RaceStandingsResult {
  const alive = players.filter((p) => p.alive);
  const clampedPct = Math.max(10, Math.min(75, raceElimPercent));

  const ranked = [...alive].sort((a, b) => {
    const distDiff = (b.raceDistance ?? 0) - (a.raceDistance ?? 0);
    if (distDiff !== 0) return distDiff;

    const bestLenDiff = (b.raceBestWord?.length ?? 0) - (a.raceBestWord?.length ?? 0);
    if (bestLenDiff !== 0) return bestLenDiff;

    const tsA = a.lastWordTimestamp ?? Number.MAX_SAFE_INTEGER;
    const tsB = b.lastWordTimestamp ?? Number.MAX_SAFE_INTEGER;
    if (tsA !== tsB) return tsA - tsB;

    return a.id.localeCompare(b.id);
  });

  const maxDistance = ranked[0]?.raceDistance ?? 0;

  if (ranked.length <= 1) {
    return {
      ranked,
      survivors: ranked,
      eliminated: [],
      dangerIds: new Set(),
      safeIds: new Set(ranked.map((p) => p.id)),
      elimCount: 0,
      cutoffDistance: 0,
      maxDistance,
      isTotalWipeout: false,
    };
  }

  // Nobody moved at all -> total wipeout revive
  if (maxDistance <= 0) {
    return {
      ranked,
      survivors: ranked,
      eliminated: [],
      dangerIds: new Set(ranked.map((p) => p.id)),
      safeIds: new Set(),
      elimCount: 0,
      cutoffDistance: 0,
      maxDistance: 0,
      isTotalWipeout: true,
    };
  }

  const baseElim =
    ranked.length === 2
      ? 1
      : Math.max(1, Math.round(ranked.length * (clampedPct / 100)));

  const zeroMovers = ranked.filter((p) => (p.raceDistance ?? 0) <= 0).length;
  const elimCount = Math.min(ranked.length - 1, Math.max(baseElim, zeroMovers));

  const safeCount = ranked.length - elimCount;
  const survivors = ranked.slice(0, safeCount);
  const eliminated = ranked.slice(safeCount);

  const lastSafeDist = survivors[survivors.length - 1]?.raceDistance ?? 0;
  const firstElimDist = eliminated[0]?.raceDistance ?? 0;
  const cutoffDistance =
    lastSafeDist === firstElimDist
      ? Math.max(0.5, lastSafeDist - 0.5)
      : (lastSafeDist + firstElimDist) / 2;

  return {
    ranked,
    survivors,
    eliminated,
    dangerIds: new Set(eliminated.map((p) => p.id)),
    safeIds: new Set(survivors.map((p) => p.id)),
    elimCount,
    cutoffDistance,
    maxDistance,
    isTotalWipeout: false,
  };
}
