import type { Contestant, HallOfFameEntry, PointlessAnswer, PointlessQuestion } from '../types/game';
import {
  recordInteractiveAllTimePoints,
  recordInteractiveAllTimeWin,
} from '@/lib/interactive-all-time';

const AVATAR_PALETTE = [
  '#7C3AED', // Royal Plum Violet
  '#D97706', // Studio Gold Amber
  '#059669', // Broadcast Emerald
  '#9333EA', // Amethyst
  '#DB2777', // Magenta
  '#CA8A04', // Rich Ochre
];

const BOT_PAIRS = [
  'Clara & Dev',
  'Oliver & Mae',
  'Priya & Gareth',
  'Nora & Finn',
  'Tessa & Leo',
  'Imogen & Sam',
];

export function pickAvatarColor(index: number): string {
  return AVATAR_PALETTE[Math.abs(index) % AVATAR_PALETTE.length];
}

export function createSimulatedContestants(
  humanName: string,
  humanMeta?: { username?: string; avatarUrl?: string }
): Contestant[] {
  const cleanHuman = humanName.trim() || 'You';
  const shuffledBots = [...BOT_PAIRS].sort(() => Math.random() - 0.5).slice(0, 5);
  return [
    {
      id: 'human-1',
      name: cleanHuman,
      username: humanMeta?.username,
      avatarUrl: humanMeta?.avatarUrl,
      avatarColor: pickAvatarColor(0),
      isHuman: true,
      isBot: false,
      eliminated: false,
      roundScore: 0,
      totalScore: 0,
      pointlessCount: 0,
      h2hWins: 0,
      hasSubmitted: false,
      passHistory: [],
    },
    ...shuffledBots.map((botName, idx) => ({
      id: `bot-${idx + 1}`,
      name: botName,
      avatarColor: pickAvatarColor(idx + 1),
      isHuman: false,
      isBot: true,
      eliminated: false,
      roundScore: 0,
      totalScore: 0,
      pointlessCount: 0,
      h2hWins: 0,
      hasSubmitted: false,
      passHistory: [],
    })),
  ];
}

export function generateBotGuess(
  question: PointlessQuestion,
  claimedIds: Set<string>,
  difficultyBoost = 0
): { guess: string; clueId?: string } {
  const availableAnswers = question.answers.filter((a) => !claimedIds.has(a.id));

  // Realistic chance of a wrong answer (~18% in R1/R2, ~12% in Head-to-Head)
  const wrongChance = Math.max(0.08, 0.2 - difficultyBoost * 0.06);
  const roll = Math.random();

  if (availableAnswers.length === 0 || roll < wrongChance) {
    const decoys = question.botWrongGuesses ?? ['Pass', 'Unknown'];
    const wrongGuess = decoys[Math.floor(Math.random() * decoys.length)];
    if (question.kind === 'BOARD' || question.kind === 'HEAD_TO_HEAD') {
      const targetTile =
        availableAnswers[Math.floor(Math.random() * availableAnswers.length)] ??
        question.answers[0];
      return { guess: wrongGuess, clueId: targetTile.id };
    }
    return { guess: wrongGuess };
  }

  // Sort by score ascending so lowest-scoring / Pointless answers are at the start
  const sorted = [...availableAnswers].sort((a, b) => a.score - b.score);
  let chosen: PointlessAnswer;
  const obscureRoll = Math.random();

  if (obscureRoll < 0.14 + difficultyBoost * 0.08) {
    const lowSlice = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.25)));
    chosen = lowSlice[Math.floor(Math.random() * lowSlice.length)];
  } else if (obscureRoll < 0.68) {
    const midStart = Math.floor(sorted.length * 0.2);
    const midEnd = Math.max(midStart + 1, Math.ceil(sorted.length * 0.72));
    const midSlice = sorted.slice(midStart, midEnd);
    chosen = midSlice[Math.floor(Math.random() * midSlice.length)];
  } else {
    const highSlice = sorted.slice(Math.floor(sorted.length * 0.55));
    chosen = highSlice[Math.floor(Math.random() * highSlice.length)];
  }

  return {
    guess: chosen.text,
    clueId: question.kind === 'BOARD' || question.kind === 'HEAD_TO_HEAD' ? chosen.id : undefined,
  };
}

// =========================================================================
// Hall of Fame localStorage persistence
// =========================================================================
const HOF_STORAGE_KEY = 'pointlessint_live_hof_v1';

export function loadHallOfFame(): HallOfFameEntry[] {
  try {
    const raw = window.localStorage.getItem(HOF_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as HallOfFameEntry[];
  } catch {
    return [];
  }
}

export function recordHallOfFameResult(entry: {
  key?: string;
  name: string;
  avatarUrl?: string;
  wonTrophy: boolean;
  pointlessCount: number;
  jackpotWonAmount: number;
}): HallOfFameEntry[] {
  const list = loadHallOfFame();
  const key = (entry.key || entry.name).trim().toLowerCase();
  if (!key) return list;

  const existing = list.find(
    (item) => (item.key || item.name).trim().toLowerCase() === key
  );
  if (existing) {
    existing.name = entry.name.trim() || existing.name;
    if (entry.avatarUrl) existing.avatarUrl = entry.avatarUrl;
    existing.trophies += entry.wonTrophy ? 1 : 0;
    existing.pointlessAnswers += entry.pointlessCount;
    existing.totalJackpotWon += entry.jackpotWonAmount;
    existing.gamesPlayed += 1;
    existing.lastPlayed = Date.now();
  } else {
    list.push({
      key,
      name: entry.name.trim(),
      avatarUrl: entry.avatarUrl,
      trophies: entry.wonTrophy ? 1 : 0,
      pointlessAnswers: entry.pointlessCount,
      totalJackpotWon: entry.jackpotWonAmount,
      gamesPlayed: 1,
      lastPlayed: Date.now(),
    });
  }

  const sorted = [...list].sort((a, b) => {
    if (b.totalJackpotWon !== a.totalJackpotWon) return b.totalJackpotWon - a.totalJackpotWon;
    if (b.trophies !== a.trophies) return b.trophies - a.trophies;
    return b.pointlessAnswers - a.pointlessAnswers;
  });

  try {
    window.localStorage.setItem(HOF_STORAGE_KEY, JSON.stringify(sorted.slice(0, 25)));
  } catch {
    // Ignore storage quota errors
  }

  // Mirror trophy & jackpot wins into global All-Time scoreboard + Hostinger MySQL
  if (entry.wonTrophy) {
    recordInteractiveAllTimeWin('pointlessint', entry.name, entry.avatarUrl);
  }
  if (entry.jackpotWonAmount > 0) {
    recordInteractiveAllTimePoints(
      'pointlessint',
      entry.name,
      entry.jackpotWonAmount,
      entry.avatarUrl
    );
  }

  return sorted.slice(0, 25);
}
