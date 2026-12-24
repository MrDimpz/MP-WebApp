import { generateProfilePicture } from '../data/avatarGenerator';
import { computeRaceStandings } from './raceLogic';
import {
  ElimEffectId,
  GameMode,
  GamePhase,
  HatCosmeticId,
  Player,
  TrailCosmeticId,
} from '../types/game';

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface PhysicsBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  targetRadius: number;
  scale: number;
  shakeTimer: number;
  safePopTimer: number;
  wordBubble?: {
    word: string;
    timer: number;
    maxTimer: number;
  };
  trail: TrailPoint[];
  trailTick: number;
  edgeState: 'NONE' | 'SHOOTING' | 'STUCK';
  edgeSide?: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT';
  edgeRatio?: number;
  player: Player;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'square' | 'confetti' | 'star' | 'spark' | 'heart';
  rotation: number;
  vRot: number;
  gravity: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
  implode?: boolean;
  fillAlpha?: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  bgColor?: string;
  life: number;
  maxLife: number;
  scale: number;
}

export class PhysicsArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number = 400;
  private height: number = 400;
  private dpr: number = 1;

  private bodies: Map<string, PhysicsBody> = new Map();
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private lightningBolts: LightningBolt[] = [];
  private floatingTexts: FloatingText[] = [];
  private imageCache: Map<string, HTMLImageElement | 'error'> = new Map();
  private watermarkImg: HTMLImageElement | null = null;

  private phase: GamePhase = 'LOBBY';
  private gameMode: GameMode = 'BATTLE';
  private raceElimPercent: number = 30;
  private timeRemaining: number = 15;
  private isUrgent: boolean = false;
  private isOverlay: boolean = false;
  private elapsedTime: number = 0;
  private confettiCooldown: number = 0;

  // Battle sequence state (balls collide and destroy unsafe players)
  private battleActive: boolean = false;
  private battleUnsafeIds: Set<string> = new Set();
  private battleDestroyedIds: Set<string> = new Set();
  private battleElapsed: number = 0;
  private battleDuration: number = 2.6;
  private battleSweepCooldown: number = 0;
  private battleAnimatedCount: number = 0;
  private lastBattleSoundAt: number = 0;
  private onBattleHit?: () => void;

  // Race mode state (vertical bottom-up climb & rear-cutoff elimination)
  private raceOrder: string[] = [];
  private raceVisualScaleMax: number = 44;
  private raceTargetScaleMax: number = 44;
  private raceCutoffDistance: number = 0;
  private raceCutoffY: number = 0;
  private raceHasCutoff: boolean = false;
  private raceDangerIds: Set<string> = new Set();
  private raceLeaderId: string | null = null;
  private raceElimCount: number = 0;
  private raceElimActive: boolean = false;
  private raceElimQueue: string[] = [];
  private raceElimDestroyedIds: Set<string> = new Set();
  private raceElimElapsed: number = 0;
  private raceElimDuration: number = 1.8;
  private raceElimAnimatedCount: number = 0;
  private raceSweepY: number = 0;

  private rafId: number | null = null;
  private lastFrameTime: number = 0;

  constructor(
    canvas: HTMLCanvasElement,
    isOverlay: boolean = false,
    onBattleHit?: () => void
  ) {
    this.canvas = canvas;
    this.isOverlay = isOverlay;
    this.onBattleHit = onBattleHit;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to acquire 2D canvas context');
    }
    this.ctx = context;
    if (typeof Image !== 'undefined') {
      const logo = new Image();
      logo.src = '/assets/aistudio/3d_logo_944e5372.png';
      this.watermarkImg = logo;
    }
    this.resize();
  }

  public setOverlayMode(isOverlay: boolean): void {
    if (this.isOverlay === isOverlay) return;
    this.isOverlay = isOverlay;
    this.resize();
  }

  private visibilityHandler: (() => void) | null = null;

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      this.rafId = null;
      if (typeof document !== 'undefined' && document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };

    if (typeof document !== 'undefined' && !this.visibilityHandler) {
      this.visibilityHandler = () => {
        if (document.hidden) {
          if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
          }
        } else if (this.rafId === null) {
          this.lastFrameTime = performance.now();
          this.rafId = requestAnimationFrame(tick);
        }
      };
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }

    if (typeof document === 'undefined' || !document.hidden) {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (typeof document !== 'undefined' && this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }

  public resize(): void {
    const host = this.canvas.parentElement ?? this.canvas;
    const rect = host.getBoundingClientRect();
    const cssW = Math.floor(rect.width);
    const cssH = Math.floor(rect.height);
    if (cssW <= 0 || cssH <= 0) return;
    // Lower DPR on overlay dramatically reduces GPU fillrate & OBS browser-source lag
    const nextDpr = this.isOverlay ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    const nextCanvasW = Math.round(cssW * nextDpr);
    const nextCanvasH = Math.round(cssH * nextDpr);
    if (
      this.dpr === nextDpr &&
      this.width === cssW &&
      this.height === cssH &&
      this.canvas.width === nextCanvasW &&
      this.canvas.height === nextCanvasH
    ) {
      return;
    }
    this.dpr = nextDpr;
    this.width = cssW;
    this.height = cssH;
    this.canvas.width = nextCanvasW;
    this.canvas.height = nextCanvasH;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public setGameMode(mode: GameMode, raceElimPercent: number = 30): void {
    const modeChanged = this.gameMode !== mode;
    this.gameMode = mode;
    this.raceElimPercent = raceElimPercent;
    if (!modeChanged) {
      this.recomputeRaceStandings();
      return;
    }

    this.battleActive = false;
    this.battleUnsafeIds.clear();
    this.battleDestroyedIds.clear();
    this.raceElimActive = false;
    this.raceElimQueue = [];
    this.raceElimDestroyedIds.clear();
    this.raceVisualScaleMax = 44;
    this.raceTargetScaleMax = 44;
    this.releaseAllEdgeBodies(false);

    if (mode === 'RACE') {
      const aliveIds = Array.from(this.bodies.keys());
      this.raceOrder = aliveIds;
      const raceRadius = this.computeRaceRadius(aliveIds.length);
      for (const body of this.bodies.values()) {
        body.vx = 0;
        body.vy = 0;
        body.targetRadius = raceRadius;
        body.trail.length = 0;
      }
      this.recomputeRaceStandings();
    } else {
      const battleRadius = this.computeTargetRadius(this.bodies.size);
      for (const body of this.bodies.values()) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 40;
        body.vx = Math.cos(angle) * speed;
        body.vy = Math.sin(angle) * speed;
        body.targetRadius = battleRadius;
        body.trail.length = 0;
      }
    }
  }

  public setPhaseState(phase: GamePhase, timeRemaining: number): void {
    const prevPhase = this.phase;
    this.phase = phase;
    this.timeRemaining = timeRemaining;
    this.isUrgent =
      (phase === 'ACTIVE_WAVE' && timeRemaining <= 3.1 && timeRemaining > 0) ||
      phase === 'LAG_GRACE';
    if (phase !== 'ELIMINATION') {
      this.battleActive = false;
      this.battleUnsafeIds.clear();
      this.battleDestroyedIds.clear();
      this.raceElimActive = false;
      this.raceElimQueue = [];
      this.raceElimDestroyedIds.clear();
    }
    if (
      this.gameMode === 'BATTLE' &&
      (phase === 'LOBBY' ||
        phase === 'WAVE_INTRO' ||
        phase === 'MEMORIAL' ||
        phase === 'VICTORY')
    ) {
      this.releaseAllEdgeBodies(phase === 'LOBBY' || phase === 'WAVE_INTRO');
    }
    if (
      this.gameMode === 'RACE' &&
      (phase === 'LOBBY' || (phase === 'WAVE_INTRO' && prevPhase !== 'WAVE_INTRO'))
    ) {
      this.raceVisualScaleMax = 44;
      this.raceTargetScaleMax = 44;
      this.raceHasCutoff = false;
    }
  }

  private getBattleEdgeBounds(radius: number): {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } {
    const minX = 12 + radius;
    const maxX = Math.max(minX, this.width - 12 - radius);
    const minY = 18 + radius * 1.45;
    const maxY = Math.max(minY, this.height - 40 - radius);
    return { minX, maxX, minY, maxY };
  }

  private edgePointFromSideRatio(
    side: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT',
    ratio: number,
    radius: number
  ): { x: number; y: number } {
    const { minX, maxX, minY, maxY } = this.getBattleEdgeBounds(radius);
    const r = Math.max(0, Math.min(1, ratio));
    switch (side) {
      case 'TOP':
        return { x: minX + r * (maxX - minX), y: minY };
      case 'BOTTOM':
        return { x: minX + r * (maxX - minX), y: maxY };
      case 'LEFT':
        return { x: minX, y: minY + r * (maxY - minY) };
      case 'RIGHT':
        return { x: maxX, y: minY + r * (maxY - minY) };
    }
  }

  private perimeterToSideRatio(
    pRaw: number,
    radius: number
  ): { side: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT'; ratio: number; x: number; y: number } {
    const { minX, maxX, minY, maxY } = this.getBattleEdgeBounds(radius);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const perim = 2 * (spanX + spanY);
    const p = ((pRaw % perim) + perim) % perim;

    if (p < spanX) {
      const ratio = p / spanX;
      return { side: 'TOP', ratio, x: minX + p, y: minY };
    }
    if (p < spanX + spanY) {
      const d = p - spanX;
      const ratio = d / spanY;
      return { side: 'RIGHT', ratio, x: maxX, y: minY + d };
    }
    if (p < 2 * spanX + spanY) {
      const d = p - (spanX + spanY);
      const ratio = 1 - d / spanX;
      return { side: 'BOTTOM', ratio, x: maxX - d, y: maxY };
    }
    const d = p - (2 * spanX + spanY);
    const ratio = 1 - d / spanY;
    return { side: 'LEFT', ratio, x: minX, y: maxY - d };
  }

  private launchBodyToEdge(body: PhysicsBody): void {
    if (this.gameMode !== 'BATTLE') return;
    if (body.edgeState === 'SHOOTING' || body.edgeState === 'STUCK') return;

    const r = Math.max(body.radius, body.targetRadius);
    const { minX, maxX, minY, maxY } = this.getBattleEdgeBounds(r);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const perim = 2 * (spanX + spanY);

    // Project outward from stadium center through bubble's current position to hit the nearest edge
    const cx = this.width / 2;
    const cy = this.height / 2;
    let dx = body.x - cx;
    let dy = body.y - cy;
    if (Math.hypot(dx, dy) < 8) {
      const randAngle = Math.random() * Math.PI * 2;
      dx = Math.cos(randAngle);
      dy = Math.sin(randAngle);
    }

    let bestT = Infinity;
    let hitSide: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT' = 'TOP';
    if (dx > 0.001) {
      const t = (maxX - cx) / dx;
      if (t > 0 && t < bestT) {
        bestT = t;
        hitSide = 'RIGHT';
      }
    } else if (dx < -0.001) {
      const t = (minX - cx) / dx;
      if (t > 0 && t < bestT) {
        bestT = t;
        hitSide = 'LEFT';
      }
    }
    if (dy > 0.001) {
      const t = (maxY - cy) / dy;
      if (t > 0 && t < bestT) {
        bestT = t;
        hitSide = 'BOTTOM';
      }
    } else if (dy < -0.001) {
      const t = (minY - cy) / dy;
      if (t > 0 && t < bestT) {
        bestT = t;
        hitSide = 'TOP';
      }
    }

    const hx = Math.max(minX, Math.min(maxX, cx + dx * bestT));
    const hy = Math.max(minY, Math.min(maxY, cy + dy * bestT));

    let p0 = 0;
    if (hitSide === 'TOP') p0 = hx - minX;
    else if (hitSide === 'RIGHT') p0 = spanX + (hy - minY);
    else if (hitSide === 'BOTTOM') p0 = spanX + spanY + (maxX - hx);
    else p0 = 2 * spanX + spanY + (maxY - hy);

    // Collect already-claimed edge positions so safe bubbles spread cleanly around the edges
    const occupied: Array<{ x: number; y: number }> = [];
    for (const other of this.bodies.values()) {
      if (
        other.id !== body.id &&
        (other.edgeState === 'SHOOTING' || other.edgeState === 'STUCK') &&
        other.edgeSide &&
        other.edgeRatio !== undefined
      ) {
        occupied.push(this.edgePointFromSideRatio(other.edgeSide, other.edgeRatio, other.radius));
      }
    }

    const minSpacing = Math.max(16, r * 2.1);
    const step = Math.max(14, r * 1.9);
    const maxSteps = Math.ceil(perim / (2 * step)) + 1;

    let chosen = this.perimeterToSideRatio(p0, r);
    let bestFallbackMinDist = -1;

    for (let k = 0; k <= maxSteps; k++) {
      const offsets = k === 0 ? [0] : [k * step, -k * step];
      let foundOpen = false;
      for (const off of offsets) {
        const cand = this.perimeterToSideRatio(p0 + off, r);
        let nearestDist = Infinity;
        for (const occ of occupied) {
          const d = Math.hypot(cand.x - occ.x, cand.y - occ.y);
          if (d < nearestDist) nearestDist = d;
        }
        if (nearestDist >= minSpacing) {
          chosen = cand;
          foundOpen = true;
          break;
        }
        if (nearestDist > bestFallbackMinDist) {
          bestFallbackMinDist = nearestDist;
          chosen = cand;
        }
      }
      if (foundOpen) break;
    }

    body.edgeState = 'SHOOTING';
    body.edgeSide = chosen.side;
    body.edgeRatio = chosen.ratio;

    const toDx = chosen.x - body.x;
    const toDy = chosen.y - body.y;
    const toDist = Math.hypot(toDx, toDy) || 1;
    const launchSpeed = 760;
    body.vx = (toDx / toDist) * launchSpeed;
    body.vy = (toDy / toDist) * launchSpeed;
  }

  private releaseAllEdgeBodies(pushInward: boolean): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    for (const body of this.bodies.values()) {
      const wasStuck = body.edgeState !== 'NONE';
      body.edgeState = 'NONE';
      body.edgeSide = undefined;
      body.edgeRatio = undefined;
      if (wasStuck && pushInward) {
        const dx = cx - body.x;
        const dy = cy - body.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 75 + Math.random() * 55;
        body.vx = (dx / dist) * speed + (Math.random() - 0.5) * 40;
        body.vy = (dy / dist) * speed + (Math.random() - 0.5) * 40;
      }
    }
  }

  private getRaceTrackBounds(): {
    padX: number;
    topTrackY: number;
    bottomRowY: number;
    trackHeight: number;
  } {
    const padX = 16;
    const topTrackY = 48;
    const bottomRowY = Math.max(topTrackY + 95, this.height - 56);
    const trackHeight = Math.max(95, bottomRowY - topTrackY);
    return { padX, topTrackY, bottomRowY, trackHeight };
  }

  private computeRaceRadius(count: number): number {
    const { padX } = this.getRaceTrackBounds();
    const usableW = Math.max(100, this.width - padX * 2);
    const safeCount = Math.max(1, count);
    const slotW = usableW / safeCount;
    return Math.max(6.5, Math.min(28, slotW * 0.42));
  }

  private getRaceSlotX(index: number, count: number): number {
    const { padX } = this.getRaceTrackBounds();
    const usableW = Math.max(100, this.width - padX * 2);
    return padX + ((index + 0.5) / Math.max(1, count)) * usableW;
  }

  private recomputeRaceStandings(): void {
    const playersList = Array.from(this.bodies.values()).map((b) => b.player);
    const standings = computeRaceStandings(playersList, this.raceElimPercent);
    this.raceTargetScaleMax = Math.max(40, standings.maxDistance * 1.12);
    this.raceDangerIds = standings.dangerIds;
    this.raceElimCount = standings.elimCount;
    this.raceLeaderId =
      standings.maxDistance > 0 && standings.ranked.length > 0 ? standings.ranked[0].id : null;
    this.raceHasCutoff =
      !standings.isTotalWipeout && standings.elimCount > 0 && standings.ranked.length >= 2;
    this.raceCutoffDistance = standings.cutoffDistance;
  }

  public syncPlayers(players: Player[]): void {
    const alivePlayers = players.filter((p) => p.alive);
    const activeIds = new Set(alivePlayers.map((p) => p.id));

    // Remove non-alive bodies (note: triggerElimination should be called before removing them for explosions)
    for (const id of Array.from(this.bodies.keys())) {
      if (!activeIds.has(id)) {
        this.bodies.delete(id);
      }
    }

    // Keep stable lane ordering across the bottom row for Race Mode
    this.raceOrder = this.raceOrder.filter((id) => activeIds.has(id));
    const orderedSet = new Set(this.raceOrder);
    for (const p of alivePlayers) {
      if (!orderedSet.has(p.id)) {
        this.raceOrder.push(p.id);
        orderedSet.add(p.id);
      }
    }

    const baseRadius =
      this.gameMode === 'RACE'
        ? this.computeRaceRadius(alivePlayers.length)
        : this.computeTargetRadius(alivePlayers.length);
    const pad = Math.max(26, baseRadius + 14);
    const { bottomRowY } = this.getRaceTrackBounds();

    for (const player of alivePlayers) {
      // Do not respawn bodies already destroyed during the current elimination sequence
      if (this.battleActive && this.battleDestroyedIds.has(player.id)) {
        continue;
      }
      if (this.raceElimActive && this.raceElimDestroyedIds.has(player.id)) {
        continue;
      }
      const existing = this.bodies.get(player.id);
      if (existing) {
        const prevAvatarUrl = existing.player.avatarUrl;
        const prevLoadout = existing.player.loadout;
        const loadoutChanged =
          prevLoadout.hat !== player.loadout.hat ||
          prevLoadout.trail !== player.loadout.trail ||
          prevLoadout.elimEffect !== player.loadout.elimEffect;

        existing.player = player;
        existing.targetRadius = baseRadius;

        if (loadoutChanged) {
          if (player.loadout.trail === 'none') {
            existing.trail = [];
          }
          if (this.phase === 'LOBBY') {
            existing.safePopTimer = Math.max(existing.safePopTimer, 0.35);
            this.spawnSimpleSparks(existing.x, existing.y, '#F6C915', 8);
          }
        }

        if (player.avatarUrl && player.avatarUrl !== prevAvatarUrl) {
          const cached = this.imageCache.get(player.avatarUrl);
          if (!cached || cached === 'error') {
            this.imageCache.delete(player.avatarUrl);
            this.preloadAvatar(player.avatarUrl);
          }
        }

        if (this.gameMode === 'BATTLE') {
          const isRoundActive = this.phase === 'ACTIVE_WAVE' || this.phase === 'LAG_GRACE';
          if (player.safe && isRoundActive && existing.edgeState === 'NONE') {
            this.launchBodyToEdge(existing);
          } else if (!player.safe && existing.edgeState !== 'NONE') {
            existing.edgeState = 'NONE';
            existing.edgeSide = undefined;
            existing.edgeRatio = undefined;
          }
        }
      } else {
        let spawnX: number;
        let spawnY: number;
        let vx = 0;
        let vy = 0;

        if (this.gameMode === 'RACE') {
          const laneIndex = Math.max(0, this.raceOrder.indexOf(player.id));
          spawnX = this.getRaceSlotX(laneIndex, this.raceOrder.length);
          spawnY = bottomRowY;
        } else {
          // Spawn organically near center/upper arena with gentle velocity
          spawnX = pad + Math.random() * Math.max(20, this.width - pad * 2);
          spawnY = pad + Math.random() * Math.max(20, this.height - pad * 2);
          const angle = Math.random() * Math.PI * 2;
          const speed = 28 + Math.random() * 44;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }

        const createdBody: PhysicsBody = {
          id: player.id,
          x: spawnX,
          y: spawnY,
          vx,
          vy,
          radius: baseRadius * 0.25,
          targetRadius: baseRadius,
          scale: 0.2,
          shakeTimer: 0,
          safePopTimer: 0,
          trail: [],
          trailTick: 0,
          edgeState: 'NONE',
          player,
        };
        this.bodies.set(player.id, createdBody);
        if (
          this.gameMode === 'BATTLE' &&
          player.safe &&
          (this.phase === 'ACTIVE_WAVE' || this.phase === 'LAG_GRACE')
        ) {
          this.launchBodyToEdge(createdBody);
        }

        // Preload player's profile picture (or offline illustrated fallback avatar)
        const primaryUrl = player.avatarUrl || generateProfilePicture(player.username);
        if (!this.imageCache.has(primaryUrl)) {
          this.preloadAvatar(primaryUrl);
        }
        const fallbackUrl = generateProfilePicture(player.username);
        if (fallbackUrl !== primaryUrl && !this.imageCache.has(fallbackUrl)) {
          this.preloadAvatar(fallbackUrl);
        }

        // Join burst particles
        this.spawnSimpleSparks(spawnX, spawnY, player.color, 7);
      }
    }

    if (this.gameMode === 'RACE') {
      this.recomputeRaceStandings();
    }
  }

  private preloadAvatar(url: string): void {
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    img.onload = () => {
      this.imageCache.set(url, img);
    };
    img.onerror = () => {
      this.imageCache.set(url, 'error');
    };
    img.src = url;
  }

  private computeTargetRadius(count: number): number {
    const minDim = Math.min(this.width, this.height);
    const scaleFactor = minDim / 380;
    let base: number;
    if (count <= 1) base = 36;
    else if (count <= 6) base = 28;
    else if (count <= 16) base = 23;
    else if (count <= 32) base = 19;
    else if (count <= 55) base = 16;
    else if (count <= 80) base = 14;
    else base = 12.5;
    // Decrease player size by 10% for cleaner spacing in busy games
    return Math.max(9.9, Math.min(34.2, base * scaleFactor * 0.9));
  }

  public triggerSafeWord(playerId: string, word: string): void {
    const body = this.bodies.get(playerId);
    if (!body) return;

    // In normal Battle mode, shoot the safe bubble outward to stick to the arena edge until round end!
    if (this.gameMode !== 'RACE') {
      this.launchBodyToEdge(body);
    }
    body.safePopTimer = 0.45;
    body.wordBubble = {
      word,
      timer: 2.2,
      maxTimer: 2.2,
    };

    this.spawnSimpleSparks(body.x, body.y, '#F6C915', 12);
    this.shockwaves.push({
      x: body.x,
      y: body.y,
      radius: body.radius * 0.8,
      maxRadius: body.radius * 2.5,
      color: '#F6C915',
      lineWidth: 2.5,
      life: 0.35,
      maxLife: 0.35,
    });
  }

  public triggerRaceClimb(playerId: string, word: string, distanceDelta: number): void {
    const body = this.bodies.get(playerId);
    if (!body) return;

    body.safePopTimer = 0.45;
    body.wordBubble = {
      word: `${word} +${distanceDelta}m`,
      timer: 2.1,
      maxTimer: 2.1,
    };

    // Downward thruster boost sparks — longer words produce a larger jet burst!
    const boostCount = Math.min(14, 5 + Math.floor(distanceDelta / 8));
    const room = Math.max(0, this.maxParticleCount - this.particles.length);
    const finalCount = Math.min(this.isOverlay ? Math.min(4, boostCount) : boostCount, room);
    const burstColor = distanceDelta >= 30 ? '#38BDF8' : '#F6C915';

    for (let i = 0; i < finalCount; i++) {
      const spread = (Math.random() - 0.5) * 90;
      const downSpeed = 90 + Math.random() * (80 + distanceDelta * 2);
      this.particles.push({
        x: body.x + (Math.random() - 0.5) * body.radius * 0.8,
        y: body.y + body.radius * 0.65,
        vx: spread,
        vy: downSpeed,
        size: 2.2 + Math.random() * 2.4,
        color: i % 3 === 0 ? '#FFFFFF' : burstColor,
        alpha: 1,
        life: 0.32 + Math.random() * 0.25,
        maxLife: 0.57,
        shape: 'spark',
        rotation: Math.PI / 2,
        vRot: 0,
        gravity: 140,
      });
    }

    this.shockwaves.push({
      x: body.x,
      y: body.y,
      radius: body.radius * 0.75,
      maxRadius: body.radius * (distanceDelta >= 30 ? 3.0 : 2.3),
      color: burstColor,
      lineWidth: distanceDelta >= 30 ? 3 : 2.2,
      life: 0.34,
      maxLife: 0.34,
    });
  }

  public startRaceEliminationSequence(eliminatedIds: string[], durationSec: number = 1.8): void {
    if (eliminatedIds.length === 0) return;
    this.raceElimActive = true;
    this.raceElimDestroyedIds = new Set();
    this.raceElimElapsed = 0;
    this.raceElimDuration = Math.max(1.0, durationSec);
    this.raceElimAnimatedCount = 0;

    // Sort rear-most (highest Y on screen) first so the rising cutoff bar pops them in order!
    const sortedQueue = [...eliminatedIds].sort((a, b) => {
      const ba = this.bodies.get(a);
      const bb = this.bodies.get(b);
      return (bb?.y ?? 0) - (ba?.y ?? 0);
    });
    this.raceElimQueue = sortedQueue;
    const { bottomRowY } = this.getRaceTrackBounds();
    this.raceSweepY = bottomRowY + 22;
  }

  private destroyRaceBody(id: string): void {
    const body = this.bodies.get(id);
    this.raceElimDestroyedIds.add(id);
    if (!body) return;

    const maxAnimatedElims = this.isOverlay ? 8 : 18;
    if (this.raceElimAnimatedCount < maxAnimatedElims) {
      this.spawnEliminationEffect(
        body.x,
        body.y,
        Math.max(10, body.radius),
        body.player.color,
        body.player.loadout.elimEffect
      );
      this.raceElimAnimatedCount += 1;
    } else {
      this.spawnSimpleSparks(body.x, body.y, '#FF2A6D', 4);
    }

    const now = performance.now();
    if (now - this.lastBattleSoundAt > 95) {
      this.lastBattleSoundAt = now;
      this.onBattleHit?.();
    }

    this.bodies.delete(id);
  }

  public triggerFeedback(
    playerId: string,
    text: string,
    color: string = '#FF2A6D'
  ): void {
    const body = this.bodies.get(playerId);
    if (!body) return;

    this.floatingTexts.push({
      x: body.x,
      y: body.y - body.radius - 10,
      vy: -42,
      text,
      color,
      bgColor: 'rgba(24, 4, 36, 0.90)',
      life: 1.05,
      maxLife: 1.05,
      scale: 1,
    });
  }

  public startBattleSequence(unsafeIds: string[], durationSec: number = 2.6): void {
    if (unsafeIds.length === 0) return;
    this.battleActive = true;
    this.battleUnsafeIds = new Set(unsafeIds);
    this.battleDestroyedIds = new Set();
    this.battleElapsed = 0;
    this.battleDuration = Math.max(1.2, durationSec);
    this.battleSweepCooldown = 0;
    this.battleAnimatedCount = 0;
    // Unstick all safe bubbles from the edges so they peel off & charge into the battle!
    this.releaseAllEdgeBodies(false);

    // Launch all balls into energetic bumper-car battle motion
    const unsafeBodies: PhysicsBody[] = [];
    for (const id of unsafeIds) {
      const ub = this.bodies.get(id);
      if (ub) unsafeBodies.push(ub);
    }

    for (const body of this.bodies.values()) {
      const isUnsafe = this.battleUnsafeIds.has(body.id);
      if (!isUnsafe && unsafeBodies.length > 0) {
        // Safe balls charge toward the nearest unsafe ball
        let nearest = unsafeBodies[0];
        let bestDist = Infinity;
        for (const ub of unsafeBodies) {
          const d = Math.hypot(ub.x - body.x, ub.y - body.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = ub;
          }
        }
        const angle =
          Math.atan2(nearest.y - body.y, nearest.x - body.x) + (Math.random() - 0.5) * 0.45;
        const speed = 290 + Math.random() * 120;
        body.vx = Math.cos(angle) * speed;
        body.vy = Math.sin(angle) * speed;
      } else {
        // Unsafe balls scatter & bounce wildly around the arena
        const angle = Math.random() * Math.PI * 2;
        const speed = 230 + Math.random() * 110;
        body.vx = Math.cos(angle) * speed;
        body.vy = Math.sin(angle) * speed;
      }
    }
  }

  private destroyBattleBody(id: string): void {
    const body = this.bodies.get(id);
    this.battleUnsafeIds.delete(id);
    this.battleDestroyedIds.add(id);
    if (!body) return;

    const maxAnimatedElims = this.isOverlay ? 8 : 18;
    if (this.battleAnimatedCount < maxAnimatedElims) {
      this.spawnEliminationEffect(
        body.x,
        body.y,
        body.radius,
        body.player.color,
        body.player.loadout.elimEffect
      );
      this.battleAnimatedCount += 1;
    } else {
      this.spawnSimpleSparks(body.x, body.y, '#FF2A6D', 4);
    }

    const now = performance.now();
    if (now - this.lastBattleSoundAt > 95) {
      this.lastBattleSoundAt = now;
      this.onBattleHit?.();
    }

    this.bodies.delete(id);
  }

  public triggerEliminations(eliminatedIds: string[]): void {
    if (eliminatedIds.length === 0) return;

    const blastOrigins: Array<{ x: number; y: number }> = [];
    const maxAnimatedElims = this.isOverlay ? 6 : 14;
    let animatedCount = 0;

    for (const id of eliminatedIds) {
      const body = this.bodies.get(id);
      if (!body) continue;
      blastOrigins.push({ x: body.x, y: body.y });
      if (animatedCount < maxAnimatedElims) {
        this.spawnEliminationEffect(
          body.x,
          body.y,
          body.radius,
          body.player.color,
          body.player.loadout.elimEffect
        );
        animatedCount += 1;
      }
      this.bodies.delete(id);
    }

    // Apply gentle radial knockback to remaining survivors
    for (const survivor of this.bodies.values()) {
      for (const origin of blastOrigins) {
        const dx = survivor.x - origin.x;
        const dy = survivor.y - origin.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 130) {
          const force = ((130 - dist) / 130) * 110;
          survivor.vx += (dx / dist) * force;
          survivor.vy += (dy / dist) * force;
        }
      }
    }
  }

  public triggerReviveFlash(): void {
    this.shockwaves.push({
      x: this.width / 2,
      y: this.height / 2,
      radius: 10,
      maxRadius: Math.max(this.width, this.height) * 0.75,
      color: '#FFD166',
      lineWidth: 4,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  public triggerVictoryBurst(): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.spawnConfettiCannon(cx, cy - 30, this.isOverlay ? 16 : 36);
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 16,
      maxRadius: Math.min(this.width, this.height) * 0.55,
      color: '#FFD166',
      lineWidth: 3.5,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  private get maxParticleCount(): number {
    return this.isOverlay ? 28 : 75;
  }

  private spawnSimpleSparks(x: number, y: number, color: string, count: number): void {
    const scaled = this.isOverlay ? Math.min(4, Math.ceil(count * 0.4)) : Math.min(8, Math.ceil(count * 0.65));
    const room = Math.max(0, this.maxParticleCount - this.particles.length);
    const finalCount = Math.min(scaled, room);
    for (let i = 0; i < finalCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.0 + Math.random() * 2.2,
        color,
        alpha: 1,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        shape: 'spark',
        rotation: angle,
        vRot: 0,
        gravity: 90,
      });
    }
  }

  private spawnConfettiCannon(x: number, y: number, count: number): void {
    const colors = ['#F6C915', '#FF2A6D', '#FFD166', '#38BDF8', '#A78BFA', '#FFFFFF'];
    const room = Math.max(0, this.maxParticleCount - this.particles.length);
    const finalCount = Math.min(count, room);
    for (let i = 0; i < finalCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 200;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 80,
        size: 3.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        alpha: 1,
        life: 0.9 + Math.random() * 0.6,
        maxLife: 1.5,
        shape: 'confetti',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        gravity: 220,
      });
    }
  }

  private spawnEliminationEffect(
    x: number,
    y: number,
    radius: number,
    playerColor: string,
    effect: ElimEffectId
  ): void {
    // Scale particle counts slightly on overlays to stay silky smooth while preserving full visual punch
    const scaleCount = (base: number) =>
      Math.max(8, Math.round(base * (this.isOverlay ? 0.8 : 1)));

    const pushDualShockwave = (
      primaryColor: string,
      secondaryColor: string,
      maxMult: number = 4.2,
      life: number = 0.54
    ) => {
      // Soft brief core flash halo (low opacity so nothing is obscured)
      this.shockwaves.push({
        x,
        y,
        radius: radius * 0.45,
        maxRadius: radius * (maxMult * 0.65),
        color: '#FFFFFF',
        lineWidth: 5.5,
        life: 0.24,
        maxLife: 0.24,
        fillAlpha: 0.22,
      });
      // Bold primary expanding blast ring
      this.shockwaves.push({
        x,
        y,
        radius: radius * 0.5,
        maxRadius: radius * maxMult,
        color: primaryColor,
        lineWidth: 5.2,
        life,
        maxLife: life,
      });
      // Trailing echo ring for unmistakable visual impact
      this.shockwaves.push({
        x,
        y,
        radius: radius * 0.25,
        maxRadius: radius * (maxMult * 1.22),
        color: secondaryColor,
        lineWidth: 3.4,
        life: life + 0.14,
        maxLife: life + 0.14,
      });
    };

    switch (effect) {
      case 'party_confetti': {
        this.spawnConfettiCannon(x, y, scaleCount(24));
        const starColors = ['#FFD166', '#FF2A6D', '#00F5D4', '#FFFFFF'];
        const starCount = scaleCount(12);
        for (let i = 0; i < starCount; i++) {
          const angle = (Math.PI * 2 * i) / starCount + (Math.random() - 0.5) * 0.25;
          const speed = 130 + Math.random() * 190;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 30,
            size: 5.5 + Math.random() * 4.5,
            color: starColors[i % starColors.length],
            alpha: 1,
            life: 0.72 + Math.random() * 0.38,
            maxLife: 1.1,
            shape: 'star',
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 12,
            gravity: 130,
          });
        }
        pushDualShockwave('#FFD166', '#FF2A6D', 4.3, 0.54);
        break;
      }

      case 'pixel_shatter': {
        const colors = ['#F6C915', '#38BDF8', playerColor, '#FFFFFF', '#FF2A6D'];
        const count = scaleCount(30);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
          const speed = 120 + Math.random() * 240;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 6.5 + Math.random() * 6,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.72 + Math.random() * 0.38,
            maxLife: 1.1,
            shape: 'square',
            rotation: 0,
            vRot: (Math.random() - 0.5) * 10,
            gravity: 210,
          });
        }
        pushDualShockwave('#F6C915', '#38BDF8', 4.2, 0.5);
        break;
      }

      case 'lightning_bolt': {
        const boltCount = this.isOverlay ? 6 : 7;
        for (let b = 0; b < boltCount; b++) {
          const angle = (Math.PI * 2 * b) / boltCount + (Math.random() - 0.5) * 0.45;
          const pts: Array<{ x: number; y: number }> = [{ x, y }];
          for (let seg = 1; seg <= 5; seg++) {
            const dist = seg * (radius * 1.05);
            const jitter = (Math.random() - 0.5) * 28;
            pts.push({
              x: x + Math.cos(angle) * dist + Math.cos(angle + Math.PI / 2) * jitter,
              y: y + Math.sin(angle) * dist + Math.sin(angle + Math.PI / 2) * jitter,
            });
          }
          this.lightningBolts.push({
            points: pts,
            color: b % 2 === 0 ? '#38BDF8' : '#E0F2FE',
            life: 0.44,
            maxLife: 0.44,
          });
        }
        this.spawnSimpleSparks(x, y, '#38BDF8', scaleCount(24));
        this.spawnSimpleSparks(x, y, '#FFFFFF', scaleCount(10));
        pushDualShockwave('#38BDF8', '#E0F2FE', 4.6, 0.52);
        break;
      }

      case 'void_implosion': {
        this.shockwaves.push({
          x,
          y,
          radius: radius * 4.4,
          maxRadius: 4,
          color: '#C084FC',
          lineWidth: 5.5,
          life: 0.34,
          maxLife: 0.34,
          implode: true,
        });
        pushDualShockwave('#A78BFA', '#FF2A6D', 4.4, 0.58);
        const count = scaleCount(28);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
          const speed = 100 + Math.random() * 220;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 4.5 + Math.random() * 5,
            color: i % 3 === 0 ? '#C084FC' : i % 3 === 1 ? '#FF2A6D' : '#F5D0FE',
            alpha: 1,
            life: 0.72 + Math.random() * 0.35,
            maxLife: 1.07,
            shape: i % 2 === 0 ? 'star' : 'circle',
            rotation: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 10,
            gravity: 25,
          });
        }
        break;
      }

      case 'plasma_supernova': {
        this.shockwaves.push({
          x,
          y,
          radius: radius * 0.45,
          maxRadius: radius * 2.8,
          color: '#FFFFFF',
          lineWidth: 6,
          life: 0.26,
          maxLife: 0.26,
          fillAlpha: 0.24,
        });
        [1.1, 1.75, 2.45].forEach((mult, idx) => {
          this.shockwaves.push({
            x,
            y,
            radius: radius * 0.45,
            maxRadius: radius * 2.2 * mult,
            color: idx === 0 ? '#FFFFFF' : idx === 1 ? '#FFD166' : '#FF2A6D',
            lineWidth: 5.6 - idx * 0.9,
            life: 0.44 + idx * 0.14,
            maxLife: 0.44 + idx * 0.14,
          });
        });
        const count = scaleCount(32);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
          const speed = 135 + Math.random() * 250;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 5.5 + Math.random() * 4.5,
            color: i % 3 === 0 ? '#FFD166' : i % 3 === 1 ? '#FF6B35' : '#FFFFFF',
            alpha: 1,
            life: 0.78 + Math.random() * 0.38,
            maxLife: 1.16,
            shape: i % 2 === 0 ? 'star' : 'spark',
            rotation: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 11,
            gravity: 65,
          });
        }
        break;
      }

      case 'heart_burst': {
        const colors = ['#FB7185', '#FF2A6D', '#F9A8D4', '#FFF1F2'];
        const count = scaleCount(26);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
          const speed = 100 + Math.random() * 200;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 55,
            size: 6.5 + Math.random() * 4.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.78 + Math.random() * 0.4,
            maxLife: 1.18,
            shape: 'heart',
            rotation: (Math.random() - 0.5) * 0.6,
            vRot: (Math.random() - 0.5) * 3.5,
            gravity: 95,
          });
        }
        pushDualShockwave('#FF2A6D', '#F9A8D4', 4.3, 0.56);
        break;
      }

      case 'frost_shatter': {
        const colors = ['#E0F2FE', '#7DD3FC', '#38BDF8', '#FFFFFF'];
        const count = scaleCount(30);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
          const speed = 125 + Math.random() * 230;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 6 + Math.random() * 5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.72 + Math.random() * 0.38,
            maxLife: 1.1,
            shape: i % 2 === 0 ? 'star' : 'square',
            rotation: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 10,
            gravity: 130,
          });
        }
        pushDualShockwave('#7DD3FC', '#E0F2FE', 4.4, 0.54);
        break;
      }

      case 'sakura_storm': {
        const colors = ['#F9A8D4', '#F472B6', '#FCE7F3', '#FFD166'];
        const count = scaleCount(32);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const speed = 90 + Math.random() * 195;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed - Math.sin(angle) * 55,
            vy: Math.sin(angle) * speed + Math.cos(angle) * 55 - 35,
            size: 5.5 + Math.random() * 4.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.88 + Math.random() * 0.42,
            maxLife: 1.3,
            shape: 'confetti',
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 12,
            gravity: 55,
          });
        }
        pushDualShockwave('#F472B6', '#FCE7F3', 4.2, 0.58);
        break;
      }

      case 'matrix_rain': {
        const colors = ['#22C55E', '#4ADE80', '#86EFAC', '#FFFFFF'];
        const count = scaleCount(34);
        for (let i = 0; i < count; i++) {
          const spreadX = (Math.random() - 0.5) * radius * 3.4;
          this.particles.push({
            x: x + spreadX,
            y: y + (Math.random() - 0.5) * radius * 1.8,
            vx: (Math.random() - 0.5) * 65,
            vy: 60 + Math.random() * 230,
            size: 5.5 + Math.random() * 5.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.78 + Math.random() * 0.45,
            maxLife: 1.23,
            shape: 'square',
            rotation: 0,
            vRot: 0,
            gravity: 245,
          });
        }
        pushDualShockwave('#22C55E', '#86EFAC', 4.2, 0.5);
        break;
      }

      case 'cosmic_firework': {
        const colors = ['#F6C915', '#FF2A6D', '#00F5D4', '#C084FC', '#38BDF8', '#FFFFFF'];
        pushDualShockwave('#F6C915', '#00F5D4', 4.7, 0.58);
        const count = scaleCount(36);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const speed = (i % 2 === 0 ? 185 : 110) + Math.random() * 145;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 5.5 + Math.random() * 4.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.82 + Math.random() * 0.42,
            maxLife: 1.24,
            shape: i % 2 === 0 ? 'star' : 'spark',
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 13,
            gravity: 95,
          });
        }
        break;
      }

      case 'ghost_ascend': {
        const colors = ['#67E8F9', '#A5F3FC', '#E0F2FE', '#FFFFFF', '#C084FC'];
        pushDualShockwave('#67E8F9', '#E0F2FE', 4.3, 0.56);
        const count = scaleCount(34);
        for (let i = 0; i < count; i++) {
          const spreadX = (Math.random() - 0.5) * 190;
          const liftY = -(95 + Math.random() * 210);
          this.particles.push({
            x: x + (Math.random() - 0.5) * 20,
            y: y + (Math.random() - 0.5) * 14,
            vx: spreadX,
            vy: liftY,
            size: 4.5 + Math.random() * 5.5,
            color: colors[i % colors.length],
            alpha: 0.95,
            life: 0.9 + Math.random() * 0.55,
            maxLife: 1.45,
            shape: i % 3 === 0 ? 'star' : 'circle',
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 7,
            gravity: -95,
          });
        }
        break;
      }

      case 'rainbow_prism': {
        const colors = ['#FF2A6D', '#F97316', '#FDE047', '#22C55E', '#38BDF8', '#A855F7'];
        pushDualShockwave('#EC4899', '#38BDF8', 4.8, 0.56);
        const count = scaleCount(40);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const speed = 135 + (i % 3) * 65 + Math.random() * 65;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 5 + Math.random() * 4.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.78 + Math.random() * 0.4,
            maxLife: 1.18,
            shape: i % 2 === 0 ? 'square' : 'star',
            rotation: angle,
            vRot: (Math.random() - 0.5) * 18,
            gravity: 60,
          });
        }
        break;
      }

      case 'dragon_breath': {
        const colors = ['#DC2626', '#F97316', '#FACC15', '#FEF08A', '#FB7185'];
        pushDualShockwave('#F97316', '#FEF08A', 4.9, 0.58);
        const count = scaleCount(42);
        for (let i = 0; i < count; i++) {
          const arm = (i % 4) * (Math.PI / 2);
          const spiral = arm + (i / count) * Math.PI * 2.2;
          const speed = 110 + (i / count) * 230;
          this.particles.push({
            x,
            y,
            vx: Math.cos(spiral) * speed,
            vy: Math.sin(spiral) * speed - 35,
            size: 5 + Math.random() * 5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.75 + Math.random() * 0.45,
            maxLife: 1.2,
            shape: i % 3 === 0 ? 'spark' : i % 3 === 1 ? 'circle' : 'star',
            rotation: spiral,
            vRot: (Math.random() - 0.5) * 14,
            gravity: -45,
          });
        }
        break;
      }

      case 'black_hole': {
        const colors = ['#7C3AED', '#A855F7', '#F59E0B', '#E879F9', '#FFFFFF'];
        pushDualShockwave('#7C3AED', '#F59E0B', 5.0, 0.62);
        const count = scaleCount(44);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const isOuterRing = i % 2 === 0;
          const startDist = isOuterRing ? 24 : 6;
          const speed = isOuterRing ? 155 + Math.random() * 140 : 95 + Math.random() * 90;
          const tangent = angle + Math.PI * 0.32;
          this.particles.push({
            x: x + Math.cos(angle) * startDist,
            y: y + Math.sin(angle) * startDist,
            vx: Math.cos(tangent) * speed,
            vy: Math.sin(tangent) * speed,
            size: 4.2 + Math.random() * 4.8,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.85 + Math.random() * 0.45,
            maxLife: 1.3,
            shape: i % 3 === 0 ? 'star' : 'spark',
            rotation: tangent,
            vRot: 12,
            gravity: 0,
          });
        }
        break;
      }

      case 'classic_sparks':
      default: {
        const colors = ['#FF2A6D', '#FFD166', '#FF6B35', '#FFFFFF', playerColor];
        const count = scaleCount(30);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
          const speed = 115 + Math.random() * 240;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 4.5 + Math.random() * 4.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.65 + Math.random() * 0.42,
            maxLife: 1.07,
            shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'confetti' : 'spark',
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 13,
            gravity: 185,
          });
        }
        pushDualShockwave('#FF2A6D', '#FFD166', 4.3, 0.54);
        break;
      }
    }
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    const bodyArray = Array.from(this.bodies.values());
    const padX = 18;
    const padTop = 24;
    const padBottom = 26;

    // Victory mode: champion glides smoothly to center & grows 3x
    if (this.phase === 'VICTORY' && bodyArray.length === 1) {
      const champ = bodyArray[0];
      const targetX = this.width / 2;
      const targetY = this.height / 2 + 10;
      champ.x += (targetX - champ.x) * Math.min(1, dt * 6);
      champ.y += (targetY - champ.y) * Math.min(1, dt * 6);
      const champRadius = Math.min(this.width, this.height) * 0.165 * 0.9;
      champ.radius += (champRadius - champ.radius) * Math.min(1, dt * 5);
      champ.scale += (1 - champ.scale) * Math.min(1, dt * 7);
      champ.vx = 0;
      champ.vy = 0;

      if (!this.isOverlay) {
        this.confettiCooldown -= dt;
        if (this.confettiCooldown <= 0) {
          this.confettiCooldown = 0.75;
          this.spawnConfettiCannon(
            this.width * (0.2 + Math.random() * 0.6),
            this.height * 0.2,
            16
          );
        }
      }
    } else if (this.gameMode === 'RACE') {
      // Vertical Bottom-Up Climb Race Simulation (zero fighting / zero ball collisions)
      const { topTrackY, bottomRowY, trackHeight } = this.getRaceTrackBounds();
      const activeRaceOrder = this.raceOrder.filter((id) => this.bodies.has(id));
      const laneCount = Math.max(1, activeRaceOrder.length);
      const dynamicRadius = this.computeRaceRadius(laneCount);

      // Smoothly adapt vertical distance scale so leaders glide near the top apex
      this.raceVisualScaleMax +=
        (this.raceTargetScaleMax - this.raceVisualScaleMax) * Math.min(1, dt * 5.5);
      const scaleDenom = Math.max(1, this.raceVisualScaleMax);

      // Smoothly update live elimination cutoff line Y
      const targetCutoffY =
        bottomRowY - Math.min(0.96, this.raceCutoffDistance / scaleDenom) * trackHeight;
      if (this.raceCutoffY === 0) {
        this.raceCutoffY = targetCutoffY;
      } else {
        this.raceCutoffY += (targetCutoffY - this.raceCutoffY) * Math.min(1, dt * 6.5);
      }

      const isClimbPhase =
        this.phase === 'ACTIVE_WAVE' ||
        this.phase === 'LAG_GRACE' ||
        this.phase === 'ELIMINATION';

      for (let idx = 0; idx < activeRaceOrder.length; idx++) {
        const id = activeRaceOrder[idx];
        const b = this.bodies.get(id);
        if (!b) continue;

        b.targetRadius = dynamicRadius;
        b.radius += (b.targetRadius - b.radius) * Math.min(1, dt * 9);
        b.scale += (1 - b.scale) * Math.min(1, dt * 10);

        if (b.shakeTimer > 0) b.shakeTimer = Math.max(0, b.shakeTimer - dt);
        if (b.safePopTimer > 0) b.safePopTimer = Math.max(0, b.safePopTimer - dt);
        if (b.wordBubble) {
          b.wordBubble.timer -= dt;
          if (b.wordBubble.timer <= 0) {
            b.wordBubble = undefined;
          }
        }

        const targetX = this.getRaceSlotX(idx, laneCount);
        let targetY = bottomRowY;
        if (isClimbPhase) {
          const dist = b.player.raceDistance ?? 0;
          const norm = Math.min(1, dist / scaleDenom);
          targetY = bottomRowY - norm * trackHeight;
        } else {
          // Subtle idle breathing along the bottom starting row in LOBBY / WAVE_INTRO
          targetY = bottomRowY + Math.sin(this.elapsedTime * 3.0 + idx * 0.65) * 1.5;
        }

        const prevX = b.x;
        const prevY = b.y;
        b.x += (targetX - b.x) * Math.min(1, dt * 9.5);
        b.y += (targetY - b.y) * Math.min(1, dt * 7.5);
        b.vx = (b.x - prevX) / dt;
        b.vy = (b.y - prevY) / dt;

        // Keep strictly inside top/bottom bounds
        if (b.y < topTrackY) b.y = topTrackY;

        // Update cosmetic trail points as racers rocket upwards
        if (b.player.loadout.trail !== 'none') {
          b.trailTick += dt;
          if (b.trailTick >= 0.02) {
            b.trailTick = 0;
            b.trail.push({ x: b.x, y: b.y, age: 0 });
            if (b.trail.length > 22) b.trail.shift();
          }
          for (let t = b.trail.length - 1; t >= 0; t--) {
            b.trail[t].age += dt;
            if (b.trail[t].age > 0.92) {
              b.trail.splice(t, 1);
            }
          }
        } else if (b.trail.length > 0) {
          b.trail.length = 0;
        }
      }

      // Rear-cutoff elimination sweep (no fighting — rising cutoff line drops the rear pack)
      if (this.phase === 'ELIMINATION' && this.raceElimActive) {
        this.raceElimElapsed += dt;
        const sweepDuration = Math.max(0.55, this.raceElimDuration - 0.35);
        const t = Math.min(1, this.raceElimElapsed / sweepDuration);
        const eased = 1 - Math.pow(1 - t, 2);
        const sweepStart = bottomRowY + 22;
        const sweepTarget = Math.min(bottomRowY - 6, this.raceCutoffY);
        this.raceSweepY = sweepStart + (sweepTarget - sweepStart) * eased;

        for (let q = this.raceElimQueue.length - 1; q >= 0; q--) {
          const id = this.raceElimQueue[q];
          const b = this.bodies.get(id);
          if (!b) {
            this.raceElimQueue.splice(q, 1);
            continue;
          }
          if (b.y >= this.raceSweepY - 8 || this.raceElimElapsed >= this.raceElimDuration - 0.14) {
            this.destroyRaceBody(id);
            this.raceElimQueue.splice(q, 1);
          }
        }
      }
    } else {
      // Standard 2D physics simulation (with high-energy battle collision mode during ELIMINATION)
      const isBattleMode = this.phase === 'ELIMINATION' && this.battleActive;
      if (isBattleMode) {
        this.battleElapsed += dt;
      }

      const remainingUnsafeBodies = isBattleMode
        ? bodyArray.filter((b) => this.battleUnsafeIds.has(b.id))
        : [];

      for (const b of bodyArray) {
        b.radius += (b.targetRadius - b.radius) * Math.min(1, dt * 8);
        b.scale += (1 - b.scale) * Math.min(1, dt * 10);

        if (b.shakeTimer > 0) b.shakeTimer = Math.max(0, b.shakeTimer - dt);
        if (b.safePopTimer > 0) b.safePopTimer = Math.max(0, b.safePopTimer - dt);
        if (b.wordBubble) {
          b.wordBubble.timer -= dt;
          if (b.wordBubble.timer <= 0) {
            b.wordBubble = undefined;
          }
        }

        const cx = this.width / 2;
        const cy = this.height / 2;

        if (isBattleMode) {
          const isUnsafe = this.battleUnsafeIds.has(b.id);
          if (!isUnsafe && remainingUnsafeBodies.length > 0) {
            // Safe balls aggressively hunt & ram into the nearest unsafe ball
            let nearest = remainingUnsafeBodies[0];
            let bestDist = Infinity;
            for (const ub of remainingUnsafeBodies) {
              const d = Math.hypot(ub.x - b.x, ub.y - b.y);
              if (d < bestDist) {
                bestDist = d;
                nearest = ub;
              }
            }
            const dx = nearest.x - b.x;
            const dy = nearest.y - b.y;
            const dist = Math.hypot(dx, dy) || 1;
            const huntAccel = 620;
            b.vx += (dx / dist) * huntAccel * dt;
            b.vy += (dy / dist) * huntAccel * dt;
          } else {
            // Unsafe balls bounce frantically & get pulled toward the center fray
            b.vx += (cx - b.x) * 0.65 * dt + (Math.random() - 0.5) * 260 * dt;
            b.vy += (cy - b.y) * 0.65 * dt + (Math.random() - 0.5) * 260 * dt;
          }

          const battleDamping = Math.pow(0.994, dt * 60);
          b.vx *= battleDamping;
          b.vy *= battleDamping;

          const maxBattleSpeed = isUnsafe ? 340 : 440;
          const speed = Math.hypot(b.vx, b.vy);
          if (speed > maxBattleSpeed) {
            b.vx = (b.vx / speed) * maxBattleSpeed;
            b.vy = (b.vy / speed) * maxBattleSpeed;
          } else if (speed < 140) {
            const ang = Math.random() * Math.PI * 2;
            b.vx += Math.cos(ang) * 180 * dt;
            b.vy += Math.sin(ang) * 180 * dt;
          }
        } else if (b.edgeState === 'STUCK' && b.edgeSide && b.edgeRatio !== undefined) {
          // Safe bubble stays stuck cleanly to the stadium edge until round end
          const target = this.edgePointFromSideRatio(b.edgeSide, b.edgeRatio, b.radius);
          b.x += (target.x - b.x) * Math.min(1, dt * 18);
          b.y += (target.y - b.y) * Math.min(1, dt * 18);
          b.vx = 0;
          b.vy = 0;
        } else if (b.edgeState === 'SHOOTING' && b.edgeSide && b.edgeRatio !== undefined) {
          // Shoot safe bubble rapidly straight to its perimeter wall target and stick on impact!
          const target = this.edgePointFromSideRatio(b.edgeSide, b.edgeRatio, b.radius);
          const toDx = target.x - b.x;
          const toDy = target.y - b.y;
          const toDist = Math.hypot(toDx, toDy);
          const shootSpeed = Math.min(920, Math.max(540, toDist * 9));

          if (toDist <= Math.max(10, shootSpeed * dt * 1.35)) {
            b.x = target.x;
            b.y = target.y;
            b.vx = 0;
            b.vy = 0;
            b.edgeState = 'STUCK';
            b.safePopTimer = 0.25;
            this.spawnSimpleSparks(b.x, b.y, '#F6C915', 7);
          } else {
            b.vx = (toDx / toDist) * shootSpeed;
            b.vy = (toDy / toDist) * shootSpeed;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
          }
        } else {
          // Gentle organic float / drift impulse so the arena always feels alive
          const jitterScale =
            this.isUrgent && !b.player.safe ? 120 : 24;
          b.vx += (Math.random() - 0.5) * jitterScale * dt;
          b.vy += (Math.random() - 0.5) * jitterScale * dt;

          // Mild center gravity in Lobby/Active so avatars stay clustered nicely inside stadium
          b.vx += (cx - b.x) * 0.12 * dt;
          b.vy += (cy - b.y) * 0.12 * dt;

          // Velocity damping & speed clamping
          const damping = Math.pow(0.985, dt * 60);
          b.vx *= damping;
          b.vy *= damping;

          const maxSpeed = b.safePopTimer > 0 ? 280 : 125;
          const speed = Math.hypot(b.vx, b.vy);
          if (speed > maxSpeed) {
            b.vx = (b.vx / speed) * maxSpeed;
            b.vy = (b.vy / speed) * maxSpeed;
          } else if (speed < 18) {
            const ang = Math.random() * Math.PI * 2;
            b.vx += Math.cos(ang) * 14 * dt;
            b.vy += Math.sin(ang) * 14 * dt;
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }

        // Apply movement & stadium wall collisions for non-edge-locked bodies
        if (isBattleMode || b.edgeState === 'NONE') {
          if (isBattleMode) {
            b.x += b.vx * dt;
            b.y += b.vy * dt;
          }

          const minX = padX + b.radius;
          const maxX = this.width - padX - b.radius;
          const minY = padTop + b.radius;
          const maxY = this.height - padBottom - b.radius;
          const wallBounce = isBattleMode ? 0.96 : 0.88;

          if (b.x < minX) {
            b.x = minX;
            b.vx = Math.abs(b.vx) * wallBounce;
          } else if (b.x > maxX) {
            b.x = maxX;
            b.vx = -Math.abs(b.vx) * wallBounce;
          }

          if (b.y < minY) {
            b.y = minY;
            b.vy = Math.abs(b.vy) * wallBounce;
          } else if (b.y > maxY) {
            b.y = maxY;
            b.vy = -Math.abs(b.vy) * wallBounce;
          }
        }

        // Update cosmetic trail points (longer retention so trails stretch vividly behind drifting avatars)
        if (b.player.loadout.trail !== 'none') {
          b.trailTick += dt;
          if (b.trailTick >= 0.022) {
            const lastPt = b.trail[b.trail.length - 1];
            const movedDist = lastPt ? Math.hypot(b.x - lastPt.x, b.y - lastPt.y) : 99;
            if (movedDist >= 1.2 || b.trail.length < 3) {
              b.trailTick = 0;
              b.trail.push({ x: b.x, y: b.y, age: 0 });
              if (b.trail.length > 20) b.trail.shift();
            }
          }
          for (let t = b.trail.length - 1; t >= 0; t--) {
            b.trail[t].age += dt;
            if (b.trail[t].age > 0.88) {
              b.trail.splice(t, 1);
            }
          }
        } else if (b.trail.length > 0) {
          b.trail.length = 0;
        }
      }

      // Circle-to-circle elastic collision resolution (with battle-impact knockouts)
      const toDestroyOnImpact = new Set<string>();
      const n = bodyArray.length;
      for (let i = 0; i < n; i++) {
        const a = bodyArray[i];
        for (let j = i + 1; j < n; j++) {
          const b = bodyArray[j];
          const aEdgeLocked = !isBattleMode && a.edgeState !== 'NONE';
          const bEdgeLocked = !isBattleMode && b.edgeState !== 'NONE';
          // Safe bubbles shooting to or stuck on the edge don't push each other off the wall
          if (aEdgeLocked && bEdgeLocked) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius + (isBattleMode ? 3 : 5);
          const distSq = dx * dx + dy * dy;

          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.01;
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;

            if (aEdgeLocked) {
              // Only bounce the roaming unsafe bubble off the edge-stuck safe bubble
              b.x += nx * overlap;
              b.y += ny * overlap;
              const velAlongNormal = b.vx * nx + b.vy * ny;
              if (velAlongNormal < 0) {
                b.vx -= 1.65 * velAlongNormal * nx;
                b.vy -= 1.65 * velAlongNormal * ny;
              }
              continue;
            }
            if (bEdgeLocked) {
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              const velAlongNormal = -(a.vx * nx + a.vy * ny);
              if (velAlongNormal < 0) {
                a.vx += 1.65 * velAlongNormal * nx;
                a.vy += 1.65 * velAlongNormal * ny;
              }
              continue;
            }

            const halfOverlap = overlap * 0.5;
            a.x -= nx * halfOverlap;
            a.y -= ny * halfOverlap;
            b.x += nx * halfOverlap;
            b.y += ny * halfOverlap;

            // Relative velocity along normal
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const restitution = isBattleMode ? 1.02 : 0.78;
              const impulse = (-(1 + restitution) * velAlongNormal) / 2;
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              b.vx += impulse * nx;
              b.vy += impulse * ny;
            }

            if (isBattleMode) {
              const aUnsafe = this.battleUnsafeIds.has(a.id);
              const bUnsafe = this.battleUnsafeIds.has(b.id);
              if (aUnsafe !== bUnsafe) {
                // Safe ball smashes unsafe ball -> destroy unsafe ball!
                const loser = aUnsafe ? a : b;
                const winner = aUnsafe ? b : a;
                toDestroyOnImpact.add(loser.id);
                winner.safePopTimer = 0.28;
                this.spawnSimpleSparks(
                  (a.x + b.x) / 2,
                  (a.y + b.y) / 2,
                  '#F6C915',
                  6
                );
              } else if (aUnsafe && bUnsafe && this.battleElapsed >= 0.65) {
                // Mid-battle chaos: unsafe balls crashing into each other also knock one out
                toDestroyOnImpact.add(Math.random() < 0.5 ? a.id : b.id);
              }
            }
          }
        }
      }

      if (isBattleMode) {
        for (const id of toDestroyOnImpact) {
          this.destroyBattleBody(id);
        }

        // Guaranteed final sweep so 100% of out players are destroyed before Memorial popup
        if (this.battleUnsafeIds.size > 0 && this.battleElapsed >= this.battleDuration - 0.55) {
          if (this.battleElapsed >= this.battleDuration - 0.12) {
            for (const id of Array.from(this.battleUnsafeIds)) {
              this.destroyBattleBody(id);
            }
          } else {
            this.battleSweepCooldown -= dt;
            if (this.battleSweepCooldown <= 0) {
              const remaining = Array.from(this.battleUnsafeIds);
              const batchSize = Math.max(1, Math.ceil(remaining.length / 4));
              for (let k = 0; k < batchSize && k < remaining.length; k += 1) {
                this.destroyBattleBody(remaining[k]);
              }
              this.battleSweepCooldown = 0.09;
            }
          }
        }
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.rotation += p.vRot * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      if (s.implode) {
        s.radius = s.radius + (s.maxRadius - s.radius) * Math.min(1, dt * 10);
      } else {
        s.radius = s.maxRadius * (0.18 + 0.82 * Math.sqrt(progress));
      }
    }

    // Update lightning bolts
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) {
        this.lightningBolts.splice(i, 1);
      }
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    ctx.save();

    this.drawStadiumFloor(ctx);

    if (this.gameMode === 'RACE') {
      this.drawRaceTrackOverlay(ctx);
    }

    // Draw Victory Spotlight Rays behind champion (host only to keep overlay ultra-smooth)
    if (!this.isOverlay && this.phase === 'VICTORY' && this.bodies.size === 1) {
      this.drawVictorySpotlight(ctx);
    }

    // Draw vertical race progress lanes + avatar trails (strictly behind avatars so nothing is obscured)
    const bodyArray = Array.from(this.bodies.values());
    if (this.gameMode === 'RACE' && this.phase !== 'VICTORY') {
      this.drawRaceClimbBeams(ctx, bodyArray);
    }

    for (const b of bodyArray) {
      if (b.player.loadout.trail !== 'none' && b.trail.length > 1) {
        this.drawAvatarTrail(ctx, b, b.player.loadout.trail);
      }
    }

    // Draw avatars (in Race Mode: lower/rear first, leaders on top; in Battle Mode: unsafe first, safe on top)
    if (this.gameMode === 'RACE') {
      bodyArray.sort((a, b) => (a.player.raceDistance ?? 0) - (b.player.raceDistance ?? 0));
    } else {
      bodyArray.sort((a, b) => Number(a.player.safe) - Number(b.player.safe));
    }
    for (const b of bodyArray) {
      this.drawAvatar(ctx, b);
    }

    // Draw rising red elimination sweep beam in Race Mode ELIMINATION
    if (this.gameMode === 'RACE' && this.phase === 'ELIMINATION' && this.raceElimActive) {
      this.drawRaceElimSweep(ctx);
    }

    // Draw explosion shockwaves above the arena floor as crisp non-obscuring rings
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      const r = Math.max(1, s.radius);
      ctx.save();
      if (s.fillAlpha && s.fillAlpha > 0) {
        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * s.fillAlpha})`);
        grad.addColorStop(0.55, `rgba(255, 214, 102, ${alpha * s.fillAlpha * 0.55})`);
        grad.addColorStop(1, 'rgba(255, 42, 109, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.min(0.92, alpha * 0.95);
      ctx.lineWidth = Math.max(1.4, s.lineWidth * (0.35 + alpha * 0.65));
      ctx.stroke();
      ctx.restore();
    }

    // Draw word bubbles on top of shockwaves so submitted words always stay legible
    for (const b of bodyArray) {
      if (b.wordBubble) {
        this.drawWordBubble(ctx, b);
      }
    }

    // Draw lightning bolts (bold colored outer glow + crisp white core)
    for (const bolt of this.lightningBolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 5.2;
      ctx.globalAlpha = alpha * 0.72;
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.0;
      ctx.globalAlpha = alpha;
      ctx.stroke();
      ctx.restore();
    }

    // Draw explosion particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.alpha * 1.15);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'confetti') {
        ctx.fillRect(-p.size, -p.size * 0.48, p.size * 2, p.size * 0.96);
      } else if (p.shape === 'square') {
        ctx.fillRect(-p.size * 0.55, -p.size * 0.55, p.size * 1.1, p.size * 1.1);
      } else if (p.shape === 'star') {
        this.drawStarPath(ctx, 0, 0, 4, p.size * 1.15, p.size * 0.45);
        ctx.fill();
      } else if (p.shape === 'heart') {
        const hs = p.size * 0.65;
        ctx.beginPath();
        ctx.moveTo(0, hs * 0.85);
        ctx.bezierCurveTo(-hs * 1.35, hs * 0.05, -hs * 1.1, -hs * 1.1, 0, -hs * 0.35);
        ctx.bezierCurveTo(hs * 1.1, -hs * 1.1, hs * 1.35, hs * 0.05, 0, hs * 0.85);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.fillRect(-p.size * 1.65, -p.size * 0.38, p.size * 3.3, p.size * 0.76);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw floating feedback texts ("TAKEN!", "INVALID!", "BANNED!")
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 12px "Barlow Condensed", sans-serif';
      const metrics = ctx.measureText(ft.text);
      const padX = 7;
      const boxW = metrics.width + padX * 2;
      const boxH = 19;

      if (ft.bgColor) {
        ctx.fillStyle = ft.bgColor;
        this.roundRect(ctx, ft.x - boxW / 2, ft.y - boxH / 2, boxW, boxH, 5);
        ctx.fill();
        ctx.strokeStyle = ft.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.fillStyle = ft.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ft.text, ft.x, ft.y + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawStadiumFloor(ctx: CanvasRenderingContext2D): void {
    const pad = 8;
    const w = this.width - pad * 2;
    const h = this.height - pad * 2;
    const cornerRadius = 26;

    // Deep Christmas evergreen winter night stadium pit fill
    const bgGrad = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      10,
      this.width / 2,
      this.height / 2,
      Math.max(w, h) * 0.68
    );
    bgGrad.addColorStop(0, '#0E3323');
    bgGrad.addColorStop(0.65, '#071D14');
    bgGrad.addColorStop(1, '#04100B');

    ctx.save();
    this.roundRect(ctx, pad, pad, w, h, cornerRadius);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    const cx = this.width / 2;
    const cy = this.height / 2;

    // Gentle Christmas snowfall drifting softly inside the clipped stadium pit
    ctx.save();
    this.roundRect(ctx, pad, pad, w, h, cornerRadius);
    ctx.clip();
    const snowTime = this.elapsedTime;
    for (let i = 0; i < 28; i++) {
      const seed = (i + 1) * 17.31;
      const speed = 12 + (i % 5) * 4.5;
      const sx =
        pad +
        ((((seed * 47.9) % w) + Math.sin(snowTime * 0.7 + seed) * 14 + w) % w);
      const sy = pad + ((seed * 31.7 + snowTime * speed) % h);
      const r = 1.0 + (i % 3) * 0.55;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(246, 201, 21, 0.22)' : 'rgba(240, 253, 244, 0.24)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle frosted floor geometry: concentric arena rings in Battle Mode (Race Mode draws vertical track separately)
    if (this.gameMode !== 'RACE') {
      ctx.strokeStyle = 'rgba(220, 252, 231, 0.055)';
      ctx.lineWidth = 1;
      const r1 = Math.min(w, h) * 0.2;
      const r2 = Math.min(w, h) * 0.38;
      ctx.beginPath();
      ctx.arc(cx, cy, r1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r2, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshair lines
      ctx.beginPath();
      ctx.moveTo(cx - r2 - 14, cy);
      ctx.lineTo(cx + r2 + 14, cy);
      ctx.moveTo(cx, cy - r2 - 14);
      ctx.lineTo(cx, cy + r2 + 14);
      ctx.stroke();
    }

    // 25% opacity Missing Piece 3D logo watermark centered on the game field
    if (
      this.watermarkImg &&
      this.watermarkImg.complete &&
      this.watermarkImg.naturalWidth > 0 &&
      this.watermarkImg.naturalHeight > 0
    ) {
      ctx.save();
      this.roundRect(ctx, pad, pad, w, h, cornerRadius);
      ctx.clip();
      ctx.globalAlpha = 0.25;
      const maxDim = Math.min(w, h) * 0.72;
      const aspect = this.watermarkImg.naturalWidth / this.watermarkImg.naturalHeight;
      const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
      const drawH = aspect >= 1 ? maxDim / aspect : maxDim;
      ctx.drawImage(this.watermarkImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // Outer neon stadium rim reacting to game tension
    let rimColor = 'rgba(246, 201, 21, 0.45)';
    let rimWidth = 2;
    if (this.phase === 'VICTORY') {
      rimColor = 'rgba(255, 209, 102, 0.78)';
      rimWidth = 2.6;
    } else if (this.isUrgent) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 18);
      rimColor = `rgba(255, 42, 109, ${0.45 + pulse * 0.5})`;
      rimWidth = 2.4 + pulse * 1.4;
    } else if (this.phase === 'ELIMINATION') {
      rimColor = 'rgba(255, 42, 109, 0.78)';
      rimWidth = 2.6;
    } else if (this.phase === 'MEMORIAL') {
      rimColor = 'rgba(244, 63, 94, 0.55)';
      rimWidth = 2.2;
    }

    this.roundRect(ctx, pad, pad, w, h, cornerRadius);
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = rimWidth;
    ctx.stroke();
    ctx.restore();
  }

  private drawRaceTrackOverlay(ctx: CanvasRenderingContext2D): void {
    const pad = 10;
    const w = this.width - pad * 2;
    const h = this.height - pad * 2;
    const { padX, topTrackY, bottomRowY, trackHeight } = this.getRaceTrackBounds();
    const leftX = padX;
    const rightX = this.width - padX;

    ctx.save();
    this.roundRect(ctx, pad, pad, w, h, 24);
    ctx.clip();

    // 1) Horizontal distance milestone lines going upwards from start line
    const milestones = [0.25, 0.5, 0.75];
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    for (const frac of milestones) {
      const y = bottomRowY - frac * trackHeight;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(leftX, y);
      ctx.lineTo(rightX, y);
      ctx.stroke();
      ctx.setLineDash([]);

      const meters = Math.round(frac * this.raceVisualScaleMax);
      ctx.fillStyle = 'rgba(226, 201, 242, 0.45)';
      ctx.textAlign = 'left';
      ctx.fillText(`${meters}m`, leftX + 2, y - 7);
    }

    // 2) Top Apex / Lead Finish Line (checkered gold strip)
    const checkerSize = 6;
    const finishY = topTrackY - 12;
    for (let x = leftX; x < rightX; x += checkerSize) {
      const col = Math.floor((x - leftX) / checkerSize);
      ctx.fillStyle = col % 2 === 0 ? 'rgba(246, 201, 21, 0.34)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x, finishY, Math.min(checkerSize, rightX - x), 4);
      ctx.fillStyle = col % 2 === 1 ? 'rgba(246, 201, 21, 0.34)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x, finishY + 4, Math.min(checkerSize, rightX - x), 4);
    }
    ctx.fillStyle = 'rgba(246, 201, 21, 0.78)';
    ctx.textAlign = 'right';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillText('▲ LEAD APEX', rightX - 2, finishY - 6);

    // 3) Live Elimination Cutoff Danger Zone (rear players below line drop!)
    const showCutoff =
      this.raceHasCutoff &&
      (this.phase === 'ACTIVE_WAVE' ||
        this.phase === 'LAG_GRACE' ||
        this.phase === 'ELIMINATION');

    if (showCutoff) {
      const cy = Math.max(topTrackY + 8, Math.min(bottomRowY + 10, this.raceCutoffY));
      const zoneGrad = ctx.createLinearGradient(0, cy, 0, bottomRowY + 26);
      zoneGrad.addColorStop(0, 'rgba(255, 42, 109, 0.16)');
      zoneGrad.addColorStop(1, 'rgba(255, 42, 109, 0.05)');
      ctx.fillStyle = zoneGrad;
      ctx.fillRect(pad, cy, w, bottomRowY + 26 - cy);

      // Crisp dashed crimson cutoff bar
      ctx.strokeStyle = 'rgba(255, 42, 109, 0.88)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(leftX, cy);
      ctx.lineTo(rightX, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Right-aligned cutoff badge
      const label = `CUTOFF · REAR ${this.raceElimCount} OUT`;
      ctx.font = '800 9px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width;
      const bw = tw + 10;
      const bh = 15;
      const bx = rightX - bw;
      const by = cy - bh - 3;
      ctx.fillStyle = 'rgba(42, 10, 18, 0.94)';
      this.roundRect(ctx, bx, by, bw, bh, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 42, 109, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#FF5C8D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
    }

    // 4) Bottom Starting Line across the full track width
    ctx.strokeStyle = 'rgba(246, 201, 21, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX, bottomRowY + 12);
    ctx.lineTo(rightX, bottomRowY + 12);
    ctx.stroke();

    ctx.fillStyle = 'rgba(246, 201, 21, 0.55)';
    ctx.font = '800 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('START LINE', leftX + 2, bottomRowY + 15);

    ctx.restore();
  }

  private drawRaceClimbBeams(ctx: CanvasRenderingContext2D, bodyArray: PhysicsBody[]): void {
    const { bottomRowY } = this.getRaceTrackBounds();
    ctx.save();
    for (const b of bodyArray) {
      const dist = b.player.raceDistance ?? 0;
      if (dist <= 0 || b.y >= bottomRowY - 4) continue;
      const inDanger = this.raceHasCutoff && this.raceDangerIds.has(b.id);
      const isLeader = this.raceLeaderId === b.id;

      const grad = ctx.createLinearGradient(b.x, b.y, b.x, bottomRowY + 10);
      if (inDanger) {
        grad.addColorStop(0, 'rgba(255, 42, 109, 0.45)');
        grad.addColorStop(1, 'rgba(255, 42, 109, 0.03)');
      } else if (isLeader) {
        grad.addColorStop(0, 'rgba(255, 209, 102, 0.65)');
        grad.addColorStop(1, 'rgba(246, 201, 21, 0.05)');
      } else {
        grad.addColorStop(0, 'rgba(52, 211, 153, 0.42)');
        grad.addColorStop(1, 'rgba(52, 211, 153, 0.04)');
      }

      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(2, Math.min(5, b.radius * 0.34));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.radius * 0.6);
      ctx.lineTo(b.x, bottomRowY + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRaceElimSweep(ctx: CanvasRenderingContext2D): void {
    const pad = 10;
    const w = this.width - pad * 2;
    const { bottomRowY } = this.getRaceTrackBounds();
    const sy = this.raceSweepY;

    ctx.save();
    this.roundRect(ctx, pad, pad, w, this.height - pad * 2, 24);
    ctx.clip();

    const grad = ctx.createLinearGradient(0, sy, 0, bottomRowY + 30);
    grad.addColorStop(0, 'rgba(255, 42, 109, 0.38)');
    grad.addColorStop(1, 'rgba(255, 42, 109, 0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(pad, sy, w, Math.max(0, bottomRowY + 30 - sy));

    ctx.strokeStyle = '#FF2A6D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pad, sy);
    ctx.lineTo(pad + w, sy);
    ctx.stroke();
    ctx.restore();
  }

  private drawVictorySpotlight(ctx: CanvasRenderingContext2D): void {
    const cx = this.width / 2;
    const cy = this.height / 2 + 10;
    const rayLen = Math.max(this.width, this.height) * 0.7;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.elapsedTime * 0.45);
    const numRays = 12;
    for (let i = 0; i < numRays; i++) {
      const startAngle = (i * Math.PI * 2) / numRays;
      const endAngle = startAngle + Math.PI / numRays / 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rayLen, startAngle, endAngle);
      ctx.closePath();
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, rayLen);
      grad.addColorStop(0, 'rgba(255, 209, 102, 0.24)');
      grad.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();
  }

  private drawAvatarTrail(
    ctx: CanvasRenderingContext2D,
    body: PhysicsBody,
    trailId: TrailCosmeticId
  ): void {
    const pts = body.trail;
    if (pts.length < 2) return;

    // Anchor ribbon seamlessly into the avatar's current center
    const allPts: Array<{ x: number; y: number }> = [
      ...pts,
      { x: body.x, y: body.y },
    ];

    const ribbonPalette: Record<
      Exclude<TrailCosmeticId, 'none'>,
      { outer: string; inner: string }
    > = {
      neon_comet: { outer: 'rgba(246, 201, 21, ', inner: 'rgba(255, 251, 235, ' },
      blaze_fire: { outer: 'rgba(255, 69, 0, ', inner: 'rgba(255, 224, 102, ' },
      prism_ribbon: { outer: 'rgba(255, 255, 255, ', inner: 'rgba(255, 255, 255, ' },
      glitch_pixels: { outer: 'rgba(56, 189, 248, ', inner: 'rgba(246, 201, 21, ' },
      royal_stardust: { outer: 'rgba(192, 132, 252, ', inner: 'rgba(255, 224, 102, ' },
      bubble_pop: { outer: 'rgba(34, 211, 238, ', inner: 'rgba(207, 250, 254, ' },
      cherry_petals: { outer: 'rgba(244, 114, 182, ', inner: 'rgba(252, 231, 243, ' },
      frost_crystals: { outer: 'rgba(56, 189, 248, ', inner: 'rgba(224, 242, 254, ' },
      toxic_slime: { outer: 'rgba(132, 204, 22, ', inner: 'rgba(217, 249, 157, ' },
      fart_cloud: { outer: 'rgba(101, 163, 13, ', inner: 'rgba(190, 242, 100, ' },
      electric_arcs: { outer: 'rgba(56, 189, 248, ', inner: 'rgba(255, 255, 255, ' },
      galaxy_nebula: { outer: 'rgba(168, 85, 247, ', inner: 'rgba(244, 114, 182, ' },
      double_helix: { outer: 'rgba(56, 189, 248, ', inner: 'rgba(236, 72, 153, ' },
      unicorn_rainbow: { outer: 'rgba(244, 114, 182, ', inner: 'rgba(254, 240, 138, ' },
      devil_flames: { outer: 'rgba(220, 38, 38, ', inner: 'rgba(249, 115, 22, ' },
      butterfly_swarm: { outer: 'rgba(232, 121, 249, ', inner: 'rgba(244, 114, 182, ' },
      orbit_rings: { outer: 'rgba(45, 212, 191, ', inner: 'rgba(253, 224, 71, ' },
      music_waves: { outer: 'rgba(192, 132, 252, ', inner: 'rgba(244, 114, 182, ' },
      heart_ribbon: { outer: 'rgba(251, 113, 133, ', inner: 'rgba(255, 228, 230, ' },
      phoenix_feathers: { outer: 'rgba(249, 115, 22, ', inner: 'rgba(254, 240, 138, ' },
      meteor_shower: { outer: 'rgba(56, 189, 248, ', inner: 'rgba(255, 255, 255, ' },
      portal_sparks: { outer: 'rgba(168, 85, 247, ', inner: 'rgba(34, 211, 238, ' },
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const isNonStraightAnimatedTrail =
      trailId === 'double_helix' ||
      trailId === 'unicorn_rainbow' ||
      trailId === 'devil_flames' ||
      trailId === 'butterfly_swarm' ||
      trailId === 'orbit_rings' ||
      trailId === 'music_waves' ||
      trailId === 'heart_ribbon' ||
      trailId === 'phoenix_feathers' ||
      trailId === 'meteor_shower' ||
      trailId === 'portal_sparks';

    // 0) Dedicated non-straight animated trail renderers (helices, waves, vortices, butterflies, gyro rings)
    if (isNonStraightAnimatedTrail) {
      const normals: Array<{ nx: number; ny: number; ang: number }> = [];
      for (let i = 0; i < allPts.length; i++) {
        const prev = allPts[Math.max(0, i - 1)];
        const next = allPts[Math.min(allPts.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        normals.push({ nx: -dy / len, ny: dx / len, ang: Math.atan2(dy, dx) });
      }

      if (trailId === 'double_helix') {
        const amp = Math.max(8, body.radius * 0.68);
        const strandA: Array<{ x: number; y: number; r: number }> = [];
        const strandB: Array<{ x: number; y: number; r: number }> = [];
        for (let i = 0; i < allPts.length; i++) {
          const ratio = i / (allPts.length - 1);
          const p = allPts[i];
          const n = normals[i];
          const wave = Math.sin(i * 0.62 - this.elapsedTime * 7.5) * amp * Math.sin(ratio * Math.PI * 0.92 + 0.15);
          strandA.push({ x: p.x + n.nx * wave, y: p.y + n.ny * wave, r: ratio });
          strandB.push({ x: p.x - n.nx * wave, y: p.y - n.ny * wave, r: ratio });
        }
        // Rungs connecting intertwining strands
        for (let i = 1; i < allPts.length - 1; i += 2) {
          const a = strandA[i];
          const b = strandB[i];
          ctx.strokeStyle = `rgba(224, 242, 254, ${(a.r * 0.62).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, body.radius * 0.11 * a.r);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        // Cyan and magenta twisting ribbons
        for (let i = 1; i < strandA.length; i++) {
          const ratio = strandA[i].r;
          ctx.strokeStyle = `rgba(56, 189, 248, ${(ratio * 0.92).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.2, body.radius * 0.28 * ratio);
          ctx.beginPath();
          ctx.moveTo(strandA[i - 1].x, strandA[i - 1].y);
          ctx.lineTo(strandA[i].x, strandA[i].y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(236, 72, 153, ${(ratio * 0.92).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.2, body.radius * 0.28 * ratio);
          ctx.beginPath();
          ctx.moveTo(strandB[i - 1].x, strandB[i - 1].y);
          ctx.lineTo(strandB[i].x, strandB[i].y);
          ctx.stroke();
        }
      } else if (trailId === 'unicorn_rainbow') {
        const bands = ['#F472B6', '#FDBA74', '#FEF08A', '#6EE7B7', '#67E8F9', '#C084FC'];
        const bandGap = Math.max(2.6, body.radius * 0.14);
        const waveAmp = Math.max(7, body.radius * 0.45);
        for (let b = 0; b < bands.length; b++) {
          const offsetIdx = b - (bands.length - 1) / 2;
          for (let i = 1; i < allPts.length; i++) {
            const r0 = (i - 1) / (allPts.length - 1);
            const r1 = i / (allPts.length - 1);
            const w0 = Math.sin((i - 1) * 0.55 - this.elapsedTime * 6.5) * waveAmp * r0;
            const w1 = Math.sin(i * 0.55 - this.elapsedTime * 6.5) * waveAmp * r1;
            const n0 = normals[i - 1];
            const n1 = normals[i];
            const off0 = w0 + offsetIdx * bandGap * (0.35 + 0.65 * r0);
            const off1 = w1 + offsetIdx * bandGap * (0.35 + 0.65 * r1);
            ctx.strokeStyle = bands[b];
            ctx.globalAlpha = Math.min(0.92, r1 * 0.9);
            ctx.lineWidth = Math.max(1.8, bandGap * (0.55 + 0.5 * r1));
            ctx.beginPath();
            ctx.moveTo(allPts[i - 1].x + n0.nx * off0, allPts[i - 1].y + n0.ny * off0);
            ctx.lineTo(allPts[i].x + n1.nx * off1, allPts[i].y + n1.ny * off1);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        // Twinkling pastel sparkles dancing off the wave
        for (let i = 1; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const sparkleOff = Math.sin(i * 1.9 + this.elapsedTime * 7) * body.radius * 0.85;
          const sx = p.x + n.nx * sparkleOff;
          const sy = p.y + n.ny * sparkleOff;
          const twinkle = 0.45 + 0.55 * Math.sin(this.elapsedTime * 9 + i * 2.1);
          ctx.fillStyle = `rgba(255, 255, 255, ${(ratio * twinkle).toFixed(3)})`;
          this.drawStarPath(ctx, sx, sy, 4, Math.max(2.6, body.radius * 0.34 * ratio), Math.max(1.1, body.radius * 0.13 * ratio));
          ctx.fill();
        }
      } else if (trailId === 'devil_flames') {
        // Spiraling crimson & ember vortex tendrils coiling along the wake
        for (let strand = 0; strand < 2; strand++) {
          const phaseOffset = strand * Math.PI;
          for (let i = 1; i < allPts.length; i++) {
            const r0 = (i - 1) / (allPts.length - 1);
            const r1 = i / (allPts.length - 1);
            const a0 = (i - 1) * 0.88 - this.elapsedTime * 9.5 + phaseOffset;
            const a1 = i * 0.88 - this.elapsedTime * 9.5 + phaseOffset;
            const rad0 = body.radius * (0.18 + 0.56 * Math.sin(r0 * Math.PI * 0.85));
            const rad1 = body.radius * (0.18 + 0.56 * Math.sin(r1 * Math.PI * 0.85));
            const x0 = allPts[i - 1].x + Math.cos(a0) * rad0;
            const y0 = allPts[i - 1].y + Math.sin(a0) * rad0;
            const x1 = allPts[i].x + Math.cos(a1) * rad1;
            const y1 = allPts[i].y + Math.sin(a1) * rad1;
            ctx.strokeStyle =
              strand === 0
                ? `rgba(220, 38, 38, ${(r1 * 0.88).toFixed(3)})`
                : `rgba(249, 115, 22, ${(r1 * 0.85).toFixed(3)})`;
            ctx.lineWidth = Math.max(2.6, body.radius * 0.42 * r1);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();

            ctx.strokeStyle = `rgba(254, 240, 138, ${(r1 * 0.62).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.1, body.radius * 0.15 * r1);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
        }
        // Flickering hellfire sparks
        for (let i = 0; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const ang = i * 1.4 - this.elapsedTime * 8;
          const dist = body.radius * 0.72 * (0.4 + 0.6 * ratio);
          ctx.fillStyle = i % 4 === 0 ? `rgba(254, 240, 138, ${ratio * 0.9})` : `rgba(239, 68, 68, ${ratio * 0.88})`;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist, Math.max(2, body.radius * 0.2 * ratio), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (trailId === 'butterfly_swarm') {
        const wingColors = [
          ['#F472B6', '#38BDF8'],
          ['#C084FC', '#FDE047'],
          ['#34D399', '#67E8F9'],
          ['#FB7185', '#FDBA74'],
        ];
        // Fairy dust curve dots + fluttering winged butterflies weaving widely
        for (let i = 0; i < pts.length; i++) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const weave = Math.sin(i * 0.72 - this.elapsedTime * 4.8) * body.radius * (0.95 - ratio * 0.32);
          const bx = p.x + n.nx * weave;
          const by = p.y + n.ny * weave;

          if (i % 2 === 1) {
            const [cTop, cBot] = wingColors[i % wingColors.length];
            const flap = 0.35 + 0.65 * Math.abs(Math.cos(this.elapsedTime * 14 + i * 1.9));
            const sz = Math.max(4.5, body.radius * (0.34 + 0.3 * ratio));
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(n.ang + Math.PI / 2 + Math.sin(this.elapsedTime * 5 + i) * 0.35);
            ctx.globalAlpha = Math.min(0.95, ratio * 0.98);
            // Upper wings
            ctx.fillStyle = cTop;
            ctx.beginPath();
            ctx.ellipse(-sz * 0.55 * flap, -sz * 0.16, sz * 0.55 * flap, sz * 0.36, -0.35, 0, Math.PI * 2);
            ctx.ellipse(sz * 0.55 * flap, -sz * 0.16, sz * 0.55 * flap, sz * 0.36, 0.35, 0, Math.PI * 2);
            ctx.fill();
            // Lower wings
            ctx.fillStyle = cBot;
            ctx.beginPath();
            ctx.ellipse(-sz * 0.38 * flap, sz * 0.24, sz * 0.36 * flap, sz * 0.26, 0.25, 0, Math.PI * 2);
            ctx.ellipse(sz * 0.38 * flap, sz * 0.24, sz * 0.36 * flap, sz * 0.26, -0.25, 0, Math.PI * 2);
            ctx.fill();
            // Butterfly body
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.1, sz * 0.14);
            ctx.beginPath();
            ctx.moveTo(0, -sz * 0.38);
            ctx.lineTo(0, sz * 0.42);
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = `rgba(249, 168, 212, ${(ratio * 0.75).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(bx, by, Math.max(1.6, body.radius * 0.12 * ratio), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (trailId === 'orbit_rings') {
        const ringPalette = ['#2DD4BF', '#38BDF8', '#A78BFA', '#FDE047'];
        for (let i = 0; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const expand = 1.25 - ratio * 0.48;
          const rx = Math.max(5.5, body.radius * 0.66 * expand);
          const ry = rx * 0.44;
          const tilt = n.ang + Math.PI / 2 + Math.sin(this.elapsedTime * 3.5 + i * 0.7) * 0.45;
          const col = ringPalette[i % ringPalette.length];

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(tilt);
          ctx.strokeStyle = col;
          ctx.globalAlpha = Math.min(0.92, ratio * 0.88);
          ctx.lineWidth = Math.max(1.8, body.radius * 0.13 * ratio);
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Orbiting luminous satellite pip on each ring
          const pipAng = this.elapsedTime * 7 + i * 1.4;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(Math.cos(pipAng) * rx, Math.sin(pipAng) * ry, Math.max(1.8, body.radius * 0.12 * ratio), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (trailId === 'music_waves') {
        // Oscillating twin soundwaves
        const waveAmp = Math.max(8, body.radius * 0.56);
        for (let i = 1; i < allPts.length; i++) {
          const r0 = (i - 1) / (allPts.length - 1);
          const r1 = i / (allPts.length - 1);
          const n0 = normals[i - 1];
          const n1 = normals[i];
          const s0 = Math.sin((i - 1) * 0.85 - this.elapsedTime * 9.5) * waveAmp * r0;
          const s1 = Math.sin(i * 0.85 - this.elapsedTime * 9.5) * waveAmp * r1;
          ctx.strokeStyle = `rgba(192, 132, 252, ${(r1 * 0.92).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.2, body.radius * 0.26 * r1);
          ctx.beginPath();
          ctx.moveTo(allPts[i - 1].x + n0.nx * s0, allPts[i - 1].y + n0.ny * s0);
          ctx.lineTo(allPts[i].x + n1.nx * s1, allPts[i].y + n1.ny * s1);
          ctx.stroke();

          ctx.strokeStyle = `rgba(56, 189, 248, ${(r1 * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.3, body.radius * 0.13 * r1);
          ctx.beginPath();
          ctx.moveTo(allPts[i - 1].x - n0.nx * s0 * 0.65, allPts[i - 1].y - n0.ny * s0 * 0.65);
          ctx.lineTo(allPts[i].x - n1.nx * s1 * 0.65, allPts[i].y - n1.ny * s1 * 0.65);
          ctx.stroke();
        }
        // Floating vector eighth-notes pulsing off the crests
        const noteColors = ['#F472B6', '#FDE047', '#38BDF8', '#C084FC'];
        for (let i = 1; i < pts.length; i += 3) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const bounce = Math.sin(this.elapsedTime * 6 + i) * body.radius * 0.72;
          const nxPos = p.x + n.nx * bounce;
          const nyPos = p.y + n.ny * bounce - (1 - ratio) * 6;
          const nr = Math.max(2.8, body.radius * 0.22 * ratio);
          const col = noteColors[i % noteColors.length];
          ctx.save();
          ctx.globalAlpha = Math.min(0.95, ratio * 0.95);
          ctx.fillStyle = col;
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(1.5, nr * 0.48);
          ctx.beginPath();
          ctx.ellipse(nxPos, nyPos, nr, nr * 0.75, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(nxPos + nr * 0.75, nyPos);
          ctx.lineTo(nxPos + nr * 0.75, nyPos - nr * 3.1);
          ctx.lineTo(nxPos + nr * 2.2, nyPos - nr * 2.3);
          ctx.stroke();
          ctx.restore();
        }
      } else if (trailId === 'heart_ribbon') {
        // Wavy neon-pink ribbon
        const amp = Math.max(6, body.radius * 0.44);
        for (let i = 1; i < allPts.length; i++) {
          const r0 = (i - 1) / (allPts.length - 1);
          const r1 = i / (allPts.length - 1);
          const n0 = normals[i - 1];
          const n1 = normals[i];
          const s0 = Math.sin((i - 1) * 0.72 - this.elapsedTime * 7.2) * amp * r0;
          const s1 = Math.sin(i * 0.72 - this.elapsedTime * 7.2) * amp * r1;
          ctx.strokeStyle = `rgba(251, 113, 133, ${(r1 * 0.85).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.2, body.radius * 0.34 * r1);
          ctx.beginPath();
          ctx.moveTo(allPts[i - 1].x + n0.nx * s0, allPts[i - 1].y + n0.ny * s0);
          ctx.lineTo(allPts[i].x + n1.nx * s1, allPts[i].y + n1.ny * s1);
          ctx.stroke();
        }
        // Pulsing floating hearts along wake
        for (let i = 1; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const drift = Math.sin(this.elapsedTime * 5.2 + i * 1.3) * body.radius * 0.55;
          const hx = p.x + n.nx * drift;
          const hy = p.y + n.ny * drift;
          const hs = Math.max(3.2, body.radius * 0.28 * ratio) * (0.9 + 0.16 * Math.sin(this.elapsedTime * 8 + i));
          ctx.save();
          ctx.translate(hx, hy);
          ctx.globalAlpha = Math.min(0.96, ratio * 0.96);
          ctx.fillStyle = i % 4 === 0 ? '#F472B6' : '#FB7185';
          ctx.beginPath();
          ctx.moveTo(0, hs * 0.85);
          ctx.bezierCurveTo(-hs * 1.2, hs * 0.1, -hs * 1.1, -hs * 0.95, 0, -hs * 0.32);
          ctx.bezierCurveTo(hs * 1.1, -hs * 0.95, hs * 1.2, hs * 0.1, 0, hs * 0.85);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (trailId === 'phoenix_feathers') {
        // Fiery golden wake ribbon
        for (let i = 1; i < allPts.length; i++) {
          const r1 = i / (allPts.length - 1);
          ctx.strokeStyle = `rgba(249, 115, 22, ${(r1 * 0.58).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.4, body.radius * 0.45 * r1);
          ctx.beginPath();
          ctx.moveTo(allPts[i - 1].x, allPts[i - 1].y);
          ctx.lineTo(allPts[i].x, allPts[i].y);
          ctx.stroke();
        }
        // Swaying glowing phoenix feathers + ember motes
        for (let i = 1; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const sway = Math.sin(this.elapsedTime * 6.5 + i * 1.4) * body.radius * 0.52;
          const fx = p.x + n.nx * sway;
          const fy = p.y + n.ny * sway;
          const fl = Math.max(5, body.radius * 0.48 * ratio);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(n.ang + Math.sin(this.elapsedTime * 5 + i) * 0.45);
          ctx.globalAlpha = Math.min(0.95, ratio * 0.95);
          ctx.fillStyle = i % 4 === 0 ? '#EF4444' : '#FB923C';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-fl, 0);
          ctx.quadraticCurveTo(0, -fl * 0.42, fl, 0);
          ctx.quadraticCurveTo(0, fl * 0.42, -fl, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (trailId === 'meteor_shower') {
        // Blazing cyan-white comet streak + tumbling shooting stars
        for (let i = 1; i < allPts.length; i++) {
          const r1 = i / (allPts.length - 1);
          ctx.strokeStyle = `rgba(56, 189, 248, ${(r1 * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.6, body.radius * 0.48 * r1);
          ctx.beginPath();
          ctx.moveTo(allPts[i - 1].x, allPts[i - 1].y);
          ctx.lineTo(allPts[i].x, allPts[i].y);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${(r1 * 0.8).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, body.radius * 0.16 * r1);
          ctx.beginPath();
          ctx.moveTo(allPts[i - 1].x, allPts[i - 1].y);
          ctx.lineTo(allPts[i].x, allPts[i].y);
          ctx.stroke();
        }
        for (let i = 1; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const off = ((i % 3) - 1) * body.radius * 0.48 + Math.sin(this.elapsedTime * 7 + i) * 3;
          const sx = p.x + n.nx * off;
          const sy = p.y + n.ny * off;
          ctx.save();
          ctx.globalAlpha = Math.min(0.95, ratio * 0.95);
          ctx.fillStyle = i % 4 === 0 ? '#FEF08A' : '#67E8F9';
          this.drawStarPath(ctx, sx, sy, 4, Math.max(3, body.radius * 0.34 * ratio), Math.max(1.1, body.radius * 0.12 * ratio));
          ctx.fill();
          ctx.restore();
        }
      } else if (trailId === 'portal_sparks') {
        // Spinning violet-cyan dimensional rift rings + sparks
        for (let i = 1; i < pts.length; i += 2) {
          const ratio = (i + 1) / pts.length;
          const p = pts[i];
          const n = normals[i];
          const rx = Math.max(4, body.radius * (0.4 + (1 - ratio) * 0.55));
          const ry = rx * 0.44;
          const spin = n.ang + Math.PI / 2 + Math.sin(this.elapsedTime * 5.5 + i) * 0.35;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(spin);
          ctx.globalAlpha = Math.min(0.92, ratio * 0.92);
          ctx.strokeStyle = i % 4 === 0 ? '#22D3EE' : '#A855F7';
          ctx.lineWidth = Math.max(1.6, body.radius * 0.13 * ratio);
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Orbiting rift spark
          const spA = this.elapsedTime * 9 + i * 1.7;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(Math.cos(spA) * rx, Math.sin(spA) * ry, Math.max(1.5, body.radius * 0.1 * ratio), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
      return;
    }

    // 1) Continuous tapered luminous ribbon connecting trail points (clearly visible at any drift speed)
    if (trailId !== 'electric_arcs' && trailId !== 'glitch_pixels') {
      const palette = ribbonPalette[trailId as Exclude<TrailCosmeticId, 'none'>];
      for (let i = 1; i < allPts.length; i++) {
        const p0 = allPts[i - 1];
        const p1 = allPts[i];
        const ratio = i / (allPts.length - 1);
        const outerWidth = Math.max(3, body.radius * 0.96 * ratio);
        const innerWidth = Math.max(1.5, body.radius * 0.4 * ratio);

        if (trailId === 'prism_ribbon') {
          const hue = (this.elapsedTime * 240 + i * 24) % 360;
          ctx.strokeStyle = `hsla(${hue}, 96%, 60%, ${ratio * 0.62})`;
          ctx.lineWidth = outerWidth;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          ctx.strokeStyle = `hsla(${(hue + 40) % 360}, 100%, 88%, ${ratio * 0.72})`;
          ctx.lineWidth = innerWidth;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        } else if (palette) {
          ctx.strokeStyle = `${palette.outer}${(ratio * 0.42).toFixed(3)})`;
          ctx.lineWidth = outerWidth;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          ctx.strokeStyle = `${palette.inner}${(ratio * 0.65).toFixed(3)})`;
          ctx.lineWidth = innerWidth;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }
    }

    // 2) High-contrast thematic trail elements along the wake
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const ratio = (i + 1) / pts.length;
      const alpha = Math.min(0.92, ratio * 0.84);

      if (trailId === 'neon_comet') {
        ctx.fillStyle = `rgba(246, 201, 21, ${alpha * 0.72})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, body.radius * 0.64 * ratio, 0, Math.PI * 2);
        ctx.fill();
        if (i % 2 === 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          this.drawStarPath(
            ctx,
            pt.x + Math.sin(this.elapsedTime * 8 + i) * 3,
            pt.y + Math.cos(this.elapsedTime * 8 + i) * 3,
            4,
            Math.max(2.5, body.radius * 0.34 * ratio),
            Math.max(1.2, body.radius * 0.14 * ratio)
          );
          ctx.fill();
        }
      } else if (trailId === 'blaze_fire') {
        const flickerX = Math.sin(this.elapsedTime * 22 + i * 2.1) * 3.5;
        const flickerY = Math.cos(this.elapsedTime * 19 + i * 1.7) * 3.5;
        ctx.fillStyle =
          ratio > 0.55
            ? `rgba(255, 214, 102, ${alpha})`
            : `rgba(255, 42, 109, ${alpha * 0.92})`;
        ctx.beginPath();
        ctx.arc(pt.x + flickerX, pt.y + flickerY, body.radius * 0.66 * ratio, 0, Math.PI * 2);
        ctx.fill();
        if (ratio > 0.4) {
          ctx.fillStyle = `rgba(255, 255, 240, ${alpha * 0.78})`;
          ctx.beginPath();
          ctx.arc(pt.x + flickerX * 0.4, pt.y + flickerY * 0.4, body.radius * 0.28 * ratio, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (trailId === 'prism_ribbon') {
        if (i % 2 === 0) {
          const hue = (this.elapsedTime * 240 + i * 28) % 360;
          ctx.fillStyle = `hsla(${hue}, 100%, 72%, ${alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, body.radius * 0.46 * ratio, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (trailId === 'glitch_pixels') {
        const jitterX = (i % 2 === 0 ? 1 : -1) * (1 - ratio) * 4.5;
        const jitterY = (i % 3 === 0 ? -1 : 1) * (1 - ratio) * 3.5;
        const sz = Math.max(4.5, body.radius * 0.68 * ratio);
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(56, 189, 248, ${alpha})`
            : i % 3 === 1
              ? `rgba(246, 201, 21, ${alpha})`
              : `rgba(255, 42, 109, ${alpha * 0.9})`;
        ctx.fillRect(pt.x + jitterX - sz / 2, pt.y + jitterY - sz / 2, sz, sz);
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.65})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(pt.x + jitterX - sz / 2, pt.y + jitterY - sz / 2, sz, sz);
      } else if (trailId === 'royal_stardust') {
        const outerR = Math.max(3.5, body.radius * 0.64 * ratio);
        const innerR = outerR * 0.4;
        ctx.fillStyle = `rgba(255, 215, 64, ${alpha})`;
        this.drawStarPath(ctx, pt.x, pt.y, 4, outerR, innerR);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
        this.drawStarPath(ctx, pt.x, pt.y, 4, outerR * 0.48, innerR * 0.48);
        ctx.fill();
      } else if (trailId === 'bubble_pop') {
        const br = Math.max(3.8, body.radius * 0.62 * ratio);
        ctx.fillStyle = `rgba(103, 232, 249, ${alpha * 0.42})`;
        ctx.strokeStyle = `rgba(207, 250, 254, ${Math.min(1, alpha + 0.15)})`;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Specular glint dot on bubble
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
        ctx.beginPath();
        ctx.arc(pt.x - br * 0.32, pt.y - br * 0.32, Math.max(1.2, br * 0.22), 0, Math.PI * 2);
        ctx.fill();
      } else if (trailId === 'cherry_petals') {
        ctx.save();
        ctx.translate(
          pt.x + Math.sin(this.elapsedTime * 5 + i) * 3.5,
          pt.y + Math.cos(this.elapsedTime * 5 + i) * 2.5
        );
        ctx.rotate(this.elapsedTime * 3.2 + i * 0.75);
        ctx.fillStyle =
          i % 2 === 0
            ? `rgba(249, 168, 212, ${alpha})`
            : `rgba(244, 114, 182, ${alpha * 0.95})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, body.radius * 0.6 * ratio, body.radius * 0.33 * ratio, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 241, 242, ${alpha * 0.7})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      } else if (trailId === 'frost_crystals') {
        const dr = Math.max(4, body.radius * 0.64 * ratio);
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha * 0.85})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - dr);
        ctx.lineTo(pt.x + dr * 0.78, pt.y);
        ctx.lineTo(pt.x, pt.y + dr);
        ctx.lineTo(pt.x - dr * 0.78, pt.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (trailId === 'toxic_slime') {
        const ox = Math.sin(i * 1.9 + this.elapsedTime * 4) * 3.4;
        const oy = Math.cos(i * 1.9 + this.elapsedTime * 4) * 3.4;
        const sr = body.radius * 0.64 * ratio;
        ctx.fillStyle =
          i % 2 === 0 ? `rgba(132, 204, 22, ${alpha})` : `rgba(190, 242, 100, ${alpha * 0.95})`;
        ctx.beginPath();
        ctx.arc(pt.x + ox, pt.y + oy, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(236, 252, 203, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(pt.x + ox - sr * 0.25, pt.y + oy - sr * 0.25, sr * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else if (trailId === 'fart_cloud') {
        // Billowing green gas puffs that gently expand and float upward as they dissipate
        const age = 1 - ratio;
        const puffDriftX = Math.sin(i * 2.3 + this.elapsedTime * 3.1) * (3 + age * 9);
        const puffDriftY = Math.cos(i * 1.8 + this.elapsedTime * 2.6) * (2.5 + age * 6) - age * 7;
        const cx = pt.x + puffDriftX;
        const cy = pt.y + puffDriftY;
        const baseR = Math.max(4.5, body.radius * (0.34 + 0.34 * Math.sin(ratio * Math.PI * 0.82)));
        const puffAlpha = Math.min(0.86, ratio * 0.88);

        // Soft mossy outer cloud lobe
        ctx.fillStyle = `rgba(77, 124, 15, ${(puffAlpha * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx - baseR * 0.38, cy + baseR * 0.14, baseR * 0.76, 0, Math.PI * 2);
        ctx.arc(cx + baseR * 0.42, cy + baseR * 0.1, baseR * 0.68, 0, Math.PI * 2);
        ctx.arc(cx, cy - baseR * 0.18, baseR * 0.88, 0, Math.PI * 2);
        ctx.fill();

        // Brighter chartreuse inner puff
        ctx.fillStyle = `rgba(132, 204, 22, ${(puffAlpha * 0.82).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx - baseR * 0.16, cy - baseR * 0.08, baseR * 0.64, 0, Math.PI * 2);
        ctx.arc(cx + baseR * 0.24, cy + baseR * 0.02, baseR * 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Pale lime highlight bubble inside the puff
        ctx.fillStyle = `rgba(217, 249, 157, ${(puffAlpha * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx - baseR * 0.18, cy - baseR * 0.24, Math.max(1.8, baseR * 0.28), 0, Math.PI * 2);
        ctx.fill();

        // Detached mini-puff & little wavy stink-line on spaced points
        if (i % 3 === 1) {
          const miniX = cx + Math.cos(i * 4.1) * baseR * 1.15;
          const miniY = cy + Math.sin(i * 4.1) * baseR * 0.95;
          ctx.fillStyle = `rgba(163, 230, 53, ${(puffAlpha * 0.78).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(miniX, miniY, Math.max(2.2, baseR * 0.34), 0, Math.PI * 2);
          ctx.fill();

          // Cute rising green stink wisp
          const waveShift = Math.sin(this.elapsedTime * 7 + i) * 2.2;
          ctx.strokeStyle = `rgba(190, 242, 100, ${(puffAlpha * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.3, baseR * 0.14);
          ctx.beginPath();
          ctx.moveTo(cx, cy - baseR * 0.7);
          ctx.quadraticCurveTo(cx - 3 + waveShift, cy - baseR * 1.18, cx + 2 - waveShift, cy - baseR * 1.65);
          ctx.stroke();
        }
      } else if (trailId === 'electric_arcs') {
        const nextPt = allPts[i + 1];
        if (nextPt) {
          const midX = (pt.x + nextPt.x) / 2 + Math.sin(this.elapsedTime * 35 + i * 3.1) * 7.5;
          const midY = (pt.y + nextPt.y) / 2 + Math.cos(this.elapsedTime * 32 + i * 2.7) * 7.5;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(midX, midY);
          ctx.lineTo(nextPt.x, nextPt.y);
          ctx.strokeStyle = `rgba(56, 189, 248, ${Math.min(1, alpha + 0.1)})`;
          ctx.lineWidth = Math.max(2.6, 5.4 * ratio);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = Math.max(1.2, 2.0 * ratio);
          ctx.stroke();
        }
      } else if (trailId === 'galaxy_nebula') {
        ctx.fillStyle =
          i % 2 === 0
            ? `rgba(168, 85, 247, ${alpha * 0.78})`
            : `rgba(232, 121, 249, ${alpha * 0.68})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, body.radius * 0.72 * ratio, 0, Math.PI * 2);
        ctx.fill();
        if (i % 2 === 1) {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha + 0.15)})`;
          this.drawStarPath(
            ctx,
            pt.x,
            pt.y,
            4,
            Math.max(2.4, body.radius * 0.34 * ratio),
            Math.max(1, body.radius * 0.14 * ratio)
          );
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  private drawAvatar(ctx: CanvasRenderingContext2D, body: PhysicsBody): void {
    const r = body.radius * body.scale;
    if (r < 2) return;

    const popScale =
      body.safePopTimer > 0 ? 1 + Math.sin((body.safePopTimer / 0.45) * Math.PI) * 0.16 : 1;

    const drawX = body.x;
    const drawY = body.y;
    const finalR = r * popScale;
    const player = body.player;

    ctx.save();
    ctx.translate(drawX, drawY);

    // 1) Status ring color & pulse (crisp stroke without GPU-heavy shadowBlur)
    let ringColor = '#F6C915';
    let ringWidth = Math.max(2.0, finalR * 0.14);
    const isRaceActive =
      this.gameMode === 'RACE' &&
      (this.phase === 'ACTIVE_WAVE' ||
        this.phase === 'LAG_GRACE' ||
        this.phase === 'ELIMINATION');
    const isRaceDanger = isRaceActive && this.raceDangerIds.has(body.id);
    const isRaceLeader = isRaceActive && this.raceLeaderId === body.id;

    if (this.phase === 'VICTORY') {
      ringColor = '#FFD166';
      ringWidth = 4.5;
    } else if (this.phase === 'LOBBY' || this.phase === 'WAVE_INTRO') {
      ringColor = '#F6C915';
    } else if (this.gameMode === 'RACE') {
      if (isRaceLeader) {
        ringColor = '#FFD166';
        ringWidth = Math.max(2.6, finalR * 0.2);
      } else if (isRaceDanger) {
        const pulseSpeed = this.isUrgent ? 12 : 6;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * pulseSpeed + body.x);
        ringColor = pulse > 0.5 ? '#FF2A6D' : '#FF6B35';
        ringWidth = Math.max(2.2, finalR * (0.15 + pulse * 0.05));
      } else {
        ringColor = '#34D399';
        ringWidth = Math.max(2.4, finalR * 0.17);
      }
    } else if (player.safe) {
      ringColor = '#F6C915';
      ringWidth = Math.max(2.8, finalR * 0.17);
    } else {
      // IN DANGER: pulsing red/orange ring
      const pulseSpeed = this.isUrgent ? 12 : 5.5;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * pulseSpeed + body.x);
      ringColor = pulse > 0.5 ? '#FF2A6D' : '#FF6B35';
      ringWidth = Math.max(2.5, finalR * (0.14 + pulse * 0.05));
    }

    // Crisp outer ring
    ctx.beginPath();
    ctx.arc(0, 0, finalR + ringWidth * 0.45, 0, Math.PI * 2);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = ringWidth;
    ctx.stroke();

    // 2) Inner circular profile picture (real TikTok photo or illustrated profile picture)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, finalR - 0.5, 0, Math.PI * 2);
    ctx.clip();

    const primaryUrl = player.avatarUrl || generateProfilePicture(player.username);
    const fallbackUrl = generateProfilePicture(player.username);
    let cachedImg = this.imageCache.get(primaryUrl);
    if (!cachedImg) {
      this.preloadAvatar(primaryUrl);
    }
    if (!cachedImg || cachedImg === 'error') {
      cachedImg = this.imageCache.get(fallbackUrl);
      if (!cachedImg) {
        this.preloadAvatar(fallbackUrl);
      }
    }

    if (cachedImg && cachedImg !== 'error' && cachedImg.complete && cachedImg.naturalWidth > 0) {
      ctx.drawImage(cachedImg, -finalR, -finalR, finalR * 2, finalR * 2);
    } else {
      // Smooth solid avatar circle while SVG decodes on first frame
      const grad = ctx.createLinearGradient(-finalR, -finalR, finalR, finalR);
      grad.addColorStop(0, player.color);
      grad.addColorStop(1, '#25083B');
      ctx.fillStyle = grad;
      ctx.fillRect(-finalR, -finalR, finalR * 2, finalR * 2);
    }
    ctx.restore();

    // 3) Hat Cosmetic OR Victory/Leader Crown
    if (this.phase === 'VICTORY') {
      const bob = Math.sin(this.elapsedTime * 5) * 4;
      const victoryHat =
        player.loadout.hat !== 'none' ? player.loadout.hat : 'neon_crown';
      this.drawHat(ctx, victoryHat, finalR * 1.12, bob - finalR * 0.06);
    } else if (isRaceLeader && player.loadout.hat === 'none') {
      this.drawHat(ctx, 'neon_crown', Math.max(10, finalR * 0.95), -2);
    } else if (player.loadout.hat !== 'none') {
      this.drawHat(ctx, player.loadout.hat, finalR, 0);
    }

    // 4) SAFE Checkmark Badge (Battle Mode) OR Distance Tag (Race Mode)
    if (
      this.gameMode !== 'RACE' &&
      player.safe &&
      (this.phase === 'ACTIVE_WAVE' || this.phase === 'LAG_GRACE' || this.phase === 'ELIMINATION')
    ) {
      const badgeR = Math.max(5.5, finalR * 0.34);
      const bx = finalR * 0.72;
      const by = -finalR * 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = '#F6C915';
      ctx.fill();
      ctx.strokeStyle = '#160524';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Checkmark path
      ctx.beginPath();
      ctx.moveTo(bx - badgeR * 0.42, by + badgeR * 0.02);
      ctx.lineTo(bx - badgeR * 0.1, by + badgeR * 0.36);
      ctx.lineTo(bx + badgeR * 0.45, by - badgeR * 0.34);
      ctx.strokeStyle = '#160524';
      ctx.lineWidth = Math.max(1.6, badgeR * 0.28);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    } else if (isRaceActive && (player.raceDistance ?? 0) > 0 && (finalR >= 9.5 || isRaceLeader)) {
      const distLabel = `${player.raceDistance}m`;
      const distFontSize = finalR < 13 ? 8 : 9;
      ctx.font = `800 ${distFontSize}px "JetBrains Mono", monospace`;
      const dw = ctx.measureText(distLabel).width + 6;
      const dh = distFontSize + 3;
      const dy = -finalR - dh * 0.5 - 3;

      ctx.fillStyle = isRaceDanger
        ? 'rgba(255, 42, 109, 0.92)'
        : isRaceLeader
          ? 'rgba(246, 201, 21, 0.95)'
          : 'rgba(16, 40, 34, 0.92)';
      this.roundRect(ctx, -dw / 2, dy - dh / 2, dw, dh, 4);
      ctx.fill();

      ctx.fillStyle = isRaceLeader ? '#160524' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(distLabel, 0, dy + 0.5);
    }

    // 5) Crisp Nickname label underneath (in Race Mode, avoid overlapping crowded bottom row unless moved or spacious)
    if (this.phase !== 'VICTORY') {
      const showRaceLabel =
        this.gameMode !== 'RACE' ||
        this.bodies.size <= 10 ||
        isRaceLeader ||
        (isRaceActive && (player.raceDistance ?? 0) > 0 && finalR >= 9);

      if (showRaceLabel) {
        const labelFontSize = finalR < 11 ? 7.5 : finalR < 15 ? 8.5 : finalR < 20 ? 9.5 : 10.5;
        const maxChars = this.gameMode === 'RACE' && this.bodies.size > 12 ? 7 : 11;
        const rawName = player.username.replace(/^@/, '').trim();
        const displayLabel =
          rawName.length > maxChars ? `${rawName.slice(0, maxChars - 1)}…` : rawName;

        ctx.font = `700 ${labelFontSize}px "Plus Jakarta Sans", sans-serif`;
        const tw = ctx.measureText(displayLabel).width;
        const pillW = tw + 7;
        const pillH = labelFontSize + 4;
        const ly = finalR + pillH * 0.5 + 3;

        ctx.fillStyle = 'rgba(24, 4, 36, 0.85)';
        this.roundRect(ctx, -pillW / 2, ly - pillH / 2, pillW, pillH, 4);
        ctx.fill();

        ctx.fillStyle =
          this.gameMode === 'RACE'
            ? isRaceDanger
              ? '#FDA4AF'
              : isRaceLeader
                ? '#F6C915'
                : '#A7F3D0'
            : player.safe
              ? '#F6C915'
              : '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayLabel, 0, ly + 0.5);
      }
    }

    ctx.restore();
  }

  private drawHat(
    ctx: CanvasRenderingContext2D,
    hat: HatCosmeticId,
    r: number,
    yOffset: number
  ): void {
    ctx.save();
    ctx.translate(0, -r + yOffset);

    switch (hat) {
      case 'neon_crown': {
        const w = r * 1.1;
        const h = r * 0.68;
        ctx.fillStyle = '#FFD166';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = Math.max(1.2, r * 0.06);
        ctx.beginPath();
        ctx.moveTo(-w * 0.5, 2);
        ctx.lineTo(-w * 0.58, -h * 0.85);
        ctx.lineTo(-w * 0.2, -h * 0.35);
        ctx.lineTo(0, -h);
        ctx.lineTo(w * 0.2, -h * 0.35);
        ctx.lineTo(w * 0.58, -h * 0.85);
        ctx.lineTo(w * 0.5, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crown gem
        ctx.fillStyle = '#FF2A6D';
        ctx.beginPath();
        ctx.arc(0, -h * 0.25, Math.max(2, r * 0.1), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'cyber_horns': {
        ctx.fillStyle = '#FF2A6D';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        // Left horn
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, r * 0.12);
        ctx.quadraticCurveTo(-r * 0.95, -r * 0.35, -r * 0.5, -r * 0.65);
        ctx.quadraticCurveTo(-r * 0.45, -r * 0.2, -r * 0.22, r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right horn
        ctx.beginPath();
        ctx.moveTo(r * 0.55, r * 0.12);
        ctx.quadraticCurveTo(r * 0.95, -r * 0.35, r * 0.5, -r * 0.65);
        ctx.quadraticCurveTo(r * 0.45, -r * 0.2, r * 0.22, r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'wizard_hat': {
        ctx.fillStyle = '#7C3AED';
        ctx.strokeStyle = '#DDD6FE';
        ctx.lineWidth = 1.2;
        // Brim
        ctx.beginPath();
        ctx.ellipse(0, 2, r * 0.92, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cone
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, 0);
        ctx.lineTo(r * 0.08, -r * 1.05);
        ctx.lineTo(r * 0.55, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gold star
        ctx.fillStyle = '#FFD166';
        this.drawStarPath(ctx, 0, -r * 0.4, 4, r * 0.17, r * 0.07);
        ctx.fill();
        break;
      }

      case 'arcade_cap': {
        ctx.fillStyle = '#F6C915';
        ctx.strokeStyle = '#160524';
        ctx.lineWidth = 1.3;
        // Dome
        ctx.beginPath();
        ctx.arc(0, r * 0.18, r * 0.72, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Backwards brim
        ctx.fillStyle = '#FF2A6D';
        ctx.fillRect(r * 0.32, r * 0.02, r * 0.62, r * 0.2);
        break;
      }

      case 'plasma_halo': {
        ctx.strokeStyle = '#F6C915';
        ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.28, r * 0.68, r * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'streamer_headset': {
        // Headband over top
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = Math.max(2.5, r * 0.16);
        ctx.beginPath();
        ctx.arc(0, r, r * 1.06, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        // Glowing neon earcups
        ctx.fillStyle = '#FF2A6D';
        ctx.strokeStyle = '#F6C915';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-r * 1.15, r * 0.62, r * 0.26, r * 0.64, 4);
        ctx.roundRect(r * 0.89, r * 0.62, r * 0.26, r * 0.64, 4);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'pixel_visor': {
        // Drawn across the upper-middle face of the avatar
        ctx.fillStyle = '#160524';
        ctx.fillRect(-r * 0.72, r * 0.68, r * 1.44, r * 0.34);
        ctx.fillStyle = '#F6C915';
        ctx.fillRect(-r * 0.58, r * 0.74, r * 0.42, r * 0.16);
        ctx.fillRect(r * 0.16, r * 0.74, r * 0.42, r * 0.16);
        break;
      }

      case 'party_hat': {
        ctx.fillStyle = '#F472B6';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.52, r * 0.12);
        ctx.lineTo(0, -r * 0.92);
        ctx.lineTo(r * 0.52, r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(0, -r * 0.92, Math.max(2.2, r * 0.16), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00F5D4';
        ctx.beginPath();
        ctx.arc(-r * 0.14, -r * 0.25, Math.max(1.5, r * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(r * 0.16, -r * 0.08, Math.max(1.5, r * 0.09), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'cat_ears': {
        ctx.fillStyle = '#1E1B4B';
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 1.4;
        // Left ear
        ctx.beginPath();
        ctx.moveTo(-r * 0.74, r * 0.32);
        ctx.lineTo(-r * 0.82, -r * 0.44);
        ctx.lineTo(-r * 0.2, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right ear
        ctx.beginPath();
        ctx.moveTo(r * 0.74, r * 0.32);
        ctx.lineTo(r * 0.82, -r * 0.44);
        ctx.lineTo(r * 0.2, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inner pink
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.moveTo(-r * 0.64, r * 0.2);
        ctx.lineTo(-r * 0.68, -r * 0.24);
        ctx.lineTo(-r * 0.34, r * 0.03);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.64, r * 0.2);
        ctx.lineTo(r * 0.68, -r * 0.24);
        ctx.lineTo(r * 0.34, r * 0.03);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'beanie': {
        ctx.fillStyle = '#A7F3D0';
        ctx.strokeStyle = '#064E3B';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -r * 0.52, Math.max(2.6, r * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(0, r * 0.22, r * 0.76, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.roundRect(-r * 0.84, r * 0.06, r * 1.68, r * 0.28, 4);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'chef_toque': {
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(-r * 0.34, -r * 0.26, r * 0.32, 0, Math.PI * 2);
        ctx.arc(0, -r * 0.42, r * 0.36, 0, Math.PI * 2);
        ctx.arc(r * 0.34, -r * 0.26, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.26);
        ctx.strokeRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.26);
        break;
      }

      case 'pirate_hat': {
        ctx.fillStyle = '#1E1B2E';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.94, r * 0.22);
        ctx.quadraticCurveTo(-r * 0.45, -r * 0.46, 0, -r * 0.52);
        ctx.quadraticCurveTo(r * 0.45, -r * 0.46, r * 0.94, r * 0.22);
        ctx.quadraticCurveTo(0, r * 0.02, -r * 0.94, r * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(0, -r * 0.16, Math.max(2, r * 0.13), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'top_hat': {
        ctx.fillStyle = '#1E1B2E';
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-r * 0.52, -r * 0.84, r * 1.04, r * 0.84);
        ctx.strokeRect(-r * 0.52, -r * 0.84, r * 1.04, r * 0.84);
        ctx.fillStyle = '#F6C915';
        ctx.fillRect(-r * 0.52, -r * 0.2, r * 1.04, r * 0.2);
        ctx.fillStyle = '#1E1B2E';
        ctx.beginPath();
        ctx.roundRect(-r * 0.84, -r * 0.02, r * 1.68, r * 0.2, 3);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'viking_helm': {
        ctx.fillStyle = '#94A3B8';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, r * 0.18, r * 0.72, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F6C915';
        ctx.fillRect(-r * 0.78, r * 0.04, r * 1.56, r * 0.2);
        ctx.fillStyle = '#FEF3C7';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.1;
        // Left horn
        ctx.beginPath();
        ctx.moveTo(-r * 0.72, r * 0.04);
        ctx.quadraticCurveTo(-r * 1.22, -r * 0.18, -r * 1.02, -r * 0.68);
        ctx.quadraticCurveTo(-r * 0.88, -r * 0.28, -r * 0.54, -r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right horn
        ctx.beginPath();
        ctx.moveTo(r * 0.72, r * 0.04);
        ctx.quadraticCurveTo(r * 1.22, -r * 0.18, r * 1.02, -r * 0.68);
        ctx.quadraticCurveTo(r * 0.88, -r * 0.28, r * 0.54, -r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'cowboy_hat': {
        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.96, r * 0.16);
        ctx.quadraticCurveTo(0, r * 0.42, r * 0.96, r * 0.16);
        ctx.quadraticCurveTo(r * 0.74, -r * 0.04, r * 0.5, 0);
        ctx.lineTo(r * 0.34, -r * 0.52);
        ctx.quadraticCurveTo(0, -r * 0.28, -r * 0.34, -r * 0.52);
        ctx.lineTo(-r * 0.5, 0);
        ctx.quadraticCurveTo(-r * 0.74, -r * 0.04, -r * 0.96, r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F6C915';
        ctx.fillRect(-r * 0.46, -r * 0.08, r * 0.92, r * 0.16);
        break;
      }

      case 'astro_helmet': {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = Math.max(1.8, r * 0.1);
        ctx.beginPath();
        ctx.arc(0, r, r * 1.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = Math.max(1.8, r * 0.11);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, r, r * 0.84, Math.PI * 1.16, Math.PI * 1.56);
        ctx.stroke();
        break;
      }

      case 'samurai_kabuto': {
        ctx.fillStyle = '#991B1B';
        ctx.strokeStyle = '#F6C915';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.8, Math.PI, 0);
        ctx.lineTo(r * 0.94, r * 0.44);
        ctx.lineTo(-r * 0.94, r * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Golden crescent maedate crest
        ctx.fillStyle = '#F6C915';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.12);
        ctx.lineTo(-r * 0.68, -r * 0.72);
        ctx.lineTo(-r * 0.22, -r * 0.12);
        ctx.lineTo(0, -r * 0.4);
        ctx.lineTo(r * 0.22, -r * 0.12);
        ctx.lineTo(r * 0.68, -r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'propeller_cap': {
        // Multi-panel dome
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.2;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, r * 0.18, r * 0.72, Math.PI, Math.PI * 1.5);
        ctx.lineTo(0, r * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(0, r * 0.18, r * 0.72, Math.PI * 1.5, 0);
        ctx.lineTo(0, r * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.18, r * 0.32, r * 0.7, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Spinning stem + blades
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = Math.max(1.8, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.54);
        ctx.lineTo(0, -r * 0.8);
        ctx.stroke();
        const spinFactor = Math.max(0.24, Math.abs(Math.cos(this.elapsedTime * 16)));
        const bladeSpan = r * 0.44 * spinFactor;
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#064E3B';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(-bladeSpan, -r * 0.8, bladeSpan, Math.max(2, r * 0.12), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#78350F';
        ctx.beginPath();
        ctx.ellipse(bladeSpan, -r * 0.8, bladeSpan, Math.max(2, r * 0.12), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, -r * 0.8, Math.max(2, r * 0.12), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'frog_hat': {
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.78, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Twin bulging frog eyes on top
        const eyeOffsets = [-r * 0.44, r * 0.44];
        for (const ex of eyeOffsets) {
          ctx.fillStyle = '#22C55E';
          ctx.strokeStyle = '#14532D';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(ex, -r * 0.42, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex, -r * 0.42, r * 0.17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(ex + (ex < 0 ? r * 0.04 : -r * 0.04), -r * 0.42, r * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }
        // Rosy cheeks
        ctx.fillStyle = 'rgba(251, 113, 133, 0.88)';
        ctx.beginPath();
        ctx.arc(-r * 0.56, r * 0.08, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
        ctx.arc(r * 0.56, r * 0.08, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'santa_hat': {
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#7F1D1D';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.74, r * 0.12);
        ctx.bezierCurveTo(-r * 0.7, -r * 0.62, r * 0.1, -r * 0.86, r * 0.76, -r * 0.34);
        ctx.quadraticCurveTo(r * 0.96, -r * 0.14, r * 0.88, r * 0.04);
        ctx.quadraticCurveTo(r * 0.54, -r * 0.24, r * 0.68, r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fluffy white fur cuff
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(-r * 0.84, r * 0.02, r * 1.62, r * 0.28, 5);
        ctx.fill();
        ctx.stroke();
        // Pom-pom
        ctx.beginPath();
        ctx.arc(r * 0.92, -r * 0.04, Math.max(2.6, r * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'bucket_hat': {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, r * 0.02);
        ctx.lineTo(-r * 0.46, -r * 0.5);
        ctx.quadraticCurveTo(0, -r * 0.6, r * 0.46, -r * 0.5);
        ctx.lineTo(r * 0.6, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0EA5E9';
        ctx.fillRect(-r * 0.55, -r * 0.16, r * 1.1, r * 0.16);
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.moveTo(-r * 0.96, r * 0.24);
        ctx.quadraticCurveTo(0, -r * 0.02, r * 0.96, r * 0.24);
        ctx.lineTo(r * 0.64, r * 0.0);
        ctx.quadraticCurveTo(0, -r * 0.1, -r * 0.64, r * 0.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'grad_cap': {
        ctx.fillStyle = '#1E1B4B';
        ctx.strokeStyle = '#6366F1';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-r * 0.52, -r * 0.12, r * 1.04, r * 0.3);
        ctx.strokeRect(-r * 0.52, -r * 0.12, r * 1.04, r * 0.3);
        // Mortarboard diamond
        ctx.fillStyle = '#312E81';
        ctx.strokeStyle = '#A5B4FC';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.72);
        ctx.lineTo(r * 0.96, -r * 0.3);
        ctx.lineTo(0, r * 0.08);
        ctx.lineTo(-r * 0.96, -r * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gold tassel
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = Math.max(1.8, r * 0.09);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.3);
        ctx.lineTo(r * 0.78, -r * 0.14);
        ctx.lineTo(r * 0.78, r * 0.34);
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(r * 0.78, r * 0.38, Math.max(2.2, r * 0.12), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'jester_hat': {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.2;
        // Left prong
        ctx.fillStyle = '#9333EA';
        ctx.beginPath();
        ctx.moveTo(-r * 0.54, r * 0.14);
        ctx.quadraticCurveTo(-r * 1.08, -r * 0.24, -r * 0.96, -r * 0.68);
        ctx.quadraticCurveTo(-r * 0.56, -r * 0.46, -r * 0.18, -r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right prong
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.moveTo(r * 0.54, r * 0.14);
        ctx.quadraticCurveTo(r * 1.08, -r * 0.24, r * 0.96, -r * 0.68);
        ctx.quadraticCurveTo(r * 0.56, -r * 0.46, r * 0.18, -r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Center prong
        ctx.fillStyle = '#06B6D4';
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, r * 0.1);
        ctx.quadraticCurveTo(-r * 0.04, -r * 0.88, r * 0.32, -r * 0.64);
        ctx.quadraticCurveTo(r * 0.18, -r * 0.3, r * 0.34, r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Golden bells
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 0.9;
        for (const [bx, by] of [
          [-r * 0.96, -r * 0.68],
          [r * 0.32, -r * 0.64],
          [r * 0.96, -r * 0.68],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(2.2, r * 0.14), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'sombrero': {
        ctx.fillStyle = '#FBBF24';
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.44, 0);
        ctx.quadraticCurveTo(0, -r * 0.86, r * 0.44, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Wide sombrero brim
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.1, r * 1.12, r * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Festive zigzag embroidery
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = Math.max(1.5, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(-r * 0.84, r * 0.1);
        ctx.lineTo(-r * 0.56, 0);
        ctx.lineTo(-r * 0.28, r * 0.18);
        ctx.lineTo(0, 0);
        ctx.lineTo(r * 0.28, r * 0.18);
        ctx.lineTo(r * 0.56, 0);
        ctx.lineTo(r * 0.84, r * 0.1);
        ctx.stroke();
        break;
      }

      case 'detective_hat': {
        ctx.fillStyle = '#A16207';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, r * 0.14, r * 0.66, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Front & back visors
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.moveTo(-r * 1.02, r * 0.18);
        ctx.quadraticCurveTo(-r * 0.72, -r * 0.02, -r * 0.48, r * 0.12);
        ctx.quadraticCurveTo(-r * 0.72, r * 0.3, -r * 1.02, r * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 1.02, r * 0.18);
        ctx.quadraticCurveTo(r * 0.72, -r * 0.02, r * 0.48, r * 0.12);
        ctx.quadraticCurveTo(r * 0.72, r * 0.3, r * 1.02, r * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Plaid stitching lines
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.5);
        ctx.lineTo(0, r * 0.14);
        ctx.moveTo(-r * 0.32, -r * 0.4);
        ctx.lineTo(-r * 0.32, r * 0.14);
        ctx.moveTo(r * 0.32, -r * 0.4);
        ctx.lineTo(r * 0.32, r * 0.14);
        ctx.stroke();
        // Top button
        ctx.fillStyle = '#451A03';
        ctx.beginPath();
        ctx.arc(0, -r * 0.52, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'flower_crown': {
        // Leafy vine arch
        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = Math.max(3, r * 0.18);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.82, r * 0.14);
        ctx.quadraticCurveTo(0, -r * 0.18, r * 0.82, r * 0.14);
        ctx.stroke();
        const flowers: Array<{ x: number; y: number; rad: number; petal: string; center: string }> = [
          { x: -r * 0.62, y: r * 0.04, rad: r * 0.21, petal: '#FB7185', center: '#FEF08A' },
          { x: -r * 0.3, y: -r * 0.04, rad: r * 0.16, petal: '#38BDF8', center: '#FFFFFF' },
          { x: 0, y: -r * 0.08, rad: r * 0.24, petal: '#FACC15', center: '#F97316' },
          { x: r * 0.3, y: -r * 0.04, rad: r * 0.16, petal: '#F472B6', center: '#FEF08A' },
          { x: r * 0.62, y: r * 0.04, rad: r * 0.21, petal: '#C084FC', center: '#FEF08A' },
        ];
        for (const f of flowers) {
          ctx.fillStyle = f.petal;
          ctx.beginPath();
          ctx.arc(f.x, f.y, Math.max(2.4, f.rad), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = f.center;
          ctx.beginPath();
          ctx.arc(f.x, f.y, Math.max(1.2, f.rad * 0.38), 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'pharaoh_nemes': {
        ctx.fillStyle = '#F6C915';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.94, r * 0.64);
        ctx.lineTo(-r * 0.72, -r * 0.34);
        ctx.quadraticCurveTo(0, -r * 0.62, r * 0.72, -r * 0.34);
        ctx.lineTo(r * 0.94, r * 0.64);
        ctx.lineTo(r * 0.64, r * 0.64);
        ctx.lineTo(r * 0.58, r * 0.12);
        ctx.quadraticCurveTo(0, -r * 0.04, -r * 0.58, r * 0.12);
        ctx.lineTo(-r * 0.64, r * 0.64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Royal lapis stripes
        ctx.strokeStyle = '#1D4ED8';
        ctx.lineWidth = Math.max(1.6, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(-r * 0.66, -r * 0.12);
        ctx.lineTo(r * 0.66, -r * 0.12);
        ctx.moveTo(-r * 0.76, r * 0.14);
        ctx.lineTo(-r * 0.58, r * 0.14);
        ctx.moveTo(r * 0.58, r * 0.14);
        ctx.lineTo(r * 0.76, r * 0.14);
        ctx.moveTo(-r * 0.84, r * 0.38);
        ctx.lineTo(-r * 0.62, r * 0.38);
        ctx.moveTo(r * 0.62, r * 0.38);
        ctx.lineTo(r * 0.84, r * 0.38);
        ctx.stroke();
        // Cobra uraeus crest
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.12);
        ctx.lineTo(-r * 0.13, -r * 0.48);
        ctx.quadraticCurveTo(0, -r * 0.64, r * 0.13, -r * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, -r * 0.42, Math.max(1.4, r * 0.06), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'unicorn_horn': {
        const t = this.elapsedTime;
        // Pastel unicorn ears
        ctx.fillStyle = '#FDF2F8';
        ctx.strokeStyle = '#F472B6';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.72, r * 0.3);
        ctx.lineTo(-r * 0.84, -r * 0.36);
        ctx.lineTo(-r * 0.24, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.72, r * 0.3);
        ctx.lineTo(r * 0.84, -r * 0.36);
        ctx.lineTo(r * 0.24, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Pastel mane tufts
        const tufts: Array<[number, number, number, string]> = [
          [-r * 0.34, r * 0.08, r * 0.22, '#A78BFA'],
          [r * 0.34, r * 0.08, r * 0.22, '#67E8F9'],
          [0, r * 0.12, r * 0.24, '#F472B6'],
        ];
        for (const [tx, ty, tr, col] of tufts) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(tx, ty, tr, 0, Math.PI * 2);
          ctx.fill();
        }
        // Golden spiral horn
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.24, r * 0.06);
        ctx.lineTo(0, -r * 0.96);
        ctx.lineTo(r * 0.24, r * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = Math.max(1.2, r * 0.07);
        ctx.beginPath();
        ctx.moveTo(-r * 0.18, -r * 0.16);
        ctx.lineTo(r * 0.17, -r * 0.28);
        ctx.moveTo(-r * 0.13, -r * 0.42);
        ctx.lineTo(r * 0.12, -r * 0.52);
        ctx.moveTo(-r * 0.07, -r * 0.66);
        ctx.lineTo(r * 0.07, -r * 0.73);
        ctx.stroke();
        // Twinkling magic sparkles
        const s1 = 0.5 + 0.5 * Math.sin(t * 5.2);
        const s2 = 0.5 + 0.5 * Math.cos(t * 4.4);
        ctx.fillStyle = `rgba(103, 232, 249, ${(0.35 + s1 * 0.65).toFixed(3)})`;
        this.drawStarPath(ctx, -r * 0.52, -r * 0.54, 4, r * (0.14 + s1 * 0.1), r * 0.05);
        ctx.fill();
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.35 + s2 * 0.65).toFixed(3)})`;
        this.drawStarPath(ctx, r * 0.54, -r * 0.64, 4, r * (0.12 + s2 * 0.1), r * 0.045);
        ctx.fill();
        break;
      }

      case 'devil_set': {
        const sway = Math.sin(this.elapsedTime * 5.2) * 0.24;
        // Swishing crimson devil tail curving out from lower-right
        ctx.save();
        ctx.translate(r * 0.72, r * 1.56);
        ctx.rotate(sway);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = Math.max(2.6, r * 0.15);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.62, r * 0.12, r * 0.64, -r * 0.42);
        ctx.quadraticCurveTo(r * 0.65, -r * 0.72, r * 0.36, -r * 0.68);
        ctx.stroke();
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(r * 0.14, -r * 0.76);
        ctx.lineTo(r * 0.54, -r * 0.88);
        ctx.lineTo(r * 0.42, -r * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        // Curved crimson horns on top
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, r * 0.2);
        ctx.quadraticCurveTo(-r * 1.05, -r * 0.24, -r * 0.64, -r * 0.72);
        ctx.quadraticCurveTo(-r * 0.52, -r * 0.24, -r * 0.24, r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.62, r * 0.2);
        ctx.quadraticCurveTo(r * 1.05, -r * 0.24, r * 0.64, -r * 0.72);
        ctx.quadraticCurveTo(r * 0.52, -r * 0.24, r * 0.24, r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'flaming_crown': {
        const t = this.elapsedTime;
        const pulse = 1 + Math.sin(t * 11) * 0.14;
        const sway = Math.sin(t * 8.5) * r * 0.08;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, 0);
        ctx.quadraticCurveTo(-r * 0.74, -r * 0.64 * pulse, -r * 0.34, -r * 0.42);
        ctx.quadraticCurveTo(sway, -r * 1.06 * pulse, r * 0.34, -r * 0.42);
        ctx.quadraticCurveTo(r * 0.74, -r * 0.64 * pulse, r * 0.62, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, 0);
        ctx.quadraticCurveTo(-r * 0.38, -r * 0.46 * pulse, -r * 0.16, -r * 0.3);
        ctx.quadraticCurveTo(sway * 0.6, -r * 0.82 * pulse, r * 0.16, -r * 0.3);
        ctx.quadraticCurveTo(r * 0.38, -r * 0.46 * pulse, r * 0.4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = Math.max(1.2, r * 0.06);
        ctx.beginPath();
        ctx.moveTo(-r * 0.56, r * 0.12);
        ctx.lineTo(-r * 0.64, -r * 0.44);
        ctx.lineTo(-r * 0.22, -r * 0.16);
        ctx.lineTo(0, -r * 0.56);
        ctx.lineTo(r * 0.22, -r * 0.16);
        ctx.lineTo(r * 0.64, -r * 0.44);
        ctx.lineTo(r * 0.56, r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, -r * 0.12, Math.max(2, r * 0.1), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'angel_wings': {
        const t = this.elapsedTime;
        const bob = Math.sin(t * 3.8) * r * 0.09;
        const flap = Math.sin(t * 5.2) * 0.24;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.34 + bob, r * 0.64, r * 0.18, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.translate(dir * r * 0.88, r * 0.96);
          ctx.rotate(dir * flap);
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.12);
          ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.68, dir * r * 0.58, -r * 0.98);
          ctx.quadraticCurveTo(dir * r * 0.28, -r * 0.74, dir * r * 0.1, -r * 0.44);
          ctx.quadraticCurveTo(dir * r * 0.64, -r * 0.36, dir * r * 0.44, -r * 0.02);
          ctx.quadraticCurveTo(dir * r * 0.2, -r * 0.06, 0, r * 0.14);
          ctx.quadraticCurveTo(dir * r * 0.42, r * 0.18, dir * r * 0.24, r * 0.4);
          ctx.quadraticCurveTo(dir * r * 0.06, r * 0.32, 0, r * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        break;
      }

      case 'ufo_beam': {
        const t = this.elapsedTime;
        const hover = Math.sin(t * 4) * r * 0.1;
        const beamAlpha = 0.18 + 0.14 * Math.sin(t * 6);
        ctx.fillStyle = `rgba(52, 211, 153, ${beamAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.24 + hover);
        ctx.lineTo(r * 0.36, -r * 0.24 + hover);
        ctx.lineTo(r * 0.78, r * 0.96);
        ctx.lineTo(-r * 0.78, r * 0.96);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#67E8F9';
        ctx.strokeStyle = '#0E7490';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, -r * 0.34 + hover, r * 0.38, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94A3B8';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.28 + hover, r * 0.76, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const lights = ['#34D399', '#FDE047', '#F472B6'];
        for (let i = 0; i < 3; i++) {
          const lx = (i - 1) * r * 0.44;
          const ly = -r * 0.26 + (i === 1 ? r * 0.05 : 0) + hover;
          ctx.fillStyle = lights[i];
          ctx.globalAlpha = 0.45 + 0.55 * Math.sin(t * 8 + i * 2.1);
          ctx.beginPath();
          ctx.arc(lx, ly, Math.max(1.8, r * 0.08), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'orbiting_stars': {
        const t = this.elapsedTime;
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.24, r * 0.94, r * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();
        const colors = ['#FDE047', '#38BDF8', '#F472B6'];
        for (let i = 0; i < 3; i++) {
          const ang = t * 3.1 + (i * Math.PI * 2) / 3;
          const sx = Math.cos(ang) * r * 0.94;
          const sy = -r * 0.24 + Math.sin(ang) * r * 0.26;
          const depth = 0.72 + 0.35 * ((Math.sin(ang) + 1) * 0.5);
          ctx.fillStyle = colors[i];
          this.drawStarPath(ctx, sx, sy, 4, r * 0.2 * depth, r * 0.08 * depth);
          ctx.fill();
        }
        break;
      }

      case 'thunder_cloud': {
        const t = this.elapsedTime;
        const bob = Math.sin(t * 3.6) * r * 0.08;
        const flash = Math.sin(t * 7.5) > 0.25 ? 1 : 0.18;
        ctx.fillStyle = `rgba(250, 204, 21, ${flash})`;
        ctx.beginPath();
        ctx.moveTo(r * 0.06, -r * 0.1 + bob);
        ctx.lineTo(-r * 0.22, r * 0.32 + bob);
        ctx.lineTo(0, r * 0.32 + bob);
        ctx.lineTo(-r * 0.14, r * 0.68 + bob);
        ctx.lineTo(r * 0.26, r * 0.18 + bob);
        ctx.lineTo(r * 0.04, r * 0.18 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(-r * 0.42, -r * 0.26 + bob, r * 0.28, 0, Math.PI * 2);
        ctx.arc(0, -r * 0.42 + bob, r * 0.36, 0, Math.PI * 2);
        ctx.arc(r * 0.42, -r * 0.24 + bob, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillRect(-r * 0.46, -r * 0.26 + bob, r * 0.92, r * 0.24);
        break;
      }

      case 'halo_horns': {
        const t = this.elapsedTime;
        const bob = Math.sin(t * 4.0) * r * 0.09;
        const tilt = Math.sin(t * 2.6) * 0.08;
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, r * 0.22);
        ctx.quadraticCurveTo(-r * 1.05, -r * 0.22, -r * 0.64, -r * 0.68);
        ctx.quadraticCurveTo(-r * 0.5, -r * 0.22, -r * 0.22, r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.62, r * 0.22);
        ctx.quadraticCurveTo(r * 1.05, -r * 0.22, r * 0.64, -r * 0.68);
        ctx.quadraticCurveTo(r * 0.5, -r * 0.22, r * 0.22, r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.translate(0, -r * 0.44 + bob);
        ctx.rotate(tilt);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
        ctx.lineWidth = Math.max(4, r * 0.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.62, r * 0.17, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.62, r * 0.17, 0, 0, Math.PI * 2);
        ctx.stroke();
        const sp1 = 0.25 + 0.75 * Math.abs(Math.sin(t * 4.5));
        const sp2 = 0.25 + 0.75 * Math.abs(Math.cos(t * 4.5));
        ctx.fillStyle = `rgba(255, 255, 255, ${sp1.toFixed(2)})`;
        this.drawStarPath(ctx, -r * 0.62, 0, 4, r * 0.14, r * 0.05);
        ctx.fill();
        ctx.fillStyle = `rgba(253, 224, 71, ${sp2.toFixed(2)})`;
        this.drawStarPath(ctx, r * 0.62, 0, 4, r * 0.13, r * 0.05);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'fairy_wings': {
        const t = this.elapsedTime;
        const flap = Math.sin(t * 6.4) * 0.28;
        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.translate(dir * r * 0.86, r * 0.96);
          ctx.rotate(dir * flap);
          ctx.fillStyle = 'rgba(240, 171, 252, 0.78)';
          ctx.strokeStyle = '#E879F9';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.08);
          ctx.quadraticCurveTo(dir * r * 0.82, -r * 0.78, dir * r * 0.64, -r * 1.06);
          ctx.quadraticCurveTo(dir * r * 0.26, -r * 0.94, 0, -r * 0.34);
          ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.3, dir * r * 0.56, r * 0.08);
          ctx.quadraticCurveTo(dir * r * 0.28, r * 0.16, 0, r * 0.04);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(103, 232, 249, 0.76)';
          ctx.strokeStyle = '#A78BFA';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, r * 0.04);
          ctx.quadraticCurveTo(dir * r * 0.58, r * 0.14, dir * r * 0.42, r * 0.5);
          ctx.quadraticCurveTo(dir * r * 0.18, r * 0.54, 0, r * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.04);
          ctx.quadraticCurveTo(dir * r * 0.36, -r * 0.46, dir * r * 0.52, -r * 0.82);
          ctx.stroke();
          ctx.restore();
        }
        const dustColors = ['#FEF08A', '#67E8F9', '#F9A8D4'];
        for (let i = 0; i < 4; i++) {
          const dir = i % 2 === 0 ? -1 : 1;
          const yOff = i < 2 ? r * 0.26 : r * 1.38;
          const dx = dir * r * (1.28 + 0.12 * Math.sin(t * 4 + i));
          const dy = yOff + Math.cos(t * 3.5 + i * 1.7) * r * 0.12;
          const alpha = 0.25 + 0.75 * Math.abs(Math.sin(t * 5.2 + i * 1.5));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = dustColors[i % dustColors.length];
          this.drawStarPath(ctx, dx, dy, 4, Math.max(2, r * 0.13), Math.max(0.8, r * 0.05));
          ctx.fill();
          ctx.restore();
        }
        break;
      }

      case 'bikini': {
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = Math.max(1.4, r * 0.07);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.32, r * 1.24);
        ctx.lineTo(-r * 0.2, r * 0.96);
        ctx.moveTo(r * 0.32, r * 1.24);
        ctx.lineTo(r * 0.2, r * 0.96);
        ctx.moveTo(-r * 0.76, r * 1.48);
        ctx.quadraticCurveTo(0, r * 1.56, r * 0.76, r * 1.48);
        ctx.stroke();
        ctx.fillStyle = '#F43F5E';
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = Math.max(1.1, r * 0.055);
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, r * 1.5);
        ctx.quadraticCurveTo(-r * 0.32, r * 1.08, -r * 0.06, r * 1.5);
        ctx.quadraticCurveTo(-r * 0.32, r * 1.58, -r * 0.6, r * 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.06, r * 1.5);
        ctx.quadraticCurveTo(r * 0.32, r * 1.08, r * 0.6, r * 1.5);
        ctx.quadraticCurveTo(r * 0.32, r * 1.58, r * 0.06, r * 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, r * 1.5, Math.max(1.8, r * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F43F5E';
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = Math.max(1.1, r * 0.055);
        ctx.beginPath();
        ctx.moveTo(-r * 0.52, r * 1.7);
        ctx.quadraticCurveTo(0, r * 1.8, r * 0.52, r * 1.7);
        ctx.lineTo(r * 0.16, r * 1.98);
        ctx.quadraticCurveTo(0, r * 2.02, -r * 0.16, r * 1.98);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'cyber_cat_ears': {
        const t = this.elapsedTime;
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.64, r * 0.14);
        ctx.quadraticCurveTo(0, -r * 0.2, r * 0.64, r * 0.14);
        ctx.stroke();
        for (const dir of [-1, 1]) {
          ctx.fillStyle = 'rgba(8, 145, 178, 0.48)';
          ctx.strokeStyle = '#22D3EE';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(dir * r * 0.64, r * 0.12);
          ctx.lineTo(dir * r * 0.74, -r * 0.64);
          ctx.lineTo(dir * r * 0.18, -r * 0.18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          const bar1H = r * (0.12 + 0.2 * Math.abs(Math.sin(t * 7.2 + (dir < 0 ? 0 : 1.2))));
          const bar2H = r * (0.1 + 0.18 * Math.abs(Math.cos(t * 6.5 + (dir < 0 ? 0.5 : 0))));
          ctx.fillStyle = '#F472B6';
          ctx.fillRect(dir * r * 0.56 - r * 0.05, -r * 0.04 - bar1H, r * 0.1, bar1H);
          ctx.fillStyle = '#67E8F9';
          ctx.fillRect(dir * r * 0.4 - r * 0.05, -r * 0.04 - bar2H, r * 0.1, bar2H);
        }
        break;
      }

      case 'dragon_horns': {
        const t = this.elapsedTime;
        for (const dir of [-1, 1]) {
          ctx.fillStyle = '#1E1B4B';
          ctx.strokeStyle = '#F97316';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dir * r * 0.52, r * 0.2);
          ctx.quadraticCurveTo(dir * r * 1.1, -r * 0.14, dir * r * 0.98, -r * 0.78);
          ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.48, dir * r * 0.64, -r * 0.36);
          ctx.quadraticCurveTo(dir * r * 0.54, -r * 0.58, dir * r * 0.32, r * 0.02);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(dir * r * 0.82, -r * 0.34);
          ctx.lineTo(dir * r * 0.56, -r * 0.2);
          ctx.stroke();
        }
        const emberCols = ['#FDE047', '#FB923C', '#EF4444'];
        for (let i = 0; i < 4; i++) {
          const phase = (t * 1.2 + i * 0.27) % 1;
          const ex = (i - 1.5) * r * 0.52 + Math.sin(t * 5 + i) * r * 0.08;
          const ey = -r * 0.15 - phase * r * 0.72;
          ctx.fillStyle = emberCols[i % emberCols.length];
          ctx.globalAlpha = Math.sin(phase * Math.PI);
          ctx.beginPath();
          ctx.arc(ex, ey, Math.max(1.6, r * 0.09 * (1 - phase * 0.4)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'cosmic_ring': {
        const t = this.elapsedTime;
        ctx.save();
        ctx.translate(0, r);
        ctx.rotate(-0.3);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.38)';
        ctx.lineWidth = Math.max(4, r * 0.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.42, r * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = Math.max(1.8, r * 0.08);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.42, r * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = Math.max(1.1, r * 0.05);
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.22, r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const a1 = t * 2.4;
        const a2 = a1 + Math.PI;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(Math.cos(a1) * r * 1.42, Math.sin(a1) * r * 0.38, Math.max(2.6, r * 0.13), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#67E8F9';
        ctx.beginPath();
        ctx.arc(Math.cos(a2) * r * 1.22, Math.sin(a2) * r * 0.3, Math.max(2.1, r * 0.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'phoenix_crest': {
        const t = this.elapsedTime;
        const pulse = 1 + Math.sin(t * 7.5) * 0.08;
        ctx.save();
        ctx.scale(1, pulse);
        for (const dir of [-1, 1]) {
          ctx.fillStyle = '#DC2626';
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(dir * r * 0.44, r * 0.14);
          ctx.quadraticCurveTo(dir * r * 0.92, -r * 0.38, dir * r * 0.62, -r * 0.88);
          ctx.quadraticCurveTo(dir * r * 0.4, -r * 0.45, dir * r * 0.24, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#F97316';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.32, r * 0.08);
        ctx.quadraticCurveTo(0, -r * 1.08, r * 0.32, r * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, r * 0.04);
        ctx.quadraticCurveTo(0, -r * 0.68, r * 0.16, r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = Math.max(2.4, r * 0.12);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.58, r * 0.12);
        ctx.quadraticCurveTo(0, -r * 0.04, r * 0.58, r * 0.12);
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, r * 0.04, Math.max(2.2, r * 0.11), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      default:
        break;
    }

    ctx.restore();
  }

  private drawWordBubble(ctx: CanvasRenderingContext2D, body: PhysicsBody): void {
    const bubble = body.wordBubble;
    if (!bubble) return;

    const progress = 1 - bubble.timer / bubble.maxTimer;
    const alpha = bubble.timer < 0.35 ? bubble.timer / 0.35 : 1;
    const rise = Math.min(1, progress * 4) * 6;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const word = bubble.word;
    ctx.font = '800 12px "JetBrains Mono", monospace';
    const tw = ctx.measureText(word).width;
    const bw = tw + 14;
    const bh = 21;
    const bx = Math.max(bw / 2 + 10, Math.min(this.width - bw / 2 - 10, body.x));
    const by = Math.max(bh + 8, body.y - body.radius - 16 - rise);

    ctx.fillStyle = '#F6C915';
    this.roundRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 6);
    ctx.fill();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(bx - 4, by + bh / 2 - 1);
    ctx.lineTo(bx + 4, by + bh / 2 - 1);
    ctx.lineTo(bx, by + bh / 2 + 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#12031E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, bx, by + 0.5);
    ctx.restore();
  }

  private drawStarPath(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number
  ): void {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
