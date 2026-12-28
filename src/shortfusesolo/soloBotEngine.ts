import { generateProfilePicture } from '../wbr/data/avatarGenerator';
import { randomBotLoadout } from '../wbr/data/cosmetics';
import { AVATAR_PALETTE, BOT_POOL } from '../wbr/engine/botSimulator';
import { getMatchingWordsForRule } from '../wbr/engine/prompts';
import { CustomGameRules, Player, PromptRule } from '../wbr/types/game';
import { BotDifficulty, DIFFICULTY_PRESETS } from './types';

export interface SoloBotRosterEntry {
  player: Player;
  skill: number;
}

function makeInitials(username: string): string {
  const clean = username.replace(/^@/, '').replace(/[^a-zA-Z0-9]/g, '');
  if (clean.length >= 2) return clean.slice(0, 2).toUpperCase();
  if (clean.length === 1) return clean.toUpperCase();
  return 'BT';
}

export function createSoloBotRoster(
  count: number,
  difficulty: BotDifficulty,
  botCosmetics: boolean
): SoloBotRosterEntry[] {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const clamped = Math.max(1, Math.min(count, BOT_POOL.length));

  const shuffled = [...BOT_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, clamped).map((profile, idx) => {
    const t = clamped === 1 ? 0.55 : idx / Math.max(1, clamped - 1);
    const jitter = (Math.random() - 0.5) * 0.08;
    const skill = Math.max(
      0.15,
      Math.min(0.99, preset.minSkill + t * (preset.maxSkill - preset.minSkill) + jitter)
    );
    const color = AVATAR_PALETTE[(idx + 1) % AVATAR_PALETTE.length];
    const id = `bot_${profile.username.toLowerCase().replace(/[^a-z0-9]/g, '')}_${idx}`;

    const player: Player = {
      id,
      username: profile.username,
      avatarUrl: profile.avatarUrl || generateProfilePicture(profile.username),
      color,
      accentColor: color,
      initials: makeInitials(profile.username),
      alive: true,
      safe: false,
      raceDistance: 0,
      raceTotalDistance: 0,
      raceWordsCount: 0,
      isBot: true,
      loadout: randomBotLoadout(botCosmetics),
    };

    return { player, skill };
  });
}

export function pickSoloBotWordForBattle(
  rule: PromptRule,
  customRules: CustomGameRules,
  burnedWords: Set<string>,
  recentBurnedList: string[],
  difficulty: BotDifficulty
): string | null {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const roll = Math.random();

  if (roll < preset.takenCollisionChance && recentBurnedList.length > 0) {
    const recent =
      recentBurnedList[Math.floor(Math.random() * Math.min(4, recentBurnedList.length))];
    if (recent) return recent;
  }

  if (roll < preset.takenCollisionChance + preset.mistakeChance) {
    const mistakes = ['ZZZZ', 'WHAT', 'WAIT', 'NOOO', 'UHHH', 'TEST'];
    return mistakes[Math.floor(Math.random() * mistakes.length)];
  }

  const validPool = getMatchingWordsForRule(rule, customRules);
  if (validPool.length === 0) return null;

  for (let attempt = 0; attempt < 26; attempt++) {
    const candidate = validPool[Math.floor(Math.random() * validPool.length)];
    if (!burnedWords.has(candidate) && candidate.length <= 9) {
      return candidate;
    }
  }

  for (let i = 0; i < validPool.length; i++) {
    if (!burnedWords.has(validPool[i])) {
      return validPool[i];
    }
  }

  return null;
}

export function computeSoloBotBattleAction(
  botSkill: number,
  difficulty: BotDifficulty,
  wave: number,
  waveDurationSec: number,
  aliveBotCount: number
): { willSubmitValid: boolean; delayMs: number; retryDelayMs?: number } {
  const preset = DIFFICULTY_PRESETS[difficulty];

  const wavePenalty =
    wave === 1
      ? 0.12
      : wave === 2
        ? 0.22
        : wave === 3
          ? 0.32
          : 0.42 + (wave - 4) * 0.08;

  const finaleTensionBoost = aliveBotCount <= 2 ? 0.08 : 0;
  const rawSurvival = botSkill + preset.survivalOffset - wavePenalty + finaleTensionBoost;
  const survivalChance = Math.max(0.14, Math.min(0.92, rawSurvival));

  const willSurvive = Math.random() < survivalChance;
  const minMs = Math.max(850, Math.round(1350 * preset.speedMultiplier));
  const maxMs = Math.max(minMs + 900, (waveDurationSec - 0.85) * 1000);

  if (willSurvive) {
    const exponent = Math.max(0.45, (0.85 + (botSkill - 0.5) * 0.55) / preset.speedMultiplier);
    const normalized = Math.pow(Math.random(), exponent);
    const delayMs = minMs + normalized * (maxMs - minMs);
    return {
      willSubmitValid: true,
      delayMs,
      retryDelayMs: Math.min(maxMs, delayMs + 1300 + Math.random() * 1400),
    };
  }

  return {
    willSubmitValid: false,
    delayMs: minMs + (0.45 + Math.random() * 0.5) * (maxMs - minMs),
  };
}

export function pickSoloBotWordForRace(
  rule: PromptRule,
  customRules: CustomGameRules,
  burnedWords: Set<string>,
  recentBurnedList: string[],
  botSkill: number,
  difficulty: BotDifficulty
): string | null {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const roll = Math.random();

  if (roll < preset.takenCollisionChance * 0.7 && recentBurnedList.length > 0) {
    const recent =
      recentBurnedList[Math.floor(Math.random() * Math.min(4, recentBurnedList.length))];
    if (recent) return recent;
  }

  if (roll < preset.takenCollisionChance * 0.7 + preset.mistakeChance * 0.7) {
    const mistakes = ['ZZZZ', 'WAIT', 'NOOO', 'FAST'];
    return mistakes[Math.floor(Math.random() * mistakes.length)];
  }

  const validPool = getMatchingWordsForRule(rule, customRules);
  if (validPool.length === 0) return null;

  const skillBias = botSkill > 0.78 ? 1 : botSkill < 0.4 ? -1 : 0;
  const desiredMin = Math.max(3, preset.raceMinLen + skillBias);
  const desiredMax = Math.max(desiredMin + 2, preset.raceMaxLen + skillBias);

  for (let attempt = 0; attempt < 34; attempt++) {
    const candidate = validPool[Math.floor(Math.random() * validPool.length)];
    if (
      !burnedWords.has(candidate) &&
      candidate.length >= desiredMin &&
      candidate.length <= desiredMax
    ) {
      return candidate;
    }
  }

  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = validPool[Math.floor(Math.random() * validPool.length)];
    if (!burnedWords.has(candidate) && candidate.length <= 12) {
      return candidate;
    }
  }

  for (let i = 0; i < validPool.length; i++) {
    if (!burnedWords.has(validPool[i])) {
      return validPool[i];
    }
  }

  return null;
}

export function computeSoloBotRaceActions(
  botSkill: number,
  difficulty: BotDifficulty,
  waveDurationSec: number
): Array<{ delayMs: number; willSubmitValid: boolean }> {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const minMs = Math.max(750, Math.round(1150 * preset.speedMultiplier));
  const maxMs = Math.max(minMs + 900, (waveDurationSec - 0.9) * 1000);
  const actions: Array<{ delayMs: number; willSubmitValid: boolean }> = [];

  const submitChance = Math.max(0.48, Math.min(0.97, botSkill + 0.2 + preset.survivalOffset * 0.6));
  if (Math.random() > submitChance) {
    if (Math.random() < 0.3) {
      actions.push({
        delayMs: minMs + (0.4 + Math.random() * 0.5) * (maxMs - minMs),
        willSubmitValid: false,
      });
    }
    return actions;
  }

  const firstNormalized = Math.pow(Math.random(), 0.75 / preset.speedMultiplier);
  const firstDelay = minMs + firstNormalized * ((maxMs - minMs) * 0.65);
  actions.push({ delayMs: firstDelay, willSubmitValid: true });

  const secondChance = Math.max(0.06, Math.min(0.85, preset.raceSecondWordBonus * (0.65 + botSkill * 0.5)));
  if (Math.random() < secondChance && firstDelay + 1700 < maxMs) {
    const secondDelay =
      firstDelay + 1500 + Math.random() * Math.max(400, maxMs - firstDelay - 1500);
    actions.push({ delayMs: secondDelay, willSubmitValid: true });

    // Expert / Hard bots may fire a third late sprint word on longer rounds
    if (
      (difficulty === 'expert' || difficulty === 'hard') &&
      secondDelay + 1800 < maxMs &&
      Math.random() < (difficulty === 'expert' ? 0.45 : 0.2)
    ) {
      const thirdDelay =
        secondDelay + 1500 + Math.random() * Math.max(300, maxMs - secondDelay - 1500);
      actions.push({ delayMs: thirdDelay, willSubmitValid: true });
    }
  }

  return actions;
}
