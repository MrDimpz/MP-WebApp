import type { PointlessAnswer } from '../types/game';

/**
 * TV-Show Fuzzy Answer Matcher for Pointless Live & Pointless Solo.
 * Forgives genuine minor spelling mistakes (transpositions, missing/extra/swapped letters,
 * doubled consonants, UK/US variants, plurals, missing articles/filler words, and phonetic slips)
 * while staying strict on short codes, years, and Roman numerals to prevent false positives.
 */
const ROMAN_NUMERAL_REGEX = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx)$/;
const FILLER_TOKENS = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'for', 'at', 'by', 'de', 'la', 'le', 'el', 'del', 'da', 'di', 'von', 'van']);

export function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\b(st|mt|dr|mr|mrs|ms)\b/g, (m) => {
      if (m === 'st') return 'saint';
      if (m === 'mt') return 'mount';
      if (m === 'dr') return 'doctor';
      return m;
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

/**
 * Normalizes common British/US spelling differences and phonetic/double-letter slips
 * (e.g. "phillipines" -> "filipines", "mediteranian" -> "mediteranian", "colour" -> "color").
 */
function phoneticNormalize(s: string): string {
  return s
    .replace(/\bcentre\b/g, 'center')
    .replace(/\btheatre\b/g, 'theater')
    .replace(/\bgrey\b/g, 'gray')
    .replace(/\btyre\b/g, 'tire')
    .replace(/\blicence\b/g, 'license')
    .replace(/\bdefence\b/g, 'defense')
    .replace(/\boffence\b/g, 'offense')
    .replace(/\bsulphur\b/g, 'sulfur')
    .replace(/\baluminium\b/g, 'aluminum')
    .replace(/our\b/g, 'or')
    .replace(/ise\b/g, 'ize')
    .replace(/ised\b/g, 'ized')
    .replace(/ising\b/g, 'izing')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/ae/g, 'e')
    .replace(/oe/g, 'e')
    .replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1');
}

function singularizeToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith('es') && token.length > 4 && /(s|x|z|ch|sh)es$/.test(token)) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && !token.endsWith('ss') && !token.endsWith('us') && !token.endsWith('is')) {
    return token.slice(0, -1);
  }
  return token;
}

function extractNumbersAndRomans(s: string): string[] {
  const tokens = s.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (/^\d+$/.test(t)) {
      out.push(t);
    } else if (i > 0 && ROMAN_NUMERAL_REGEX.test(t)) {
      // Only treat trailing/non-leading Roman numerals (e.g. "Henry V", "Richard III", "Rocky IV") as strict tokens
      out.push(`roman:${t}`);
    }
  }
  return out;
}

function hasCompatibleNumbersAndRomans(a: string, b: string): boolean {
  const numsA = extractNumbersAndRomans(a);
  const numsB = extractNumbersAndRomans(b);
  if (numsA.length === 0 && numsB.length === 0) return true;
  if (numsA.length !== numsB.length) return false;
  for (let i = 0; i < numsA.length; i++) {
    if (numsA[i] !== numsB[i]) return false;
  }
  return true;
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

function isSingleAdjacentTransposition(a: string, b: string): boolean {
  if (a.length !== b.length || a.length < 2) return false;
  const diffs: number[] = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) diffs.push(i);
    if (diffs.length > 2) return false;
  }
  return (
    diffs.length === 2 &&
    diffs[1] === diffs[0] + 1 &&
    a[diffs[0]] === b[diffs[1]] &&
    a[diffs[1]] === b[diffs[0]]
  );
}

export function calculateSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const dist = damerauLevenshtein(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * Evaluates a single word or compact string pair with length-tiered typo forgiveness.
 * Returns a confidence score in [0, 1] or 0 if not an acceptable minor-typo match.
 */
function scoreStringPair(guess: string, target: string): number {
  if (!guess || !target) return 0;
  if (guess === target) return 1;

  const singGuess = singularizeToken(guess);
  const singTarget = singularizeToken(target);
  if (singGuess === singTarget && singGuess.length >= 3) return 0.98;

  const minLen = Math.min(guess.length, target.length);
  const maxLen = Math.max(guess.length, target.length);

  // Very short answers (chemical symbols, 2-3 letter names like "Up", "Tin", "Yen"): exact match only
  if (minLen <= 3) {
    // Only allow a doubled-letter typo of a 3-letter word if length is 4 (e.g. "yenn" -> "yen" or "tinn" -> "tin")
    if (maxLen === 4 && minLen === 3 && guess[0] === target[0]) {
      const phonG = phoneticNormalize(guess);
      const phonT = phoneticNormalize(target);
      if (phonG === phonT) return 0.92;
    }
    return 0;
  }

  const dist = damerauLevenshtein(guess, target);

  // 4-letter words: allow 1 typo when first letter matches OR it's a single adjacent swap (e.g. "roem"->"rome", "cubaa"->"cuba")
  // Blocks unrelated 4-letter swaps like "mali" vs "bali"
  if (minLen === 4) {
    if (dist === 1 && (guess[0] === target[0] || isSingleAdjacentTransposition(guess, target))) {
      return 0.88;
    }
    const phonG = phoneticNormalize(singGuess);
    const phonT = phoneticNormalize(singTarget);
    if (phonG === phonT) return 0.9;
    return 0;
  }

  // 5-7 character words: allow 1 edit directly, or 2 edits when phonetic/double-letter form is within 1 edit
  if (minLen <= 7) {
    if (dist <= 1) return Math.max(0.84, 1 - dist / maxLen);
    const phonG = phoneticNormalize(singGuess);
    const phonT = phoneticNormalize(singTarget);
    const phonDist = damerauLevenshtein(phonG, phonT);
    if (phonDist === 0) return 0.93;
    if (dist <= 2 && phonDist <= 1 && Math.abs(guess.length - target.length) <= 2) {
      return 0.82;
    }
    return 0;
  }

  // 8-11 character words: allow up to 2 edits directly, or 3 edits if phonetic form is within 1 edit
  if (minLen <= 11) {
    if (dist <= 2) return Math.max(0.8, 1 - dist / maxLen);
    const phonG = phoneticNormalize(singGuess);
    const phonT = phoneticNormalize(singTarget);
    const phonDist = damerauLevenshtein(phonG, phonT);
    if (phonDist <= 1 && dist <= 3) return 0.82;
    return 0;
  }

  // 12+ character words/phrases: allow up to 3 edits directly, or 4 edits if phonetic form is within 2 edits
  if (dist <= 3) return Math.max(0.78, 1 - dist / maxLen);
  const phonG = phoneticNormalize(singGuess);
  const phonT = phoneticNormalize(singTarget);
  const phonDist = damerauLevenshtein(phonG, phonT);
  if (phonDist <= 2 && dist <= 4) return 0.8;
  return 0;
}

function scoreMultiWordPair(guess: string, target: string): number {
  const gTokensAll = guess.split(/\s+/).filter(Boolean);
  const tTokensAll = target.split(/\s+/).filter(Boolean);

  const gTokens = gTokensAll.filter((t) => !FILLER_TOKENS.has(t));
  const tTokens = tTokensAll.filter((t) => !FILLER_TOKENS.has(t));

  if (gTokens.length < 2 || tTokens.length < 2) return 0;
  if (gTokens.length !== tTokens.length) return 0;

  let total = 0;
  for (let i = 0; i < gTokens.length; i++) {
    const s = scoreStringPair(gTokens[i], tTokens[i]);
    if (s <= 0) return 0;
    total += s;
  }
  return total / gTokens.length;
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
    const candidates = [answer.text, ...answer.aliases].map((c) =>
      stripLeadingArticles(normalizeText(c))
    );
    for (const cand of candidates) {
      if (!cand) continue;

      const candCompact = collapseSpaces(cand);
      if (stripped === cand || guessCompact === candCompact) {
        return { matched: true, answer, similarity: 1 };
      }

      // Guardrail: never fuzzy-match conflicting numbers or Roman numerals (e.g. "Henry IV" vs "Henry V")
      if (!hasCompatibleNumbersAndRomans(stripped, cand)) {
        continue;
      }

      // 1) Whole-string fuzzy & phonetic tolerance
      const directScore = scoreStringPair(stripped, cand);
      if (directScore > bestScore) {
        bestScore = directScore;
        bestAnswer = answer;
      }

      // 2) Space-collapsed fuzzy & phonetic tolerance ("srilanka" vs "sri lanka", "costarika" vs "costa rica")
      if (guessCompact.length >= 5 && candCompact.length >= 5) {
        const compactScore = scoreStringPair(guessCompact, candCompact);
        if (compactScore > bestScore) {
          bestScore = compactScore;
          bestAnswer = answer;
        }
      }

      // 3) Token-by-token fuzzy tolerance ignoring filler words ("one hundred years solitude" -> "one hundred years of solitude")
      const tokenScore = scoreMultiWordPair(stripped, cand);
      if (tokenScore > bestScore) {
        bestScore = tokenScore;
        bestAnswer = answer;
      }
    }
  }

  if (bestAnswer && bestScore > 0) {
    return {
      matched: true,
      answer: bestAnswer,
      similarity: Number(bestScore.toFixed(3)),
    };
  }

  return { matched: false, answer: null, similarity: 0 };
}
