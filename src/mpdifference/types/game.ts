export type PuzzleTheme =
  | 'conservatory'
  | 'lighthouse'
  | 'observatory'
  | 'cafe'
  | 'chalet'
  | 'clockshop'
  | 'mesa'
  | 'jazzrooftop'
  | 'carnival'
  | 'piratecove';

export type PuzzleDifficulty = 'Standard' | 'Challenging' | 'Master';

export type MutationType =
  | 'expression_swap'
  | 'accessory_swap'
  | 'detail_missing'
  | 'detail_added'
  | 'pattern_swap'
  | 'clock_or_pose'
  | 'color_shift'
  | 'flip'
  | 'missing'
  | 'added'
  | 'position_shift';

export type PropLayer = 'sky' | 'far' | 'mid' | 'fg' | 'micro';

export type PropKind =
  // Sky & Air
  | 'sunDisc'
  | 'crescentMoon'
  | 'cloudCluster'
  | 'birdFlock'
  | 'hotAirBalloon'
  | 'kite'
  | 'biplane'
  | 'buntingBanner'
  | 'rainbowArc'
  | 'hangingLantern'
  // Architecture & Landmarks
  | 'weathervane'
  | 'archWindow'
  | 'lighthouseTower'
  | 'bistroAwning'
  | 'lamppost'
  | 'chaletGable'
  | 'windmill'
  | 'waterTower'
  | 'clockDial'
  | 'grandfatherClock'
  | 'mesaButte'
  | 'circusTent'
  | 'signPost'
  | 'mailbox'
  // Vehicles & Nautical
  | 'sailboat'
  | 'steamTrain'
  | 'bicycle'
  | 'buoy'
  | 'pirateChest'
  // Characters & Critters (expressive cartoon faces & poses!)
  | 'cartoonCat'
  | 'cartoonDog'
  | 'cartoonOwl'
  | 'cartoonFrog'
  | 'cartoonFox'
  | 'cartoonCrab'
  | 'cartoonParrot'
  | 'cartoonPenguin'
  | 'cartoonChef'
  | 'cartoonRobot'
  | 'seagull'
  | 'butterfly'
  | 'beeHive'
  // Nature & Botanical
  | 'pottedMonstera'
  | 'pineTree'
  | 'saguaro'
  | 'mushroomCluster'
  | 'flowerBox'
  | 'sunflowerPot'
  | 'palmTree'
  // Tabletop, Workshop & Cozy Props
  | 'wateringCan'
  | 'telescope'
  | 'orrery'
  | 'constellationFrame'
  | 'bistroTable'
  | 'pocketWatch'
  | 'gearCluster'
  | 'clayAmphora'
  | 'saxophone'
  | 'vinylShelf'
  | 'teaCup'
  | 'bookStack'
  | 'cakeStand'
  | 'iceCreamCart'
  | 'popcornBucket'
  | 'beachUmbrella';

export interface SceneProp {
  id: string;
  kind: PropKind;
  layer: PropLayer;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  variant: number; // 0, 1, 2
  flipped?: boolean;
  label: string;
}

export interface DifferenceTarget {
  id: string;
  propId: string;
  x: number;
  y: number;
  origX: number;
  origY: number;
  altX: number;
  altY: number;
  hitRadius: number;
  hitWidth: number;
  hitHeight: number;
  mutation: MutationType;
  description: string;
  altColor?: string;
  altAccent?: string;
  altVariant?: number;
  altDx?: number;
  altDy?: number;
}

export interface ThemePalette {
  skyTop: string;
  skyBottom: string;
  horizon: string;
  ground: string;
  groundAccent: string;
  structure: string;
  structureTrim: string;
  ink: string;
  warmAccent: string;
  coolAccent: string;
  highlight: string;
  popAccent: string;
}

export type PoisonDartFrogMorph = 'azureus' | 'bumblebee' | 'strawberry';

export interface BonusFrogTarget {
  x: number;
  y: number;
  scale: number;
  morph: PoisonDartFrogMorph;
  morphName: string;
  facing: 1 | -1;
  hitRadius: number;
}

export interface DailyPuzzle {
  date: string; // YYYY-MM-DD
  issueNumber: number;
  isToday: boolean;
  title: string;
  theme: PuzzleTheme;
  themeLabel: string;
  difficulty: PuzzleDifficulty;
  parSeconds: number;
  palette: ThemePalette;
  props: SceneProp[];
  differences: DifferenceTarget[];
  bonusFrog: BonusFrogTarget;
  seed: number;
}

export interface DifferenceCompletion {
  puzzleDate: string;
  issueNumber: number;
  title: string;
  bestScore: number;
  bestTimeSeconds: number;
  bestAccuracy: number;
  hintsUsed: number;
  mistakes: number;
  stars: 1 | 2 | 3;
  attempts: number;
  foundBonusFrog?: boolean;
  completedAtIso: string;
}

export interface ScoreBreakdown {
  baseScore: number;
  comboBonus: number;
  speedBonus: number;
  accuracyBonus: number;
  frogBonus: number;
  hintPenalty: number;
  mistakePenalty: number;
  finalScore: number;
  accuracy: number;
  stars: 1 | 2 | 3;
}

export type GameScreen = 'TITLE' | 'PLAYING' | 'ARCHIVE';
export type PlayOverlay = 'NONE' | 'PAUSED' | 'VICTORY';
