import {
  ensurePublicLoadoutsLoaded,
  resolvePlayerLoadoutForViewer,
} from '@/lib/shortfuse-cosmetics';
import type { TombstoneCosmeticId } from '@/wbr/types/game';
import { MultiWormSoundEngine } from './soundEngine';
import { drawTombstoneOnCanvas, RANDOM_BOT_TOMBSTONES } from './tombstones';
import {
  MULTI_WORM_TEAMS,
  type AimHelpPopupState,
  type BannerState,
  type ChatFeedEntry,
  type CraterRecord,
  type KillFeedEntry,
  type MultiWormConfetti,
  type MultiWormFloatingText,
  type MultiWormHostHudSnapshot,
  type MultiWormLandmine,
  type MultiWormOverlayPlayer,
  type MultiWormOverlaySnapshot,
  type MultiWormParticle,
  type MultiWormPhase,
  type MultiWormPlayer,
  type MultiWormRocket,
  type MultiWormSettings,
  type MultiWormTombstone,
  type MultiWormTutorialState,
  type OverlayFxEvent,
  type RosterLineStyle,
  type RoundKillEntry,
  type RoundPopupState,
  type WormPalette,
} from './types';

// Exact 715:760 aspect ratio (1080 / 1148 ≈ 0.9408) so the game fills the
// TikTok LIVE Studio 715×760 / 1430×1520 overlay edge-to-edge with zero clipping.
export const MW_W = 1080;
export const MW_H = 1148;
export const MW_WATER_Y = 1020;
export const MW_MIN_WATER_Y = 340;
export const MW_GRAVITY = 610;
export const MW_WORM_GRAVITY = 820;
export const MW_WIND_ACCEL = 44;
export const MW_CRATER_RADIUS = 56;
export const MW_FIXED_DT = 1 / 60;
export const MW_MAX_PLAYERS = 60;
export const MW_NEXT_ROUND_DELAY = 5;

const TUTORIAL_STEP_DEFS = [
  {
    title: 'DROP INTO THE ARENA',
    command: '!join',
    subtitle: 'Type !join in TikTok chat while the lobby is open to drop in!',
    accent: '#4ade80',
  },
  {
    title: 'TURN & JUMP TO REPOSITION',
    command: 'left / right  ·  jump left / right',
    subtitle: 'Face either way anytime — and jump ONCE per turn to climb or dodge!',
    accent: '#38bdf8',
  },
  {
    title: 'AIM ANGLE & POWER',
    command: '45 80   or   right 55 75',
    subtitle: 'Type angle (0–90°) + power (10–100) — watch the wind bar up top!',
    accent: '#F6C915',
  },
  {
    title: 'FIRE, CRATERS & TOMBSTONES',
    command: 'AUTO-FIRES WHEN TIMER HITS 0',
    subtitle: 'Rockets carve craters, collide mid-air & drop Avatar Shop tombstones!',
    accent: '#fb923c',
  },
  {
    title: 'SUDDEN DEATH — SKY MINES',
    command: 'ROUND 3 OF SUDDEN DEATH',
    subtitle: 'On Round 3 of Sudden Death, sky mines drop — blast them to bounce & explode!',
    accent: '#ef4444',
  },
  {
    title: 'RISING TIDE & VICTORY',
    command: 'ROUND 5 OF SUDDEN DEATH',
    subtitle: 'On Round 5 of Sudden Death, the tide rises every round — last worm wins!',
    accent: '#38bdf8',
  },
] as const;

export const WORM_PALETTE: WormPalette[] = [
  { body: '#ff6b8b', belly: '#ffb8c7', band: '#be123c' },
  { body: '#fb923c', belly: '#fed7aa', band: '#9a3412' },
  { body: '#facc15', belly: '#fef08a', band: '#854d0e' },
  { body: '#4ade80', belly: '#bbf7d0', band: '#166534' },
  { body: '#38bdf8', belly: '#bae6fd', band: '#075985' },
  { body: '#a78bfa', belly: '#ddd6fe', band: '#5b21b6' },
  { body: '#f472b6', belly: '#fbcfe8', band: '#9d174d' },
  { body: '#2dd4bf', belly: '#99f6e4', band: '#115e59' },
  { body: '#f87171', belly: '#fecaca', band: '#991b1b' },
  { body: '#a3e635', belly: '#d9f99d', band: '#3f6212' },
  { body: '#60a5fa', belly: '#bfdbfe', band: '#1e40af' },
  { body: '#fbbf24', belly: '#fde68a', band: '#92400e' },
];

export const ROSTER_LINE_STYLES: RosterLineStyle[] = [
  { color: '#ff4d6d', ink: '#ffffff' },
  { color: '#00d2ff', ink: '#08101c' },
  { color: '#a3e635', ink: '#08101c' },
  { color: '#c084fc', ink: '#08101c' },
  { color: '#fb923c', ink: '#08101c' },
  { color: '#2dd4bf', ink: '#08101c' },
  { color: '#f472b6', ink: '#08101c' },
  { color: '#f6c915', ink: '#160524' },
  { color: '#60a5fa', ink: '#08101c' },
  { color: '#4ade80', ink: '#08101c' },
  { color: '#f97316', ink: '#ffffff' },
  { color: '#e879f9', ink: '#08101c' },
];

export const BOT_NAMES: string[] = [
  'PixelFrog', 'TacoBlast', 'NovaCat', 'BoomBox', 'WiggleKing',
  'SaltyRocket', 'TurboSquid', 'MangoShot', 'CobaltFox', 'BobaSniper',
  'AstroBean', 'NeonWaffle', 'ZestyPanda', 'CraterKid', 'SunnyPuff',
  'DriftOtter', 'SpicyMochi', 'VortexDuck', 'JollySlime', 'HyperKiwi',
  'CrispyPebble', 'FizzSpark', 'GlitchMoth', 'QuakeToad', 'MintyHawk',
  'PlutoPup', 'LazerHam', 'GigaSprout', 'ChiliBear', 'FrostySeal',
  'BongoCrow', 'SodaLynx', 'NoodleBot', 'RocketPug', 'PebbleAce',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawRoundedRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function cubicBezierPoint(
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x1: number,
  y1: number,
  t: number
) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * x0 + 3 * mt2 * t * cx1 + 3 * mt * t2 * cx2 + t2 * t * x1,
    y: mt2 * mt * y0 + 3 * mt2 * t * cy1 + 3 * mt * t2 * cy2 + t2 * t * y1,
  };
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
  alpha: number;
}

export class MultiWormEngine {
  public readonly sfx = new MultiWormSoundEngine();

  private terrainCanvas: HTMLCanvasElement | null = null;
  private terrainCtx: CanvasRenderingContext2D | null = null;
  private solidMask = new Uint8Array(MW_W * MW_H);
  private terrainProfile = new Float32Array(MW_W);
  private terrainVersion = 0;
  private terrainSeed = 1;
  private craters: CraterRecord[] = [];
  private appliedOverlayTerrainVersion = -1;
  private appliedOverlayCratersCount = 0;
  private lastAppliedOverlayFxSeq = 0;
  private fxSeq = 0;
  private fxBuffer: OverlayFxEvent[] = [];

  private isOverlayMode = false;
  private lastRosterBottomY = 190;
  private hudSubscribers = new Set<(snap: MultiWormHostHudSnapshot) => void>();
  private hudDirty = true;
  private lastHudNotifyAt = 0;
  private brandLogoImg: HTMLImageElement | null = null;
  private brandLogoLoaded = false;

  public onVictoryCallback:
    | ((
        winner: MultiWormPlayer | null,
        round: number,
        matchNumber: number,
        isDraw: boolean,
        players: MultiWormPlayer[]
      ) => void)
    | null = null;
  public onBeforeNextRoundCallback: ((completedRoundToken: string) => boolean) | null = null;

  public settings: MultiWormSettings = {
    sequentialFire: false,
    aimCountdown: 30,
    explosionRadius: MW_CRATER_RADIUS,
    startingHealth: 100,
    explosionDamage: 50,
    teamCount: 0,
    friendlyFire: false,
    terrainVariance: 100,
    trajectoryLength: 30,
    wormSize: 100,
    showTopRoster: true,
    showAimPreviews: true,
    windEnabled: true,
    skyMinesEnabled: true,
    selfDamage: false,
    keepLastAim: true,
    muted: false,
  };

  public phase: MultiWormPhase = 'JOINING';
  public round = 1;
  public matchNumber = 1;
  public matchStarted = false;
  public wind = 0;
  public time = 0;
  public aimTimer = 0;
  public aimTimeLeft = 30;
  private lastCountdownSec = 30;
  public nextRoundTimeLeft = 0;
  private lastNextRoundSec = 0;
  public players: MultiWormPlayer[] = [];
  public tombstones: MultiWormTombstone[] = [];
  public mines: MultiWormLandmine[] = [];
  public rockets: MultiWormRocket[] = [];
  public particles: MultiWormParticle[] = [];
  public confetti: MultiWormConfetti[] = [];
  public floatingTexts: MultiWormFloatingText[] = [];
  public clouds: Cloud[] = [];
  public windStreaks: WindStreak[] = [];
  public chatLog: ChatFeedEntry[] = [];
  public killFeed: KillFeedEntry[] = [];
  public roundKills: RoundKillEntry[] = [];
  public roundPopup: RoundPopupState | null = null;
  public aimHelpPopup: AimHelpPopupState | null = null;
  private fireQueue: MultiWormPlayer[] = [];
  public activeSequentialShooter: MultiWormPlayer | null = null;
  public preFirePause = 0;
  private sequentialDelay = 0;
  private firingSettleTimer = 0;
  public screenShake = 0;
  public banner: BannerState | null = null;
  public winner: MultiWormPlayer | null = null;
  public winningTeamIndex: number | null = null;
  public isDraw = false;
  public finalTwoRounds = 0;
  public suddenDeathActive = false;
  public risingWaterActive = false;
  public waterY = MW_WATER_Y;
  public targetWaterY = MW_WATER_Y;
  public waterRiseStage = 0;
  public tutorial: MultiWormTutorialState | null = null;
  private tutorialActions: Array<{ at: number; run: () => void }> = [];
  private savedPreTutorialSettings: MultiWormSettings | null = null;
  private botCounter = 0;
  private explosionDepth = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      void ensurePublicLoadoutsLoaded();
      this.terrainCanvas = document.createElement('canvas');
      this.terrainCanvas.width = MW_W;
      this.terrainCanvas.height = MW_H;
      this.terrainCtx = this.terrainCanvas.getContext('2d', { willReadFrequently: true });

      const logo = new Image();
      logo.onload = () => {
        this.brandLogoLoaded = true;
      };
      logo.src = '/brand-logo.png';
      this.brandLogoImg = logo;
    }
    this.initSkyBackdrop();
    this.generateTerrain();
    this.rollWind();
    // Drop 6 starter bots so the host arena is immediately vibrant & ready to test
    for (let i = 0; i < 6; i++) {
      this.addBot(true);
    }
    this.showBanner('MULTIWORM LIVE!', 'Type !join in chat  ·  Press Start Aiming', '#F6C915', 2.6);
  }

  public setOverlayMode(isOverlay: boolean) {
    this.isOverlayMode = isOverlay;
    if (isOverlay) {
      this.sfx.muted = true;
    } else {
      this.sfx.muted = this.settings.muted;
    }
  }

  public subscribeHud(cb: (snap: MultiWormHostHudSnapshot) => void): () => void {
    this.hudSubscribers.add(cb);
    cb(this.getHostHudSnapshot());
    return () => {
      this.hudSubscribers.delete(cb);
    };
  }

  private markHudDirty(immediate = false) {
    this.hudDirty = true;
    if (immediate) {
      this.flushHudSubscribers(true);
    }
  }

  public flushHudSubscribers(force = false) {
    if (!this.hudDirty && !force) return;
    const now = performance.now();
    if (!force && now - this.lastHudNotifyAt < 90) return;
    this.hudDirty = false;
    this.lastHudNotifyAt = now;
    const snap = this.getHostHudSnapshot();
    for (const cb of this.hudSubscribers) {
      try {
        cb(snap);
      } catch {
        // ignore subscriber errors
      }
    }
  }

  public getHostHudSnapshot(): MultiWormHostHudSnapshot {
    const alive = this.players.filter((p) => p.alive);
    const aimedCount = alive.filter((p) => p.hasAimThisRound).length;
    const winningTeam =
      this.winningTeamIndex !== null ? MULTI_WORM_TEAMS[this.winningTeamIndex] || null : null;
    return {
      phase: this.phase,
      round: this.round,
      matchNumber: this.matchNumber,
      matchStarted: this.matchStarted,
      wind: this.wind,
      aimTimeLeft: this.aimTimeLeft,
      nextRoundTimeLeft: this.nextRoundTimeLeft,
      aliveCount: alive.length,
      totalCount: this.players.length,
      aimedCount,
      finalTwoRounds: this.finalTwoRounds,
      suddenDeathActive: this.suddenDeathActive,
      risingWaterActive: this.risingWaterActive,
      waterRiseLevel: Math.max(0, Math.round(MW_WATER_Y - this.waterY)),
      activeMineCount: this.mines.length,
      hasWinner: Boolean(this.winner),
      winnerName: winningTeam ? winningTeam.name : this.winner ? this.winner.nickname : null,
      winningTeamIndex: this.winningTeamIndex,
      winningTeamName: winningTeam ? winningTeam.name : null,
      isDraw: this.isDraw,
      tutorial: this.tutorial ? { ...this.tutorial, chatDemo: this.tutorial.chatDemo ? { ...this.tutorial.chatDemo } : null } : null,
      settings: { ...this.settings },
      chatLog: this.chatLog.slice(0, 18),
      killFeed: this.killFeed.slice(0, 12),
    };
  }

  private pushFxEvent(ev: Omit<OverlayFxEvent, 'seq'>) {
    if (this.isOverlayMode) return;
    this.fxSeq += 1;
    this.fxBuffer.push({ ...ev, seq: this.fxSeq });
    if (this.fxBuffer.length > 24) {
      this.fxBuffer.splice(0, this.fxBuffer.length - 24);
    }
  }

  // ============================================================
  // DETERMINISTIC TERRAIN & CRATERS
  // ============================================================

  public isSolid(x: number, y: number): boolean {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= MW_W || iy < 0 || iy >= MW_H) return false;
    return this.solidMask[iy * MW_W + ix] === 1;
  }

  public findSurfaceY(x: number, startY = 300): number {
    const ix = Math.max(0, Math.min(MW_W - 1, Math.floor(x)));
    const y0 = Math.max(0, Math.floor(startY));
    for (let y = y0; y < MW_WATER_Y + 40; y++) {
      if (this.solidMask[y * MW_W + ix] === 1) {
        return y;
      }
    }
    return -1;
  }

  private syncTerrainMask(x0 = 0, y0 = 0, x1 = MW_W - 1, y1 = MW_H - 1) {
    if (!this.terrainCtx) return;
    const sx = Math.max(0, Math.floor(x0));
    const sy = Math.max(0, Math.floor(y0));
    const ex = Math.min(MW_W - 1, Math.ceil(x1));
    const ey = Math.min(MW_H - 1, Math.ceil(y1));
    const rw = ex - sx + 1;
    const rh = ey - sy + 1;
    if (rw <= 0 || rh <= 0) return;
    const img = this.terrainCtx.getImageData(sx, sy, rw, rh).data;
    for (let row = 0; row < rh; row++) {
      const destOffset = (sy + row) * MW_W + sx;
      const srcOffset = row * rw * 4;
      for (let col = 0; col < rw; col++) {
        this.solidMask[destOffset + col] = img[srcOffset + col * 4 + 3] > 110 ? 1 : 0;
      }
    }
  }

  public generateTerrain(explicitSeed?: number, explicitVariance?: number) {
    const seed =
      typeof explicitSeed === 'number' && Number.isFinite(explicitSeed)
        ? explicitSeed
        : Math.floor(Math.random() * 2_000_000_000) + 1;
    const variancePct =
      typeof explicitVariance === 'number' ? explicitVariance : this.settings.terrainVariance;

    this.terrainSeed = seed;
    this.terrainVersion += 1;
    this.craters = [];
    this.solidMask.fill(0);

    const rng = mulberry32(seed);
    const variance = Math.max(0, Math.min(1.6, variancePct / 100));
    const baseH = 785 + (rng() - 0.5) * 44 * Math.min(1.1, Math.max(0.2, variance));
    const a1 = (68 + rng() * 44) * variance;
    const f1 = 1.1 + rng() * 0.7;
    const p1 = rng() * Math.PI * 2;

    const a2 = (38 + rng() * 34) * variance;
    const f2 = 2.6 + rng() * 1.8;
    const p2 = rng() * Math.PI * 2;

    const a3 = (18 + rng() * 16) * variance;
    const f3 = 5.5 + rng() * 2.5;
    const p3 = rng() * Math.PI * 2;

    const a4 = (7 + rng() * 8) * variance;
    const f4 = 11.0 + rng() * 5.0;
    const p4 = rng() * Math.PI * 2;

    const archetype = Math.floor(rng() * 3);
    for (let x = 0; x < MW_W; x++) {
      const t = x / MW_W;
      let y =
        baseH +
        Math.sin(t * Math.PI * 2 * f1 + p1) * a1 +
        Math.cos(t * Math.PI * 2 * f2 + p2) * a2 +
        Math.sin(t * Math.PI * 2 * f3 + p3) * a3 +
        Math.cos(t * Math.PI * 2 * f4 + p4) * a4;

      if (archetype === 0) {
        y += Math.cos((t - 0.5) * Math.PI * 2) * 58 * variance;
      } else if (archetype === 1) {
        y -= Math.exp(-Math.pow((t - 0.5) / 0.28, 2)) * 96 * variance;
      }

      const edgeDist = Math.min(t, 1 - t);
      if (edgeDist < 0.08) {
        const k = (0.08 - edgeDist) / 0.08;
        y += k * k * 280;
      }

      this.terrainProfile[x] = Math.max(545, Math.min(MW_WATER_Y + 65, y));
    }

    if (!this.terrainCtx) return;
    const tCtx = this.terrainCtx;
    tCtx.clearRect(0, 0, MW_W, MW_H);

    const buildIslandPath = (yOffset = 0) => {
      tCtx.beginPath();
      tCtx.moveTo(-10, MW_H + 20);
      tCtx.lineTo(-10, this.terrainProfile[0] + yOffset);
      for (let x = 0; x < MW_W; x += 4) {
        tCtx.lineTo(x, this.terrainProfile[x] + yOffset);
      }
      tCtx.lineTo(MW_W + 10, this.terrainProfile[MW_W - 1] + yOffset);
      tCtx.lineTo(MW_W + 10, MW_H + 20);
      tCtx.closePath();
    };

    // 1. Earth fill with clipped geological strata & pebbles
    tCtx.save();
    buildIslandPath(0);
    tCtx.clip();

    const earthGrad = tCtx.createLinearGradient(0, 560, 0, MW_WATER_Y + 90);
    earthGrad.addColorStop(0.0, '#6a4b3c');
    earthGrad.addColorStop(0.28, '#4e372f');
    earthGrad.addColorStop(0.62, '#352726');
    earthGrad.addColorStop(1.0, '#1c1820');
    tCtx.fillStyle = earthGrad;
    tCtx.fillRect(0, 520, MW_W, MW_H - 520);

    const strataOffsets = [42, 98, 165, 250, 355];
    const strataColors = [
      'rgba(186, 230, 253, 0.16)',
      'rgba(120, 86, 68, 0.20)',
      'rgba(30, 41, 59, 0.28)',
      'rgba(15, 23, 42, 0.36)',
      'rgba(9, 15, 28, 0.48)',
    ];
    strataOffsets.forEach((off, idx) => {
      tCtx.beginPath();
      tCtx.moveTo(0, MW_H);
      for (let x = 0; x < MW_W; x += 8) {
        const wave = Math.sin(x * 0.015 + idx * 1.7) * 12;
        tCtx.lineTo(x, this.terrainProfile[x] + off + wave);
      }
      tCtx.lineTo(MW_W, MW_H);
      tCtx.closePath();
      tCtx.fillStyle = strataColors[idx];
      tCtx.fill();
    });

    for (let i = 0; i < 200; i++) {
      const rx = rng() * MW_W;
      const surf = this.terrainProfile[Math.floor(rx)];
      const ry = surf + 28 + rng() * Math.max(40, MW_WATER_Y - surf + 30);
      const rw = 5 + rng() * 15;
      const rh = 3.5 + rng() * 9;
      const rot = rng() * Math.PI;
      tCtx.save();
      tCtx.translate(rx, ry);
      tCtx.rotate(rot);
      tCtx.fillStyle =
        i % 3 === 0 ? 'rgba(186, 230, 253, 0.16)' : 'rgba(15, 23, 42, 0.30)';
      tCtx.beginPath();
      tCtx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.restore();
    }

    // 2. Thick 3-layer Christmas snowdrift crust
    tCtx.beginPath();
    for (let x = 0; x < MW_W; x += 4) {
      const droop = 26 + Math.sin(x * 0.075) * 6 + Math.cos(x * 0.2) * 3.5;
      if (x === 0) tCtx.moveTo(x, this.terrainProfile[x] + droop);
      else tCtx.lineTo(x, this.terrainProfile[x] + droop);
    }
    for (let x = MW_W - 1; x >= 0; x -= 4) {
      tCtx.lineTo(x, this.terrainProfile[x] - 2);
    }
    tCtx.closePath();
    tCtx.fillStyle = '#7dd3fc';
    tCtx.fill();

    tCtx.beginPath();
    for (let x = 0; x < MW_W; x += 4) {
      const droop = 18 + Math.sin(x * 0.09 + 0.8) * 5 + Math.cos(x * 0.24) * 3;
      if (x === 0) tCtx.moveTo(x, this.terrainProfile[x] + droop);
      else tCtx.lineTo(x, this.terrainProfile[x] + droop);
    }
    for (let x = MW_W - 1; x >= 0; x -= 4) {
      tCtx.lineTo(x, this.terrainProfile[x] - 2);
    }
    tCtx.closePath();
    const snowGrad = tCtx.createLinearGradient(0, 540, 0, 960);
    snowGrad.addColorStop(0, '#f8fafc');
    snowGrad.addColorStop(1, '#dbeafe');
    tCtx.fillStyle = snowGrad;
    tCtx.fill();

    tCtx.beginPath();
    for (let x = 0; x < MW_W; x += 4) {
      if (x === 0) tCtx.moveTo(x, this.terrainProfile[x] + 8);
      else tCtx.lineTo(x, this.terrainProfile[x] + 8);
    }
    for (let x = MW_W - 1; x >= 0; x -= 4) {
      tCtx.lineTo(x, this.terrainProfile[x] - 2);
    }
    tCtx.closePath();
    tCtx.fillStyle = '#ffffff';
    tCtx.fill();
    tCtx.restore();

    // Crisp icy winter snow ridge outline
    tCtx.save();
    tCtx.beginPath();
    for (let x = 0; x < MW_W; x += 4) {
      if (x === 0) tCtx.moveTo(x, this.terrainProfile[x]);
      else tCtx.lineTo(x, this.terrainProfile[x]);
    }
    tCtx.strokeStyle = '#38bdf8';
    tCtx.lineWidth = 3.5;
    tCtx.lineJoin = 'round';
    tCtx.stroke();
    tCtx.restore();

    this.syncTerrainMask(0, 520, MW_W - 1, MW_H - 1);
  }

  private carveCrater(cx: number, cy: number, radius: number, explicitSeed?: number, record = true) {
    const seed =
      typeof explicitSeed === 'number'
        ? explicitSeed
        : Math.floor(Math.random() * 2_000_000_000) + 1;
    if (record) {
      this.craters.push({ x: Math.round(cx), y: Math.round(cy), r: Math.round(radius), seed });
    }
    if (!this.terrainCtx) return;
    const tCtx = this.terrainCtx;
    const rng = mulberry32(seed);
    const points: Array<{ x: number; y: number }> = [];
    const steps = 26;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const jitter = 1 + (rng() - 0.5) * 0.14;
      points.push({
        x: cx + Math.cos(a) * radius * jitter,
        y: cy + Math.sin(a) * radius * jitter,
      });
    }

    // 1. Scorched charred rim on existing terrain pixels only
    tCtx.save();
    tCtx.globalCompositeOperation = 'source-atop';
    const rimR = radius + 14;
    const rimGrad = tCtx.createRadialGradient(cx, cy, Math.max(4, radius - 6), cx, cy, rimR);
    rimGrad.addColorStop(0, 'rgba(28, 15, 8, 0.96)');
    rimGrad.addColorStop(0.55, 'rgba(46, 25, 13, 0.85)');
    rimGrad.addColorStop(1, 'rgba(46, 25, 13, 0)');
    tCtx.fillStyle = rimGrad;
    tCtx.beginPath();
    tCtx.arc(cx, cy, rimR, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.restore();

    // 2. Carve jagged crater polygon
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-out';
    tCtx.fillStyle = '#000';
    tCtx.beginPath();
    points.forEach((pt, idx) => {
      if (idx === 0) tCtx.moveTo(pt.x, pt.y);
      else tCtx.lineTo(pt.x, pt.y);
    });
    tCtx.closePath();
    tCtx.fill();
    tCtx.restore();

    // 3. Fast dirty-rect mask sync
    const pad = radius + 20;
    this.syncTerrainMask(cx - pad, cy - pad, cx + pad, cy + pad);
  }

  // ============================================================
  // SKY, WIND & HELPERS
  // ============================================================

  public initSkyBackdrop() {
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: Math.random() * (MW_W + 300) - 150,
        y: 120 + Math.random() * 410,
        w: 110 + Math.random() * 145,
        h: 36 + Math.random() * 34,
        speed: 8 + Math.random() * 14,
        alpha: 0.45 + Math.random() * 0.35,
      });
    }
    this.windStreaks = [];
    for (let i = 0; i < 24; i++) {
      this.windStreaks.push({
        x: Math.random() * MW_W,
        y: 140 + Math.random() * (MW_WATER_Y - 175),
        len: 40 + Math.random() * 85,
        alpha: 0.14 + Math.random() * 0.22,
      });
    }
  }

  public rollWind() {
    if (!this.settings.windEnabled) {
      this.wind = 0;
      return;
    }
    const raw = (Math.random() * 10 - 5).toFixed(1);
    this.wind = parseFloat(raw);
  }

  /**
   * Height-dependent wind acceleration: noticeably stronger near low terrain / sea level
   * and gentler high in the sky so low-arc shots feel real surface gusts.
   */
  public getWindAccelAtY(y: number): number {
    if (!this.settings.windEnabled || Math.abs(this.wind) < 0.01) return 0;
    const depthFrac = Math.max(0, Math.min(1, (y - 120) / (MW_WATER_Y - 120)));
    const heightMult = 0.62 + 1.18 * depthFrac;
    return this.wind * MW_WIND_ACCEL * heightMult;
  }

  private resolvePlayerPalette(paletteIndex: number, teamIndex: number | null): WormPalette {
    if (this.settings.teamCount > 0 && teamIndex !== null) {
      const team = MULTI_WORM_TEAMS[teamIndex];
      if (team) return team.palette;
    }
    return WORM_PALETTE[paletteIndex % WORM_PALETTE.length] || WORM_PALETTE[0];
  }

  private assignTeamForNewPlayer(): number | null {
    const tc = this.settings.teamCount;
    if (tc <= 0) return null;
    const counts = new Array<number>(tc).fill(0);
    for (const p of this.players) {
      if (p.teamIndex !== null && p.teamIndex >= 0 && p.teamIndex < tc) {
        counts[p.teamIndex] += 1;
      }
    }
    let bestTeam = 0;
    for (let i = 1; i < tc; i++) {
      if (counts[i] < counts[bestTeam]) bestTeam = i;
    }
    return bestTeam;
  }

  public balanceTeams() {
    const tc = this.settings.teamCount;
    if (tc <= 0) {
      for (const p of this.players) {
        p.teamIndex = null;
        p.palette = this.resolvePlayerPalette(p.paletteIndex, null);
      }
      this.markHudDirty(true);
      return;
    }
    // Sort by horizontal position so teams are distributed evenly across the island
    const ordered = this.players.slice().sort((a, b) => a.x - b.x);
    ordered.forEach((p, idx) => {
      const teamIdx = idx % tc;
      p.teamIndex = teamIdx;
      p.palette = this.resolvePlayerPalette(p.paletteIndex, teamIdx);
    });
    this.markHudDirty(true);
  }

  private resolveTombstoneForPlayer(
    isBot: boolean,
    tiktokUsername: string,
    nickname: string
  ): TombstoneCosmeticId {
    if (isBot) {
      return (
        RANDOM_BOT_TOMBSTONES[Math.floor(Math.random() * RANDOM_BOT_TOMBSTONES.length)] ||
        'classic_stone'
      );
    }
    const loadout = resolvePlayerLoadoutForViewer(tiktokUsername, nickname);
    return (loadout?.tombstone as TombstoneCosmeticId) || 'classic_stone';
  }

  public getWormScale(): number {
    const aliveCount = this.players.filter((p) => p.alive).length;
    let base = 1.0;
    if (aliveCount > 44) base = 0.7;
    else if (aliveCount > 28) base = 0.78;
    else if (aliveCount > 12) base = 0.88;
    const sizeMult = Math.max(0.6, Math.min(2.0, (this.settings.wormSize || 100) / 100));
    return base * sizeMult;
  }

  private findSafeSpawnX(): { x: number; y: number } {
    const margin = 86;
    const candidates: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 42; i++) {
      const x = margin + Math.random() * (MW_W - margin * 2);
      const y = this.findSurfaceY(x, 420);
      if (y > 0 && y < MW_WATER_Y - 45) {
        candidates.push({ x, y });
      }
    }
    if (candidates.length === 0) {
      return { x: MW_W * 0.5, y: 740 };
    }
    let best = candidates[0];
    let bestScore = -1;
    for (const c of candidates) {
      let minDist = 9999;
      for (const p of this.players) {
        if (!p.alive) continue;
        const d = Math.abs(p.x - c.x);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        best = c;
      }
    }
    return best;
  }

  public showBanner(title: string, subtitle = '', color = '#F6C915', duration = 1.65) {
    this.banner = {
      title,
      subtitle,
      color,
      timer: duration,
      maxTimer: duration,
    };
  }

  public addChatEntry(
    nickname: string,
    message: string,
    kind: ChatFeedEntry['kind'] = 'chat'
  ) {
    this.chatLog.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nickname,
      message,
      kind,
      timestamp: Date.now(),
    });
    if (this.chatLog.length > 26) this.chatLog.pop();
    this.markHudDirty();
  }

  public addKillEntry(text: string, color = '#fda4af') {
    this.killFeed.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      color,
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 16) this.killFeed.pop();
    this.markHudDirty();
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#ffffff',
    size = 28,
    broadcast = true
  ) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      vy: -78,
      life: 1.25,
      maxLife: 1.25,
    });
    if (broadcast) {
      this.pushFxEvent({ kind: 'float_text', x, y, text, color, size });
    }
  }

  private normalizeNickname(raw: string): string {
    const clean = String(raw || 'Player').trim().replace(/^@+/, '').slice(0, 18);
    return clean || 'Player';
  }

  private getWorldAngle(facing: 1 | -1, angle0to90: number): number {
    return facing === 1 ? angle0to90 : 180 - angle0to90;
  }

  private loadPlayerAvatar(player: MultiWormPlayer, avatarUrl: string | null | undefined) {
    if (!avatarUrl || typeof avatarUrl !== 'string') return;
    const clean = avatarUrl.trim();
    if (!clean || player.avatarUrl === clean) return;
    player.avatarUrl = clean;
    player.avatarLoaded = false;
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      player.avatarImg = img;
      player.avatarLoaded = true;
    };
    img.onerror = () => {
      const img2 = new Image();
      img2.referrerPolicy = 'no-referrer';
      img2.onload = () => {
        player.avatarImg = img2;
        player.avatarLoaded = true;
      };
      img2.src = clean;
    };
    img.src = clean;
  }

  // ============================================================
  // PLAYER MANAGEMENT & CHAT COMMAND PARSER
  // ============================================================

  public addPlayer(
    rawNickname: string,
    isBot = false,
    avatarUrl: string | null = null,
    tiktokUsername?: string
  ): { ok: boolean; reason?: string; player?: MultiWormPlayer } {
    if (this.matchStarted || this.phase !== 'JOINING') {
      return { ok: false, reason: 'locked' };
    }
    const nickname = this.normalizeNickname(rawNickname);
    const key = nickname.toLowerCase();
    const existing = this.players.find((p) => p.key === key);
    if (existing) {
      if (avatarUrl) this.loadPlayerAvatar(existing, avatarUrl);
      return { ok: false, reason: 'already_joined', player: existing };
    }
    if (this.players.length >= MW_MAX_PLAYERS) {
      return { ok: false, reason: 'full' };
    }
    const spot = this.findSafeSpawnX();
    const paletteIndex = this.players.length % WORM_PALETTE.length;
    const teamIndex = this.assignTeamForNewPlayer();
    const palette = this.resolvePlayerPalette(paletteIndex, teamIndex);
    const cleanHandle = (tiktokUsername || nickname).replace(/^@+/, '');
    const tombstoneId = this.resolveTombstoneForPlayer(isBot, cleanHandle, nickname);
    const initialFacing: 1 | -1 = spot.x < MW_W * 0.5 ? 1 : -1;
    const initialAngle = 55;
    const initialWorldAngle = this.getWorldAngle(initialFacing, initialAngle);
    const startHp = Math.max(1, Math.round(this.settings.startingHealth));

    const player: MultiWormPlayer = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      key,
      nickname,
      tiktokUsername: cleanHandle,
      isBot,
      paletteIndex,
      palette,
      teamIndex,
      tombstoneId,
      avatarUrl: null,
      avatarImg: null,
      avatarLoaded: false,
      x: spot.x,
      y: spot.y - 95,
      vx: 0,
      vy: 0,
      alive: true,
      hp: startHp,
      maxHp: startHp,
      hurtFlash: 0,
      falling: true,
      ragdoll: false,
      splashedOut: false,
      rot: 0,
      vrot: 0,
      facing: initialFacing,
      angle: initialAngle,
      displayAngle: initialWorldAngle,
      power: 68,
      hasAimThisRound: false,
      hasJumpedThisRound: false,
      hasEverAimed: false,
      aimFlash: 0,
      recoil: 0,
      blinkTimer: 1.5 + Math.random() * 3.5,
      blinkDuration: 0,
      bobPhase: Math.random() * Math.PI * 2,
      kills: 0,
      botAimDelay: 0,
      pendingLaunchDelay: 0,
      skippedRound: false,
      lastCommandAt: isBot ? -99 : this.time,
    };

    if (avatarUrl) {
      this.loadPlayerAvatar(player, avatarUrl);
    }
    this.players.push(player);
    this.sfx.playJoin();
    this.spawnJoinBurst(spot.x, spot.y - 20, palette.body);
    this.markHudDirty(true);
    return { ok: true, player };
  }

  private parseDirectionCommand(msg: string): 1 | -1 | null {
    const trimmed = String(msg || '').trim().toLowerCase();
    if (/^!?(left|l)$/.test(trimmed)) return -1;
    if (/^!?(right|r)$/.test(trimmed)) return 1;
    return null;
  }

  private parseJumpCommand(msg: string): 1 | -1 | null {
    const trimmed = String(msg || '').trim().toLowerCase();
    if (/^!?(?:(?:jump|hop)\s*(?:left|l)|(?:left|l)\s+(?:jump|hop)|jl)$/.test(trimmed)) return -1;
    if (/^!?(?:(?:jump|hop)\s*(?:right|r)|(?:right|r)\s+(?:jump|hop)|jr)$/.test(trimmed)) return 1;
    return null;
  }

  private parseAimCommand(
    msg: string
  ): { facing: 1 | -1 | null; angle: number; power: number } | null {
    const trimmed = String(msg || '').trim();
    const match = trimmed.match(
      /^(?:!(?:fire|aim|shoot)\s+)?(?:(left|right|l|r)\s+)?(-?\d+(?:\.\d+)?)\s*°?\s*(?:,|\s+)\s*(-?\d+(?:\.\d+)?)\s*%?(?:\s+(left|right|l|r))?$/i
    );
    if (!match) return null;
    const dirToken = (match[1] || match[4] || '').toLowerCase();
    let facing: 1 | -1 | null = null;
    if (dirToken === 'left' || dirToken === 'l') facing = -1;
    else if (dirToken === 'right' || dirToken === 'r') facing = 1;

    let rawAngle = parseFloat(match[2]);
    const rawPower = parseFloat(match[3]);
    if (!Number.isFinite(rawAngle) || !Number.isFinite(rawPower)) return null;

    if (facing === null && rawAngle > 90 && rawAngle <= 180) {
      facing = -1;
      rawAngle = 180 - rawAngle;
    }

    const angle = Math.max(0, Math.min(90, Math.round(rawAngle)));
    const power = Math.max(10, Math.min(100, Math.round(rawPower)));
    return { facing, angle, power };
  }

  public setPlayerDirection(player: MultiWormPlayer, facing: 1 | -1, silent = false) {
    player.facing = facing === -1 ? -1 : 1;
    player.aimFlash = 0.85;
    if (!silent) {
      player.lastCommandAt = this.time;
      this.sfx.playAimLock();
    }
    this.markHudDirty();
  }

  public jumpPlayer(player: MultiWormPlayer, direction: 1 | -1): boolean {
    if (!player.alive || player.hasJumpedThisRound || player.falling) return false;
    const dir: 1 | -1 = direction === -1 ? -1 : 1;
    player.facing = dir;
    player.hasJumpedThisRound = true;
    player.y -= 2;
    player.vx = dir * 165;
    player.vy = -310;
    player.falling = true;
    player.aimFlash = 0.85;
    player.lastCommandAt = this.time;
    this.sfx.playJump();

    for (let i = 0; i < 7; i++) {
      this.particles.push({
        type: 'smoke',
        x: player.x + (Math.random() - 0.5) * 10,
        y: player.y + 2,
        vx: -dir * (20 + Math.random() * 65) + (Math.random() - 0.5) * 30,
        vy: -15 - Math.random() * 45,
        r: 2.5 + Math.random() * 2.5,
        color: '#e2e8f0',
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        gravity: 160,
      });
    }
    this.addFloatingText(
      player.x,
      player.y - 38,
      dir === -1 ? 'JUMP ←' : 'JUMP →',
      '#38bdf8',
      22
    );
    this.markHudDirty();
    return true;
  }

  public setPlayerAim(
    player: MultiWormPlayer,
    angle: number,
    power: number,
    silent = false,
    facing: 1 | -1 | null = null
  ) {
    if (facing === -1 || facing === 1) {
      player.facing = facing;
    }
    player.angle = Math.max(0, Math.min(90, Math.round(angle)));
    player.power = Math.max(10, Math.min(100, Math.round(power)));
    player.hasAimThisRound = true;
    player.hasEverAimed = true;
    player.skippedRound = false;
    player.aimFlash = 1.0;
    if (!silent) {
      player.lastCommandAt = this.time;
      this.sfx.playAimLock();
    }
    this.markHudDirty();
  }

  public handleTikTokChat(
    rawNickname: string,
    rawMessage: string,
    avatarUrl: string | null = null,
    tiktokUsername?: string
  ) {
    if (this.isOverlayMode || this.tutorial?.active) return;
    const nickname = this.normalizeNickname(rawNickname);
    const message = String(rawMessage || '').trim();
    if (!message) return;

    if (avatarUrl) {
      const existingPlayer = this.players.find((p) => p.key === nickname.toLowerCase());
      if (existingPlayer) this.loadPlayerAvatar(existingPlayer, avatarUrl);
    }

    const lower = message.toLowerCase();

    if (/^!join\b/.test(lower)) {
      if (!this.matchStarted && this.phase === 'JOINING') {
        const res = this.addPlayer(nickname, false, avatarUrl, tiktokUsername);
        if (res.ok) {
          this.addChatEntry(nickname, '!join (Joined!)', 'join');
        } else if (res.reason === 'already_joined') {
          this.addChatEntry(nickname, '!join (Already in)', 'info');
        } else {
          this.addChatEntry(nickname, 'Lobby full!', 'info');
        }
      } else {
        this.addChatEntry(nickname, '!join (Lobby locked — wait for next game)', 'info');
      }
      return;
    }

    const jumpDir = this.parseJumpCommand(message);
    if (jumpDir !== null) {
      const player = this.players.find((p) => p.key === nickname.toLowerCase());
      if (!player) {
        this.addChatEntry(nickname, `${message} (Type !join first)`, 'info');
        return;
      }
      if (!player.alive) {
        this.addChatEntry(nickname, `${message} (Eliminated)`, 'info');
        return;
      }
      if (this.phase === 'AIMING') {
        if (player.hasJumpedThisRound) {
          this.addChatEntry(nickname, `${message} (Already jumped this turn)`, 'info');
        } else if (player.falling) {
          this.addChatEntry(nickname, `${message} (Wait until landed)`, 'info');
        } else {
          this.jumpPlayer(player, jumpDir);
          this.addChatEntry(
            nickname,
            jumpDir === -1 ? 'jumped LEFT (←)' : 'jumped RIGHT (→)',
            'aim'
          );
        }
      } else if (this.phase === 'JOINING') {
        this.addChatEntry(nickname, `${message} (Wait for aiming!)`, 'info');
      } else {
        this.addChatEntry(nickname, `${message} (Shots locked!)`, 'info');
      }
      return;
    }

    const dirOnly = this.parseDirectionCommand(message);
    if (dirOnly !== null) {
      const player = this.players.find((p) => p.key === nickname.toLowerCase());
      if (!player) {
        this.addChatEntry(nickname, `${message} (Type !join first)`, 'info');
        return;
      }
      if (!player.alive) {
        this.addChatEntry(nickname, `${message} (Eliminated)`, 'info');
        return;
      }
      if (this.phase === 'AIMING' || this.phase === 'JOINING') {
        this.setPlayerDirection(player, dirOnly, false);
        this.addChatEntry(
          nickname,
          dirOnly === -1 ? 'facing LEFT (←)' : 'facing RIGHT (→)',
          'aim'
        );
      } else {
        this.addChatEntry(nickname, `${message} (Shots locked!)`, 'info');
      }
      return;
    }

    const aim = this.parseAimCommand(message);
    if (aim) {
      const player = this.players.find((p) => p.key === nickname.toLowerCase());
      if (!player) {
        this.addChatEntry(nickname, `${message} (Type !join first)`, 'info');
        return;
      }
      if (!player.alive) {
        this.addChatEntry(nickname, `${message} (Eliminated)`, 'info');
        return;
      }
      if (this.phase === 'AIMING' || this.phase === 'JOINING') {
        this.setPlayerAim(player, aim.angle, aim.power, false, aim.facing);
        const arrow = player.facing === 1 ? '→' : '←';
        this.addChatEntry(nickname, `${arrow} ${aim.angle}° / ${aim.power}% locked`, 'aim');
      } else {
        this.addChatEntry(nickname, `${message} (Shots locked!)`, 'info');
      }
      return;
    }

    this.addChatEntry(nickname, message.slice(0, 36), 'chat');
  }

  // ============================================================
  // BOTS & SETTINGS MUTATORS
  // ============================================================

  public addBot(silentJoin = false): MultiWormPlayer | null {
    if (this.matchStarted || this.phase !== 'JOINING') return null;
    if (this.players.length >= MW_MAX_PLAYERS) return null;
    const used = new Set(this.players.map((p) => p.key));
    let chosen: string | null = null;
    for (let i = 0; i < BOT_NAMES.length; i++) {
      const cand = BOT_NAMES[(this.botCounter + i) % BOT_NAMES.length];
      if (!used.has(cand.toLowerCase())) {
        chosen = cand;
        this.botCounter = (this.botCounter + i + 1) % BOT_NAMES.length;
        break;
      }
    }
    if (!chosen) {
      this.botCounter += 1;
      chosen = `WormBot_${this.botCounter}`;
    }
    const res = this.addPlayer(chosen, true);
    if (res.ok && res.player) {
      if (!silentJoin) {
        this.addChatEntry(chosen, '!join', 'join');
      }
      return res.player;
    }
    return null;
  }

  public addMultipleBots(count = 10) {
    if (this.matchStarted || this.phase !== 'JOINING') return;
    let added = 0;
    for (let i = 0; i < count; i++) {
      if (this.addBot(false)) added += 1;
    }
    if (added > 0) {
      this.showBanner(`+${added} BOTS DROPPED IN!`, `${this.players.length} players ready`, '#4ade80', 1.25);
    }
  }

  public removeAllBots() {
    if (this.matchStarted) return;
    const before = this.players.length;
    this.players = this.players.filter((p) => !p.isBot);
    if (this.players.length !== before) {
      this.markHudDirty(true);
    }
  }

  public assignBotAim(bot: MultiWormPlayer, silent = true) {
    const enemyTargets = this.players.filter(
      (p) =>
        p.alive &&
        p.id !== bot.id &&
        (this.settings.teamCount === 0 || p.teamIndex !== bot.teamIndex)
    );
    const targets =
      enemyTargets.length > 0
        ? enemyTargets
        : this.players.filter((p) => p.alive && p.id !== bot.id);
    let facing: 1 | -1 = bot.x < MW_W * 0.5 ? 1 : -1;
    let angle = 35 + Math.random() * 40;
    let power = 45 + Math.random() * 45;

    if (targets.length > 0) {
      const target = targets[Math.floor(Math.random() * targets.length)];
      const dx = target.x - bot.x;
      facing = dx >= 0 ? 1 : -1;
      const baseArc = 36 + Math.random() * 34;
      const windComp = this.settings.windEnabled ? -facing * this.wind * 2.1 : 0;
      angle = Math.max(12, Math.min(82, baseArc + windComp + (Math.random() - 0.5) * 14));
      const rad = (angle * Math.PI) / 180;
      const sin2 = Math.max(0.28, Math.abs(Math.sin(2 * rad)));
      const idealSpeed = Math.sqrt(Math.max(160000, (Math.abs(dx) * MW_GRAVITY) / sin2));
      const normalized = (idealSpeed - 340) / (1220 - 340);
      power = Math.max(
        20,
        Math.min(98, Math.round(normalized * 90 + 10 + (Math.random() - 0.5) * 18))
      );
    }
    this.setPlayerAim(bot, angle, power, silent, facing);
  }

  public randomizeAllBotAims() {
    const aliveBots = this.players.filter((p) => p.alive && p.isBot);
    aliveBots.forEach((b) => this.assignBotAim(b, true));
    if (aliveBots.length > 0) {
      this.sfx.playAimLock();
      this.addChatEntry('Host', `Randomized ${aliveBots.length} bot aims`, 'info');
    }
  }

  public updateSettings(patch: Partial<MultiWormSettings>) {
    const prevVariance = this.settings.terrainVariance;
    const prevWindEnabled = this.settings.windEnabled;
    const prevTeamCount = this.settings.teamCount;
    const prevStartingHealth = this.settings.startingHealth;
    this.settings = { ...this.settings, ...patch };

    if (patch.aimCountdown !== undefined && this.phase === 'AIMING') {
      this.aimTimeLeft = this.settings.aimCountdown;
      this.lastCountdownSec = this.settings.aimCountdown;
    }
    if (patch.windEnabled !== undefined && patch.windEnabled !== prevWindEnabled) {
      if (!this.settings.windEnabled) this.wind = 0;
      else if (this.wind === 0) this.rollWind();
    }
    if (patch.skyMinesEnabled === false) {
      this.mines = [];
      if (!this.risingWaterActive) {
        this.suddenDeathActive = false;
      }
    }
    if (patch.teamCount !== undefined && patch.teamCount !== prevTeamCount) {
      this.balanceTeams();
    }
    if (patch.startingHealth !== undefined && patch.startingHealth !== prevStartingHealth) {
      const nextMax = Math.max(1, Math.round(this.settings.startingHealth));
      for (const p of this.players) {
        if (!p.alive) continue;
        if (!this.matchStarted || this.phase === 'JOINING') {
          p.maxHp = nextMax;
          p.hp = nextMax;
        } else {
          const ratio = p.maxHp > 0 ? p.hp / p.maxHp : 1;
          p.maxHp = nextMax;
          p.hp = Math.max(1, Math.min(nextMax, Math.round(ratio * nextMax)));
        }
      }
    }
    if (patch.muted !== undefined && !this.isOverlayMode) {
      this.sfx.muted = this.settings.muted;
    }
    if (
      patch.terrainVariance !== undefined &&
      patch.terrainVariance !== prevVariance &&
      this.phase === 'JOINING'
    ) {
      this.regenerateTerrainOnly(true);
    }
    this.markHudDirty(true);
  }

  // ============================================================
  // ROUND FLOW CONTROLS & SUDDEN DEATH SKY MINES
  // ============================================================

  public dropSkyLandmines(count: number) {
    const safeCount = Math.max(1, Math.min(12, Math.round(count)));
    const margin = 88;
    const span = MW_W - margin * 2;
    for (let i = 0; i < safeCount; i++) {
      const slotCenter = margin + ((i + 0.5) / safeCount) * span;
      const jitter = (Math.random() - 0.5) * Math.min(72, span / safeCount);
      const x = Math.max(60, Math.min(MW_W - 60, slotCenter + jitter));
      this.mines.push({
        id: `mine_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        x,
        y: 135 + Math.random() * 90,
        vx: (Math.random() - 0.5) * 65,
        vy: 30 + Math.random() * 55,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4,
        settled: false,
        disturbed: false,
        armed: true,
        settleTimer: 0,
        pulsePhase: Math.random() * Math.PI * 2,
        splashTriggered: false,
        submerged: false,
      });
    }
    this.markHudDirty(true);
  }

  public startAimingPhase() {
    const alive = this.players.filter((p) => p.alive);
    if (alive.length < 2) {
      this.showBanner('NEED 2+ PLAYERS', 'Type !join or Fill +10 Bots', '#F6C915', 1.7);
      return;
    }
    if (this.settings.teamCount > 0) {
      const teamsAlive = new Set(alive.map((p) => p.teamIndex).filter((t) => t !== null));
      if (teamsAlive.size < 2) {
        this.balanceTeams();
      }
    }
    const isFirstRoundStart = !this.matchStarted && this.round === 1;
    if (isFirstRoundStart && this.onBeforeNextRoundCallback) {
      const allowed = this.onBeforeNextRoundCallback(`multiworm-match-${this.matchNumber}-start`);
      if (!allowed) return;
    }

    this.matchStarted = true;
    this.phase = 'AIMING';
    this.aimTimer = 0;
    this.aimTimeLeft = this.settings.aimCountdown;
    this.lastCountdownSec = this.settings.aimCountdown;
    this.nextRoundTimeLeft = 0;
    this.lastNextRoundSec = 0;
    this.winner = null;
    this.winningTeamIndex = null;
    this.isDraw = false;
    this.roundKills = [];
    this.roundPopup = null;
    this.rollWind();

    // Refresh real players' Avatar Shop tombstones once public loadouts are available
    for (const p of alive) {
      if (!p.isBot) {
        const resolved = this.resolveTombstoneForPlayer(false, p.tiktokUsername, p.nickname);
        if (resolved) p.tombstoneId = resolved;
      }
    }

    alive.forEach((p) => {
      p.hasAimThisRound = false;
      p.hasJumpedThisRound = false;
      p.skippedRound = false;
      if (p.isBot) {
        p.botAimDelay = 0.25 + Math.random() * 1.4;
      }
    });

    // Sudden Death Escalation:
    // - On round 3 of final-2 survival (only): drop a single wave of sky landmines!
    // - After 5 rounds of survival: water rises each round until one worm drowns and there is a victor!
    const triggerRisingWater =
      (alive.length === 2 && this.finalTwoRounds >= 5) ||
      (this.risingWaterActive && alive.length >= 2);
    const triggerSkyMines =
      this.settings.skyMinesEnabled &&
      alive.length === 2 &&
      this.finalTwoRounds === 3 &&
      !this.suddenDeathActive;

    if (triggerRisingWater) {
      const firstRise = !this.risingWaterActive;
      this.risingWaterActive = true;
      this.suddenDeathActive = true;
      this.waterRiseStage += 1;
      const riseStep = firstRise ? 58 : 48;
      this.targetWaterY = Math.max(MW_MIN_WATER_Y, this.targetWaterY - riseStep);
      this.sfx.playWaterRise();
      const totalRise = Math.round(MW_WATER_Y - this.targetWaterY);
      this.addKillEntry(
        `RISING TIDE! Water surged +${riseStep}px (total +${totalRise}px)!`,
        '#38bdf8'
      );
      this.aimHelpPopup = null;
      this.showBanner(
        'RISING TIDE!',
        `Water rising +${riseStep}px every round until a worm drowns!`,
        '#38bdf8',
        2.6
      );
    } else if (triggerSkyMines) {
      this.suddenDeathActive = true;
      const dropCount = 6;
      this.dropSkyLandmines(dropCount);
      this.sfx.playMineAlert();
      this.addKillEntry(
        `SUDDEN DEATH! ${dropCount} sky landmines dropped!`,
        '#ef4444'
      );
      this.aimHelpPopup = null;
      this.showBanner(
        'SUDDEN DEATH — SKY MINES!',
        'Hit mines or blast them loose — they explode when they settle!',
        '#ef4444',
        2.6
      );
    } else if (isFirstRoundStart) {
      this.banner = null;
      this.aimHelpPopup = { timer: 14.0, maxTimer: 14.0 };
    } else {
      this.aimHelpPopup = null;
      this.showBanner(
        `ROUND ${this.round} — AIM!`,
        'Type: left/right  ·  <0-90> <power> (e.g. 45 80)',
        '#F6C915',
        1.9
      );
    }
    this.markHudDirty(true);
  }

  public startFiringPhase(fromTimer = false) {
    if (this.phase === 'JOINING') {
      this.startAimingPhase();
      return;
    }
    if (this.phase === 'ROUND_OVER') {
      if (this.winner || this.isDraw) {
        this.newGame();
      } else {
        this.nextRound();
      }
      return;
    }
    if (this.phase !== 'AIMING') return;

    this.players.forEach((p) => {
      if (p.alive && p.isBot && !p.hasAimThisRound) {
        this.assignBotAim(p, true);
      }
    });

    const shooters = this.players.filter((p) => {
      if (!p.alive) return false;
      if (p.hasAimThisRound) return true;
      if (this.settings.keepLastAim && p.hasEverAimed) return true;
      p.skippedRound = true;
      return false;
    });

    if (shooters.length === 0) {
      if (fromTimer && this.settings.aimCountdown > 0) {
        this.aimTimeLeft = this.settings.aimCountdown;
        this.lastCountdownSec = this.settings.aimCountdown;
        this.showBanner(
          'NO MOVES LOCKED!',
          'Countdown reset — type e.g. 45 80',
          '#f87171',
          1.7
        );
      } else {
        this.showBanner('NO SHOTS LOCKED!', 'Type e.g. 45 80 before firing', '#f87171', 1.6);
      }
      return;
    }

    for (let i = shooters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shooters[i], shooters[j]] = [shooters[j], shooters[i]];
    }

    this.phase = 'FIRING';
    this.aimHelpPopup = null;
    this.fireQueue = shooters.slice();
    this.activeSequentialShooter = null;
    this.preFirePause = 2.0;
    this.sequentialDelay = 0.08;
    this.firingSettleTimer = 0;
    this.showBanner('LOCKED IN!', 'Firing in 2 seconds...', '#F6C915', 1.85);

    if (!this.settings.sequentialFire) {
      this.fireQueue.forEach((p, idx) => {
        p.pendingLaunchDelay = idx * 0.028;
      });
    }
    this.markHudDirty(true);
  }

  public nextRound() {
    this.nextRoundTimeLeft = 0;
    this.lastNextRoundSec = 0;
    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1) {
      this.newGame();
      return;
    }
    this.round += 1;
    this.startAimingPhase();
  }

  public clearLobby() {
    this.players = [];
    this.tombstones = [];
    this.mines = [];
    this.rockets = [];
    this.fireQueue = [];
    this.activeSequentialShooter = null;
    this.preFirePause = 0;
    this.nextRoundTimeLeft = 0;
    this.lastNextRoundSec = 0;
    this.aimHelpPopup = null;
    this.matchStarted = false;
    this.confetti = [];
    this.winner = null;
    this.winningTeamIndex = null;
    this.isDraw = false;
    this.finalTwoRounds = 0;
    this.suddenDeathActive = false;
    this.risingWaterActive = false;
    this.waterY = MW_WATER_Y;
    this.targetWaterY = MW_WATER_Y;
    this.waterRiseStage = 0;
    this.phase = 'JOINING';
    this.round = 1;
    this.killFeed = [];
    this.roundKills = [];
    this.roundPopup = null;
    this.markHudDirty(true);
  }

  public newGame(keepEmpty = false) {
    if (this.matchStarted && this.onBeforeNextRoundCallback) {
      const allowed = this.onBeforeNextRoundCallback(`multiworm-match-${this.matchNumber}`);
      if (!allowed) return;
    }
    this.matchNumber += 1;
    this.generateTerrain();
    this.initSkyBackdrop();
    this.players = [];
    this.tombstones = [];
    this.mines = [];
    this.rockets = [];
    this.particles = [];
    this.confetti = [];
    this.floatingTexts = [];
    this.fireQueue = [];
    this.activeSequentialShooter = null;
    this.preFirePause = 0;
    this.nextRoundTimeLeft = 0;
    this.lastNextRoundSec = 0;
    this.aimHelpPopup = null;
    this.matchStarted = false;
    this.chatLog = [];
    this.killFeed = [];
    this.roundKills = [];
    this.roundPopup = null;
    this.phase = 'JOINING';
    this.round = 1;
    this.winner = null;
    this.winningTeamIndex = null;
    this.isDraw = false;
    this.finalTwoRounds = 0;
    this.suddenDeathActive = false;
    this.risingWaterActive = false;
    this.waterY = MW_WATER_Y;
    this.targetWaterY = MW_WATER_Y;
    this.waterRiseStage = 0;
    this.screenShake = 0;
    this.rollWind();
    if (!keepEmpty) {
      this.showBanner('NEW MATCH!', 'Type !join in chat to drop in', '#38bdf8', 1.8);
    }
    this.markHudDirty(true);
  }

  // ============================================================
  // INTERACTIVE STEP-BY-STEP TUTORIAL DEMO MODE (MANUAL SWITCH)
  // ============================================================

  public startTutorialDemo() {
    if (!this.tutorial?.active) {
      this.savedPreTutorialSettings = { ...this.settings };
      this.settings = {
        ...this.settings,
        showAimPreviews: true,
        showTopRoster: true,
        windEnabled: true,
        skyMinesEnabled: true,
        selfDamage: false,
        teamCount: 0,
        trajectoryLength: 75,
        startingHealth: 100,
        explosionDamage: 65,
        sequentialFire: false,
      };
    }
    this.setTutorialStep(0);
  }

  public stopTutorialDemo() {
    this.tutorial = null;
    this.tutorialActions = [];
    if (this.savedPreTutorialSettings) {
      // Preserve live host adjustments to wormSize and muted
      const liveWormSize = this.settings.wormSize;
      const liveMuted = this.settings.muted;
      this.settings = {
        ...this.savedPreTutorialSettings,
        wormSize: liveWormSize,
        muted: liveMuted,
      };
      this.savedPreTutorialSettings = null;
    }
    this.matchStarted = false;
    this.newGame(true);
    this.showBanner('LOBBY READY!', 'Type !join in chat  ·  Press Start Aiming', '#F6C915', 2.0);
    this.markHudDirty(true);
  }

  public nextTutorialStep() {
    if (!this.tutorial?.active) {
      this.startTutorialDemo();
      return;
    }
    if (this.tutorial.stepIndex < TUTORIAL_STEP_DEFS.length - 1) {
      this.setTutorialStep(this.tutorial.stepIndex + 1);
    }
  }

  public prevTutorialStep() {
    if (!this.tutorial?.active) return;
    if (this.tutorial.stepIndex > 0) {
      this.setTutorialStep(this.tutorial.stepIndex - 1);
    }
  }

  public replayTutorialStep() {
    if (!this.tutorial?.active) {
      this.startTutorialDemo();
      return;
    }
    this.setTutorialStep(this.tutorial.stepIndex);
  }

  private scheduleTutorialAction(atSeconds: number, run: () => void) {
    this.tutorialActions.push({ at: atSeconds, run });
  }

  private setTutorialChatBubble(nickname: string, text: string) {
    if (!this.tutorial) return;
    this.tutorial = {
      ...this.tutorial,
      chatDemo: { nickname, text },
    };
    this.addChatEntry(nickname, text, 'aim');
    this.markHudDirty(true);
  }

  private spawnTutorialWorm(
    nickname: string,
    x: number,
    paletteIndex: number,
    facing: 1 | -1,
    opts?: { dropHeight?: number; hp?: number; tombstoneId?: TombstoneCosmeticId }
  ): MultiWormPlayer {
    const sy = this.findSurfaceY(x, 380);
    const groundY = sy > 0 && sy < MW_WATER_Y - 20 ? sy - 1 : 740;
    const dropH = opts?.dropHeight ?? 0;
    const startHp = opts?.hp ?? 100;
    const palette = WORM_PALETTE[paletteIndex % WORM_PALETTE.length];
    const initialAngle = 52;
    const player: MultiWormPlayer = {
      id: `tut_${nickname.toLowerCase()}_${Math.random().toString(36).slice(2, 6)}`,
      key: nickname.toLowerCase(),
      nickname,
      tiktokUsername: nickname,
      isBot: nickname !== 'You',
      paletteIndex,
      palette,
      teamIndex: null,
      tombstoneId: opts?.tombstoneId || 'classic_stone',
      avatarUrl: null,
      avatarImg: null,
      avatarLoaded: false,
      x,
      y: groundY - dropH,
      vx: 0,
      vy: 0,
      alive: true,
      hp: startHp,
      maxHp: 100,
      hurtFlash: 0,
      falling: dropH > 0,
      ragdoll: false,
      splashedOut: false,
      rot: 0,
      vrot: 0,
      facing,
      angle: initialAngle,
      displayAngle: this.getWorldAngle(facing, initialAngle),
      power: 68,
      hasAimThisRound: false,
      hasJumpedThisRound: false,
      hasEverAimed: false,
      aimFlash: 0,
      recoil: 0,
      blinkTimer: 1.8 + Math.random() * 2.5,
      blinkDuration: 0,
      bobPhase: Math.random() * Math.PI * 2,
      kills: 0,
      botAimDelay: 0,
      pendingLaunchDelay: 0,
      skippedRound: false,
      lastCommandAt: this.time,
    };
    this.players.push(player);
    return player;
  }

  private resetTutorialStage(seed = 424242, variance = 92) {
    this.tutorialActions = [];
    this.generateTerrain(seed, variance);
    this.initSkyBackdrop();
    this.players = [];
    this.tombstones = [];
    this.mines = [];
    this.rockets = [];
    this.particles = [];
    this.confetti = [];
    this.floatingTexts = [];
    this.fireQueue = [];
    this.activeSequentialShooter = null;
    this.preFirePause = 0;
    this.nextRoundTimeLeft = 0;
    this.lastNextRoundSec = 0;
    this.aimHelpPopup = null;
    this.roundPopup = null;
    this.banner = null;
    this.winner = null;
    this.winningTeamIndex = null;
    this.isDraw = false;
    this.finalTwoRounds = 0;
    this.suddenDeathActive = false;
    this.risingWaterActive = false;
    this.waterY = MW_WATER_Y;
    this.targetWaterY = MW_WATER_Y;
    this.waterRiseStage = 0;
    this.screenShake = 0;
    this.chatLog = [];
    this.killFeed = [];
    this.roundKills = [];
    this.matchStarted = false;
    this.round = 1;
    this.wind = 0;
  }

  private findTerrainPeak(minX: number, maxX: number): { x: number; y: number } {
    let bestX = Math.round((minX + maxX) / 2);
    let bestY = MW_WATER_Y;
    for (let x = minX; x <= maxX; x += 6) {
      const y = this.findSurfaceY(x, 380);
      if (y > 460 && y < bestY) {
        bestY = y;
        bestX = x;
      }
    }
    return { x: bestX, y: bestY };
  }

  private findTerrainValley(minX: number, maxX: number): { x: number; y: number } {
    let bestX = Math.round((minX + maxX) / 2);
    let bestY = 0;
    for (let x = minX; x <= maxX; x += 6) {
      const y = this.findSurfaceY(x, 380);
      if (y > bestY && y < MW_WATER_Y - 24) {
        bestY = y;
        bestX = x;
      }
    }
    return { x: bestX, y: bestY || 820 };
  }

  private solveDemoShot(
    shooter: MultiWormPlayer,
    targetX: number,
    targetY: number
  ): { facing: 1 | -1; angle: number; power: number } {
    const facing: 1 | -1 = targetX >= shooter.x ? 1 : -1;
    const scale = this.getWormScale();
    const startX = shooter.x;
    const startY = shooter.y - 16 * scale;
    let bestAngle = 48;
    let bestPower = 70;
    let bestDist = Infinity;

    for (let angle = 24; angle <= 74; angle += 3) {
      const worldRad = (this.getWorldAngle(facing, angle) * Math.PI) / 180;
      const cosA = Math.cos(worldRad);
      const sinA = Math.sin(worldRad);
      for (let power = 34; power <= 96; power += 3) {
        const speed = 280 + (power / 100) * 690;
        let x = startX + cosA * 22 * scale;
        let y = startY - sinA * 22 * scale;
        let vx = cosA * speed;
        let vy = -sinA * speed;
        const stepDt = 1 / 45;
        let minStepDist = Infinity;
        for (let step = 0; step < 190; step++) {
          const windAx = this.getWindAccelAtY(y);
          vx += windAx * stepDt;
          vy += MW_GRAVITY * stepDt;
          x += vx * stepDt;
          y += vy * stepDt;
          const d = Math.hypot(x - targetX, y - (targetY - 12));
          if (d < minStepDist) minStepDist = d;
          if (x < 0 || x > MW_W || y > MW_WATER_Y + 20) break;
          if (step > 4 && this.isSolid(x, y)) break;
        }
        if (minStepDist < bestDist) {
          bestDist = minStepDist;
          bestAngle = angle;
          bestPower = power;
        }
      }
    }
    return { facing, angle: bestAngle, power: bestPower };
  }

  public setTutorialStep(rawIndex: number) {
    const idx = Math.max(0, Math.min(TUTORIAL_STEP_DEFS.length - 1, Math.floor(rawIndex)));
    const def = TUTORIAL_STEP_DEFS[idx];

    this.resetTutorialStage(424242, 92);
    this.tutorial = {
      active: true,
      stepIndex: idx,
      totalSteps: TUTORIAL_STEP_DEFS.length,
      title: def.title,
      command: def.command,
      subtitle: def.subtitle,
      accent: def.accent,
      chatDemo: null,
      stepElapsed: 0,
    };

    const leftPeak = this.findTerrainPeak(190, 340);

    if (idx === 0) {
      // STEP 1: !join — drop hero worm into the lobby
      this.phase = 'JOINING';
      this.wind = 0;
      this.spawnTutorialWorm('Rival', 670, 0, -1, { tombstoneId: 'royal_throne' });
      this.spawnTutorialWorm('Blaster', 855, 5, -1, { tombstoneId: 'neon_holo' });

      this.scheduleTutorialAction(0.45, () => {
        this.setTutorialChatBubble('You', '!join');
        const hero = this.spawnTutorialWorm('You', leftPeak.x, 2, 1, {
          dropHeight: 145,
          tombstoneId: 'diamond_trophy',
        });
        this.sfx.playJoin();
        this.spawnJoinBurst(hero.x, leftPeak.y - 25, hero.palette.body);
        this.addFloatingText(hero.x, leftPeak.y - 68, 'JOINED!', '#4ade80', 28);
      });
    } else if (idx === 1) {
      // STEP 2: Face left / right + Jump once per turn
      this.phase = 'AIMING';
      this.matchStarted = true;
      this.aimTimeLeft = 30;
      this.wind = 0;
      const startX = Math.max(170, leftPeak.x - 45);
      const hero = this.spawnTutorialWorm('You', startX, 2, 1, { tombstoneId: 'diamond_trophy' });
      this.spawnTutorialWorm('Rival', 670, 0, -1, { tombstoneId: 'royal_throne' });
      this.spawnTutorialWorm('Blaster', 855, 5, -1, { tombstoneId: 'neon_holo' });

      this.scheduleTutorialAction(0.4, () => {
        this.setTutorialChatBubble('You', 'left');
        this.setPlayerDirection(hero, -1, false);
      });
      this.scheduleTutorialAction(1.3, () => {
        this.setTutorialChatBubble('You', 'jump right');
        this.jumpPlayer(hero, 1);
      });
    } else if (idx === 2) {
      // STEP 3: Aim with angle & power + wind awareness
      this.phase = 'AIMING';
      this.matchStarted = true;
      this.aimTimeLeft = 24;
      this.wind = 2.1;
      const hero = this.spawnTutorialWorm('You', leftPeak.x, 2, 1, { tombstoneId: 'diamond_trophy' });
      const rival = this.spawnTutorialWorm('Rival', 670, 0, -1, { tombstoneId: 'royal_throne' });
      this.spawnTutorialWorm('Blaster', 855, 5, -1, { tombstoneId: 'neon_holo' });

      const solved = this.solveDemoShot(hero, rival.x, rival.y);
      this.scheduleTutorialAction(0.35, () => {
        this.setTutorialChatBubble('You', '45 55');
        this.setPlayerAim(hero, 45, 55, false, 1);
      });
      this.scheduleTutorialAction(1.75, () => {
        const dirWord = solved.facing === 1 ? 'right' : 'left';
        this.setTutorialChatBubble('You', `${dirWord} ${solved.angle} ${solved.power}`);
        this.setPlayerAim(hero, solved.angle, solved.power, false, solved.facing);
      });
    } else if (idx === 3) {
      // STEP 4: Fire rockets, blast craters & drop Avatar Shop Tombstone
      this.phase = 'AIMING';
      this.matchStarted = true;
      this.aimTimeLeft = 3;
      this.wind = 1.6;
      const hero = this.spawnTutorialWorm('You', leftPeak.x, 2, 1, { tombstoneId: 'diamond_trophy' });
      const rival = this.spawnTutorialWorm('Rival', 670, 0, -1, {
        hp: 50,
        tombstoneId: 'royal_throne',
      });
      this.spawnTutorialWorm('Blaster', 870, 5, -1, { tombstoneId: 'neon_holo' });

      const solved = this.solveDemoShot(hero, rival.x, rival.y);
      this.setPlayerAim(hero, solved.angle, solved.power, true, solved.facing);
      this.setPlayerAim(rival, 58, 56, true, -1);

      this.scheduleTutorialAction(0.25, () => {
        this.setTutorialChatBubble('You', `right ${solved.angle} ${solved.power}`);
      });
      this.scheduleTutorialAction(0.9, () => {
        this.phase = 'FIRING';
        this.preFirePause = 0;
        this.fireQueue = [];
        this.firingSettleTimer = 0;
        this.launchRocket(hero);
        this.launchRocket(rival);
        this.markHudDirty(true);
      });
    } else if (idx === 4) {
      // STEP 5: Sudden Death Round 3 — Sky Landmines drop & shockwave bounce
      this.phase = 'AIMING';
      this.matchStarted = true;
      this.round = 4;
      this.aimTimeLeft = 22;
      this.finalTwoRounds = 3;
      this.suddenDeathActive = true;
      this.wind = -0.6;
      const hero = this.spawnTutorialWorm('You', leftPeak.x, 2, 1, { tombstoneId: 'diamond_trophy' });
      this.spawnTutorialWorm('Blaster', 855, 5, -1, { tombstoneId: 'neon_holo' });

      this.scheduleTutorialAction(0.2, () => {
        this.dropSkyLandmines(6);
        this.sfx.playMineAlert();
        this.setTutorialChatBubble('Sudden Death', 'Round 3 of Sudden Death — 6 Sky Mines!');
      });
      this.scheduleTutorialAction(2.1, () => {
        const targetMine =
          this.mines.find((m) => m.x > 460 && m.x < 790) || this.mines[0];
        if (targetMine && hero.alive) {
          const solved = this.solveDemoShot(hero, targetMine.x, targetMine.y);
          this.setPlayerAim(hero, solved.angle, solved.power, false, solved.facing);
          this.setTutorialChatBubble('You', `right ${solved.angle} ${solved.power}`);
        }
      });
      this.scheduleTutorialAction(2.75, () => {
        if (hero.alive) {
          this.phase = 'FIRING';
          this.preFirePause = 0;
          this.fireQueue = [];
          this.launchRocket(hero);
          this.markHudDirty(true);
        }
      });
    } else if (idx === 5) {
      // STEP 6: Sudden Death Round 5+ — Rising Tide drowns lower worm -> Victory!
      this.phase = 'AIMING';
      this.matchStarted = true;
      this.round = 6;
      this.aimTimeLeft = 18;
      this.finalTwoRounds = 5;
      this.suddenDeathActive = true;
      this.risingWaterActive = true;
      this.waterRiseStage = 1;
      this.wind = 0.8;

      const lowSpot = this.findTerrainValley(640, 880);
      // Carve a natural coastal dip if needed so Blaster is clearly lower than You
      if (lowSpot.y < leftPeak.y + 115) {
        this.carveCrater(lowSpot.x, lowSpot.y + 20, 74, 99123, false);
        this.carveCrater(lowSpot.x, lowSpot.y + 52, 68, 99124, false);
      }
      const hero = this.spawnTutorialWorm('You', leftPeak.x, 2, 1, { tombstoneId: 'diamond_trophy' });
      const blaster = this.spawnTutorialWorm('Blaster', lowSpot.x, 5, -1, {
        tombstoneId: 'neon_holo',
      });
      const targetRiseY = Math.max(hero.y + 68, Math.min(MW_WATER_Y - 110, blaster.y - 26));

      this.scheduleTutorialAction(0.45, () => {
        this.targetWaterY = targetRiseY;
        this.sfx.playWaterRise();
        this.setTutorialChatBubble('Rising Tide', 'Round 5 of Sudden Death — water rising!');
      });
      this.scheduleTutorialAction(2.55, () => {
        if (hero.alive) {
          this.sfx.playVictory();
          this.spawnVictoryConfetti(120);
          this.addFloatingText(hero.x, hero.y - 54, 'VICTORY!', '#F6C915', 34);
          this.setTutorialChatBubble('MultiWorm', 'You survived the Rising Tide — WINNER!');
        }
      });
    }

    this.markHudDirty(true);
  }

  public regenerateTerrainOnly(silent = false) {
    this.generateTerrain();
    this.players.forEach((p) => {
      if (p.alive) {
        const sy = this.findSurfaceY(p.x, 420);
        if (sy > 0 && sy < MW_WATER_Y - 40) {
          p.y = sy - 1;
          p.vy = 0;
          p.falling = false;
        } else {
          const spot = this.findSafeSpawnX();
          p.x = spot.x;
          p.y = spot.y - 1;
          p.vy = 0;
          p.falling = false;
        }
      }
    });
    if (!silent) {
      this.showBanner('NEW ISLAND!', `Terrain variance ${this.settings.terrainVariance}%`, '#4ade80', 1.2);
    }
    this.markHudDirty();
  }

  // ============================================================
  // WEAPONS, EXPLOSIONS & ELIMINATIONS
  // ============================================================

  private launchRocket(player: MultiWormPlayer) {
    const scale = this.getWormScale();
    const worldAngle = this.getWorldAngle(player.facing, player.angle);
    player.displayAngle = worldAngle;
    const rad = (worldAngle * Math.PI) / 180;
    const speed = 340 + ((player.power - 10) / 90) * (1220 - 340);
    const muzzleDist = 30 * scale;
    const shoulderY = player.y - 18 * scale;
    const sx = player.x + Math.cos(rad) * muzzleDist;
    const sy = shoulderY - Math.sin(rad) * muzzleDist;

    this.rockets.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: player.id,
      ownerName: player.nickname,
      ownerTeam: player.teamIndex,
      color: player.palette.body,
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      vx: Math.cos(rad) * speed,
      vy: -Math.sin(rad) * speed,
      age: 0,
      trailTimer: 0,
      submerged: false,
      splashTriggered: false,
    });

    player.recoil = 1.0;
    this.sfx.playLaunch();

    for (let i = 0; i < 6; i++) {
      const spread = (Math.random() - 0.5) * 0.7;
      const sp = 55 + Math.random() * 110;
      this.particles.push({
        type: 'smoke',
        x: sx,
        y: sy,
        vx: Math.cos(rad + spread) * sp,
        vy: -Math.sin(rad + spread) * sp,
        r: 7 + Math.random() * 6,
        color: i < 2 ? '#fde047' : '#e2e8f0',
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        gravity: -40,
      });
    }
  }

  private spawnJoinBurst(x: number, y: number, color: string, broadcast = true) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sp = 70 + Math.random() * 90;
      this.particles.push({
        type: 'spark',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: 4 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        gravity: 220,
      });
    }
    if (broadcast) {
      this.pushFxEvent({ kind: 'join', x, y, color });
    }
  }

  private spawnSplash(x: number, y = this.waterY, broadcast = true) {
    const sy = Number.isFinite(y) ? y : this.waterY;
    this.sfx.playSplash();
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.7);
      const sp = 140 + Math.random() * 290;
      this.particles.push({
        type: 'spark',
        x: x + (Math.random() - 0.5) * 24,
        y: sy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 4 + Math.random() * 7,
        color: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
        life: 0.55 + Math.random() * 0.4,
        maxLife: 0.95,
        gravity: 680,
      });
    }
    if (broadcast) {
      this.pushFxEvent({ kind: 'splash', x, y: sy });
    }
  }

  private spawnExplosionFx(x: number, y: number, craterR: number) {
    const blastR = Math.round(craterR * 1.28);
    const radiusScale = craterR / MW_CRATER_RADIUS;
    this.screenShake = Math.min(30, this.screenShake + 12 * Math.max(0.7, radiusScale));

    this.particles.push({
      type: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      r: 14,
      maxR: blastR * 1.45,
      color: '#fef08a',
      life: 0.32,
      maxLife: 0.32,
      gravity: 0,
    });

    this.particles.push({
      type: 'flash',
      x,
      y,
      vx: 0,
      vy: 0,
      r: craterR * 1.15,
      color: '#ffffff',
      life: 0.22,
      maxLife: 0.22,
      gravity: 0,
    });

    const smokeCount = Math.max(12, Math.min(30, Math.round(18 * radiusScale)));
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (60 + Math.random() * 240) * Math.max(0.75, radiusScale);
      const colors = ['#fff7ed', '#facc15', '#fb923c', '#ef4444', '#475569'];
      this.particles.push({
        type: 'smoke',
        x: x + (Math.random() - 0.5) * 20 * radiusScale,
        y: y + (Math.random() - 0.5) * 20 * radiusScale,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        r: (14 + Math.random() * 22) * Math.max(0.75, Math.sqrt(radiusScale)),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        gravity: -55,
      });
    }

    const debrisCount = Math.max(12, Math.min(34, Math.round(20 * radiusScale)));
    for (let i = 0; i < debrisCount; i++) {
      const a = -Math.PI * Math.random() * 1.15 + 0.08;
      const sp = (160 + Math.random() * 380) * Math.max(0.75, Math.sqrt(radiusScale));
      this.particles.push({
        type: 'debris',
        x,
        y,
        vx: Math.cos(a) * sp + (Math.random() - 0.5) * 90,
        vy: Math.sin(a) * sp - 90,
        r: 4 + Math.random() * 7,
        color: i % 4 === 0 ? '#4ade80' : i % 2 === 0 ? '#7c4c28' : '#472914',
        life: 0.7 + Math.random() * 0.65,
        maxLife: 1.35,
        gravity: 780,
      });
    }
  }

  private spawnElimBurst(x: number, y: number, color: string, broadcast = true) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 110 + Math.random() * 220;
      this.particles.push({
        type: 'spark',
        x,
        y: y - 14,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 90,
        r: 5 + Math.random() * 5,
        color: i % 2 === 0 ? color : '#fef08a',
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        gravity: 360,
      });
    }
    if (broadcast) {
      this.pushFxEvent({ kind: 'elim_burst', x, y, color });
    }
  }

  private spawnVictoryConfetti(count = 110) {
    const colors = ['#F6C915', '#fb7185', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c', '#ffffff'];
    this.confetti = [];
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: Math.random() * MW_W,
        y: -20 - Math.random() * 520,
        vx: (Math.random() - 0.5) * 140,
        vy: 140 + Math.random() * 260,
        w: 10 + Math.random() * 10,
        h: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        color: colors[i % colors.length],
      });
    }
  }

  private spawnTombstoneForWorm(victim: MultiWormPlayer) {
    if (victim.y >= this.waterY + 6) return;
    const styleId = victim.isBot
      ? victim.tombstoneId
      : this.resolveTombstoneForPlayer(false, victim.tiktokUsername, victim.nickname);
    this.tombstones.push({
      id: `grave_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: victim.id,
      nickname: victim.nickname,
      styleId: styleId || 'classic_stone',
      x: Math.max(24, Math.min(MW_W - 24, victim.x)),
      y: victim.y,
      vy: 0,
      rot: (Math.random() - 0.5) * 0.14,
      falling: true,
      submerged: false,
      splashTriggered: false,
      accentColor: victim.palette.body,
    });
  }

  private eliminateWorm(
    victim: MultiWormPlayer,
    killerName: string | null,
    reason: 'blast' | 'water' | 'mine' = 'blast',
    blastX = victim.x,
    blastY = victim.y
  ) {
    if (!victim.alive) return;
    victim.alive = false;
    victim.hp = 0;
    victim.ragdoll = true;

    const dx = victim.x - blastX;
    const dy = victim.y - blastY;
    const dist = Math.max(12, Math.hypot(dx, dy));

    if (reason === 'water') {
      victim.vx = (Math.random() - 0.5) * 90;
      victim.vy = 120;
      victim.vrot = (Math.random() - 0.5) * 6;
      this.addKillEntry(`${victim.nickname} drowned in the sea`, '#7dd3fc');
      this.roundKills.push({
        type: 'water',
        killer: null,
        victim: victim.nickname,
        killerColor: '#38bdf8',
        victimColor: victim.palette.body,
      });
      this.addFloatingText(victim.x, this.waterY - 30, 'SPLASH!', '#38bdf8', 30);
    } else {
      // Drop the player's equipped Avatar Shop tombstone at their death spot
      this.spawnTombstoneForWorm(victim);

      const launchSpeed = 420 + Math.random() * 240;
      victim.vx = (dx / dist) * launchSpeed * 0.85 + (Math.random() - 0.5) * 180;
      victim.vy = -440 - Math.random() * 260;
      victim.vrot = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 7);
      this.sfx.playElimination();
      this.spawnElimBurst(victim.x, victim.y, victim.palette.body);

      if (reason === 'mine') {
        this.addKillEntry(`${victim.nickname} stepped on a Sky Mine!`, '#fb7185');
        this.roundKills.push({
          type: 'mine',
          killer: 'Sky Mine',
          victim: victim.nickname,
          killerColor: '#ef4444',
          victimColor: victim.palette.body,
        });
        this.addFloatingText(victim.x, victim.y - 42, 'MINE KO!', '#ef4444', 32);
      } else if (killerName && killerName.toLowerCase() === victim.nickname.toLowerCase()) {
        this.addKillEntry(`${victim.nickname} self-KO'd!`, '#fcd34d');
        this.roundKills.push({
          type: 'self',
          killer: victim.nickname,
          victim: victim.nickname,
          killerColor: victim.palette.body,
          victimColor: victim.palette.body,
        });
        this.addFloatingText(victim.x, victim.y - 40, 'SELF-KO!', '#F6C915', 30);
      } else if (killerName) {
        const killer = this.players.find((p) => p.nickname === killerName);
        if (killer) killer.kills += 1;
        this.addKillEntry(`${killerName} blasted ${victim.nickname}`, '#fda4af');
        this.roundKills.push({
          type: 'kill',
          killer: killerName,
          victim: victim.nickname,
          killerColor: killer ? killer.palette.body : '#F6C915',
          victimColor: victim.palette.body,
        });
        this.addFloatingText(victim.x, victim.y - 40, 'KO!', '#ff6b6b', 32);
      } else {
        this.addKillEntry(`${victim.nickname} eliminated`, '#fda4af');
        this.roundKills.push({
          type: 'elim',
          killer: null,
          victim: victim.nickname,
          killerColor: '#fda4af',
          victimColor: victim.palette.body,
        });
        this.addFloatingText(victim.x, victim.y - 40, 'KO!', '#ff6b6b', 32);
      }
    }
    this.markHudDirty(true);
  }

  private explode(
    x: number,
    y: number,
    rocket: MultiWormRocket | null,
    options?: { isMine?: boolean; isMidAir?: boolean; radiusOverride?: number }
  ) {
    const craterR = options?.radiusOverride ?? this.settings.explosionRadius;
    const blastR = Math.round(craterR * 1.28);
    this.carveCrater(x, y, craterR);
    if (!options?.isMidAir) {
      this.sfx.playExplosion();
    }
    this.spawnExplosionFx(x, y, craterR);
    this.pushFxEvent({ kind: 'explosion', x, y, r: craterR });

    const baseDamage = options?.isMine
      ? Math.max(this.settings.explosionDamage, 75)
      : Math.max(1, this.settings.explosionDamage);

    let killsThisBlast = 0;
    const scale = this.getWormScale();
    const maxHitR = blastR + 14 * scale;

    for (const p of this.players) {
      if (!p.alive) continue;
      if (!this.settings.selfDamage && rocket && p.id === rocket.ownerId) continue;
      if (
        this.settings.teamCount > 0 &&
        !this.settings.friendlyFire &&
        rocket &&
        rocket.ownerTeam !== null &&
        p.teamIndex === rocket.ownerTeam &&
        p.id !== rocket.ownerId
      ) {
        continue;
      }

      const wy = p.y - 14 * scale;
      const dx = p.x - x;
      const dy = wy - y;
      const dist = Math.hypot(dx, dy);
      if (dist <= maxHitR) {
        const falloff = Math.max(0.4, 1 - (dist / Math.max(1, maxHitR)) * 0.6);
        const dmg = Math.max(1, Math.round(baseDamage * falloff));
        p.hp = Math.max(0, p.hp - dmg);
        p.hurtFlash = 1.0;

        if (p.hp <= 0) {
          this.eliminateWorm(
            p,
            rocket ? rocket.ownerName : null,
            options?.isMine ? 'mine' : 'blast',
            x,
            y
          );
          killsThisBlast += 1;
        } else {
          // Surviving hit: play damage thump, show -HP floating text, and apply knockback!
          this.sfx.playDamageHit();
          this.addFloatingText(p.x, p.y - 44 * scale, `-${dmg} HP`, '#fbbf24', 24);
          const safeDist = Math.max(10, dist);
          const kb = (220 + 200 * falloff);
          p.vx += (dx / safeDist) * kb * 0.72;
          p.vy = Math.min(p.vy, -(210 + 180 * falloff));
          p.falling = true;
        }
      }
    }

    // Shockwave interaction with active landmines
    if (this.mines.length > 0 && this.explosionDepth < 8) {
      const chainDetonate: Array<{ x: number; y: number }> = [];
      const shockR = blastR * 2.25;
      for (let i = this.mines.length - 1; i >= 0; i--) {
        const m = this.mines[i];
        const mdx = m.x - x;
        const mdy = m.y - y;
        const mdist = Math.hypot(mdx, mdy);
        if (mdist <= craterR * 0.85) {
          chainDetonate.push({ x: m.x, y: m.y });
          this.mines.splice(i, 1);
        } else if (mdist <= shockR) {
          const frac = 1 - mdist / shockR;
          const safeD = Math.max(12, mdist);
          const impulse = 320 + 540 * frac;
          m.vx += (mdx / safeD) * impulse + (Math.random() - 0.5) * 60;
          m.vy += (mdy / safeD) * impulse - (250 + 230 * frac);
          m.vrot = (m.vx >= 0 ? 1 : -1) * (6 + Math.random() * 9);
          m.settled = false;
          m.disturbed = true;
          m.settleTimer = 0;
        }
      }
      if (chainDetonate.length > 0) {
        this.explosionDepth += 1;
        for (const pt of chainDetonate) {
          this.explode(pt.x, pt.y, null, { isMine: true });
        }
        this.explosionDepth -= 1;
      }
    }

    if (killsThisBlast >= 2) {
      this.showBanner(
        killsThisBlast >= 3 ? `${killsThisBlast}x MEGA KO!` : 'DOUBLE KO!',
        rocket ? `by ${rocket.ownerName}` : options?.isMine ? 'Sky Mine Chain!' : '',
        '#fb7185',
        1.4
      );
    }
    this.markHudDirty();
  }

  // ============================================================
  // FIXED-TIMESTEP PHYSICS UPDATE (HOST) & SMOOTH VISUAL TICK (OVERLAY)
  // ============================================================

  public updatePhysics(dt: number) {
    this.time += dt;
    this.updateAmbientVisuals(dt);

    if (this.isOverlayMode) {
      // Smoothly interpolate rising water level in overlay
      if (Math.abs(this.waterY - this.targetWaterY) > 0.3) {
        this.waterY += (this.targetWaterY - this.waterY) * Math.min(1, dt * 8);
      } else {
        this.waterY = this.targetWaterY;
      }

      // Smoothly extrapolate live rockets and animate worms/particles between network snapshots
      for (const r of this.rockets) {
        if (r.submerged || r.y >= this.waterY) {
          r.vx *= Math.max(0, 1 - 2.4 * dt);
          r.vy += MW_GRAVITY * 0.35 * dt;
        } else {
          r.vx += this.getWindAccelAtY(r.y) * dt;
          r.vy += MW_GRAVITY * dt;
        }
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.trailTimer -= dt;
        if (r.trailTimer <= 0 && r.y > -40 && r.y < MW_H - 10) {
          r.trailTimer = r.y >= this.waterY ? 0.03 : 0.022;
          const isSub = r.y >= this.waterY;
          this.particles.push({
            type: 'smoke',
            x: r.x,
            y: r.y,
            vx: (Math.random() - 0.5) * 18 + (isSub ? 0 : this.getWindAccelAtY(r.y) * 0.08),
            vy: isSub ? -35 - Math.random() * 25 : (Math.random() - 0.5) * 18 - 10,
            r: isSub ? 3.5 + Math.random() * 3.5 : 5 + Math.random() * 5,
            color: isSub ? 'rgba(224, 242, 254, 0.72)' : 'rgba(241, 245, 249, 0.75)',
            life: 0.32 + Math.random() * 0.22,
            maxLife: 0.54,
            gravity: isSub ? -42 : -18,
          });
        }
      }
      if (this.phase === 'AIMING' && this.settings.aimCountdown > 0 && this.aimTimeLeft > 0) {
        this.aimTimeLeft = Math.max(0, this.aimTimeLeft - dt);
      }
      if (this.phase === 'ROUND_OVER' && !this.winner && !this.isDraw && this.nextRoundTimeLeft > 0) {
        this.nextRoundTimeLeft = Math.max(0, this.nextRoundTimeLeft - dt);
      }
      if (this.aimHelpPopup) {
        this.aimHelpPopup.timer = Math.max(0, this.aimHelpPopup.timer - dt);
        if (this.aimHelpPopup.timer <= 0) this.aimHelpPopup = null;
      }
      if (this.banner) {
        this.banner.timer -= dt;
        if (this.banner.timer <= 0) this.banner = null;
      }
      if (this.tutorial?.active) {
        this.tutorial.stepElapsed += dt;
      }
      for (const p of this.players) {
        p.aimFlash = Math.max(0, p.aimFlash - dt * 2.4);
        p.recoil = Math.max(0, p.recoil - dt * 5.5);
        p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2.6);
        const targetWorldAngle = this.getWorldAngle(p.facing, p.angle);
        p.displayAngle += (targetWorldAngle - p.displayAngle) * Math.min(1, dt * 14);
        if (p.alive) {
          p.blinkTimer -= dt;
          if (p.blinkTimer <= 0) {
            p.blinkDuration = 0.13;
            p.blinkTimer = 2.2 + Math.random() * 3.8;
          }
          if (p.blinkDuration > 0) p.blinkDuration -= dt;
        }
      }
      return;
    }

    // Tick scripted tutorial step actions (never uses setTimeout so step switches are instant & clean)
    if (this.tutorial?.active) {
      this.tutorial.stepElapsed += dt;
      while (
        this.tutorialActions.length > 0 &&
        this.tutorialActions[0].at <= this.tutorial.stepElapsed
      ) {
        const nextAction = this.tutorialActions.shift();
        nextAction?.run();
      }
    }

    // Smoothly animate Rising Tide toward targetWaterY (host)
    if (this.waterY > this.targetWaterY && !this.winner && !this.isDraw) {
      const waterSpeed = this.tutorial?.active ? 88 : 52;
      this.waterY = Math.max(this.targetWaterY, this.waterY - waterSpeed * dt);
      if (Math.random() < 0.35) {
        this.particles.push({
          type: 'spark',
          x: 24 + Math.random() * (MW_W - 48),
          y: this.waterY + 2,
          vx: (Math.random() - 0.5) * 35,
          vy: -35 - Math.random() * 45,
          r: 3 + Math.random() * 4,
          color: '#e0f2fe',
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          gravity: 140,
        });
      }
      this.markHudDirty();
    }

    // Banner timer
    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }

    // Round 1 Aim Help popup countdown
    if (this.aimHelpPopup) {
      this.aimHelpPopup.timer -= dt;
      if (this.aimHelpPopup.timer <= 0 || this.phase !== 'AIMING') {
        this.aimHelpPopup = null;
      }
    }

    // Bots stagger aiming + Aim Lock-In Countdown (paused during manual Tutorial Demo)
    if (this.phase === 'AIMING' && !this.tutorial?.active) {
      this.aimTimer += dt;
      for (const p of this.players) {
        if (p.alive && p.isBot && !p.hasAimThisRound && p.botAimDelay > 0) {
          p.botAimDelay -= dt;
          if (p.botAimDelay <= 0) {
            this.assignBotAim(p, true);
          }
        }
      }

      if (this.settings.aimCountdown > 0) {
        this.aimTimeLeft = Math.max(0, this.aimTimeLeft - dt);
        const currentSec = Math.ceil(this.aimTimeLeft);
        if (currentSec < this.lastCountdownSec && currentSec > 0 && currentSec <= 5) {
          this.sfx.playCountdownTick(currentSec <= 3);
        }
        this.lastCountdownSec = currentSec;
        this.markHudDirty();
        if (this.aimTimeLeft <= 0) {
          this.startFiringPhase(true);
        }
      }
    }

    // Automated inter-round countdown (once match has started, advance rounds until victor/draw)
    if (
      this.matchStarted &&
      this.phase === 'ROUND_OVER' &&
      !this.winner &&
      !this.isDraw &&
      this.nextRoundTimeLeft > 0
    ) {
      this.nextRoundTimeLeft = Math.max(0, this.nextRoundTimeLeft - dt);
      const currentSec = Math.ceil(this.nextRoundTimeLeft);
      if (currentSec < this.lastNextRoundSec && currentSec > 0 && currentSec <= 3) {
        this.sfx.playCountdownTick(currentSec === 1);
      }
      this.lastNextRoundSec = currentSec;
      this.markHudDirty();
      if (this.nextRoundTimeLeft <= 0) {
        this.nextRound();
      }
    }

    // Firing phase launch queue
    if (this.phase === 'FIRING') {
      if (this.preFirePause > 0) {
        this.preFirePause = Math.max(0, this.preFirePause - dt);
      } else if (this.settings.sequentialFire) {
        if (this.rockets.length === 0 && this.fireQueue.length > 0) {
          this.sequentialDelay -= dt;
          if (this.sequentialDelay <= 0) {
            while (this.fireQueue.length > 0) {
              const shooter = this.fireQueue.shift()!;
              if (shooter.alive) {
                this.activeSequentialShooter = shooter;
                this.launchRocket(shooter);
                this.sequentialDelay = 0.42;
                break;
              }
            }
          }
        }
      } else if (this.fireQueue.length > 0) {
        for (let i = this.fireQueue.length - 1; i >= 0; i--) {
          const shooter = this.fireQueue[i];
          shooter.pendingLaunchDelay -= dt;
          if (shooter.pendingLaunchDelay <= 0) {
            this.fireQueue.splice(i, 1);
            if (shooter.alive) {
              this.launchRocket(shooter);
            }
          }
        }
      }
    }

    // Rockets physics (with height-dependent wind, underwater terrain destruction & mine impacts)
    const wormScale = this.getWormScale();
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      r.prevX = r.x;
      r.prevY = r.y;

      const windAx = r.submerged ? 0 : this.getWindAccelAtY(r.y);
      if (r.submerged) {
        r.vx *= Math.max(0, 1 - 2.4 * dt);
        r.vy += MW_GRAVITY * 0.35 * dt;
      } else {
        r.vx += windAx * dt;
        r.vy += MW_GRAVITY * dt;
      }

      const dx = r.vx * dt;
      const dy = r.vy * dt;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(dist / 5));

      let hit = false;
      let hitMineIndex = -1;
      let sunkOut = false;
      let hitX = r.x;
      let hitY = r.y;

      for (let s = 1; s <= steps; s++) {
        const sx = r.prevX + (dx * s) / steps;
        const sy = r.prevY + (dy * s) / steps;

        if (sx <= 4 || sx >= MW_W - 4) {
          hit = true;
          hitX = Math.max(6, Math.min(MW_W - 6, sx));
          hitY = sy;
          break;
        }
        if (sy >= MW_H - 4 || r.age > 9) {
          sunkOut = true;
          break;
        }
        // Rockets entering water splash & dive underwater so they can destroy terrain below water level!
        if (sy >= this.waterY && !r.splashTriggered) {
          r.splashTriggered = true;
          r.submerged = true;
          this.spawnSplash(sx, this.waterY);
          r.vx *= 0.62;
          r.vy *= 0.62;
        }
        if (sy >= 0 && this.isSolid(sx, sy)) {
          hit = true;
          hitX = sx;
          hitY = sy;
          break;
        }

        // Direct hit on any active landmine -> detonate immediately!
        for (let mi = 0; mi < this.mines.length; mi++) {
          const m = this.mines[mi];
          if (Math.hypot(m.x - sx, m.y - sy) <= 18) {
            hit = true;
            hitMineIndex = mi;
            hitX = m.x;
            hitY = m.y;
            break;
          }
        }
        if (hit) break;

        const hitRadius = 19 * wormScale;
        for (const p of this.players) {
          if (!p.alive) continue;
          if (p.id === r.ownerId && r.age < 0.16) continue;
          if (!this.settings.selfDamage && p.id === r.ownerId) continue;
          if (
            this.settings.teamCount > 0 &&
            !this.settings.friendlyFire &&
            r.ownerTeam !== null &&
            p.teamIndex === r.ownerTeam &&
            p.id !== r.ownerId
          ) {
            continue;
          }
          const wy = p.y - 16 * wormScale;
          if (Math.hypot(p.x - sx, wy - sy) <= hitRadius) {
            hit = true;
            hitX = sx;
            hitY = sy;
            break;
          }
        }
        if (hit) break;
      }

      if (sunkOut) {
        this.rockets.splice(i, 1);
        continue;
      }
      if (hit) {
        this.rockets.splice(i, 1);
        if (hitMineIndex >= 0 && hitMineIndex < this.mines.length) {
          this.mines.splice(hitMineIndex, 1);
          this.explode(hitX, hitY, r, { isMine: true });
        } else {
          this.explode(hitX, hitY, r);
        }
        continue;
      }

      r.x += dx;
      r.y += dy;

      if (!r.submerged && r.vy > 120 && r.y > 80 && r.y < this.waterY - 100) {
        this.sfx.playWhistle(Math.min(1, r.vy / 800));
      }

      r.trailTimer -= dt;
      if (r.trailTimer <= 0 && r.y > -40) {
        r.trailTimer = r.submerged ? 0.026 : 0.018;
        this.particles.push({
          type: 'smoke',
          x: r.x,
          y: r.y,
          vx: (Math.random() - 0.5) * 18 + windAx * 0.08,
          vy: r.submerged ? -40 - Math.random() * 26 : (Math.random() - 0.5) * 18 - 10,
          r: r.submerged ? 3.5 + Math.random() * 3.5 : 5 + Math.random() * 5,
          color: r.submerged ? 'rgba(224, 242, 254, 0.78)' : 'rgba(241, 245, 249, 0.75)',
          life: 0.32 + Math.random() * 0.25,
          maxLife: 0.57,
          gravity: r.submerged ? -45 : -18,
        });
      }
    }

    // Mid-air projectile-vs-projectile collisions: colliding rockets blow each other up!
    if (this.rockets.length >= 2) {
      const collidedIndices = new Set<number>();
      const clashPoints: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < this.rockets.length; i++) {
        if (collidedIndices.has(i)) continue;
        const r1 = this.rockets[i];
        for (let j = i + 1; j < this.rockets.length; j++) {
          if (collidedIndices.has(j)) continue;
          const r2 = this.rockets[j];
          if (r1.ownerId === r2.ownerId && Math.min(r1.age, r2.age) < 0.14) continue;
          if (Math.hypot(r1.x - r2.x, r1.y - r2.y) <= 22) {
            collidedIndices.add(i);
            collidedIndices.add(j);
            clashPoints.push({ x: (r1.x + r2.x) * 0.5, y: (r1.y + r2.y) * 0.5 });
            break;
          }
        }
      }
      if (collidedIndices.size > 0) {
        this.rockets = this.rockets.filter((_, idx) => !collidedIndices.has(idx));
        for (const pt of clashPoints) {
          this.sfx.playMidAirClash();
          this.pushFxEvent({ kind: 'midair', x: pt.x, y: pt.y });
          this.addFloatingText(pt.x, pt.y - 18, 'MID-AIR!', '#fde047', 30);
          this.explode(pt.x, pt.y, null, {
            isMidAir: true,
            radiusOverride: Math.round(this.settings.explosionRadius * 0.85),
          });
        }
      }
    }

    // Tombstones physics: drop with destroyed terrain, splash and sink if falling into water
    for (let i = this.tombstones.length - 1; i >= 0; i--) {
      const t = this.tombstones[i];
      const supported =
        this.isSolid(t.x, t.y + 1) ||
        this.isSolid(t.x - 4, t.y + 2) ||
        this.isSolid(t.x + 4, t.y + 2);
      if (!supported) {
        t.falling = true;
        if (t.submerged) {
          t.vy = Math.min(95, t.vy + 180 * dt);
        } else {
          t.vy += MW_WORM_GRAVITY * dt;
        }
        const moveY = t.vy * dt;
        const steps = Math.max(1, Math.ceil(Math.abs(moveY) / 3));
        let landed = false;
        for (let s = 1; s <= steps; s++) {
          const testY = t.y + (moveY * s) / steps;
          if (testY >= this.waterY && !t.splashTriggered) {
            t.splashTriggered = true;
            t.submerged = true;
            t.vy *= 0.3;
            this.spawnSplash(t.x, this.waterY);
          }
          if (testY >= MW_H - 10) {
            t.y = MW_H - 10;
            t.vy = 0;
            t.falling = false;
            landed = true;
            break;
          }
          if (
            this.isSolid(t.x, testY + 1) ||
            this.isSolid(t.x - 4, testY + 1) ||
            this.isSolid(t.x + 4, testY + 1)
          ) {
            t.y = Math.floor(testY);
            t.vy = 0;
            t.falling = false;
            landed = true;
            break;
          }
        }
        if (!landed) {
          t.y += moveY;
        }
      } else {
        t.falling = false;
        t.vy = 0;
        if (t.y >= this.waterY) {
          t.submerged = true;
        }
      }
    }

    // Sudden Death Landmines physics: drop, shockwave launch, wall bounces & settle detonation!
    let anyActiveMines = false;
    const minesToDetonate: Array<{ x: number; y: number }> = [];
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.pulsePhase += dt * 7;

      // Check if an alive worm is touching an armed mine
      let wormTriggered = false;
      if (m.armed) {
        for (const p of this.players) {
          if (!p.alive) continue;
          const wy = p.y - 14 * wormScale;
          if (Math.hypot(p.x - m.x, wy - m.y) <= 20 * wormScale) {
            wormTriggered = true;
            break;
          }
        }
      }
      if (wormTriggered) {
        minesToDetonate.push({ x: m.x, y: m.y });
        this.mines.splice(i, 1);
        continue;
      }

      if (m.settled) {
        const hasGround =
          this.isSolid(m.x, m.y + 5) ||
          this.isSolid(m.x - 5, m.y + 6) ||
          this.isSolid(m.x + 5, m.y + 6);
        if (!hasGround) {
          m.settled = false;
          m.disturbed = true;
          m.settleTimer = 0;
        }
      }

      if (!m.settled) {
        if (m.disturbed || this.phase === 'FIRING') {
          anyActiveMines = true;
        }
        if (m.submerged) {
          m.vx *= Math.max(0, 1 - 3.0 * dt);
          m.vy = Math.min(180, m.vy + 260 * dt);
        } else {
          m.vy += MW_WORM_GRAVITY * dt;
          m.vx *= Math.max(0, 1 - 0.25 * dt);
        }

        const nextX = m.x + m.vx * dt;
        const nextY = m.y + m.vy * dt;
        m.rot += m.vrot * dt;

        // Bounce off left & right arena walls
        if (nextX <= 14) {
          m.x = 14;
          m.vx = Math.abs(m.vx) * 0.78;
          m.vrot = -m.vrot * 0.85;
          this.sfx.playMineBounce();
        } else if (nextX >= MW_W - 14) {
          m.x = MW_W - 14;
          m.vx = -Math.abs(m.vx) * 0.78;
          m.vrot = -m.vrot * 0.85;
          this.sfx.playMineBounce();
        } else {
          m.x = nextX;
        }

        if (nextY >= this.waterY && !m.splashTriggered) {
          m.splashTriggered = true;
          m.submerged = true;
          m.vx *= 0.5;
          m.vy *= 0.45;
          this.spawnSplash(m.x, this.waterY);
        }

        if (nextY >= MW_H - 8) {
          if (m.disturbed) {
            minesToDetonate.push({ x: m.x, y: MW_H - 12 });
          }
          this.mines.splice(i, 1);
          continue;
        }

        // Step vertically for crisp terrain contact
        const moveY = nextY - m.y;
        const steps = Math.max(1, Math.ceil(Math.abs(moveY) / 4));
        let touchedTerrain = false;
        let landY = nextY;
        if (m.vy >= 0) {
          for (let s = 1; s <= steps; s++) {
            const testY = m.y + (moveY * s) / steps;
            if (
              this.isSolid(m.x, testY + 8) ||
              this.isSolid(m.x - 5, testY + 8) ||
              this.isSolid(m.x + 5, testY + 8)
            ) {
              touchedTerrain = true;
              landY = Math.floor(testY);
              break;
            }
          }
        }

        if (touchedTerrain) {
          m.y = landY;
          if (m.disturbed) {
            // Disturbed/shockwaved mines bounce if fast, then explode as soon as they land & settle!
            if (Math.abs(m.vy) > 210 && !m.submerged) {
              m.vy = -m.vy * 0.44;
              m.vx *= 0.72;
              m.vrot *= 0.75;
              this.sfx.playMineBounce();
            } else {
              m.vy = 0;
              m.vx *= 0.55;
              m.vrot *= 0.5;
              m.settleTimer += dt;
              if (Math.abs(m.vx) < 95 || m.settleTimer >= 0.14) {
                minesToDetonate.push({ x: m.x, y: m.y });
                this.mines.splice(i, 1);
                continue;
              }
            }
          } else {
            // Initial sky drop settles armed on terrain
            m.vy = 0;
            m.vx = 0;
            m.vrot = 0;
            m.settled = true;
            m.armed = true;
          }
        } else {
          m.y = nextY;
          // Sidewall terrain deflection when flying horizontally
          if (m.disturbed && Math.abs(m.vx) > 60 && this.isSolid(m.x + Math.sign(m.vx) * 9, m.y)) {
            m.vx = -m.vx * 0.58;
            this.sfx.playMineBounce();
          }
        }
      }
    }

    if (minesToDetonate.length > 0) {
      for (const pt of minesToDetonate) {
        this.explode(pt.x, pt.y, null, { isMine: true });
      }
    }

    // Worms gravity, knockback, blinking, bazooka swing, drowning, ragdoll
    let anyFalling = false;
    let anyDrownedThisTick = false;
    for (const p of this.players) {
      p.aimFlash = Math.max(0, p.aimFlash - dt * 2.4);
      p.recoil = Math.max(0, p.recoil - dt * 5.5);
      p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2.6);

      const targetWorldAngle = this.getWorldAngle(p.facing, p.angle);
      p.displayAngle += (targetWorldAngle - p.displayAngle) * Math.min(1, dt * 14);

      if (p.alive) {
        p.blinkTimer -= dt;
        if (p.blinkTimer <= 0) {
          p.blinkDuration = 0.13;
          p.blinkTimer = 2.2 + Math.random() * 3.8;
        }
        if (p.blinkDuration > 0) p.blinkDuration -= dt;

        // Drown any worm whose terrain was blasted down into the sea or submerged by Rising Tide!
        if (p.y >= this.waterY + 8) {
          p.y = this.waterY + 8;
          this.spawnSplash(p.x, this.waterY);
          this.eliminateWorm(p, null, 'water');
          anyDrownedThisTick = true;
          continue;
        }

        const supported =
          p.vy >= 0 &&
          (this.isSolid(p.x, p.y + 1) ||
            this.isSolid(p.x - 5, p.y + 2) ||
            this.isSolid(p.x + 5, p.y + 2));

        if (!supported || Math.abs(p.vx) > 8) {
          p.falling = true;
          anyFalling = true;

          // Horizontal knockback integration with arena wall clamp & terrain stop
          if (Math.abs(p.vx) > 1) {
            const nextX = Math.max(16, Math.min(MW_W - 16, p.x + p.vx * dt));
            if (!this.isSolid(nextX, p.y - 10)) {
              p.x = nextX;
            } else {
              p.vx *= -0.25;
            }
            p.vx *= Math.max(0, 1 - 1.4 * dt);
          }

          p.vy += MW_WORM_GRAVITY * dt;
          const moveY = p.vy * dt;
          const stepCount = Math.max(1, Math.ceil(Math.abs(moveY) / 3));
          let landed = false;
          for (let s = 1; s <= stepCount; s++) {
            const testY = p.y + (moveY * s) / stepCount;
            if (testY >= this.waterY + 8) {
              p.y = this.waterY + 8;
              this.spawnSplash(p.x, this.waterY);
              this.eliminateWorm(p, null, 'water');
              anyDrownedThisTick = true;
              landed = true;
              break;
            }
            if (p.vy < 0 && this.isSolid(p.x, testY - 16)) {
              p.vy = 0;
              landed = true;
              break;
            }
            if (
              p.vy >= 0 &&
              (this.isSolid(p.x, testY + 1) ||
                this.isSolid(p.x - 4, testY + 1) ||
                this.isSolid(p.x + 4, testY + 1))
            ) {
              p.y = Math.floor(testY);
              p.vy = 0;
              p.vx = 0;
              p.falling = false;
              landed = true;
              break;
            }
          }
          if (!landed && p.alive) {
            p.y += moveY;
          }
        } else {
          p.falling = false;
          p.vy = 0;
          p.vx = 0;
          let lift = 0;
          while (this.isSolid(p.x, p.y) && lift < 8) {
            p.y -= 1;
            lift += 1;
          }
          if (p.y >= this.waterY + 8) {
            p.y = this.waterY + 8;
            this.spawnSplash(p.x, this.waterY);
            this.eliminateWorm(p, null, 'water');
            anyDrownedThisTick = true;
          }
        }
      } else if (p.ragdoll) {
        p.vy += 860 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y > this.waterY + 18 && p.vy > 0 && !p.splashedOut) {
          p.splashedOut = true;
          this.spawnSplash(Math.max(40, Math.min(MW_W - 40, p.x)), this.waterY);
        }
        if (p.y > MW_H + 180 || p.x < -180 || p.x > MW_W + 180) {
          p.ragdoll = false;
        }
      }
    }

    // Immediate victor/draw check when Rising Tide, jump-drowning, or a Sky Mine eliminates a worm during AIMING
    if (
      (anyDrownedThisTick || minesToDetonate.length > 0) &&
      this.phase === 'AIMING' &&
      !this.winner &&
      !this.isDraw
    ) {
      const aliveNow = this.players.filter((p) => p.alive);
      const teamMode = this.settings.teamCount > 0;
      const aliveTeamIds = teamMode
        ? Array.from(
            new Set(aliveNow.map((p) => p.teamIndex).filter((t): t is number => t !== null))
          )
        : [];
      if (
        aliveNow.length === 0 ||
        (!teamMode && aliveNow.length === 1) ||
        (teamMode && aliveTeamIds.length <= 1)
      ) {
        this.targetWaterY = this.waterY;
        this.aimHelpPopup = null;
        this.finishFiringPhase();
        return;
      }
    }

    // End of FIRING phase check
    if (this.phase === 'FIRING') {
      const allLaunched = this.preFirePause <= 0 && this.fireQueue.length === 0;
      const allRocketsGone = this.rockets.length === 0;
      const waterSettled = this.waterY <= this.targetWaterY + 0.5;
      if (allLaunched && allRocketsGone && !anyFalling && !anyActiveMines && waterSettled) {
        this.firingSettleTimer += dt;
        if (this.firingSettleTimer >= 0.65) {
          this.finishFiringPhase();
        }
      } else {
        this.firingSettleTimer = 0;
      }
    }
  }

  private updateAmbientVisuals(dt: number) {
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 36);
    }

    const windDrift = this.settings.windEnabled ? this.wind * 18 : 0;
    for (const c of this.clouds) {
      c.x += (c.speed + windDrift * 0.7) * dt;
      if (c.x > MW_W + 180) c.x = -c.w - 60;
      if (c.x < -c.w - 180) c.x = MW_W + 120;
    }

    if (this.settings.windEnabled && Math.abs(this.wind) > 0.2) {
      for (const ws of this.windStreaks) {
        const depthFrac = Math.max(0, Math.min(1, (ws.y - 120) / (MW_WATER_Y - 120)));
        const heightMult = 0.62 + 1.18 * depthFrac;
        ws.x += this.wind * 75 * heightMult * dt;
        if (ws.x > MW_W + 100) ws.x = -100;
        if (ws.x < -100) ws.x = MW_W + 100;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.type === 'ring' && pt.maxR) {
        const progress = 1 - pt.life / pt.maxLife;
        pt.r = 14 + (pt.maxR - 14) * (1 - Math.pow(1 - progress, 2));
      } else if (pt.type !== 'flash') {
        pt.vy += (pt.gravity || 0) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (const cf of this.confetti) {
      cf.x += (cf.vx + Math.sin(this.time * 3 + cf.rot) * 45) * dt;
      cf.y += cf.vy * dt;
      cf.rot += cf.vrot * dt;
      if (cf.y > MW_H + 30) {
        cf.y = -20;
        cf.x = Math.random() * MW_W;
      }
    }
  }

  private finishFiringPhase() {
    this.activeSequentialShooter = null;
    // In Tutorial Demo mode, keep the arena completely unobstructed with no victory/limit side effects
    if (this.tutorial?.active) {
      this.phase = 'AIMING';
      this.markHudDirty(true);
      return;
    }
    const alive = this.players.filter((p) => p.alive);
    this.phase = 'ROUND_OVER';
    this.roundPopup = {
      round: this.round,
      kills: this.roundKills.slice(),
      aliveCount: alive.length,
      openedAt: this.time,
    };

    const teamMode = this.settings.teamCount > 0;
    const aliveTeamIds = teamMode
      ? Array.from(new Set(alive.map((p) => p.teamIndex).filter((t): t is number => t !== null)))
      : [];

    if (alive.length === 0) {
      this.winner = null;
      this.winningTeamIndex = null;
      this.isDraw = true;
      this.finalTwoRounds = 0;
      this.nextRoundTimeLeft = 0;
      this.lastNextRoundSec = 0;
      this.targetWaterY = this.waterY;
      this.onVictoryCallback?.(null, this.round, this.matchNumber, true, this.players);
    } else if (teamMode && aliveTeamIds.length === 1) {
      const winTeamIdx = aliveTeamIds[0];
      const teamCfg = MULTI_WORM_TEAMS[winTeamIdx];
      const topTeamSurvivor = alive
        .slice()
        .sort((a, b) => b.kills - a.kills || b.hp - a.hp)[0];
      this.winningTeamIndex = winTeamIdx;
      this.winner = topTeamSurvivor;
      this.isDraw = false;
      this.finalTwoRounds = 0;
      this.nextRoundTimeLeft = 0;
      this.lastNextRoundSec = 0;
      this.targetWaterY = this.waterY;
      this.sfx.playVictory();
      this.spawnVictoryConfetti(120);
      this.addKillEntry(
        `${teamCfg ? teamCfg.name : 'TEAM'} WON THE MATCH!`,
        teamCfg ? teamCfg.accent : '#F6C915'
      );
      this.onVictoryCallback?.(this.winner, this.round, this.matchNumber, false, this.players);
    } else if (!teamMode && alive.length === 1) {
      this.winner = alive[0];
      this.winningTeamIndex = null;
      this.isDraw = false;
      this.finalTwoRounds = 0;
      this.nextRoundTimeLeft = 0;
      this.lastNextRoundSec = 0;
      this.targetWaterY = this.waterY;
      this.sfx.playVictory();
      this.spawnVictoryConfetti(120);
      this.addKillEntry(`${this.winner.nickname} WON THE MATCH!`, '#F6C915');
      this.onVictoryCallback?.(this.winner, this.round, this.matchNumber, false, this.players);
    } else {
      // Track consecutive rounds where final 2 players survive
      if (alive.length === 2) {
        this.finalTwoRounds += 1;
      } else if (!this.risingWaterActive) {
        this.finalTwoRounds = 0;
      }
      // Automate next round countdown once first Start Aiming has been activated
      if (this.matchStarted) {
        this.nextRoundTimeLeft = MW_NEXT_ROUND_DELAY;
        this.lastNextRoundSec = MW_NEXT_ROUND_DELAY;
      }
    }
    this.markHudDirty(true);
  }

  // ============================================================
  // HOST → OVERLAY SNAPSHOT EXPORT & APPLY
  // ============================================================

  public exportOverlaySnapshot(): MultiWormOverlaySnapshot {
    const players: MultiWormOverlayPlayer[] = this.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      isBot: p.isBot,
      paletteIndex: p.paletteIndex,
      teamIndex: p.teamIndex,
      tombstoneId: p.tombstoneId,
      avatarUrl: p.avatarUrl,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      alive: p.alive,
      hp: Math.round(p.hp),
      maxHp: Math.round(p.maxHp),
      hurtFlash: Math.round(p.hurtFlash * 100) / 100,
      falling: p.falling,
      ragdoll: p.ragdoll,
      rot: Math.round(p.rot * 100) / 100,
      facing: p.facing,
      angle: p.angle,
      displayAngle: Math.round(p.displayAngle * 10) / 10,
      power: p.power,
      hasAimThisRound: p.hasAimThisRound,
      hasEverAimed: p.hasEverAimed,
      aimFlash: Math.round(p.aimFlash * 100) / 100,
      recoil: Math.round(p.recoil * 100) / 100,
      kills: p.kills,
      skippedRound: p.skippedRound,
      lastCommandAt: Math.round(p.lastCommandAt * 10) / 10,
    }));

    return {
      v: 1,
      phase: this.phase,
      round: this.round,
      matchNumber: this.matchNumber,
      wind: this.wind,
      aimTimeLeft: Math.round(this.aimTimeLeft * 10) / 10,
      nextRoundTimeLeft: Math.round(this.nextRoundTimeLeft * 10) / 10,
      preFirePause: Math.round(this.preFirePause * 10) / 10,
      stateTime: Math.round(this.time * 10) / 10,
      terrainVersion: this.terrainVersion,
      terrainSeed: this.terrainSeed,
      terrainVariance: this.settings.terrainVariance,
      craters: this.craters.slice(-140),
      players,
      tombstones: this.tombstones.map((t) => ({
        id: t.id,
        nickname: t.nickname,
        styleId: t.styleId,
        x: Math.round(t.x * 10) / 10,
        y: Math.round(t.y * 10) / 10,
        rot: Math.round(t.rot * 100) / 100,
        submerged: t.submerged,
        accentColor: t.accentColor,
      })),
      mines: this.mines.map((m) => ({
        id: m.id,
        x: Math.round(m.x * 10) / 10,
        y: Math.round(m.y * 10) / 10,
        rot: Math.round(m.rot * 100) / 100,
        settled: m.settled,
        disturbed: m.disturbed,
        armed: m.armed,
        submerged: m.submerged,
      })),
      rockets: this.rockets.map((r) => ({
        x: Math.round(r.x * 10) / 10,
        y: Math.round(r.y * 10) / 10,
        vx: Math.round(r.vx),
        vy: Math.round(r.vy),
        color: r.color,
        submerged: r.submerged,
      })),
      activeSequentialShooterId: this.activeSequentialShooter?.id || null,
      winnerId: this.winner?.id || null,
      winningTeamIndex: this.winningTeamIndex,
      isDraw: this.isDraw,
      finalTwoRounds: this.finalTwoRounds,
      suddenDeathActive: this.suddenDeathActive,
      risingWaterActive: this.risingWaterActive,
      waterY: Math.round(this.waterY * 10) / 10,
      targetWaterY: Math.round(this.targetWaterY * 10) / 10,
      waterRiseStage: this.waterRiseStage,
      banner: this.banner ? { ...this.banner } : null,
      roundPopup: this.roundPopup ? { ...this.roundPopup, kills: this.roundPopup.kills.slice(0, 12) } : null,
      aimHelpPopup: this.aimHelpPopup ? { ...this.aimHelpPopup } : null,
      tutorial: this.tutorial
        ? {
            ...this.tutorial,
            chatDemo: this.tutorial.chatDemo ? { ...this.tutorial.chatDemo } : null,
          }
        : null,
      fxEvents: this.fxBuffer.slice(-14),
      settings: {
        showTopRoster: this.settings.showTopRoster,
        showAimPreviews: this.settings.showAimPreviews,
        windEnabled: this.settings.windEnabled,
        skyMinesEnabled: this.settings.skyMinesEnabled,
        aimCountdown: this.settings.aimCountdown,
        trajectoryLength: this.settings.trajectoryLength,
        wormSize: this.settings.wormSize,
        sequentialFire: this.settings.sequentialFire,
        keepLastAim: this.settings.keepLastAim,
        startingHealth: this.settings.startingHealth,
        explosionDamage: this.settings.explosionDamage,
        teamCount: this.settings.teamCount,
      },
    };
  }

  public applyOverlaySnapshot(snap: MultiWormOverlaySnapshot) {
    if (!snap || snap.v !== 1) return;

    // 1. Rebuild deterministic terrain only when terrainVersion changes
    if (snap.terrainVersion !== this.appliedOverlayTerrainVersion) {
      this.appliedOverlayTerrainVersion = snap.terrainVersion;
      this.appliedOverlayCratersCount = 0;
      this.generateTerrain(snap.terrainSeed, snap.terrainVariance);
      this.terrainVersion = snap.terrainVersion;
      this.particles = [];
      this.floatingTexts = [];
    }

    // 2. Incrementally carve any new craters
    const craters = Array.isArray(snap.craters) ? snap.craters : [];
    if (craters.length < this.appliedOverlayCratersCount) {
      this.generateTerrain(snap.terrainSeed, snap.terrainVariance);
      this.appliedOverlayCratersCount = 0;
    }
    for (let i = this.appliedOverlayCratersCount; i < craters.length; i++) {
      const cr = craters[i];
      this.carveCrater(cr.x, cr.y, cr.r, cr.seed, false);
    }
    this.appliedOverlayCratersCount = craters.length;

    if (snap.settings) {
      this.settings = {
        ...this.settings,
        showTopRoster: snap.settings.showTopRoster,
        showAimPreviews: snap.settings.showAimPreviews,
        windEnabled: snap.settings.windEnabled,
        skyMinesEnabled: snap.settings.skyMinesEnabled ?? this.settings.skyMinesEnabled,
        aimCountdown: snap.settings.aimCountdown,
        trajectoryLength: snap.settings.trajectoryLength,
        wormSize: snap.settings.wormSize ?? this.settings.wormSize,
        sequentialFire: snap.settings.sequentialFire,
        keepLastAim: snap.settings.keepLastAim,
        startingHealth: snap.settings.startingHealth ?? this.settings.startingHealth,
        explosionDamage: snap.settings.explosionDamage ?? this.settings.explosionDamage,
        teamCount: snap.settings.teamCount ?? 0,
      };
    }

    // 3. Reconcile players while preserving loaded avatar Image elements
    const prevById = new Map(this.players.map((p) => [p.id, p]));
    const nextPlayers: MultiWormPlayer[] = (snap.players || []).map((sp) => {
      const existing = prevById.get(sp.id);
      const teamIdx = typeof sp.teamIndex === 'number' ? sp.teamIndex : null;
      const palette = this.resolvePlayerPalette(sp.paletteIndex, teamIdx);
      const merged: MultiWormPlayer = {
        id: sp.id,
        key: sp.nickname.toLowerCase(),
        nickname: sp.nickname,
        tiktokUsername: sp.nickname,
        isBot: sp.isBot,
        paletteIndex: sp.paletteIndex,
        palette,
        teamIndex: teamIdx,
        tombstoneId: sp.tombstoneId || 'classic_stone',
        avatarUrl: existing?.avatarUrl || null,
        avatarImg: existing?.avatarImg || null,
        avatarLoaded: existing?.avatarLoaded || false,
        x: sp.x,
        y: sp.y,
        vx: sp.vx,
        vy: sp.vy,
        alive: sp.alive,
        hp: typeof sp.hp === 'number' ? sp.hp : this.settings.startingHealth,
        maxHp: typeof sp.maxHp === 'number' ? sp.maxHp : this.settings.startingHealth,
        hurtFlash: typeof sp.hurtFlash === 'number' ? sp.hurtFlash : 0,
        falling: sp.falling,
        ragdoll: sp.ragdoll,
        splashedOut: false,
        rot: sp.rot,
        vrot: 0,
        facing: sp.facing,
        angle: sp.angle,
        displayAngle: sp.displayAngle,
        power: sp.power,
        hasAimThisRound: sp.hasAimThisRound,
        hasJumpedThisRound: false,
        hasEverAimed: sp.hasEverAimed,
        aimFlash: sp.aimFlash,
        recoil: sp.recoil,
        blinkTimer: existing?.blinkTimer ?? 2.5,
        blinkDuration: existing?.blinkDuration ?? 0,
        bobPhase: existing?.bobPhase ?? Math.random() * Math.PI * 2,
        kills: sp.kills,
        botAimDelay: 0,
        pendingLaunchDelay: 0,
        skippedRound: sp.skippedRound,
        lastCommandAt: sp.lastCommandAt,
      };
      if (sp.avatarUrl && sp.avatarUrl !== merged.avatarUrl) {
        this.loadPlayerAvatar(merged, sp.avatarUrl);
      }
      return merged;
    });
    this.players = nextPlayers;

    // 3b. Sync tombstones & landmines
    this.tombstones = (snap.tombstones || []).map((t) => ({
      id: t.id,
      ownerId: '',
      nickname: t.nickname,
      styleId: t.styleId || 'classic_stone',
      x: t.x,
      y: t.y,
      vy: 0,
      rot: t.rot,
      falling: false,
      submerged: t.submerged,
      splashTriggered: t.submerged,
      accentColor: t.accentColor,
    }));

    this.mines = (snap.mines || []).map((m, idx) => ({
      id: m.id || `ov_m_${idx}`,
      x: m.x,
      y: m.y,
      vx: 0,
      vy: 0,
      rot: m.rot,
      vrot: 0,
      settled: m.settled,
      disturbed: m.disturbed,
      armed: m.armed,
      settleTimer: 0,
      pulsePhase: idx * 1.1,
      splashTriggered: m.submerged,
      submerged: m.submerged,
    }));

    // 4. Sync rockets
    this.rockets = (snap.rockets || []).map((r, idx) => ({
      id: `ov_${idx}`,
      ownerId: '',
      ownerName: '',
      ownerTeam: null,
      color: r.color,
      x: r.x,
      y: r.y,
      prevX: r.x,
      prevY: r.y,
      vx: r.vx,
      vy: r.vy,
      age: 0.2,
      trailTimer: 0,
      submerged: Boolean(r.submerged),
      splashTriggered: Boolean(r.submerged),
    }));

    // 5. Trigger incremental FX events locally at 60fps
    const fxEvents = Array.isArray(snap.fxEvents) ? snap.fxEvents : [];
    for (const ev of fxEvents) {
      if (ev.seq <= this.lastAppliedOverlayFxSeq) continue;
      this.lastAppliedOverlayFxSeq = ev.seq;
      if (ev.kind === 'explosion') {
        this.spawnExplosionFx(ev.x, ev.y, ev.r || MW_CRATER_RADIUS);
      } else if (ev.kind === 'midair') {
        this.spawnExplosionFx(ev.x, ev.y, Math.round(MW_CRATER_RADIUS * 0.85));
      } else if (ev.kind === 'splash') {
        this.spawnSplash(ev.x, ev.y, false);
      } else if (ev.kind === 'join') {
        this.spawnJoinBurst(ev.x, ev.y, ev.color || '#F6C915', false);
      } else if (ev.kind === 'elim_burst') {
        this.spawnElimBurst(ev.x, ev.y, ev.color || '#fb7185', false);
      } else if (ev.kind === 'float_text' && ev.text) {
        this.addFloatingText(ev.x, ev.y, ev.text, ev.color || '#ffffff', ev.size || 28, false);
      }
    }

    // 6. Sync scalar phase, timers, popups, sudden death
    const hadWinner = Boolean(this.winner);
    this.phase = snap.phase;
    this.round = snap.round;
    this.matchNumber = snap.matchNumber;
    this.wind = snap.wind;
    this.aimTimeLeft = snap.aimTimeLeft;
    this.nextRoundTimeLeft = typeof snap.nextRoundTimeLeft === 'number' ? snap.nextRoundTimeLeft : 0;
    this.preFirePause = snap.preFirePause;
    this.finalTwoRounds = snap.finalTwoRounds ?? 0;
    this.suddenDeathActive = Boolean(snap.suddenDeathActive);
    this.risingWaterActive = Boolean(snap.risingWaterActive);
    this.waterRiseStage = snap.waterRiseStage ?? 0;
    const incomingWaterY = typeof snap.waterY === 'number' ? snap.waterY : MW_WATER_Y;
    this.targetWaterY = typeof snap.targetWaterY === 'number' ? snap.targetWaterY : incomingWaterY;
    if (Math.abs(this.waterY - incomingWaterY) > 65 || incomingWaterY >= MW_WATER_Y) {
      this.waterY = incomingWaterY;
    }
    this.winningTeamIndex =
      typeof snap.winningTeamIndex === 'number' ? snap.winningTeamIndex : null;
    if (Math.abs(this.time - snap.stateTime) > 1.5) {
      this.time = snap.stateTime;
    }
    this.activeSequentialShooter = snap.activeSequentialShooterId
      ? this.players.find((p) => p.id === snap.activeSequentialShooterId) || null
      : null;
    this.winner = snap.winnerId
      ? this.players.find((p) => p.id === snap.winnerId) || null
      : null;
    this.isDraw = snap.isDraw;
    if (this.winner && !hadWinner) {
      this.spawnVictoryConfetti(110);
    } else if (!this.winner && hadWinner) {
      this.confetti = [];
    }

    this.banner = snap.banner ? { ...snap.banner } : null;
    this.roundPopup = snap.roundPopup ? { ...snap.roundPopup } : null;
    this.aimHelpPopup = snap.aimHelpPopup ? { ...snap.aimHelpPopup } : null;
    this.tutorial = snap.tutorial
      ? {
          ...snap.tutorial,
          chatDemo: snap.tutorial.chatDemo ? { ...snap.tutorial.chatDemo } : null,
        }
      : null;
  }

  // ============================================================
  // CANVAS RENDERER (1080 × 1148 — EXACT 715:760 OVERLAY FIT)
  // ============================================================

  public render(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const scaleX = canvas.width / MW_W;
    const scaleY = canvas.height / MW_H;

    ctx.save();
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    if (this.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * this.screenShake * 2;
      const sy = (Math.random() - 0.5) * this.screenShake * 2;
      ctx.translate(sx, sy);
    }

    this.drawSky(ctx);
    this.drawWater(ctx, false);

    if (this.terrainCanvas) {
      ctx.drawImage(this.terrainCanvas, 0, 0);
    }

    const wormScale = this.getWormScale();
    this.drawTombstones(ctx, wormScale);
    this.drawLandmines(ctx);
    for (const p of this.players) {
      this.drawAimPreview(ctx, p, wormScale);
    }
    for (const p of this.players) {
      this.drawWorm(ctx, p, wormScale);
    }

    this.drawRockets(ctx);
    this.drawParticles(ctx);
    this.drawWater(ctx, true);

    // Reset shake for crisp HUD, top roster, tags, and popups
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    this.drawTopPlayerRoster(ctx, wormScale);
    this.drawPlayerTags(ctx, wormScale);
    this.drawBroadcastHUD(ctx);
    this.drawBannersAndVictory(ctx);

    ctx.restore();
  }

  private drawSky(ctx: CanvasRenderingContext2D) {
    // Christmas Winter Night Sky with shimmering Northern Lights
    const sky = ctx.createLinearGradient(0, 0, 0, MW_WATER_Y);
    sky.addColorStop(0.0, '#071a2f');
    sky.addColorStop(0.34, '#0c2d4a');
    sky.addColorStop(0.68, '#164c6b');
    sky.addColorStop(1.0, '#2a6f8c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, MW_W, MW_H);

    // Subtle shimmering Aurora Borealis ribbon across the winter sky
    ctx.save();
    const auroraShift = Math.sin(this.time * 0.45) * 42;
    const auroraGrad = ctx.createLinearGradient(0, 120, MW_W, 420);
    auroraGrad.addColorStop(0, 'rgba(34, 197, 94, 0)');
    auroraGrad.addColorStop(0.28, 'rgba(52, 211, 153, 0.16)');
    auroraGrad.addColorStop(0.55, 'rgba(125, 211, 252, 0.14)');
    auroraGrad.addColorStop(0.8, 'rgba(246, 201, 21, 0.11)');
    auroraGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.bezierCurveTo(280, 140 + auroraShift, 640, 360 - auroraShift, MW_W, 210);
    ctx.lineTo(MW_W, 380);
    ctx.bezierCurveTo(660, 460 - auroraShift * 0.6, 300, 270 + auroraShift * 0.6, 0, 410);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Twinkling winter stars
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 227 + 61) % (MW_W - 40)) + 20;
      const sy = ((i * 131 + 37) % 440) + 18;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(this.time * (1.2 + (i % 5) * 0.35) + i * 1.9));
      ctx.fillStyle = i % 6 === 0 ? `rgba(253, 230, 138, ${tw.toFixed(2)})` : `rgba(255, 255, 255, ${(tw * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 7 === 0 ? 2.4 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Glowing Winter Full Moon
    const moonGrad = ctx.createRadialGradient(895, 215, 16, 895, 215, 210);
    moonGrad.addColorStop(0, 'rgba(255, 252, 235, 0.96)');
    moonGrad.addColorStop(0.24, 'rgba(224, 242, 254, 0.42)');
    moonGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(895, 215, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(895, 215, 34, 0, Math.PI * 2);
    ctx.fill();

    // Soft winter clouds
    for (const c of this.clouds) {
      ctx.save();
      ctx.globalAlpha = c.alpha * 0.58;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.45, c.h * 0.55, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - c.w * 0.25, c.y + 8, c.w * 0.32, c.h * 0.44, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + c.w * 0.28, c.y + 9, c.w * 0.34, c.h * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Distant snowy pine-forest horizon hills
    ctx.save();
    ctx.fillStyle = 'rgba(13, 52, 42, 0.48)';
    ctx.beginPath();
    ctx.moveTo(0, MW_WATER_Y);
    ctx.lineTo(0, 815);
    ctx.quadraticCurveTo(220, 665, 480, 795);
    ctx.quadraticCurveTo(780, 625, MW_W, 775);
    ctx.lineTo(MW_W, MW_WATER_Y);
    ctx.closePath();
    ctx.fill();

    // Distant evergreen pine silhouettes along the snowy ridge
    const pineTrees = [85, 165, 240, 315, 455, 610, 710, 795, 880, 975];
    for (let i = 0; i < pineTrees.length; i++) {
      const tx = pineTrees[i];
      const baseY = 748 + Math.sin(tx * 0.011) * 44;
      const h = 42 + (i % 3) * 14;
      const w = 18 + (i % 3) * 5;
      ctx.fillStyle = 'rgba(10, 58, 38, 0.65)';
      ctx.beginPath();
      ctx.moveTo(tx, baseY - h);
      ctx.lineTo(tx - w, baseY);
      ctx.lineTo(tx + w, baseY);
      ctx.closePath();
      ctx.fill();
      // Snowy pine cap
      ctx.fillStyle = 'rgba(240, 249, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(tx, baseY - h);
      ctx.lineTo(tx - w * 0.45, baseY - h * 0.55);
      ctx.lineTo(tx + w * 0.45, baseY - h * 0.55);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(19, 78, 62, 0.36)';
    ctx.beginPath();
    ctx.moveTo(0, MW_WATER_Y);
    ctx.lineTo(0, 875);
    ctx.quadraticCurveTo(320, 745, 620, 855);
    ctx.quadraticCurveTo(880, 725, MW_W, 845);
    ctx.lineTo(MW_W, MW_WATER_Y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Live wind-driven falling snowfall inside the arena!
    ctx.save();
    const windDrift = this.settings.windEnabled ? this.wind * 34 : 0;
    for (let i = 0; i < 56; i++) {
      const speedY = 38 + (i % 5) * 16;
      const rawY = ((i * 79 + this.time * speedY) % (MW_WATER_Y + 40)) - 20;
      const sway = Math.sin(this.time * (1.1 + (i % 4) * 0.3) + i) * 18;
      const rawX = (((i * 193 + this.time * (windDrift + ((i % 3) - 1) * 12) + sway) % MW_W) + MW_W) % MW_W;
      const radius = 1.6 + (i % 4) * 0.9;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(254, 243, 199, 0.72)' : 'rgba(255, 255, 255, 0.76)';
      ctx.beginPath();
      ctx.arc(rawX, rawY, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle wind streaks (stronger & brighter at lower heights)
    if (this.settings.windEnabled && Math.abs(this.wind) > 0.2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.34)';
      ctx.lineCap = 'round';
      for (const ws of this.windStreaks) {
        const depthFrac = Math.max(0, Math.min(1, (ws.y - 120) / (MW_WATER_Y - 120)));
        const heightMult = 0.65 + 0.95 * depthFrac;
        ctx.lineWidth = 1.8 + depthFrac * 1.6;
        ctx.globalAlpha = ws.alpha * heightMult * Math.min(1, Math.abs(this.wind) / 3);
        ctx.beginPath();
        ctx.moveTo(ws.x, ws.y);
        ctx.lineTo(ws.x + ws.len * heightMult * Math.sign(this.wind), ws.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawTombstones(ctx: CanvasRenderingContext2D, wormScale: number) {
    if (this.tombstones.length === 0) return;
    const tScale = Math.max(0.65, Math.min(1.65, wormScale * 1.02));
    for (const t of this.tombstones) {
      drawTombstoneOnCanvas(
        ctx,
        t.styleId,
        t.x,
        t.y,
        tScale,
        t.accentColor,
        t.nickname,
        this.time,
        t.rot,
        t.submerged
      );
    }
  }

  private drawLandmines(ctx: CanvasRenderingContext2D) {
    if (this.mines.length === 0) return;
    for (const m of this.mines) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot);
      if (m.submerged) ctx.globalAlpha = 0.82;

      const r = 12;
      const blink = Math.sin(this.time * (m.disturbed ? 24 : 7) + m.pulsePhase) > 0;

      // Danger halo when disturbed / airborne
      if (m.disturbed) {
        ctx.fillStyle = blink ? 'rgba(239, 68, 68, 0.45)' : 'rgba(246, 201, 21, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8 festive gold-tipped ornament mine spikes
      ctx.strokeStyle = '#f6c915';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
        ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
        ctx.stroke();
      }

      // Golden Christmas ornament cap on top
      ctx.fillStyle = '#F6C915';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      drawRoundedRect(ctx, -4.5, -r - 4.5, 9, 5, 1.5);
      ctx.fill();
      ctx.stroke();

      // Crimson holiday bauble mine body
      const bodyGrad = ctx.createRadialGradient(-3.5, -3.5, 2, 0, 0, r);
      bodyGrad.addColorStop(0, m.disturbed ? '#f87171' : '#ef4444');
      bodyGrad.addColorStop(0.65, '#b91c1c');
      bodyGrad.addColorStop(1, '#450a0a');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = m.disturbed ? '#fde047' : '#fca5a5';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Festive gold horizontal band
      ctx.strokeStyle = 'rgba(246, 201, 21, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r + 2, 0);
      ctx.lineTo(r - 2, 0);
      ctx.stroke();

      // Armed blinking holiday LED core
      ctx.fillStyle = m.disturbed ? (blink ? '#ffffff' : '#fde047') : blink ? '#fef08a' : '#22c55e';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  private drawWater(ctx: CanvasRenderingContext2D, isFrontLayer: boolean) {
    const t = this.time;
    const baseY = this.waterY;
    if (!isFrontLayer) {
      ctx.save();
      ctx.fillStyle = this.risingWaterActive ? '#0a5272' : '#0b4a6f';
      ctx.beginPath();
      ctx.moveTo(0, MW_H);
      for (let x = 0; x <= MW_W; x += 24) {
        const wy = baseY - 6 + Math.sin(x * 0.018 + t * 2.1) * 7;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(MW_W, MW_H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      // Semi-translucent glacial Arctic water so underwater craters, rockets & tombstones stay visible
      const seaGrad = ctx.createLinearGradient(0, baseY, 0, MW_H);
      seaGrad.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
      seaGrad.addColorStop(0.38, 'rgba(14, 116, 144, 0.66)');
      seaGrad.addColorStop(1, 'rgba(7, 30, 52, 0.84)');
      ctx.fillStyle = seaGrad;
      ctx.beginPath();
      ctx.moveTo(0, MW_H);
      const waveAmp = this.risingWaterActive ? 10 : 8;
      for (let x = 0; x <= MW_W; x += 20) {
        const wy =
          baseY +
          4 +
          Math.sin(x * 0.022 - t * (this.risingWaterActive ? 3.4 : 2.8)) * waveAmp +
          Math.cos(x * 0.05 + t * 1.4) * 3;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(MW_W, MW_H);
      ctx.closePath();
      ctx.fill();

      // Gently bobbing floating ice floes on the Arctic waves
      const floes = [120, 345, 580, 815, 970];
      for (let i = 0; i < floes.length; i++) {
        const fx = floes[i] + Math.sin(t * 0.6 + i * 2) * 14;
        const fy =
          baseY +
          3 +
          Math.sin(fx * 0.022 - t * (this.risingWaterActive ? 3.4 : 2.8)) * waveAmp;
        const fw = 34 + (i % 3) * 12;
        ctx.fillStyle = 'rgba(240, 249, 255, 0.88)';
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = 1.6;
        drawRoundedRect(ctx, fx - fw / 2, fy - 5, fw, 10, 5);
        ctx.fill();
        ctx.stroke();
      }

      ctx.beginPath();
      for (let x = 0; x <= MW_W; x += 20) {
        const wy =
          baseY +
          4 +
          Math.sin(x * 0.022 - t * (this.risingWaterActive ? 3.4 : 2.8)) * waveAmp +
          Math.cos(x * 0.05 + t * 1.4) * 3;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.strokeStyle = this.risingWaterActive
        ? 'rgba(224, 242, 254, 0.96)'
        : 'rgba(240, 249, 255, 0.88)';
      ctx.lineWidth = this.risingWaterActive ? 6 : 5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawAimPreview(ctx: CanvasRenderingContext2D, player: MultiWormPlayer, scale: number) {
    if (!this.settings.showAimPreviews) return;
    if (!player.alive) return;
    const showDuringPause = this.phase === 'FIRING' && this.preFirePause > 0;
    if (this.phase !== 'AIMING' && this.phase !== 'JOINING' && !showDuringPause) return;

    const hasLocked =
      player.hasAimThisRound || (this.settings.keepLastAim && player.hasEverAimed);
    if (!hasLocked && this.phase === 'JOINING') return;

    const rad = (player.displayAngle * Math.PI) / 180;
    const dirX = Math.cos(rad);
    const dirY = -Math.sin(rad);
    const shoulderY = player.y - 18 * scale;
    const muzzleX = player.x + dirX * (28 * scale);
    const muzzleY = shoulderY + dirY * (28 * scale);

    const speed = 340 + ((player.power - 10) / 90) * (1220 - 340);

    const pts = [{ x: muzzleX, y: muzzleY }];
    const stepDt = 0.032;
    const lenFrac = Math.max(0.1, Math.min(1, this.settings.trajectoryLength / 100));
    const maxSteps = hasLocked
      ? Math.max(4, Math.round(lenFrac * 110))
      : Math.max(3, Math.round(lenFrac * 42));
    let hitTerrain = false;

    let simX = muzzleX;
    let simY = muzzleY;
    let simVx = dirX * speed;
    let simVy = dirY * speed;
    for (let i = 1; i <= maxSteps; i++) {
      simVx += this.getWindAccelAtY(simY) * stepDt;
      simVy += MW_GRAVITY * stepDt;
      simX += simVx * stepDt;
      simY += simVy * stepDt;
      pts.push({ x: simX, y: simY });
      if (
        simX <= 4 ||
        simX >= MW_W - 4 ||
        simY >= this.waterY ||
        (simY >= 0 && this.isSolid(simX, simY))
      ) {
        hitTerrain = true;
        break;
      }
    }
    if (pts.length < 2) return;

    ctx.save();
    const lockedAlpha = player.hasAimThisRound ? 0.96 : hasLocked ? 0.74 : 0.42;
    const strokeColor = player.hasAimThisRound ? '#F6C915' : player.palette.body;
    const lineW = Math.max(4.5, 6.2 * scale);

    // 1. Angle elevation wedge
    ctx.save();
    ctx.translate(player.x, shoulderY);
    const wedgeR = 44 * scale;
    ctx.strokeStyle = `rgba(22, 5, 36, ${lockedAlpha * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(player.facing * wedgeR, 0);
    ctx.stroke();

    ctx.fillStyle = `rgba(246, 201, 21, ${lockedAlpha * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    if (player.facing === 1) {
      ctx.arc(0, 0, wedgeR, 0, -rad, true);
    } else {
      ctx.arc(0, 0, wedgeR, Math.PI, -rad, false);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Dark backing stroke
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = `rgba(22, 5, 36, ${lockedAlpha * 0.82})`;
    ctx.lineWidth = lineW + 5;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -this.time * 95;
    ctx.stroke();

    // 3. Vibrant inner trajectory line
    ctx.strokeStyle = strokeColor;
    ctx.globalAlpha = lockedAlpha;
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Glowing beads along arc
    for (let i = 3; i < pts.length - 1; i += 4) {
      const pt = pts[i];
      const fade = 1 - (i / pts.length) * 0.35;
      const r = Math.max(3.6, 5.2 * scale) * fade;
      ctx.globalAlpha = lockedAlpha * fade;
      ctx.fillStyle = '#160524';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r + 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Impact crosshair or directional arrowhead
    const end = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const tipAngle = Math.atan2(end.y - prev.y, end.x - prev.x);
    if (hitTerrain) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 9);
      ctx.globalAlpha = lockedAlpha;
      ctx.strokeStyle = '#160524';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 13 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 13 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(end.x, end.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(end.x, end.y);
      ctx.rotate(tipAngle);
      ctx.globalAlpha = lockedAlpha;
      ctx.fillStyle = strokeColor;
      ctx.strokeStyle = '#160524';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawWorm(ctx: CanvasRenderingContext2D, player: MultiWormPlayer, scale: number) {
    if (!player.alive && !player.ragdoll) return;
    const facing = player.facing;
    const bob = player.alive && !player.falling ? Math.sin(this.time * 3.8 + player.bobPhase) * 1.4 : 0;

    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.ragdoll) {
      ctx.rotate(player.rot);
    }
    ctx.scale(scale, scale);

    if (player.alive && !player.falling) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 17, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.activeSequentialShooter && this.activeSequentialShooter.id === player.id) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 12);
      ctx.strokeStyle = `rgba(246, 201, 21, ${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -18, 30 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (player.aimFlash > 0) {
      ctx.strokeStyle = `rgba(246, 201, 21, ${player.aimFlash})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -18, 22 + (1 - player.aimFlash) * 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Segmented plump worm body
    ctx.save();
    ctx.scale(facing, 1);

    ctx.fillStyle = player.palette.body;
    ctx.strokeStyle = '#181826';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-11, -5, 9, 6.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.bezierCurveTo(-13, -18, -11, -34 + bob, 0, -36 + bob);
    ctx.bezierCurveTo(12, -36 + bob, 13, -18, 10, -2);
    ctx.quadraticCurveTo(0, 3, -10, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = player.palette.belly;
    ctx.beginPath();
    ctx.ellipse(3.5, -14 + bob * 0.5, 5, 11, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Festive Christmas Santa Hat perched on every worm!
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#181826';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -32 + bob);
    ctx.quadraticCurveTo(-2, -49 + bob, 9, -37 + bob);
    ctx.quadraticCurveTo(-5, -43 + bob, -15, -36 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fluffy white Santa hat fur trim
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, -11.5, -34 + bob, 23, 6.2, 3.1);
    ctx.fill();
    ctx.stroke();

    // Fluffy white pom-pom at the drooping tip
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-15.5, -35.5 + bob, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    const eyeY = -24 + bob;
    if (player.ragdoll) {
      ctx.strokeStyle = '#181826';
      ctx.lineWidth = 2.6;
      [
        [-1, eyeY],
        [6.5, eyeY],
      ].forEach(([ex, ey]) => {
        ctx.beginPath();
        ctx.moveTo(ex - 3, ey - 3);
        ctx.lineTo(ex + 3, ey + 3);
        ctx.moveTo(ex + 3, ey - 3);
        ctx.lineTo(ex - 3, ey + 3);
        ctx.stroke();
      });
    } else if (player.blinkDuration > 0 && !player.falling) {
      ctx.strokeStyle = '#181826';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, eyeY);
      ctx.lineTo(1, eyeY);
      ctx.moveTo(4, eyeY);
      ctx.lineTo(9, eyeY);
      ctx.stroke();
    } else {
      const eyeRadius = player.falling ? 4.6 : 4.1;
      [
        [-0.5, eyeY],
        [6.8, eyeY],
      ].forEach(([ex, ey]) => {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#181826';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ex, ey, eyeRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex + 1.3, ey - (player.falling ? 0 : 0.6), 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (player.falling || player.ragdoll) {
      ctx.fillStyle = '#181826';
      ctx.beginPath();
      ctx.arc(4, -15 + bob, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#181826';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(4, -16 + bob, 3, 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();

    // Rotating Bazooka
    if (player.alive) {
      const rad = (player.displayAngle * Math.PI) / 180;
      const kick = player.recoil * 6;
      ctx.save();
      ctx.translate(0, -18 + bob * 0.6);
      ctx.rotate(-rad);
      ctx.translate(-kick, 0);

      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-18, -5.5);
      ctx.lineTo(-10, -3.5);
      ctx.lineTo(-10, 3.5);
      ctx.lineTo(-18, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#15803d';
      drawRoundedRect(ctx, -11, -4.5, 34, 9, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(-9, -3, 29, 2.4);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(14, -4.5, 4, 9);
      ctx.fillStyle = '#f6c915';
      ctx.fillRect(18, -4.5, 3, 9);
      ctx.fillStyle = '#14532d';
      drawRoundedRect(ctx, 21, -5.5, 5, 11, 1.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = player.palette.body;
      ctx.beginPath();
      ctx.arc(3, 5.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hurt flash ring
    if (player.alive && player.hurtFlash > 0.02) {
      ctx.strokeStyle = `rgba(248, 113, 113, ${player.hurtFlash})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -18, 20 + (1 - player.hurtFlash) * 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Compact Health Bar + optional Team Tag beneath alive worms
    if (player.alive && player.maxHp > 1) {
      const hpRatio = Math.max(0, Math.min(1, player.hp / player.maxHp));
      const barW = 34;
      const barH = 5.5;
      const barX = -barW / 2;
      const barY = 7;

      drawRoundedRect(ctx, barX - 1, barY - 1, barW + 2, barH + 2, 3);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();

      const hpColor = hpRatio > 0.55 ? '#4ade80' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
      if (hpRatio > 0) {
        drawRoundedRect(ctx, barX, barY, Math.max(3, barW * hpRatio), barH, 2);
        ctx.fillStyle = hpColor;
        ctx.fill();
      }

      if (player.hp < player.maxHp) {
        ctx.font = '800 9.5px ui-monospace, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#0f172a';
        ctx.strokeText(`${Math.ceil(player.hp)}`, 0, barY + barH + 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`${Math.ceil(player.hp)}`, 0, barY + barH + 2);
      }
    }

    if (player.alive && this.settings.teamCount > 0 && player.teamIndex !== null) {
      const team = MULTI_WORM_TEAMS[player.teamIndex];
      if (team) {
        const ty = -42 + bob;
        drawRoundedRect(ctx, -15, ty - 7, 30, 12, 4);
        ctx.fillStyle = team.palette.band;
        ctx.fill();
        ctx.strokeStyle = '#160524';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.font = '900 8.5px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(team.shortTag, 0, ty - 0.5);
      }
    }

    ctx.restore();
  }

  private drawCircularAvatar(
    ctx: CanvasRenderingContext2D,
    player: MultiWormPlayer,
    cx: number,
    cy: number,
    r: number
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    if (player.avatarImg && player.avatarLoaded && player.avatarImg.naturalWidth > 0) {
      const img = player.avatarImg;
      const aspect = img.naturalWidth / img.naturalHeight;
      let drawW = r * 2;
      let drawH = r * 2;
      if (aspect > 1) drawW = drawH * aspect;
      else drawH = drawW / aspect;
      ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    } else {
      const bg = ctx.createRadialGradient(
        cx - r * 0.25,
        cy - r * 0.3,
        r * 0.1,
        cx,
        cy,
        r * 1.1
      );
      bg.addColorStop(0, '#350B56');
      bg.addColorStop(1, '#160524');
      ctx.fillStyle = bg;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      ctx.fillStyle = player.palette.body;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.15, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = player.palette.body;
      ctx.strokeStyle = '#181826';
      ctx.lineWidth = Math.max(1.5, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.42, r * 0.56, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = player.palette.band;
      ctx.fillRect(cx - r * 0.52, cy - r * 0.24, r * 1.04, r * 0.22);

      const eyeR = Math.max(2.6, r * 0.17);
      const eyeY = cy + r * 0.08;
      [-r * 0.2, r * 0.2].forEach((ox) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + ox, eyeY, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx + ox + player.facing * eyeR * 0.22, eyeY, eyeR * 0.48, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = '#181826';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.3, r * 0.18, 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      player.hasAimThisRound && this.phase === 'AIMING' ? '#F6C915' : player.palette.body;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
  }

  private truncateCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) {
      t = t.slice(0, -1);
    }
    return `${t}…`;
  }

  private wrapCanvasText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines = 2
  ): string[] {
    const words = text.trim().split(/\s+/);
    if (words.length === 0) return [''];
    const lines: string[] = [];
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (lines.length < maxLines - 1) {
        lines.push(current);
        current = words[i];
      } else {
        current = candidate;
      }
    }
    lines.push(this.truncateCanvasText(ctx, current, maxWidth));
    return lines;
  }

  private drawNumberBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    num: number,
    style: RosterLineStyle,
    spotlight = 0
  ) {
    ctx.save();
    if (spotlight > 0.02) {
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 12 * spotlight;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = style.color;
    ctx.fill();
    ctx.strokeStyle = '#160524';
    ctx.lineWidth = Math.max(1.8, radius * 0.2);
    ctx.stroke();

    const label = String(num);
    const fontPx = Math.round(radius * (label.length >= 2 ? 1.08 : 1.24));
    ctx.font = `900 ${fontPx}px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = style.ink;
    ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }

  private drawTopPlayerRoster(ctx: CanvasRenderingContext2D, scale: number) {
    const isAiming = this.phase === 'AIMING';
    const hasCountdown = isAiming && this.settings.aimCountdown > 0;
    const alive = this.players.filter((p) => p.alive);
    const hasTeamStrip = this.settings.teamCount > 0;
    const hasSuddenStrip =
      this.risingWaterActive ||
      this.suddenDeathActive ||
      (this.finalTwoRounds > 0 && alive.length === 2 && !this.winner);
    const extraStripOffset = (hasTeamStrip ? 30 : 0) + (hasSuddenStrip ? 30 : 0);
    const startY = (isAiming ? (hasCountdown ? 210 : 148) : 120) + extraStripOffset;
    this.lastRosterBottomY = startY;

    if (!this.settings.showTopRoster || this.phase === 'FIRING') return;
    if (alive.length === 0) return;

    const sorted = alive.slice().sort((a, b) => a.x - b.x);
    const n = sorted.length;
    const marginX = 20;
    const usableW = MW_W - marginX * 2;
    const maxRosterH = isAiming ? (hasCountdown ? 168 : 196) : 210;

    let best: {
      rows: number;
      gapX: number;
      gapY: number;
      isHorizontal: boolean;
      avatarR: number;
      fontSize: number;
      cardH: number;
      padTop: number;
      padMid: number;
      score: number;
    } | null = null;

    const maxCandidateRows = Math.min(3, n);
    for (let r = 1; r <= maxCandidateRows; r++) {
      const maxCols = Math.ceil(n / r);
      const gapX = Math.max(4, Math.min(12, Math.round(14 - maxCols * 0.55)));
      const gapY = r === 1 ? 0 : r === 2 ? 8 : 5;
      const baseCardW =
        n === 1 ? Math.min(360, usableW) : (usableW - gapX * (maxCols - 1)) / maxCols;
      const maxRowH = (maxRosterH - gapY * (r - 1)) / r;
      const isHorizontal = r === 1 && baseCardW >= 220;

      let avatarR: number;
      let fontSize: number;
      let cardH: number;
      let padTop = 0;
      let padMid = 0;

      if (isHorizontal) {
        avatarR = Math.round(Math.max(22, Math.min(32, baseCardW * 0.12, (maxRowH - 18) / 2)));
        fontSize = Math.round(Math.max(17, Math.min(24, avatarR * 0.72)));
        cardH = avatarR * 2 + 18;
      } else {
        fontSize = Math.round(Math.max(10.5, Math.min(18, baseCardW * 0.145, maxRowH * 0.2)));
        padTop = Math.max(4, Math.round(Math.min(8, maxRowH * 0.06)));
        padMid = Math.max(3, Math.round(fontSize * 0.32));
        const padBot = Math.max(4, Math.round(fontSize * 0.42));
        const maxRByH = Math.floor((maxRowH - fontSize - padTop - padMid - padBot) / 2);
        const maxRByW = Math.floor((baseCardW - 14) / 2);
        avatarR = Math.max(10, Math.min(30, maxRByH, maxRByW));
        cardH = avatarR * 2 + fontSize + padTop + padMid + padBot;
      }

      const widthReadability = Math.min(1, baseCardW / 116);
      const score =
        (isHorizontal ? avatarR + 12 : avatarR * widthReadability) - (r - 1) * 1.8;
      if (!best || score > best.score) {
        best = { rows: r, gapX, gapY, isHorizontal, avatarR, fontSize, cardH, padTop, padMid, score };
      }
    }

    if (!best) return;
    const { rows, gapX, gapY, isHorizontal, avatarR, fontSize, cardH, padTop, padMid } = best;
    this.lastRosterBottomY = startY + rows * cardH + (rows - 1) * gapY;

    const SPOTLIGHT_DURATION = 2.8;
    const wormBadgeR = Math.max(10.5, Math.min(13.5, Math.round(13 * Math.sqrt(scale))));
    const placedWormBadges: Array<{ x: number; y: number }> = [];

    interface BucketItem {
      player: MultiWormPlayer;
      rosterNum: number;
      lineStyle: RosterLineStyle;
      cmdAge: number;
      spotlight: number;
      targetX: number;
      targetY: number;
    }

    const rowBuckets: BucketItem[][] = Array.from({ length: rows }, () => []);
    sorted.forEach((p, idx) => {
      const lineStyle = ROSTER_LINE_STYLES[idx % ROSTER_LINE_STYLES.length];
      const cmdAge = this.time - (p.lastCommandAt ?? -99);
      const spotlight =
        cmdAge >= 0 && cmdAge < SPOTLIGHT_DURATION
          ? Math.max(0, 1 - Math.max(0, (cmdAge - 1.6) / 1.2))
          : 0;

      let targetY = p.y - 44 * scale;
      for (const prev of placedWormBadges) {
        if (
          Math.abs(prev.x - p.x) < wormBadgeR * 2.25 &&
          Math.abs(prev.y - targetY) < wormBadgeR * 2.2
        ) {
          targetY = prev.y - wormBadgeR * 2.25;
        }
      }
      targetY = Math.max(this.lastRosterBottomY + wormBadgeR + 10, targetY);
      placedWormBadges.push({ x: p.x, y: targetY });
      p._rosterStyle = lineStyle;
      p._badgeTopY = targetY - wormBadgeR;

      rowBuckets[idx % rows].push({
        player: p,
        rosterNum: idx + 1,
        lineStyle,
        cmdAge,
        spotlight,
        targetX: p.x,
        targetY,
      });
    });

    interface CardGeom extends BucketItem {
      x0: number;
      w: number;
      cx: number;
      cy: number;
      topY: number;
      bottomY: number;
      startLineY: number;
      cp1y: number;
      cp2y: number;
    }

    const cards: CardGeom[] = [];
    for (let r = 0; r < rows; r++) {
      const items = rowBuckets[r];
      const count = items.length;
      if (count === 0) continue;
      const rowCardW =
        n === 1 ? Math.min(360, usableW) : (usableW - gapX * (count - 1)) / count;
      const rowTotalW = count * rowCardW + (count - 1) * gapX;
      const rowStartX = (MW_W - rowTotalW) / 2;
      const topY = startY + r * (cardH + gapY);
      const cy = topY + cardH / 2;
      for (let col = 0; col < count; col++) {
        const entry = items[col];
        const x0 = rowStartX + col * (rowCardW + gapX);
        const cx = x0 + rowCardW / 2;
        const bottomY = topY + cardH;
        const startLineY = bottomY + 1;
        const spanY = Math.max(36, entry.targetY - startLineY);
        cards.push({
          ...entry,
          x0,
          w: rowCardW,
          cx,
          cy,
          topY,
          bottomY,
          startLineY,
          cp1y: startLineY + spanY * 0.42,
          cp2y: startLineY + spanY * 0.65,
        });
      }
    }

    ctx.save();
    const idleCards = cards.filter((c) => c.spotlight <= 0.02);
    const activeCards = cards
      .filter((c) => c.spotlight > 0.02)
      .sort((a, b) => a.spotlight - b.spotlight);

    const drawTetherLine = (c: CardGeom) => {
      const sp = c.spotlight;
      const isHot = sp > 0.02;

      ctx.beginPath();
      ctx.moveTo(c.cx, c.startLineY);
      ctx.bezierCurveTo(c.cx, c.cp1y, c.targetX, c.cp2y, c.targetX, c.targetY);
      ctx.strokeStyle = isHot
        ? `rgba(7, 29, 20, ${(0.25 + 0.34 * sp).toFixed(2)})`
        : 'rgba(7, 29, 20, 0.18)';
      ctx.lineWidth = isHot ? 4.4 + 3.2 * sp : 3.2;
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(c.cx, c.startLineY);
      ctx.bezierCurveTo(c.cx, c.cp1y, c.targetX, c.cp2y, c.targetX, c.targetY);
      ctx.strokeStyle = c.lineStyle.color;
      ctx.globalAlpha = isHot ? Math.min(1, 0.5 + 0.5 * sp) : 0.48;
      ctx.lineWidth = isHot ? 2.2 + 2.8 * sp : 2.0;
      if (isHot) {
        ctx.shadowColor = c.lineStyle.color;
        ctx.shadowBlur = 14 * sp;
      } else {
        ctx.setLineDash([8, 5]);
      }
      ctx.stroke();
      ctx.restore();

      if (isHot) {
        const pulseT = (c.cmdAge * 1.35) % 1;
        const pt = cubicBezierPoint(
          c.cx,
          c.startLineY,
          c.cx,
          c.cp1y,
          c.targetX,
          c.cp2y,
          c.targetX,
          c.targetY,
          pulseT
        );
        ctx.save();
        ctx.globalAlpha = Math.min(1, sp * 1.15);
        ctx.shadowColor = c.lineStyle.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = c.lineStyle.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    for (const c of idleCards) drawTetherLine(c);
    for (const c of activeCards) drawTetherLine(c);

    for (const c of cards) {
      this.drawNumberBadge(ctx, c.targetX, c.targetY, wormBadgeR, c.rosterNum, c.lineStyle, c.spotlight);
    }

    // Profile cards
    for (const c of cards) {
      const p = c.player;
      const sp = c.spotlight;
      const isHot = sp > 0.02;
      const aimed = p.hasAimThisRound && this.phase === 'AIMING';

      ctx.save();
      if (isHot) {
        ctx.shadowColor = c.lineStyle.color;
        ctx.shadowBlur = 18 * sp;
      }
      drawRoundedRect(ctx, c.x0, c.topY, c.w, cardH, Math.min(14, cardH * 0.25));
      ctx.fillStyle = isHot
        ? 'rgba(13, 46, 31, 0.96)'
        : aimed
          ? 'rgba(13, 46, 31, 0.92)'
          : 'rgba(7, 29, 20, 0.86)';
      ctx.fill();
      ctx.strokeStyle = isHot ? c.lineStyle.color : aimed ? '#F6C915' : c.lineStyle.color;
      ctx.lineWidth = isHot ? 2.8 : aimed ? 2.2 : 1.6;
      ctx.stroke();
      ctx.restore();

      const badgeR = Math.max(8, Math.min(11.5, Math.round(avatarR * 0.42)));

      if (isHorizontal) {
        const avX = c.x0 + 14 + avatarR;
        const avY = c.cy;
        this.drawCircularAvatar(ctx, p, avX, avY, avatarR);
        this.drawNumberBadge(ctx, avX - avatarR * 0.72, avY - avatarR * 0.72, badgeR, c.rosterNum, c.lineStyle, sp);

        const textX = avX + avatarR + 12;
        const maxTextW = c.x0 + c.w - textX - 12;
        ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = aimed ? '#F6C915' : '#ffffff';
        ctx.fillText(this.truncateCanvasText(ctx, p.nickname, maxTextW), textX, c.cy - (aimed ? 9 : 0));
        if (aimed) {
          const arrow = p.facing === 1 ? '→' : '←';
          ctx.font = `700 ${Math.max(12, Math.round(fontSize * 0.65))}px ui-monospace, Menlo, monospace`;
          ctx.fillStyle = '#fde047';
          ctx.fillText(`${arrow} ${p.angle}° · ${p.power}%`, textX, c.cy + 13);
        }
      } else {
        const avY = c.topY + padTop + avatarR;
        this.drawCircularAvatar(ctx, p, c.cx, avY, avatarR);
        this.drawNumberBadge(ctx, c.cx - avatarR * 0.74, avY - avatarR * 0.72, badgeR, c.rosterNum, c.lineStyle, sp);

        const labelY = avY + avatarR + padMid + fontSize * 0.45;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = aimed ? '#F6C915' : '#f8fafc';
        ctx.fillText(this.truncateCanvasText(ctx, p.nickname, c.w - 8), c.cx, labelY);
      }
    }

    ctx.restore();
  }

  private drawPlayerTags(ctx: CanvasRenderingContext2D, scale: number) {
    if (this.phase === 'FIRING') return;
    const alive = this.players.filter((p) => p.alive);
    if (alive.length === 0) return;

    const sorted = alive.slice().sort((a, b) => a.x - b.x);
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const rosterActive = this.settings.showTopRoster;

    const tagFontSize = alive.length > 30 ? 12.5 : alive.length > 16 ? 14 : 16;
    const subFontSize = alive.length > 30 ? 10.5 : 12;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const p of sorted) {
      const hasLocked = p.hasAimThisRound || (this.settings.keepLastAim && p.hasEverAimed);
      const showAimSub = this.phase === 'AIMING' && hasLocked;

      if (rosterActive) {
        if (!showAimSub) continue;
        const dirArrow = p.facing === 1 ? '→' : '←';
        const aimText = `${dirArrow} ${p.angle}° · ${p.power}%`;
        ctx.font = `700 ${subFontSize}px ui-monospace, Menlo, monospace`;
        const boxW = Math.max(72, ctx.measureText(aimText).width + 14);
        const boxH = subFontSize + 9;
        const anchorTop = p._badgeTopY ?? p.y - 54 * scale;
        let tagY = anchorTop - boxH * 0.5 - 5;

        for (const prev of placed) {
          if (
            Math.abs(prev.x - p.x) < (prev.w + boxW) * 0.48 &&
            Math.abs(prev.y - tagY) < (prev.h + boxH) * 0.56
          ) {
            tagY = prev.y - (prev.h + boxH) * 0.56 - 4;
          }
        }
        tagY = Math.max(this.lastRosterBottomY + boxH * 0.5 + 10, tagY);
        placed.push({ x: p.x, y: tagY, w: boxW, h: boxH });

        const bx = Math.max(boxW * 0.5 + 8, Math.min(MW_W - boxW * 0.5 - 8, p.x));
        const topY = tagY - boxH * 0.5;
        drawRoundedRect(ctx, bx - boxW / 2, topY, boxW, boxH, 6);
        ctx.fillStyle = 'rgba(7, 29, 20, 0.90)';
        ctx.fill();
        ctx.strokeStyle = p._rosterStyle
          ? p._rosterStyle.color
          : p.hasAimThisRound
            ? '#F6C915'
            : p.palette.body;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = p.hasAimThisRound ? '#F6C915' : '#cbd5e1';
        ctx.fillText(aimText, bx, topY + boxH * 0.5 + 0.5);
        continue;
      }

      const label = p.nickname;
      ctx.font = `700 ${tagFontSize}px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif`;
      const textW = ctx.measureText(label).width;
      const boxW = Math.max(82, textW + 20);
      const boxH = showAimSub ? tagFontSize + subFontSize + 14 : tagFontSize + 12;
      let tagY = p.y - 46 * scale - boxH * 0.5;

      for (const prev of placed) {
        if (
          Math.abs(prev.x - p.x) < (prev.w + boxW) * 0.48 &&
          Math.abs(prev.y - tagY) < (prev.h + boxH) * 0.56
        ) {
          tagY = prev.y - (prev.h + boxH) * 0.56 - 4;
        }
      }
      tagY = Math.max(220, tagY);
      placed.push({ x: p.x, y: tagY, w: boxW, h: boxH });

      const bx = Math.max(boxW * 0.5 + 8, Math.min(MW_W - boxW * 0.5 - 8, p.x));
      const topY = tagY - boxH * 0.5;

      drawRoundedRect(ctx, bx - boxW / 2, topY, boxW, boxH, 7);
      ctx.fillStyle =
        p.hasAimThisRound && this.phase === 'AIMING'
          ? 'rgba(13, 46, 31, 0.92)'
          : 'rgba(7, 29, 20, 0.82)';
      ctx.fill();
      ctx.strokeStyle =
        p.hasAimThisRound && this.phase === 'AIMING' ? '#F6C915' : p.palette.body;
      ctx.lineWidth = p.hasAimThisRound && this.phase === 'AIMING' ? 2.4 : 1.6;
      ctx.stroke();

      ctx.font = `700 ${tagFontSize}px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, bx, topY + tagFontSize * 0.5 + 5);

      if (showAimSub) {
        const dirArrow = p.facing === 1 ? '→' : '←';
        ctx.font = `700 ${subFontSize}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = p.hasAimThisRound ? '#F6C915' : '#cbd5e1';
        ctx.fillText(
          `${dirArrow} ${p.angle}° · ${p.power}%`,
          bx,
          topY + tagFontSize + subFontSize * 0.5 + 7
        );
      } else if (this.phase === 'AIMING' && !p.hasAimThisRound && !this.settings.keepLastAim) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.fillRect(bx - boxW * 0.32, topY + boxH - 4, boxW * 0.64, 2.5);
      } else {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(bx - boxW * 0.32, topY + boxH - 4, boxW * 0.64, 2.5);
      }
    }
    ctx.restore();
  }

  private drawRockets(ctx: CanvasRenderingContext2D) {
    for (const r of this.rockets) {
      if (r.y < 126) {
        ctx.save();
        const tx = Math.max(46, Math.min(MW_W - 46, r.x));
        const ty = 148;
        ctx.fillStyle = 'rgba(7, 29, 20, 0.90)';
        drawRoundedRect(ctx, tx - 44, ty - 14, 88, 28, 6);
        ctx.fill();
        ctx.strokeStyle = '#F6C915';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#F6C915';
        ctx.font = '700 15px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`▲ ${Math.round(Math.abs(r.y) / 10)}m`, tx, ty);
        ctx.restore();
        continue;
      }

      const angle = Math.atan2(r.vy, r.vx);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(angle);

      const flameLen = 14 + Math.random() * 11;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flameLen, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-12, -2.5);
      ctx.lineTo(-12 - flameLen * 0.6, 0);
      ctx.lineTo(-12, 2.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -4);
      ctx.lineTo(-16, -9);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.lineTo(-16, 9);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Candy-cane striped festive rocket fuselage
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, -12, -5, 22, 10, 3);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#dc2626';
      for (let sx = -14; sx < 12; sx += 7) {
        ctx.beginPath();
        ctx.moveTo(sx, -6);
        ctx.lineTo(sx + 3.5, -6);
        ctx.lineTo(sx + 0.5, 6);
        ctx.lineTo(sx - 3, 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      drawRoundedRect(ctx, -12, -5, 22, 10, 3);
      ctx.stroke();

      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(8, -5);
      ctx.quadraticCurveTo(19, 0, 8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const pt of this.particles) {
      const ratio = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      if (pt.type === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.globalAlpha = ratio * 0.85;
        ctx.lineWidth = 7 * ratio;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.type === 'flash') {
        const g = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, pt.r);
        g.addColorStop(0, `rgba(255,255,255,${ratio})`);
        g.addColorStop(0.45, `rgba(254,240,138,${ratio * 0.9})`);
        g.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.type === 'debris') {
        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.r * 0.5, pt.y - pt.r * 0.5, pt.r, pt.r);
      } else {
        ctx.globalAlpha = ratio * 0.9;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(
          pt.x,
          pt.y,
          pt.r * (pt.type === 'smoke' ? 1.35 - ratio * 0.45 : ratio),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#160524';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // ============================================================
  // MISSING PIECE BRANDED BROADCAST HUD (COMPACT FOR 715×760)
  // ============================================================

  private drawBroadcastHUD(ctx: CanvasRenderingContext2D) {
    const aliveCount = this.players.filter((p) => p.alive).length;
    const totalCount = this.players.length;
    const aimedCount = this.players.filter((p) => p.alive && p.hasAimThisRound).length;

    ctx.save();

    // Top bar (y=14, h=54)
    const barX = 24;
    const barY = 14;
    const barW = MW_W - 48;
    const barH = 54;

    drawRoundedRect(ctx, barX, barY, barW, barH, 16);
    ctx.fillStyle = 'rgba(7, 29, 20, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 201, 21, 0.60)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left: Missing Piece Logo + MultiWorm Title
    let titleStartX = barX + 16;
    if (this.brandLogoImg && this.brandLogoLoaded) {
      ctx.drawImage(this.brandLogoImg, barX + 12, barY + 9, 36, 36);
      titleStartX = barX + 56;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('MULTI', titleStartX, barY + 21);
    const mwW = ctx.measureText('MULTI').width;
    ctx.fillStyle = '#F6C915';
    ctx.fillText('WORM', titleStartX + mwW, barY + 21);

    ctx.font = '700 12px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe5d8';
    ctx.fillText('CHRISTMAS EDITION · LIVE', titleStartX, barY + 40);

    // Center: Phase indicator pill
    const phaseLabel =
      this.phase === 'JOINING'
        ? 'JOINING · TYPE !JOIN'
        : this.phase === 'AIMING'
          ? `AIMING · ${aimedCount}/${aliveCount} LOCKED`
          : this.phase === 'FIRING'
            ? this.preFirePause > 0
              ? 'LOCKED IN · FIRING...'
              : 'ROCKETS AWAY!'
            : this.winner
              ? 'VICTORY ROYALE'
              : 'ROUND COMPLETE';
    const phaseColor =
      this.phase === 'JOINING'
        ? '#38bdf8'
        : this.phase === 'AIMING'
          ? '#F6C915'
          : this.phase === 'FIRING'
            ? '#fb7185'
            : '#4ade80';

    ctx.font = '900 18px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const pillW = Math.min(360, ctx.measureText(phaseLabel).width + 38);
    const pillH = 34;
    const pillX = MW_W / 2 - pillW / 2;
    const pillY = barY + (barH - pillH) / 2;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
    ctx.fillStyle = 'rgba(13, 46, 31, 0.96)';
    ctx.fill();
    ctx.strokeStyle = phaseColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = phaseColor;
    ctx.fillText(phaseLabel, MW_W / 2, barY + barH / 2 + 1);

    // Right: Round + Alive Counter
    ctx.textAlign = 'right';
    ctx.font = '800 19px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#F6C915';
    ctx.fillText(`R${this.round}  ·  ${aliveCount}/${totalCount}`, barX + barW - 18, barY + 22);
    ctx.font = '700 12px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe5d8';
    ctx.fillText(
      this.phase === 'JOINING' ? 'OPEN LOBBY' : `${aliveCount} WORMS ALIVE`,
      barX + barW - 18,
      barY + 40
    );

    // Row 2: Wind Meter
    const isAiming = this.phase === 'AIMING';
    const wVal = this.settings.windEnabled ? this.wind : 0;
    const windColor = wVal > 0 ? '#38bdf8' : wVal < 0 ? '#fb923c' : '#94a3b8';

    const windY = barY + barH + 8;
    const windBoxW = isAiming ? barW : 390;
    const windBoxH = isAiming ? 64 : 38;
    const windX = (MW_W - windBoxW) / 2;

    drawRoundedRect(ctx, windX, windY, windBoxW, windBoxH, isAiming ? 15 : 12);
    ctx.fillStyle = 'rgba(7, 29, 20, 0.90)';
    ctx.fill();
    ctx.strokeStyle = isAiming
      ? Math.abs(wVal) > 0.05
        ? windColor
        : 'rgba(212, 164, 55, 0.5)'
      : 'rgba(212, 164, 55, 0.4)';
    ctx.lineWidth = isAiming ? 2.2 : 1.5;
    ctx.stroke();

    if (isAiming) {
      ctx.textAlign = 'left';
      ctx.font = '900 22px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('WIND', windX + 22, windY + 24);
      ctx.font = '700 14px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = !this.settings.windEnabled
        ? '#94a3b8'
        : Math.abs(wVal) < 0.05
          ? '#D6CBE2'
          : wVal > 0
            ? '#7dd3fc'
            : '#fdba74';
      const dirSub = !this.settings.windEnabled
        ? 'DISABLED'
        : Math.abs(wVal) < 0.05
          ? 'CALM'
          : wVal > 0
            ? 'BLOWING RIGHT'
            : 'BLOWING LEFT';
      ctx.fillText(dirSub, windX + 22, windY + 46);

      const meterX = windX + 185;
      const meterW = windBoxW - 365;
      const meterMid = meterX + meterW / 2;
      const meterH = 22;
      const meterY = windY + 14;

      drawRoundedRect(ctx, meterX, meterY, meterW, meterH, 11);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fill();

      if (this.settings.windEnabled && Math.abs(wVal) > 0.05) {
        const fillW = Math.max(14, (Math.abs(wVal) / 5) * (meterW / 2));
        const fillX = wVal > 0 ? meterMid : meterMid - fillW;
        ctx.save();
        drawRoundedRect(ctx, fillX, meterY, fillW, meterH, 11);
        ctx.fillStyle = windColor;
        ctx.fill();
        ctx.clip();
        const dirSign = wVal > 0 ? 1 : -1;
        const speedPx = (36 + Math.abs(wVal) * 24) * dirSign;
        const spacing = 28;
        const shift = (((this.time * speedPx) % spacing) + spacing) % spacing;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let cx = fillX - spacing + shift; cx < fillX + fillW + spacing; cx += spacing) {
          ctx.beginPath();
          ctx.moveTo(cx - 5 * dirSign, meterY + 5);
          ctx.lineTo(cx + 3 * dirSign, meterY + meterH / 2);
          ctx.lineTo(cx - 5 * dirSign, meterY + meterH - 5);
          ctx.stroke();
        }
        ctx.restore();
      }

      const ticks = [
        { frac: 0, label: '← 5' },
        { frac: 0.25, label: '2.5' },
        { frac: 0.5, label: '0' },
        { frac: 0.75, label: '2.5' },
        { frac: 1, label: '5 →' },
      ];
      ctx.font = '700 13px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      for (const tk of ticks) {
        const tx = meterX + meterW * tk.frac;
        ctx.fillStyle = tk.frac === 0.5 ? '#ffffff' : 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(
          tx - (tk.frac === 0.5 ? 2 : 1),
          tk.frac === 0.5 ? meterY - 4 : meterY + meterH + 2,
          tk.frac === 0.5 ? 4 : 2,
          tk.frac === 0.5 ? meterH + 8 : 5
        );
        ctx.fillStyle = tk.frac === 0.5 ? '#e2e8f0' : '#b7a6ca';
        ctx.fillText(tk.label, tx, windY + 52);
      }

      ctx.textAlign = 'right';
      ctx.font = '900 34px ui-monospace, Menlo, monospace';
      const arrow = wVal > 0 ? '→' : wVal < 0 ? '←' : '·';
      ctx.fillStyle = wVal === 0 ? '#94a3b8' : wVal > 0 ? '#7dd3fc' : '#fdba74';
      ctx.fillText(
        this.settings.windEnabled ? `${arrow} ${Math.abs(wVal).toFixed(1)}` : 'OFF',
        windX + windBoxW - 22,
        windY + windBoxH / 2 + 1
      );
    } else {
      ctx.textAlign = 'left';
      ctx.font = '800 17px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#D6CBE2';
      ctx.fillText('WIND', windX + 18, windY + 20);

      const meterX = windX + 86;
      const meterW = 190;
      const meterMid = meterX + meterW / 2;
      const meterY = windY + 14;
      const meterH = 11;
      drawRoundedRect(ctx, meterX, meterY, meterW, meterH, 5.5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();

      if (this.settings.windEnabled && Math.abs(this.wind) > 0.05) {
        const fillW = (Math.abs(this.wind) / 5) * (meterW / 2);
        ctx.fillStyle = windColor;
        if (this.wind > 0) drawRoundedRect(ctx, meterMid, meterY, fillW, meterH, 5.5);
        else drawRoundedRect(ctx, meterMid - fillW, meterY, fillW, meterH, 5.5);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(meterMid - 1.5, meterY - 3, 3, meterH + 6);

      ctx.textAlign = 'right';
      ctx.font = '800 18px ui-monospace, Menlo, monospace';
      const arrow = wVal > 0 ? '→' : wVal < 0 ? '←' : '·';
      ctx.fillStyle = wVal === 0 ? '#94a3b8' : wVal > 0 ? '#7dd3fc' : '#fdba74';
      ctx.fillText(
        this.settings.windEnabled ? `${arrow} ${Math.abs(wVal).toFixed(1)}` : 'OFF',
        windX + windBoxW - 18,
        windY + 20
      );
    }

    // Row 3: Aim Lock-In Countdown bar (hidden during Tutorial Demo so the Tutorial Card has clean space)
    if (this.phase === 'AIMING' && this.settings.aimCountdown > 0 && !this.tutorial?.active) {
      const timeLeft = Math.max(0, this.aimTimeLeft);
      const ratio = Math.max(0, Math.min(1, timeLeft / this.settings.aimCountdown));
      const urgent = timeLeft <= 5;
      const pulse = urgent ? 0.5 + 0.5 * Math.sin(this.time * 14) : 0;
      const cdW = barW;
      const cdH = 64;
      const cdX = barX;
      const cdY = windY + windBoxH + 8;

      ctx.save();
      if (urgent) {
        const s = 1 + pulse * 0.012;
        ctx.translate(cdX + cdW / 2, cdY + cdH / 2);
        ctx.scale(s, s);
        ctx.translate(-(cdX + cdW / 2), -(cdY + cdH / 2));
      }

      drawRoundedRect(ctx, cdX, cdY, cdW, cdH, 14);
      ctx.fillStyle = urgent ? 'rgba(69, 10, 10, 0.92)' : 'rgba(7, 29, 20, 0.92)';
      ctx.fill();
      ctx.strokeStyle = urgent ? '#ef4444' : '#F6C915';
      ctx.lineWidth = urgent ? 3 : 2.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '900 23px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = urgent ? '#fecaca' : '#F6C915';
      ctx.fillText('LOCKING IN', cdX + 20, cdY + 25);

      ctx.textAlign = 'center';
      ctx.font = '800 22px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = urgent ? '#fca5a5' : '#ffffff';
      ctx.fillText('Type: left/right · <0-90> <power> (45 80)', cdX + cdW / 2 + 12, cdY + 25, cdW - 320);

      ctx.textAlign = 'right';
      ctx.font = '900 34px ui-monospace, Menlo, monospace';
      ctx.fillStyle = urgent ? '#ffffff' : '#F6C915';
      const secDisplay = timeLeft <= 5 ? `${timeLeft.toFixed(1)}s` : `${Math.ceil(timeLeft)}s`;
      ctx.fillText(secDisplay, cdX + cdW - 20, cdY + 25);

      const trackX = cdX + 20;
      const trackY = cdY + 46;
      const trackW = cdW - 40;
      const trackH = 10;
      drawRoundedRect(ctx, trackX, trackY, trackW, trackH, 5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      if (ratio > 0.01) {
        drawRoundedRect(ctx, trackX, trackY, Math.max(10, trackW * ratio), trackH, 5);
        ctx.fillStyle = urgent ? '#ef4444' : '#F6C915';
        ctx.fill();
      }
      ctx.restore();
    }

    // Compact status strip for Team Mode or Sudden Death Mine countdown
    const showTeamStrip = this.settings.teamCount > 0 && !this.tutorial?.active;
    const showSuddenStrip =
      !this.tutorial?.active &&
      (this.risingWaterActive ||
        this.suddenDeathActive ||
        (this.finalTwoRounds > 0 && aliveCount === 2 && !this.winner));
    if (showTeamStrip || showSuddenStrip) {
      const stripY =
        this.phase === 'AIMING' && this.settings.aimCountdown > 0
          ? windY + windBoxH + 78
          : windY + windBoxH + 8;

      if (showTeamStrip) {
        const tc = this.settings.teamCount;
        const badgeW = 92;
        const gap = 8;
        const totalW = tc * badgeW + (tc - 1) * gap;
        const startX = (MW_W - totalW) / 2;
        for (let t = 0; t < tc; t++) {
          const team = MULTI_WORM_TEAMS[t];
          const aliveOnTeam = this.players.filter((p) => p.alive && p.teamIndex === t).length;
          const bx = startX + t * (badgeW + gap);
          drawRoundedRect(ctx, bx, stripY, badgeW, 24, 7);
          ctx.fillStyle = 'rgba(7, 29, 20, 0.90)';
          ctx.fill();
          ctx.strokeStyle = aliveOnTeam > 0 ? team.accent : 'rgba(148, 163, 184, 0.3)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = team.palette.body;
          ctx.beginPath();
          ctx.arc(bx + 14, stripY + 12, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.font = '800 13px ui-monospace, Menlo, monospace';
          ctx.fillStyle = aliveOnTeam > 0 ? '#ffffff' : '#64748b';
          ctx.fillText(`${team.shortTag} ${aliveOnTeam}`, bx + 25, stripY + 12.5);
        }
      }

      if (showSuddenStrip) {
        const sdY = showTeamStrip ? stripY + 30 : stripY;
        const risenPx = Math.max(0, Math.round(MW_WATER_Y - this.waterY));
        const sdText = this.risingWaterActive
          ? `SUDDEN DEATH R${this.finalTwoRounds} · RISING TIDE +${risenPx}px`
          : this.suddenDeathActive
            ? `SUDDEN DEATH R${this.finalTwoRounds} · ${this.mines.length} SKY MINES · TIDE AT R5`
            : this.settings.skyMinesEnabled
              ? `SUDDEN DEATH R${this.finalTwoRounds} · MINES AT R3 · RISING TIDE AT R5`
              : `SUDDEN DEATH R${this.finalTwoRounds} · RISING TIDE AT R5`;
        ctx.font = '900 19px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
        const sdW = Math.min(barW, ctx.measureText(sdText).width + 40);
        const sdX = (MW_W - sdW) / 2;
        drawRoundedRect(ctx, sdX, sdY, sdW, 34, 10);
        ctx.fillStyle = this.risingWaterActive
          ? 'rgba(12, 74, 110, 0.94)'
          : this.suddenDeathActive
            ? 'rgba(127, 29, 29, 0.92)'
            : 'rgba(7, 29, 20, 0.92)';
        ctx.fill();
        ctx.strokeStyle = this.risingWaterActive
          ? '#38bdf8'
          : this.suddenDeathActive
            ? '#ef4444'
            : '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.risingWaterActive
          ? '#e0f2fe'
          : this.suddenDeathActive
            ? '#fecaca'
            : '#fde047';
        ctx.fillText(sdText, MW_W / 2, sdY + 17.5, sdW - 24);
      }
    }

    ctx.restore();
  }

  private drawRoundKillsPopup(
    ctx: CanvasRenderingContext2D,
    popup: RoundPopupState,
    topY: number,
    compactForVictory = false
  ) {
    const age = Math.max(0, this.time - popup.openedAt);
    const popScale = age < 0.2 ? 0.88 + (age / 0.2) * 0.12 : 1.0;
    const alpha = Math.min(1, age / 0.15);
    const maxVisible = compactForVictory ? 4 : 6;
    const kills = popup.kills;
    const shownKills = kills.slice(0, maxVisible);
    const extraKills = Math.max(0, kills.length - maxVisible);

    const leaders = this.players
      .filter((p) => p.kills > 0)
      .sort((a, b) => b.kills - a.kills)
      .slice(0, 3);

    const cardW = 940;
    const padX = 34;
    const innerW = cardW - padX * 2;
    const headerH = 122;
    const rowH = compactForVictory ? 58 : 66;
    const rowsH =
      shownKills.length === 0 ? 78 : shownKills.length * rowH + (extraKills > 0 ? 36 : 0);
    const leadersH = leaders.length > 0 ? 84 : 0;
    const footerH = 52;
    const cardH = Math.min(MW_H - topY - 40, headerH + rowsH + leadersH + footerH);
    const cardX = (MW_W - cardW) / 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cardX + cardW / 2, topY + cardH / 2);
    ctx.scale(popScale, popScale);
    ctx.translate(-cardW / 2, -cardH / 2);

    drawRoundedRect(ctx, 0, 0, cardW, cardH, 24);
    ctx.fillStyle = 'rgba(7, 29, 20, 0.95)';
    ctx.fill();
    ctx.strokeStyle = this.isDraw ? '#fb923c' : '#F6C915';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = this.isDraw ? '#fb923c' : '#F6C915';
    const heading = this.isDraw
      ? `ROUND ${popup.round} — MUTUAL KO!`
      : `ROUND ${popup.round} KILLS`;
    ctx.fillText(heading, cardW / 2, 48);

    ctx.font = '700 23px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e5f2eb';
    const elimWord = kills.length === 1 ? '1 elimination' : `${kills.length} eliminations`;
    const aliveWord =
      popup.aliveCount === 1 ? '1 worm left' : `${popup.aliveCount} worms standing`;
    ctx.fillText(`${elimWord}  ·  ${aliveWord}`, cardW / 2, 92);

    ctx.fillStyle = 'rgba(212, 164, 55, 0.28)';
    ctx.fillRect(padX, 114, innerW, 2);

    let curY = headerH + 6;
    if (shownKills.length === 0) {
      ctx.font = '700 25px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#cfe5d8';
      ctx.fillText('No eliminations this round — everyone survived!', cardW / 2, curY + 34);
      curY += 74;
    } else {
      const boxH = rowH - 8;
      shownKills.forEach((k) => {
        drawRoundedRect(ctx, padX, curY, innerW, boxH, 14);
        ctx.fillStyle = 'rgba(13, 46, 31, 0.90)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 164, 55, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const midY = curY + boxH / 2;
        if (k.type === 'kill' && k.killer) {
          ctx.fillStyle = k.killerColor;
          ctx.beginPath();
          ctx.arc(padX + 26, midY, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.textAlign = 'left';
          ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(this.truncateCanvasText(ctx, k.killer, 270), padX + 48, midY + 1);

          const badgeW = 166;
          const badgeH = 32;
          drawRoundedRect(ctx, cardW / 2 - badgeW / 2, midY - badgeH / 2, badgeW, badgeH, 16);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.font = '900 18px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#f87171';
          ctx.fillText('ELIMINATED', cardW / 2, midY + 1);

          ctx.textAlign = 'right';
          ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#fda4af';
          ctx.fillText(this.truncateCanvasText(ctx, k.victim, 270), cardW - padX - 48, midY + 1);

          ctx.fillStyle = k.victimColor;
          ctx.beginPath();
          ctx.arc(cardW - padX - 26, midY, 10, 0, Math.PI * 2);
          ctx.fill();
        } else if (k.type === 'self') {
          ctx.fillStyle = k.victimColor;
          ctx.beginPath();
          ctx.arc(padX + 26, midY, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#F6C915';
          ctx.fillText(this.truncateCanvasText(ctx, k.victim, 520), padX + 48, midY + 1);

          ctx.textAlign = 'right';
          ctx.font = '900 20px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#F6C915';
          ctx.fillText('SELF-KO', cardW - padX - 20, midY + 1);
        } else if (k.type === 'water') {
          ctx.fillStyle = k.victimColor;
          ctx.beginPath();
          ctx.arc(padX + 26, midY, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText(this.truncateCanvasText(ctx, k.victim, 520), padX + 48, midY + 1);

          ctx.textAlign = 'right';
          ctx.font = '900 20px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#38bdf8';
          ctx.fillText('DROWNED', cardW - padX - 20, midY + 1);
        } else if (k.type === 'mine') {
          ctx.fillStyle = k.victimColor;
          ctx.beginPath();
          ctx.arc(padX + 26, midY, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#fca5a5';
          ctx.fillText(this.truncateCanvasText(ctx, k.victim, 520), padX + 48, midY + 1);

          ctx.textAlign = 'right';
          ctx.font = '900 20px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#ef4444';
          ctx.fillText('SKY MINE', cardW - padX - 20, midY + 1);
        } else {
          ctx.textAlign = 'left';
          ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#fda4af';
          ctx.fillText(this.truncateCanvasText(ctx, k.victim, 520), padX + 22, midY + 1);
          ctx.textAlign = 'right';
          ctx.font = '900 20px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#f87171';
          ctx.fillText('ELIMINATED', cardW - padX - 20, midY + 1);
        }
        curY += rowH;
      });

      if (extraKills > 0) {
        ctx.textAlign = 'center';
        ctx.font = '700 20px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = '#D6CBE2';
        ctx.fillText(`+ ${extraKills} more eliminations this round`, cardW / 2, curY + 14);
        curY += 34;
      }
    }

    if (leaders.length > 0 && curY + 70 < cardH - 36) {
      ctx.fillStyle = 'rgba(212, 164, 55, 0.22)';
      ctx.fillRect(padX, curY + 4, innerW, 2);
      ctx.textAlign = 'center';
      ctx.font = '800 19px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#D6CBE2';
      ctx.fillText('TOP KILLERS', cardW / 2, curY + 26);
      const leaderLine = leaders
        .map((p, idx) => `#${idx + 1} ${p.nickname} (${p.kills})`)
        .join('   ·   ');
      ctx.font = '800 24px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#F6C915';
      ctx.fillText(this.truncateCanvasText(ctx, leaderLine, innerW), cardW / 2, curY + 58);
    }

    ctx.textAlign = 'center';
    ctx.font = '700 20px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#4ade80';
    const hasAutoNext = !this.winner && !this.isDraw && this.nextRoundTimeLeft > 0;
    const footerText =
      this.winner || this.isDraw
        ? 'Host: Start a New Game to play again'
        : hasAutoNext
          ? `Round ${popup.round + 1} starting in ${Math.max(1, Math.ceil(this.nextRoundTimeLeft))}s...`
          : `Ready for Round ${popup.round + 1}`;
    ctx.fillText(footerText, cardW / 2, cardH - 26);

    if (hasAutoNext) {
      const barPad = 48;
      const barW = cardW - barPad * 2;
      const barH = 5;
      const barY = cardH - 11;
      const ratio = Math.max(0, Math.min(1, this.nextRoundTimeLeft / MW_NEXT_ROUND_DELAY));
      drawRoundedRect(ctx, barPad, barY, barW, barH, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fill();
      if (ratio > 0.01) {
        drawRoundedRect(ctx, barPad, barY, Math.max(8, barW * ratio), barH, 3);
        ctx.fillStyle = '#4ade80';
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawAimHelpPopup(ctx: CanvasRenderingContext2D, popup: AimHelpPopupState) {
    const elapsed = popup.maxTimer - popup.timer;
    const fadeIn = Math.min(1, elapsed / 0.22);
    const fadeOut = Math.min(1, popup.timer / 0.45);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    const popScale = elapsed < 0.22 ? 0.9 + (elapsed / 0.22) * 0.1 : 1.0;

    const cardW = 1036;
    const cardH = 720;
    const cardX = (MW_W - cardW) / 2;
    const cardY = 172;
    const padX = 28;
    const innerW = cardW - padX * 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
    ctx.scale(popScale, popScale);
    ctx.translate(-cardW / 2, -cardH / 2);

    drawRoundedRect(ctx, 0, 0, cardW, cardH, 26);
    ctx.fillStyle = 'rgba(7, 29, 20, 0.96)';
    ctx.fill();
    ctx.strokeStyle = '#F6C915';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 52px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#F6C915';
    ctx.fillText('HOW TO AIM IN CHAT', cardW / 2, 52, innerW);

    ctx.font = '800 30px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e5f2eb';
    ctx.fillText('Type your move in TikTok chat before 0s!', cardW / 2, 102, innerW);

    const rows = [
      { badge: '1', accent: '#38bdf8', cmd: 'left / right', desc: 'FACE YOUR WORM LEFT OR RIGHT' },
      { badge: '2', accent: '#4ade80', cmd: '45 80', desc: 'ANGLE (0–90°) + POWER (10–100)' },
      { badge: '3', accent: '#F6C915', cmd: 'left 60 75', desc: 'ALL IN ONE! WATCH THE WIND BAR' },
      { badge: '4', accent: '#f87171', cmd: 'jump left/right', desc: 'HOP ONCE PER TURN TO REPOSITION' },
    ];

    const rowH = 114;
    const rowGap = 14;
    let curY = 136;

    for (const row of rows) {
      drawRoundedRect(ctx, padX, curY, innerW, rowH, 18);
      ctx.fillStyle = 'rgba(13, 46, 31, 0.94)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 164, 55, 0.34)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const midY = curY + rowH / 2;
      ctx.beginPath();
      ctx.arc(padX + 38, midY, 25, 0, Math.PI * 2);
      ctx.fillStyle = row.accent;
      ctx.fill();
      ctx.font = '900 30px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#071a12';
      ctx.fillText(row.badge, padX + 38, midY + 1);

      const cmdBoxX = padX + 78;
      const cmdBoxW = 348;
      const cmdBoxH = 70;
      drawRoundedRect(ctx, cmdBoxX, midY - cmdBoxH / 2, cmdBoxW, cmdBoxH, 14);
      ctx.fillStyle = 'rgba(5, 20, 14, 0.96)';
      ctx.fill();
      ctx.strokeStyle = row.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = '900 34px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = row.accent;
      ctx.fillText(row.cmd, cmdBoxX + cmdBoxW / 2, midY + 1, cmdBoxW - 22);

      const descX = cmdBoxX + cmdBoxW + 22;
      const maxDescW = padX + innerW - descX - 18;
      ctx.font = '800 30px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      const descLines = this.wrapCanvasText(ctx, row.desc, maxDescW, 2);
      if (descLines.length === 1) {
        ctx.fillText(descLines[0], descX, midY + 1, maxDescW);
      } else {
        ctx.fillText(descLines[0], descX, midY - 18, maxDescW);
        ctx.fillText(descLines[1], descX, midY + 20, maxDescW);
      }

      curY += rowH + rowGap;
    }

    const barY = cardH - 36;
    const barH = 14;
    const ratio = Math.max(0, Math.min(1, popup.timer / popup.maxTimer));
    ctx.textAlign = 'center';
    ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e5f2eb';
    ctx.fillText(
      `Change aim anytime · Closing in ${Math.ceil(popup.timer)}s`,
      cardW / 2,
      barY - 26,
      innerW
    );

    drawRoundedRect(ctx, padX, barY, innerW, barH, 7);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
    if (ratio > 0.01) {
      drawRoundedRect(ctx, padX, barY, Math.max(14, innerW * ratio), barH, 7);
      ctx.fillStyle = '#F6C915';
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTutorialOverlay(ctx: CanvasRenderingContext2D, tut: MultiWormTutorialState) {
    // Draw victory confetti behind card if active (Step 6)
    if (this.confetti.length > 0) {
      for (const cf of this.confetti) {
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        ctx.restore();
      }
    }

    const popProgress = Math.min(1, tut.stepElapsed / 0.22);
    const popScale = 0.94 + popProgress * 0.06;
    const cardW = 1036;
    const padX = 32;
    const innerW = cardW - padX * 2;
    const cardX = (MW_W - cardW) / 2;
    const cardY = 164;

    ctx.save();
    ctx.font = '800 32px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const subLines = this.wrapCanvasText(ctx, tut.subtitle, innerW, 2);
    const cardH = subLines.length > 1 ? 294 : 256;

    ctx.globalAlpha = Math.min(1, tut.stepElapsed / 0.16);
    ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
    ctx.scale(popScale, popScale);
    ctx.translate(-cardW / 2, -cardH / 2);

    // Outer card surface (Christmas Evergreen Velvet)
    drawRoundedRect(ctx, 0, 0, cardW, cardH, 24);
    ctx.fillStyle = 'rgba(7, 29, 20, 0.96)';
    ctx.fill();
    ctx.strokeStyle = tut.accent;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Top row: STEP pill (left) + HOW TO PLAY label (center) + Step Dots (right)
    drawRoundedRect(ctx, padX, 16, 204, 42, 21);
    ctx.fillStyle = tut.accent;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 25px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#071a12';
    ctx.fillText(`STEP ${tut.stepIndex + 1} / ${tut.totalSteps}`, padX + 102, 38);

    ctx.font = '800 23px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(229, 242, 235, 0.82)';
    ctx.fillText('HOW TO PLAY', cardW / 2, 38);

    // Step indicator dots on the right
    const dotGap = 24;
    const dotsTotalW = (tut.totalSteps - 1) * dotGap;
    const dotsStartX = cardW - padX - dotsTotalW - 8;
    for (let i = 0; i < tut.totalSteps; i++) {
      const dx = dotsStartX + i * dotGap;
      ctx.beginPath();
      ctx.arc(dx, 37, i === tut.stepIndex ? 8 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle =
        i === tut.stepIndex
          ? tut.accent
          : i < tut.stepIndex
            ? 'rgba(246, 201, 21, 0.72)'
            : 'rgba(255, 255, 255, 0.24)';
      ctx.fill();
    }

    // Headline
    ctx.textAlign = 'center';
    ctx.font = '900 48px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tut.title, cardW / 2, 95, innerW);

    // Command pill
    ctx.font = '900 36px ui-monospace, Menlo, monospace';
    const cmdW = Math.min(innerW, Math.max(280, ctx.measureText(tut.command).width + 64));
    const cmdH = 64;
    const cmdX = (cardW - cmdW) / 2;
    const cmdY = 128;
    drawRoundedRect(ctx, cmdX, cmdY, cmdW, cmdH, 16);
    ctx.fillStyle = 'rgba(5, 20, 14, 0.98)';
    ctx.fill();
    ctx.strokeStyle = tut.accent;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.fillStyle = tut.accent;
    ctx.fillText(tut.command, cardW / 2, cmdY + cmdH / 2 + 1, cmdW - 28);

    // Subtitle (large, phone-readable, 1–2 wrapped lines)
    ctx.font = '800 32px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f3faf6';
    if (subLines.length === 1) {
      ctx.fillText(subLines[0], cardW / 2, 224, innerW);
    } else {
      ctx.fillText(subLines[0], cardW / 2, 224, innerW);
      ctx.fillText(subLines[1], cardW / 2, 263, innerW);
    }

    ctx.restore();

    // Animated Simulated TikTok Chat Bubble below the card
    if (tut.chatDemo) {
      const bubbleY = cardY + cardH + 12;
      const bubbleH = 64;
      const nickStr = `@${tut.chatDemo.nickname}: `;
      const msgStr = tut.chatDemo.text;
      ctx.save();
      ctx.font = '900 30px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      const nickW = ctx.measureText(nickStr).width;
      ctx.font = '900 31px ui-monospace, Menlo, monospace';
      const msgW = ctx.measureText(msgStr).width;
      const bubbleW = Math.min(1024, nickW + msgW + 76);
      const bubbleX = (MW_W - bubbleW) / 2;

      drawRoundedRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 32);
      ctx.fillStyle = 'rgba(7, 29, 20, 0.96)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(246, 201, 21, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Festive holly red dot
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(bubbleX + 28, bubbleY + bubbleH / 2, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#F6C915';
      ctx.fillText(nickStr, bubbleX + 48, bubbleY + bubbleH / 2 + 1);

      ctx.font = '900 31px ui-monospace, Menlo, monospace';
      ctx.fillStyle = '#ffffff';
      const maxMsgW = Math.max(120, bubbleW - nickW - 68);
      ctx.fillText(
        this.truncateCanvasText(ctx, msgStr, maxMsgW),
        bubbleX + 48 + nickW,
        bubbleY + bubbleH / 2 + 1,
        maxMsgW
      );
      ctx.restore();
    }
  }

  private drawBannersAndVictory(ctx: CanvasRenderingContext2D) {
    if (this.tutorial?.active) {
      this.drawTutorialOverlay(ctx, this.tutorial);
      return;
    }

    if (this.aimHelpPopup && this.phase === 'AIMING' && !this.winner) {
      this.drawAimHelpPopup(ctx, this.aimHelpPopup);
    }

    if (this.banner && !this.winner && this.phase !== 'ROUND_OVER') {
      const b = this.banner;
      const progress = 1 - b.timer / b.maxTimer;
      let alpha = 1;
      if (progress < 0.12) alpha = progress / 0.12;
      else if (progress > 0.82) alpha = (1 - progress) / 0.18;
      const scalePop = progress < 0.15 ? 0.86 + (progress / 0.15) * 0.14 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(MW_W / 2, 360);
      ctx.scale(scalePop, scalePop);

      drawRoundedRect(ctx, -480, -74, 960, 148, 24);
      ctx.fillStyle = 'rgba(7, 29, 20, 0.95)';
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 52px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = b.color;
      ctx.fillText(b.title, 0, b.subtitle ? -20 : 0, 900);
      if (b.subtitle) {
        ctx.font = '800 30px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = '#f3faf6';
        ctx.fillText(b.subtitle, 0, 32, 900);
      }
      ctx.restore();
    }

    if (this.phase === 'ROUND_OVER' && this.roundPopup && !this.winner) {
      this.drawRoundKillsPopup(ctx, this.roundPopup, 200, false);
    }

    if (this.winner) {
      for (const cf of this.confetti) {
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(MW_W / 2, 295);
      drawRoundedRect(ctx, -390, -118, 780, 236, 24);
      ctx.fillStyle = 'rgba(7, 29, 20, 0.96)';
      ctx.fill();
      ctx.strokeStyle = '#F6C915';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Championship Gold Crown
      ctx.fillStyle = '#F6C915';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-36, -54);
      ctx.lineTo(-44, -86);
      ctx.lineTo(-15, -70);
      ctx.lineTo(0, -96);
      ctx.lineTo(15, -70);
      ctx.lineTo(44, -86);
      ctx.lineTo(36, -54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const winTeam =
        this.winningTeamIndex !== null ? MULTI_WORM_TEAMS[this.winningTeamIndex] || null : null;

      ctx.font = '800 24px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = winTeam ? winTeam.accent : '#F6C915';
      ctx.fillText(winTeam ? 'TEAM VICTORY' : 'VICTORY ROYALE', 0, -24);

      ctx.font = '900 54px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      const headline = winTeam ? `${winTeam.name.toUpperCase()} WINS!` : this.winner.nickname;
      ctx.fillText(this.truncateCanvasText(ctx, headline, 720), 0, 30);

      ctx.font = '600 22px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#D6CBE2';
      if (winTeam) {
        const survivors = this.players
          .filter((p) => p.alive && p.teamIndex === winTeam.index)
          .map((p) => p.nickname)
          .join(', ');
        ctx.fillText(
          this.truncateCanvasText(ctx, `Survived ${this.round} rounds  ·  ${survivors}`, 720),
          0,
          82
        );
      } else {
        const killLabel =
          this.winner.kills === 1 ? '1 elimination' : `${this.winner.kills} eliminations`;
        ctx.fillText(`Survived ${this.round} rounds  ·  ${killLabel}`, 0, 82);
      }
      ctx.restore();

      if (this.roundPopup && this.roundPopup.kills.length > 0) {
        this.drawRoundKillsPopup(ctx, this.roundPopup, 438, true);
      }
    }
  }
}

export const multiWormEngine = new MultiWormEngine();
