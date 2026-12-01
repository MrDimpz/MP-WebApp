import type { Player, SurveyAnswer, SurveyQuestion } from '../types/game';

interface BotProfile {
  id: string;
  name: string;
  accuracy: number; // Probability of picking a real unrevealed answer vs decoy
  avatarColor: string;
}

const BOT_PROFILES: BotProfile[] = [
  { id: 'bot-1', name: 'MayaStream', accuracy: 0.72, avatarColor: '#3B82F6' },
  { id: 'bot-2', name: 'TacoTuesday', accuracy: 0.64, avatarColor: '#F59E0B' },
  { id: 'bot-3', name: 'PixelPete', accuracy: 0.58, avatarColor: '#10B981' },
  { id: 'bot-4', name: 'NoraK', accuracy: 0.68, avatarColor: '#EC4899' },
  { id: 'bot-5', name: 'CoachRay', accuracy: 0.52, avatarColor: '#8B5CF6' },
  { id: 'bot-6', name: 'SaltySam', accuracy: 0.44, avatarColor: '#EF4444' },
  { id: 'bot-7', name: 'VibeCheck', accuracy: 0.61, avatarColor: '#06B6D4' },
  { id: 'bot-8', name: 'Jules99', accuracy: 0.49, avatarColor: '#F97316' },
  { id: 'bot-9', name: 'ZiggyZ', accuracy: 0.55, avatarColor: '#14B8A6' },
];

export function createSimulatedPlayers(humanName: string): Player[] {
  const cleanHumanName = humanName.trim() || 'You';
  const human: Player = {
    id: 'human-1',
    name: cleanHumanName,
    isHuman: true,
    isBot: false,
    score: 0,
    lastRoundDelta: 0,
    isFinalist: false,
    finalRoundScore: 0,
    avatarColor: '#F5B82E',
  };

  const bots: Player[] = BOT_PROFILES.map((b) => ({
    id: b.id,
    name: b.name,
    isHuman: false,
    isBot: true,
    score: 0,
    lastRoundDelta: 0,
    isFinalist: false,
    finalRoundScore: 0,
    avatarColor: b.avatarColor,
  }));

  return [human, ...bots];
}

export function createHostModePlayers(): Player[] {
  return [
    {
      id: 'local-1',
      name: 'Alex',
      isHuman: true,
      isBot: false,
      score: 0,
      lastRoundDelta: 0,
      isFinalist: false,
      finalRoundScore: 0,
      avatarColor: '#F5B82E',
    },
    {
      id: 'local-2',
      name: 'Jordan',
      isHuman: true,
      isBot: false,
      score: 0,
      lastRoundDelta: 0,
      isFinalist: false,
      finalRoundScore: 0,
      avatarColor: '#3B82F6',
    },
    {
      id: 'local-3',
      name: 'Sam',
      isHuman: true,
      isBot: false,
      score: 0,
      lastRoundDelta: 0,
      isFinalist: false,
      finalRoundScore: 0,
      avatarColor: '#10B981',
    },
  ];
}

const HOST_AVATAR_PALETTE = [
  '#F5B82E',
  '#3B82F6',
  '#10B981',
  '#EC4899',
  '#8B5CF6',
  '#06B6D4',
  '#F97316',
  '#14B8A6',
];

export function pickAvatarColor(index: number): string {
  return HOST_AVATAR_PALETTE[index % HOST_AVATAR_PALETTE.length];
}

/**
 * Introduces an occasional realistic human typo (~12% chance) on longer words
 * so fuzzy Levenshtein matching visibly shines in live chat.
 */
function maybeTypo(text: string): string {
  if (text.length < 7 || Math.random() > 0.14) return text;
  const idx = 2 + Math.floor(Math.random() * (text.length - 4));
  // Adjacent swap (Damerau-Levenshtein) or single char drop
  if (Math.random() > 0.5 && text[idx] !== ' ' && text[idx + 1] !== ' ') {
    return text.slice(0, idx) + text[idx + 1] + text[idx] + text.slice(idx + 2);
  }
  return text.slice(0, idx) + text.slice(idx + 1);
}

/**
 * Picks a natural chat phrasing for a SurveyAnswer (either its label or a synonym).
 */
function phraseAnswerNaturally(answer: SurveyAnswer): string {
  const pool = [
    answer.text.includes('/') ? answer.text.split('/')[0].trim() : answer.text,
    ...answer.synonyms.slice(0, 4),
  ].filter(Boolean);
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const casual = Math.random() > 0.35 ? picked.toLowerCase() : picked;
  return maybeTypo(casual);
}

/**
 * Weighted pick favoring higher-point survey answers on Try 1 and deeper answers on Try 2/3.
 */
function pickWeightedAnswer(unrevealed: SurveyAnswer[], tryNumber: 1 | 2 | 3): SurveyAnswer {
  if (unrevealed.length === 1) return unrevealed[0];
  const weights = unrevealed.map((ans) => {
    if (tryNumber === 1) return Math.pow(ans.points, 1.25);
    if (tryNumber === 2) return ans.points + 8;
    return Math.max(8, 30 - ans.points * 0.4);
  });
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < unrevealed.length; i++) {
    r -= weights[i];
    if (r <= 0) return unrevealed[i];
  }
  return unrevealed[unrevealed.length - 1];
}

export function generateBotMainGuess(
  bot: Player,
  question: SurveyQuestion,
  unrevealedAnswers: SurveyAnswer[],
  tryNumber: 1 | 2 | 3
): string {
  const profile = BOT_PROFILES.find((p) => p.id === bot.id);
  const baseAcc = profile ? profile.accuracy : 0.55;
  // Slightly tougher on Try 2 & 3 when only obscure answers remain
  const tryModifier = tryNumber === 1 ? 1.0 : tryNumber === 2 ? 0.78 : 0.62;
  const hitChance = baseAcc * tryModifier;

  if (unrevealedAnswers.length > 0 && Math.random() < hitChance) {
    const target = pickWeightedAnswer(unrevealedAnswers, tryNumber);
    return phraseAnswerNaturally(target);
  }

  // Pick a realistic decoy from the question's decoy list
  const decoys = question.botDecoys;
  return decoys[Math.floor(Math.random() * decoys.length)] || 'not sure';
}

export function generateBotFinalGuess(
  bot: Player,
  question: SurveyQuestion,
  unrevealedAnswers: SurveyAnswer[]
): string {
  const profile = BOT_PROFILES.find((p) => p.id === bot.id);
  // Keep Final Round bots fun and beatable so human players can actively snipe Top 10 answers
  const hitChance = (profile ? profile.accuracy : 0.5) * 0.46;

  if (unrevealedAnswers.length > 0 && Math.random() < hitChance) {
    const target = unrevealedAnswers[Math.floor(Math.random() * unrevealedAnswers.length)];
    return phraseAnswerNaturally(target);
  }

  const decoys = question.botDecoys;
  return decoys[Math.floor(Math.random() * decoys.length)] || 'pizza';
}
