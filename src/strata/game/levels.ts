import { scheduleCloudProgressSync } from '@/lib/cloud-progress';
import { getCurrentUserSessionPrefix } from '@/lib/unified-game-auth';
import { registerLevelWords } from './dictionary';

export type DifficultyTierId = 1 | 2 | 3;

export type ObstacleKind =
  | 'rotating-platform'
  | 'sliding-blocker'
  | 'sweeper-arm'
  | 'heavy-blocker';

export interface ObstacleConfig {
  id: string;
  kind: ObstacleKind;
  label: string;
  /** Angular speed (rad/s) for rotating-platform or sweeper-arm */
  speed?: number;
  /** Radius or half-length in world units */
  radius?: number;
  /** Amplitude for sliding-blocker oscillation */
  amplitude?: number;
  /** Oscillation axis ('x' | 'z') */
  axis?: 'x' | 'z';
  /** Base world position [x, y, z] */
  position?: [number, number, number];
  /** Box dimensions [w, h, d] for blockers */
  size?: [number, number, number];
}

export interface TileSlotSpec {
  letter: string;
  layer: number; // 0 = base, 1 = mid, 2 = top
  x: number;
  z: number;
  rotY?: number;
}

export interface LevelConfig {
  id: number;
  tier: DifficultyTierId;
  name: string;
  formation: string;
  description: string;
  minWordLength: number;
  timeLimitSec: number;
  targetScore: number;
  targetWordsCount: number;
  anchorWords: string[];
  tiles: TileSlotSpec[];
  obstacles: ObstacleConfig[];
}

export interface TierMeta {
  id: DifficultyTierId;
  name: string;
  subtitle: string;
  minWordLengthLabel: string;
  timeRuleLabel: string;
  physicsRuleLabel: string;
  requiredStarsToUnlock: number;
  accentHex: string;
}

export const TIER_META: Record<DifficultyTierId, TierMeta> = {
  1: {
    id: 1,
    name: 'Tier I · Foundations',
    subtitle: 'Static architectural stacks with relaxed pacing',
    minWordLengthLabel: '3+ letter words',
    timeRuleLabel: '125–150s timer',
    physicsRuleLabel: 'Gravity & 2-layer cascades',
    requiredStarsToUnlock: 0,
    accentHex: '#34D399',
  },
  2: {
    id: 2,
    name: 'Tier II · Kinetic',
    subtitle: 'Longer words under motion, turntables, and sweepers',
    minWordLengthLabel: '4+ letter words',
    timeRuleLabel: '95–115s timer',
    physicsRuleLabel: 'Rotating plinth, sliding bar & heavy blockers',
    requiredStarsToUnlock: 3,
    accentHex: '#F6C915',
  },
  3: {
    id: 3,
    name: 'Tier III · Crucible',
    subtitle: 'Three-layer monoliths with multi-obstacle physics',
    minWordLengthLabel: '4–7 letter anchors',
    timeRuleLabel: '80–95s timer',
    physicsRuleLabel: 'Fast turntable, sweeper arm & iron counterweights',
    requiredStarsToUnlock: 7,
    accentHex: '#F87171',
  },
};

function buildStackedTiles(
  wordLayers: Array<{
    layer: number;
    letters: string;
    coords: Array<[number, number, number?]>;
  }>
): TileSlotSpec[] {
  const specs: TileSlotSpec[] = [];
  for (const group of wordLayers) {
    const chars = group.letters.toUpperCase().split('');
    chars.forEach((letter, idx) => {
      const coord = group.coords[idx] ?? [0, 0, 0];
      specs.push({
        letter,
        layer: group.layer,
        x: coord[0],
        z: coord[1],
        rotY: coord[2] ?? 0,
      });
    });
  }
  return specs;
}

export const LEVELS: LevelConfig[] = [
  // ==================== TIER 1: FOUNDATIONS ====================
  {
    id: 1,
    tier: 1,
    name: 'Courtyard',
    formation: '2-Layer Terrace',
    description: 'Tap or drag tiles into the magnetic tray. Pulling lower stones collapses the layer above.',
    minWordLength: 3,
    timeLimitSec: 150,
    targetScore: 340,
    targetWordsCount: 3,
    anchorWords: ['STONE', 'CRAFT', 'LIGHT', 'NOTES', 'TONES', 'STAR', 'ARCH'],
    obstacles: [],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'STONECRAFT',
        coords: [
          [-2.2, -1.35, 0.04], [-1.1, -1.35, -0.03], [0, -1.35, 0.02], [1.1, -1.35, -0.05], [2.2, -1.35, 0.03],
          [-2.2, 0.05, -0.02], [-1.1, 0.05, 0.05], [0, 0.05, -0.04], [1.1, 0.05, 0.02], [2.2, 0.05, -0.03],
        ],
      },
      {
        layer: 1,
        letters: 'LIGHTA',
        coords: [
          [-1.65, -0.65, 0.05], [-0.55, -0.65, -0.04], [0.55, -0.65, 0.03],
          [1.65, -0.65, -0.02], [-0.55, 0.5, 0.04], [0.55, 0.5, -0.05],
        ],
      },
    ]),
  },
  {
    id: 2,
    tier: 1,
    name: 'Twin Steps',
    formation: 'Dual Stepped Plinth',
    description: 'Two parallel ridges built from rich anagram pairs. Clear either side to trigger a cascade.',
    minWordLength: 3,
    timeLimitSec: 135,
    targetScore: 460,
    targetWordsCount: 4,
    anchorWords: ['EARTH', 'HEART', 'SLATE', 'STEAL', 'LEAST', 'PLATE', 'SHORE', 'HORSE'],
    obstacles: [],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'EARTHSLATE',
        coords: [
          [-2.2, -1.5, 0.02], [-1.1, -1.5, -0.03], [0, -1.5, 0.04], [1.1, -1.5, -0.02], [2.2, -1.5, 0.03],
          [-2.2, -0.1, -0.04], [-1.1, -0.1, 0.02], [0, -0.1, -0.03], [1.1, -0.1, 0.04], [2.2, -0.1, -0.02],
        ],
      },
      {
        layer: 1,
        letters: 'PLATESOR',
        coords: [
          [-1.65, -1.45, -0.03], [-0.55, -1.45, 0.04], [0.55, -1.45, -0.02], [1.65, -1.45, 0.03],
          [-1.65, -0.05, 0.03], [-0.55, -0.05, -0.04], [0.55, -0.05, 0.02], [1.65, -0.05, -0.03],
        ],
      },
    ]),
  },
  {
    id: 3,
    tier: 1,
    name: 'Archway',
    formation: '3-Layer Pyramid',
    description: 'Your first three-stratum stack. Base basalt tiles award deep-stratum score bonuses.',
    minWordLength: 3,
    timeLimitSec: 125,
    targetScore: 560,
    targetWordsCount: 4,
    anchorWords: ['FRAME', 'FLAME', 'SPARK', 'SHARP', 'TOWER', 'POWER', 'BRICK', 'TRICK'],
    obstacles: [],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'FRAMESPARK',
        coords: [
          [-2.15, -1.4, 0.02], [-1.08, -1.4, -0.04], [0, -1.4, 0.03], [1.08, -1.4, -0.02], [2.15, -1.4, 0.04],
          [-2.15, -0.15, -0.03], [-1.08, -0.15, 0.04], [0, -0.15, -0.02], [1.08, -0.15, 0.03], [2.15, -0.15, -0.03],
        ],
      },
      {
        layer: 1,
        letters: 'TOWERL',
        coords: [
          [-1.15, -1.3, 0.04], [0, -1.3, -0.03], [1.15, -1.3, 0.02],
          [-1.15, -0.2, -0.02], [0, -0.2, 0.05], [1.15, -0.2, -0.04],
        ],
      },
      {
        layer: 2,
        letters: 'BCKI',
        coords: [
          [-0.6, -0.75, 0.06], [0.6, -0.75, -0.05],
          [-0.55, 0.35, -0.04], [0.55, 0.35, 0.05],
        ],
      },
    ]),
  },

  // ==================== TIER 2: KINETIC ====================
  {
    id: 4,
    tier: 2,
    name: 'Turntable',
    formation: 'Rotating Brass Plinth',
    description: 'Tier II raises minimum words to 4 letters. The brass turntable carries the entire stack in motion.',
    minWordLength: 4,
    timeLimitSec: 115,
    targetScore: 680,
    targetWordsCount: 4,
    anchorWords: ['ORBIT', 'PIVOT', 'PRISM', 'SPIRAL', 'SOLAR', 'POLAR', 'SCALE', 'LACES'],
    obstacles: [
      {
        id: 'turntable-1',
        kind: 'rotating-platform',
        label: 'Rotating Turntable',
        speed: 0.28,
        radius: 3.1,
        position: [0, -0.15, -0.65],
      },
    ],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'ORBITPRISM',
        coords: [
          [-1.7, -1.5, 0.1], [-0.58, -1.65, -0.05], [0.58, -1.65, 0.04], [1.7, -1.5, -0.08],
          [-1.9, -0.5, 0.03], [-0.65, -0.55, -0.04], [0.65, -0.55, 0.05], [1.9, -0.5, -0.03],
          [-0.65, 0.45, 0.04], [0.65, 0.45, -0.04],
        ],
      },
      {
        layer: 1,
        letters: 'SOLARSCALE',
        coords: [
          [-1.15, -1.15, 0.05], [0, -1.2, -0.04], [1.15, -1.15, 0.03],
          [-1.15, -0.05, -0.03], [0, -0.1, 0.04], [1.15, -0.05, -0.05],
          [-0.58, -1.65, 0.03], [0.58, -1.65, -0.03], [-0.65, 0.45, -0.02], [0.65, 0.45, 0.02],
        ],
      },
    ]),
  },
  {
    id: 5,
    tier: 2,
    name: 'Crossbeam',
    formation: 'Oscillating Channel',
    description: 'A sliding brass barrier sweeps the plinth while heavy basalt weights pin key letters underneath.',
    minWordLength: 4,
    timeLimitSec: 105,
    targetScore: 760,
    targetWordsCount: 4,
    anchorWords: ['CRATE', 'TRACE', 'REACT', 'ANGLE', 'ANGEL', 'GLEAN', 'PLANE', 'PANEL', 'SHARD', 'SHADE'],
    obstacles: [
      {
        id: 'slider-1',
        kind: 'sliding-blocker',
        label: 'Sliding Brass Bar',
        speed: 1.15,
        amplitude: 2.3,
        axis: 'x',
        position: [0, 0.34, 0.62],
        size: [1.55, 0.5, 0.36],
      },
      {
        id: 'weight-1',
        kind: 'heavy-blocker',
        label: 'Basalt Weight',
        position: [-0.6, 1.35, -0.85],
        size: [0.92, 0.56, 0.92],
      },
      {
        id: 'weight-2',
        kind: 'heavy-blocker',
        label: 'Basalt Weight',
        position: [0.6, 1.35, -0.85],
        size: [0.92, 0.56, 0.92],
      },
    ],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'CRATEANGLE',
        coords: [
          [-2.2, -1.55, 0.02], [-1.1, -1.55, -0.03], [0, -1.55, 0.04], [1.1, -1.55, -0.02], [2.2, -1.55, 0.03],
          [-2.2, -0.45, -0.03], [-1.1, -0.45, 0.03], [0, -0.45, -0.04], [1.1, -0.45, 0.02], [2.2, -0.45, -0.02],
        ],
      },
      {
        layer: 1,
        letters: 'PLANESHARD',
        coords: [
          [-1.65, -1.45, 0.04], [-0.55, -1.45, -0.03], [0.55, -1.45, 0.02], [1.65, -1.45, -0.04],
          [-1.65, -0.45, -0.02], [1.65, -0.45, 0.03],
          [-2.2, -1.0, 0.02], [2.2, -1.0, -0.03], [-0.55, -0.45, 0.04], [0.55, -0.45, -0.04],
        ],
      },
    ]),
  },
  {
    id: 6,
    tier: 2,
    name: 'Ziggurat',
    formation: '3-Layer Kinetic Spire',
    description: 'A spinning three-layer pyramid topped with a forged iron cap. Push the cap off to unlock the crown.',
    minWordLength: 4,
    timeLimitSec: 95,
    targetScore: 860,
    targetWordsCount: 5,
    anchorWords: ['TORQUE', 'QUARTZ', 'FORGE', 'METAL', 'ALTER', 'ALERT', 'STEAM', 'TEAMS', 'LAYER', 'RELAY'],
    obstacles: [
      {
        id: 'turntable-2',
        kind: 'rotating-platform',
        label: 'Kinetic Turntable',
        speed: -0.36,
        radius: 3.1,
        position: [0, -0.15, -0.65],
      },
      {
        id: 'weight-cap',
        kind: 'heavy-blocker',
        label: 'Iron Capstone',
        position: [0, 1.95, -0.65],
        size: [1.0, 0.56, 1.0],
      },
    ],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'TORQUEMETA',
        coords: [
          [-1.7, -1.65, 0.02], [-0.58, -1.65, -0.03], [0.58, -1.65, 0.04], [1.7, -1.65, -0.02],
          [-1.7, -0.65, -0.03], [-0.58, -0.65, 0.02], [0.58, -0.65, -0.04], [1.7, -0.65, 0.03],
          [-0.58, 0.35, 0.03], [0.58, 0.35, -0.02],
        ],
      },
      {
        layer: 1,
        letters: 'STEAMLAYER',
        coords: [
          [-1.15, -1.35, -0.03], [0, -1.35, 0.04], [1.15, -1.35, -0.02],
          [-1.15, -0.25, 0.03], [0, -0.25, -0.04], [1.15, -0.25, 0.02],
          [-1.7, -0.1, 0.03], [1.7, -0.1, -0.03], [-0.58, -0.8, 0.02], [0.58, -0.8, -0.02],
        ],
      },
      {
        layer: 2,
        letters: 'FORG',
        coords: [
          [-0.62, -1.2, 0.04], [0.62, -1.2, -0.04],
          [-0.62, -0.1, -0.03], [0.62, -0.1, 0.03],
        ],
      },
    ]),
  },

  // ==================== TIER 3: CRUCIBLE ====================
  {
    id: 7,
    tier: 3,
    name: 'Gyroscope',
    formation: 'Turntable + Sweeper Arm',
    description: 'Tier III pairs a rotating platform with a counter-sweeping brass arm. Time your pulls carefully.',
    minWordLength: 4,
    timeLimitSec: 95,
    targetScore: 980,
    targetWordsCount: 5,
    anchorWords: ['GRAVITY', 'BALANCE', 'VECTOR', 'FACTOR', 'REACTOR', 'SPIRAL', 'PRISM', 'ORBIT'],
    obstacles: [
      {
        id: 'turntable-3',
        kind: 'rotating-platform',
        label: 'Fast Turntable',
        speed: 0.42,
        radius: 3.15,
        position: [0, -0.15, -0.65],
      },
      {
        id: 'sweeper-1',
        kind: 'sweeper-arm',
        label: 'Counter Sweeper Arm',
        speed: -0.58,
        radius: 2.85,
        position: [0, 0.92, -0.65],
        size: [2.85, 0.28, 0.26],
      },
    ],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'GRAVITYBAL',
        coords: [
          [-1.75, -1.7, 0.04], [-0.58, -1.7, -0.03], [0.58, -1.7, 0.02], [1.75, -1.7, -0.04],
          [-1.75, -0.65, -0.02], [-0.58, -0.65, 0.03], [0.58, -0.65, -0.03], [1.75, -0.65, 0.04],
          [-0.6, 0.4, 0.02], [0.6, 0.4, -0.02],
        ],
      },
      {
        layer: 1,
        letters: 'VECTORANCE',
        coords: [
          [-1.18, -1.4, -0.03], [0, -1.4, 0.03], [1.18, -1.4, -0.04],
          [-1.18, -0.25, 0.02], [0, -0.25, -0.03], [1.18, -0.25, 0.04],
          [-1.75, 0.2, 0.05], [1.75, 0.2, -0.05], [-0.58, -0.85, -0.02], [0.58, -0.85, 0.02],
        ],
      },
      {
        layer: 2,
        letters: 'SPIRA',
        coords: [
          [-0.65, -1.25, 0.03], [0.65, -1.25, -0.03],
          [0, -0.65, 0.04],
          [-0.65, -0.05, -0.04], [0.65, -0.05, 0.02],
        ],
      },
    ]),
  },
  {
    id: 8,
    tier: 3,
    name: 'Pendulum Gate',
    formation: 'Guarded Double Wall',
    description: 'Dual sliding gates and three iron counterweights guard a dense 3-layer chamber of 5–7 letter anagrams.',
    minWordLength: 4,
    timeLimitSec: 85,
    targetScore: 1120,
    targetWordsCount: 5,
    anchorWords: ['KINETIC', 'CASCADE', 'SHATTER', 'SCATTER', 'GARDEN', 'DANGER', 'CLUSTER', 'LUSTER'],
    obstacles: [
      {
        id: 'slider-front',
        kind: 'sliding-blocker',
        label: 'Front Gate Bar',
        speed: 1.5,
        amplitude: 2.2,
        axis: 'x',
        position: [0, 0.34, 0.65],
        size: [1.5, 0.48, 0.34],
      },
      {
        id: 'slider-mid',
        kind: 'sliding-blocker',
        label: 'Upper Gate Bar',
        speed: -1.35,
        amplitude: 2.1,
        axis: 'x',
        position: [0, 0.92, -1.78],
        size: [1.5, 0.42, 0.32],
      },
      {
        id: 'weight-a',
        kind: 'heavy-blocker',
        label: 'Iron Block',
        position: [-1.2, 1.4, -0.75],
        size: [0.9, 0.56, 0.9],
      },
      {
        id: 'weight-b',
        kind: 'heavy-blocker',
        label: 'Iron Block',
        position: [1.2, 1.4, -0.75],
        size: [0.9, 0.56, 0.9],
      },
    ],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'KINETICCAS',
        coords: [
          [-2.2, -1.45, 0.02], [-1.1, -1.45, -0.03], [0, -1.45, 0.04], [1.1, -1.45, -0.02], [2.2, -1.45, 0.03],
          [-2.2, -0.35, -0.03], [-1.1, -0.35, 0.04], [0, -0.35, -0.02], [1.1, -0.35, 0.03], [2.2, -0.35, -0.04],
        ],
      },
      {
        layer: 1,
        letters: 'DANGERSHAT',
        coords: [
          [-1.65, -1.4, -0.03], [-0.55, -1.4, 0.02], [0.55, -1.4, -0.04], [1.65, -1.4, 0.03],
          [-1.65, -0.35, 0.04], [-0.55, -0.35, -0.03], [0.55, -0.35, 0.02], [1.65, -0.35, -0.02],
          [0, -0.9, 0.04], [0, 0.15, -0.04],
        ],
      },
      {
        layer: 2,
        letters: 'CLUSTE',
        coords: [
          [-0.6, -1.1, 0.03], [0.6, -1.1, -0.03],
          [0, -0.65, 0.04], [-0.6, -0.2, -0.04], [0.6, -0.2, 0.03], [0, -1.5, -0.02],
        ],
      },
    ]),
  },
  {
    id: 9,
    tier: 3,
    name: 'Monolith Citadel',
    formation: 'Crucible Grand Tower',
    description: 'The ultimate Strata challenge: fast turntable, counter-sweeper, and iron sentinels under an 80-second clock.',
    minWordLength: 4,
    timeLimitSec: 80,
    targetScore: 1280,
    targetWordsCount: 6,
    anchorWords: ['STRATUM', 'MONOLITH', 'CITADEL', 'GRANITE', 'CRYSTAL', 'FULCRUM', 'MAGNET', 'MANTLE', 'MENTAL'],
    obstacles: [
      {
        id: 'turntable-final',
        kind: 'rotating-platform',
        label: 'Citadel Turntable',
        speed: -0.46,
        radius: 3.2,
        position: [0, -0.15, -0.65],
      },
      {
        id: 'sweeper-final',
        kind: 'sweeper-arm',
        label: 'Citadel Sweeper',
        speed: 0.68,
        radius: 2.95,
        position: [0, 1.15, -0.65],
        size: [2.95, 0.28, 0.26],
      },
      {
        id: 'weight-final-1',
        kind: 'heavy-blocker',
        label: 'Citadel Sentinel',
        position: [0, 2.05, -0.65],
        size: [0.95, 0.56, 0.95],
      },
    ],
    tiles: buildStackedTiles([
      {
        layer: 0,
        letters: 'STRATUMCIT',
        coords: [
          [-1.75, -1.7, 0.03], [-0.58, -1.7, -0.02], [0.58, -1.7, 0.04], [1.75, -1.7, -0.03],
          [-1.75, -0.65, -0.04], [-0.58, -0.65, 0.02], [0.58, -0.65, -0.03], [1.75, -0.65, 0.02],
          [-0.6, 0.4, -0.02], [0.6, 0.4, 0.03],
        ],
      },
      {
        layer: 1,
        letters: 'GRANITEMAG',
        coords: [
          [-1.18, -1.45, 0.04], [0, -1.45, -0.03], [1.18, -1.45, 0.02],
          [-1.18, -0.3, -0.02], [0, -0.3, 0.04], [1.18, -0.3, -0.03],
          [-1.75, 0.2, 0.02], [1.75, 0.2, -0.02], [-0.58, -0.88, -0.04], [0.58, -0.88, 0.04],
        ],
      },
      {
        layer: 2,
        letters: 'ADELNO',
        coords: [
          [-0.75, -1.25, 0.04], [0.75, -1.25, -0.04],
          [-0.75, -0.1, -0.03], [0.75, -0.1, 0.03],
          [0, -1.25, 0.02], [0, -0.1, -0.02],
        ],
      },
    ]),
  },
];

// Guarantee all anchor words across every level exist in dictionary
for (const lvl of LEVELS) {
  registerLevelWords(lvl.anchorWords);
}

// ==================== PROGRESSION PERSISTENCE ====================

export interface LevelRecord {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestScore: number;
  bestTimeRemaining: number;
}

export interface ProgressionState {
  records: Record<number, LevelRecord>;
  sandboxUnlocked: boolean;
  lastSolvedDate?: string | null;
  solvedDates?: string[];
  totalWordsFound?: number;
}

const LEGACY_STORAGE_KEY = 'strata_progression_v1';

export function getStrataStorageKey(): string {
  return `strata_progression_v1_${getCurrentUserSessionPrefix()}`;
}

export function loadProgression(): ProgressionState {
  const empty: ProgressionState = {
    records: {},
    sandboxUnlocked: false,
    lastSolvedDate: null,
    solvedDates: [],
    totalWordsFound: 0,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const scopedKey = getStrataStorageKey();
    const raw =
      window.localStorage.getItem(scopedKey) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    return {
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      sandboxUnlocked: Boolean(parsed.sandboxUnlocked),
      lastSolvedDate: typeof parsed.lastSolvedDate === 'string' ? parsed.lastSolvedDate : null,
      solvedDates: Array.isArray(parsed.solvedDates) ? parsed.solvedDates : [],
      totalWordsFound: Number.isFinite(Number(parsed.totalWordsFound))
        ? Math.max(0, Math.floor(Number(parsed.totalWordsFound)))
        : 0,
    };
  } catch {
    return empty;
  }
}

export function saveProgression(state: ProgressionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStrataStorageKey(), JSON.stringify(state));
    scheduleCloudProgressSync('strata', { progression: state });
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getTotalStars(state: ProgressionState): number {
  return Object.values(state.records).reduce((sum, r) => sum + (r.stars || 0), 0);
}

export function getCampaignScore(state: ProgressionState): number {
  return Object.values(state.records).reduce((sum, r) => sum + (r.bestScore || 0), 0);
}

export function getLevelsClearedCount(state: ProgressionState): number {
  return Object.values(state.records).filter((r) => r.completed).length;
}

export function isTierUnlocked(tier: DifficultyTierId, state: ProgressionState): boolean {
  if (state.sandboxUnlocked || tier === 1) return true;
  return getTotalStars(state) >= TIER_META[tier].requiredStarsToUnlock;
}

export function isLevelUnlocked(levelId: number, state: ProgressionState): boolean {
  if (state.sandboxUnlocked || levelId === 1) return true;
  const lvl = LEVELS.find((l) => l.id === levelId);
  if (!lvl) return false;
  if (!isTierUnlocked(lvl.tier, state)) return false;

  // First level of an unlocked tier is immediately open; subsequent levels open after previous level completion
  const prevInTier = LEVELS.filter((l) => l.tier === lvl.tier && l.id < levelId);
  if (prevInTier.length === 0) return true;
  const immediatePrev = prevInTier[prevInTier.length - 1];
  return Boolean(state.records[immediatePrev.id]?.completed);
}

export function computeStars(
  score: number,
  targetScore: number,
  timeRemaining: number,
  timeLimit: number,
  tilesRemaining: number
): 1 | 2 | 3 {
  const timeRatio = timeLimit > 0 ? timeRemaining / timeLimit : 0;
  if (tilesRemaining === 0 || (score >= targetScore * 1.45 && timeRatio >= 0.25)) {
    return 3;
  }
  if (score >= targetScore * 1.15 || timeRatio >= 0.3) {
    return 2;
  }
  return 1;
}

export function recordLevelWin(
  state: ProgressionState,
  levelId: number,
  score: number,
  timeRemaining: number,
  stars: 1 | 2 | 3,
  wordsFoundCount = 0,
  todayDateKey?: string
): ProgressionState {
  const prev = state.records[levelId];
  const nextRecord: LevelRecord = {
    completed: true,
    stars: Math.max(prev?.stars ?? 0, stars) as 1 | 2 | 3,
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    bestTimeRemaining: Math.max(prev?.bestTimeRemaining ?? 0, Math.round(timeRemaining)),
  };
  const nextSolvedDates = Array.from(
    new Set([
      ...(Array.isArray(state.solvedDates) ? state.solvedDates : []),
      ...(todayDateKey ? [todayDateKey] : []),
    ])
  ).sort();
  const nextState: ProgressionState = {
    ...state,
    records: {
      ...state.records,
      [levelId]: nextRecord,
    },
    lastSolvedDate: todayDateKey || state.lastSolvedDate || null,
    solvedDates: nextSolvedDates,
    totalWordsFound: (state.totalWordsFound || 0) + Math.max(0, wordsFoundCount),
  };
  saveProgression(nextState);
  return nextState;
}
