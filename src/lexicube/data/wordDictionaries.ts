import { CubeSize, FaceId, FacePalette, WordPuzzleSet } from '../types/cube';

export const FACE_ORDER: FaceId[] = ['F', 'R', 'B', 'L', 'U', 'D'];

/**
 * Six vibrant-matte speedcube face palettes calibrated for WCAG AA+ ink legibility
 * and unmistakable color separation under 3-point studio PBR lighting, harmonized
 * with The Missing Piece Royal Purple & Metallic Gold aesthetic.
 * Every face satisfies right × up = normal (right-handed coordinate system).
 */
export const FACE_PALETTES: Record<FaceId, FacePalette> = {
  F: {
    id: 'F',
    name: 'Crimson',
    label: 'Front',
    tileHex: '#C9383E',
    inkHex: '#FFFDF8',
    accentHex: '#FCA5A5',
    swatchHex: '#DC464C',
    normal: [0, 0, 1],
    right: [1, 0, 0],
    up: [0, 1, 0],
  },
  R: {
    id: 'R',
    name: 'Cobalt',
    label: 'Right',
    tileHex: '#2563EB',
    inkHex: '#F8FAFC',
    accentHex: '#93C5FD',
    swatchHex: '#3B82F6',
    normal: [1, 0, 0],
    right: [0, 0, -1],
    up: [0, 1, 0],
  },
  B: {
    id: 'B',
    name: 'Tangerine',
    label: 'Back',
    tileHex: '#EA7A24',
    inkHex: '#111827',
    accentHex: '#FDBA74',
    swatchHex: '#F97316',
    normal: [0, 0, -1],
    right: [-1, 0, 0],
    up: [0, 1, 0],
  },
  L: {
    id: 'L',
    name: 'Emerald',
    label: 'Left',
    tileHex: '#16804A',
    inkHex: '#F8FAFC',
    accentHex: '#6EE7B7',
    swatchHex: '#10B981',
    normal: [-1, 0, 0],
    right: [0, 0, 1],
    up: [0, 1, 0],
  },
  U: {
    id: 'U',
    name: 'Ivory',
    label: 'Top',
    tileHex: '#F1ECE2',
    inkHex: '#1E0833',
    accentHex: '#E9E2F5',
    swatchHex: '#F4F0E8',
    normal: [0, 1, 0],
    right: [1, 0, 0],
    up: [0, 0, -1],
  },
  D: {
    id: 'D',
    name: 'Royal Gold',
    label: 'Bottom',
    tileHex: '#F6C915',
    inkHex: '#1E0833',
    accentHex: '#FFE47A',
    swatchHex: '#F6C915',
    normal: [0, -1, 0],
    right: [1, 0, 0],
    up: [0, 0, 1],
  },
};

export const WORD_PUZZLE_SETS: Record<CubeSize, WordPuzzleSet[]> = {
  3: [
    {
      id: '3-classic',
      title: 'Classic Trio',
      size: 3,
      faces: {
        F: ['CAT', 'DOG', 'SUN'],
        R: ['SKY', 'SEA', 'BAY'],
        B: ['FOX', 'OWL', 'BEE'],
        L: ['OAK', 'ELM', 'FIR'],
        U: ['ICE', 'AIR', 'DEW'],
        D: ['GEM', 'ORE', 'RAY'],
      },
    },
    {
      id: '3-atelier',
      title: 'Atelier Craft',
      size: 3,
      faces: {
        F: ['RED', 'INK', 'ART'],
        R: ['MAP', 'KEY', 'ARC'],
        B: ['WAX', 'DYE', 'HUE'],
        L: ['BOX', 'PIN', 'SAW'],
        U: ['TOP', 'CAP', 'RIM'],
        D: ['ORB', 'JET', 'ZAP'],
      },
    },
    {
      id: '3-voyage',
      title: 'Horizon',
      size: 3,
      faces: {
        F: ['RUN', 'HOP', 'FLY'],
        R: ['OAR', 'BOW', 'FIN'],
        B: ['CAR', 'BUS', 'VAN'],
        L: ['FEN', 'BOG', 'LOG'],
        U: ['FOG', 'JET', 'ZEN'],
        D: ['CUP', 'MUG', 'JAR'],
      },
    },
  ],
  4: [
    {
      id: '4-elements',
      title: 'Four Elements',
      size: 4,
      faces: {
        F: ['FIRE', 'RUBY', 'ROSE', 'GLOW'],
        R: ['WAVE', 'TIDE', 'BLUE', 'MIST'],
        B: ['DAWN', 'DUSK', 'WARM', 'SAND'],
        L: ['LEAF', 'MOSS', 'PINE', 'FERN'],
        U: ['SNOW', 'PEAK', 'WIND', 'STAR'],
        D: ['GOLD', 'BEAM', 'NOON', 'HALO'],
      },
    },
    {
      id: '4-expedition',
      title: 'Expedition',
      size: 4,
      faces: {
        F: ['SHIP', 'SAIL', 'PORT', 'HELM'],
        R: ['MAPS', 'PATH', 'TREK', 'CAMP'],
        B: ['LION', 'BEAR', 'WOLF', 'HAWK'],
        L: ['JADE', 'VINE', 'SAGE', 'HERB'],
        U: ['MOON', 'VOID', 'NOVA', 'AURA'],
        D: ['COIN', 'RING', 'GEMS', 'LUTE'],
      },
    },
  ],
  5: [
    {
      id: '5-horizons',
      title: 'Wild Horizons',
      size: 5,
      faces: {
        F: ['FLAME', 'SPARK', 'CORAL', 'BLAZE', 'EMBER'],
        R: ['OCEAN', 'DRIFT', 'SHOAL', 'RIVER', 'SURGE'],
        B: ['SOLAR', 'AMBER', 'DUNES', 'TIGER', 'OCHRE'],
        L: ['GROVE', 'CEDAR', 'FLORA', 'MOSSY', 'WOODS'],
        U: ['FROST', 'CLOUD', 'PEAKS', 'LIGHT', 'CRISP'],
        D: ['GLEAM', 'SHINY', 'CROWN', 'HONEY', 'SUNNY'],
      },
    },
    {
      id: '5-lexicon',
      title: 'Grand Lexicon',
      size: 5,
      faces: {
        F: ['HEART', 'BRAVE', 'PULSE', 'VIVID', 'CHARM'],
        R: ['AZURE', 'DEPTH', 'WHALE', 'BRINE', 'TIDAL'],
        B: ['OASIS', 'SPICE', 'TOPAZ', 'TANGO', 'MAPLE'],
        L: ['BLOOM', 'FERNS', 'OLIVE', 'BASIL', 'THYME'],
        U: ['IVORY', 'PEARL', 'STEAM', 'QUIET', 'ETHER'],
        D: ['TOAST', 'LEMON', 'WHEAT', 'BRASS', 'GUILD'],
      },
    },
  ],
};

export function getPuzzleSet(size: CubeSize, setIndex: number): WordPuzzleSet {
  const sets = WORD_PUZZLE_SETS[size];
  const safeIndex = ((setIndex % sets.length) + sets.length) % sets.length;
  const set = sets[safeIndex];
  for (const faceId of FACE_ORDER) {
    const words = set.faces[faceId];
    if (words.length !== size) {
      throw new Error(`Puzzle set ${set.id} face ${faceId} expected ${size} words`);
    }
    for (const w of words) {
      if (w.length !== size) {
        throw new Error(`Word "${w}" in ${set.id} face ${faceId} expected length ${size}`);
      }
    }
  }
  return set;
}
