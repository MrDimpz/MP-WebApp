export type GameMode = 'tiktok' | 'simulated';
export type ShowFormat = 'full' | 'quick';
export type RoundKind = 'OPEN' | 'BOARD' | 'HEAD_TO_HEAD' | 'FINAL';

export type GamePhase =
  | 'SETUP'
  | 'INTRO_SYNOPSIS'
  | 'GUESSING'
  | 'REVEALING'
  | 'PASS_SUMMARY'
  | 'ELIMINATION'
  | 'H2H_RESULT'
  | 'FINAL_CATEGORY_PICK'
  | 'FINAL_GUESSING'
  | 'FINAL_REVEALING'
  | 'GAME_OVER';

export type PointlessWsStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED';

export interface PointlessAnswer {
  id: string;
  text: string;
  /** 0 = Pointless answer! 1..99 = number of surveyed people who gave it */
  score: number;
  /** Present on BOARD and HEAD_TO_HEAD rounds (e.g. anagram, missing vowels, year clue) */
  clue?: string;
  /** Optional subtitle/context on the board tile */
  clueHint?: string;
  /** Acceptable synonyms, abbreviations, or alternate spellings */
  aliases: string[];
  /** Optional short co-host trivia note */
  fact?: string;
}

export interface PointlessQuestion {
  id: string;
  kind: RoundKind;
  category: string;
  title: string;
  prompt: string;
  /** Displayed above the board: e.g. "We gave 100 people 100 seconds to name..." */
  surveyLine: string;
  /** Co-host desk summary / witty note shown after the round */
  cohostNote: string;
  answers: PointlessAnswer[];
  /** Realistic wrong or plausible guesses bots might make */
  botWrongGuesses?: string[];
}

export interface PassRecord {
  round: number;
  pass: number;
  guess: string;
  matchedText?: string;
  clueText?: string;
  score: number;
  isCorrect: boolean;
  isPointless: boolean;
  isDuplicate?: boolean;
}

export interface Contestant {
  id: string;
  name: string;
  username?: string;
  avatarUrl?: string;
  avatarColor: string;
  isHuman: boolean;
  isBot: boolean;
  isTikTok?: boolean;
  eliminated: boolean;
  eliminatedRound?: number;
  /** Cumulative score in the current round (lowest is best!) */
  roundScore: number;
  /** Total score across the whole show */
  totalScore: number;
  /** Number of 0-point Pointless answers found in this show */
  pointlessCount: number;
  /** Head-to-Head round wins (first to 2 wins the trophy) */
  h2hWins: number;
  /** Submitted guess for the current active pass */
  pendingGuess?: string;
  pendingClueId?: string;
  hasSubmitted: boolean;
  passHistory: PassRecord[];
}

export interface BoardTileState {
  answer: PointlessAnswer;
  revealed: boolean;
  claimedByName?: string;
  claimedByColor?: string;
  missedReveal?: boolean;
}

/** A single player's scored submission shown on the enlarged Pointless Column as it passes their score */
export interface ColumnSweepEntry {
  contestantId: string;
  contestantName: string;
  username?: string;
  avatarUrl?: string;
  avatarColor: string;
  guess: string;
  matchedAnswerText: string | null;
  score: number; // 0..99, or 100 for wrong / duplicate
  isCorrect: boolean;
  isPointless: boolean;
  isDuplicate: boolean;
  revealed: boolean;
  fact?: string;
}

/** Full-screen / full-overlay Pointless Column takeover state (only visible when active) */
export interface ColumnOverlayState {
  active: boolean;
  title: string;
  subtitle: string;
  currentDisplayScore: number;
  targetMinScore: number;
  status: 'counting' | 'holding' | 'pointless' | 'wrong';
  holdSecondsLeft: number | null;
  entries: ColumnSweepEntry[];
  latestRevealedName?: string;
  latestRevealedAnswer?: string;
  latestRevealedScore?: number;
  latestFact?: string;
}

export interface FinalGuessSlot {
  index: 0 | 1 | 2;
  guess: string;
  revealed: boolean;
  matchedAnswerText: string | null;
  score: number | null;
  isCorrect: boolean;
  isPointless: boolean;
  isDuplicate: boolean;
}

export interface GameConfig {
  mode: GameMode;
  format: ShowFormat;
  humanName: string;
  guessTimer: number;
  finalTimer: number;
  startingJackpot: number;
  selectedCategories: string[];
}

export interface HallOfFameEntry {
  key?: string;
  name: string;
  avatarUrl?: string;
  trophies: number;
  pointlessAnswers: number;
  totalJackpotWon: number;
  gamesPlayed: number;
  lastPlayed: number;
}

/** Synced TikTok LIVE Studio Overlay Snapshot (715 × 760 / 1430 × 1520) */
export interface PointlessOverlaySnapshot {
  phase: GamePhase;
  mode: GameMode;
  roundNumber: number;
  roundLabel: string;
  passNumber: number;
  timeLeft: number;
  maxTimer: number;
  jackpot: number;
  jackpotWon: boolean;
  isLiveConnected: boolean;
  liveHandle: string;
  questionKind: RoundKind | null;
  category: string;
  title: string;
  prompt: string;
  surveyLine: string;
  boardTiles: Array<{
    id: string;
    clue: string;
    clueHint?: string;
    text: string;
    score: number;
    revealed: boolean;
    claimedByName?: string;
    claimedByColor?: string;
  }>;
  claimedOpenAnswers: Array<{
    id: string;
    text: string;
    score: number;
    contestantName: string;
    avatarColor: string;
  }>;
  contestants: Array<{
    id: string;
    name: string;
    username?: string;
    avatarUrl?: string;
    avatarColor: string;
    eliminated: boolean;
    eliminatedRound?: number;
    roundScore: number;
    totalScore: number;
    h2hWins: number;
    hasSubmitted: boolean;
    pointlessCount: number;
  }>;
  lastEliminated?: Array<{
    id: string;
    name: string;
    username?: string;
    avatarUrl?: string;
    avatarColor: string;
    roundScore: number;
    totalScore: number;
  }>;
  finalistName: string | null;
  finalSlots: FinalGuessSlot[];
  columnOverlay: ColumnOverlayState | null;
  redXVisible: boolean;
  redXLabel: string;
  synopsisSecondsLeft?: number | null;
  hofTop3: Array<{
    key: string;
    name: string;
    avatarUrl?: string;
    wins: number;
  }>;
}
