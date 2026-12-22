export type StorefrontCountry = 'GB' | 'US' | 'CA' | 'AU' | 'DE' | 'FR' | 'JP' | 'SE';

export type MatchStatus = 'pending' | 'searching' | 'matched' | 'low_confidence' | 'not_found';

export type ClipDurationOption = 1 | 2 | 5 | 10 | 15 | 30;

export type CountdownTimerOption = 0 | 10 | 15 | 20 | 30;

export type LiveGuessTimerOption = 0 | 10 | 15 | 20 | 30 | 45 | 60;

export type AutoNextTrackOption = 5 | 8 | 10 | 12 | 15 | 20;

export type VinylShieldMode = 'off' | 'drift' | 'pitch';

export type GameMode = 'host' | 'tiktok_live' | 'player_mc' | 'player_type';

export type AppTab = 'play' | 'builder' | 'scoreboard' | 'settings';

export type LiveTimerPhase = 'idle' | 'playing_intro' | 'counting' | 'paused' | 'ended';

export interface ITunesTrackCandidate {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName: string;
  previewUrl: string;
  artworkUrl100: string;
  artworkUrl600: string;
  releaseYear: string;
  trackTimeMillis?: number;
  confidenceScore: number;
}

export interface QuizTrack {
  id: string;
  rawInput: string;
  queryArtist: string;
  queryTitle: string;
  status: MatchStatus;
  statusNote?: string;
  selectedMatch: ITunesTrackCandidate | null;
  alternatives: ITunesTrackCandidate[];
  /** Cue start offset in seconds within the 30s iTunes preview (0 - 25) */
  startOffset: number;
}

export interface QuizPack {
  id: string;
  name: string;
  description: string;
  coverImage?: string;
  createdAt: string;
  updatedAt: string;
  isStarter?: boolean;
  isAdminPack?: boolean;
  isTemporary?: boolean;
  tracks: QuizTrack[];
}

export interface GameSettings {
  country: StorefrontCountry;
  defaultClipDuration: ClipDurationOption;
  heardleMode: boolean;
  gameMode: GameMode;
  countdownSeconds: CountdownTimerOption;
  liveGuessSeconds: LiveGuessTimerOption;
  fetchDelayMs: number;
  portraitLayout: boolean;
  soundFxEnabled: boolean;
  volume: number;
  nextRoundVotingEnabled: boolean;
  voteDurationSeconds: 15 | 20 | 30 | 45;
  autoModeEnabled: boolean;
  autoNextTrackSeconds: AutoNextTrackOption;
  vinylShieldMode: VinylShieldMode;
}

export interface RoundResult {
  trackId: string;
  trackTitle: string;
  artistName: string;
  artworkUrl: string;
  previewUrl: string;
  startOffset: number;
  outcome: 'correct' | 'missed' | 'skipped' | 'revealed';
  pointsEarned: number;
  clipDurationUsed: number;
  timeTakenMs: number;
  guessText?: string;
  streakAtWin: number;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface IntroDropOverlayWinner {
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  rank: number;
  elapsedMs: number;
  totalPointsAwarded: number;
  winTally?: number;
}

export interface IntroDropOverlayStanding {
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  totalPoints: number;
  correctCount: number;
  currentStreak: number;
  wins?: number;
}

export interface IntroDropOverlayChatItem {
  id: string;
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  displayComment: string;
  isCorrect: boolean;
  isClose: boolean;
  pointsAwarded?: number;
  rank?: number;
}

export interface IntroDropOverlayVoteOption {
  index: number;
  packId: string;
  name: string;
  trackCount?: number;
  votes: number;
}

export interface IntroDropOverlayVoteState {
  isOpen: boolean;
  secondsLeft: number | null;
  totalSeconds: number;
  totalVotes: number;
  pausedForFullClip: boolean;
  winnerPackName?: string | null;
  options: IntroDropOverlayVoteOption[];
}

export interface IntroDropOverlaySetFinale {
  isActive: boolean;
  packName: string;
  tracksPlayed: number;
  secondsLeft: number | null;
  pausedForFullClip: boolean;
  sessionWinner: IntroDropOverlayStanding | null;
  sessionStandings: IntroDropOverlayStanding[];
  overallStandings: IntroDropOverlayStanding[];
}

export interface IntroDropOverlaySnapshot {
  packName: string;
  trackNumber: number;
  totalTracks: number;
  gameMode: GameMode;
  heardleMode?: boolean;
  clipDuration: number;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioProgress: number;
  audioElapsed: number;
  isRevealed: boolean;
  roundOutcome: 'idle' | 'correct' | 'missed' | 'skipped' | 'revealed';
  revealedTitle: string;
  revealedArtist: string;
  revealedAlbum: string;
  revealedYear: string;
  artworkUrl: string;
  liveGuessSeconds: number;
  liveGuessLeft: number | null;
  liveTimerPhase: LiveTimerPhase;
  firstCorrectDelayLeft?: number | null;
  autoModeEnabled?: boolean;
  autoAdvanceLeft?: number | null;
  roundIsOpen: boolean;
  totalCorrectCount?: number;
  roundWinners: IntroDropOverlayWinner[];
  topStandings: IntroDropOverlayStanding[];
  recentChat: IntroDropOverlayChatItem[];
  tiktokStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  channelUsername: string;
  hostScore: number;
  hostStreak: number;
  nextRoundVote?: IntroDropOverlayVoteState | null;
  setFinale?: IntroDropOverlaySetFinale | null;
}
