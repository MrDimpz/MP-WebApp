import { getLondonTodayDateStr } from '@/lib/daily-streak';
import type {
  BonusFrogTarget,
  DailyPuzzle,
  DifferenceTarget,
  MutationType,
  PoisonDartFrogMorph,
  PropKind,
  PropLayer,
  PuzzleDifficulty,
  PuzzleTheme,
  SceneProp,
  ScoreBreakdown,
  ThemePalette,
} from '../types/game';

export const ARCHIVE_MONTHS = 6;

function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashDateString(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayDateKey(): string {
  return getLondonTodayDateStr();
}

export function getArchiveStartDateKey(todayKey = getTodayDateKey()): string {
  const today = parseDateKey(todayKey);
  const start = new Date(today.getFullYear(), today.getMonth() - ARCHIVE_MONTHS, today.getDate());
  return formatDateKey(start);
}

export function getArchiveDateKeys(todayKey = getTodayDateKey()): string[] {
  const startKey = getArchiveStartDateKey(todayKey);
  const start = parseDateKey(startKey);
  const end = parseDateKey(todayKey);
  const keys: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    keys.push(formatDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return keys.reverse();
}

export function formatReadableDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthHeading(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

interface ThemeSpec {
  id: PuzzleTheme;
  label: string;
  palettes: ThemePalette[];
  titleAdjectives: string[];
  titleNouns: string[];
  skyPool: PropKind[];
  farPool: PropKind[];
  midPool: PropKind[];
  fgPool: PropKind[];
  microPool: PropKind[];
}

const THEME_SPECS: ThemeSpec[] = [
  {
    id: 'conservatory',
    label: 'Botanical Conservatory',
    titleAdjectives: ['Sunny', 'Dewdrop', 'Emerald', 'Blooming', 'Whimsical', 'Glasshouse'],
    titleNouns: ['Palm Pavilion', 'Orchid Garden', 'Terrarium', 'Greenhouse', 'Botanica', 'Atrium'],
    palettes: [
      {
        skyTop: '#22B8CF',
        skyBottom: '#A5F3FC',
        horizon: '#34D399',
        ground: '#FEF3C7',
        groundAccent: '#FDE68A',
        structure: '#0F766E',
        structureTrim: '#F59E0B',
        ink: '#1E112A',
        warmAccent: '#F97316',
        coolAccent: '#10B981',
        highlight: '#FEF9C3',
        popAccent: '#EC4899',
      },
      {
        skyTop: '#38BDF8',
        skyBottom: '#FDE68A',
        horizon: '#4ADE80',
        ground: '#FFEDD5',
        groundAccent: '#FED7AA',
        structure: '#15803D',
        structureTrim: '#FACC15',
        ink: '#1D1229',
        warmAccent: '#EF4444',
        coolAccent: '#06B6D4',
        highlight: '#FFFBEB',
        popAccent: '#A855F7',
      },
    ],
    skyPool: ['sunDisc', 'cloudCluster', 'rainbowArc', 'butterfly', 'hangingLantern', 'birdFlock', 'buntingBanner'],
    farPool: ['archWindow', 'clockDial', 'flowerBox', 'hangingLantern', 'beeHive', 'windmill'],
    midPool: ['pottedMonstera', 'sunflowerPot', 'cartoonFrog', 'cartoonCat', 'cartoonFox', 'wateringCan', 'signPost'],
    fgPool: ['mushroomCluster', 'cartoonDog', 'teaCup', 'cakeStand', 'bookStack', 'pottedMonstera', 'butterfly', 'wateringCan'],
    microPool: ['butterfly', 'teaCup', 'mushroomCluster', 'flowerBox', 'sunflowerPot'],
  },
  {
    id: 'lighthouse',
    label: 'Harbor Lighthouse',
    titleAdjectives: ['Breezy', 'Foghorn', 'Breakwater', 'Splashing', 'Beacon', 'Sunny'],
    titleNouns: ['Point', 'Harbor', 'Headland', 'Jetty', 'Cove', 'Pier'],
    palettes: [
      {
        skyTop: '#0284C7',
        skyBottom: '#7DD3FC',
        horizon: '#10B981',
        ground: '#0EA5E9',
        groundAccent: '#0369A1',
        structure: '#FFFFFF',
        structureTrim: '#EF4444',
        ink: '#161128',
        warmAccent: '#F97316',
        coolAccent: '#14B8A6',
        highlight: '#FEF08A',
        popAccent: '#F43F5E',
      },
      {
        skyTop: '#6366F1',
        skyBottom: '#FDBA74',
        horizon: '#2DD4BF',
        ground: '#0284C7',
        groundAccent: '#1D4ED8',
        structure: '#FFFBEB',
        structureTrim: '#EC4899',
        ink: '#1A112A',
        warmAccent: '#FB923C',
        coolAccent: '#22D3EE',
        highlight: '#FEF9C3',
        popAccent: '#FACC15',
      },
    ],
    skyPool: ['sunDisc', 'cloudCluster', 'seagull', 'hotAirBalloon', 'biplane', 'kite', 'birdFlock'],
    farPool: ['lighthouseTower', 'sailboat', 'weathervane', 'windmill', 'signPost', 'buntingBanner'],
    midPool: ['sailboat', 'buoy', 'seagull', 'cartoonCrab', 'cartoonPenguin', 'beachUmbrella', 'lamppost'],
    fgPool: ['cartoonCrab', 'cartoonCat', 'cartoonDog', 'pirateChest', 'buoy', 'seagull', 'teaCup', 'flowerBox'],
    microPool: ['seagull', 'buoy', 'teaCup', 'butterfly', 'flowerBox'],
  },
  {
    id: 'observatory',
    label: 'Celestial Observatory',
    titleAdjectives: ['Starry', 'Cosmic', 'Astral', 'Gilded', 'Moonlit', 'Comet'],
    titleNouns: ['Orrery', 'Rotunda', 'Star Dome', 'Chartroom', 'Planisphere', 'Tower'],
    palettes: [
      {
        skyTop: '#1E1B4B',
        skyBottom: '#4338CA',
        horizon: '#312E81',
        ground: '#FDE68A',
        groundAccent: '#F59E0B',
        structure: '#3730A3',
        structureTrim: '#FACC15',
        ink: '#140C24',
        warmAccent: '#F97316',
        coolAccent: '#38BDF8',
        highlight: '#FEF08A',
        popAccent: '#F472B6',
      },
      {
        skyTop: '#2E1065',
        skyBottom: '#7E22CE',
        horizon: '#4C1D95',
        ground: '#FEF3C7',
        groundAccent: '#FDBA74',
        structure: '#581C87',
        structureTrim: '#FDE047',
        ink: '#150B26',
        warmAccent: '#FB7185',
        coolAccent: '#2DD4BF',
        highlight: '#FEF9C3',
        popAccent: '#38BDF8',
      },
    ],
    skyPool: ['crescentMoon', 'cloudCluster', 'hangingLantern', 'constellationFrame', 'birdFlock', 'hotAirBalloon'],
    farPool: ['telescope', 'orrery', 'archWindow', 'constellationFrame', 'clockDial', 'grandfatherClock'],
    midPool: ['cartoonOwl', 'cartoonRobot', 'cartoonCat', 'orrery', 'telescope', 'gearCluster', 'vinylShelf'],
    fgPool: ['bookStack', 'teaCup', 'pocketWatch', 'cartoonOwl', 'cartoonFox', 'pottedMonstera', 'cakeStand'],
    microPool: ['pocketWatch', 'teaCup', 'bookStack', 'gearCluster', 'clockDial'],
  },
  {
    id: 'cafe',
    label: 'Canal Café Terrace',
    titleAdjectives: ['Croissant', 'Cobblestone', 'Espresso', 'Lantern', 'Bistro', 'Sunny'],
    titleNouns: ['Terrace', 'Patisserie', 'Corner', 'Promenade', 'Square', 'Veranda'],
    palettes: [
      {
        skyTop: '#0EA5E9',
        skyBottom: '#BAE6FD',
        horizon: '#FDBA74',
        ground: '#FDE68A',
        groundAccent: '#E2C290',
        structure: '#FFFBEB',
        structureTrim: '#EF4444',
        ink: '#1F112B',
        warmAccent: '#F97316',
        coolAccent: '#14B8A6',
        highlight: '#FEF9C3',
        popAccent: '#EC4899',
      },
      {
        skyTop: '#8B5CF6',
        skyBottom: '#FBCFE8',
        horizon: '#FDE68A',
        ground: '#FEF3C7',
        groundAccent: '#D6B78B',
        structure: '#FFFFFF',
        structureTrim: '#0EA5E9',
        ink: '#1E112A',
        warmAccent: '#F43F5E',
        coolAccent: '#10B981',
        highlight: '#FFFBEB',
        popAccent: '#FACC15',
      },
    ],
    skyPool: ['sunDisc', 'cloudCluster', 'birdFlock', 'hangingLantern', 'buntingBanner', 'butterfly'],
    farPool: ['bistroAwning', 'archWindow', 'lamppost', 'flowerBox', 'clockDial', 'signPost'],
    midPool: ['cartoonChef', 'bistroTable', 'bicycle', 'iceCreamCart', 'mailbox', 'cartoonCat', 'pottedMonstera'],
    fgPool: ['cakeStand', 'teaCup', 'cartoonDog', 'cartoonCat', 'bookStack', 'bistroTable', 'sunflowerPot', 'popcornBucket'],
    microPool: ['teaCup', 'cakeStand', 'flowerBox', 'butterfly', 'bookStack'],
  },
  {
    id: 'chalet',
    label: 'Alpine Chalet & Rail',
    titleAdjectives: ['Snowdrop', 'Timberline', 'Glacier', 'Pinecrest', 'Viaduct', 'Cozy'],
    titleNouns: ['Chalet', 'Switchback', 'Station', 'Lodge', 'Village', 'Pass'],
    palettes: [
      {
        skyTop: '#2563EB',
        skyBottom: '#BAE6FD',
        horizon: '#60A5FA',
        ground: '#F8FAFC',
        groundAccent: '#CBD5E1',
        structure: '#B45309',
        structureTrim: '#F59E0B',
        ink: '#171128',
        warmAccent: '#EF4444',
        coolAccent: '#10B981',
        highlight: '#FEF08A',
        popAccent: '#F97316',
      },
      {
        skyTop: '#4F46E5',
        skyBottom: '#FDBA74',
        horizon: '#818CF8',
        ground: '#F1F5F9',
        groundAccent: '#CBD5E1',
        structure: '#92400E',
        structureTrim: '#FACC15',
        ink: '#19112A',
        warmAccent: '#F43F5E',
        coolAccent: '#06B6D4',
        highlight: '#FEF9C3',
        popAccent: '#22C55E',
      },
    ],
    skyPool: ['sunDisc', 'crescentMoon', 'cloudCluster', 'hotAirBalloon', 'biplane', 'birdFlock'],
    farPool: ['chaletGable', 'pineTree', 'steamTrain', 'weathervane', 'signPost', 'lamppost'],
    midPool: ['steamTrain', 'cartoonPenguin', 'cartoonFox', 'pineTree', 'mailbox', 'cartoonOwl', 'lamppost'],
    fgPool: ['cartoonDog', 'cartoonPenguin', 'mushroomCluster', 'flowerBox', 'wateringCan', 'teaCup', 'cartoonCat', 'bookStack'],
    microPool: ['teaCup', 'mushroomCluster', 'flowerBox', 'pocketWatch', 'butterfly'],
  },
  {
    id: 'clockshop',
    label: 'Clockmaker’s Atelier',
    titleAdjectives: ['Tick-Tock', 'Cuckoo', 'Gilded', 'Wind-Up', 'Brasswork', 'Whirring'],
    titleNouns: ['Workshop', 'Clockshop', 'Gallery', 'Belfry', 'Atelier', 'Cabinet'],
    palettes: [
      {
        skyTop: '#92400E',
        skyBottom: '#FDE68A',
        horizon: '#B45309',
        ground: '#FED7AA',
        groundAccent: '#D97706',
        structure: '#78350F',
        structureTrim: '#FACC15',
        ink: '#1F1118',
        warmAccent: '#EF4444',
        coolAccent: '#0EA5E9',
        highlight: '#FEF9C3',
        popAccent: '#EC4899',
      },
      {
        skyTop: '#1E3A8A',
        skyBottom: '#93C5FD',
        horizon: '#3B82F6',
        ground: '#FEF3C7',
        groundAccent: '#F59E0B',
        structure: '#334155',
        structureTrim: '#FDE047',
        ink: '#171124',
        warmAccent: '#F97316',
        coolAccent: '#14B8A6',
        highlight: '#FFFBEB',
        popAccent: '#A855F7',
      },
    ],
    skyPool: ['hangingLantern', 'gearCluster', 'clockDial', 'constellationFrame', 'buntingBanner'],
    farPool: ['grandfatherClock', 'archWindow', 'gearCluster', 'clockDial', 'pocketWatch', 'vinylShelf'],
    midPool: ['cartoonRobot', 'cartoonOwl', 'cartoonCat', 'grandfatherClock', 'orrery', 'bistroTable', 'pottedMonstera'],
    fgPool: ['pocketWatch', 'bookStack', 'teaCup', 'cakeStand', 'cartoonRobot', 'cartoonFox', 'gearCluster'],
    microPool: ['pocketWatch', 'teaCup', 'gearCluster', 'clockDial', 'bookStack'],
  },
  {
    id: 'mesa',
    label: 'Canyon Mesa & Pueblo',
    titleAdjectives: ['Redrock', 'Sundial', 'Saguaro', 'Terracotta', 'Fiesta', 'Canyon'],
    titleNouns: ['Mesa', 'Courtyard', 'Pueblo', 'Trail', 'Horizon', 'Oasis'],
    palettes: [
      {
        skyTop: '#0284C7',
        skyBottom: '#FDE68A',
        horizon: '#F97316',
        ground: '#FDBA74',
        groundAccent: '#EA580C',
        structure: '#EA580C',
        structureTrim: '#14B8A6',
        ink: '#241118',
        warmAccent: '#EF4444',
        coolAccent: '#06B6D4',
        highlight: '#FEF9C3',
        popAccent: '#EC4899',
      },
      {
        skyTop: '#7C3AED',
        skyBottom: '#FB923C',
        horizon: '#DC2626',
        ground: '#FED7AA',
        groundAccent: '#D97706',
        structure: '#C2410C',
        structureTrim: '#22C55E',
        ink: '#22101A',
        warmAccent: '#F43F5E',
        coolAccent: '#0EA5E9',
        highlight: '#FEF08A',
        popAccent: '#FACC15',
      },
    ],
    skyPool: ['sunDisc', 'cloudCluster', 'hotAirBalloon', 'birdFlock', 'biplane', 'rainbowArc'],
    farPool: ['mesaButte', 'saguaro', 'windmill', 'weathervane', 'archWindow', 'signPost'],
    midPool: ['saguaro', 'cartoonFox', 'cartoonParrot', 'clayAmphora', 'bicycle', 'sunflowerPot', 'mailbox'],
    fgPool: ['clayAmphora', 'saguaro', 'cartoonDog', 'cartoonCat', 'flowerBox', 'pottedMonstera', 'teaCup', 'bookStack'],
    microPool: ['clayAmphora', 'sunflowerPot', 'butterfly', 'flowerBox', 'teaCup'],
  },
  {
    id: 'jazzrooftop',
    label: 'Midnight Rooftop Studio',
    titleAdjectives: ['Groovy', 'Blue Note', 'Skyline', 'Velvet', 'Brass', 'Neon'],
    titleNouns: ['Rooftop', 'Loft', 'Jam Session', 'Terrace', 'Penthouse', 'Studio'],
    palettes: [
      {
        skyTop: '#1E1B4B',
        skyBottom: '#6366F1',
        horizon: '#312E81',
        ground: '#475569',
        groundAccent: '#334155',
        structure: '#FEF3C7',
        structureTrim: '#FACC15',
        ink: '#120C22',
        warmAccent: '#F97316',
        coolAccent: '#22D3EE',
        highlight: '#FEF08A',
        popAccent: '#F472B6',
      },
      {
        skyTop: '#3B0764',
        skyBottom: '#A855F7',
        horizon: '#581C87',
        ground: '#4C1D95',
        groundAccent: '#2E1065',
        structure: '#FFFBEB',
        structureTrim: '#FDE047',
        ink: '#140B24',
        warmAccent: '#FB7185',
        coolAccent: '#38BDF8',
        highlight: '#FEF9C3',
        popAccent: '#4ADE80',
      },
    ],
    skyPool: ['crescentMoon', 'cloudCluster', 'hangingLantern', 'buntingBanner', 'birdFlock', 'hotAirBalloon'],
    farPool: ['waterTower', 'archWindow', 'lamppost', 'clockDial', 'signPost', 'vinylShelf'],
    midPool: ['saxophone', 'vinylShelf', 'cartoonCat', 'cartoonOwl', 'cartoonRobot', 'bistroTable', 'pottedMonstera'],
    fgPool: ['saxophone', 'cartoonDog', 'cakeStand', 'teaCup', 'bookStack', 'popcornBucket', 'flowerBox', 'cartoonCat'],
    microPool: ['teaCup', 'pocketWatch', 'bookStack', 'popcornBucket', 'butterfly'],
  },
  {
    id: 'carnival',
    label: 'Boardwalk Funfair',
    titleAdjectives: ['Jolly', 'Dazzling', 'Big-Top', 'Breezy', 'Confetti', 'Starlight'],
    titleNouns: ['Funfair', 'Boardwalk', 'Midway', 'Carnival', 'Festival', 'Arcade'],
    palettes: [
      {
        skyTop: '#0EA5E9',
        skyBottom: '#BAE6FD',
        horizon: '#FDE047',
        ground: '#FDBA74',
        groundAccent: '#EA580C',
        structure: '#EF4444',
        structureTrim: '#FACC15',
        ink: '#1C1028',
        warmAccent: '#F43F5E',
        coolAccent: '#06B6D4',
        highlight: '#FEF08A',
        popAccent: '#A855F7',
      },
      {
        skyTop: '#7C3AED',
        skyBottom: '#F9A8D4',
        horizon: '#FDE68A',
        ground: '#FED7AA',
        groundAccent: '#D97706',
        structure: '#EC4899',
        structureTrim: '#FDE047',
        ink: '#1A0E26',
        warmAccent: '#F97316',
        coolAccent: '#22C55E',
        highlight: '#FFFBEB',
        popAccent: '#38BDF8',
      },
    ],
    skyPool: ['sunDisc', 'cloudCluster', 'hotAirBalloon', 'kite', 'rainbowArc', 'buntingBanner', 'biplane'],
    farPool: ['circusTent', 'bistroAwning', 'lamppost', 'signPost', 'clockDial', 'hangingLantern'],
    midPool: ['iceCreamCart', 'cartoonChef', 'cartoonRobot', 'cartoonDog', 'bicycle', 'popcornBucket', 'cartoonFrog'],
    fgPool: ['popcornBucket', 'cakeStand', 'cartoonCat', 'cartoonPenguin', 'beachUmbrella', 'sunflowerPot', 'teaCup', 'flowerBox'],
    microPool: ['popcornBucket', 'cakeStand', 'butterfly', 'teaCup', 'sunflowerPot'],
  },
  {
    id: 'piratecove',
    label: 'Pirate Cove Lagoon',
    titleAdjectives: ['Treasure', 'Lagoon', 'Emerald', 'Buccaneer', 'Tropical', 'Sunny'],
    titleNouns: ['Cove', 'Island', 'Atoll', 'Hideout', 'Bay', 'Reef'],
    palettes: [
      {
        skyTop: '#0284C7',
        skyBottom: '#67E8F9',
        horizon: '#10B981',
        ground: '#FDE68A',
        groundAccent: '#F59E0B',
        structure: '#92400E',
        structureTrim: '#FACC15',
        ink: '#181026',
        warmAccent: '#EF4444',
        coolAccent: '#14B8A6',
        highlight: '#FEF9C3',
        popAccent: '#EC4899',
      },
      {
        skyTop: '#4F46E5',
        skyBottom: '#FDBA74',
        horizon: '#059669',
        ground: '#FEF3C7',
        groundAccent: '#EA580C',
        structure: '#78350F',
        structureTrim: '#FDE047',
        ink: '#1A1026',
        warmAccent: '#F97316',
        coolAccent: '#06B6D4',
        highlight: '#FFFBEB',
        popAccent: '#F43F5E',
      },
    ],
    skyPool: ['sunDisc', 'cloudCluster', 'seagull', 'rainbowArc', 'hotAirBalloon', 'birdFlock', 'kite'],
    farPool: ['palmTree', 'sailboat', 'lighthouseTower', 'signPost', 'buntingBanner', 'weathervane'],
    midPool: ['pirateChest', 'cartoonParrot', 'cartoonCrab', 'palmTree', 'beachUmbrella', 'buoy', 'cartoonFrog'],
    fgPool: ['pirateChest', 'cartoonCrab', 'cartoonParrot', 'cartoonCat', 'clayAmphora', 'mushroomCluster', 'seagull', 'flowerBox'],
    microPool: ['seagull', 'butterfly', 'clayAmphora', 'buoy', 'flowerBox'],
  },
];

const PROP_LABELS: Record<PropKind, string> = {
  sunDisc: 'Smiling sun',
  crescentMoon: 'Sleepy moon',
  cloudCluster: 'Puffy cloud',
  birdFlock: 'Flying swallows',
  hotAirBalloon: 'Hot air balloon',
  kite: 'Diamond kite',
  biplane: 'Vintage biplane',
  buntingBanner: 'Festival bunting',
  rainbowArc: 'Cartoon rainbow',
  hangingLantern: 'Glowing lantern',
  weathervane: 'Roof weathervane',
  archWindow: 'Arched window',
  lighthouseTower: 'Lighthouse tower',
  bistroAwning: 'Striped awning',
  lamppost: 'Park streetlamp',
  chaletGable: 'Alpine chalet',
  windmill: 'Country windmill',
  waterTower: 'Rooftop water tower',
  clockDial: 'Wall clock',
  grandfatherClock: 'Grandfather clock',
  mesaButte: 'Redrock butte',
  circusTent: 'Big-top tent',
  signPost: 'Wooden signpost',
  mailbox: 'Garden mailbox',
  sailboat: 'Harbor sailboat',
  steamTrain: 'Steam locomotive',
  bicycle: 'Vintage bicycle',
  buoy: 'Harbor buoy',
  pirateChest: 'Treasure chest',
  cartoonCat: 'Cheeky cat',
  cartoonDog: 'Happy pup',
  cartoonOwl: 'Wide-eyed owl',
  cartoonFrog: 'Lily-pad frog',
  cartoonFox: 'Fluffy fox',
  cartoonCrab: 'Snappy crab',
  cartoonParrot: 'Pirate parrot',
  cartoonPenguin: 'Chilly penguin',
  cartoonChef: 'Jolly chef',
  cartoonRobot: 'Retro robot',
  seagull: 'Coastal gull',
  butterfly: 'Bright butterfly',
  beeHive: 'Honey beehive',
  pottedMonstera: 'Potted monstera',
  pineTree: 'Snowy pine',
  saguaro: 'Desert cactus',
  mushroomCluster: 'Toadstool cluster',
  flowerBox: 'Flower planter',
  sunflowerPot: 'Smiling sunflower',
  palmTree: 'Tropical palm',
  wateringCan: 'Watering can',
  telescope: 'Brass telescope',
  orrery: 'Planetary orrery',
  constellationFrame: 'Star chart frame',
  bistroTable: 'Café table',
  pocketWatch: 'Pocket watch',
  gearCluster: 'Clockwork gears',
  clayAmphora: 'Painted amphora',
  saxophone: 'Golden saxophone',
  vinylShelf: 'Record cabinet',
  teaCup: 'Steaming teacup',
  bookStack: 'Storybook stack',
  cakeStand: 'Frosted layer cake',
  iceCreamCart: 'Ice cream cart',
  popcornBucket: 'Popcorn bucket',
  beachUmbrella: 'Striped umbrella',
};

const MUTATION_PHRASES: Record<MutationType, (label: string) => string> = {
  expression_swap: (l) => `${l}'s facial expression changed`,
  accessory_swap: (l) => `${l}'s accessory or hat swapped`,
  detail_missing: (l) => `${l} is missing a fine detail`,
  detail_added: (l) => `${l} gained an extra micro-detail`,
  pattern_swap: (l) => `${l}'s pattern detail changed`,
  clock_or_pose: (l) => `${l}'s pose or angle shifted`,
  color_shift: (l) => `${l}'s colour palette changed`,
  flip: (l) => `${l} is facing the opposite way`,
  missing: (l) => `${l} vanished in the altered print`,
  added: (l) => `Extra ${l.toLowerCase()} appeared`,
  position_shift: (l) => `${l} moved slightly out of place`,
};

const PROP_BOUNDS: Record<PropKind, { w: number; h: number }> = {
  sunDisc: { w: 86, h: 86 },
  crescentMoon: { w: 70, h: 70 },
  cloudCluster: { w: 108, h: 64 },
  birdFlock: { w: 82, h: 52 },
  hotAirBalloon: { w: 76, h: 108 },
  kite: { w: 62, h: 98 },
  biplane: { w: 100, h: 54 },
  buntingBanner: { w: 104, h: 48 },
  rainbowArc: { w: 96, h: 60 },
  hangingLantern: { w: 48, h: 86 },
  weathervane: { w: 72, h: 74 },
  archWindow: { w: 82, h: 104 },
  lighthouseTower: { w: 72, h: 140 },
  bistroAwning: { w: 138, h: 58 },
  lamppost: { w: 48, h: 130 },
  chaletGable: { w: 114, h: 110 },
  windmill: { w: 78, h: 112 },
  waterTower: { w: 70, h: 110 },
  clockDial: { w: 64, h: 68 },
  grandfatherClock: { w: 58, h: 122 },
  mesaButte: { w: 116, h: 74 },
  circusTent: { w: 114, h: 104 },
  signPost: { w: 74, h: 94 },
  mailbox: { w: 64, h: 84 },
  sailboat: { w: 84, h: 88 },
  steamTrain: { w: 104, h: 82 },
  bicycle: { w: 96, h: 66 },
  buoy: { w: 54, h: 78 },
  pirateChest: { w: 72, h: 66 },
  cartoonCat: { w: 62, h: 72 },
  cartoonDog: { w: 66, h: 68 },
  cartoonOwl: { w: 58, h: 68 },
  cartoonFrog: { w: 64, h: 60 },
  cartoonFox: { w: 64, h: 72 },
  cartoonCrab: { w: 70, h: 58 },
  cartoonParrot: { w: 58, h: 78 },
  cartoonPenguin: { w: 56, h: 68 },
  cartoonChef: { w: 60, h: 80 },
  cartoonRobot: { w: 58, h: 78 },
  seagull: { w: 66, h: 52 },
  butterfly: { w: 68, h: 60 },
  beeHive: { w: 62, h: 62 },
  pottedMonstera: { w: 76, h: 102 },
  pineTree: { w: 84, h: 112 },
  saguaro: { w: 70, h: 94 },
  mushroomCluster: { w: 70, h: 58 },
  flowerBox: { w: 76, h: 52 },
  sunflowerPot: { w: 56, h: 80 },
  palmTree: { w: 90, h: 104 },
  wateringCan: { w: 88, h: 62 },
  telescope: { w: 88, h: 90 },
  orrery: { w: 94, h: 78 },
  constellationFrame: { w: 78, h: 66 },
  bistroTable: { w: 78, h: 68 },
  pocketWatch: { w: 58, h: 68 },
  gearCluster: { w: 74, h: 70 },
  clayAmphora: { w: 56, h: 76 },
  saxophone: { w: 64, h: 88 },
  vinylShelf: { w: 74, h: 64 },
  teaCup: { w: 54, h: 56 },
  bookStack: { w: 64, h: 56 },
  cakeStand: { w: 64, h: 62 },
  iceCreamCart: { w: 88, h: 88 },
  popcornBucket: { w: 54, h: 62 },
  beachUmbrella: { w: 90, h: 88 },
};

// Exact capability sets matching CartoonProps.tsx & CartoonCharacters.tsx implementations
const EXPRESSION_PROPS = new Set<PropKind>([
  'sunDisc', 'crescentMoon', 'cloudCluster', 'kite', 'steamTrain',
  'cartoonCat', 'cartoonDog', 'cartoonOwl', 'cartoonFrog', 'cartoonFox',
  'cartoonCrab', 'cartoonParrot', 'cartoonPenguin', 'cartoonChef', 'cartoonRobot',
  'seagull', 'saguaro', 'sunflowerPot',
]);

const ACCESSORY_PROPS = new Set<PropKind>([
  'sunDisc', 'crescentMoon', 'lamppost', 'bicycle',
  'cartoonCat', 'cartoonDog', 'cartoonOwl', 'cartoonFrog', 'cartoonFox',
  'cartoonCrab', 'cartoonParrot', 'cartoonPenguin', 'cartoonChef', 'cartoonRobot',
  'seagull', 'saguaro',
]);

const POSE_PROPS = new Set<PropKind>([
  'sunDisc', 'crescentMoon', 'birdFlock', 'kite', 'biplane', 'hangingLantern',
  'weathervane', 'lighthouseTower', 'lamppost', 'windmill', 'clockDial',
  'grandfatherClock', 'circusTent', 'signPost', 'mailbox', 'sailboat',
  'pirateChest', 'telescope', 'orrery', 'constellationFrame', 'pocketWatch',
  'gearCluster', 'bookStack', 'beachUmbrella',
  'cartoonCat', 'cartoonDog', 'cartoonOwl', 'cartoonFrog', 'cartoonFox',
  'cartoonCrab', 'cartoonParrot', 'cartoonPenguin', 'cartoonChef', 'cartoonRobot',
  'seagull', 'butterfly', 'beeHive', 'saguaro',
]);

const PATTERN_PROPS = new Set<PropKind>([
  'sunDisc', 'cloudCluster', 'hotAirBalloon', 'kite', 'biplane', 'buntingBanner',
  'hangingLantern', 'archWindow', 'lighthouseTower', 'bistroAwning',
  'lamppost', 'chaletGable', 'circusTent', 'sailboat', 'steamTrain',
  'wateringCan', 'clayAmphora', 'teaCup', 'bookStack', 'cakeStand',
  'popcornBucket', 'beachUmbrella',
  'cartoonCat', 'cartoonDog', 'cartoonOwl', 'cartoonFrog',
  'cartoonCrab', 'cartoonParrot', 'cartoonPenguin', 'cartoonChef', 'cartoonRobot',
  'butterfly', 'beeHive', 'pottedMonstera', 'pineTree', 'mushroomCluster',
  'flowerBox',
]);

const FLIPPABLE_PROPS = new Set<PropKind>([
  'crescentMoon', 'birdFlock', 'biplane', 'weathervane', 'signPost', 'mailbox',
  'sailboat', 'steamTrain', 'bicycle', 'wateringCan', 'telescope',
  'saxophone', 'vinylShelf', 'teaCup', 'iceCreamCart', 'beachUmbrella',
  'cartoonCat', 'cartoonDog', 'cartoonFox', 'cartoonParrot', 'cartoonChef',
  'seagull', 'palmTree',
]);

const SMALL_REMOVABLE_PROPS = new Set<PropKind>([
  'birdFlock', 'kite', 'rainbowArc', 'hangingLantern', 'clockDial', 'buoy', 'seagull',
  'butterfly', 'beeHive', 'mushroomCluster', 'flowerBox', 'sunflowerPot',
  'wateringCan', 'pocketWatch', 'gearCluster', 'clayAmphora', 'teaCup',
  'bookStack', 'cakeStand', 'popcornBucket', 'cartoonFrog', 'cartoonCrab',
]);

const NO_COLOR_SHIFT_PROPS = new Set<PropKind>([
  'cloudCluster', 'birdFlock', 'rainbowArc', 'pirateChest', 'saxophone', 'pocketWatch',
]);

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

// 5-Layer Cartoon Scene Composition Slots (32–36 props for rich visual density!)
const SKY_SLOTS = [
  { x: 92, y: 74 },
  { x: 215, y: 66 },
  { x: 345, y: 82 },
  { x: 472, y: 68 },
  { x: 600, y: 80 },
  { x: 718, y: 72 },
];

const FAR_SLOTS = [
  { x: 86, y: 204 },
  { x: 208, y: 196 },
  { x: 332, y: 206 },
  { x: 462, y: 198 },
  { x: 588, y: 208 },
  { x: 712, y: 198 },
];

const MID_SLOTS = [
  { x: 78, y: 318 },
  { x: 186, y: 328 },
  { x: 294, y: 314 },
  { x: 404, y: 330 },
  { x: 512, y: 316 },
  { x: 620, y: 326 },
  { x: 724, y: 318 },
];

const FG_SLOTS = [
  { x: 78, y: 452 },
  { x: 182, y: 498 },
  { x: 288, y: 446 },
  { x: 396, y: 508 },
  { x: 502, y: 448 },
  { x: 612, y: 502 },
  { x: 720, y: 454 },
  { x: 132, y: 552 },
  { x: 668, y: 554 },
];

const MICRO_SLOTS = [
  { x: 146, y: 138 },
  { x: 405, y: 136 },
  { x: 658, y: 140 },
  { x: 244, y: 546 },
  { x: 556, y: 548 },
];

function pickUnique<T>(pool: T[], count: number, rng: () => number): T[] {
  const copy = [...pool];
  const out: T[] = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

export function generatePuzzleForDate(dateKey: string, todayKey = getTodayDateKey()): DailyPuzzle {
  const seed = hashDateString(`mp-difference-v5-cartoon-${dateKey}`);
  const rng = createRng(seed);

  const startKey = getArchiveStartDateKey(todayKey);
  const startDt = parseDateKey(startKey);
  const curDt = parseDateKey(dateKey);
  const issueNumber = Math.max(1, Math.round((curDt.getTime() - startDt.getTime()) / 86400000) + 1);

  const themeIndex = (issueNumber - 1 + Math.floor(rng() * 3)) % THEME_SPECS.length;
  const spec = THEME_SPECS[themeIndex];
  const palette = spec.palettes[Math.floor(rng() * spec.palettes.length)];
  const adj = spec.titleAdjectives[Math.floor(rng() * spec.titleAdjectives.length)];
  const noun = spec.titleNouns[Math.floor(rng() * spec.titleNouns.length)];
  const title = `${adj} ${noun}`;

  // Higher difference count & scaled par times for deeper gameplay
  const dayOfWeek = curDt.getDay();
  let difficulty: PuzzleDifficulty = 'Standard';
  let diffCount = 8;
  let parSeconds = 150;
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    difficulty = 'Master';
    diffCount = 10;
    parSeconds = 200;
  } else if (dayOfWeek === 3 || dayOfWeek === 5) {
    difficulty = 'Challenging';
    diffCount = 9;
    parSeconds = 175;
  }

  const vibrantPool = [
    palette.warmAccent,
    palette.coolAccent,
    palette.structureTrim,
    palette.popAccent,
    '#EF4444',
    '#F59E0B',
    '#10B981',
    '#3B82F6',
    '#A855F7',
    '#EC4899',
  ];

  const props: SceneProp[] = [];
  const usedKindCounts = new Map<PropKind, number>();

  const canPlaceWithoutCrowding = (x: number, y: number, minGap: number) => {
    return !props.some((p) => Math.hypot(p.x - x, p.y - y) < minGap);
  };

  const placeSlot = (
    slot: { x: number; y: number },
    pool: PropKind[],
    layer: PropLayer,
    index: number,
    baseScale: number,
    minGap: number
  ) => {
    // Prefer kinds not yet placed (or used <= 1 time) so scenes feel richly varied
    const ranked = [...pool].sort((a, b) => {
      const ca = usedKindCounts.get(a) ?? 0;
      const cb = usedKindCounts.get(b) ?? 0;
      if (ca !== cb) return ca - cb;
      return rng() - 0.5;
    });
    const kind = ranked[0];

    let px = Math.round(slot.x + (rng() - 0.5) * 24);
    let py = Math.round(slot.y + (rng() - 0.5) * 16);
    px = Math.max(54, Math.min(746, px));
    py = Math.max(52, Math.min(554, py));

    if (!canPlaceWithoutCrowding(px, py, minGap)) {
      return;
    }

    usedKindCounts.set(kind, (usedKindCounts.get(kind) ?? 0) + 1);

    const primaryColor = vibrantPool[Math.floor(rng() * vibrantPool.length)];
    const secondaryChoices = vibrantPool.filter((c) => colorDistance(c, primaryColor) >= 130);
    const secondaryColor =
      secondaryChoices.length > 0
        ? secondaryChoices[Math.floor(rng() * secondaryChoices.length)]
        : palette.coolAccent;
    const accentColor = palette.structureTrim;

    props.push({
      id: `prop-${index}-${kind}`,
      kind,
      layer,
      x: px,
      y: py,
      scale: Number((baseScale * (0.9 + rng() * 0.18)).toFixed(2)),
      rotation: Math.round((rng() - 0.5) * 7),
      primaryColor,
      secondaryColor,
      accentColor,
      variant: Math.floor(rng() * 3),
      flipped: FLIPPABLE_PROPS.has(kind) ? rng() > 0.5 : false,
      label: PROP_LABELS[kind],
    });
  };

  let propIndex = 0;

  // Layer 1: Sky (6 props)
  pickUnique(SKY_SLOTS, 6, rng).forEach((slot) => {
    placeSlot(slot, spec.skyPool, 'sky', propIndex++, 0.84, 72);
  });

  // Layer 2: Far / Upper Mid Architecture (6 props)
  pickUnique(FAR_SLOTS, 6, rng).forEach((slot) => {
    placeSlot(slot, spec.farPool, 'far', propIndex++, 0.86, 76);
  });

  // Layer 3: Midground Characters & Landmarks (7 props)
  pickUnique(MID_SLOTS, 7, rng).forEach((slot) => {
    placeSlot(slot, spec.midPool, 'mid', propIndex++, 0.9, 76);
  });

  // Layer 4: Foreground Cozy Props & Critters (9 props)
  pickUnique(FG_SLOTS, 9, rng).forEach((slot) => {
    placeSlot(slot, spec.fgPool, 'fg', propIndex++, 0.92, 74);
  });

  // Layer 5: Micro-Charm Scatter (5 smaller props)
  pickUnique(MICRO_SLOTS, 5, rng).forEach((slot) => {
    placeSlot(slot, spec.microPool, 'micro', propIndex++, 0.72, 62);
  });

  // Check if a prop (or shifted coordinate) is clearly visible and not occluded by any prop in front of it
  const isBoxClearlyVisible = (propIdx: number, testX: number, testY: number) => {
    const target = props[propIdx];
    const tb = PROP_BOUNDS[target.kind];
    const tw = tb.w * target.scale * 0.52;
    const th = tb.h * target.scale * 0.52;

    for (let j = propIdx + 1; j < props.length; j++) {
      const above = props[j];
      const ab = PROP_BOUNDS[above.kind];
      const aw = ab.w * above.scale * 0.55;
      const ah = ab.h * above.scale * 0.55;
      if (
        Math.abs(testX - above.x) < tw + aw * 0.8 &&
        Math.abs(testY - above.y) < th + ah * 0.8
      ) {
        return false;
      }
    }
    return true;
  };

  const isPropClearlyVisible = (propIdx: number) => {
    const target = props[propIdx];
    return isBoxClearlyVisible(propIdx, target.x, target.y);
  };

  // Prioritize full-sized clearly visible props (never tiny 'micro' layer props!) with bold, unmistakable mutations
  const candidateIndices = props
    .map((_, idx) => idx)
    .filter((idx) => props[idx].layer !== 'micro' && isPropClearlyVisible(idx))
    .sort((a, b) => {
      const score = (k: PropKind) =>
        (EXPRESSION_PROPS.has(k) ? 2.2 : 0) +
        (ACCESSORY_PROPS.has(k) ? 2.2 : 0) +
        (POSE_PROPS.has(k) ? 1.8 : 0) +
        (PATTERN_PROPS.has(k) ? 1.4 : 0) +
        rng() * 3.2;
      return score(props[b].kind) - score(props[a].kind);
    });

  const selectedProps: SceneProp[] = [];
  for (const idx of candidateIndices) {
    if (selectedProps.length >= diffCount) break;
    const cand = props[idx];
    const tooClose = selectedProps.some(
      (existing) => Math.hypot(existing.x - cand.x, existing.y - cand.y) < 96
    );
    if (!tooClose) {
      selectedProps.push(cand);
    }
  }
  // Fallback if density constrained spacing (still strictly clearly visible & non-micro)
  for (const idx of candidateIndices) {
    if (selectedProps.length >= diffCount) break;
    const cand = props[idx];
    if (!selectedProps.includes(cand)) {
      selectedProps.push(cand);
    }
  }
  for (const cand of props) {
    if (selectedProps.length >= diffCount) break;
    if (cand.layer !== 'micro' && !selectedProps.includes(cand)) {
      selectedProps.push(cand);
    }
  }

  const altColorSwatches = [
    '#EF4444',
    '#06B6D4',
    '#FACC15',
    '#8B5CF6',
    '#10B981',
    '#EC4899',
    '#F97316',
    '#2563EB',
  ];

  let wholeMissingOrAddedUsed = 0;
  let positionShiftUsed = 0;
  const mutationUsage = new Map<MutationType, number>();

  const differences: DifferenceTarget[] = selectedProps.map((prop, idx) => {
    const propIdx = props.indexOf(prop);
    const allowed: MutationType[] = [];
    if (EXPRESSION_PROPS.has(prop.kind)) allowed.push('expression_swap');
    if (ACCESSORY_PROPS.has(prop.kind)) allowed.push('accessory_swap');
    if (POSE_PROPS.has(prop.kind)) allowed.push('clock_or_pose');
    if (PATTERN_PROPS.has(prop.kind)) allowed.push('pattern_swap');
    if (!NO_COLOR_SHIFT_PROPS.has(prop.kind)) allowed.push('color_shift');
    if (FLIPPABLE_PROPS.has(prop.kind)) allowed.push('flip');
    if (SMALL_REMOVABLE_PROPS.has(prop.kind) && wholeMissingOrAddedUsed < 3) {
      allowed.push('missing', 'added');
    }

    const candDx =
      prop.x > 640 ? -30 : prop.x < 160 ? 30 : rng() > 0.5 ? 28 : -28;
    const candDy =
      prop.y > 490 ? -24 : prop.y < 120 ? 24 : rng() > 0.5 ? 22 : -22;
    if (
      positionShiftUsed < 2 &&
      prop.layer !== 'far' &&
      isBoxClearlyVisible(propIdx, prop.x + candDx, prop.y + candDy)
    ) {
      allowed.push('position_shift');
    }

    // Guarantee every selected prop always has a clear, bold mutation
    if (allowed.length === 0) {
      allowed.push(wholeMissingOrAddedUsed < 4 ? 'missing' : 'color_shift');
    }

    // Prioritize expressive, bold cartoon mutations and spread mutation variety across the puzzle
    const boldPriority = new Set<MutationType>([
      'expression_swap',
      'accessory_swap',
      'clock_or_pose',
      'pattern_swap',
      'color_shift',
      'flip',
    ]);

    const rankedMutations = [...allowed].sort((a, b) => {
      const ua = mutationUsage.get(a) ?? 0;
      const ub = mutationUsage.get(b) ?? 0;
      if (ua !== ub) return ua - ub;
      const pa = boldPriority.has(a) ? 0 : 1;
      const pb = boldPriority.has(b) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return rng() - 0.5;
    });

    const mutation = rankedMutations[0];
    mutationUsage.set(mutation, (mutationUsage.get(mutation) ?? 0) + 1);
    if (mutation === 'missing' || mutation === 'added') wholeMissingOrAddedUsed++;
    if (mutation === 'position_shift') positionShiftUsed++;

    const sortedColors = [...altColorSwatches].sort(
      (a, b) =>
        colorDistance(b, prop.primaryColor) +
        colorDistance(b, prop.secondaryColor) * 0.5 -
        (colorDistance(a, prop.primaryColor) + colorDistance(a, prop.secondaryColor) * 0.5)
    );
    const altColor = sortedColors[0] ?? '#FACC15';
    const altAccent =
      sortedColors.find((c) => c !== altColor && colorDistance(c, prop.secondaryColor) >= 140) ??
      sortedColors[1] ??
      '#06B6D4';

    const dx = mutation === 'position_shift' ? candDx : 0;
    const dy = mutation === 'position_shift' ? candDy : 0;

    const bounds = PROP_BOUNDS[prop.kind];
    const hitWidth = Math.round(bounds.w * prop.scale + 22);
    const hitHeight = Math.round(bounds.h * prop.scale + 22);
    const hitRadius = Math.round(Math.max(hitWidth, hitHeight) / 2);

    const origX = prop.x;
    const origY = prop.y;
    const altX = prop.x + dx;
    const altY = prop.y + dy;

    return {
      id: `diff-${idx + 1}`,
      propId: prop.id,
      x: Math.round((origX + altX) / 2),
      y: Math.round((origY + altY) / 2),
      origX,
      origY,
      altX,
      altY,
      hitRadius,
      hitWidth,
      hitHeight,
      mutation,
      description: MUTATION_PHRASES[mutation](prop.label),
      altColor,
      altAccent,
      altVariant: (prop.variant + 1) % 3,
      altDx: dx,
      altDy: dy,
    };
  });

  // Deterministically hide one small glossy Poison Dart Frog on the ground/perch
  // identically in BOTH plates for bonus points — keeping clear of all difference hitboxes!
  const frogMorphs: { morph: PoisonDartFrogMorph; morphName: string }[] = [
    { morph: 'azureus', morphName: 'Blue Poison Dart Frog' },
    { morph: 'bumblebee', morphName: 'Yellow-Banded Dart Frog' },
    { morph: 'strawberry', morphName: 'Strawberry Dart Frog' },
  ];
  const chosenMorph = frogMorphs[Math.floor(rng() * frogMorphs.length)];

  let bestFrogPos = { x: 400, y: 552 };
  let bestFrogClearance = -1;

  for (let attempt = 0; attempt < 55; attempt++) {
    const fx = Math.round(68 + rng() * 664);
    const fy = Math.round(368 + rng() * 192);

    const minDiffDist = differences.reduce((minD, d) => {
      const d1 = Math.hypot(fx - d.origX, fy - d.origY);
      const d2 = Math.hypot(fx - d.altX, fy - d.altY);
      return Math.min(minD, d1, d2);
    }, Infinity);

    const minPropDist = props.reduce((minD, p) => {
      if (p.layer === 'sky' || p.layer === 'far') return minD;
      const dist = Math.hypot(fx - p.x, fy - p.y);
      return Math.min(minD, dist);
    }, Infinity);

    const clearance = Math.min(minDiffDist - 12, minPropDist);
    if (minDiffDist >= 76 && minPropDist >= 54) {
      bestFrogPos = { x: fx, y: fy };
      bestFrogClearance = clearance;
      break;
    }
    if (clearance > bestFrogClearance) {
      bestFrogClearance = clearance;
      bestFrogPos = { x: fx, y: fy };
    }
  }

  const bonusFrog: BonusFrogTarget = {
    x: bestFrogPos.x,
    y: bestFrogPos.y,
    scale: Number((0.40 + rng() * 0.07).toFixed(2)),
    morph: chosenMorph.morph,
    morphName: chosenMorph.morphName,
    facing: rng() > 0.5 ? 1 : -1,
    hitRadius: 28,
  };

  return {
    date: dateKey,
    issueNumber,
    isToday: dateKey === todayKey,
    title,
    theme: spec.id,
    themeLabel: spec.label,
    difficulty,
    parSeconds,
    palette,
    props,
    differences,
    bonusFrog,
    seed,
  };
}

export function calculateScoreBreakdown(params: {
  totalDiffs: number;
  maxCombo: number;
  elapsedSeconds: number;
  parSeconds: number;
  hintsUsed: number;
  mistakes: number;
  foundBonusFrog?: boolean;
}): ScoreBreakdown {
  const {
    totalDiffs,
    maxCombo,
    elapsedSeconds,
    parSeconds,
    hintsUsed,
    mistakes,
    foundBonusFrog = false,
  } = params;
  const baseScore = totalDiffs * 500;
  const comboBonus = Math.max(0, maxCombo - 1) * 140;
  const speedBonus = Math.max(0, Math.round((parSeconds - elapsedSeconds) * 18));
  const totalClicks = totalDiffs + mistakes;
  const accuracy = totalClicks > 0 ? Math.round((totalDiffs / totalClicks) * 1000) / 10 : 100;
  const accuracyBonus = Math.round((accuracy / 100) * 600);
  const frogBonus = foundBonusFrog ? 350 : 0;
  const hintPenalty = hintsUsed * 180;
  const mistakePenalty = mistakes * 85;
  const rawFinal =
    baseScore + comboBonus + speedBonus + accuracyBonus + frogBonus - hintPenalty - mistakePenalty;
  const finalScore = Math.max(250, rawFinal);

  let stars: 1 | 2 | 3 = 1;
  if (accuracy >= 80 && hintsUsed <= 1 && elapsedSeconds <= parSeconds + 30) {
    stars = 3;
  } else if (accuracy >= 60 && hintsUsed <= 2) {
    stars = 2;
  }

  return {
    baseScore,
    comboBonus,
    speedBonus,
    accuracyBonus,
    frogBonus,
    hintPenalty,
    mistakePenalty,
    finalScore,
    accuracy,
    stars,
  };
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
