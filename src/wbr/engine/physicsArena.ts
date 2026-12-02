import { generateProfilePicture } from '../data/avatarGenerator';
import {
  ElimEffectId,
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
  shape: 'circle' | 'square' | 'confetti' | 'star' | 'spark';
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
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    // Lower DPR on overlay dramatically reduces GPU fillrate & OBS browser-source lag
    this.dpr = this.isOverlay ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public setPhaseState(phase: GamePhase, timeRemaining: number): void {
    this.phase = phase;
    this.timeRemaining = timeRemaining;
    this.isUrgent =
      (phase === 'ACTIVE_WAVE' && timeRemaining <= 3.1 && timeRemaining > 0) ||
      phase === 'LAG_GRACE';
    if (phase !== 'ELIMINATION') {
      this.battleActive = false;
      this.battleUnsafeIds.clear();
      this.battleDestroyedIds.clear();
    }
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

    const baseRadius = this.computeTargetRadius(alivePlayers.length);
    const pad = Math.max(26, baseRadius + 14);

    for (const player of alivePlayers) {
      // Do not respawn bodies already destroyed during the current battle sequence
      if (this.battleActive && this.battleDestroyedIds.has(player.id)) {
        continue;
      }
      const existing = this.bodies.get(player.id);
      if (existing) {
        existing.player = player;
        existing.targetRadius = baseRadius;
      } else {
        // Spawn organically near center/upper arena with gentle velocity
        const spawnX = pad + Math.random() * Math.max(20, this.width - pad * 2);
        const spawnY = pad + Math.random() * Math.max(20, this.height - pad * 2);
        const angle = Math.random() * Math.PI * 2;
        const speed = 28 + Math.random() * 44;

        this.bodies.set(player.id, {
          id: player.id,
          x: spawnX,
          y: spawnY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: baseRadius * 0.25,
          targetRadius: baseRadius,
          scale: 0.2,
          shakeTimer: 0,
          safePopTimer: 0,
          trail: [],
          trailTick: 0,
          player,
        });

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

    // Bounce avatar upward enthusiastically!
    body.vy = -170 - Math.random() * 60;
    body.vx += (Math.random() - 0.5) * 90;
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
    // Keep overlay bursts lightweight so rapid wave eliminations never drop frames
    if (this.isOverlay) {
      this.spawnSimpleSparks(x, y, playerColor, 6);
      this.shockwaves.push({
        x,
        y,
        radius: radius * 0.6,
        maxRadius: radius * 2.5,
        color: '#FF2A6D',
        lineWidth: 2.5,
        life: 0.32,
        maxLife: 0.32,
      });
      return;
    }

    switch (effect) {
      case 'party_confetti': {
        this.spawnConfettiCannon(x, y, 12);
        this.shockwaves.push({
          x,
          y,
          radius: radius * 0.5,
          maxRadius: radius * 2.8,
          color: '#FFD166',
          lineWidth: 2.5,
          life: 0.38,
          maxLife: 0.38,
        });
        break;
      }

      case 'pixel_shatter': {
        const colors = ['#F6C915', '#38BDF8', playerColor, '#FFFFFF'];
        for (let i = 0; i < 22; i++) {
          const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.25;
          const speed = 90 + Math.random() * 190;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 5 + Math.random() * 4,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.65 + Math.random() * 0.35,
            maxLife: 1.0,
            shape: 'square',
            rotation: 0,
            vRot: (Math.random() - 0.5) * 8,
            gravity: 210,
          });
        }
        this.shockwaves.push({
          x,
          y,
          radius: radius * 0.6,
          maxRadius: radius * 2.9,
          color: '#F6C915',
          lineWidth: 3,
          life: 0.35,
          maxLife: 0.35,
        });
        break;
      }

      case 'lightning_bolt': {
        for (let b = 0; b < 5; b++) {
          const angle = (Math.PI * 2 * b) / 5 + Math.random() * 0.5;
          const pts: Array<{ x: number; y: number }> = [{ x, y }];
          let cx = x;
          let cy = y;
          for (let seg = 1; seg <= 4; seg++) {
            const dist = seg * (radius * 0.95);
            const jitter = (Math.random() - 0.5) * 22;
            cx = x + Math.cos(angle) * dist + Math.cos(angle + Math.PI / 2) * jitter;
            cy = y + Math.sin(angle) * dist + Math.sin(angle + Math.PI / 2) * jitter;
            pts.push({ x: cx, y: cy });
          }
          this.lightningBolts.push({
            points: pts,
            color: b % 2 === 0 ? '#38BDF8' : '#FFFFFF',
            life: 0.32,
            maxLife: 0.32,
          });
        }
        this.spawnSimpleSparks(x, y, '#38BDF8', 18);
        this.shockwaves.push({
          x,
          y,
          radius: radius * 0.4,
          maxRadius: radius * 3.5,
          color: '#38BDF8',
          lineWidth: 3.5,
          life: 0.36,
          maxLife: 0.36,
        });
        break;
      }

      case 'void_implosion': {
        this.shockwaves.push({
          x,
          y,
          radius: radius * 3.4,
          maxRadius: 4,
          color: '#A78BFA',
          lineWidth: 4,
          life: 0.32,
          maxLife: 0.32,
          implode: true,
        });
        this.shockwaves.push({
          x,
          y,
          radius: radius * 0.3,
          maxRadius: radius * 3.2,
          color: '#FF2A6D',
          lineWidth: 2.5,
          life: 0.48,
          maxLife: 0.48,
        });
        for (let i = 0; i < 20; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 70 + Math.random() * 170;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 3.5 + Math.random() * 3.5,
            color: i % 2 === 0 ? '#A78BFA' : '#1E1B4B',
            alpha: 1,
            life: 0.65 + Math.random() * 0.3,
            maxLife: 0.95,
            shape: 'circle',
            rotation: 0,
            vRot: 0,
            gravity: 20,
          });
        }
        break;
      }

      case 'plasma_supernova': {
        [1, 1.6, 2.3].forEach((mult, idx) => {
          this.shockwaves.push({
            x,
            y,
            radius: radius * 0.4,
            maxRadius: radius * 2.2 * mult,
            color: idx === 0 ? '#FFFFFF' : idx === 1 ? '#FFD166' : '#FF2A6D',
            lineWidth: 4 - idx,
            life: 0.38 + idx * 0.12,
            maxLife: 0.38 + idx * 0.12,
          });
        });
        for (let i = 0; i < 24; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 100 + Math.random() * 220;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 4 + Math.random() * 3.5,
            color: i % 2 === 0 ? '#FFD166' : '#FFF7ED',
            alpha: 1,
            life: 0.7 + Math.random() * 0.35,
            maxLife: 1.05,
            shape: 'star',
            rotation: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 10,
            gravity: 60,
          });
        }
        break;
      }

      case 'classic_sparks':
      default: {
        const colors = ['#FF2A6D', '#FFD166', '#FF6B35', playerColor];
        for (let i = 0; i < 20; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 80 + Math.random() * 210;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 3 + Math.random() * 3.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0.55 + Math.random() * 0.4,
            maxLife: 0.95,
            shape: i % 3 === 0 ? 'confetti' : 'spark',
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 12,
            gravity: 190,
          });
        }
        this.shockwaves.push({
          x,
          y,
          radius: radius * 0.6,
          maxRadius: radius * 3.0,
          color: '#FF2A6D',
          lineWidth: 3.5,
          life: 0.38,
          maxLife: 0.38,
        });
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
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Stadium wall collisions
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

        // Update cosmetic trail points
        if (b.player.loadout.trail !== 'none') {
          b.trailTick += dt;
          if (b.trailTick >= 0.032) {
            b.trailTick = 0;
            b.trail.push({ x: b.x, y: b.y, age: 0 });
            if (b.trail.length > 10) b.trail.shift();
          }
          for (let t = b.trail.length - 1; t >= 0; t--) {
            b.trail[t].age += dt;
            if (b.trail[t].age > 0.36) {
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
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius + (isBattleMode ? 3 : 5);
          const distSq = dx * dx + dy * dy;

          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.01;
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.5;

            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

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

    // Draw Victory Spotlight Rays behind champion (host only to keep overlay ultra-smooth)
    if (!this.isOverlay && this.phase === 'VICTORY' && this.bodies.size === 1) {
      this.drawVictorySpotlight(ctx);
    }

    // Draw shockwaves
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(1, s.radius), 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = s.lineWidth * alpha;
      ctx.stroke();
      ctx.restore();
    }

    // Draw avatar trails first (skipped in overlay mode to eliminate frame drops)
    const bodyArray = Array.from(this.bodies.values());
    if (!this.isOverlay) {
      for (const b of bodyArray) {
        if (b.player.loadout.trail !== 'none' && b.trail.length > 1) {
          this.drawAvatarTrail(ctx, b, b.player.loadout.trail);
        }
      }
    }

    // Draw avatars (unsafe first, safe on top so word bubbles stand out)
    bodyArray.sort((a, b) => Number(a.player.safe) - Number(b.player.safe));
    for (const b of bodyArray) {
      this.drawAvatar(ctx, b);
    }

    // Draw word bubbles on very top layer so they are never occluded by neighbors
    for (const b of bodyArray) {
      if (b.wordBubble) {
        this.drawWordBubble(ctx, b);
      }
    }

    // Draw lightning bolts (crisp stroke without expensive shadowBlur)
    for (const bolt of this.lightningBolts) {
      const alpha = bolt.life / bolt.maxLife;
      ctx.save();
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Draw particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'confetti') {
        ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      } else if (p.shape === 'square') {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      } else if (p.shape === 'star') {
        this.drawStarPath(ctx, 0, 0, 4, p.size, p.size * 0.42);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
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

    // Subtle dark stadium pit fill
    const bgGrad = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      10,
      this.width / 2,
      this.height / 2,
      Math.max(w, h) * 0.68
    );
    bgGrad.addColorStop(0, '#25083B');
    bgGrad.addColorStop(1, '#0A0E19');

    ctx.save();
    this.roundRect(ctx, pad, pad, w, h, cornerRadius);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Subtle concentric arena rings on floor
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    const cx = this.width / 2;
    const cy = this.height / 2;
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

    ctx.save();
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const ratio = (i + 1) / pts.length;
      const alpha = ratio * 0.55;

      if (trailId === 'neon_comet') {
        ctx.fillStyle = `rgba(246, 201, 21, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, body.radius * 0.55 * ratio, 0, Math.PI * 2);
        ctx.fill();
      } else if (trailId === 'blaze_fire') {
        const color =
          ratio > 0.6 ? `rgba(255, 209, 102, ${alpha})` : `rgba(255, 42, 109, ${alpha})`;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(
          pt.x + (Math.random() - 0.5) * 3,
          pt.y + (Math.random() - 0.5) * 3,
          body.radius * 0.52 * ratio,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else if (trailId === 'prism_ribbon') {
        const hue = (this.elapsedTime * 220 + i * 32) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 64%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, body.radius * 0.52 * ratio, 0, Math.PI * 2);
        ctx.fill();
      } else if (trailId === 'glitch_pixels') {
        ctx.fillStyle = i % 2 === 0 ? `rgba(56, 189, 248, ${alpha})` : `rgba(246, 201, 21, ${alpha})`;
        const sz = Math.max(3, body.radius * 0.45 * ratio);
        ctx.fillRect(pt.x - sz / 2, pt.y - sz / 2, sz, sz);
      } else if (trailId === 'royal_stardust') {
        ctx.fillStyle = `rgba(255, 209, 102, ${alpha + 0.15})`;
        this.drawStarPath(ctx, pt.x, pt.y, 4, body.radius * 0.44 * ratio, body.radius * 0.18 * ratio);
        ctx.fill();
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
    let ringWidth = Math.max(2.2, finalR * 0.14);

    if (this.phase === 'VICTORY') {
      ringColor = '#FFD166';
      ringWidth = 4.5;
    } else if (this.phase === 'LOBBY' || this.phase === 'WAVE_INTRO') {
      ringColor = '#F6C915';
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

    // 3) Hat Cosmetic OR Victory Crown
    if (this.phase === 'VICTORY') {
      const bob = Math.sin(this.elapsedTime * 5) * 4;
      this.drawHat(ctx, 'neon_crown', finalR * 1.15, bob - finalR * 0.08);
    } else if (player.loadout.hat !== 'none') {
      this.drawHat(ctx, player.loadout.hat, finalR, 0);
    }

    // 4) SAFE Checkmark Badge (top right)
    if (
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
    }

    // 5) Crisp Nickname label underneath (no @ prefix)
    if (this.phase !== 'VICTORY') {
      const labelFontSize = finalR < 15 ? 8.5 : finalR < 20 ? 9.5 : 10.5;
      const rawName = player.username.replace(/^@/, '').trim();
      const displayLabel =
        rawName.length > 11 ? `${rawName.slice(0, 10)}…` : rawName;

      ctx.font = `700 ${labelFontSize}px "Plus Jakarta Sans", sans-serif`;
      const tw = ctx.measureText(displayLabel).width;
      const pillW = tw + 8;
      const pillH = labelFontSize + 4;
      const ly = finalR + pillH * 0.5 + 3;

      ctx.fillStyle = 'rgba(24, 4, 36, 0.85)';
      this.roundRect(ctx, -pillW / 2, ly - pillH / 2, pillW, pillH, 4);
      ctx.fill();

      ctx.fillStyle = player.safe ? '#F6C915' : '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayLabel, 0, ly + 0.5);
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
