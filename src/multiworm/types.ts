import type { TombstoneCosmeticId } from '@/wbr/types/game';

export type MultiWormPhase = 'JOINING' | 'AIMING' | 'FIRING' | 'ROUND_OVER';

export type MultiWormTeamCount = 0 | 2 | 3 | 4;

export interface WormPalette {
  body: string;
  belly: string;
  band: string;
}

export interface MultiWormTeamConfig {
  index: number;
  name: string;
  shortTag: string;
  palette: WormPalette;
  accent: string;
}

export const MULTI_WORM_TEAMS: readonly MultiWormTeamConfig[] = [
  {
    index: 0,
    name: 'Red Team',
    shortTag: 'RED',
    palette: { body: '#ef4444', belly: '#fecaca', band: '#991b1b' },
    accent: '#f87171',
  },
  {
    index: 1,
    name: 'Blue Team',
    shortTag: 'BLU',
    palette: { body: '#38bdf8', belly: '#bae6fd', band: '#075985' },
    accent: '#7dd3fc',
  },
  {
    index: 2,
    name: 'Green Team',
    shortTag: 'GRN',
    palette: { body: '#22c55e', belly: '#bbf7d0', band: '#166534' },
    accent: '#4ade80',
  },
  {
    index: 3,
    name: 'Gold Team',
    shortTag: 'GLD',
    palette: { body: '#f6c915', belly: '#fef08a', band: '#854d0e' },
    accent: '#fde047',
  },
] as const;

export interface RosterLineStyle {
  color: string;
  ink: string;
}

export interface MultiWormSettings {
  sequentialFire: boolean;
  aimCountdown: number;
  explosionRadius: number;
  startingHealth: number;
  explosionDamage: number;
  teamCount: MultiWormTeamCount;
  friendlyFire: boolean;
  terrainVariance: number;
  trajectoryLength: number;
  wormSize: number;
  showTopRoster: boolean;
  showAimPreviews: boolean;
  windEnabled: boolean;
  skyMinesEnabled: boolean;
  selfDamage: boolean;
  keepLastAim: boolean;
  muted: boolean;
}

export interface MultiWormPlayer {
  id: string;
  key: string;
  nickname: string;
  tiktokUsername: string;
  isBot: boolean;
  paletteIndex: number;
  palette: WormPalette;
  teamIndex: number | null;
  tombstoneId: TombstoneCosmeticId;
  avatarUrl: string | null;
  avatarImg: HTMLImageElement | null;
  avatarLoaded: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  hurtFlash: number;
  falling: boolean;
  ragdoll: boolean;
  splashedOut: boolean;
  rot: number;
  vrot: number;
  facing: 1 | -1;
  angle: number;
  displayAngle: number;
  power: number;
  hasAimThisRound: boolean;
  hasJumpedThisRound: boolean;
  hasEverAimed: boolean;
  aimFlash: number;
  recoil: number;
  blinkTimer: number;
  blinkDuration: number;
  bobPhase: number;
  kills: number;
  botAimDelay: number;
  pendingLaunchDelay: number;
  skippedRound: boolean;
  lastCommandAt: number;
  _rosterStyle?: RosterLineStyle;
  _badgeTopY?: number;
}

export interface MultiWormTombstone {
  id: string;
  ownerId: string;
  nickname: string;
  styleId: TombstoneCosmeticId;
  x: number;
  y: number;
  vy: number;
  rot: number;
  falling: boolean;
  submerged: boolean;
  splashTriggered: boolean;
  accentColor: string;
}

export interface MultiWormLandmine {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  settled: boolean;
  disturbed: boolean;
  armed: boolean;
  settleTimer: number;
  pulsePhase: number;
  splashTriggered: boolean;
  submerged: boolean;
}

export interface MultiWormRocket {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerTeam: number | null;
  color: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  age: number;
  trailTimer: number;
  submerged: boolean;
  splashTriggered: boolean;
}

export interface MultiWormParticle {
  type: 'smoke' | 'spark' | 'debris' | 'ring' | 'flash';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  maxR?: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface MultiWormConfetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
}

export interface MultiWormFloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface ChatFeedEntry {
  id: string;
  nickname: string;
  message: string;
  kind: 'join' | 'aim' | 'info' | 'chat';
  timestamp: number;
}

export interface KillFeedEntry {
  id: string;
  text: string;
  color: string;
  timestamp: number;
}

export interface RoundKillEntry {
  type: 'kill' | 'self' | 'water' | 'elim' | 'mine';
  killer: string | null;
  victim: string;
  killerColor: string;
  victimColor: string;
}

export interface BannerState {
  title: string;
  subtitle: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface RoundPopupState {
  round: number;
  kills: RoundKillEntry[];
  aliveCount: number;
  openedAt: number;
}

export interface AimHelpPopupState {
  timer: number;
  maxTimer: number;
}

export interface MultiWormTutorialState {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  title: string;
  command: string;
  subtitle: string;
  accent: string;
  chatDemo: { nickname: string; text: string } | null;
  stepElapsed: number;
}

export interface CraterRecord {
  x: number;
  y: number;
  r: number;
  seed: number;
}

export interface OverlayFxEvent {
  seq: number;
  kind: 'explosion' | 'splash' | 'join' | 'elim_burst' | 'float_text' | 'midair';
  x: number;
  y: number;
  r?: number;
  color?: string;
  text?: string;
  size?: number;
}

export interface MultiWormOverlayPlayer {
  id: string;
  nickname: string;
  isBot: boolean;
  paletteIndex: number;
  teamIndex: number | null;
  tombstoneId: TombstoneCosmeticId;
  avatarUrl: string | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  hurtFlash: number;
  falling: boolean;
  ragdoll: boolean;
  rot: number;
  facing: 1 | -1;
  angle: number;
  displayAngle: number;
  power: number;
  hasAimThisRound: boolean;
  hasEverAimed: boolean;
  aimFlash: number;
  recoil: number;
  kills: number;
  skippedRound: boolean;
  lastCommandAt: number;
}

export interface MultiWormOverlayTombstone {
  id: string;
  nickname: string;
  styleId: TombstoneCosmeticId;
  x: number;
  y: number;
  rot: number;
  submerged: boolean;
  accentColor: string;
}

export interface MultiWormOverlayLandmine {
  id: string;
  x: number;
  y: number;
  rot: number;
  settled: boolean;
  disturbed: boolean;
  armed: boolean;
  submerged: boolean;
}

export interface MultiWormOverlaySnapshot {
  v: 1;
  phase: MultiWormPhase;
  round: number;
  matchNumber: number;
  wind: number;
  aimTimeLeft: number;
  nextRoundTimeLeft?: number;
  preFirePause: number;
  stateTime: number;
  terrainVersion: number;
  terrainSeed: number;
  terrainVariance: number;
  craters: CraterRecord[];
  players: MultiWormOverlayPlayer[];
  tombstones: MultiWormOverlayTombstone[];
  mines: MultiWormOverlayLandmine[];
  rockets: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    submerged?: boolean;
  }>;
  activeSequentialShooterId: string | null;
  winnerId: string | null;
  winningTeamIndex: number | null;
  isDraw: boolean;
  finalTwoRounds: number;
  suddenDeathActive: boolean;
  risingWaterActive: boolean;
  waterY: number;
  targetWaterY: number;
  waterRiseStage: number;
  banner: BannerState | null;
  roundPopup: RoundPopupState | null;
  aimHelpPopup: AimHelpPopupState | null;
  tutorial?: MultiWormTutorialState | null;
  fxEvents: OverlayFxEvent[];
  settings: {
    showTopRoster: boolean;
    showAimPreviews: boolean;
    windEnabled: boolean;
    skyMinesEnabled?: boolean;
    aimCountdown: number;
    trajectoryLength: number;
    wormSize?: number;
    sequentialFire: boolean;
    keepLastAim: boolean;
    startingHealth: number;
    explosionDamage: number;
    teamCount: MultiWormTeamCount;
  };
}

export interface MultiWormHostHudSnapshot {
  phase: MultiWormPhase;
  round: number;
  matchNumber: number;
  matchStarted: boolean;
  wind: number;
  aimTimeLeft: number;
  nextRoundTimeLeft: number;
  aliveCount: number;
  totalCount: number;
  aimedCount: number;
  finalTwoRounds: number;
  suddenDeathActive: boolean;
  risingWaterActive: boolean;
  waterRiseLevel: number;
  activeMineCount: number;
  hasWinner: boolean;
  winnerName: string | null;
  winningTeamIndex: number | null;
  winningTeamName: string | null;
  isDraw: boolean;
  tutorial: MultiWormTutorialState | null;
  settings: MultiWormSettings;
  chatLog: ChatFeedEntry[];
  killFeed: KillFeedEntry[];
}
