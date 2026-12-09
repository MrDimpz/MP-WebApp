import type { SurveyAnswer } from '../types/game';

/**
 * Tight dictionary of TRUE everyday Family Feud synonyms (never lumping distinct
 * chores, foods, or rooms into the same cluster so answers on the same board never collide).
 */
export const SYNONYM_DICTIONARY: Record<string, string[]> = {
  dog: ['puppy', 'pup', 'pet dog', 'canine', 'pooch', 'hound', 'doggy', 'doggie'],
  cat: ['kitten', 'kitty', 'pet cat', 'feline'],
  car: ['vehicle', 'auto', 'automobile', 'sedan', 'motor'],
  phone: ['cellphone', 'cell phone', 'smartphone', 'mobile', 'iphone', 'android'],
  music: ['songs', 'song', 'tunes', 'playlist', 'spotify', 'beats', 'stereo'],
  yell: ['scream', 'shout', 'curse', 'swear', 'cuss', 'road rage', 'vent'],
  sing: ['karaoke', 'hum', 'belt out'],
  honk: ['horn', 'beep', 'toot'],
  oversleep: ['overslept', 'slept in', 'slept late', 'woke up late', 'wake up late', 'waking up late'],
  nap: ['slumber', 'doze', 'snooze'],
  traffic: ['traffic jam', 'gridlock', 'rush hour', 'congestion'],
  kids: ['children', 'child', 'toddler', 'toddlers', 'son', 'daughter'],
  baby: ['infant', 'newborn'],
  sick: ['ill', 'illness', 'unwell', 'under the weather'],
  money: ['cash', 'dollars', 'currency', 'bucks'],
  keys: ['key', 'car keys', 'house keys', 'keychain', 'key fob'],
  pen: ['pens', 'pencil', 'pencils', 'marker', 'sharpie', 'highlighter'],
  battery: ['batteries', 'aa batteries', 'aaa batteries'],
  tape: ['scotch tape', 'duct tape', 'masking tape', 'packing tape', 'sellotape', 'sticky tape'],
  scissors: ['shears', 'snips'],
  paperclip: ['paperclips', 'paper clip', 'paper clips', 'binder clip', 'binder clips'],
  rubberband: ['rubber band', 'rubber bands', 'rubberbands', 'elastic band', 'elastic bands'],
  tv: ['television', 'telly'],
  remote: ['tv remote', 'remote control', 'clicker', 'zapper'],
  vacuum: ['vacuuming', 'hoover', 'hoovering', 'vac'],
  dishes: ['wash dishes', 'washing the dishes', 'doing dishes', 'doing the dishes', 'dishwasher', 'dirty dishes'],
  trash: ['garbage', 'rubbish', 'bin', 'bins', 'trash bin', 'garbage can'],
  lawn: ['grass', 'yard', 'mow the grass', 'cut the grass'],
  laundry: ['washing clothes', 'wash clothes', 'folding clothes', 'ironing'],
  underwear: ['undies', 'boxers', 'panties', 'briefs', 'knickers', 'underpants'],
  socks: ['sock', 'hosiery'],
  glasses: ['eyeglasses', 'reading glasses', 'specs', 'spectacles'],
  sunglasses: ['shades', 'sunnies'],
  wallet: ['purse', 'handbag', 'pocketbook', 'billfold'],
  charger: ['phone charger', 'charging cable', 'charging cord', 'power bank', 'usb cable'],
  deodorant: ['antiperspirant', 'roll on'],
  medicine: ['medications', 'medication', 'meds', 'pills', 'prescription'],
  exercise: ['workout', 'work out', 'working out', 'gym', 'fitness', 'cardio'],
  diet: ['lose weight', 'dieting', 'slim down', 'shed pounds'],
  shower: ['bath', 'bathe', 'bathing'],
  bathroom: ['restroom', 'toilet', 'loo', 'wc', 'washroom', 'lavatory', 'pee', 'peeing', 'poop'],
  teeth: ['brush teeth', 'brushing teeth', 'toothbrush', 'toothpaste', 'floss'],
  coffee: ['espresso', 'latte', 'caffeine', 'starbucks', 'cappuccino', 'java'],
  water: ['h2o', 'hydrate', 'hydration'],
  pepperoni: ['pep', 'pepperonis'],
  mushroom: ['mushrooms', 'shrooms'],
  onion: ['onions', 'red onion'],
  pineapple: ['hawaiian', 'pineapples'],
  burger: ['hamburger', 'cheeseburger', 'burgers'],
  icecream: ['ice cream', 'gelato', 'sundae', 'sorbet'],
  airplane: ['plane', 'flight', 'jet'],
  hotel: ['motel', 'resort', 'airbnb', 'inn'],
  hospital: ['er', 'emergency room', 'clinic', 'urgent care'],
  dentist: ['orthodontist'],
  school: ['college', 'university', 'uni'],
  boss: ['manager', 'supervisor', 'employer'],
  spouse: ['wife', 'husband', 'partner', 'boyfriend', 'girlfriend', 'fiance'],
  wedding: ['marriage', 'married'],
  birthday: ['bday'],
  christmas: ['xmas'],
  couch: ['sofa', 'settee'],
  sunscreen: ['sunblock', 'sun screen', 'spf', 'tanning lotion'],
  swimsuit: ['bathing suit', 'bikini', 'swim trunks', 'swimmers'],
  grocery: ['supermarket', 'grocery store', 'groceries'],
  vegetables: ['veggies', 'veg'],
  ketchup: ['catsup', 'tomato sauce'],
  mayo: ['mayonnaise'],
  cocoa: ['hot cocoa', 'hot chocolate'],
  pillow: ['pillows', 'cushion'],
  blanket: ['blankets', 'comforter', 'duvet', 'quilt'],
  dresser: ['wardrobe', 'closet', 'chest of drawers'],
  nightstand: ['bedside table', 'night table', 'end table'],
  hamper: ['laundry basket', 'washing basket'],
  mansion: ['villa', 'estate', 'dream house'],
  vacation: ['holiday', 'getaway', 'trip'],
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'my', 'your', 'our', 'their', 'his', 'her', 'its',
  'to', 'in', 'on', 'at', 'of', 'for', 'with', 'by', 'from', 'up', 'out', 'off', 'into', 'over', 'about',
  'is', 'are', 'was', 'were', 'be', 'being', 'been', 'am',
  'get', 'getting', 'got', 'go', 'going', 'goes', 'went', 'do', 'doing', 'does', 'did',
  'they', 'them', 'you', 'we', 'i', 'me', 'it', 'some', 'someone', 'something', 'people', 'person', 'thing', 'things',
  'have', 'has', 'had', 'having', 'make', 'making', 'made', 'take', 'taking', 'took', 'put', 'putting',
  'use', 'using', 'used', 'very', 'really', 'just', 'always', 'often', 'all', 'more', 'too', 'so', 'that', 'this', 'and', 'or',
]);

/**
 * Generic action verbs/modifiers that should NOT trigger a partial 1-word match
 * on their own against a multi-word answer (e.g., "cleaning" alone should not
 * blindly match "Washing dishes" or "Cleaning the bathroom" over a more specific match).
 */
const GENERIC_PARTIAL_WORDS = new Set([
  'wash', 'washing', 'clean', 'cleaning', 'check', 'checking', 'brush', 'brushing',
  'drink', 'drinking', 'eat', 'eating', 'watch', 'watching', 'listen', 'listening',
  'play', 'playing', 'bring', 'bringing', 'feel', 'feeling', 'stuck', 'arrive',
  'order', 'pay', 'paying', 'buy', 'buying', 'save', 'saving', 'lose', 'losing',
  'quit', 'quitting', 'bad', 'extra', 'loud', 'loudly', 'hot', 'old', 'new', 'dirty',
  'long', 'fried', 'grilled', 'mashed', 'private', 'designer', 'sports', 'beach',
]);

/**
 * Normalizes a string by lowercasing, stripping punctuation, and collapsing whitespace.
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Collapses exaggerated chat letter elongations (e.g. "sleeeep" -> "sleep", "yellll" -> "yell").
 */
function collapseStretchedLetters(input: string): string {
  return input.replace(/([a-z])\1{2,}/g, '$1$1');
}

/**
 * Collapses all consecutive duplicate letters for typo tolerance (e.g. "cofffee" / "cofee" -> "cofe").
 */
function squeezeDuplicates(input: string): string {
  return input.replace(/([a-z])\1+/g, '$1');
}

/**
 * Removes all spaces and slashes to match compound vs spaced words ("ice cream" <-> "icecream").
 */
function collapseSpaces(input: string): string {
  return normalizeText(input).replace(/[\s/]+/g, '');
}

/**
 * Improved English stemming helper so plurals, gerunds, and past tenses align naturally
 * (e.g. "running" -> "run", "yelled" -> "yell", "batteries" -> "battery", "vacuuming" -> "vacuum").
 */
function stemWord(raw: string): string {
  let word = collapseStretchedLetters(raw);
  if (word.length <= 3) return word;

  if (word.endsWith('ies') && word.length > 4) {
    return word.slice(0, -3) + 'y';
  }
  if (word.endsWith('ied') && word.length > 4) {
    return word.slice(0, -3) + 'y';
  }
  if (word.endsWith('ing') && word.length > 5) {
    let base = word.slice(0, -3);
    if (
      base.length >= 3 &&
      base[base.length - 1] === base[base.length - 2] &&
      !/[lsz]$/.test(base)
    ) {
      base = base.slice(0, -1);
    }
    return base;
  }
  if (word.endsWith('ed') && word.length > 4) {
    let base = word.slice(0, -2);
    if (
      base.length >= 3 &&
      base[base.length - 1] === base[base.length - 2] &&
      !/[lsz]$/.test(base)
    ) {
      base = base.slice(0, -1);
    }
    return base;
  }
  if (word.endsWith('es') && word.length > 4 && /(s|x|z|ch|sh)es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && word.length > 3) {
    word = word.slice(0, -1);
  }
  if (word.endsWith('e') && word.length > 4 && !word.endsWith('ee')) {
    word = word.slice(0, -1);
  }
  return word;
}

/**
 * Extracts meaningful content words after removing filler stop words.
 */
function extractKeyTokens(input: string): string[] {
  const norm = collapseStretchedLetters(normalizeText(input).replace(/\//g, ' '));
  if (!norm) return [];
  const raw = norm.split(' ').filter(Boolean);
  const filtered = raw.filter((w) => !STOP_WORDS.has(w));
  return filtered.length > 0 ? filtered : raw;
}

// Precompute canonical synonym lookup maps
const PHRASE_TO_CONCEPTS = new Map<string, Set<string>>();
const WORD_STEM_TO_CONCEPTS = new Map<string, Set<string>>();

(function buildSynonymIndex() {
  for (const [canonical, syns] of Object.entries(SYNONYM_DICTIONARY)) {
    const group = [canonical, ...syns];
    for (const entry of group) {
      const nEntry = normalizeText(entry);
      if (!nEntry) continue;

      if (!PHRASE_TO_CONCEPTS.has(nEntry)) PHRASE_TO_CONCEPTS.set(nEntry, new Set());
      PHRASE_TO_CONCEPTS.get(nEntry)!.add(canonical);

      const compact = collapseSpaces(nEntry);
      if (compact) {
        if (!PHRASE_TO_CONCEPTS.has(compact)) PHRASE_TO_CONCEPTS.set(compact, new Set());
        PHRASE_TO_CONCEPTS.get(compact)!.add(canonical);
      }

      const tokens = extractKeyTokens(nEntry);
      if (tokens.length === 1) {
        const stem = stemWord(tokens[0]);
        if (!WORD_STEM_TO_CONCEPTS.has(stem)) WORD_STEM_TO_CONCEPTS.set(stem, new Set());
        WORD_STEM_TO_CONCEPTS.get(stem)!.add(canonical);
      }
    }
  }
})();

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
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }

  return prev[n];
}

/**
 * Damerau-Levenshtein distance (treats adjacent letter transpositions such as
 * "overselpt" -> "overslept" or "phoen" -> "phone" as a single edit).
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
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/**
 * Computes normalized Damerau-Levenshtein similarity score in the range [0, 1]
 * with short-word false-positive protection ("cat" vs "car", "book" vs "cook" rejected).
 */
export function calculateSimilarity(a: string, b: string): number {
  const s1 = collapseStretchedLetters(normalizeText(a));
  const s2 = collapseStretchedLetters(normalizeText(b));
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;

  const maxLen = Math.max(s1.length, s2.length);
  const minLen = Math.min(s1.length, s2.length);
  if (maxLen === 0) return 1;

  const dist = damerauLevenshteinDistance(s1, s2);

  // Strict guard for very short words (<= 4 chars)
  if (maxLen <= 3) {
    return dist === 0 ? 1 : 0;
  }
  if (maxLen === 4) {
    if (dist === 1 && minLen === 4) {
      const sorted1 = s1.split('').sort().join('');
      const sorted2 = s2.split('').sort().join('');
      if (sorted1 === sorted2) return 0.88; // pure adjacent transposition of same letters
    }
    return Math.max(0, 1 - dist / maxLen) * 0.85; // ~0.64 -> safely rejected
  }

  let sim = Math.max(0, 1 - dist / maxLen);

  // Bonus for duplicate-letter spelling slips like "cofee" vs "coffee", "batery" vs "battery", "piza" vs "pizza"
  if (minLen >= 4 && squeezeDuplicates(s1) === squeezeDuplicates(s2)) {
    sim = Math.max(sim, 0.94);
  }

  return sim;
}

/**
 * Checks whether two single content tokens match via exact, stem, tight synonym concept,
 * or safe fuzzy typo tolerance.
 */
function tokensMatchScore(t1: string, t2: string): number {
  if (!t1 || !t2) return 0;
  const s1 = stemWord(t1);
  const s2 = stemWord(t2);
  if (t1 === t2 || s1 === s2) return 1.0;

  const c1 = WORD_STEM_TO_CONCEPTS.get(s1);
  const c2 = WORD_STEM_TO_CONCEPTS.get(s2);
  if (c1 && c2) {
    for (const concept of c1) {
      if (c2.has(concept)) return 0.88;
    }
  }

  const rawSim = calculateSimilarity(t1, t2);
  const stemSim = calculateSimilarity(s1, s2);
  return Math.max(rawSim, stemSim);
}

/**
 * Expands a phrase using the tight SYNONYM_DICTIONARY.
 */
function expandWithDictionary(term: string): string[] {
  const norm = collapseStretchedLetters(normalizeText(term));
  const results = new Set<string>();
  const compact = collapseSpaces(norm);
  const tokens = extractKeyTokens(norm);

  const matchedConcepts = new Set<string>();
  const directConcepts = PHRASE_TO_CONCEPTS.get(norm);
  if (directConcepts) directConcepts.forEach((c) => matchedConcepts.add(c));

  const compactConcepts = PHRASE_TO_CONCEPTS.get(compact);
  if (compactConcepts) compactConcepts.forEach((c) => matchedConcepts.add(c));

  if (tokens.length === 1 && !GENERIC_PARTIAL_WORDS.has(tokens[0])) {
    const stemConcepts = WORD_STEM_TO_CONCEPTS.get(stemWord(tokens[0]));
    if (stemConcepts) stemConcepts.forEach((c) => matchedConcepts.add(c));
  }

  for (const concept of matchedConcepts) {
    const syns = SYNONYM_DICTIONARY[concept] || [];
    results.add(normalizeText(concept));
    for (const entry of syns) {
      results.add(normalizeText(entry));
    }
  }

  results.delete(norm);
  return Array.from(results).filter(Boolean);
}

interface WeightedCandidate {
  phrase: string;
  /**
   * Tier weight ensures exact matches on an answer's primary text (1.00) ALWAYS beat
   * curated synonyms (0.96) which ALWAYS beat global dictionary expansions (0.86).
   */
  weight: number;
  tier: 'primary' | 'curated' | 'dictionary';
}

function addSlashVariants(
  rawTerm: string,
  weight: number,
  tier: WeightedCandidate['tier'],
  map: Map<string, WeightedCandidate>
) {
  const norm = normalizeText(rawTerm);
  if (!norm) return;

  const upsert = (phrase: string, w: number, t: WeightedCandidate['tier']) => {
    const clean = phrase.trim();
    if (!clean) return;
    const prev = map.get(clean);
    if (!prev || w > prev.weight) {
      map.set(clean, { phrase: clean, weight: w, tier: t });
    }
  };

  upsert(norm, weight, tier);

  if (norm.includes('/')) {
    const parts = norm
      .split('/')
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) {
      upsert(part, weight, tier);
      const stripped = extractKeyTokens(part).join(' ');
      if (stripped) upsert(stripped, weight * 0.99, tier);
    }

    // Handle prefix + slash: "listen to music/radio" -> "listen to music", "listen to radio"
    const words = norm.split(' ');
    const slashIdx = words.findIndex((w) => w.includes('/'));
    if (slashIdx >= 0) {
      const prefix = words.slice(0, slashIdx).join(' ');
      const suffix = words.slice(slashIdx + 1).join(' ');
      const alts = words[slashIdx].split('/').filter(Boolean);
      for (const alt of alts) {
        const rebuilt = [prefix, alt, suffix].filter(Boolean).join(' ').trim();
        if (rebuilt) upsert(rebuilt, weight, tier);
      }
    }
    upsert(norm.replace(/\//g, ' ').replace(/\s+/g, ' '), weight * 0.98, tier);
  }

  const strippedTokens = extractKeyTokens(norm);
  const stripped = strippedTokens.join(' ');
  const isSingleGenericWord =
    strippedTokens.length === 1 && GENERIC_PARTIAL_WORDS.has(strippedTokens[0]);
  if (stripped && stripped !== norm && !isSingleGenericWord) {
    upsert(stripped, weight * 0.995, tier);
  }
}

/**
 * Builds tiered, weighted candidate phrases for a given SurveyAnswer.
 */
function getAnswerCandidates(answer: SurveyAnswer): WeightedCandidate[] {
  const map = new Map<string, WeightedCandidate>();

  // Tier 1: Primary answer text (weight 1.00)
  addSlashVariants(answer.text, 1.0, 'primary', map);

  // Tier 2: Question-curated synonyms (weight 0.985)
  for (const syn of answer.synonyms ?? []) {
    addSlashVariants(syn, 0.985, 'curated', map);
  }

  // Tier 3: Global tight synonym dictionary expansions (weight 0.88)
  // Built from primary & curated phrases, strictly lower weight so they can NEVER
  // override a literal/curated match on another answer!
  const seedPhrases = Array.from(map.values()).map((c) => c.phrase);
  for (const seed of seedPhrases) {
    for (const expanded of expandWithDictionary(seed)) {
      if (!map.has(expanded)) {
        map.set(expanded, { phrase: expanded, weight: 0.88, tier: 'dictionary' });
      }
    }
  }

  return Array.from(map.values());
}

export interface ValidationResult {
  matched: boolean;
  answer: SurveyAnswer | null;
  similarity: number;
  matchedTerm: string | null;
}

export interface ValidateAnswerOptions {
  /** Minimum similarity threshold from 0 to 1 (defaults to 0.78 for TV-show style close answers) */
  threshold?: number;
}

/**
 * TV-Game-Show style Family Feud answer validator with strict priority tiering:
 *  1. Direct / stemmed match on answer.text (up to 1.00)
 *  2. Direct / stemmed match on answer.synonyms (up to 0.96)
 *  3. Fuzzy typo / compound / multi-word paraphrase match
 *  4. Tight global synonym dictionary match (up to 0.86)
 *
 * Guarantees that typing an actual board answer (e.g. "vacuuming") ALWAYS matches
 * that answer rather than being hijacked by a higher-ranked answer's broad synonym!
 */
export function validateAnswer(
  userGuess: string,
  validAnswers: SurveyAnswer[],
  options: ValidateAnswerOptions = {}
): ValidationResult {
  const threshold = options.threshold ?? 0.78;
  const normalizedGuess = collapseStretchedLetters(normalizeText(userGuess));

  if (!normalizedGuess || normalizedGuess.length < 2 || validAnswers.length === 0) {
    return { matched: false, answer: null, similarity: 0, matchedTerm: null };
  }

  const guessKeyTokens = extractKeyTokens(normalizedGuess);
  const guessStripped = guessKeyTokens.join(' ');
  const guessStemmed = guessKeyTokens.map(stemWord).join(' ');
  const guessCompact = collapseSpaces(normalizedGuess);
  const guessStrippedCompact = collapseSpaces(guessStripped);
  const guessStemmedCompact = collapseSpaces(guessStemmed);

  // Build weighted guess variants: raw/stripped/stemmed at 1.00, global dictionary expansion at 0.88
  const guessVariantMap = new Map<string, number>();
  const addGuessVar = (phrase: string, w: number) => {
    if (!phrase) return;
    const prev = guessVariantMap.get(phrase);
    if (!prev || w > prev) guessVariantMap.set(phrase, w);
  };

  addGuessVar(normalizedGuess, 1.0);
  addGuessVar(guessStripped, 0.995);
  addGuessVar(guessStemmed, 0.99);

  for (const exp of expandWithDictionary(normalizedGuess)) {
    addGuessVar(exp, 0.88);
  }
  if (guessStripped) {
    for (const exp of expandWithDictionary(guessStripped)) {
      addGuessVar(exp, 0.88);
    }
  }

  const guessVariants = Array.from(guessVariantMap.entries());

  let bestAnswer: SurveyAnswer | null = null;
  let bestScore = 0;
  let bestTerm: string | null = null;

  const consider = (score: number, answer: SurveyAnswer, term: string) => {
    if (
      score > bestScore + 0.0001 ||
      (Math.abs(score - bestScore) <= 0.0001 &&
        bestAnswer &&
        answer.rank < bestAnswer.rank)
    ) {
      bestScore = score;
      bestAnswer = answer;
      bestTerm = term;
    }
  };

  for (const answer of validAnswers) {
    const candidates = getAnswerCandidates(answer);

    for (const cand of candidates) {
      const candidate = cand.phrase;
      const candWeight = cand.weight;
      const candTokens = extractKeyTokens(candidate);
      const candStripped = candTokens.join(' ');
      const candStemmed = candTokens.map(stemWord).join(' ');
      const candCompact = collapseSpaces(candidate);
      const candStrippedCompact = collapseSpaces(candStripped);
      const candStemmedCompact = collapseSpaces(candStemmed);

      // 0. Space-insensitive match for multi-word & compound answers
      //    ("icecream" <-> "ice cream", "inbed" <-> "in bed", "mowlawn" <-> "mowing the lawn", "dart board" <-> "dartboard")
      const compactGuessForms: Array<[string, number]> = [
        [guessCompact, 1.0],
        [guessStrippedCompact, 0.995],
        [guessStemmedCompact, 0.99],
      ];
      const compactCandForms: Array<[string, number]> = [
        [candCompact, 1.0],
        [candStrippedCompact, 0.995],
        [candStemmedCompact, 0.99],
      ];
      for (const [gComp, gCompW] of compactGuessForms) {
        if (gComp.length < 3) continue;
        for (const [cComp, cCompW] of compactCandForms) {
          if (cComp.length < 3) continue;
          if (gComp === cComp) {
            consider(candWeight * gCompW * cCompW, answer, candidate);
          } else if (gComp.length >= 4 && cComp.length >= 4) {
            const compactSim = calculateSimilarity(gComp, cComp);
            if (compactSim >= threshold) {
              consider(compactSim * candWeight * gCompW * cCompW * 0.995, answer, candidate);
            }
          }
        }
      }

      for (const [gVar, gWeight] of guessVariants) {
        // Avoid double-hopping dictionary -> dictionary across unrelated concepts
        if (cand.tier === 'dictionary' && gWeight < 0.95) continue;

        const pairWeight = candWeight * gWeight;

        // 1. Direct normalized Damerau-Levenshtein similarity
        const directSim = calculateSimilarity(gVar, candidate) * pairWeight;
        if (directSim > bestScore - 0.001) {
          consider(directSim, answer, candidate);
        }

        // 1b. Space-collapsed variant match (catches synonym/multi-word expansions typed without spaces)
        const gVarCompact = collapseSpaces(gVar);
        if (gVarCompact.length >= 3 && candCompact.length >= 3) {
          if (gVarCompact === candCompact) {
            consider(pairWeight * 0.998, answer, candidate);
          } else if (gVarCompact.length >= 4 && candCompact.length >= 4) {
            const varCompactSim = calculateSimilarity(gVarCompact, candCompact) * pairWeight * 0.992;
            if (varCompactSim > bestScore - 0.001) {
              consider(varCompactSim, answer, candidate);
            }
          }
        }

        // 2. Stemmed phrase similarity ("vacuuming" <-> "vacuum", "batteries" <-> "battery", "yelled" <-> "yell")
        const gTokens = extractKeyTokens(gVar);
        const gStemmed = gTokens.map(stemWord).join(' ');
        if (gStemmed && candStemmed) {
          const stemSim = calculateSimilarity(gStemmed, candStemmed) * pairWeight * 0.995;
          if (stemSim > bestScore - 0.001) {
            consider(stemSim, answer, candidate);
          }
          const gStemComp = collapseSpaces(gStemmed);
          if (gStemComp.length >= 3 && candStemmedCompact.length >= 3) {
            if (gStemComp === candStemmedCompact) {
              consider(pairWeight * 0.995, answer, candidate);
            } else if (gStemComp.length >= 4 && candStemmedCompact.length >= 4) {
              const stemCompSim =
                calculateSimilarity(gStemComp, candStemmedCompact) * pairWeight * 0.99;
              if (stemCompSim > bestScore - 0.001) {
                consider(stemCompSim, answer, candidate);
              }
            }
          }
        }

        // Only run sub-token paraphrase checks against primary & curated candidates (not dictionary hops)
        if (cand.tier === 'dictionary' || gWeight < 0.95) continue;

        // 3. Multi-word guess containing a distinctive single-word answer token
        //    e.g. "checking my phone in traffic" -> "phone", "screaming at drivers" -> "scream"
        if (
          gTokens.length >= 2 &&
          candTokens.length === 1 &&
          candTokens[0].length >= 4 &&
          !GENERIC_PARTIAL_WORDS.has(candTokens[0])
        ) {
          for (const gt of gTokens) {
            if (gt.length < 3 || GENERIC_PARTIAL_WORDS.has(gt)) continue;
            const tokSim = tokensMatchScore(gt, candTokens[0]);
            if (tokSim >= threshold) {
              consider(tokSim * candWeight * 0.92, answer, candidate);
            }
          }
        }

        // 4. Token-level TV-show paraphrase overlap for multi-word answers
        //    e.g. "brushing my teeth" <-> "brush teeth", "kicking my chair" <-> "kick your seat"
        if (gTokens.length >= 1 && candTokens.length >= 2) {
          let matchedCandSum = 0;
          let matchedCandCount = 0;
          let matchedDistinctiveCount = 0;

          for (const ct of candTokens) {
            let bestTok = 0;
            for (const gt of gTokens) {
              const s = tokensMatchScore(gt, ct);
              if (s > bestTok) bestTok = s;
            }
            if (bestTok >= 0.8) {
              matchedCandSum += bestTok;
              matchedCandCount += 1;
              if (!GENERIC_PARTIAL_WORDS.has(ct) && ct.length >= 4) {
                matchedDistinctiveCount += 1;
              }
            }
          }

          if (matchedCandCount === candTokens.length) {
            const avgTok = matchedCandSum / candTokens.length;
            consider(avgTok * candWeight * 0.95, answer, candidate);
          } else if (
            cand.tier === 'primary' &&
            matchedDistinctiveCount >= 1 &&
            matchedCandCount / candTokens.length >= 0.5 &&
            matchedCandCount === gTokens.length
          ) {
            // Concise partial answer matching a distinctive noun on the primary answer text
            const hasStrongDistinctiveHit = gTokens.some((gt) =>
              !GENERIC_PARTIAL_WORDS.has(gt) &&
              candTokens.some(
                (ct) =>
                  !GENERIC_PARTIAL_WORDS.has(ct) &&
                  ct.length >= 5 &&
                  gt.length >= 4 &&
                  tokensMatchScore(gt, ct) >= 0.88
              )
            );
            if (hasStrongDistinctiveHit) {
              consider(0.83 * candWeight, answer, candidate);
            }
          }
        }
      }
    }
  }

  if (bestAnswer && bestScore >= threshold) {
    return {
      matched: true,
      answer: bestAnswer,
      similarity: Number(Math.min(1, bestScore).toFixed(4)),
      matchedTerm: bestTerm,
    };
  }

  return {
    matched: false,
    answer: null,
    similarity: Number(Math.min(1, bestScore).toFixed(4)),
    matchedTerm: null,
  };
}
