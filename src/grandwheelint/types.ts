export type GwIntPhase = 'PLAYING' | 'ROUND_WON';

export type WsConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

export type BannerTone = 'neutral' | 'gold' | 'emerald' | 'danger' | 'plum';

export interface ViewerStanding {
  key: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  roundBank: number;
  totalBank: number;
  lettersFound: number;
  roundsWon: number;
  lastActiveAt: number;
}

export interface ChatFeedItem {
  id: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  text: string;
  kind: 'hit' | 'vowel' | 'solve' | 'miss' | 'gift' | 'like' | 'system' | 'vote';
  reward?: number;
  timestamp: number;
}

export interface GwIntVoteEntry {
  letter: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  votedAt: number;
}

export interface GwIntVoteTally {
  letter: string;
  count: number;
  pct: number;
}

export interface GwIntVoteResultPopup {
  id: number;
  letter: string;
  votes: number;
  matches: number;
  reward: number;
  tone: BannerTone;
  headline: string;
  detail: string;
}

export interface GwIntSettings {
  selectedCategory: string;
  voteDurationSec: number;
  letterValue: number;
  autoMode: boolean;
  autoNextDelaySec: number;
  autoNextRound: boolean;
  freeVowelsInChat: boolean;
  roundSolveBonus: number;
  likeGoalForFreeLetter: number;
  roseSingleGoal: number;
  roseCumulativeGoal: number;
}

export interface GwIntSolverEntry {
  username: string;
  nickname: string;
  avatarUrl?: string;
  prize: number;
  totalWins: number;
  solvedAt: number;
}

export interface GwIntWinnerInfo {
  nickname: string;
  username: string;
  avatarUrl?: string;
  phrase: string;
  category: string;
  prize: number;
  totalWins: number;
  isHostReveal?: boolean;
  solvers: GwIntSolverEntry[];
}

export interface GwIntLastActionViewer {
  nickname: string;
  username: string;
  avatarUrl?: string;
  detail: string;
  amount?: number;
  tone: BannerTone;
}

export type GwIntLeaderboardPopupPage = 'session' | 'alltime';

export interface GwIntHofEntry {
  key?: string;
  name: string;
  wins: number;
  avatarUrl?: string;
}

export interface GwIntOverlaySnapshot {
  puzzleSeq?: number;
  category: string;
  phrase: string;
  revealedPositions: string[];
  highlightedPositions: string[];
  guessedLetters: string[];
  phase: GwIntPhase;
  voteTimeRemaining: number;
  voteDurationSec: number;
  timerPaused: boolean;
  totalVotes: number;
  topVotedLetters: GwIntVoteTally[];
  recentVotes: GwIntVoteEntry[];
  voteResultPopup: GwIntVoteResultPopup | null;
  bannerText: string;
  bannerTone: BannerTone;
  lastActionViewer: GwIntLastActionViewer | null;
  winner: GwIntWinnerInfo | null;
  topViewers: Array<{
    key: string;
    username?: string;
    nickname: string;
    avatarUrl?: string;
    roundBank: number;
    totalBank: number;
    roundsWon: number;
    lettersFound?: number;
  }>;
  hofTop3: GwIntHofEntry[];
  hofTop10?: GwIntHofEntry[];
  leaderboardPopupPage?: GwIntLeaderboardPopupPage | null;
  recentFeed: ChatFeedItem[];
  likeProgress: number;
  likeGoal: number;
  roseProgress: number;
  roseSingleGoal: number;
  roseCumulativeGoal: number;
  remainingVowelsCount: number;
  autoMode: boolean;
  autoNextCountdown: number | null;
  freeVowelsInChat: boolean;
  isLiveConnected: boolean;
  liveHandle: string;
  darkMode: boolean;
}
