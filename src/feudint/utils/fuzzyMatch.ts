import type { SurveyAnswer } from '../types/game';

/**
 * Global dictionary of common Family Feud synonyms and equivalents.
 * Keys represent canonical concepts; values are equivalent phrases/words.
 */
export const SYNONYM_DICTIONARY: Record<string, string[]> = {
  dog: ['puppy', 'pup', 'pet dog', 'canine', 'pooch', 'hound', 'doggy', 'doggie'],
  cat: ['kitten', 'kitty', 'pet cat', 'feline'],
  car: ['vehicle', 'auto', 'automobile', 'sedan', 'ride', 'truck', 'motor'],
  phone: ['cellphone', 'cell phone', 'smartphone', 'mobile', 'iphone', 'android', 'texting', 'text'],
  music: ['radio', 'songs', 'tunes', 'playlist', 'spotify', 'podcast', 'podcasts', 'audio'],
  yell: ['scream', 'shout', 'curse', 'cursing', 'swear', 'swearing', 'cuss', 'cussing', 'road rage', 'get mad', 'angry'],
  sing: ['singing', 'karaoke', 'hum', 'humming', 'belt out'],
  eat: ['eating', 'snack', 'snacking', 'food', 'drink', 'drinking', 'coffee', 'munch'],
  honk: ['honking', 'horn', 'beep', 'beeping', 'blast horn'],
  sleep: ['overslept', 'oversleep', 'slept in', 'alarm', 'snooze', 'tired', 'nap', 'sleeping', 'bed'],
  traffic: ['jam', 'gridlock', 'rush hour', 'accident', 'freeway', 'highway', 'commute', 'construction'],
  kids: ['children', 'child', 'baby', 'toddler', 'school', 'daycare', 'family', 'son', 'daughter'],
  weather: ['rain', 'snow', 'storm', 'ice', 'blizzard', 'flood', 'fog'],
  sick: ['ill', 'illness', 'flu', 'cold', 'fever', 'doctor', 'stomach ache', 'headache', 'unwell'],
  money: ['cash', 'bills', 'dollar', 'dollars', 'coins', 'change', 'wallet', 'currency', 'bucks'],
  keys: ['key', 'car keys', 'house keys', 'keychain', 'fob'],
  pen: ['pens', 'pencil', 'pencils', 'marker', 'sharpie', 'writing utensil'],
  battery: ['batteries', 'aa', 'aaa', 'nine volt'],
  tape: ['scotch tape', 'duct tape', 'masking tape', 'packing tape'],
  scissors: ['shears', 'clippers'],
  paperclip: ['paperclips', 'paper clip', 'paper clips', 'binder clip'],
  rubberband: ['rubber band', 'rubber bands', 'elastic', 'elastic band'],
  tv: ['television', 'netflix', 'streaming', 'shows', 'movies', 'binge', 'watch tv'],
  clothes: ['clothing', 'laundry', 'shirt', 'shirts', 'pants', 'socks', 'jacket', 'coat', 'shoes'],
  clean: ['cleaning', 'vacuum', 'vacuuming', 'sweep', 'sweeping', 'mop', 'dishes', 'chores', 'tidy'],
  cook: ['cooking', 'bake', 'baking', 'dinner', 'meal', 'kitchen', 'chef'],
  exercise: ['workout', 'work out', 'gym', 'run', 'running', 'jog', 'lifting', 'weights', 'fitness'],
  read: ['reading', 'book', 'books', 'novel', 'magazine', 'newspaper'],
  shower: ['bath', 'bathe', 'bathing', 'wash', 'washing'],
  teeth: ['brush teeth', 'toothbrush', 'toothpaste', 'floss'],
  coffee: ['espresso', 'latte', 'caffeine', 'tea', 'brew', 'starbucks', 'mug'],
  water: ['h2o', 'hydrate', 'hydration', 'bottle'],
  pizza: ['pepperoni', 'slice', 'pie'],
  burger: ['hamburger', 'cheeseburger', 'burgers'],
  fries: ['french fries', 'chips'],
  icecream: ['ice cream', 'gelato', 'sundae', 'cone'],
  chocolate: ['candy', 'sweets', 'choc'],
  beach: ['ocean', 'sea', 'sand', 'shore', 'coast'],
  pool: ['swimming pool', 'swim', 'swimming'],
  airplane: ['plane', 'flight', 'flying', 'jet', 'airport'],
  hotel: ['motel', 'resort', 'airbnb', 'inn'],
  hospital: ['er', 'clinic', 'emergency room', 'doctor'],
  dentist: ['orthodontist', 'dental'],
  school: ['college', 'university', 'class', 'classroom', 'homework'],
  boss: ['manager', 'supervisor', 'employer'],
  wedding: ['marriage', 'married', 'bride', 'groom'],
  birthday: ['bday', 'party', 'cake'],
  christmas: ['xmas', 'santa', 'holiday', 'holidays'],
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'my', 'your', 'our', 'their', 'his', 'her',
  'to', 'in', 'on', 'at', 'of', 'for', 'with', 'by', 'from', 'up', 'out',
  'is', 'are', 'be', 'being', 'get', 'getting', 'go', 'going', 'do', 'doing',
  'they', 'them', 'you', 'it', 'its', 'some', 'someone', 'something', 'people',
  'have', 'has', 'had', 'make', 'making', 'take', 'taking', 'put', 'putting',
]);

/**
 * Normalizes a string by lowercasing, stripping punctuation, and collapsing whitespace.
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Light singularization/stemming helper so plural/gerund forms align naturally.
 */
function stemWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('es') && word.length > 4 && /(s|x|z|ch|sh)es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) {
    return word.slice(0, -1);
  }
  if (word.endsWith('e') && word.length > 4 && !word.endsWith('ee')) {
    return word.slice(0, -1);
  }
  return word;
}

/**
 * Extracts meaningful content words after removing filler stop words.
 */
function extractKeyTokens(input: string): string[] {
  const norm = normalizeText(input).replace(/\//g, ' ');
  if (!norm) return [];
  const raw = norm.split(' ').filter(Boolean);
  const filtered = raw.filter((w) => !STOP_WORDS.has(w));
  return filtered.length > 0 ? filtered : raw;
}

/**
 * Computes the classic Levenshtein edit distance between two strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,      // deletion
        curr[j - 1] + 1,  // insertion
        prev[j - 1] + cost // substitution
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }

  return prev[n];
}

/**
 * Computes normalized Levenshtein similarity score in the range [0, 1].
 * 1.0 means identical strings; 0.85+ means at least 85% similar.
 */
export function calculateSimilarity(a: string, b: string): number {
  const s1 = normalizeText(a);
  const s2 = normalizeText(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;

  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 1;
  const dist = levenshteinDistance(s1, s2);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * Expands a phrase using the global SYNONYM_DICTIONARY so canonical concepts
 * and their dictionary equivalents all participate in matching.
 */
function expandWithDictionary(term: string): string[] {
  const norm = normalizeText(term);
  const results = new Set<string>([norm]);
  const tokens = extractKeyTokens(norm);

  for (const [canonical, syns] of Object.entries(SYNONYM_DICTIONARY)) {
    const group = [canonical, ...syns];
    const hitInGroup = group.some((entry) => {
      const nEntry = normalizeText(entry);
      if (nEntry === norm) return true;
      if (tokens.length === 1 && stemWord(tokens[0]) === stemWord(nEntry)) return true;
      return false;
    });

    if (hitInGroup) {
      for (const entry of group) {
        results.add(normalizeText(entry));
      }
    }
  }

  return Array.from(results);
}

/**
 * Builds all candidate normalized phrases for a given SurveyAnswer.
 */
function getAnswerCandidates(answer: SurveyAnswer): string[] {
  const candidates = new Set<string>();
  const baseTerms = [answer.text, ...(answer.synonyms ?? [])];

  for (const rawTerm of baseTerms) {
    const norm = normalizeText(rawTerm);
    if (!norm) continue;
    candidates.add(norm);

    // Handle slash-separated phrases like "Listen to music/radio" or "Pens/pencils"
    if (norm.includes('/')) {
      const parts = norm.split('/').map((p) => p.trim()).filter(Boolean);
      for (const part of parts) {
        candidates.add(part);
        const stripped = extractKeyTokens(part).join(' ');
        if (stripped) candidates.add(stripped);
      }
      // Also handle "listen to music/radio" -> "listen to radio"
      const joinedClean = norm.replace(/\//g, ' ');
      candidates.add(joinedClean);
    }

    const stripped = extractKeyTokens(norm).join(' ');
    if (stripped) candidates.add(stripped);

    // Expand through global synonym dictionary
    for (const expanded of expandWithDictionary(norm)) {
      candidates.add(expanded);
    }
    if (stripped) {
      for (const expanded of expandWithDictionary(stripped)) {
        candidates.add(expanded);
      }
    }
  }

  return Array.from(candidates).filter(Boolean);
}

export interface ValidationResult {
  matched: boolean;
  answer: SurveyAnswer | null;
  similarity: number;
  matchedTerm: string | null;
}

export interface ValidateAnswerOptions {
  /** Minimum similarity threshold from 0 to 1 (defaults to 0.85 = 85%) */
  threshold?: number;
}

/**
 * Robust answer validation function using Levenshtein fuzzy string matching
 * and synonym dictionary lookup.
 *
 * Accepts the user's guess and the list of valid SurveyAnswer objects and returns
 * the best matching answer if the similarity score is >= 85% (0.85).
 */
export function validateAnswer(
  userGuess: string,
  validAnswers: SurveyAnswer[],
  options: ValidateAnswerOptions = {}
): ValidationResult {
  const threshold = options.threshold ?? 0.85;
  const normalizedGuess = normalizeText(userGuess);

  if (!normalizedGuess || normalizedGuess.length < 2 || validAnswers.length === 0) {
    return { matched: false, answer: null, similarity: 0, matchedTerm: null };
  }

  const guessKeyTokens = extractKeyTokens(normalizedGuess);
  const guessStripped = guessKeyTokens.join(' ');
  const guessStemmed = guessKeyTokens.map(stemWord).join(' ');
  const guessExpanded = expandWithDictionary(normalizedGuess);
  const guessStrippedExpanded = guessStripped ? expandWithDictionary(guessStripped) : [];

  const guessVariants = Array.from(
    new Set([
      normalizedGuess,
      guessStripped,
      guessStemmed,
      ...guessExpanded,
      ...guessStrippedExpanded,
    ].filter(Boolean))
  );

  let bestAnswer: SurveyAnswer | null = null;
  let bestScore = 0;
  let bestTerm: string | null = null;

  for (const answer of validAnswers) {
    const candidates = getAnswerCandidates(answer);

    for (const candidate of candidates) {
      const candTokens = extractKeyTokens(candidate);
      const candStemmed = candTokens.map(stemWord).join(' ');

      for (const gVar of guessVariants) {
        // 1. Direct normalized Levenshtein similarity
        const directSim = calculateSimilarity(gVar, candidate);
        if (directSim > bestScore) {
          bestScore = directSim;
          bestAnswer = answer;
          bestTerm = candidate;
        }

        // 2. Stemmed phrase similarity (e.g. "battery" <-> "batteries", "screams" <-> "screaming")
        const gStemmed = extractKeyTokens(gVar).map(stemWord).join(' ');
        if (gStemmed && candStemmed) {
          const stemSim = calculateSimilarity(gStemmed, candStemmed);
          if (stemSim > bestScore) {
            bestScore = stemSim;
            bestAnswer = answer;
            bestTerm = candidate;
          }
        }

        // 3. Multi-word guess containing an exact/fuzzy core answer token (e.g. "checking my phone" -> "phone")
        const gTokens = extractKeyTokens(gVar);
        if (gTokens.length >= 2 && candTokens.length === 1 && candTokens[0].length >= 4) {
          for (const gt of gTokens) {
            if (gt.length < 3) continue;
            const tokenSim = calculateSimilarity(stemWord(gt), stemWord(candTokens[0]));
            if (tokenSim >= threshold && tokenSim > bestScore) {
              bestScore = tokenSim;
              bestAnswer = answer;
              bestTerm = candidate;
            }
          }
        }

        // 4. Short-word guard: avoid matching 3-letter words like "cat" to "car" (only 66% anyway, well below 85%)
        // Notice at 85% threshold:
        // - len 3-6 requires 0 edits (or 1 edit at len 7 -> 6/7 = 85.7%)
        // Let's also allow a 1-character typo on 5-6 char words (like "phoen" -> "phone" or "scisor")
        // ONLY when the transposition/typo similarity is boosted cleanly or keep strict >= 0.85!
        // Wait: standard Levenshtein for "bateries" (8) vs "batteries" (9) = 1 - 1/9 = 0.889 (>= 0.85!).
        // "overselpt" (9) vs "overslept" (9): 2 subs in Levenshtein = 7/9 = 0.778, OR Damerau-Levenshtein = 1 transposition -> 8/9 = 0.889!
        // Let's check adjacent transposition bonus (Optimal String Alignment / Damerau-Levenshtein) for natural typing!
      }
    }
  }

  // Secondary check using Damerau-Levenshtein (counts adjacent character swaps like "overselpt" as 1 edit)
  if (bestScore < threshold) {
    for (const answer of validAnswers) {
      const candidates = getAnswerCandidates(answer);
      for (const candidate of candidates) {
        if (candidate.length < 5) continue;
        for (const gVar of guessVariants) {
          if (Math.abs(gVar.length - candidate.length) > 2) continue;
          const dDist = damerauLevenshteinDistance(gVar, candidate);
          const maxLen = Math.max(gVar.length, candidate.length);
          const dSim = maxLen > 0 ? Math.max(0, 1 - dDist / maxLen) : 0;
          if (dSim > bestScore) {
            bestScore = dSim;
            bestAnswer = answer;
            bestTerm = candidate;
          }
        }
      }
    }
  }

  if (bestAnswer && bestScore >= threshold) {
    return {
      matched: true,
      answer: bestAnswer,
      similarity: Number(bestScore.toFixed(4)),
      matchedTerm: bestTerm,
    };
  }

  return {
    matched: false,
    answer: null,
    similarity: Number(bestScore.toFixed(4)),
    matchedTerm: null,
  };
}

/**
 * Damerau-Levenshtein distance (treats adjacent letter transpositions such as
 * "overselpt" -> "overslept" as a single edit).
 */
function damerauLevenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}
