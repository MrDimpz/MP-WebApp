import * as CANNON from 'cannon-es';
import type { LevelConfig, ObstacleConfig } from './levels';

export const TILE_WIDTH = 0.94;
export const TILE_HEIGHT = 0.34;
export const TILE_DEPTH = 0.94;
export const PLINTH_TOP_Y = 0.0;

// Collision filter groups
const GROUP_WORLD = 1;
const GROUP_TILE = 2;
const GROUP_OBSTACLE = 4;

export interface PhysicsTileBody {
  id: string;
  letter: string;
  layer: number;
  body: CANNON.Body;
  docked: boolean;
  cleared: boolean;
  /** Target position when docked in word tray or during exploded strata view */
  kinematicTarget: CANNON.Vec3;
  /** Resting Y captured before layer explosion */
  preExplodeY: number;
}

export interface PhysicsObstacleBody {
  config: ObstacleConfig;
  body: CANNON.Body;
  currentAngle: number;
  isDynamicBlocker: boolean;
}

export interface PhysicsCallbacks {
  onImpact: (impactSpeed: number, isHeavy: boolean) => void;
}

export class StrataPhysicsWorld {
  public readonly world: CANNON.World;
  public readonly tiles = new Map<string, PhysicsTileBody>();
  public readonly obstacles: PhysicsObstacleBody[] = [];

  private readonly tileMat: CANNON.Material;
  private readonly plinthMat: CANNON.Material;
  private readonly obstacleMat: CANNON.Material;
  private readonly blockerMat: CANNON.Material;

  private readonly staticBodies: CANNON.Body[] = [];
  private turntableObstacle: PhysicsObstacleBody | null = null;

  private draggedBody: CANNON.Body | null = null;
  private dragTarget = new CANNON.Vec3();
  private lastDragTarget = new CANNON.Vec3();
  private dragReleaseVel = new CANNON.Vec3();

  private elapsed = 0;
  private exploded = false;
  private readonly callbacks: PhysicsCallbacks;

  // Pre-allocated scratch vectors for zero-GC step loop
  private readonly _v1 = new CANNON.Vec3();
  private readonly _v2 = new CANNON.Vec3();
  private readonly _euler = new CANNON.Vec3();

  constructor(callbacks: PhysicsCallbacks) {
    this.callbacks = callbacks;

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -19.5, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    const solver = new CANNON.GSSolver();
    solver.iterations = 10;
    solver.tolerance = 0.001;
    this.world.solver = solver;

    this.tileMat = new CANNON.Material('tile');
    this.plinthMat = new CANNON.Material('plinth');
    this.obstacleMat = new CANNON.Material('obstacle');
    this.blockerMat = new CANNON.Material('blocker');

    // Calibrated tactile contact materials
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.tileMat, this.tileMat, {
        friction: 0.42,
        restitution: 0.2,
        contactEquationStiffness: 1e7,
        contactEquationRelaxation: 3,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.tileMat, this.plinthMat, {
        friction: 0.72,
        restitution: 0.16,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.tileMat, this.obstacleMat, {
        friction: 0.3,
        restitution: 0.42,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.blockerMat, this.tileMat, {
        friction: 0.5,
        restitution: 0.14,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.blockerMat, this.plinthMat, {
        friction: 0.65,
        restitution: 0.12,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.blockerMat, this.obstacleMat, {
        friction: 0.35,
        restitution: 0.35,
      })
    );

    this.buildArenaBounds();
  }

  private buildArenaBounds(): void {
    // Outer workshop tabletop floor slightly below plinth top so fallen tiles stay playable
    const tableBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.plinthMat,
      collisionFilterGroup: GROUP_WORLD,
      collisionFilterMask: GROUP_TILE | GROUP_OBSTACLE,
    });
    tableBody.addShape(
      new CANNON.Box(new CANNON.Vec3(12, 0.5, 12)),
      new CANNON.Vec3(0, -0.78, 0)
    );
    this.world.addBody(tableBody);
    this.staticBodies.push(tableBody);

    // Subtle invisible containment walls around the playable tabletop so tiles never get lost offscreen
    const wallSpecs: Array<{ pos: [number, number, number]; half: [number, number, number] }> = [
      { pos: [-4.15, 1.5, -0.5], half: [0.3, 3.0, 4.4] },
      { pos: [4.15, 1.5, -0.5], half: [0.3, 3.0, 4.4] },
      { pos: [0, 1.5, -3.75], half: [4.5, 3.0, 0.3] },
      { pos: [0, 1.5, 2.05], half: [4.5, 3.0, 0.3] },
    ];
    for (const w of wallSpecs) {
      const wall = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: this.obstacleMat,
        collisionFilterGroup: GROUP_WORLD,
        collisionFilterMask: GROUP_TILE | GROUP_OBSTACLE,
      });
      wall.position.set(w.pos[0], w.pos[1], w.pos[2]);
      wall.addShape(new CANNON.Box(new CANNON.Vec3(w.half[0], w.half[1], w.half[2])));
      this.world.addBody(wall);
      this.staticBodies.push(wall);
    }
  }

  public loadLevel(level: LevelConfig): void {
    this.clearLevelBodies();
    this.elapsed = 0;
    this.exploded = false;
    this.draggedBody = null;
    this.turntableObstacle = null;

    const hasTurntable = level.obstacles.some((o) => o.kind === 'rotating-platform');

    // Add static plinth slab if level doesn't use a rotating turntable
    if (!hasTurntable) {
      const plinth = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: this.plinthMat,
        collisionFilterGroup: GROUP_WORLD,
        collisionFilterMask: GROUP_TILE | GROUP_OBSTACLE,
      });
      plinth.position.set(0, -0.15, -0.65);
      plinth.addShape(new CANNON.Box(new CANNON.Vec3(3.35, 0.15, 2.35)));
      this.world.addBody(plinth);
      this.obstacles.push({
        config: { id: 'static-plinth', kind: 'rotating-platform', label: 'Static Plinth', speed: 0 },
        body: plinth,
        currentAngle: 0,
        isDynamicBlocker: false,
      });
    }

    // Build level-specific obstacles (rotating turntable, sliding blockers, sweeper arms, heavy blocks)
    for (const obs of level.obstacles) {
      if (obs.kind === 'rotating-platform') {
        const radius = obs.radius ?? 3.1;
        const pos = obs.position ?? [0, -0.15, -0.65];
        const body = new CANNON.Body({
          type: CANNON.Body.KINEMATIC,
          material: this.plinthMat,
          collisionFilterGroup: GROUP_WORLD,
          collisionFilterMask: GROUP_TILE | GROUP_OBSTACLE,
        });
        body.position.set(pos[0], pos[1], pos[2]);
        body.addShape(new CANNON.Cylinder(radius, radius + 0.08, 0.3, 24));
        body.angularVelocity.set(0, obs.speed ?? 0.3, 0);
        this.world.addBody(body);

        const entry: PhysicsObstacleBody = {
          config: obs,
          body,
          currentAngle: 0,
          isDynamicBlocker: false,
        };
        this.obstacles.push(entry);
        this.turntableObstacle = entry;
      } else if (obs.kind === 'sliding-blocker') {
        const pos = obs.position ?? [0, 0.34, 0.6];
        const sz = obs.size ?? [1.5, 0.48, 0.34];
        const body = new CANNON.Body({
          type: CANNON.Body.KINEMATIC,
          material: this.obstacleMat,
          collisionFilterGroup: GROUP_OBSTACLE,
          collisionFilterMask: GROUP_TILE | GROUP_OBSTACLE,
        });
        body.position.set(pos[0], pos[1], pos[2]);
        body.addShape(new CANNON.Box(new CANNON.Vec3(sz[0] / 2, sz[1] / 2, sz[2] / 2)));
        this.world.addBody(body);
        this.obstacles.push({
          config: obs,
          body,
          currentAngle: 0,
          isDynamicBlocker: false,
        });
      } else if (obs.kind === 'sweeper-arm') {
        const pos = obs.position ?? [0, 0.95, -0.65];
        const sz = obs.size ?? [2.8, 0.28, 0.26];
        const body = new CANNON.Body({
          type: CANNON.Body.KINEMATIC,
          material: this.obstacleMat,
          collisionFilterGroup: GROUP_OBSTACLE,
          collisionFilterMask: GROUP_TILE | GROUP_OBSTACLE,
        });
        body.position.set(pos[0], pos[1], pos[2]);
        // Offset arm slightly so it sweeps from center outward across one half-diameter
        body.addShape(
          new CANNON.Box(new CANNON.Vec3(sz[0] / 2, sz[1] / 2, sz[2] / 2)),
          new CANNON.Vec3(sz[0] * 0.45, 0, 0)
        );
        body.angularVelocity.set(0, obs.speed ?? 0.55, 0);
        this.world.addBody(body);
        this.obstacles.push({
          config: obs,
          body,
          currentAngle: 0,
          isDynamicBlocker: false,
        });
      } else if (obs.kind === 'heavy-blocker') {
        const pos = obs.position ?? [0, 1.5, -0.65];
        const sz = obs.size ?? [0.92, 0.56, 0.92];
        const body = new CANNON.Body({
          mass: 2.4,
          material: this.blockerMat,
          linearDamping: 0.24,
          angularDamping: 0.35,
          sleepSpeedLimit: 0.14,
          sleepTimeLimit: 0.65,
          collisionFilterGroup: GROUP_OBSTACLE,
          collisionFilterMask: GROUP_WORLD | GROUP_TILE | GROUP_OBSTACLE,
        });
        body.position.set(pos[0], pos[1], pos[2]);
        body.addShape(new CANNON.Box(new CANNON.Vec3(sz[0] / 2, sz[1] / 2, sz[2] / 2)));
        body.addEventListener('collide', (ev: { contact: CANNON.ContactEquation }) => {
          const impact = Math.abs(ev.contact.getImpactVelocityAlongNormal());
          if (impact > 1.3) {
            this.callbacks.onImpact(impact, true);
          }
        });
        this.world.addBody(body);
        this.obstacles.push({
          config: obs,
          body,
          currentAngle: 0,
          isDynamicBlocker: true,
        });
      }
    }

    // Spawn 3D letter tile rigid bodies with crisp layered vertical drop-in
    const halfExtents = new CANNON.Vec3(TILE_WIDTH / 2, TILE_HEIGHT / 2, TILE_DEPTH / 2);
    level.tiles.forEach((spec, index) => {
      const id = `tile_${level.id}_${index}`;
      const startY = PLINTH_TOP_Y + TILE_HEIGHT / 2 + spec.layer * (TILE_HEIGHT + 0.04) + 0.18 + spec.layer * 0.12;
      const body = new CANNON.Body({
        mass: 1.0,
        material: this.tileMat,
        linearDamping: 0.22,
        angularDamping: 0.36,
        sleepSpeedLimit: 0.12,
        sleepTimeLimit: 0.55,
        collisionFilterGroup: GROUP_TILE,
        collisionFilterMask: GROUP_WORLD | GROUP_TILE | GROUP_OBSTACLE,
      });
      body.addShape(new CANNON.Box(halfExtents));
      body.position.set(spec.x, startY, spec.z);
      if (spec.rotY) {
        body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), spec.rotY);
      }

      body.addEventListener('collide', (ev: { contact: CANNON.ContactEquation }) => {
        const impact = Math.abs(ev.contact.getImpactVelocityAlongNormal());
        if (impact > 1.25) {
          this.callbacks.onImpact(impact, false);
        }
      });

      this.world.addBody(body);
      this.tiles.set(id, {
        id,
        letter: spec.letter.toUpperCase(),
        layer: spec.layer,
        body,
        docked: false,
        cleared: false,
        kinematicTarget: new CANNON.Vec3(spec.x, startY, spec.z),
        preExplodeY: startY,
      });
    });
  }

  public clearLevelBodies(): void {
    for (const tile of this.tiles.values()) {
      this.world.removeBody(tile.body);
    }
    this.tiles.clear();

    for (const obs of this.obstacles) {
      this.world.removeBody(obs.body);
    }
    this.obstacles.length = 0;
  }

  /** Begin tactile 3D physics drag on a tile or heavy blocker */
  public startDrag(body: CANNON.Body, worldPoint: CANNON.Vec3): void {
    this.draggedBody = body;
    body.wakeUp();
    this.dragTarget.copy(worldPoint);
    this.lastDragTarget.copy(worldPoint);
    this.dragReleaseVel.set(0, 0, 0);
  }

  /** Update 3D physics drag target point while pointer moves */
  public updateDrag(worldPoint: CANNON.Vec3, dt: number): void {
    if (!this.draggedBody) return;
    this.draggedBody.wakeUp();
    const safeDt = Math.max(dt, 0.008);
    this.dragReleaseVel.set(
      (worldPoint.x - this.lastDragTarget.x) / safeDt,
      (worldPoint.y - this.lastDragTarget.y) / safeDt,
      (worldPoint.z - this.lastDragTarget.z) / safeDt
    );
    this.lastDragTarget.copy(worldPoint);
    this.dragTarget.copy(worldPoint);
  }

  /** Release dragged rigid body with natural flick momentum */
  public endDrag(): void {
    if (!this.draggedBody) return;
    const maxFlick = 9.5;
    const vx = Math.max(-maxFlick, Math.min(maxFlick, this.dragReleaseVel.x * 0.42));
    const vy = Math.max(-2, Math.min(4.5, this.dragReleaseVel.y * 0.25 + 0.8));
    const vz = Math.max(-maxFlick, Math.min(maxFlick, this.dragReleaseVel.z * 0.42));
    this.draggedBody.velocity.set(vx, vy, vz);
    this.draggedBody = null;
  }

  /** Lock a letter tile into the 3D magnetic word tray */
  public dockTile(tileId: string, slotPos: CANNON.Vec3): void {
    const t = this.tiles.get(tileId);
    if (!t || t.cleared) return;
    t.docked = true;
    t.kinematicTarget.copy(slotPos);
    if (this.draggedBody === t.body) {
      this.draggedBody = null;
    }
    t.body.type = CANNON.Body.KINEMATIC;
    t.body.mass = 0;
    t.body.updateMassProperties();
    t.body.velocity.set(0, 0, 0);
    t.body.angularVelocity.set(0, 0, 0);
    t.body.collisionFilterMask = 0;
    t.body.wakeUp();

    // Wake nearby tiles so stacks above this tile collapse under gravity!
    this.wakeAllBoardBodies();
  }

  /** Update tray slot target (e.g. when a preceding tile is removed and remaining tiles shift left) */
  public updateDockedSlotTarget(tileId: string, slotPos: CANNON.Vec3): void {
    const t = this.tiles.get(tileId);
    if (!t || !t.docked) return;
    t.kinematicTarget.copy(slotPos);
  }

  /** Release a tile from the word tray back onto the 3D stack with a tactile physics toss */
  public undockTile(tileId: string): void {
    const t = this.tiles.get(tileId);
    if (!t || !t.docked || t.cleared) return;
    t.docked = false;
    t.body.type = CANNON.Body.DYNAMIC;
    t.body.mass = 1.0;
    t.body.updateMassProperties();
    t.body.collisionFilterMask = GROUP_WORLD | GROUP_TILE | GROUP_OBSTACLE;
    // Toss onto center-front area of the plinth so it lands naturally and collides with the stack
    const jitterX = (Math.random() - 0.5) * 2.1;
    const jitterZ = -0.7 + (Math.random() - 0.5) * 1.3;
    t.body.position.set(jitterX, 2.35, jitterZ);
    t.body.velocity.set((Math.random() - 0.5) * 1.4, -1.2, (Math.random() - 0.5) * 1.2);
    t.body.angularVelocity.set((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2);
    t.body.wakeUp();
  }

  /** Permanently clear submitted word tiles from physics world */
  public removeClearedTile(tileId: string): void {
    const t = this.tiles.get(tileId);
    if (!t) return;
    t.cleared = true;
    t.docked = false;
    if (this.draggedBody === t.body) {
      this.draggedBody = null;
    }
    this.world.removeBody(t.body);
    this.wakeAllBoardBodies();
  }

  /** Apply a tactile upward & rotational jostle impulse to rearrange/unstick tiles */
  public applyJostle(): void {
    if (this.exploded) {
      this.setExplodedLayers(false);
    }
    for (const t of this.tiles.values()) {
      if (t.docked || t.cleared) continue;
      t.body.wakeUp();
      const pullToCenterX = -t.body.position.x * 1.15;
      const pullToCenterZ = (-0.65 - t.body.position.z) * 1.15;
      t.body.velocity.set(
        pullToCenterX + (Math.random() - 0.5) * 3.8,
        5.2 + Math.random() * 2.6,
        pullToCenterZ + (Math.random() - 0.5) * 3.8
      );
      t.body.angularVelocity.set(
        (Math.random() - 0.5) * 4.5,
        (Math.random() - 0.5) * 5.0,
        (Math.random() - 0.5) * 4.5
      );
    }
    for (const obs of this.obstacles) {
      if (!obs.isDynamicBlocker) continue;
      obs.body.wakeUp();
      obs.body.velocity.set(
        (Math.random() - 0.5) * 3.2,
        4.2 + Math.random() * 1.4,
        (Math.random() - 0.5) * 3.2
      );
    }
  }

  /** Toggle 3D Exploded Strata View so players can inspect letters buried in lower layers */
  public setExplodedLayers(enabled: boolean): void {
    if (this.exploded === enabled) return;
    this.exploded = enabled;

    for (const t of this.tiles.values()) {
      if (t.docked || t.cleared) continue;
      if (enabled) {
        t.preExplodeY = t.body.position.y;
        t.kinematicTarget.set(
          t.body.position.x,
          PLINTH_TOP_Y + 0.35 + t.layer * 1.25,
          t.body.position.z
        );
        t.body.type = CANNON.Body.KINEMATIC;
        t.body.mass = 0;
        t.body.updateMassProperties();
        t.body.velocity.set(0, 0, 0);
        t.body.angularVelocity.set(0, 0, 0);
      } else {
        t.body.type = CANNON.Body.DYNAMIC;
        t.body.mass = 1.0;
        t.body.updateMassProperties();
        t.body.collisionFilterMask = GROUP_WORLD | GROUP_TILE | GROUP_OBSTACLE;
        t.body.wakeUp();
      }
    }

    for (const obs of this.obstacles) {
      if (!obs.isDynamicBlocker) continue;
      if (enabled) {
        obs.body.type = CANNON.Body.KINEMATIC;
        obs.body.mass = 0;
        obs.body.updateMassProperties();
        obs.body.velocity.set(0, 0, 0);
        obs.body.angularVelocity.set(0, 0, 0);
      } else {
        obs.body.type = CANNON.Body.DYNAMIC;
        obs.body.mass = 2.4;
        obs.body.updateMassProperties();
        obs.body.wakeUp();
      }
    }
  }

  public isExploded(): boolean {
    return this.exploded;
  }

  public wakeAllBoardBodies(): void {
    for (const t of this.tiles.values()) {
      if (!t.docked && !t.cleared) t.body.wakeUp();
    }
    for (const obs of this.obstacles) {
      if (obs.isDynamicBlocker) obs.body.wakeUp();
    }
  }

  /** Advance Cannon.js physics world, kinematic obstacles, turntable rotation, and spring dragging */
  public step(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;

    // 1. Drive kinematic obstacles (rotating platforms, sliding bars, sweeper arms)
    for (const obs of this.obstacles) {
      const cfg = obs.config;
      if (cfg.kind === 'rotating-platform' && cfg.speed) {
        obs.currentAngle += cfg.speed * clampedDt;
        obs.body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), obs.currentAngle);
        obs.body.angularVelocity.set(0, cfg.speed, 0);
      } else if (cfg.kind === 'sliding-blocker') {
        const base = cfg.position ?? [0, 0.34, 0.6];
        const amp = cfg.amplitude ?? 2.2;
        const speed = cfg.speed ?? 1.2;
        const offset = Math.sin(this.elapsed * speed) * amp;
        const vel = Math.cos(this.elapsed * speed) * amp * speed;
        if (cfg.axis === 'z') {
          obs.body.position.set(base[0], base[1], base[2] + offset);
          obs.body.velocity.set(0, 0, vel);
        } else {
          obs.body.position.set(base[0] + offset, base[1], base[2]);
          obs.body.velocity.set(vel, 0, 0);
        }
      } else if (cfg.kind === 'sweeper-arm' && cfg.speed) {
        obs.currentAngle += cfg.speed * clampedDt;
        obs.body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), obs.currentAngle);
        obs.body.angularVelocity.set(0, cfg.speed, 0);
      }
    }

    // 2. Smooth rotational carry for dynamic bodies resting on an active rotating turntable
    if (this.turntableObstacle && !this.exploded) {
      const omega = this.turntableObstacle.config.speed ?? 0;
      if (Math.abs(omega) > 0.001) {
        const cx = this.turntableObstacle.body.position.x;
        const cz = this.turntableObstacle.body.position.z;
        const radius = (this.turntableObstacle.config.radius ?? 3.1) + 0.15;
        const dTheta = omega * clampedDt;
        const cosA = Math.cos(dTheta);
        const sinA = Math.sin(dTheta);

        const carryBody = (b: CANNON.Body) => {
          if (b === this.draggedBody || b.type !== CANNON.Body.DYNAMIC) return;
          const rx = b.position.x - cx;
          const rz = b.position.z - cz;
          if (rx * rx + rz * rz > radius * radius) return;
          if (b.position.y < -0.15 || b.position.y > 2.6) return;
          // Rotate body position gently around turntable axis so stacked towers turn smoothly together
          const nx = rx * cosA + rz * sinA;
          const nz = -rx * sinA + rz * cosA;
          b.position.x = cx + nx;
          b.position.z = cz + nz;
          // Rotate orientation around Y
          const dq = new CANNON.Quaternion();
          dq.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), dTheta);
          dq.mult(b.quaternion, b.quaternion);
          b.quaternion.normalize();
        };

        for (const t of this.tiles.values()) {
          if (!t.docked && !t.cleared) carryBody(t.body);
        }
        for (const obs of this.obstacles) {
          if (obs.isDynamicBlocker) carryBody(obs.body);
        }
      }
    }

    // 3. Apply tactile spring-velocity drag force to actively dragged 3D tile / blocker
    if (this.draggedBody && this.draggedBody.type === CANNON.Body.DYNAMIC) {
      const b = this.draggedBody;
      this._v1.set(
        this.dragTarget.x - b.position.x,
        this.dragTarget.y - b.position.y,
        this.dragTarget.z - b.position.z
      );
      const gain = 18.0;
      const maxSpeed = 16.0;
      const vx = Math.max(-maxSpeed, Math.min(maxSpeed, this._v1.x * gain));
      const vy = Math.max(-maxSpeed, Math.min(maxSpeed, this._v1.y * gain));
      const vz = Math.max(-maxSpeed, Math.min(maxSpeed, this._v1.z * gain));
      b.velocity.set(vx, vy, vz);

      // Gently level out pitch/roll while holding so letter stays clearly readable
      b.quaternion.toEuler(this._euler);
      b.angularVelocity.set(
        -this._euler.x * 8,
        b.angularVelocity.y * 0.85,
        -this._euler.z * 8
      );
    }

    // 4. Smooth exponential damping for docked tray tiles and exploded-view tiles
    const dampAlpha = 1 - Math.exp(-15 * clampedDt);
    for (const t of this.tiles.values()) {
      if (t.cleared) continue;
      if (t.docked || this.exploded) {
        const p = t.body.position;
        p.x += (t.kinematicTarget.x - p.x) * dampAlpha;
        p.y += (t.kinematicTarget.y - p.y) * dampAlpha;
        p.z += (t.kinematicTarget.z - p.z) * dampAlpha;

        // Smoothly level rotation when docked in tray (tilted slightly toward camera) or exploded
        const targetPitch = t.docked ? 0.34 : 0;
        const targetQ = new CANNON.Quaternion();
        targetQ.setFromEuler(targetPitch, 0, 0);
        t.body.quaternion.slerp(targetQ, dampAlpha, t.body.quaternion);
      }
    }

    // 5. Step Cannon.js fixed-timestep physics solver
    this.world.step(1 / 60, clampedDt, 3);

    // 6. Safety floor guard: recover any tile that somehow escaped bounds
    for (const t of this.tiles.values()) {
      if (t.docked || t.cleared || this.exploded) continue;
      if (t.body.position.y < -2.2) {
        t.body.position.set((Math.random() - 0.5) * 2.0, 2.2, -0.65 + (Math.random() - 0.5) * 1.2);
        t.body.velocity.set(0, 0, 0);
        t.body.wakeUp();
      }
    }

    // Unused scratch check keeps strict TS happy
    void this._v2;
  }
}
