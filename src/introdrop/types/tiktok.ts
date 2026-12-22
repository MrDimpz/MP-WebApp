export type TikTokConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface TikTokScoringConfig {
  basePoints: number;
  maxSpeedBonus: number;
  speedWindowSec: number;
  firstPlaceBonus: number;
  secondPlaceBonus: number;
  thirdPlaceBonus: number;
  maxWinnersPerRound: number;
  maskWinningChat: boolean;
}

export interface TikTokRoundWinner {
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  rank: number;
  elapsedMs: number;
  basePoints: number;
  speedBonus: number;
  podiumBonus: number;
  streakBonus: number;
  totalPointsAwarded: number;
  rawComment: string;
}

export interface TikTokViewerStanding {
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  totalPoints: number;
  correctCount: number;
  fastestMs: number | null;
  currentStreak: number;
  bestStreak: number;
  lastWinAt: number;
}

export interface TikTokChatMessage {
  id: string;
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  comment: string;
  displayComment: string;
  timestamp: number;
  source: 'tiktok' | 'local';
  isCorrect: boolean;
  isClose: boolean;
  masked: boolean;
  roundId: string | null;
  pointsAwarded?: number;
  elapsedMs?: number;
  rank?: number;
}

export interface TikTokRoundState {
  roundId: string | null;
  trackId: string | null;
  clipDuration: number;
  isOpen: boolean;
  startedAt: number | null;
  firstCorrectAt: number | null;
  revealedAt: number | null;
  winners: TikTokRoundWinner[];
}

export interface TikTokVoteOption {
  index: number;
  packId: string;
  name: string;
  trackCount: number;
  votes: number;
}

export interface TikTokNextRoundVoteState {
  isOpen: boolean;
  options: TikTokVoteOption[];
  totalVotes: number;
  winnerPackId: string | null;
  winnerPackName: string | null;
}

export interface TikTokRoomSnapshot {
  connectionStatus: TikTokConnectionStatus;
  channelUsername: string;
  roomId: string | null;
  viewerCount: number;
  errorMessage: string | null;
  config: TikTokScoringConfig;
  round: TikTokRoundState;
  vote: TikTokNextRoundVoteState;
  leaderboard: TikTokViewerStanding[];
  chatFeed: TikTokChatMessage[];
}
