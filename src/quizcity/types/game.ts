export type GamePhase =
  | 'LOBBY'
  | 'QUESTION'
  | 'REVEAL'
  | 'LEADERBOARD'
  | 'CITY_COMPLETE';

export type BroadcastMode = '16:9' | '9:16' | 'chroma';

export type ChromaBackdrop = 'checker' | 'green';

export type CityThemeId =
  | 'blueprint-cream'
  | 'cyberpunk-neon'
  | 'medieval-stone'
  | 'space-colony';

export type QuizCategory =
  | 'Geography'
  | 'Pop Culture'
  | 'Science'
  | 'History'
  | 'Word Puzzles';

export interface Question {
  id: string;
  category: QuizCategory;
  prompt: string;
  choices: [string, string, string, string];
  answerIndex: number; // 0..3
  acceptedAnswers: string[];
  funFact?: string;
  isCustom?: boolean;
}

export interface PlayerPlot {
  plotIndex: number;
  row: number;
  col: number;
  username: string;
  avatarInitial: string;
  colorHex: string;
  accentHex: string;
  pieces: number; // Total pieces earned (drives building levels 1..8+)
  goldenPieces: number; // Count of fastest-answer golden bonuses
  fastestAnswerMs: number | null;
  correctStreak: number;
  lastUpdatedAt: number;
  isHuman?: boolean;
  isBot?: boolean;
}

export interface RoundSubmission {
  username: string;
  answerText: string;
  isCorrect: boolean;
  elapsedMs: number;
  isHuman?: boolean;
}

export interface RoundWinner {
  username: string;
  plotIndex: number;
  elapsedMs: number;
  isFastest: boolean;
  newLevel: number;
  colorHex: string;
}

export interface ChatMessage {
  id: string;
  username: string;
  colorHex: string;
  text: string;
  timestamp: number;
  status?: 'pending' | 'correct' | 'fastest' | 'wrong' | 'system';
  isHuman?: boolean;
}

export interface PieceDropCommand {
  id: string;
  plotIndex: number;
  newPieces: number;
  isGolden: boolean;
  colorHex: string;
  accentHex: string;
  delayMs: number;
}

export interface ProjectedLabel {
  plotIndex: number;
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

export interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
}
