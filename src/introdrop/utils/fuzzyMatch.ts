/**
 * Music-aware string normalization and Levenshtein fuzzy matching.
 * Aggressively strips extraneous edition/version suffixes (remastered, live,
 * radio edit, anniversary, acoustic, deluxe, feat., years, etc.),
 * parenthetical/bracketed tags, diacritics, and all punctuation.
 */

const MAX_INPUT_LEN = 140;
const MAX_LEV_LEN = 80;
const MAX_BRACKET_PASSES = 6;
const MAX_TARGET_CACHE = 200;

const EXTRANEOUS_KEYWORDS =
  '(?:remaster(?:ed)?|live|radio\\s+edit|single\\s+(?:edit|version|mix)|album\\s+(?:edit|version|mix)|original\\s+(?:mix|version|motion\\s+picture|soundtrack|recording)|extended(?:\\s+(?:mix|version|edit))?|club\\s+mix|dub\\s+mix|acoustic(?:\\s+version)?|unplugged|demo(?:\\s+version)?|deluxe(?:\\s+edition)?|bonus(?:\\s+track)?|anniversary(?:\\s+(?:edition|mix|remaster))?|special\\s+edition|expanded\\s+edition|collector\'?s?\\s+edition|mono|stereo|explicit|clean|instrumental|karaoke|remix|mix|edit|version|re-?recorded|taylor\'?s?\\s+version|from\\s+the\\s+vault|official(?:\\s+(?:audio|video|lyric))?|soundtrack|motion\\s+picture|feat\\.?|ft\\.?|featuring|with\\s+\\S+|session|mtv\\s+unplugged|bbc\\s+session|in\\s+concert|at\\s+the\\s+\\S+|\\d{4}(?:\\s+remaster(?:ed)?|\\s+mix|\\s+version|\\s+edit)?)';

const BRACKET_CONTENT_REGEX = /\s*[\(\[\{]([^)\]\}]*)[\)\]\}]\s*/g;
const UNCLOSED_BRACKET_REGEX = /\s*[\(\[\{][^)\]\}]*$/;

const EXTRANEOUS_KEYWORD_TEST = new RegExp(`\\b${EXTRANEOUS_KEYWORDS}\\b`, 'i');

const DASH_SUFFIX_REGEX = new RegExp(
  `\\s*[-–—/:]\\s*(?:(?:19|20)\\d{2}\\s+)?(?:\\d+(?:st|nd|rd|th)\\s+)?(?:${EXTRANEOUS_KEYWORDS}|from\\s+["'“”]?|live\\s+(?:at|in|from|on)\\b).*$`,
  'i'
);

const TRAILING_EXTRANEOUS_REGEX = new RegExp(
  `\\s+(?:(?:19|20)\\d{2}\\s+)?(?:remastered|remaster|live\\s+version|radio\\s+edit|single\\s+version|album\\s+version|acoustic\\s+version|deluxe\\s+edition|bonus\\s+track|anniversary\\s+edition|mono\\s+version|stereo\\s+version|original\\s+mix|extended\\s+mix|taylor'?s?\\s+version)(?:\\s+(?:19|20)\\d{2})?\\s*$`,
  'i'
);

function finalizeNormalizedTokens(text: string): string {
  return text
    .replace(/\b(feat\.?|ft\.?|featuring)\b.*$/i, '')
    .replace(/[&+]/g, ' and ')
    .replace(/['’`´"]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/^\s*(the|a|an)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripBaseDiacriticsAndLower(raw: string): string {
  const bounded = raw.length > MAX_INPUT_LEN ? raw.slice(0, MAX_INPUT_LEN) : raw;
  return bounded
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Primary music normalizer: removes ALL bracketed/parenthetical content,
 * extraneous dash/colon edition suffixes (remastered, live, etc.),
 * featured artists, and punctuation.
 */
export function normalizeMusicString(raw: string): string {
  if (!raw) return '';
  let text = stripBaseDiacriticsAndLower(raw);
  // Iteratively strip brackets (bounded to prevent pathological inputs)
  let prev = '';
  let passes = 0;
  while (prev !== text && passes < MAX_BRACKET_PASSES) {
    prev = text;
    text = text.replace(BRACKET_CONTENT_REGEX, ' ');
    passes += 1;
  }
  text = text.replace(UNCLOSED_BRACKET_REGEX, ' ');
  text = text.replace(DASH_SUFFIX_REGEX, '');
  text = text.replace(TRAILING_EXTRANEOUS_REGEX, '');
  const cleaned = finalizeNormalizedTokens(text);

  // Fallback if the entire title was wrapped in brackets (e.g. "(Everything I Do)")
  if (!cleaned) {
    return normalizeMusicStringKeepNonExtraneousBrackets(raw);
  }
  return cleaned;
}

/**
 * Secondary normalizer: strips extraneous brackets like "(2011 Remaster)" or "[Live]",
 * but keeps words from meaningful brackets like "(I Can't Get No) Satisfaction"
 * with the bracket punctuation removed so both "Satisfaction" and
 * "I Can't Get No Satisfaction" are accepted.
 */
export function normalizeMusicStringKeepNonExtraneousBrackets(raw: string): string {
  if (!raw) return '';
  let text = stripBaseDiacriticsAndLower(raw);
  let prev = '';
  let passes = 0;
  while (prev !== text && passes < MAX_BRACKET_PASSES) {
    prev = text;
    text = text.replace(BRACKET_CONTENT_REGEX, (match, inner: string) =>
      EXTRANEOUS_KEYWORD_TEST.test(inner) ? ' ' : match
    );
    passes += 1;
  }
  text = text.replace(DASH_SUFFIX_REGEX, '');
  text = text.replace(TRAILING_EXTRANEOUS_REGEX, '');
  return finalizeNormalizedTokens(text);
}

export function levenshteinDistance(rawA: string, rawB: string): number {
  const a = rawA.length > MAX_LEV_LEN ? rawA.slice(0, MAX_LEV_LEN) : rawA;
  const b = rawB.length > MAX_LEV_LEN ? rawB.slice(0, MAX_LEV_LEN) : rawB;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function similarityNormalized(na: string, nb: string): number {
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  const maxLen = Math.max(na.length, nb.length);
  const dist = levenshteinDistance(na, nb);
  const levSim = Math.max(0, 1 - dist / maxLen);

  if (na.length >= 4 && nb.length >= 4) {
    if (nb.includes(na) || na.includes(nb)) {
      const ratio = Math.min(na.length, nb.length) / maxLen;
      return Math.max(levSim, 0.72 + ratio * 0.25);
    }
  }

  const tokensA = new Set(na.split(' ').filter(Boolean));
  const tokensB = new Set(nb.split(' ').filter(Boolean));
  let intersection = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) intersection++;
  });
  const union = new Set([...tokensA, ...tokensB]).size;
  const jaccard = union > 0 ? intersection / union : 0;

  return Math.max(levSim, levSim * 0.65 + jaccard * 0.35);
}

export function stringSimilarity(a: string, b: string): number {
  const na = normalizeMusicString(a);
  const nb = normalizeMusicString(b);
  return similarityNormalized(na, nb);
}

export interface GuessEvaluation {
  isCorrect: boolean;
  matchedPart: 'title' | 'artist_and_title' | 'close' | 'none';
  similarity: number;
}

interface NormalizedTarget {
  titleVariants: string[];
  cleanArtist: string;
}

const normalizedTargetCache = new Map<string, NormalizedTarget>();

function getNormalizedTarget(targetTitle: string, targetArtist: string): NormalizedTarget {
  const key = `${targetTitle}\0${targetArtist}`;
  const cached = normalizedTargetCache.get(key);
  if (cached) return cached;

  const titleVariants = Array.from(
    new Set(
      [
        normalizeMusicString(targetTitle),
        normalizeMusicStringKeepNonExtraneousBrackets(targetTitle),
      ].filter(Boolean)
    )
  );
  const cleanArtist = normalizeMusicString(targetArtist);
  const entry: NormalizedTarget = { titleVariants, cleanArtist };

  if (normalizedTargetCache.size >= MAX_TARGET_CACHE) {
    normalizedTargetCache.clear();
  }
  normalizedTargetCache.set(key, entry);
  return entry;
}

export function evaluateTypedGuess(
  userGuess: string,
  targetTitle: string,
  targetArtist: string
): GuessEvaluation {
  const boundedGuess = userGuess.length > MAX_INPUT_LEN ? userGuess.slice(0, MAX_INPUT_LEN) : userGuess;
  const guessVariants = Array.from(
    new Set(
      [
        normalizeMusicString(boundedGuess),
        normalizeMusicStringKeepNonExtraneousBrackets(boundedGuess),
      ].filter((s) => s.length >= 2)
    )
  );

  if (guessVariants.length === 0) {
    return { isCorrect: false, matchedPart: 'none', similarity: 0 };
  }

  const { titleVariants, cleanArtist } = getNormalizedTarget(targetTitle, targetArtist);

  let bestTitleSim = 0;
  let bestCombined = 0;
  let passedTypoTolerance = false;

  const dashSplit = boundedGuess.split(/\s+[-–—]\s+|\s+by\s+/i);

  for (const cleanGuess of guessVariants) {
    for (const cleanTitle of titleVariants) {
      const titleSim = similarityNormalized(cleanGuess, cleanTitle);
      if (titleSim > bestTitleSim) bestTitleSim = titleSim;

      const distToTitle = levenshteinDistance(cleanGuess, cleanTitle);
      if (
        (cleanTitle.length >= 4 && cleanTitle.length <= 8 && distToTitle <= 1) ||
        (cleanTitle.length > 8 && distToTitle <= 2)
      ) {
        passedTypoTolerance = true;
      }

      if (cleanArtist) {
        const c1 = similarityNormalized(cleanGuess, `${cleanArtist} ${cleanTitle}`);
        const c2 = similarityNormalized(cleanGuess, `${cleanTitle} ${cleanArtist}`);
        bestCombined = Math.max(bestCombined, c1, c2);
      }

      if (dashSplit.length === 2) {
        const s0 = similarityNormalized(normalizeMusicString(dashSplit[0]), cleanTitle);
        const s1 = similarityNormalized(normalizeMusicString(dashSplit[1]), cleanTitle);
        bestTitleSim = Math.max(bestTitleSim, s0, s1);
      }
    }
  }

  if (bestTitleSim >= 0.78 || passedTypoTolerance) {
    return { isCorrect: true, matchedPart: 'title', similarity: Math.max(bestTitleSim, 0.85) };
  }

  if (bestCombined >= 0.76) {
    return { isCorrect: true, matchedPart: 'artist_and_title', similarity: bestCombined };
  }

  if (cleanArtist) {
    const artistSim = Math.max(
      ...guessVariants.map((g) => similarityNormalized(g, cleanArtist))
    );
    if (artistSim >= 0.8) {
      return { isCorrect: false, matchedPart: 'close', similarity: artistSim };
    }
  }

  const maxSim = Math.max(bestTitleSim, bestCombined);
  if (maxSim >= 0.62) {
    return { isCorrect: false, matchedPart: 'close', similarity: maxSim };
  }

  return { isCorrect: false, matchedPart: 'none', similarity: maxSim };
}
