/**
 * Music-aware string normalization and Levenshtein fuzzy matching.
 * Handles leading "The", "&" vs "and", remaster/feat parentheticals,
 * diacritics, punctuation, and minor spelling typos.
 */
export function normalizeMusicString(raw: string): string {
  if (!raw) return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s*[\(\[\{][^)\]\}]*[\)\]\}]\s*/g, ' ')
    .replace(
      /\s+[-–—]\s*(remaster|radio edit|single version|album version|mono|stereo|live|deluxe|bonus|anniversary).*$/i,
      ''
    )
    .replace(/\b(feat\.?|ft\.?|featuring)\b.*$/i, '')
    .replace(/[&+]/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/^\s*(the|a)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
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

export function stringSimilarity(a: string, b: string): number {
  const na = normalizeMusicString(a);
  const nb = normalizeMusicString(b);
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

export interface GuessEvaluation {
  isCorrect: boolean;
  matchedPart: 'title' | 'artist_and_title' | 'close' | 'none';
  similarity: number;
}

export function evaluateTypedGuess(
  userGuess: string,
  targetTitle: string,
  targetArtist: string
): GuessEvaluation {
  const cleanGuess = normalizeMusicString(userGuess);
  const cleanTitle = normalizeMusicString(targetTitle);
  const cleanArtist = normalizeMusicString(targetArtist);

  if (!cleanGuess || cleanGuess.length < 2) {
    return { isCorrect: false, matchedPart: 'none', similarity: 0 };
  }

  const titleSim = stringSimilarity(cleanGuess, cleanTitle);
  const combined1 = stringSimilarity(cleanGuess, `${cleanArtist} ${cleanTitle}`);
  const combined2 = stringSimilarity(cleanGuess, `${cleanTitle} ${cleanArtist}`);
  const bestCombined = Math.max(combined1, combined2);

  let splitTitleSim = 0;
  const dashMatch = userGuess.split(/\s+[-–—]\s+|\s+by\s+/i);
  if (dashMatch.length === 2) {
    splitTitleSim = Math.max(
      stringSimilarity(dashMatch[0], cleanTitle),
      stringSimilarity(dashMatch[1], cleanTitle)
    );
  }

  const bestTitleSim = Math.max(titleSim, splitTitleSim);
  const distToTitle = levenshteinDistance(cleanGuess, cleanTitle);
  const shortTitleTolerance = cleanTitle.length >= 4 && cleanTitle.length <= 8 && distToTitle <= 1;
  const medTitleTolerance = cleanTitle.length > 8 && distToTitle <= 2;

  if (bestTitleSim >= 0.78 || shortTitleTolerance || medTitleTolerance) {
    return { isCorrect: true, matchedPart: 'title', similarity: Math.max(bestTitleSim, 0.85) };
  }

  if (bestCombined >= 0.76) {
    return { isCorrect: true, matchedPart: 'artist_and_title', similarity: bestCombined };
  }

  const artistSim = stringSimilarity(cleanGuess, cleanArtist);
  if (artistSim >= 0.8) {
    return { isCorrect: false, matchedPart: 'close', similarity: artistSim };
  }

  const maxSim = Math.max(bestTitleSim, bestCombined);
  if (maxSim >= 0.62) {
    return { isCorrect: false, matchedPart: 'close', similarity: maxSim };
  }

  return { isCorrect: false, matchedPart: 'none', similarity: maxSim };
}
