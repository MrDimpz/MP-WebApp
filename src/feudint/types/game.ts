export type GameMode = 'tiktok' | 'simulated' | 'host';

export type GamePhase =
  | 'SETUP'
  | 'MAIN_ROUND_REMINDER'
  | 'MAIN_GUESSING'
  | 'MAIN_REVEALING'
  | 'MAIN_ROUND_END'
  | 'FINAL_TRANSITION'
  | 'FINAL_GUESSING'
  | 'FINAL_REVEALING'
  | 'FINAL_WINNER_CELEBRATION'
  | 'GAME_OVER';

export type FeudWsStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';
export type FeudLeaderboardPopupPage = 'session' | 'alltime';

export interface SurveyAnswer {
  id: string;
  rank: number;
  text: string;
  points: number;
  synonyms: string[];
}

export interface SurveyQuestion {
  id: string;
  prompt: string;
  category: string;
  type: 'main' | 'final';
  answers: SurveyAnswer[];
  botDecoys: string[];
}

export interface Player {
  id: string;
  username?: string;
  name: string;
  avatarUrl?: string;
  isHuman: boolean;
  isBot: boolean;
  score: number;
  lastRoundDelta: number;
  isFinalist: boolean;
  finalRoundScore: number;
  avatarColor: string;
}

export interface ChatSubmission {
  id: string;
  playerId: string;
  playerName: string;
  avatarUrl?: string;
  isHuman: boolean;
  isFinalist: boolean;
  guess: string;
  timestamp: number;
  phase: 'main' | 'final';
  tryNumber?: 1 | 2 | 3;
  status: 'pending' | 'hit' | 'miss' | 'duplicate';
  matchedAnswerId?: string;
  matchedAnswerText?: string;
  pointsAwarded?: number;
  similarity?: number;
}

export interface TileGuesser {
  id: string;
  name: string;
  username?: string;
  avatarUrl?: string;
  avatarColor?: string;
  isFinalist?: boolean;
}

export interface TileState {
  answer: SurveyAnswer;
  revealed: boolean;
  /** True if revealed at end of Try 3 or Final Round for 0 points */
  missed: boolean;
  /** Players who scored on this tile */
  hitByNames: string[];
  /** Full player profiles (with avatars) who guessed this answer */
  hitByPlayers?: TileGuesser[];
  /** After 5 seconds of full-size answer text, shrink text to top-left and display guesser profile pictures */
  showGuesserAvatars?: boolean;
  /** In Final Round, which side(s) guessed the tile: only finalists, only chat, or both (50/50 split) */
  claimedBySide?: 'finalists' | 'chat' | 'both';
}

export interface GameConfig {
  threshold: number;
  guessTimer: number;
  finalTimer: number;
  mode: GameMode;
  humanName: string;
  selectedCategories?: string[];
}

export interface FeudHofEntry {
  key?: string;
  name: string;
  wins: number;
  avatarUrl?: string;
}

export interface FinalWinnerCelebrationData {
  championId: string;
  championName: string;
  championUsername?: string;
  championAvatarUrl?: string;
  championAvatarColor?: string;
  championScore: number;
  championFinalScore: number;
  finalistsRoundScore: number;
  chatRoundScore: number;
  duelHeadline: string;
  secondsLeft: number;
}

export interface FeudOverlaySnapshot {
  phase: GamePhase;
  mode: GameMode;
  roundNumber: number;
  tryNumber: 1 | 2 | 3;
  strikesCount: number;
  redXOverlay: 1 | 2 | 3 | null;
  roundReminderCountdown?: number | null;
  timeLeft: number;
  maxTimer: number;
  threshold: number;
  prompt: string;
  category: string;
  roundBannerNote: string | null;
  tiles: TileState[];
  finalistsRoundScore: number;
  chatRoundScore: number;
  topPlayers: Array<{
    id: string;
    username?: string;
    name: string;
    avatarUrl?: string;
    score: number;
    lastRoundDelta: number;
    isFinalist: boolean;
    finalRoundScore: number;
  }>;
  hofTop10: FeudHofEntry[];
  leaderboardPopupPage: FeudLeaderboardPopupPage | null;
  roundScoreboardTitle?: string | null;
  winnerCelebration?: FinalWinnerCelebrationData | null;
  recentSubmissions: Array<{
    id: string;
    playerName: string;
    avatarUrl?: string;
    guess: string;
    status: ChatSubmission['status'];
    matchedAnswerText?: string;
    pointsAwarded?: number;
  }>;
  isLiveConnected: boolean;
  liveHandle: string;
  darkMode: boolean;
  autoPlay?: boolean;
  autoAdvanceCountdown?: number | null;
  autoAdvanceNote?: string | null;
}
