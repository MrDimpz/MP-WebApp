import {
  GameMode,
  GlobalWordCategory,
} from '../wbr/types/game';

export type BotDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type FusePace = 'relaxed' | 'standard' | 'fast' | 'blitz';

export interface DifficultyPreset {
  id: BotDifficulty;
  label: string;
  tagline: string;
  minSkill: number;
  maxSkill: number;
  survivalOffset: number;
  speedMultiplier: number; // < 1 means faster bot replies
  mistakeChance: number;
  takenCollisionChance: number;
  raceMinLen: number;
  raceMaxLen: number;
  raceSecondWordBonus: number;
  accentColor: string;
}

export const DIFFICULTY_PRESETS: Record<BotDifficulty, DifficultyPreset> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    tagline: 'Slower bots, frequent slips, great for warming up.',
    minSkill: 0.24,
    maxSkill: 0.52,
    survivalOffset: -0.16,
    speedMultiplier: 1.32,
    mistakeChance: 0.16,
    takenCollisionChance: 0.12,
    raceMinLen: 3,
    raceMaxLen: 5,
    raceSecondWordBonus: 0.08,
    accentColor: '#34D399',
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    tagline: 'Balanced arcade competition with natural pacing.',
    minSkill: 0.46,
    maxSkill: 0.76,
    survivalOffset: 0,
    speedMultiplier: 1.0,
    mistakeChance: 0.08,
    takenCollisionChance: 0.1,
    raceMinLen: 4,
    raceMaxLen: 7,
    raceSecondWordBonus: 0.3,
    accentColor: '#F6C915',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    tagline: 'Quick wordsmiths that steal common words fast.',
    minSkill: 0.68,
    maxSkill: 0.9,
    survivalOffset: 0.11,
    speedMultiplier: 0.74,
    mistakeChance: 0.04,
    takenCollisionChance: 0.06,
    raceMinLen: 5,
    raceMaxLen: 9,
    raceSecondWordBonus: 0.54,
    accentColor: '#F97316',
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    tagline: 'Relentless bots with huge vocabularies and tight pressure.',
    minSkill: 0.82,
    maxSkill: 0.97,
    survivalOffset: 0.18,
    speedMultiplier: 0.55,
    mistakeChance: 0.015,
    takenCollisionChance: 0.03,
    raceMinLen: 6,
    raceMaxLen: 12,
    raceSecondWordBonus: 0.76,
    accentColor: '#FF2A6D',
  },
};

export interface FusePacePreset {
  id: FusePace;
  label: string;
  baseWaveDurationSec: number;
  waveDecaySec: number;
  minWaveDurationSec: number;
}

export const FUSE_PACE_PRESETS: Record<FusePace, FusePacePreset> = {
  relaxed: {
    id: 'relaxed',
    label: 'Relaxed (30s)',
    baseWaveDurationSec: 30,
    waveDecaySec: 2,
    minWaveDurationSec: 12,
  },
  standard: {
    id: 'standard',
    label: 'Standard (22s)',
    baseWaveDurationSec: 22,
    waveDecaySec: 2,
    minWaveDurationSec: 9,
  },
  fast: {
    id: 'fast',
    label: 'Fast (16s)',
    baseWaveDurationSec: 16,
    waveDecaySec: 1.5,
    minWaveDurationSec: 7,
  },
  blitz: {
    id: 'blitz',
    label: 'Blitz (11s)',
    baseWaveDurationSec: 11,
    waveDecaySec: 1,
    minWaveDurationSec: 5.5,
  },
};

export interface SoloMatchConfig {
  botCount: number;
  difficulty: BotDifficulty;
  gameMode: GameMode;
  fusePace: FusePace;
  globalCategory: GlobalWordCategory;
  playerName: string;
  botCosmetics: boolean;
}

export interface SoloStats {
  gamesPlayed: number;
  wins: number;
  currentStreak: number;
  bestStreak: number;
  bestWave: number;
  wordsSolved: number;
  longestWord: string;
}

export const LIVE_WORD_COINS = 25;
export const LIVE_VICTORY_COINS = 150;
export const SOLO_COIN_MULTIPLIER = 0.5;
export const SOLO_WORD_COINS = Math.round(LIVE_WORD_COINS * SOLO_COIN_MULTIPLIER); // 13c (50% of 25c)
export const SOLO_VICTORY_COINS = Math.round(LIVE_VICTORY_COINS * SOLO_COIN_MULTIPLIER); // 75c (50% of 150c)

export interface SoloMatchSummary {
  outcome: 'VICTORY' | 'ELIMINATED';
  placement: number;
  totalPlayers: number;
  wavesSurvived: number;
  wordsSubmitted: string[];
  longestWord: string;
  championName?: string;
  coinsEarned: number;
  victoryBonusCoins: number;
}

export const DEFAULT_SOLO_CONFIG: SoloMatchConfig = {
  botCount: 9,
  difficulty: 'medium',
  gameMode: 'BATTLE',
  fusePace: 'standard',
  globalCategory: 'ALL',
  playerName: '',
  botCosmetics: true,
};

export const DEFAULT_SOLO_STATS: SoloStats = {
  gamesPlayed: 0,
  wins: 0,
  currentStreak: 0,
  bestStreak: 0,
  bestWave: 0,
  wordsSolved: 0,
  longestWord: '',
};

const CONFIG_STORAGE_KEY = 'short_fuse_solo_config_v1';
const STATS_STORAGE_KEY = 'short_fuse_solo_stats_v1';

export function loadSoloConfig(): SoloMatchConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SOLO_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SoloMatchConfig>;
    const savedName = typeof parsed.playerName === 'string' ? parsed.playerName.trim() : '';
    return {
      ...DEFAULT_SOLO_CONFIG,
      ...parsed,
      playerName: savedName === 'You' ? '' : savedName,
      botCount: Math.max(1, Math.min(49, Number(parsed.botCount) || DEFAULT_SOLO_CONFIG.botCount)),
    };
  } catch {
    return DEFAULT_SOLO_CONFIG;
  }
}

export function saveSoloConfig(config: SoloMatchConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSoloStats(): SoloStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_SOLO_STATS;
    const parsed = JSON.parse(raw) as Partial<SoloStats>;
    return {
      ...DEFAULT_SOLO_STATS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SOLO_STATS;
  }
}

export function saveSoloStats(stats: SoloStats): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}
