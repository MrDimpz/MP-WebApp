export type BoardSize = 16 | 36;
export type TileMode = 'symbols' | 'numbers';
export type GamePhase = 'LOBBY' | 'PLAYING' | 'PAUSED' | 'ROUND_COMPLETE';
export type ChatSource = 'tiktok' | 'web' | 'bot' | 'system';

export interface TileState {
  id: string;
  coord: string;
  row: number;
  col: number;
  pairId: number;
  status: 'hidden' | 'flipped' | 'matched';
  /** Stores the matching player's nickname (displayName) */
  matchedBy?: string;
  matchedByHandle?: string;
  matchedByAvatar?: string;
  flippedBy?: string;
}

export interface QueuedGuess {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  coordA: string;
  coordB: string;
  source: Exclude<ChatSource, 'system'>;
  timestamp: number;
}

export interface ActiveTurn {
  username: string;
  displayName: string;
  avatar?: string;
  coordA: string;
  coordB: string;
  outcome: 'revealing' | 'match' | 'mismatch';
  pointsAwarded?: number;
  streak?: number;
  startedAt: number;
  resolvesAt: number;
}

export interface PlayerScore {
  username: string;
  displayName: string;
  avatar?: string;
  score: number;
  matches: number;
  attempts: number;
  streak: number;
  bestStreak: number;
  lastActiveAt: number;
}

export interface ChatFeedItem {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  message: string;
  source: ChatSource;
  kind: 'chat' | 'guess_queued' | 'match' | 'mismatch' | 'command' | 'system';
  coords?: [string, string];
  points?: number;
  timestamp: number;
}

export interface HostSettings {
  boardSize: BoardSize;
  tileMode: TileMode;
  revealDurationMs: number;
  playerCooldownMs: number;
  autoNextRound: boolean;
  autoNextRoundSec: number;
}

export interface FlipGridOverlaySnapshot {
  roundNumber: number;
  phase: GamePhase;
  boardSize: BoardSize;
  tileMode: TileMode;
  tiles: TileState[];
  totalPairs: number;
  matchedPairs: number;
  activeTurn: ActiveTurn | null;
  peeking: boolean;
  queueCount: number;
  nextInQueue: Array<{
    username: string;
    displayName: string;
    avatar?: string;
    coordA: string;
    coordB: string;
  }>;
  roundLeaderboard: Array<{
    username: string;
    displayName: string;
    avatar?: string;
    score: number;
    matches: number;
    attempts?: number;
    streak: number;
    bestStreak?: number;
  }>;
  nextRoundAt: number | null;
  isLiveConnected: boolean;
  streamerHandle: string;
  updatedAt: number;
}

export type SoundCue = 'flip' | 'match' | 'streak' | 'mismatch' | 'victory';

export type SoloFlipMode = 'classic' | 'daily' | 'blitz';
