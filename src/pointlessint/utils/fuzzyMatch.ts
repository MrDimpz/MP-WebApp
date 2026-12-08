import type { PointlessAnswer } from '../types/game';

/**
 * TV-Show Fuzzy Answer Matcher for Pointless Live.
 * Handles diacritics, articles, punctuation, typos (Damerau-Levenshtein),
 * British/US variants, and answer aliases without falsely matching unrelated answers.
 */
export function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\b(the|a|an|of|republic of|state of|united|saint|st)\b/g, (m) => {
      // Keep "st" normalized to "saint" only when helpful; strip leading articles below
      return m === 'st' ? 'saint' : m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingArticles(s: string): string {
  return s.replace(/^(the|a|an)\s+/i, '').trim();
}

function collapseSpaces(s: string): string {
  return s.replace(/\s+/g, '');
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

export function calculateSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const dist = damerauLevenshtein(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

export interface PointlessMatchResult {
  matched: boolean;
  answer: PointlessAnswer | null;
  similarity: number;
}

export function matchPointlessAnswer(
  rawGuess: string,
  validAnswers: PointlessAnswer[],
  targetClueId?: string
): PointlessMatchResult {
  const cleaned = normalizeText(rawGuess);
  const stripped = stripLeadingArticles(cleaned);
  if (!stripped) {
    return { matched: false, answer: null, similarity: 0 };
  }

  // If a specific board clue was selected, evaluate strictly against that clue first
  const pool = targetClueId
    ? validAnswers.filter((a) => a.id === targetClueId)
    : validAnswers;

  const guessCompact = collapseSpaces(stripped);
  let bestAnswer: PointlessAnswer | null = null;
  let bestScore = 0;

  for (const answer of pool) {
    const candidates = [answer.text, ...answer.aliases].map((c) => stripLeadingArticles(normalizeText(c)));
    for (const cand of candidates) {
      if (!cand) continue;

      if (stripped === cand || guessCompact === collapseSpaces(cand)) {
        return { matched: true, answer, similarity: 1 };
      }

      // Dynamic threshold: stricter on very short words (e.g. chemical symbols / 2-4 letter names)
      const minLen = Math.min(stripped.length, cand.length);
      const threshold = minLen <= 3 ? 0.98 : minLen <= 5 ? 0.8 : 0.78;

      const sim = calculateSimilarity(stripped, cand);
      if (sim >= threshold && sim > bestScore) {
        bestScore = sim;
        bestAnswer = answer;
      }

      // Space-collapsed comparison ("sri lanka" vs "srilanka", "costa rica" vs "costarica")
      const candCompact = collapseSpaces(cand);
      if (guessCompact.length >= 5 && candCompact.length >= 5) {
        const compactSim = calculateSimilarity(guessCompact, candCompact);
        if (compactSim >= 0.82 && compactSim > bestScore) {
          bestScore = compactSim;
          bestAnswer = answer;
        }
      }
    }
  }

  if (bestAnswer) {
    return {
      matched: true,
      answer: bestAnswer,
      similarity: Number(bestScore.toFixed(3)),
    };
  }

  return { matched: false, answer: null, similarity: 0 };
}
