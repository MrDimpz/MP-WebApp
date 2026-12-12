import { SECTORS, VOCAB_BANK, type SectorInfo, type VocabEntry } from '../../mpcolossal/data/wordBank';
import { EXPANDED_VOCAB_BANK } from '../../mpcolossal/data/expandedWordBank';
import {
  COLOSSAL2_EXTRA_SECTORS,
  COLOSSAL2_EXTRA_VOCAB,
  CRYPTIC_CLUE_UPGRADES,
} from '../../mpcolossal/data/colossal2WordBank';
import {
  COLOSSAL2_POP_CULTURE_SECTORS,
  POP_CULTURE_EXPANSION_VOCAB,
} from '../../mpcolossal/data/popCultureExpansionBank';
import type {
  CellData,
  CrosswordPuzzle,
  Direction,
  PlacedWord,
  QuestData,
} from '../../mpcolossal/utils/crosswordGenerator';
import {
  formatAnswerEnumeration,
  replaceTrailingEnumeration,
} from '../../lib/crossword-enumeration';

export type CollabEditionId = 'v1' | 'v2';

// Edition 1 (Original Atlas) — DO NOT alter dimensions or seed so existing saved cells match 1:1
export const COLLAB_GRID_SIZE = 210; // 6x6 = 36 sectors of 35x35 cells (4,535 strictly unique clues)
export const COLLAB_SECTORS_PER_SIDE = 6;
export const COLLAB_SECTOR_COUNT = COLLAB_SECTORS_PER_SIDE * COLLAB_SECTORS_PER_SIDE; // 36

// Edition 2 (All New, Bigger & Better) — ~10,000 brand-new strictly unique clues, zero overlap with Edition 1
export const COLLAB_V2_GRID_SIZE = 344; // 8x8 = 64 sectors of 43x43 cells (~10,174 strictly unique new clues)
export const COLLAB_V2_SECTORS_PER_SIDE = 8;
export const COLLAB_V2_SECTOR_COUNT = COLLAB_V2_SECTORS_PER_SIDE * COLLAB_V2_SECTORS_PER_SIDE; // 64

export interface CollabCrosswordPuzzle extends CrosswordPuzzle {
  edition: CollabEditionId;
  sectorsPerSide: number;
  popCultureCount: number;
  crypticCount: number;
  otherCount: number;
}

// Deterministic Mulberry32 PRNG so every connected player builds the exact same grid
function createRng(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POP_CULTURE_CATEGORY_RE =
  /pop culture|music|movie|film|cinema|tv|television|book|comic|manga|game|gaming|arcade|celebrity|icon|chart|hit|song|album|band|artist|actor|actress|director|series|show|anime|soundtrack|broadway|streaming|media|entertainment|franchise|hero|superhero|novel|author|fantasy|sci-fi/i;

export function isPopCultureCategory(category: string): boolean {
  return POP_CULTURE_CATEGORY_RE.test(category);
}

interface TaggedVocabEntry extends VocabEntry {
  isPopCulture: boolean;
}

function buildCollabSectors(edition: CollabEditionId): SectorInfo[] {
  if (edition === 'v2') {
    // Combine all 15 Pop Culture + all 25 Classic + all 24 Colossal2 sectors = 64 distinct themed districts
    const rawList: SectorInfo[] = [
      ...COLOSSAL2_POP_CULTURE_SECTORS,
      ...SECTORS,
      ...COLOSSAL2_EXTRA_SECTORS,
    ].slice(0, COLLAB_V2_SECTOR_COUNT);

    return rawList.map((sec, idx) => ({
      ...sec,
      id: idx,
      name: `${idx + 1}. ${sec.name.replace(/^\d+\.\s*/, '')}`,
    }));
  }

  // Edition 1: 15 Pop Culture sectors + 21 classic & colossal2 sectors for 36 vibrant districts
  const rawList: SectorInfo[] = [
    ...COLOSSAL2_POP_CULTURE_SECTORS,
    ...SECTORS.slice(0, 15),
    ...COLOSSAL2_EXTRA_SECTORS.slice(0, 6),
  ].slice(0, COLLAB_SECTOR_COUNT);

  return rawList.map((sec, idx) => ({
    ...sec,
    id: idx,
    name: `${idx + 1}. ${sec.name.replace(/^\d+\.\s*/, '')}`,
  }));
}

function buildCollabClue(
  entry: TaggedVocabEntry,
  clueNumber: number,
  direction: Direction
): { clue: string; isCryptic: boolean } {
  const enumStr = formatAnswerEnumeration(entry.word, { category: entry.category });
  const stdClue = entry.standardClue.trim();

  if (entry.crypticClue) {
    // Strongly prioritize cryptic clues (~84% of cryptic-capable words render as cryptic)
    const dirSalt = direction === 'down' ? 19 : 5;
    const hash = (clueNumber * 37 + dirSalt + entry.word.charCodeAt(0) * 11) % 100;
    if (hash < 84) {
      return {
        clue: replaceTrailingEnumeration(entry.crypticClue.trim(), enumStr),
        isCryptic: true,
      };
    }
  }

  return {
    clue: `${stdClue} (${enumStr})`,
    isCryptic: false,
  };
}

function assembleUnifiedVocab(excludedWords?: ReadonlySet<string>): TaggedVocabEntry[] {
  const entryByWord = new Map<string, TaggedVocabEntry>();

  const ingest = (list: VocabEntry[], forcePopCulture: boolean) => {
    for (const raw of list) {
      const clean = raw.word.toUpperCase().replace(/[^A-Z]/g, '');
      if (clean.length < 3 || clean.length > 15) continue;
      if (excludedWords && excludedWords.has(clean)) continue;
      const upgradedCryptic = raw.crypticClue || CRYPTIC_CLUE_UPGRADES[clean];
      const existing = entryByWord.get(clean);
      const popFlag = forcePopCulture || isPopCultureCategory(raw.category);

      if (!existing) {
        entryByWord.set(clean, {
          word: clean,
          standardClue: raw.standardClue,
          crypticClue: upgradedCryptic,
          category: raw.category,
          isPopCulture: popFlag,
        });
      } else {
        if (forcePopCulture && !existing.isPopCulture) {
          entryByWord.set(clean, {
            word: clean,
            standardClue: raw.standardClue,
            crypticClue: upgradedCryptic || existing.crypticClue,
            category: raw.category,
            isPopCulture: true,
          });
        } else if (!existing.crypticClue && upgradedCryptic) {
          existing.crypticClue = upgradedCryptic;
        }
      }
    }
  };

  // Ingest Pop Culture first so its rich clues lead, then all general/cryptic banks
  ingest(POP_CULTURE_EXPANSION_VOCAB, true);
  ingest(VOCAB_BANK, false);
  ingest(EXPANDED_VOCAB_BANK, false);
  ingest(COLOSSAL2_EXTRA_VOCAB, false);

  return Array.from(entryByWord.values());
}

const CACHED_COLLAB_PUZZLES: Partial<Record<CollabEditionId, CollabCrosswordPuzzle>> = {};

interface BuildEngineConfig {
  edition: CollabEditionId;
  size: number;
  sectorsPerSide: number;
  sectorCount: number;
  seed: number;
  frontierMaxChecks: number;
  sweepMaxChecks: number;
  compactEveryCommits: number;
  excludedWords?: ReadonlySet<string>;
}

function buildCollabPuzzleInternal(cfg: BuildEngineConfig): CollabCrosswordPuzzle {
  const {
    edition,
    size,
    sectorsPerSide,
    sectorCount,
    seed,
    frontierMaxChecks,
    sweepMaxChecks,
    compactEveryCommits,
    excludedWords,
  } = cfg;
  const sectorSpan = size / sectorsPerSide;
  const rng = createRng(seed);

  // 1. Assemble unified strictly-unique vocabulary with Pop Culture & Cryptic upgrades
  const allEntries = assembleUnifiedVocab(excludedWords);

  // Deterministic Fisher-Yates shuffle within priority tiers so Pop Culture & Cryptic are
  // densely interleaved at the top of every letter index, followed by a balanced mix of others
  const shuffleTier = (arr: TaggedVocabEntry[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };

  const popAndCryptic = allEntries.filter((e) => e.isPopCulture && !!e.crypticClue);
  const popOnly = allEntries.filter((e) => e.isPopCulture && !e.crypticClue);
  const crypticOnly = allEntries.filter((e) => !e.isPopCulture && !!e.crypticClue);
  const otherEntries = allEntries.filter((e) => !e.isPopCulture && !e.crypticClue);

  shuffleTier(popAndCryptic);
  shuffleTier(popOnly);
  shuffleTier(crypticOnly);
  shuffleTier(otherEntries);

  // Interleave in a 70/30 Pop-Culture+Cryptic vs Other cadence so every sector has
  // strong Pop Culture & Cryptic representation plus a lively mix of general topics
  const priorityPool: TaggedVocabEntry[] = [...popAndCryptic];
  const maxMix = Math.max(popOnly.length, crypticOnly.length);
  for (let i = 0; i < maxMix; i++) {
    if (i < popOnly.length) priorityPool.push(popOnly[i]);
    if (i < crypticOnly.length) priorityPool.push(crypticOnly[i]);
  }

  const orderedVocab: TaggedVocabEntry[] = [];
  let pIdx = 0;
  let oIdx = 0;
  while (pIdx < priorityPool.length || oIdx < otherEntries.length) {
    for (let k = 0; k < 3 && pIdx < priorityPool.length; k++) {
      orderedVocab.push(priorityPool[pIdx++]);
    }
    if (oIdx < otherEntries.length) {
      orderedVocab.push(otherEntries[oIdx++]);
    }
  }

  // Index candidate placements by character
  const wordsByChar: Record<string, Array<{ entry: TaggedVocabEntry; charIdx: number }>> = {};
  for (let chCode = 65; chCode <= 90; chCode++) {
    wordsByChar[String.fromCharCode(chCode)] = [];
  }
  for (const entry of orderedVocab) {
    for (let i = 0; i < entry.word.length; i++) {
      wordsByChar[entry.word[i]].push({ entry, charIdx: i });
    }
  }

  // 2. Grid state (template derived from REALLY Colossal)
  const charGrid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const hasAcross: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const hasDown: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const acrossWordAt: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const downWordAt: string[][] = Array.from({ length: size }, () => Array(size).fill(''));

  const usedWords = new Set<string>();
  const placements: Array<{
    entry: TaggedVocabEntry;
    row: number;
    col: number;
    direction: Direction;
  }> = [];
  const frontier: Array<{ r: number; c: number }> = [];

  function compactCandidateIndex() {
    for (let chCode = 65; chCode <= 90; chCode++) {
      const ch = String.fromCharCode(chCode);
      wordsByChar[ch] = wordsByChar[ch].filter((item) => !usedWords.has(item.entry.word));
    }
  }

  function canPlaceWord(
    word: string,
    row: number,
    col: number,
    direction: Direction,
    requireIntersection: boolean
  ): number {
    if (usedWords.has(word)) return -1;

    const len = word.length;
    const dr = direction === 'down' ? 1 : 0;
    const dc = direction === 'across' ? 1 : 0;

    if (row < 1 || col < 1) return -1;
    const endR = row + dr * (len - 1);
    const endC = col + dc * (len - 1);
    if (endR >= size - 1 || endC >= size - 1) return -1;

    // Must have blank before start and after end
    if (charGrid[row - dr][col - dc] !== '') return -1;
    if (charGrid[row + dr * len][col + dc * len] !== '') return -1;

    let intersections = 0;
    for (let i = 0; i < len; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const existing = charGrid[r][c];

      if (existing !== '') {
        if (existing !== word[i]) return -1;
        if (direction === 'across' && hasAcross[r][c]) return -1;
        if (direction === 'down' && hasDown[r][c]) return -1;
        if (direction === 'across' && downWordAt[r][c] === word) return -1;
        if (direction === 'down' && acrossWordAt[r][c] === word) return -1;
        intersections++;
      } else {
        if (direction === 'across') {
          if (charGrid[r - 1][c] !== '' || charGrid[r + 1][c] !== '') return -1;
        } else {
          if (charGrid[r][c - 1] !== '' || charGrid[r][c + 1] !== '') return -1;
        }
      }
    }

    if (requireIntersection && intersections === 0) return -1;
    return intersections;
  }

  let commitsSinceCompact = 0;

  function commitWord(entry: TaggedVocabEntry, row: number, col: number, direction: Direction) {
    const word = entry.word;
    const dr = direction === 'down' ? 1 : 0;
    const dc = direction === 'across' ? 1 : 0;

    for (let i = 0; i < word.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      charGrid[r][c] = word[i];
      if (direction === 'across') {
        hasAcross[r][c] = true;
        acrossWordAt[r][c] = word;
      } else {
        hasDown[r][c] = true;
        downWordAt[r][c] = word;
      }
      frontier.push({ r, c });
    }

    usedWords.add(word);
    placements.push({ entry, row, col, direction });

    if (compactEveryCommits > 0 && ++commitsSinceCompact >= compactEveryCommits) {
      compactCandidateIndex();
      commitsSinceCompact = 0;
    }
  }

  function pickBestCandidate(
    r: number,
    c: number,
    targetDir: Direction,
    startOffset: number,
    maxChecks: number
  ) {
    const ch = charGrid[r][c];
    const candidates = wordsByChar[ch];
    if (!candidates || candidates.length === 0) return null;

    let best: { entry: TaggedVocabEntry; startR: number; startC: number; score: number } | null =
      null;
    const total = candidates.length;
    const step = Math.max(1, Math.floor(total / Math.min(total, maxChecks * 2)));
    let checkedUnused = 0;

    for (let s = 0; s < total && checkedUnused < maxChecks; s++) {
      const cand = candidates[(startOffset + s * step) % total];
      if (usedWords.has(cand.entry.word)) continue;
      checkedUnused++;

      const startR = targetDir === 'down' ? r - cand.charIdx : r;
      const startC = targetDir === 'across' ? c - cand.charIdx : c;
      const intersections = canPlaceWord(cand.entry.word, startR, startC, targetDir, true);
      if (intersections > 0) {
        const lenBonus = cand.entry.word.length <= 8 ? cand.entry.word.length * 2 : 12;
        const popBonus = cand.entry.isPopCulture ? 24 : 0;
        const crypticBonus = cand.entry.crypticClue ? 22 : 0;
        const score = intersections * 30 + lenBonus + popBonus + crypticBonus;
        if (!best || score > best.score) {
          best = { entry: cand.entry, startR, startC, score };
          if (intersections >= 2 && (cand.entry.isPopCulture || cand.entry.crypticClue)) {
            break;
          }
        }
      }
    }

    return best;
  }

  function expandFrontier(startHead: number): number {
    let head = startHead;
    while (head < frontier.length) {
      const remaining = frontier.length - head;
      if (remaining > 1) {
        const pick = head + Math.floor(rng() * Math.min(remaining, 28));
        const tmp = frontier[head];
        frontier[head] = frontier[pick];
        frontier[pick] = tmp;
      }

      const { r, c } = frontier[head++];
      const ch = charGrid[r][c];
      if (!ch) continue;
      const needAcross = !hasAcross[r][c];
      const needDown = !hasDown[r][c];
      if (!needAcross && !needDown) continue;

      const targetDir: Direction = needAcross ? 'across' : 'down';
      const candidates = wordsByChar[ch];
      if (!candidates || candidates.length === 0) continue;

      // Bias starting offset toward the front of the priority-interleaved list
      const priorityWindow = Math.max(1, Math.floor(candidates.length * 0.65));
      const startOffset =
        rng() < 0.72
          ? Math.floor(rng() * priorityWindow)
          : Math.floor(rng() * candidates.length);

      const best = pickBestCandidate(r, c, targetDir, startOffset, frontierMaxChecks);
      if (best) {
        commitWord(best.entry, best.startR, best.startC, targetDir);
      }
    }
    return head;
  }

  // Step 3: Seed the center of the board with a strong Pop Culture / Cryptic anchor
  const centerSeed =
    orderedVocab.find(
      (e) => e.isPopCulture && e.word.length >= 9 && e.word.length <= 13
    ) || orderedVocab[0];
  const centerR = Math.floor(size / 2);
  const centerC = Math.floor(size / 2 - centerSeed.word.length / 2);
  commitWord(centerSeed, centerR, centerC, 'across');

  let frontierHead = expandFrontier(0);
  if (compactEveryCommits > 0) {
    compactCandidateIndex();
    commitsSinceCompact = 0;
  }

  // Step 4: Density sweeps to fill every sector cleanly without creating disconnected islands
  for (let pass = 0; pass < 3; pass++) {
    let added = 0;
    for (let r = 1; r < size - 1; r++) {
      for (let c = 1; c < size - 1; c++) {
        const ch = charGrid[r][c];
        if (!ch) continue;
        const needAcross = !hasAcross[r][c];
        const needDown = !hasDown[r][c];
        if (!needAcross && !needDown) continue;

        const targetDir: Direction = needAcross ? 'across' : 'down';
        const candidates = wordsByChar[ch];
        if (!candidates || candidates.length === 0) continue;

        const startOffset = (r * 41 + c * 23 + pass * 137) % candidates.length;
        const best = pickBestCandidate(r, c, targetDir, startOffset, sweepMaxChecks);
        if (best) {
          commitWord(best.entry, best.startR, best.startC, targetDir);
          added++;
        }
      }
    }
    if (compactEveryCommits > 0) {
      compactCandidateIndex();
      commitsSinceCompact = 0;
    }
    frontierHead = expandFrontier(frontierHead);
    if (added === 0) break;
  }

  // Step 5: Canonical numbering & CellData matrix
  const acrossStart = new Map<string, (typeof placements)[0]>();
  const downStart = new Map<string, (typeof placements)[0]>();
  for (const p of placements) {
    const key = `${p.row},${p.col}`;
    if (p.direction === 'across') acrossStart.set(key, p);
    else downStart.set(key, p);
  }

  const cells: CellData[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const sRow = Math.min(sectorsPerSide - 1, Math.floor(r / sectorSpan));
      const sCol = Math.min(sectorsPerSide - 1, Math.floor(c / sectorSpan));
      return {
        row: r,
        col: c,
        solution: charGrid[r][c],
        sectorId: sRow * sectorsPerSide + sCol,
      };
    })
  );

  const words: PlacedWord[] = [];
  const wordMap: Record<string, PlacedWord> = {};
  let clueNumber = 1;
  let totalWhiteCells = 0;
  let popCultureCount = 0;
  let crypticCount = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (charGrid[r][c] !== '') {
        totalWhiteCells++;
      }
      const key = `${r},${c}`;
      const aP = acrossStart.get(key);
      const dP = downStart.get(key);
      if (!aP && !dP) continue;

      const num = clueNumber++;
      cells[r][c].number = num;

      if (aP) {
        const wStr = aP.entry.word;
        const { clue, isCryptic } = buildCollabClue(aP.entry, num, 'across');
        const id = `${num}-across`;
        const placed: PlacedWord = {
          id,
          number: num,
          word: wStr,
          direction: 'across',
          row: r,
          col: c,
          length: wStr.length,
          clue,
          crypticClue: aP.entry.crypticClue,
          isCryptic,
          category: aP.entry.category,
          sectorId: cells[r][c].sectorId,
        };
        words.push(placed);
        wordMap[id] = placed;
        if (aP.entry.isPopCulture) popCultureCount++;
        if (isCryptic) crypticCount++;
        for (let i = 0; i < wStr.length; i++) {
          cells[r][c + i].acrossWordId = id;
        }
      }

      if (dP) {
        const wStr = dP.entry.word;
        const { clue, isCryptic } = buildCollabClue(dP.entry, num, 'down');
        const id = `${num}-down`;
        const placed: PlacedWord = {
          id,
          number: num,
          word: wStr,
          direction: 'down',
          row: r,
          col: c,
          length: wStr.length,
          clue,
          crypticClue: dP.entry.crypticClue,
          isCryptic,
          category: dP.entry.category,
          sectorId: cells[r][c].sectorId,
        };
        words.push(placed);
        wordMap[id] = placed;
        if (dP.entry.isPopCulture) popCultureCount++;
        if (isCryptic) crypticCount++;
        for (let i = 0; i < wStr.length; i++) {
          cells[r + i][c].downWordId = id;
        }
      }
    }
  }

  // Step 6: Build Sectors & Community Quests
  const sectors = buildCollabSectors(edition);
  const quests: QuestData[] = [];
  for (let sId = 0; sId < sectorCount; sId++) {
    const sectorWords = words.filter((w) => w.sectorId === sId && w.length >= 6);
    const stepCount = Math.min(8, Math.max(5, Math.floor(sectorWords.length / 8)));
    const chosenWords: string[] = [];

    if (sectorWords.length > 0) {
      const stride = Math.max(1, Math.floor(sectorWords.length / stepCount));
      for (let i = 0; i < stepCount && i * stride < sectorWords.length; i++) {
        const w = sectorWords[i * stride];
        w.questId = sId;
        w.questStep = i + 1;
        chosenWords.push(w.id);

        const dr = w.direction === 'down' ? 1 : 0;
        const dc = w.direction === 'across' ? 1 : 0;
        for (let k = 0; k < w.length; k++) {
          cells[w.row + dr * k][w.col + dc * k].isQuestCell = true;
        }
      }
    }

    const sInfo = sectors[sId];
    quests.push({
      id: sId,
      sectorId: sId,
      title: sInfo.questTitle,
      subtitle: sInfo.name,
      description: sInfo.questDescription,
      wordIds: chosenWords,
    });
  }

  const otherCount = words.filter(
    (w) => !w.isCryptic && !isPopCultureCategory(w.category)
  ).length;

  return {
    edition,
    scale: 'colossal2',
    size,
    rows: size,
    cols: size,
    sectorsPerSide,
    cells,
    words,
    wordMap,
    quests,
    sectors,
    totalWhiteCells,
    mainWordCount: words.length,
    popCultureCount,
    crypticCount,
    otherCount,
  };
}

/**
 * Generates a deterministic collaborative crossword:
 * - `'v1'`: The original 210×210 (36-sector, 4,535-clue) atlas — strictly preserved bit-for-bit.
 * - `'v2'`: The all-new 344×344 (64-sector, ~10,174-clue) atlas built exclusively from unused words
 *           (zero overlap with Edition 1) following all of the exact same crossword rules.
 */
export function generateCollabCrossword(edition: CollabEditionId = 'v1'): CollabCrosswordPuzzle {
  const cached = CACHED_COLLAB_PUZZLES[edition];
  if (cached) {
    return cached;
  }

  if (edition === 'v1') {
    const v1 = buildCollabPuzzleInternal({
      edition: 'v1',
      size: COLLAB_GRID_SIZE,
      sectorsPerSide: COLLAB_SECTORS_PER_SIDE,
      sectorCount: COLLAB_SECTOR_COUNT,
      seed: 20264507,
      frontierMaxChecks: 64,
      sweepMaxChecks: 44,
      compactEveryCommits: 0, // Must stay 0 to preserve exact Edition 1 RNG & cell coordinates
    });
    CACHED_COLLAB_PUZZLES.v1 = v1;
    return v1;
  }

  // Ensure Edition 1 is generated first so Edition 2 strictly excludes every word used in Edition 1
  const v1 = generateCollabCrossword('v1');
  const v1Words = new Set<string>(v1.words.map((w) => w.word));

  const v2 = buildCollabPuzzleInternal({
    edition: 'v2',
    size: COLLAB_V2_GRID_SIZE,
    sectorsPerSide: COLLAB_V2_SECTORS_PER_SIDE,
    sectorCount: COLLAB_V2_SECTOR_COUNT,
    seed: 202610007,
    frontierMaxChecks: 48,
    sweepMaxChecks: 40,
    compactEveryCommits: 1200,
    excludedWords: v1Words,
  });
  CACHED_COLLAB_PUZZLES.v2 = v2;
  return v2;
}
