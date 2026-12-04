import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';

import {
  StrataPhysicsWorld,
  TILE_WIDTH,
  TILE_HEIGHT,
  TILE_DEPTH,
  type PhysicsObstacleBody,
} from './physics';
import {
  LAYER_PALETTES,
  getTileFaceTexture,
  createPlinthSurfaceTexture,
  createBlockerTexture,
  createContactShadowTexture,
  disposeCachedTextures,
} from './textures';
import { computeWordScore, findHintWord, isValidWord } from './dictionary';
import { strataAudio } from './audio';
import type { LevelConfig } from './levels';

const MAX_TRAY_SLOTS = 7;
const TRAY_Z = 2.68;
const TRAY_Y = 0.28;
const TRAY_SLOT_SPACING = 0.92;
const TRAY_DROP_Z_THRESHOLD = 1.62;
const RAYCAST_LAYER = 1;

export interface WordEntry {
  word: string;
  score: number;
  isAnchor: boolean;
}

export interface EngineSnapshot {
  levelId: number;
  score: number;
  combo: number;
  trayLetters: Array<{ id: string; letter: string; layer: number }>;
  currentWord: string;
  isCurrentWordValid: boolean;
  projectedScore: number;
  wordsFound: WordEntry[];
  tilesRemaining: number;
  totalTiles: number;
  exploded: boolean;
  trayDropHover: boolean;
  feedbackMessage: string | null;
  feedbackTone: 'success' | 'error' | 'info' | null;
  contextLost: boolean;
}

interface TileVisual {
  id: string;
  letter: string;
  layer: number;
  group: THREE.Group;
  faceMesh: THREE.Mesh;
  rimMaterial: THREE.MeshStandardMaterial;
  hitProxy: THREE.Mesh;
  hintTimer: number;
}

interface ObstacleVisual {
  physicsRef: PhysicsObstacleBody;
  group: THREE.Group;
  hitProxy?: THREE.Mesh;
}

interface ShardParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRoundedRectShape(width: number, depth: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}

export class StrataEngine {
  private readonly container: HTMLElement;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly physics: StrataPhysicsWorld;
  private readonly maxAnisotropy: number;

  private readonly levelGroup = new THREE.Group();
  private readonly trayGroup = new THREE.Group();
  private readonly traySlotMaterials: THREE.MeshStandardMaterial[] = [];
  private trayGlowMaterial!: THREE.MeshStandardMaterial;
  private trayBaseMat!: THREE.MeshStandardMaterial;
  private tableMat!: THREE.MeshStandardMaterial;
  private contactShadowMat!: THREE.MeshBasicMaterial;
  private hemiLight!: THREE.HemisphereLight;
  private isDarkTheme = true;

  private readonly tileVisuals = new Map<string, TileVisual>();
  private readonly obstacleVisuals: ObstacleVisual[] = [];
  private readonly pickableProxies: THREE.Object3D[] = [];

  // Shared procedural geometries for high-performance mobile rendering
  private readonly sharedTileBodyGeo: THREE.BufferGeometry;
  private readonly sharedTileRimGeo: THREE.BufferGeometry;
  private readonly sharedTileFaceGeo: THREE.BufferGeometry;
  private readonly sharedTileBaseGeo: THREE.BufferGeometry;
  private readonly sharedTileHitGeo: THREE.BufferGeometry;
  private readonly sharedBrassMat: THREE.MeshStandardMaterial;
  private readonly sharedDarkPadMat: THREE.MeshStandardMaterial;
  private readonly sharedSteelMat: THREE.MeshStandardMaterial;

  // Instanced golden particle burst pool (zero GC allocations)
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particles: ShardParticle[] = [];
  private readonly dummyObj = new THREE.Object3D();

  // Gameplay state
  private currentLevel: LevelConfig | null = null;
  private trayTileIds: string[] = [];
  private score = 0;
  private combo = 0;
  private wordsFound: WordEntry[] = [];
  private totalTiles = 0;
  private feedbackMessage: string | null = null;
  private feedbackTone: 'success' | 'error' | 'info' | null = null;
  private feedbackTimeout: number | null = null;
  private contextLost = false;
  private levelActive = true;

  // Pointer & touch drag state
  private activePointerId: number | null = null;
  private pointerDownPos = new THREE.Vector2();
  private pointerDownTime = 0;
  private pickedTileId: string | null = null;
  private pickedBlockerBody: CANNON.Body | null = null;
  private isDraggingPhysics = false;
  private trayDropHover = false;

  // Camera smooth reset target
  private cameraLerpTargetPos: THREE.Vector3 | null = null;
  private cameraLerpTargetLook: THREE.Vector3 | null = null;

  // Reusable scratch math objects (zero GC in loop)
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _ndc = new THREE.Vector2();
  private readonly _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.12);
  private readonly _planeHit = new THREE.Vector3();
  private readonly _cannonVec = new CANNON.Vec3();
  private readonly _clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;
  private readonly onSnapshot: (snap: EngineSnapshot) => void;
  private readonly onLevelWinCheck: (snap: EngineSnapshot) => void;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: EngineSnapshot) => void,
    onLevelWinCheck: (snap: EngineSnapshot) => void
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onLevelWinCheck = onLevelWinCheck;
    this.isSoftwareGl = detectSoftwareGl();

    // 1. Renderer setup with modern color pipeline & software WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, horizon fog & procedural studio RoomEnvironment (The Missing Piece Royal Obsidian)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#160524');
    this.scene.fog = new THREE.FogExp2('#160524', 0.024);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    pmremGenerator.dispose();

    // 3. Camera & damped mobile-friendly OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    this.applyResponsiveCameraFraming(width, height, true);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 15.5;
    this.controls.minPolarAngle = 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.43;
    this.controls.target.set(0, 0.25, 0.12);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Cancel any scripted camera reset when user starts manual orbiting
      this.cameraLerpTargetPos = null;
      this.cameraLerpTargetLook = null;
    });

    // 4. Balanced 3-point warm/cool studio lighting rig
    this.setupLighting();
    this.setupStudioTabletop();

    // 5. Shared procedural tile geometries & calibrated PBR materials
    const tileShape = createRoundedRectShape(TILE_WIDTH - 0.05, TILE_DEPTH - 0.05, 0.11);
    const extrudeGeo = new THREE.ExtrudeGeometry(tileShape, {
      depth: TILE_HEIGHT - 0.1,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.032,
      bevelSegments: 3,
      curveSegments: 8,
    });
    extrudeGeo.rotateX(Math.PI / 2);
    extrudeGeo.center();
    this.sharedTileBodyGeo = extrudeGeo;

    // Brushed brass perimeter inlay frame around top shoulder of tile
    const rimOuter = createRoundedRectShape(TILE_WIDTH - 0.04, TILE_DEPTH - 0.04, 0.1);
    const rimHole = createRoundedRectShape(TILE_WIDTH - 0.13, TILE_DEPTH - 0.13, 0.07);
    rimOuter.holes.push(rimHole);
    const rimGeo = new THREE.ExtrudeGeometry(rimOuter, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 6,
    });
    rimGeo.rotateX(Math.PI / 2);
    rimGeo.center();
    this.sharedTileRimGeo = rimGeo;

    this.sharedTileFaceGeo = new THREE.PlaneGeometry(TILE_WIDTH - 0.14, TILE_DEPTH - 0.14);
    this.sharedTileFaceGeo.rotateX(-Math.PI / 2);

    this.sharedTileBaseGeo = new THREE.BoxGeometry(TILE_WIDTH - 0.12, 0.03, TILE_DEPTH - 0.12);
    this.sharedTileHitGeo = new THREE.BoxGeometry(TILE_WIDTH * 1.06, TILE_HEIGHT * 1.18, TILE_DEPTH * 1.06);

    this.sharedBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a437,
      roughness: 0.22,
      metalness: 0.88,
    });
    this.sharedDarkPadMat = new THREE.MeshStandardMaterial({
      color: 0x160524,
      roughness: 0.92,
      metalness: 0.05,
    });
    this.sharedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x7c6a92,
      roughness: 0.26,
      metalness: 0.84,
    });

    // 6. Build 3D Magnetic Word Tray & particle pool
    this.buildWordTray();
    this.scene.add(this.trayGroup);
    this.scene.add(this.levelGroup);

    const shardGeo = new THREE.OctahedronGeometry(0.085, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xf6c915,
      emissive: 0x9e710b,
      emissiveIntensity: 0.5,
      roughness: 0.22,
      metalness: 0.84,
    });
    this.particleMesh = new THREE.InstancedMesh(shardGeo, shardMat, 96);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 96;
    for (let i = 0; i < 96; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -20, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 0,
        life: 0,
        maxLife: 0.7,
      });
      this.dummyObj.position.set(0, -20, 0);
      this.dummyObj.scale.setScalar(0.0001);
      this.dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // 7. Initialize Cannon.js physics world
    this.physics = new StrataPhysicsWorld({
      onImpact: (speed, isHeavy) => {
        strataAudio.playCollision(speed, isHeavy);
      },
    });

    // 8. Configure raycaster to only test our dedicated pickable layer
    this._raycaster.layers.set(RAYCAST_LAYER);

    // 9. Attach DOM & WebGL context listeners
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 10. Start paced render loop
    this._clock.start();
    this.startLoop();
  }

  private setupLighting(): void {
    // Lilac zenith / deep royal-plum ground bounce fill
    this.hemiLight = new THREE.HemisphereLight(0xcbb6e8, 0x260c38, 0.95);
    this.hemiLight.position.set(0, 12, 0);
    this.scene.add(this.hemiLight);

    // Warm studio directional key light with tight orthographic shadow bounds
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.18);
    keyLight.position.set(4.8, 9.2, 5.2);
    keyLight.castShadow = !this.isSoftwareGl;
    const isMobile = window.innerWidth < 768;
    keyLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 22;
    const d = 5.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 2.5;
    this.scene.add(keyLight);

    // Radiant Missing Piece gold rear rim light to outline elevated 3D layers
    const rimLight = new THREE.DirectionalLight(0xf6c915, 0.98);
    rimLight.position.set(-5.5, 5.2, -6.2);
    this.scene.add(rimLight);
  }

  private setupStudioTabletop(): void {
    // Expansive matte royal velvet-plum workshop tabletop that fades smoothly into fog
    const tableGeo = new THREE.PlaneGeometry(54, 54);
    tableGeo.rotateX(-Math.PI / 2);
    this.tableMat = new THREE.MeshStandardMaterial({
      color: 0x1d0730,
      roughness: 0.88,
      metalness: 0.06,
    });
    const table = new THREE.Mesh(tableGeo, this.tableMat);
    table.position.y = -0.32;
    table.receiveShadow = true;
    this.scene.add(table);

    // Soft feathered radial contact shadow beneath central plinth
    const shadowGeo = new THREE.PlaneGeometry(8.6, 8.6);
    shadowGeo.rotateX(-Math.PI / 2);
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, this.contactShadowMat);
    contactShadow.position.set(0, -0.3, -0.65);
    this.scene.add(contactShadow);
  }

  public setTheme(darkMode: boolean): void {
    if (this.isDarkTheme === darkMode) return;
    this.isDarkTheme = darkMode;
    const bgHex = darkMode ? '#160524' : '#F3ECF9';
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, darkMode ? 0.024 : 0.018);

    if (this.hemiLight) {
      this.hemiLight.color.setHex(darkMode ? 0xcbb6e8 : 0xffffff);
      this.hemiLight.groundColor.setHex(darkMode ? 0x260c38 : 0xccb8e0);
      this.hemiLight.intensity = darkMode ? 0.95 : 1.15;
    }
    if (this.tableMat) {
      this.tableMat.color.setHex(darkMode ? 0x1d0730 : 0xe5daf0);
      this.tableMat.roughness = darkMode ? 0.88 : 0.92;
    }
    if (this.contactShadowMat) {
      this.contactShadowMat.opacity = darkMode ? 0.62 : 0.34;
    }
    if (this.trayBaseMat) {
      this.trayBaseMat.color.setHex(darkMode ? 0x220838 : 0x310e4e);
    }
    for (const slotMat of this.traySlotMaterials) {
      slotMat.color.setHex(darkMode ? 0x140423 : 0x210836);
    }
  }

  private buildWordTray(): void {
    // Sculpted 3D Magnetic Word Tray resting forward of the plinth
    const trayWidth = MAX_TRAY_SLOTS * TRAY_SLOT_SPACING + 0.42;
    const trayShape = createRoundedRectShape(trayWidth, 1.18, 0.16);
    const baseGeo = new THREE.ExtrudeGeometry(trayShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    baseGeo.rotateX(Math.PI / 2);
    baseGeo.center();

    this.trayBaseMat = new THREE.MeshStandardMaterial({
      color: 0x220838,
      roughness: 0.68,
      metalness: 0.14,
    });
    const baseMesh = new THREE.Mesh(baseGeo, this.trayBaseMat);
    baseMesh.receiveShadow = true;
    baseMesh.castShadow = true;
    this.trayGroup.add(baseMesh);

    // Perimeter glowing brushed gold magnetic rail
    const railOuter = createRoundedRectShape(trayWidth + 0.04, 1.22, 0.17);
    const railHole = createRoundedRectShape(trayWidth - 0.12, 1.06, 0.12);
    railOuter.holes.push(railHole);
    const railGeo = new THREE.ExtrudeGeometry(railOuter, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    railGeo.rotateX(Math.PI / 2);
    railGeo.center();

    this.trayGlowMaterial = new THREE.MeshStandardMaterial({
      color: 0xd4a437,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
      roughness: 0.24,
      metalness: 0.86,
    });
    const railMesh = new THREE.Mesh(railGeo, this.trayGlowMaterial);
    railMesh.position.y = 0.095;
    this.trayGroup.add(railMesh);

    // 7 individual recessed gold-cradled slots
    const slotGeo = new THREE.PlaneGeometry(0.78, 0.78);
    slotGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_TRAY_SLOTS; i++) {
      const slotMat = new THREE.MeshStandardMaterial({
        color: 0x140423,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.85,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.traySlotMaterials.push(slotMat);
      const slot = new THREE.Mesh(slotGeo, slotMat);
      const sx = (i - (MAX_TRAY_SLOTS - 1) / 2) * TRAY_SLOT_SPACING;
      slot.position.set(sx, 0.095, 0);
      this.trayGroup.add(slot);
    }

    this.trayGroup.position.set(0, TRAY_Y - 0.24, TRAY_Z);
    this.trayGroup.rotation.x = 0.34;
  }

  private getTraySlotWorldPos(slotIndex: number): CANNON.Vec3 {
    const localX = (slotIndex - (MAX_TRAY_SLOTS - 1) / 2) * TRAY_SLOT_SPACING;
    // Slight offset normal to tilted tray surface
    const worldY = TRAY_Y + 0.07;
    const worldZ = TRAY_Z + 0.02;
    return new CANNON.Vec3(localX, worldY, worldZ);
  }

  public loadLevel(level: LevelConfig): void {
    this.currentLevel = level;
    this.levelActive = true;
    this.trayTileIds = [];
    this.score = 0;
    this.combo = 0;
    this.wordsFound = [];
    this.totalTiles = level.tiles.length;
    this.feedbackMessage = null;
    this.feedbackTone = null;
    this.trayDropHover = false;

    this.clearLevelVisuals();
    this.physics.loadLevel(level);

    // Build visual plinth + kinetic obstacles
    const hasTurntable = level.obstacles.some((o) => o.kind === 'rotating-platform');
    for (const obs of this.physics.obstacles) {
      const visual = this.createObstacleVisual(obs, hasTurntable);
      this.levelGroup.add(visual.group);
      this.obstacleVisuals.push(visual);
      if (visual.hitProxy) {
        this.pickableProxies.push(visual.hitProxy);
      }
    }

    // Build composite 4-part 3D letter tile visuals
    for (const pTile of this.physics.tiles.values()) {
      const tv = this.createTileVisual(pTile.id, pTile.letter, pTile.layer);
      tv.group.position.set(pTile.body.position.x, pTile.body.position.y, pTile.body.position.z);
      tv.group.quaternion.set(
        pTile.body.quaternion.x,
        pTile.body.quaternion.y,
        pTile.body.quaternion.z,
        pTile.body.quaternion.w
      );
      this.levelGroup.add(tv.group);
      this.tileVisuals.set(pTile.id, tv);
      this.pickableProxies.push(tv.hitProxy);
    }

    this.resetCamera();
    this.updateTrayHighlights();
    this.emitSnapshot();
  }

  private createTileVisual(id: string, letter: string, layer: number): TileVisual {
    const palette = LAYER_PALETTES[layer] ?? LAYER_PALETTES[2];
    const group = new THREE.Group();

    // Part 1: Primary beveled ceramic slab
    const bodyMat = new THREE.MeshStandardMaterial({
      color: palette.bodyHex,
      roughness: 0.72,
      metalness: 0.05,
    });
    const bodyMesh = new THREE.Mesh(this.sharedTileBodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Part 2: Recessed brushed brass rim inlay (distinct roughness/metalness contrast)
    const rimMat = new THREE.MeshStandardMaterial({
      color: palette.rimHex,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.88,
    });
    const rimMesh = new THREE.Mesh(this.sharedTileRimGeo, rimMat);
    rimMesh.position.y = TILE_HEIGHT / 2 - 0.015;
    group.add(rimMesh);

    // Part 3: Crisp engraved top letter face plate
    const faceTex = getTileFaceTexture(letter, layer, this.maxAnisotropy, 'normal');
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.58,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const faceMesh = new THREE.Mesh(this.sharedTileFaceGeo, faceMat);
    faceMesh.position.y = TILE_HEIGHT / 2 + 0.002;
    faceMesh.receiveShadow = true;
    group.add(faceMesh);

    // Part 4: Weighted dark base pad
    const padMesh = new THREE.Mesh(this.sharedTileBaseGeo, this.sharedDarkPadMat);
    padMesh.position.y = -TILE_HEIGHT / 2 + 0.014;
    group.add(padMesh);

    // Invisible slightly generous raycast proxy on dedicated RAYCAST_LAYER for effortless mobile touch picking
    const hitProxy = new THREE.Mesh(
      this.sharedTileHitGeo,
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.layers.set(RAYCAST_LAYER);
    hitProxy.userData = { kind: 'tile', tileId: id };
    group.add(hitProxy);

    return {
      id,
      letter,
      layer,
      group,
      faceMesh,
      rimMaterial: rimMat,
      hitProxy,
      hintTimer: 0,
    };
  }

  private createObstacleVisual(
    obs: PhysicsObstacleBody,
    hasTurntable: boolean
  ): ObstacleVisual {
    const cfg = obs.config;
    const group = new THREE.Group();
    let hitProxy: THREE.Mesh | undefined;

    if (cfg.kind === 'rotating-platform') {
      const isSpinning = Boolean(cfg.speed && Math.abs(cfg.speed) > 0.001);
      const surfaceTex = createPlinthSurfaceTexture(this.maxAnisotropy, isSpinning);

      if (hasTurntable) {
        const radius = cfg.radius ?? 3.1;
        // Part 1: Chamfered cylindrical honed slate turntable
        const cylGeo = new THREE.CylinderGeometry(radius, radius + 0.12, 0.3, 48);
        const sideMat = new THREE.MeshStandardMaterial({
          color: 0x260b3d,
          roughness: 0.64,
          metalness: 0.2,
        });
        const topMat = new THREE.MeshStandardMaterial({
          map: surfaceTex,
          roughness: 0.62,
          metalness: 0.12,
        });
        const disk = new THREE.Mesh(cylGeo, [sideMat, topMat, sideMat]);
        disk.receiveShadow = true;
        disk.castShadow = true;
        group.add(disk);

        // Part 2: Brushed brass outer bevel collar
        const collarGeo = new THREE.TorusGeometry(radius + 0.02, 0.048, 12, 64);
        collarGeo.rotateX(Math.PI / 2);
        const collar = new THREE.Mesh(collarGeo, this.sharedBrassMat);
        collar.position.y = 0.135;
        group.add(collar);

        // Part 3: Center machined brass pivot cap & directional notch so spin speed is clear
        const hubGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.04, 24);
        const hub = new THREE.Mesh(hubGeo, this.sharedBrassMat);
        hub.position.y = 0.16;
        group.add(hub);

        const notchGeo = new THREE.BoxGeometry(0.12, 0.03, radius * 0.85);
        const notch = new THREE.Mesh(notchGeo, this.sharedBrassMat);
        notch.position.set(0, 0.155, -radius * 0.45);
        group.add(notch);
      } else {
        // Static chamfered rectangular architectural stone plinth
        const slabShape = createRoundedRectShape(6.7, 4.7, 0.28);
        const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
          depth: 0.26,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.03,
          bevelSegments: 3,
        });
        slabGeo.rotateX(Math.PI / 2);
        slabGeo.center();
        const slabMat = new THREE.MeshStandardMaterial({
          color: 0x260b3d,
          roughness: 0.7,
          metalness: 0.14,
        });
        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.receiveShadow = true;
        slab.castShadow = true;
        group.add(slab);

        // Surface calibrated plate
        const plateGeo = new THREE.PlaneGeometry(6.3, 4.3);
        plateGeo.rotateX(-Math.PI / 2);
        const plateMat = new THREE.MeshStandardMaterial({
          map: surfaceTex,
          roughness: 0.68,
          metalness: 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const plate = new THREE.Mesh(plateGeo, plateMat);
        plate.position.y = 0.155;
        plate.receiveShadow = true;
        group.add(plate);

        // Recessed brass frame rails
        const frameOuter = createRoundedRectShape(6.48, 4.48, 0.2);
        const frameHole = createRoundedRectShape(6.32, 4.32, 0.16);
        frameOuter.holes.push(frameHole);
        const frameGeo = new THREE.ExtrudeGeometry(frameOuter, {
          depth: 0.03,
          bevelEnabled: false,
        });
        frameGeo.rotateX(Math.PI / 2);
        frameGeo.center();
        const frameMesh = new THREE.Mesh(frameGeo, this.sharedBrassMat);
        frameMesh.position.y = 0.165;
        group.add(frameMesh);
      }
    } else if (cfg.kind === 'sliding-blocker') {
      const sz = cfg.size ?? [1.5, 0.48, 0.34];
      // Part 1: Main slate-steel barrier body
      const barGeo = new THREE.BoxGeometry(sz[0], sz[1], sz[2]);
      const barMat = new THREE.MeshStandardMaterial({
        color: 0x2f0f4a,
        roughness: 0.54,
        metalness: 0.36,
      });
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.castShadow = true;
      bar.receiveShadow = true;
      group.add(bar);

      // Part 2: Brushed brass top crest & end bumpers
      const crestGeo = new THREE.BoxGeometry(sz[0] - 0.1, 0.06, sz[2] + 0.04);
      const crest = new THREE.Mesh(crestGeo, this.sharedBrassMat);
      crest.position.y = sz[1] / 2 - 0.02;
      group.add(crest);

      const capGeo = new THREE.BoxGeometry(0.08, sz[1] + 0.02, sz[2] + 0.04);
      const capL = new THREE.Mesh(capGeo, this.sharedSteelMat);
      capL.position.x = -sz[0] / 2 + 0.02;
      const capR = new THREE.Mesh(capGeo, this.sharedSteelMat);
      capR.position.x = sz[0] / 2 - 0.02;
      group.add(capL, capR);
    } else if (cfg.kind === 'sweeper-arm') {
      const sz = cfg.size ?? [2.8, 0.28, 0.26];
      // Part 1: Central brass rotor spindle
      const spindleGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.25, 20);
      const spindle = new THREE.Mesh(spindleGeo, this.sharedSteelMat);
      spindle.position.y = -0.38;
      spindle.castShadow = true;
      group.add(spindle);

      const capGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.14, 20);
      const cap = new THREE.Mesh(capGeo, this.sharedBrassMat);
      cap.position.y = 0.22;
      group.add(cap);

      // Part 2: Sweeping arm beam (offset matching Cannon shape)
      const armGeo = new THREE.BoxGeometry(sz[0], sz[1], sz[2]);
      const armMat = new THREE.MeshStandardMaterial({
        color: 0xd4a437,
        emissive: 0x523404,
        emissiveIntensity: 0.38,
        roughness: 0.26,
        metalness: 0.86,
      });
      const arm = new THREE.Mesh(armGeo, armMat);
      arm.position.set(sz[0] * 0.45, 0, 0);
      arm.castShadow = true;
      arm.receiveShadow = true;
      group.add(arm);

      // Part 3: Weighted dark tip bumper
      const tipGeo = new THREE.BoxGeometry(0.22, sz[1] + 0.06, sz[2] + 0.08);
      const tip = new THREE.Mesh(tipGeo, this.sharedDarkPadMat);
      tip.position.set(sz[0] * 0.92, 0, 0);
      group.add(tip);
    } else if (cfg.kind === 'heavy-blocker') {
      const sz = cfg.size ?? [0.92, 0.56, 0.92];
      // Part 1: Forged basalt block
      const blkShape = createRoundedRectShape(sz[0] - 0.04, sz[2] - 0.04, 0.08);
      const blkGeo = new THREE.ExtrudeGeometry(blkShape, {
        depth: sz[1] - 0.08,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.035,
        bevelSegments: 2,
      });
      blkGeo.rotateX(Math.PI / 2);
      blkGeo.center();
      const blkMat = new THREE.MeshStandardMaterial({
        color: 0x220a36,
        roughness: 0.76,
        metalness: 0.28,
      });
      const blkMesh = new THREE.Mesh(blkGeo, blkMat);
      blkMesh.castShadow = true;
      blkMesh.receiveShadow = true;
      group.add(blkMesh);

      // Part 2: Machined top crosshatch plate
      const topGeo = new THREE.PlaneGeometry(sz[0] - 0.14, sz[2] - 0.14);
      topGeo.rotateX(-Math.PI / 2);
      const topMat = new THREE.MeshStandardMaterial({
        map: createBlockerTexture(this.maxAnisotropy),
        roughness: 0.45,
        metalness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const topPlate = new THREE.Mesh(topGeo, topMat);
      topPlate.position.y = sz[1] / 2 + 0.003;
      group.add(topPlate);

      // Part 3: Cross-straps & brass rivets
      const strapGeo = new THREE.BoxGeometry(sz[0] + 0.01, sz[1] * 0.4, 0.12);
      const strapA = new THREE.Mesh(strapGeo, this.sharedSteelMat);
      const strapB = new THREE.Mesh(strapGeo, this.sharedSteelMat);
      strapB.rotation.y = Math.PI / 2;
      group.add(strapA, strapB);

      // Allow player to physically grab and push heavy blockers off letter tiles!
      hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(sz[0] * 1.05, sz[1] * 1.15, sz[2] * 1.05),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.layers.set(RAYCAST_LAYER);
      hitProxy.userData = { kind: 'blocker', body: obs.body };
      group.add(hitProxy);
    }

    group.position.set(obs.body.position.x, obs.body.position.y, obs.body.position.z);
    group.quaternion.set(
      obs.body.quaternion.x,
      obs.body.quaternion.y,
      obs.body.quaternion.z,
      obs.body.quaternion.w
    );

    return { physicsRef: obs, group, hitProxy };
  }

  private clearLevelVisuals(): void {
    this.pickableProxies.length = 0;

    for (const tv of this.tileVisuals.values()) {
      this.levelGroup.remove(tv.group);
      tv.rimMaterial.dispose();
      (tv.faceMesh.material as THREE.Material).dispose();
      (tv.hitProxy.material as THREE.Material).dispose();
    }
    this.tileVisuals.clear();

    for (const ov of this.obstacleVisuals) {
      this.levelGroup.remove(ov.group);
      ov.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (
            m.geometry !== this.sharedTileBodyGeo &&
            m.geometry !== this.sharedTileRimGeo &&
            m.geometry !== this.sharedTileFaceGeo
          ) {
            m.geometry.dispose();
          }
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (
              mat !== this.sharedBrassMat &&
              mat !== this.sharedDarkPadMat &&
              mat !== this.sharedSteelMat
            ) {
              mat.dispose();
            }
          });
        }
      });
    }
    this.obstacleVisuals.length = 0;
  }

  // ==================== INTERACTION & GAMEPLAY ACTIONS ====================

  public dockTileById(tileId: string): boolean {
    if (!this.levelActive) return false;
    const pTile = this.physics.tiles.get(tileId);
    if (!pTile || pTile.cleared || pTile.docked) return false;
    if (this.trayTileIds.length >= MAX_TRAY_SLOTS) {
      this.showFeedback('Word tray is full (7 letters max)', 'info');
      strataAudio.playSubmitInvalid();
      return false;
    }

    // Collapse exploded view automatically when docking so cascades drop live!
    if (this.physics.isExploded()) {
      this.physics.setExplodedLayers(false);
    }

    const slotIndex = this.trayTileIds.length;
    this.trayTileIds.push(tileId);
    this.physics.dockTile(tileId, this.getTraySlotWorldPos(slotIndex));

    const tv = this.tileVisuals.get(tileId);
    if (tv) {
      const faceMat = tv.faceMesh.material as THREE.MeshStandardMaterial;
      faceMat.map = getTileFaceTexture(tv.letter, tv.layer, this.maxAnisotropy, 'docked');
      faceMat.needsUpdate = true;
      tv.hintTimer = 0;
    }

    strataAudio.playDock(slotIndex);
    this.updateTrayHighlights();
    this.emitSnapshot();
    return true;
  }

  public undockTileById(tileId: string): void {
    const idx = this.trayTileIds.indexOf(tileId);
    if (idx === -1) return;
    this.trayTileIds.splice(idx, 1);
    this.physics.undockTile(tileId);

    const tv = this.tileVisuals.get(tileId);
    if (tv) {
      const faceMat = tv.faceMesh.material as THREE.MeshStandardMaterial;
      faceMat.map = getTileFaceTexture(tv.letter, tv.layer, this.maxAnisotropy, 'normal');
      faceMat.needsUpdate = true;
    }

    // Shift remaining docked tiles smoothly left
    this.trayTileIds.forEach((id, newIdx) => {
      this.physics.updateDockedSlotTarget(id, this.getTraySlotWorldPos(newIdx));
    });

    strataAudio.playUndock();
    this.updateTrayHighlights();
    this.emitSnapshot();
  }

  public removeLastTrayTile(): void {
    if (this.trayTileIds.length === 0) return;
    const lastId = this.trayTileIds[this.trayTileIds.length - 1];
    this.undockTileById(lastId);
  }

  public clearTray(): void {
    if (this.trayTileIds.length === 0) return;
    const copy = [...this.trayTileIds];
    this.trayTileIds = [];
    for (const id of copy) {
      this.physics.undockTile(id);
      const tv = this.tileVisuals.get(id);
      if (tv) {
        const faceMat = tv.faceMesh.material as THREE.MeshStandardMaterial;
        faceMat.map = getTileFaceTexture(tv.letter, tv.layer, this.maxAnisotropy, 'normal');
        faceMat.needsUpdate = true;
      }
    }
    strataAudio.playUndock();
    this.updateTrayHighlights();
    this.emitSnapshot();
  }

  public selectLetterByKey(key: string): void {
    if (!this.levelActive) return;
    const upper = key.toUpperCase();
    // Pick highest-Y available matching tile on the board
    let bestId: string | null = null;
    let bestY = -Infinity;
    for (const pTile of this.physics.tiles.values()) {
      if (pTile.cleared || pTile.docked) continue;
      if (pTile.letter === upper && pTile.body.position.y > bestY) {
        bestY = pTile.body.position.y;
        bestId = pTile.id;
      }
    }
    if (bestId) {
      this.dockTileById(bestId);
    }
  }

  public submitCurrentWord(): boolean {
    if (!this.levelActive || !this.currentLevel) return false;
    const word = this.getCurrentWord();
    const minLen = this.currentLevel.minWordLength;

    if (word.length < minLen) {
      this.showFeedback(`Need at least ${minLen} letters for this tier`, 'error');
      strataAudio.playSubmitInvalid();
      return false;
    }

    if (!isValidWord(word, minLen)) {
      this.showFeedback(`"${word}" is not in the lexicon`, 'error');
      strataAudio.playSubmitInvalid();
      return false;
    }

    // Valid anagram word! Compute score, spawn golden 3D shard burst, and clear tiles
    const layers: number[] = [];
    const burstPositions: THREE.Vector3[] = [];
    for (const id of this.trayTileIds) {
      const pTile = this.physics.tiles.get(id);
      if (pTile) {
        layers.push(pTile.layer);
        burstPositions.push(
          new THREE.Vector3(pTile.body.position.x, pTile.body.position.y + 0.15, pTile.body.position.z)
        );
      }
    }

    const isAnchor = this.currentLevel.anchorWords.includes(word);
    let points = computeWordScore(word, layers, this.combo);
    if (isAnchor) points += 85;

    this.score += points;
    this.combo += 1;
    this.wordsFound = [{ word, score: points, isAnchor }, ...this.wordsFound];

    // Remove visuals and physics bodies
    for (const id of this.trayTileIds) {
      this.physics.removeClearedTile(id);
      const tv = this.tileVisuals.get(id);
      if (tv) {
        this.levelGroup.remove(tv.group);
        const idx = this.pickableProxies.indexOf(tv.hitProxy);
        if (idx !== -1) this.pickableProxies.splice(idx, 1);
        tv.rimMaterial.dispose();
        (tv.faceMesh.material as THREE.Material).dispose();
        (tv.hitProxy.material as THREE.Material).dispose();
        this.tileVisuals.delete(id);
      }
    }
    this.trayTileIds = [];

    // Trigger juicy 3D golden particle burst
    this.spawnParticleBurst(burstPositions);
    strataAudio.playSubmitValid(word.length, this.combo);
    this.showFeedback(
      isAnchor ? `Anchor Word · ${word} (+${points})` : `${word} (+${points})`,
      'success'
    );

    this.updateTrayHighlights();
    const snap = this.buildSnapshot();
    this.onSnapshot(snap);
    this.onLevelWinCheck(snap);
    return true;
  }

  public jostle(): void {
    if (!this.levelActive) return;
    strataAudio.unlock();
    this.physics.applyJostle();
    strataAudio.playJostle();
    this.showFeedback('Applied physics jostle', 'info');
    this.emitSnapshot();
  }

  public toggleExplode(): void {
    if (!this.levelActive) return;
    strataAudio.unlock();
    const next = !this.physics.isExploded();
    this.physics.setExplodedLayers(next);
    strataAudio.playExplode(next);
    this.showFeedback(
      next ? 'Strata layers separated — inspect lower letters' : 'Gravity restored',
      'info'
    );
    this.emitSnapshot();
  }

  public triggerHint(): void {
    if (!this.levelActive || !this.currentLevel) return;
    strataAudio.unlock();

    // Gather all non-cleared letters (board + tray)
    const poolTiles = Array.from(this.physics.tiles.values()).filter((t) => !t.cleared);
    const availableLetters = poolTiles.map((t) => t.letter);
    const found = findHintWord(
      availableLetters,
      this.currentLevel.minWordLength,
      this.currentLevel.anchorWords
    );

    if (!found) {
      this.showFeedback('No remaining words possible — try Reset', 'error');
      strataAudio.playSubmitInvalid();
      return;
    }

    // Highlight matching tiles on the 3D board in golden glow for 3.6 seconds
    const usedIds = new Set<string>();
    for (const ch of found) {
      const candidate = poolTiles.find((t) => t.letter === ch && !usedIds.has(t.id));
      if (candidate) {
        usedIds.add(candidate.id);
        const tv = this.tileVisuals.get(candidate.id);
        if (tv) {
          tv.hintTimer = 3.8;
          const faceMat = tv.faceMesh.material as THREE.MeshStandardMaterial;
          faceMat.map = getTileFaceTexture(tv.letter, tv.layer, this.maxAnisotropy, 'hint');
          faceMat.needsUpdate = true;
          tv.rimMaterial.emissive.setHex(0xf6c915);
          tv.rimMaterial.emissiveIntensity = 0.85;
        }
      }
    }

    strataAudio.playDock(3);
    this.showFeedback(`Hint highlighted (${found.length} letters: ${found[0]}···${found[found.length - 1]})`, 'info');
  }

  public resetCamera(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.applyResponsiveCameraFraming(width, height, false);
  }

  public setLevelActive(active: boolean): void {
    this.levelActive = active;
  }

  private applyResponsiveCameraFraming(width: number, height: number, immediate: boolean): void {
    const aspect = width / height;
    const isPortrait = aspect < 0.85;
    // Frame both the 3-layer stack and front 3D Magnetic Word Tray comfortably on mobile & desktop
    const targetPos = isPortrait
      ? new THREE.Vector3(0, 8.9, 9.8)
      : new THREE.Vector3(0, 6.8, 7.6);
    const targetLook = isPortrait
      ? new THREE.Vector3(0, 0.0, 0.35)
      : new THREE.Vector3(0, 0.2, 0.2);

    this.camera.fov = isPortrait ? 46 : 40;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (immediate) {
      this.camera.position.copy(targetPos);
      this.camera.lookAt(targetLook);
    } else {
      this.cameraLerpTargetPos = targetPos;
      this.cameraLerpTargetLook = targetLook;
    }
  }

  private spawnParticleBurst(origins: THREE.Vector3[]): void {
    let cursor = 0;
    const perTile = Math.max(8, Math.floor(72 / Math.max(origins.length, 1)));
    for (const origin of origins) {
      for (let i = 0; i < perTile && cursor < this.particles.length; i++, cursor++) {
        const p = this.particles[cursor];
        p.active = true;
        p.pos.copy(origin);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 3.4;
        p.vel.set(Math.cos(angle) * speed, 2.8 + Math.random() * 3.8, Math.sin(angle) * speed);
        p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        p.rotVel.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
        p.scale = 0.7 + Math.random() * 0.75;
        p.life = 0;
        p.maxLife = 0.55 + Math.random() * 0.35;
      }
    }
  }

  private updateTrayHighlights(): void {
    const word = this.getCurrentWord();
    const minLen = this.currentLevel?.minWordLength ?? 3;
    const valid = word.length >= minLen && isValidWord(word, minLen);

    if (this.trayDropHover) {
      this.trayGlowMaterial.emissive.setHex(0xf6c915);
      this.trayGlowMaterial.emissiveIntensity = 0.9;
    } else if (valid) {
      this.trayGlowMaterial.emissive.setHex(0x34d399);
      this.trayGlowMaterial.emissiveIntensity = 0.7;
    } else {
      this.trayGlowMaterial.emissive.setHex(0x000000);
      this.trayGlowMaterial.emissiveIntensity = 0;
    }

    for (let i = 0; i < this.traySlotMaterials.length; i++) {
      const m = this.traySlotMaterials[i];
      if (i < this.trayTileIds.length) {
        m.emissive.setHex(valid ? 0x10b981 : 0xd4a437);
        m.emissiveIntensity = valid ? 0.42 : 0.22;
      } else if (this.trayDropHover && i === this.trayTileIds.length) {
        m.emissive.setHex(0xf6c915);
        m.emissiveIntensity = 0.55;
      } else {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
  }

  private getCurrentWord(): string {
    let w = '';
    for (const id of this.trayTileIds) {
      const t = this.physics.tiles.get(id);
      if (t) w += t.letter;
    }
    return w;
  }

  private showFeedback(msg: string, tone: 'success' | 'error' | 'info'): void {
    this.feedbackMessage = msg;
    this.feedbackTone = tone;
    if (this.feedbackTimeout) window.clearTimeout(this.feedbackTimeout);
    this.feedbackTimeout = window.setTimeout(() => {
      this.feedbackMessage = null;
      this.feedbackTone = null;
      this.emitSnapshot();
    }, 2200);
    this.emitSnapshot();
  }

  private buildSnapshot(): EngineSnapshot {
    const word = this.getCurrentWord();
    const minLen = this.currentLevel?.minWordLength ?? 3;
    const valid = word.length >= minLen && isValidWord(word, minLen);
    const trayLetters: Array<{ id: string; letter: string; layer: number }> = [];
    const layers: number[] = [];

    for (const id of this.trayTileIds) {
      const t = this.physics.tiles.get(id);
      if (t) {
        trayLetters.push({ id: t.id, letter: t.letter, layer: t.layer });
        layers.push(t.layer);
      }
    }

    let remaining = 0;
    for (const t of this.physics.tiles.values()) {
      if (!t.cleared) remaining++;
    }

    let projected = 0;
    if (valid && this.currentLevel) {
      projected = computeWordScore(word, layers, this.combo);
      if (this.currentLevel.anchorWords.includes(word)) projected += 85;
    }

    return {
      levelId: this.currentLevel?.id ?? 1,
      score: this.score,
      combo: this.combo,
      trayLetters,
      currentWord: word,
      isCurrentWordValid: valid,
      projectedScore: projected,
      wordsFound: this.wordsFound,
      tilesRemaining: remaining,
      totalTiles: this.totalTiles,
      exploded: this.physics.isExploded(),
      trayDropHover: this.trayDropHover,
      feedbackMessage: this.feedbackMessage,
      feedbackTone: this.feedbackTone,
      contextLost: this.contextLost,
    };
  }

  private emitSnapshot(): void {
    this.onSnapshot(this.buildSnapshot());
  }

  // ==================== TOUCH & POINTER DRAG-AND-DROP ====================

  private updateNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent): void => {
    strataAudio.unlock();
    if (!this.levelActive) return;
    // Ignore secondary touches so 2-finger pinch/orbit works natively via OrbitControls
    if (this.activePointerId !== null) {
      // Second finger touched down — abort single-tile drag so user can pinch-zoom cleanly
      if (this.isDraggingPhysics) {
        this.physics.endDrag();
        this.isDraggingPhysics = false;
      }
      this.activePointerId = null;
      this.pickedTileId = null;
      this.pickedBlockerBody = null;
      this.controls.enabled = true;
      return;
    }

    this.updateNdc(e.clientX, e.clientY);
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObjects(this.pickableProxies, false);

    if (hits.length === 0) return;

    const hitData = hits[0].object.userData as {
      kind?: string;
      tileId?: string;
      body?: CANNON.Body;
    };

    if (hitData.kind === 'tile' && hitData.tileId) {
      this.activePointerId = e.pointerId;
      this.pickedTileId = hitData.tileId;
      this.pickedBlockerBody = null;
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.pointerDownTime = performance.now();
      this.isDraggingPhysics = false;
      this.controls.enabled = false;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointers
      }
    } else if (hitData.kind === 'blocker' && hitData.body) {
      // Heavy physics blocker — immediately start tactile 3D physics drag so player can push/toss it!
      if (this.physics.isExploded()) {
        this.physics.setExplodedLayers(false);
      }
      this.activePointerId = e.pointerId;
      this.pickedTileId = null;
      this.pickedBlockerBody = hitData.body;
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.pointerDownTime = performance.now();
      this.isDraggingPhysics = true;
      this.controls.enabled = false;

      this._dragPlane.constant = -Math.max(1.0, hitData.body.position.y + 0.35);
      if (this._raycaster.ray.intersectPlane(this._dragPlane, this._planeHit)) {
        this._cannonVec.set(this._planeHit.x, this._planeHit.y, this._planeHit.z);
        this.physics.startDrag(hitData.body, this._cannonVec);
        strataAudio.playPickup();
      }
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    if (!this.pickedTileId && !this.pickedBlockerBody) return;

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    const dist = Math.hypot(dx, dy);

    this.updateNdc(e.clientX, e.clientY);
    this._raycaster.setFromCamera(this._ndc, this.camera);

    // Promote a tile touch into full 3D Cannon.js physics drag once moved > 10px
    if (!this.isDraggingPhysics && this.pickedTileId && dist > 10) {
      const pTile = this.physics.tiles.get(this.pickedTileId);
      if (pTile && !pTile.cleared) {
        if (pTile.docked) {
          // Dragging a docked tile out of the tray undocks it immediately into live 3D drag!
          this.undockTileById(pTile.id);
        }
        if (this.physics.isExploded()) {
          this.physics.setExplodedLayers(false);
        }
        this.isDraggingPhysics = true;
        this._dragPlane.constant = -1.15;
        if (this._raycaster.ray.intersectPlane(this._dragPlane, this._planeHit)) {
          this._cannonVec.set(this._planeHit.x, this._planeHit.y, this._planeHit.z);
          this.physics.startDrag(pTile.body, this._cannonVec);
          strataAudio.playPickup();
        }
      }
    }

    if (this.isDraggingPhysics) {
      if (this._raycaster.ray.intersectPlane(this._dragPlane, this._planeHit)) {
        // Clamp drag region comfortably within tabletop reach
        const clampedX = THREE.MathUtils.clamp(this._planeHit.x, -3.65, 3.65);
        const clampedZ = THREE.MathUtils.clamp(this._planeHit.z, -3.1, 3.25);
        const hoverTray = Boolean(this.pickedTileId) && clampedZ > TRAY_DROP_Z_THRESHOLD;
        const targetY = hoverTray ? 0.85 : 1.15;

        this._cannonVec.set(clampedX, targetY, clampedZ);
        this.physics.updateDrag(this._cannonVec, 0.016);

        if (hoverTray !== this.trayDropHover) {
          this.trayDropHover = hoverTray;
          this.updateTrayHighlights();
          this.emitSnapshot();
        }
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;

    const elapsedMs = performance.now() - this.pointerDownTime;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    const tileId = this.pickedTileId;
    const wasDragging = this.isDraggingPhysics;
    const droppedOnTray = this.trayDropHover;

    if (wasDragging) {
      this.physics.endDrag();
    }

    this.activePointerId = null;
    this.pickedTileId = null;
    this.pickedBlockerBody = null;
    this.isDraggingPhysics = false;
    this.trayDropHover = false;
    this.controls.enabled = true;

    try {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (tileId) {
      const pTile = this.physics.tiles.get(tileId);
      if (pTile && !pTile.cleared) {
        if (wasDragging && droppedOnTray) {
          // Drag-and-drop directly into the 3D Magnetic Word Tray!
          this.dockTileById(tileId);
        } else if (!wasDragging && elapsedMs < 320 && dist < 14) {
          // Crisp single tap: toggle between board and 3D Word Tray
          if (pTile.docked) {
            this.undockTileById(tileId);
          } else {
            this.dockTileById(tileId);
          }
        }
      }
    }

    this.updateTrayHighlights();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.applyResponsiveCameraFraming(width, height, false);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.emitSnapshot();
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.emitSnapshot();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
  }

  // ==================== HIGH-PERFORMANCE RENDER LOOP ====================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this._clock.getDelta(), 0.05);

      if (!this.contextLost) {
        // 1. Step Cannon.js rigid-body physics
        this.physics.step(dt);

        // 2. Sync Three.js tile meshes to Cannon.js rigid bodies + hint timers
        for (const [id, tv] of this.tileVisuals) {
          const pTile = this.physics.tiles.get(id);
          if (!pTile || pTile.cleared) continue;
          tv.group.position.set(
            pTile.body.position.x,
            pTile.body.position.y,
            pTile.body.position.z
          );
          tv.group.quaternion.set(
            pTile.body.quaternion.x,
            pTile.body.quaternion.y,
            pTile.body.quaternion.z,
            pTile.body.quaternion.w
          );

          if (tv.hintTimer > 0) {
            tv.hintTimer -= dt;
            if (tv.hintTimer <= 0) {
              const faceMat = tv.faceMesh.material as THREE.MeshStandardMaterial;
              faceMat.map = getTileFaceTexture(
                tv.letter,
                tv.layer,
                this.maxAnisotropy,
                pTile.docked ? 'docked' : 'normal'
              );
              faceMat.needsUpdate = true;
              tv.rimMaterial.emissive.setHex(0x000000);
              tv.rimMaterial.emissiveIntensity = 0;
            }
          }
        }

        // 3. Sync kinematic & dynamic obstacle visuals
        for (const ov of this.obstacleVisuals) {
          const b = ov.physicsRef.body;
          ov.group.position.set(b.position.x, b.position.y, b.position.z);
          ov.group.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        }

        // 4. Advance pre-allocated instanced shard particles
        let particlesDirty = false;
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          if (!p.active) continue;
          particlesDirty = true;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            this.dummyObj.position.set(0, -20, 0);
            this.dummyObj.scale.setScalar(0.0001);
            this.dummyObj.updateMatrix();
            this.particleMesh.setMatrixAt(i, this.dummyObj.matrix);
          } else {
            p.vel.y -= 14.0 * dt;
            p.pos.addScaledVector(p.vel, dt);
            p.rot.x += p.rotVel.x * dt;
            p.rot.y += p.rotVel.y * dt;
            p.rot.z += p.rotVel.z * dt;
            const fade = 1 - p.life / p.maxLife;
            this.dummyObj.position.copy(p.pos);
            this.dummyObj.rotation.copy(p.rot);
            this.dummyObj.scale.setScalar(Math.max(0.001, p.scale * fade));
            this.dummyObj.updateMatrix();
            this.particleMesh.setMatrixAt(i, this.dummyObj.matrix);
          }
        }
        if (particlesDirty) {
          this.particleMesh.instanceMatrix.needsUpdate = true;
        }

        // 5. Smooth camera reset damping
        if (this.cameraLerpTargetPos && this.cameraLerpTargetLook) {
          const alpha = 1 - Math.exp(-7 * dt);
          this.camera.position.lerp(this.cameraLerpTargetPos, alpha);
          this.controls.target.lerp(this.cameraLerpTargetLook, alpha);
          if (this.camera.position.distanceTo(this.cameraLerpTargetPos) < 0.03) {
            this.camera.position.copy(this.cameraLerpTargetPos);
            this.controls.target.copy(this.cameraLerpTargetLook);
            this.cameraLerpTargetPos = null;
            this.cameraLerpTargetLook = null;
          }
        }

        this.controls.update();
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.feedbackTimeout) window.clearTimeout(this.feedbackTimeout);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);

    this.clearLevelVisuals();
    this.physics.clearLevelBodies();

    this.sharedTileBodyGeo.dispose();
    this.sharedTileRimGeo.dispose();
    this.sharedTileFaceGeo.dispose();
    this.sharedTileBaseGeo.dispose();
    this.sharedTileHitGeo.dispose();
    this.sharedBrassMat.dispose();
    this.sharedDarkPadMat.dispose();
    this.sharedSteelMat.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    disposeCachedTextures();

    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
