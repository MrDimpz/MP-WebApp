import type {
  ColorThemeId,
  ColorThemeSpec,
  ConcreteDesignStyleId,
  DesignStyleSpec,
  KeywordRule,
  OverlaySettings,
} from '../types/overlay.ts';

export const CONCRETE_STYLE_IDS: ConcreteDesignStyleId[] = [
  'bold',
  'graffiti',
  'comic',
  'chrome',
  'sticker',
  'minimal',
];

export const DESIGN_STYLES: DesignStyleSpec[] = [
  {
    id: 'random',
    name: 'Random Style',
    shortDesc: 'Cycles unpredictably across Bold, Graffiti, Comic, Arcade, Sticker, and Lower.',
    sampleWord: 'RANDOM!',
    defaultAnimation: 'spring',
  },
  {
    id: 'bold',
    name: 'Bold Impact',
    shortDesc: 'Heavy athletic display with sharp block shadow and broadcast stripe.',
    sampleWord: 'SNIPE!',
    defaultAnimation: 'slam',
  },
  {
    id: 'graffiti',
    name: 'Street Graffiti',
    shortDesc: 'Spray-painted wildstyle tag with aerosol splatter and ink outline.',
    sampleWord: 'TAP TAP!',
    defaultAnimation: 'spring',
  },
  {
    id: 'comic',
    name: 'Comic Pop',
    shortDesc: 'Action lettering inside a halftone starburst with heavy ink borders.',
    sampleWord: 'GALAXY!',
    defaultAnimation: 'spring',
  },
  {
    id: 'chrome',
    name: 'Arcade Cyber',
    shortDesc: 'Angular broadcast display with crisp edge bevels and glitch snap.',
    sampleWord: 'W LIVE',
    defaultAnimation: 'glitch',
  },
  {
    id: 'sticker',
    name: 'Die-Cut Sticker',
    shortDesc: 'Chunky vinyl contour border with glossy tilt and peel-in motion.',
    sampleWord: 'ROSE!',
    defaultAnimation: 'peel',
  },
  {
    id: 'minimal',
    name: 'Broadcast Lower',
    shortDesc: 'Clean studio editorial card with tight typography and crisp trim.',
    sampleWord: 'FOLLOWED',
    defaultAnimation: 'float',
  },
];

export const COLOR_THEMES: Record<ColorThemeId, ColorThemeSpec> = {
  vermilion: {
    id: 'vermilion',
    name: 'LIVE Red',
    primary: '#FE2C55',
    secondary: '#25F4EE',
    ink: '#FFFFFF',
    stroke: '#111216',
    glow: 'rgba(254, 44, 85, 0.55)',
  },
  'acid-lime': {
    id: 'acid-lime',
    name: 'Acid Lime',
    primary: '#B8FF2C',
    secondary: '#25F4EE',
    ink: '#0C0E12',
    stroke: '#0C0E12',
    glow: 'rgba(184, 255, 44, 0.5)',
  },
  'solar-gold': {
    id: 'solar-gold',
    name: 'Solar Gold',
    primary: '#FFC700',
    secondary: '#FF6B00',
    ink: '#111216',
    stroke: '#111216',
    glow: 'rgba(255, 199, 0, 0.5)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt Pulse',
    primary: '#3B82F6',
    secondary: '#25F4EE',
    ink: '#FFFFFF',
    stroke: '#0B1120',
    glow: 'rgba(59, 130, 246, 0.55)',
  },
  'hot-coral': {
    id: 'hot-coral',
    name: 'Hot Coral',
    primary: '#FF2E88',
    secondary: '#FFB800',
    ink: '#FFFFFF',
    stroke: '#140B14',
    glow: 'rgba(255, 46, 136, 0.55)',
  },
  monochrome: {
    id: 'monochrome',
    name: 'Studio Ink',
    primary: '#F8FAFC',
    secondary: '#94A3B8',
    ink: '#0B0C0E',
    stroke: '#0B0C0E',
    glow: 'rgba(248, 250, 252, 0.35)',
  },
};

export const DEFAULT_OVERLAY_SETTINGS: OverlaySettings = {
  style: 'random',
  colorTheme: 'vermilion',
  animation: 'slam',
  spawnZone: 'center-stage',
  orientation: 'portrait',
  durationSec: 3.4,
  scale: 0.95,
  maxOnScreen: 3,
  showUsername: true,
  showComboBadge: true,
  showExcerpt: false,
  soundEnabled: false,
  rotationVariance: 4,
};

export const DEFAULT_RULES: KeywordRule[] = [];
