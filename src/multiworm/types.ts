export type MultiWormPhase = 'JOINING' | 'AIMING' | 'FIRING' | 'ROUND_OVER';

export interface WormPalette {
  body: string;
  belly: string;
  band: string;
}

export interface RosterLineStyle {
  color: string;
  ink: string;
}

export interface MultiWormPlayer {
  id: string;
  key: string;
  nickname: string;
  tiktokUsername: string;
  isBot: boolean;
  paletteIndex: number;
  palette: WormPalette;
  avatarUrl: string | null;
  avatarImg: HTMLImageElement | null;
  avatarLoaded: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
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

export interface MultiWormRocket {
  id: string;
  ownerId: string;
  ownerName: string;
  color: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  age: number;
  trailTimer: number;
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
  gravity: number;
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

export interface RoundKillEntry {
  type: 'kill' | 'self' | 'water' | 'elim';
  killer: string | null;
  victim: string;
  killerColor: string;
  victimColor: string;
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

export interface BannerState {
  title: string;
  subtitle: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface ChatFeedEntry {
  id: string;
  nickname: string;
  message: string;
  kind: 'chat' | 'join' | 'aim' | 'info';
  timestamp: number;
}

export interface KillFeedEntry {
  id: string;
  text: string;
  color: string;
  timestamp: number;
}

export interface CraterRecord {
  x: number;
  y: number;
  r: number;
  seed: number;
}

export interface MultiWormSettings {
  sequentialFire: boolean;
  aimCountdown: number;
  explosionRadius: number;
  terrainVariance: number;
  trajectoryLength: number;
  showTopRoster: boolean;
  showAimPreviews: boolean;
  windEnabled: boolean;
  selfDamage: boolean;
  keepLastAim: boolean;
  muted: boolean;
}

export interface OverlayFxEvent {
  seq: number;
  kind: 'explosion' | 'splash' | 'join' | 'elim_burst' | 'float_text';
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
  avatarUrl: string | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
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

export interface MultiWormOverlayRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export interface MultiWormOverlaySnapshot {
  v: 1;
  phase: MultiWormPhase;
  round: number;
  matchNumber: number;
  wind: number;
  aimTimeLeft: number;
  preFirePause: number;
  stateTime: number;
  terrainVersion: number;
  terrainSeed: number;
  terrainVariance: number;
  craters: CraterRecord[];
  players: MultiWormOverlayPlayer[];
  rockets: MultiWormOverlayRocket[];
  activeSequentialShooterId: string | null;
  winnerId: string | null;
  isDraw: boolean;
  banner: BannerState | null;
  roundPopup: RoundPopupState | null;
  aimHelpPopup: AimHelpPopupState | null;
  fxEvents: OverlayFxEvent[];
  settings: {
    showTopRoster: boolean;
    showAimPreviews: boolean;
    windEnabled: boolean;
    aimCountdown: number;
    trajectoryLength: number;
    sequentialFire: boolean;
    keepLastAim: boolean;
  };
}

export interface MultiWormHostHudSnapshot {
  phase: MultiWormPhase;
  round: number;
  matchNumber: number;
  matchStarted: boolean;
  wind: number;
  aimTimeLeft: number;
  aliveCount: number;
  totalCount: number;
  aimedCount: number;
  hasWinner: boolean;
  winnerName: string | null;
  isDraw: boolean;
  settings: MultiWormSettings;
  chatLog: ChatFeedEntry[];
  killFeed: KillFeedEntry[];
}
