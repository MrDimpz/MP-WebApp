import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FACE_ORDER, FACE_PALETTES } from '../data/wordDictionaries';
import {
  Axis,
  CubeSize,
  CubeStatusSnapshot,
  FaceId,
  FaceProgress,
  MoveHint,
  SliceMove,
  WordPuzzleSet,
} from '../types/cube';
import { formatMoveNotation, updateSolutionStack } from '../utils/moveNotation';
import { soundEngine } from '../utils/sound';
import { createContactShadowTexture, TileTextureFactory } from './tileTextures';

interface StickerMeta {
  originFace: FaceId;
  letter: string;
  localNormal: THREE.Vector3;
  localUp: THREE.Vector3;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
}

interface CubieRecord {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  grid: { x: number; y: number; z: number };
  stickers: StickerMeta[];
}

interface QueuedMove {
  move: SliceMove;
  durationMs: number;
  source: 'player' | 'scramble' | 'undo' | 'redo' | 'hint';
}

interface ActiveTurn {
  move: SliceMove;
  durationMs: number;
  elapsedMs: number;
  targetAngle: number;
  cubies: CubieRecord[];
  source: 'player' | 'scramble' | 'undo' | 'redo' | 'hint';
}

interface DragState {
  pointerId: number;
  cubie: CubieRecord;
  hitPointWorld: THREE.Vector3;
  faceNormalWorld: THREE.Vector3;
  startX: number;
  startY: number;
  triggered: boolean;
}

export interface CubeEngineCallbacks {
  onStatusChange: (status: CubeStatusSnapshot) => void;
  onMoveCommit: (info: {
    source: 'player' | 'scramble' | 'undo' | 'redo' | 'hint';
    canUndo: boolean;
    canRedo: boolean;
    stepsRemaining: number;
    newlySolvedWords: number;
    isFullySolved: boolean;
  }) => void;
  onScrambleStateChange: (scrambling: boolean) => void;
  onHintChange: (hint: MoveHint | null) => void;
  onContextLostChange?: (lost: boolean) => void;
}

// Reusable scratch objects (zero per-frame GC allocations)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _mat3 = new THREE.Matrix3();
const _rayNdc = new THREE.Vector2();

const CARDINAL_AXES: THREE.Vector3[] = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];

const WORLD_FACE_NORMALS: THREE.Vector3[] = [
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
];

function snapToCardinal(vec: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  let best = CARDINAL_AXES[0];
  let bestDot = -Infinity;
  for (let i = 0; i < CARDINAL_AXES.length; i++) {
    const d = vec.dot(CARDINAL_AXES[i]);
    if (d > bestDot) {
      bestDot = d;
      best = CARDINAL_AXES[i];
    }
  }
  return out.copy(best);
}

function snapQuaternionTo90Deg(q: THREE.Quaternion): void {
  _mat4.makeRotationFromQuaternion(q);
  const e = _mat4.elements;
  const indices = [0, 1, 2, 4, 5, 6, 8, 9, 10];
  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i];
    const r = Math.round(e[idx]);
    e[idx] = r === 0 ? 0 : r;
  }
  e[3] = 0;
  e[7] = 0;
  e[11] = 0;
  e[12] = 0;
  e[13] = 0;
  e[14] = 0;
  e[15] = 1;
  q.setFromRotationMatrix(_mat4);
  q.normalize();
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Builds a single shared beveled rounded-square tile geometry with clean [0,1]x[0,1] UVs.
 */
function createBeveledTileGeometry(tileWidth: number): THREE.ExtrudeGeometry {
  const half = tileWidth / 2;
  const corner = tileWidth * 0.14;
  const shape = new THREE.Shape();
  shape.moveTo(-half + corner, -half);
  shape.lineTo(half - corner, -half);
  shape.quadraticCurveTo(half, -half, half, -half + corner);
  shape.lineTo(half, half - corner);
  shape.quadraticCurveTo(half, half, half - corner, half);
  shape.lineTo(-half + corner, half);
  shape.quadraticCurveTo(-half, half, -half, half - corner);
  shape.lineTo(-half, -half + corner);
  shape.quadraticCurveTo(-half, -half, -half + corner, -half);

  const bevelSize = tileWidth * 0.025;
  const bevelThickness = 0.008;
  const depth = 0.012;

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 8,
  });

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const fullHalf = half + bevelSize;
  const fullSpan = fullHalf * 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = THREE.MathUtils.clamp((x + fullHalf) / fullSpan, 0, 1);
    const v = THREE.MathUtils.clamp((y + fullHalf) / fullSpan, 0, 1);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const DARK_BG = '#160524';
const LIGHT_BG = '#F4EEF9';

export class CubeEngine {
  private container: HTMLElement;
  private callbacks: CubeEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private envTexture: THREE.Texture | null = null;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private cubeRoot = new THREE.Group();
  private pivot = new THREE.Group();
  private hintGroup = new THREE.Group();
  private shadowPlane: THREE.Mesh;
  private innerCoreMesh: THREE.Mesh | null = null;

  private textureFactory: TileTextureFactory;
  private sharedBodyGeo: RoundedBoxGeometry | null = null;
  private sharedTileGeo: THREE.ExtrudeGeometry | null = null;
  private sharedBodyMat: THREE.MeshPhysicalMaterial;

  private size: CubeSize = 3;
  private puzzleSet: WordPuzzleSet;
  private step = 1.0;
  private cubies: CubieRecord[] = [];
  private hitMeshes: THREE.Object3D[] = [];

  private moveQueue: QueuedMove[] = [];
  private activeTurn: ActiveTurn | null = null;
  private isScrambling = false;
  private undoStack: SliceMove[] = [];
  private redoStack: SliceMove[] = [];
  private solutionStack: SliceMove[] = [];
  private activeHint: MoveHint | null = null;
  private lastSolvedWordCount = 0;

  private dragState: DragState | null = null;
  private activePointers = new Set<number>();
  private lastAspectPortrait = false;
  private cameraTargetPos: THREE.Vector3 | null = null;
  private victorySpinRemaining = 0;

  // Coalesced on-demand render loop with software-WebGL afterDraw pacing
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastFrameTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private resizeRafId = 0;

  constructor(
    container: HTMLElement,
    initialPuzzle: WordPuzzleSet,
    callbacks: CubeEngineCallbacks,
    initialDarkMode = true,
  ) {
    this.container = container;
    this.puzzleSet = initialPuzzle;
    this.size = initialPuzzle.size;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Scene & Studio Environment (The Missing Piece Royal Purple / Ivory Lavender)
    this.scene = new THREE.Scene();
    const bgHex = initialDarkMode ? DARK_BG : LIGHT_BG;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, initialDarkMode ? 0.022 : 0.015);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.envTexture = envRT.texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.camera.position.set(5.4, 4.2, 6.2);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 16;
    this.controls.target.set(0, 0, 0);
    this.controls.addEventListener('change', this.onControlsChange);
    this.controls.addEventListener('start', this.onControlsStart);

    // Three-Point Studio Lighting Rig tuned for Missing Piece Royal Purple & Gold
    this.hemiLight = new THREE.HemisphereLight(
      initialDarkMode ? 0xe9d5ff : 0xffffff,
      initialDarkMode ? 0x2b0948 : 0xd8c8ec,
      initialDarkMode ? 1.0 : 1.15,
    );
    this.scene.add(this.hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5db, 1.75);
    keyLight.position.set(6.5, 9.5, 7.5);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    this.rimLight = new THREE.DirectionalLight(
      initialDarkMode ? 0xf6c915 : 0xc084fc,
      initialDarkMode ? 0.95 : 0.65,
    );
    this.rimLight.position.set(-7.5, 4.5, -8.0);
    this.scene.add(this.rimLight);

    const fillLight = new THREE.DirectionalLight(0xf3e8ff, 0.5);
    fillLight.position.set(-5.0, -6.5, 4.5);
    this.scene.add(fillLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff9eb, 1.15, 7, 7);
      softbox.position.set(0, 8.5, 2.5);
      softbox.lookAt(0, 0, 0);
      this.scene.add(softbox);
    }

    // Contact shadow plinth grounding
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: initialDarkMode ? 0.55 : 0.34,
    });
    this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), shadowMat);
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = -2.85;
    this.scene.add(this.shadowPlane);

    // Root groups
    this.scene.add(this.cubeRoot);
    this.cubeRoot.add(this.pivot);
    this.cubeRoot.add(this.hintGroup);
    this.hintGroup.visible = false;

    // Shared matte deep royal aubergine satin ABS plastic material for cubie bodies
    this.sharedBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b082e,
      roughness: 0.44,
      metalness: 0.12,
      clearcoat: 0.16,
      clearcoatRoughness: 0.36,
    });

    this.textureFactory = new TileTextureFactory(
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    // Build initial cube
    this.rebuildCube(initialPuzzle);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind pointer & context listeners
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.resizeRafId || this.disposed) return;
      this.resizeRafId = requestAnimationFrame(() => {
        this.resizeRafId = 0;
        if (!this.disposed) this.handleResize();
      });
    });
    this.resizeObserver.observe(this.container);

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (!this.disposed) {
          this.refreshAllTileTextures();
        }
      });
    }

    this.requestRender();
  }

  public setDarkMode(darkMode: boolean) {
    if (this.disposed) return;
    const bgHex = darkMode ? DARK_BG : LIGHT_BG;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, darkMode ? 0.022 : 0.015);
    this.hemiLight.color.setHex(darkMode ? 0xe9d5ff : 0xffffff);
    this.hemiLight.groundColor.setHex(darkMode ? 0x2b0948 : 0xd8c8ec);
    this.hemiLight.intensity = darkMode ? 1.0 : 1.15;
    this.rimLight.color.setHex(darkMode ? 0xf6c915 : 0xc084fc);
    this.rimLight.intensity = darkMode ? 0.95 : 0.65;
    const sMat = this.shadowPlane.material as THREE.MeshBasicMaterial;
    sMat.opacity = darkMode ? 0.55 : 0.34;
    this.requestRender();
  }

  private onControlsChange = () => {
    this.requestRender();
  };

  private onControlsStart = () => {
    this.cameraTargetPos = null;
    this.victorySpinRemaining = 0;
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLostChange?.(false);
    this.requestRender();
  };

  private getIdealCameraDistance(): number {
    const base = this.size === 3 ? 8.9 : this.size === 4 ? 9.7 : 10.5;
    const aspect = this.camera.aspect || 1;
    const portraitScale =
      aspect < 0.95 ? Math.min(1.62, 0.95 / Math.max(aspect, 0.46)) : 1;
    return base * portraitScale;
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const nextAspect = width / height;
    const isPortrait = nextAspect < 0.95;

    this.camera.aspect = nextAspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);

    const idealDist = this.getIdealCameraDistance();
    this.controls.minDistance = idealDist * 0.52;
    this.controls.maxDistance = idealDist * 1.95;

    if (isPortrait !== this.lastAspectPortrait) {
      this.lastAspectPortrait = isPortrait;
      const dir = this.camera.position.clone().normalize();
      if (dir.lengthSq() > 0.01) {
        this.cameraTargetPos = dir.multiplyScalar(idealDist);
      }
    }
    this.requestRender();
  }

  private refreshAllTileTextures() {
    this.textureFactory.disposeAll();
    for (const cubie of this.cubies) {
      for (const st of cubie.stickers) {
        const pal = FACE_PALETTES[st.originFace];
        const tex = this.textureFactory.getTileTexture(pal, st.letter);
        st.material.map = tex;
        st.material.needsUpdate = true;
      }
    }
    this.requestRender();
  }

  public rebuildCube(puzzle: WordPuzzleSet): void {
    this.activeTurn = null;
    this.moveQueue = [];
    this.isScrambling = false;
    this.callbacks.onScrambleStateChange(false);
    this.undoStack = [];
    this.redoStack = [];
    this.solutionStack = [];
    this.clearHint(false);
    this.victorySpinRemaining = 0;

    this.puzzleSet = puzzle;
    this.size = puzzle.size;

    const totalCubeWidth = this.size === 3 ? 3.15 : this.size === 4 ? 3.45 : 3.7;
    this.step = totalCubeWidth / this.size;
    const bodySize = this.step * 0.94;
    const tileSize = this.step * 0.81;
    const half = (this.size - 1) / 2;

    this.disposeCubeMeshes();
    this.pivot.position.set(0, 0, 0);
    this.pivot.rotation.set(0, 0, 0);
    this.pivot.quaternion.identity();

    // Inner metallic gold-tinted dark mechanical core
    const coreRadius = totalCubeWidth * 0.42;
    const coreGeo = new THREE.SphereGeometry(coreRadius, 24, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x261038,
      roughness: 0.24,
      metalness: 0.82,
    });
    this.innerCoreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.cubeRoot.add(this.innerCoreMesh);

    this.sharedBodyGeo = new RoundedBoxGeometry(
      bodySize,
      bodySize,
      bodySize,
      3,
      bodySize * 0.095,
    );
    this.sharedTileGeo = createBeveledTileGeometry(tileSize);

    const stickerOffset = bodySize / 2 - 0.002;

    for (let gx = 0; gx < this.size; gx++) {
      for (let gy = 0; gy < this.size; gy++) {
        for (let gz = 0; gz < this.size; gz++) {
          const isExterior =
            gx === 0 ||
            gx === this.size - 1 ||
            gy === 0 ||
            gy === this.size - 1 ||
            gz === 0 ||
            gz === this.size - 1;
          if (!isExterior) continue;

          const group = new THREE.Group();
          const px = (gx - half) * this.step;
          const py = (gy - half) * this.step;
          const pz = (gz - half) * this.step;
          group.position.set(px, py, pz);

          const bodyMesh = new THREE.Mesh(this.sharedBodyGeo, this.sharedBodyMat);
          bodyMesh.castShadow = !this.isSoftwareGl;
          bodyMesh.receiveShadow = !this.isSoftwareGl;

          const record: CubieRecord = {
            group,
            bodyMesh,
            grid: { x: gx, y: gy, z: gz },
            stickers: [],
          };
          bodyMesh.userData.cubie = record;
          group.add(bodyMesh);
          this.hitMeshes.push(bodyMesh);

          const faceChecks: Array<{ face: FaceId; cond: boolean }> = [
            { face: 'F', cond: gz === this.size - 1 },
            { face: 'B', cond: gz === 0 },
            { face: 'R', cond: gx === this.size - 1 },
            { face: 'L', cond: gx === 0 },
            { face: 'U', cond: gy === this.size - 1 },
            { face: 'D', cond: gy === 0 },
          ];

          for (const check of faceChecks) {
            if (!check.cond) continue;
            const pal = FACE_PALETTES[check.face];
            const nVec = new THREE.Vector3(...pal.normal);
            const rVec = new THREE.Vector3(...pal.right);
            const uVec = new THREE.Vector3(...pal.up);

            const centered = new THREE.Vector3(gx - half, gy - half, gz - half);
            const col = Math.round(centered.dot(rVec) + half);
            const row = Math.round(half - centered.dot(uVec));
            const letter = puzzle.faces[check.face][row][col];

            const tex = this.textureFactory.getTileTexture(pal, letter);
            const tileMat = new THREE.MeshPhysicalMaterial({
              map: tex,
              roughness: 0.27,
              metalness: 0.02,
              clearcoat: 0.34,
              clearcoatRoughness: 0.24,
              emissive: new THREE.Color(0x000000),
              emissiveIntensity: 0,
            });

            const tileMesh = new THREE.Mesh(this.sharedTileGeo, tileMat);
            const basis = new THREE.Matrix4().makeBasis(rVec, uVec, nVec);
            tileMesh.quaternion.setFromRotationMatrix(basis);
            tileMesh.position.copy(nVec).multiplyScalar(stickerOffset);
            tileMesh.userData.cubie = record;
            tileMesh.userData.localNormal = nVec;
            tileMesh.castShadow = false;
            tileMesh.receiveShadow = !this.isSoftwareGl;

            group.add(tileMesh);
            this.hitMeshes.push(tileMesh);
            record.stickers.push({
              originFace: check.face,
              letter,
              localNormal: nVec,
              localUp: uVec,
              mesh: tileMesh,
              material: tileMat,
            });
          }

          this.cubeRoot.add(group);
          this.cubies.push(record);
        }
      }
    }

    this.shadowPlane.position.y = -(totalCubeWidth * 0.5) - 1.25;
    const shadowScale = totalCubeWidth / 3.15;
    this.shadowPlane.scale.set(shadowScale, shadowScale, 1);

    const idealDist = this.getIdealCameraDistance();
    this.lastAspectPortrait = this.camera.aspect < 0.95;
    this.controls.minDistance = idealDist * 0.52;
    this.controls.maxDistance = idealDist * 1.95;

    this.focusDefaultCamera(false);
    const status = this.evaluateStatus();
    this.lastSolvedWordCount = status.solvedRowCount;
    this.callbacks.onStatusChange(status);
    this.requestRender();
  }

  private disposeCubeMeshes() {
    for (const cubie of this.cubies) {
      for (const st of cubie.stickers) {
        st.material.dispose();
      }
      this.cubeRoot.remove(cubie.group);
    }
    this.cubies = [];
    this.hitMeshes = [];

    if (this.innerCoreMesh) {
      this.cubeRoot.remove(this.innerCoreMesh);
      this.innerCoreMesh.geometry.dispose();
      (this.innerCoreMesh.material as THREE.Material).dispose();
      this.innerCoreMesh = null;
    }
    if (this.sharedBodyGeo) {
      this.sharedBodyGeo.dispose();
      this.sharedBodyGeo = null;
    }
    if (this.sharedTileGeo) {
      this.sharedTileGeo.dispose();
      this.sharedTileGeo = null;
    }
  }

  public focusDefaultCamera(animate = true) {
    const dist = this.getIdealCameraDistance();
    const target = new THREE.Vector3(0.62, 0.44, 0.65).normalize().multiplyScalar(dist);
    if (animate) {
      this.cameraTargetPos = target;
      this.requestRender();
    } else {
      this.cameraTargetPos = null;
      this.camera.position.copy(target);
      this.camera.lookAt(0, 0, 0);
      this.controls.update();
      this.requestRender();
    }
  }

  public focusFaceNormal(normal: [number, number, number]) {
    const dist = this.getIdealCameraDistance() * 0.96;
    const target = new THREE.Vector3(normal[0], normal[1], normal[2]);
    if (Math.abs(normal[1]) > 0.9) {
      target.z += 0.24;
      target.x += 0.14;
    } else {
      target.y += 0.22;
      target.x += normal[2] !== 0 ? 0.18 : 0;
      target.z += normal[0] !== 0 ? 0.18 : 0;
    }
    target.normalize().multiplyScalar(dist);
    this.cameraTargetPos = target;
    this.requestRender();
  }

  public scramble(): void {
    if (this.isScrambling || this.activeTurn) return;
    this.clearHint(true);
    this.undoStack = [];
    this.redoStack = [];
    this.victorySpinRemaining = 0;

    const moveCount = this.size === 3 ? 16 : this.size === 4 ? 22 : 28;
    const axes: Axis[] = ['x', 'y', 'z'];
    const generated: SliceMove[] = [];

    for (let i = 0; i < moveCount; i++) {
      let candidate: SliceMove;
      let attempts = 0;
      do {
        const axis = axes[Math.floor(Math.random() * 3)];
        const layer = Math.floor(Math.random() * this.size);
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        candidate = { axis, layer, dir };
        attempts++;
      } while (
        attempts < 20 &&
        generated.length > 0 &&
        generated[generated.length - 1].axis === candidate.axis &&
        generated[generated.length - 1].layer === candidate.layer
      );
      generated.push(candidate);
    }

    this.isScrambling = true;
    this.callbacks.onScrambleStateChange(true);
    for (const m of generated) {
      this.moveQueue.push({
        move: m,
        durationMs: this.size === 3 ? 105 : 85,
        source: 'scramble',
      });
    }
    this.processMoveQueue();
  }

  public enqueuePlayerMove(move: SliceMove): boolean {
    if (this.isScrambling || this.activeTurn || this.moveQueue.length > 0) {
      return false;
    }
    this.clearHint(true);
    this.moveQueue.push({ move, durationMs: 240, source: 'player' });
    this.processMoveQueue();
    return true;
  }

  public undo(): boolean {
    if (this.isScrambling || this.activeTurn || this.undoStack.length === 0) {
      return false;
    }
    this.clearHint(true);
    const last = this.undoStack.pop()!;
    this.redoStack.push(last);
    const inverse: SliceMove = {
      axis: last.axis,
      layer: last.layer,
      dir: last.dir === 1 ? -1 : 1,
    };
    this.moveQueue.push({ move: inverse, durationMs: 210, source: 'undo' });
    this.processMoveQueue();
    return true;
  }

  public redo(): boolean {
    if (this.isScrambling || this.activeTurn || this.redoStack.length === 0) {
      return false;
    }
    this.clearHint(true);
    const move = this.redoStack.pop()!;
    this.undoStack.push(move);
    this.moveQueue.push({ move, durationMs: 210, source: 'redo' });
    this.processMoveQueue();
    return true;
  }

  public getCanUndo(): boolean {
    return this.undoStack.length > 0 && !this.isScrambling;
  }

  public getCanRedo(): boolean {
    return this.redoStack.length > 0 && !this.isScrambling;
  }

  public requestHint(): MoveHint | null {
    if (this.isScrambling || this.activeTurn) return null;
    if (this.solutionStack.length === 0) {
      this.clearHint(true);
      return null;
    }
    const nextMove = this.solutionStack[this.solutionStack.length - 1];
    const { notation, description } = formatMoveNotation(nextMove, this.size);
    const hint: MoveHint = {
      move: { ...nextMove },
      notation,
      description,
      stepsRemaining: this.solutionStack.length,
    };
    this.activeHint = hint;
    this.buildHintVisuals(nextMove);
    this.applyTileEmissives();
    this.callbacks.onHintChange(hint);
    this.requestRender();
    return hint;
  }

  public applyActiveHint(): boolean {
    if (this.isScrambling || this.activeTurn) return false;
    const hint = this.activeHint ?? this.requestHint();
    if (!hint) return false;
    const move = { ...hint.move };
    this.clearHint(true);
    this.moveQueue.push({ move, durationMs: 250, source: 'hint' });
    this.processMoveQueue();
    return true;
  }

  public clearHint(notify = true): void {
    const hadHint = this.activeHint !== null;
    this.activeHint = null;
    this.hintGroup.visible = false;
    this.disposeHintChildren();
    if (hadHint) {
      this.applyTileEmissives();
      if (notify) {
        this.callbacks.onHintChange(null);
      }
      this.requestRender();
    }
  }

  private disposeHintChildren() {
    const disposedMats = new Set<THREE.Material>();
    while (this.hintGroup.children.length > 0) {
      const child = this.hintGroup.children[0];
      this.hintGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      });
    }
  }

  /**
   * Renders 4 luminous Missing Piece Metallic Gold curved 3D directional arrows
   * orbiting the exact hinted slice.
   */
  private buildHintVisuals(move: SliceMove) {
    this.disposeHintChildren();
    const half = (this.size - 1) / 2;
    const sliceOffset = (move.layer - half) * this.step;
    const cubeHalfExtent = (this.size * this.step) / 2;
    const ringRadius = cubeHalfExtent * 1.46;

    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xf6c915,
      emissive: 0xd4a437,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.28,
    });

    const ringGeo = new THREE.TorusGeometry(ringRadius, 0.022, 10, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf6c915,
      transparent: true,
      opacity: 0.42,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.hintGroup.add(ringMesh);

    const arcSpan = 0.68;
    for (let i = 0; i < 4; i++) {
      const centerAngle = (i * Math.PI) / 2 + Math.PI / 4;
      const startAngle = centerAngle - (arcSpan / 2) * move.dir;
      const endAngle = centerAngle + (arcSpan / 2) * move.dir;
      const pts: THREE.Vector3[] = [];
      const samples = 14;
      for (let s = 0; s <= samples; s++) {
        const a = THREE.MathUtils.lerp(startAngle, endAngle, s / samples);
        pts.push(new THREE.Vector3(Math.cos(a) * ringRadius, Math.sin(a) * ringRadius, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.055, 10, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, arrowMat);
      this.hintGroup.add(tubeMesh);

      const tipPos = new THREE.Vector3(
        Math.cos(endAngle) * ringRadius,
        Math.sin(endAngle) * ringRadius,
        0,
      );
      const tangent = new THREE.Vector3(
        -Math.sin(endAngle) * move.dir,
        Math.cos(endAngle) * move.dir,
        0,
      ).normalize();
      const coneGeo = new THREE.ConeGeometry(0.145, 0.34, 14);
      const coneMesh = new THREE.Mesh(coneGeo, arrowMat);
      coneMesh.position.copy(tipPos).addScaledVector(tangent, 0.08);
      coneMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      this.hintGroup.add(coneMesh);
    }

    this.hintGroup.position.set(0, 0, 0);
    this.hintGroup.rotation.set(0, 0, 0);
    if (move.axis === 'z') {
      this.hintGroup.position.z = sliceOffset;
    } else if (move.axis === 'x') {
      this.hintGroup.rotation.y = Math.PI / 2;
      this.hintGroup.position.x = sliceOffset;
    } else {
      this.hintGroup.rotation.x = -Math.PI / 2;
      this.hintGroup.position.y = sliceOffset;
    }
    this.hintGroup.visible = true;
  }

  private processMoveQueue() {
    if (this.activeTurn) return;
    const next = this.moveQueue.shift();
    if (!next) {
      if (this.isScrambling) {
        this.isScrambling = false;
        this.callbacks.onScrambleStateChange(false);
      }
      return;
    }

    const { move, durationMs, source } = next;
    const sliceCubies = this.cubies.filter((c) => c.grid[move.axis] === move.layer);

    this.pivot.position.set(0, 0, 0);
    this.pivot.rotation.set(0, 0, 0);
    this.pivot.quaternion.identity();
    this.pivot.updateMatrixWorld();

    for (const c of sliceCubies) {
      this.pivot.attach(c.group);
    }

    this.activeTurn = {
      move,
      durationMs,
      elapsedMs: 0,
      targetAngle: move.dir * (Math.PI / 2),
      cubies: sliceCubies,
      source,
    };

    soundEngine.playTurn(source === 'scramble');
    this.lastFrameTime = performance.now();
    this.requestRender();
  }

  private finishActiveTurn() {
    const turn = this.activeTurn;
    if (!turn) return;
    const { move, targetAngle, cubies, source } = turn;

    this.pivot.rotation[move.axis] = targetAngle;
    this.pivot.updateMatrixWorld(true);

    const half = (this.size - 1) / 2;
    for (const c of cubies) {
      this.cubeRoot.attach(c.group);
      const gx = Math.round(c.group.position.x / this.step + half);
      const gy = Math.round(c.group.position.y / this.step + half);
      const gz = Math.round(c.group.position.z / this.step + half);
      c.grid.x = THREE.MathUtils.clamp(gx, 0, this.size - 1);
      c.grid.y = THREE.MathUtils.clamp(gy, 0, this.size - 1);
      c.grid.z = THREE.MathUtils.clamp(gz, 0, this.size - 1);
      c.group.position.set(
        (c.grid.x - half) * this.step,
        (c.grid.y - half) * this.step,
        (c.grid.z - half) * this.step,
      );
      snapQuaternionTo90Deg(c.group.quaternion);
      c.group.updateMatrixWorld(true);
    }

    this.pivot.rotation.set(0, 0, 0);
    this.pivot.quaternion.identity();
    this.activeTurn = null;

    if (source === 'player' || source === 'hint') {
      this.undoStack.push(move);
      this.redoStack = [];
    }

    this.solutionStack = updateSolutionStack(this.solutionStack, move);

    const status = this.evaluateStatus();
    if (status.isFullySolved) {
      this.solutionStack = [];
    }

    const newlySolvedWords =
      source !== 'scramble'
        ? Math.max(0, status.solvedRowCount - this.lastSolvedWordCount)
        : 0;
    this.lastSolvedWordCount = status.solvedRowCount;

    if (source !== 'scramble') {
      if (status.isFullySolved) {
        soundEngine.playVictory();
        this.victorySpinRemaining = Math.PI * 0.55;
      } else if (newlySolvedWords > 0) {
        soundEngine.playWordSolved();
      }
    }

    this.callbacks.onStatusChange(status);
    this.callbacks.onMoveCommit({
      source,
      canUndo: this.getCanUndo(),
      canRedo: this.getCanRedo(),
      stepsRemaining: this.solutionStack.length,
      newlySolvedWords,
      isFullySolved: status.isFullySolved,
    });

    this.processMoveQueue();
  }

  public evaluateStatus(): CubeStatusSnapshot {
    const half = (this.size - 1) / 2;

    interface WorldStickerInfo {
      sticker: StickerMeta;
      worldNormal: THREE.Vector3;
      worldUp: THREE.Vector3;
      centeredPos: THREE.Vector3;
    }

    const faceBuckets = new Map<string, WorldStickerInfo[]>();
    const normalKey = (v: THREE.Vector3) => `${v.x},${v.y},${v.z}`;
    for (const wn of WORLD_FACE_NORMALS) {
      faceBuckets.set(normalKey(wn), []);
    }

    for (const cubie of this.cubies) {
      const cPos = new THREE.Vector3(
        cubie.grid.x - half,
        cubie.grid.y - half,
        cubie.grid.z - half,
      );
      for (const st of cubie.stickers) {
        const wN = snapToCardinal(
          st.localNormal.clone().applyQuaternion(cubie.group.quaternion),
          new THREE.Vector3(),
        );
        const wU = snapToCardinal(
          st.localUp.clone().applyQuaternion(cubie.group.quaternion),
          new THREE.Vector3(),
        );
        faceBuckets.get(normalKey(wN))?.push({
          sticker: st,
          worldNormal: wN,
          worldUp: wU,
          centeredPos: cPos,
        });
      }
    }

    const solvedStickers = new Set<StickerMeta>();
    const facesResult = {} as Record<FaceId, FaceProgress>;
    let totalSolvedRows = 0;
    let totalSolvedFaces = 0;

    for (const faceId of FACE_ORDER) {
      const targetWords = this.puzzleSet.faces[faceId];
      const pal = FACE_PALETTES[faceId];
      const canonicalNormal = new THREE.Vector3(...pal.normal);
      const canonicalUp = new THREE.Vector3(...pal.up);

      let bestSolvedRows: boolean[] = Array(this.size).fill(false);
      let bestSolvedCount = -1;
      let bestColorMatchScore = -1;
      let bestWorldNormal: [number, number, number] = [...pal.normal];
      let bestSolvedStickerList: StickerMeta[] = [];

      for (const wNormal of WORLD_FACE_NORMALS) {
        const bucket = faceBuckets.get(normalKey(wNormal)) ?? [];
        for (const candUp of CARDINAL_AXES) {
          if (Math.abs(candUp.dot(wNormal)) > 0.1) continue;
          const candRight = new THREE.Vector3().crossVectors(candUp, wNormal);

          const grid: Array<Array<WorldStickerInfo | null>> = Array.from(
            { length: this.size },
            () => Array(this.size).fill(null),
          );
          let matchingColorAndUp = 0;

          for (const item of bucket) {
            const col = Math.round(item.centeredPos.dot(candRight) + half);
            const row = Math.round(half - item.centeredPos.dot(candUp));
            if (row >= 0 && row < this.size && col >= 0 && col < this.size) {
              grid[row][col] = item;
              if (item.sticker.originFace === faceId) {
                matchingColorAndUp += item.worldUp.equals(candUp) ? 2 : 1;
              }
            }
          }

          const rowSolved: boolean[] = [];
          let solvedCount = 0;
          const rowStickers: StickerMeta[] = [];

          for (let r = 0; r < this.size; r++) {
            let ok = true;
            for (let c = 0; c < this.size; c++) {
              const cell = grid[r][c];
              if (
                !cell ||
                cell.sticker.originFace !== faceId ||
                cell.sticker.letter !== targetWords[r][c] ||
                !cell.worldUp.equals(candUp)
              ) {
                ok = false;
                break;
              }
            }
            rowSolved.push(ok);
            if (ok) {
              solvedCount++;
              for (let c = 0; c < this.size; c++) {
                rowStickers.push(grid[r][c]!.sticker);
              }
            }
          }

          const canonicalBonus =
            wNormal.equals(canonicalNormal) && candUp.equals(canonicalUp) ? 0.5 : 0;
          const totalColorScore = matchingColorAndUp + canonicalBonus;

          if (
            solvedCount > bestSolvedCount ||
            (solvedCount === bestSolvedCount && totalColorScore > bestColorMatchScore)
          ) {
            bestSolvedCount = solvedCount;
            bestColorMatchScore = totalColorScore;
            bestSolvedRows = rowSolved;
            bestWorldNormal = [wNormal.x, wNormal.y, wNormal.z];
            bestSolvedStickerList = rowStickers;
          }
        }
      }

      const faceSolved = bestSolvedCount === this.size;
      if (faceSolved) totalSolvedFaces++;
      totalSolvedRows += Math.max(0, bestSolvedCount);
      for (const s of bestSolvedStickerList) {
        solvedStickers.add(s);
      }

      facesResult[faceId] = {
        faceId,
        words: targetWords,
        solvedRows: bestSolvedRows,
        faceSolved,
        currentWorldNormal: bestWorldNormal,
      };
    }

    this.applyTileEmissives(solvedStickers);
    const totalRows = this.size * 6;
    return {
      faces: facesResult,
      totalRows,
      solvedRowCount: totalSolvedRows,
      solvedFaceCount: totalSolvedFaces,
      isFullySolved: totalSolvedFaces === 6,
    };
  }

  private lastSolvedStickerSet = new Set<StickerMeta>();

  private applyTileEmissives(solvedStickers?: Set<StickerMeta>) {
    if (solvedStickers) {
      this.lastSolvedStickerSet = solvedStickers;
    }
    const hintMove = this.activeHint?.move ?? null;
    for (const cubie of this.cubies) {
      const inHintSlice =
        hintMove !== null && cubie.grid[hintMove.axis] === hintMove.layer;
      for (const st of cubie.stickers) {
        if (inHintSlice) {
          st.material.emissive.setHex(0xf6c915);
          st.material.emissiveIntensity = 0.25;
        } else if (this.lastSolvedStickerSet.has(st)) {
          st.material.emissive.setHex(0xffe89e);
          st.material.emissiveIntensity = 0.055;
        } else {
          st.material.emissive.setHex(0x000000);
          st.material.emissiveIntensity = 0;
        }
      }
    }
  }

  private updateRayFromPointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayNdc, this.camera);
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.activePointers.add(e.pointerId);

    if (this.activePointers.size >= 2) {
      this.dragState = null;
      this.controls.enabled = true;
      return;
    }

    if (this.isScrambling || this.activeTurn) return;

    this.updateRayFromPointer(e);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) {
      this.controls.enabled = true;
      return;
    }

    const hit = hits[0];
    const cubie = hit.object.userData.cubie as CubieRecord | undefined;
    if (!cubie || !hit.face) return;

    let worldNormal: THREE.Vector3;
    const localNormal = hit.object.userData.localNormal as THREE.Vector3 | undefined;
    if (localNormal) {
      worldNormal = snapToCardinal(
        localNormal.clone().applyQuaternion(cubie.group.quaternion),
        new THREE.Vector3(),
      );
    } else {
      _mat3.getNormalMatrix(hit.object.matrixWorld);
      worldNormal = snapToCardinal(
        hit.face.normal.clone().applyMatrix3(_mat3).normalize(),
        new THREE.Vector3(),
      );
    }

    this.controls.enabled = false;
    this.cameraTargetPos = null;
    this.victorySpinRemaining = 0;

    this.dragState = {
      pointerId: e.pointerId,
      cubie,
      hitPointWorld: hit.point.clone(),
      faceNormalWorld: worldNormal,
      startX: e.clientX,
      startY: e.clientY,
      triggered: false,
    };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.activePointers.size >= 2) return;
    if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
    if (this.dragState.triggered || this.activeTurn || this.isScrambling) return;

    const dx = e.clientX - this.dragState.startX;
    const dy = e.clientY - this.dragState.startY;
    const dist = Math.hypot(dx, dy);
    const threshold = e.pointerType === 'touch' ? 18 : 14;
    if (dist < threshold) return;

    const dragScreenX = dx / dist;
    const dragScreenY = dy / dist;

    const tangents: THREE.Vector3[] = [];
    const positiveAxes: THREE.Vector3[] = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
    ];
    for (const ax of positiveAxes) {
      if (Math.abs(ax.dot(this.dragState.faceNormalWorld)) < 0.1) {
        tangents.push(ax);
      }
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    const projectToPixels = (worldPt: THREE.Vector3, out: THREE.Vector3) => {
      out.copy(worldPt).project(this.camera);
      out.x = (out.x + 1) * 0.5 * rect.width;
      out.y = (-out.y + 1) * 0.5 * rect.height;
      return out;
    };

    const p0 = projectToPixels(this.dragState.hitPointWorld, _vA);
    let bestTangent = tangents[0];
    let bestSignedDot = 0;

    for (const tAxis of tangents) {
      _vB.copy(this.dragState.hitPointWorld).addScaledVector(tAxis, 0.5);
      const p1 = projectToPixels(_vB, _vC);
      const sx = p1.x - p0.x;
      const sy = p1.y - p0.y;
      const sLen = Math.hypot(sx, sy);
      if (sLen < 1e-4) continue;
      const dot = (sx / sLen) * dragScreenX + (sy / sLen) * dragScreenY;
      if (Math.abs(dot) > Math.abs(bestSignedDot)) {
        bestSignedDot = dot;
        bestTangent = tAxis;
      }
    }

    if (Math.abs(bestSignedDot) < 0.25) return;

    const dragDirWorld = _vD
      .copy(bestTangent)
      .multiplyScalar(bestSignedDot >= 0 ? 1 : -1);

    const rotAxisVec = new THREE.Vector3().crossVectors(
      this.dragState.faceNormalWorld,
      dragDirWorld,
    );

    let axis: Axis = 'x';
    let dir: 1 | -1 = 1;
    if (Math.abs(rotAxisVec.x) > 0.5) {
      axis = 'x';
      dir = rotAxisVec.x > 0 ? 1 : -1;
    } else if (Math.abs(rotAxisVec.y) > 0.5) {
      axis = 'y';
      dir = rotAxisVec.y > 0 ? 1 : -1;
    } else {
      axis = 'z';
      dir = rotAxisVec.z > 0 ? 1 : -1;
    }

    const layer = this.dragState.cubie.grid[axis];
    this.dragState.triggered = true;

    if (e.pointerType === 'touch' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore if unsupported
      }
    }

    this.enqueuePlayerMove({ axis, layer, dir });
  };

  private onPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.dragState && e.pointerId === this.dragState.pointerId) {
      this.dragState = null;
      this.controls.enabled = true;
    } else if (this.activePointers.size === 0) {
      this.controls.enabled = true;
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;

    this.frameId = requestAnimationFrame((now) => {
      if (this.disposed) return;
      this.renderDirty = false;
      const dt = Math.min((now - (this.lastFrameTime || now)) / 1000, 0.08);
      this.lastFrameTime = now;

      let keepAnimating = false;

      if (this.activeTurn) {
        this.activeTurn.elapsedMs += dt * 1000;
        const t = Math.min(this.activeTurn.elapsedMs / this.activeTurn.durationMs, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        this.pivot.rotation[this.activeTurn.move.axis] =
          this.activeTurn.targetAngle * eased;
        if (t >= 1) {
          this.finishActiveTurn();
          keepAnimating = Boolean(this.activeTurn);
        } else {
          keepAnimating = true;
        }
      }

      if (this.cameraTargetPos) {
        const alpha = 1 - Math.exp(-7.5 * dt);
        this.camera.position.lerp(this.cameraTargetPos, alpha);
        this.camera.lookAt(0, 0, 0);
        if (this.camera.position.distanceTo(this.cameraTargetPos) < 0.03) {
          this.camera.position.copy(this.cameraTargetPos);
          this.cameraTargetPos = null;
        } else {
          keepAnimating = true;
        }
      }

      if (this.victorySpinRemaining > 0.005) {
        const stepAngle = Math.min(this.victorySpinRemaining, dt * 1.15);
        this.victorySpinRemaining -= stepAngle;
        this.camera.position.applyAxisAngle(CARDINAL_AXES[2], stepAngle);
        this.camera.lookAt(0, 0, 0);
        keepAnimating = true;
      }

      if (this.activeHint && this.hintGroup.visible && !this.isSoftwareGl) {
        const pulse = 1 + Math.sin(now * 0.0045) * 0.025;
        this.hintGroup.scale.set(pulse, pulse, pulse);
        keepAnimating = true;
      }

      const controlsMoved = this.controls.update();
      if (controlsMoved && !this.isSoftwareGl) {
        keepAnimating = true;
      }

      this.renderer.render(this.scene, this.camera);

      const done = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || keepAnimating) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    cancelAnimationFrame(this.resizeRafId);
    this.resizeRafId = 0;
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.removeEventListener('change', this.onControlsChange);
    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();

    this.disposeCubeMeshes();
    this.disposeHintChildren();
    this.sharedBodyMat.dispose();
    this.textureFactory.disposeAll();

    this.shadowPlane.geometry.dispose();
    const sMat = this.shadowPlane.material as THREE.MeshBasicMaterial;
    sMat.map?.dispose();
    sMat.dispose();
    this.envTexture?.dispose();
    const gl = this.renderer.getContext();
    this.renderer.dispose();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
