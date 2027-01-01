import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BroadcastMode,
  CameraPose,
  CityThemeId,
  GamePhase,
  PieceDropCommand,
  PlayerPlot,
  ProjectedLabel,
} from '../types/game';
import {
  CITY_THEMES,
  CityThemeConfig,
  ThemeShaderUniforms,
  applyThemeProceduralShader,
  createFacadeTextures,
  createThemedBoardTexture,
} from './themes';
import {
  FacadeTexturePair,
  MAX_BUILDING_TIER,
  buildRealisticBuildingForLevel,
  createContactShadowTexture,
  createExcavationHoleVisual,
  createRoundedRectShape,
  createStreetLamp,
  getBuildingTopHeight,
} from './puzzleGeometry';

// Reusable module-scope math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _targetVec3 = new THREE.Vector3();
const _camGoalVec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface SpringPieceAnim {
  obj: THREE.Object3D;
  targetY: number;
  currentY: number;
  velocityY: number;
  delayRemaining: number;
  hasLanded: boolean;
  isGolden: boolean;
  level: number;
  worldX: number;
  worldZ: number;
  slotIndex: number;
  replacePreviousGroup: THREE.Group | null;
}

interface PlotSlot {
  plotIndex: number;
  row: number;
  col: number;
  worldX: number;
  worldZ: number;
  root: THREE.Group;
  missingVisual: THREE.Group;
  holoGroup: THREE.Group;
  dashedBorder: THREE.LineLoop;
  builtGroup: THREE.Group;
  builtLevel: number;
  swayTrees: THREE.Group[];
  trophyGroup: THREE.Group | null;
  beaconMeshes: THREE.Mesh[];
  spinRings: THREE.Object3D[];
  highlightRing: THREE.Mesh;
  highlightOpacity: number;
}

interface BurstParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

const PLOT_SPACING = 3.55;
const PLOT_SIZE = 2.48;
const MAX_PARTICLES = 260;

export interface CityEngineCallbacks {
  onPieceLanded?: (level: number, isGolden: boolean) => void;
  onProjectedLabels?: (labels: ProjectedLabel[]) => void;
  onCameraPoseChange?: (pose: CameraPose | null) => void;
}

export class QuizCityEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private callbacks: CityEngineCallbacks;

  private gridSize: 4 | 5 = 4;
  private themeId: CityThemeId = 'blueprint-cream';
  private theme: CityThemeConfig = CITY_THEMES['blueprint-cream'];
  private shaderUniforms: ThemeShaderUniforms;
  private facadeTextures: FacadeTexturePair;

  // Dynamic Lighting Rig
  private hemiLight: THREE.HemisphereLight;
  private keySun: THREE.DirectionalLight;
  private coolRim: THREE.DirectionalLight;

  private islandRoot: THREE.Group;
  private blueprintGridGroup: THREE.Group;
  private blueprintGridVisible = true;
  private plotSlots: PlotSlot[] = [];
  private activeDrops: SpringPieceAnim[] = [];

  // Particle burst InstancedMesh pool
  private particleMesh: THREE.InstancedMesh;
  private particles: BurstParticle[] = [];

  // Floating ambient dust motes
  private dustPoints: THREE.Points;
  private dustBaseY: Float32Array;

  // Smart Auto-Director Camera State
  private phase: GamePhase = 'LOBBY';
  private userControlling = false;
  private userIdleTimer = 0;
  private inspectMode = false;
  private externalCameraPose: CameraPose | null = null;
  private lastPoseEmitAt = 0;
  private lastEmittedPoseKey = '';
  private autoOrbitAngle = Math.PI * 0.25;
  private focusTarget = new THREE.Vector3(0, 0.8, 0);
  private focusDistance = 22.5;
  private focusElevation = 15.0;

  // Animation loop state
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private resizeObserver: ResizeObserver;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private broadcastMode: BroadcastMode = '16:9';

  private activePlotsMap = new Map<number, PlayerPlot>();

  constructor(
    container: HTMLElement,
    gridSize: 4 | 5,
    initialTheme: CityThemeId = 'blueprint-cream',
    callbacks: CityEngineCallbacks = {},
  ) {
    this.container = container;
    this.gridSize = gridSize;
    this.themeId = initialTheme;
    this.theme = CITY_THEMES[initialTheme];
    this.callbacks = callbacks;

    this.shaderUniforms = {
      uTime: { value: 0 },
      uMode: { value: this.theme.shaderMode },
      uAccentColor: { value: new THREE.Color(this.theme.shaderTintHex) },
    };

    // 1. Detect software WebGL via GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer (alpha: true for Chroma Overlay support)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.theme.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // 3. Scene, Atmosphere & Studio PMREM Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.skyHex);
    this.scene.fog = new THREE.FogExp2(this.theme.fogHex, this.theme.fogDensity);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmremGenerator.dispose();

    // 4. Camera & OrbitControls (scaled comfortably for towering skyscrapers!)
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 180);
    this.camera.position.set(17, 15.5, 17);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minDistance = 9.5;
    this.controls.maxDistance = 64;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.7;
    this.controls.target.set(0, 0.8, 0);

    this.controls.addEventListener('start', () => {
      this.userControlling = true;
      this.userIdleTimer = 0;
    });
    this.controls.addEventListener('end', () => {
      this.userIdleTimer = 0;
    });

    // 5. Balanced 3-Point Theme-Responsive Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(
      this.theme.hemiSkyHex,
      this.theme.hemiGroundHex,
      this.theme.hemiIntensity,
    );
    this.hemiLight.position.set(0, 35, 0);
    this.scene.add(this.hemiLight);

    this.keySun = new THREE.DirectionalLight(
      this.theme.sunHex,
      this.theme.sunIntensity,
    );
    this.keySun.position.set(16, 28, 14);
    this.keySun.castShadow = !this.isSoftwareGl;
    this.keySun.shadow.mapSize.set(2048, 2048);
    const d = 17;
    this.keySun.shadow.camera.left = -d;
    this.keySun.shadow.camera.right = d;
    this.keySun.shadow.camera.top = d;
    this.keySun.shadow.camera.bottom = -d;
    this.keySun.shadow.camera.near = 4;
    this.keySun.shadow.camera.far = 65;
    this.keySun.shadow.bias = -0.0005;
    this.keySun.shadow.normalBias = 0.025;
    this.keySun.shadow.radius = 3;
    this.scene.add(this.keySun);

    this.coolRim = new THREE.DirectionalLight(
      this.theme.rimHex,
      this.theme.rimIntensity,
    );
    this.coolRim.position.set(-16, 12, -14);
    this.scene.add(this.coolRim);

    // 6. Procedural Facade Textures + Diorama Island & Roads
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.facadeTextures = createFacadeTextures(this.theme, maxAniso);

    this.islandRoot = new THREE.Group();
    this.blueprintGridGroup = new THREE.Group();
    this.scene.add(this.islandRoot);
    this.buildIslandBoard(this.gridSize);

    // 7. Pre-allocated 3D Sparkle/Dust Particle Burst Pool
    const particleGeo = new THREE.OctahedronGeometry(0.12, 0);
    const particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.25,
    });
    this.particleMesh = new THREE.InstancedMesh(
      particleGeo,
      particleMat,
      MAX_PARTICLES,
    );
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 0,
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    // 8. Floating Ambient Dust Motes / Neon Sparks / Stars
    const moteCount = 110;
    const motePositions = new Float32Array(moteCount * 3);
    this.dustBaseY = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 30;
      const y = 1.0 + Math.random() * 11.5;
      motePositions[i * 3 + 1] = y;
      this.dustBaseY[i] = y;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(motePositions, 3),
    );
    const moteMat = new THREE.PointsMaterial({
      color: this.theme.dustMoteHex,
      size: 0.15,
      transparent: true,
      opacity: 0.6,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.dustPoints);

    // 9. Resize handling
    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => this.disposeMaterial(m));
      } else if (mat) {
        this.disposeMaterial(mat);
      }
    });
  }

  private disposeMaterial(mat: THREE.Material) {
    const std = mat as THREE.MeshStandardMaterial;
    if (std.map && std.map !== this.facadeTextures.map) std.map.dispose();
    if (std.emissiveMap && std.emissiveMap !== this.facadeTextures.emissiveMap) {
      std.emissiveMap.dispose();
    }
    mat.dispose();
  }

  private clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      this.disposeObject(child);
    }
  }

  /**
   * Switches the 3D visual theme live — updates shaders, lighting, atmosphere, road decor, and re-skins all buildings!
   */
  public setTheme(nextThemeId: CityThemeId) {
    if (nextThemeId === this.themeId) return;
    this.themeId = nextThemeId;
    this.theme = CITY_THEMES[nextThemeId];

    // Update live procedural GLSL shader uniforms
    this.shaderUniforms.uMode.value = this.theme.shaderMode;
    this.shaderUniforms.uAccentColor.value.setHex(this.theme.shaderTintHex);

    // Update lighting & exposure
    this.hemiLight.color.setHex(this.theme.hemiSkyHex);
    this.hemiLight.groundColor.setHex(this.theme.hemiGroundHex);
    this.hemiLight.intensity = this.theme.hemiIntensity;
    this.keySun.color.setHex(this.theme.sunHex);
    this.keySun.intensity = this.theme.sunIntensity;
    this.coolRim.color.setHex(this.theme.rimHex);
    this.coolRim.intensity = this.theme.rimIntensity;
    this.renderer.toneMappingExposure = this.theme.exposure;

    // Update dust mote tint
    (this.dustPoints.material as THREE.PointsMaterial).color.setHex(
      this.theme.dustMoteHex,
    );

    // Update sky/fog unless Chroma transparent mode is active
    if (this.broadcastMode !== 'chroma') {
      const bg = new THREE.Color(this.theme.skyHex);
      this.scene.background = bg;
      this.scene.fog = new THREE.FogExp2(this.theme.fogHex, this.theme.fogDensity);
      this.renderer.setClearColor(bg, 1);
    }

    // Regenerate theme procedural skyscraper facade textures
    this.facadeTextures.map.dispose();
    this.facadeTextures.emissiveMap.dispose();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.facadeTextures = createFacadeTextures(this.theme, maxAniso);

    // Rebuild board + re-hydrate all existing buildings cleanly in the new theme
    this.activeDrops = [];
    this.buildIslandBoard(this.gridSize);
    this.rehydrateBuiltPlots();
  }

  public rebuildGrid(newGridSize: 4 | 5) {
    if (newGridSize === this.gridSize && this.plotSlots.length > 0) return;
    this.gridSize = newGridSize;
    this.activeDrops = [];
    this.buildIslandBoard(newGridSize);
    this.focusDistance = newGridSize === 5 ? 27 : 22.5;
    this.focusElevation = newGridSize === 5 ? 18 : 15;
    this.rehydrateBuiltPlots();
  }

  private rehydrateBuiltPlots() {
    this.activePlotsMap.forEach((plot) => {
      const slot = this.plotSlots[plot.plotIndex];
      if (!slot || plot.pieces <= 0) return;
      const level = Math.min(plot.pieces, MAX_BUILDING_TIER);
      const assembly = buildRealisticBuildingForLevel(
        level,
        PLOT_SIZE,
        slot.plotIndex,
        plot.colorHex,
        plot.accentHex,
        this.theme,
        this.facadeTextures,
        this.shaderUniforms,
        plot.goldenPieces > 0,
      );
      slot.builtGroup.add(assembly.root);
      slot.builtLevel = level;
      slot.swayTrees = assembly.swayTrees;
      slot.trophyGroup = assembly.trophyGroup;
      slot.beaconMeshes = assembly.beaconMeshes;
      slot.spinRings = assembly.spinRings;
      slot.missingVisual.visible = false;
    });
  }

  private buildIslandBoard(gridSize: number) {
    this.clearGroup(this.islandRoot);
    this.plotSlots = [];
    this.blueprintGridGroup = new THREE.Group();

    const boardSpan = gridSize * PLOT_SPACING + 2.2;
    const halfSpan = boardSpan / 2;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const boardTex = createThemedBoardTexture(this.theme, maxAniso);

    // 1. Floating Diorama Top Slab (with live theme procedural shader!)
    const topShape = createRoundedRectShape(boardSpan, boardSpan, 0.95);
    const topGeo = new THREE.ExtrudeGeometry(topShape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.11,
      bevelSegments: 3,
    });
    topGeo.rotateX(-Math.PI / 2);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: boardTex,
      roughness: this.theme.id === 'cyberpunk-neon' ? 0.48 : 0.78,
      metalness: this.theme.id === 'space-colony' ? 0.35 : 0.05,
    });
    applyThemeProceduralShader(topMat, this.shaderUniforms, 'board');
    const topSlab = new THREE.Mesh(topGeo, topMat);
    topSlab.position.y = -0.57;
    topSlab.receiveShadow = true;
    topSlab.castShadow = true;
    this.islandRoot.add(topSlab);

    // 2. Sculpted Floating Architectural Plinth Underside
    const underLayer1 = new THREE.Mesh(
      new THREE.CylinderGeometry(halfSpan * 1.24, halfSpan * 1.04, 0.65, 4),
      new THREE.MeshStandardMaterial({
        color: this.theme.plinthUpperHex,
        roughness: 0.78,
        metalness: this.theme.steelMetalness * 0.35,
      }),
    );
    underLayer1.rotation.y = Math.PI / 4;
    underLayer1.position.y = -0.9;
    underLayer1.castShadow = true;
    this.islandRoot.add(underLayer1);

    const underLayer2 = new THREE.Mesh(
      new THREE.CylinderGeometry(halfSpan * 1.0, halfSpan * 0.62, 0.95, 4),
      new THREE.MeshStandardMaterial({
        color: this.theme.plinthLowerHex,
        roughness: 0.84,
        metalness: this.theme.steelMetalness * 0.35,
      }),
    );
    underLayer2.rotation.y = Math.PI / 4;
    underLayer2.position.y = -1.65;
    this.islandRoot.add(underLayer2);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(boardSpan * 1.35, boardSpan * 1.35),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: this.theme.isDark ? 0.32 : 0.55,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -2.55;
    this.islandRoot.add(contactShadow);

    // 3. Rich Grid Decoration: Roads, Curbs, Crosswalks, Intersection Plazas & Streetlamps!
    this.buildRoadNetworkAndDecor(gridSize, boardSpan, halfSpan);

    // 4. Toggleable Blueprint Grid Lines Overlay
    const gridHelper = new THREE.GridHelper(
      boardSpan - 0.5,
      gridSize * 4,
      this.theme.outlineHex,
      this.theme.holoHex,
    );
    gridHelper.position.y = 0.032;
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = this.theme.isDark ? 0.32 : 0.24;
      m.depthWrite = false;
    });
    this.blueprintGridGroup.add(gridHelper);
    this.blueprintGridGroup.visible = this.blueprintGridVisible;
    this.islandRoot.add(this.blueprintGridGroup);

    // 5. Create Individual Player Plots (starting as realistic Excavation Holes in the Ground!)
    let idx = 0;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const worldX = (c - (gridSize - 1) / 2) * PLOT_SPACING;
        const worldZ = (r - (gridSize - 1) / 2) * PLOT_SPACING;

        const root = new THREE.Group();
        root.position.set(worldX, 0, worldZ);

        const { root: missingVisual, holoGroup, dashedBorder } =
          createExcavationHoleVisual(PLOT_SIZE, idx, this.theme);
        root.add(missingVisual);

        const builtGroup = new THREE.Group();
        root.add(builtGroup);

        const highlightRing = new THREE.Mesh(
          new THREE.RingGeometry(1.18, 1.38, 32),
          new THREE.MeshBasicMaterial({
            color: this.theme.outlineHex,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        highlightRing.rotation.x = -Math.PI / 2;
        highlightRing.position.y = 0.06;
        root.add(highlightRing);

        this.islandRoot.add(root);

        this.plotSlots.push({
          plotIndex: idx,
          row: r,
          col: c,
          worldX,
          worldZ,
          root,
          missingVisual,
          holoGroup,
          dashedBorder,
          builtGroup,
          builtLevel: 0,
          swayTrees: [],
          trophyGroup: null,
          beaconMeshes: [],
          spinRings: [],
          highlightRing,
          highlightOpacity: 0,
        });
        idx++;
      }
    }
  }

  /**
   * Builds detailed city grid roads: asphalt/stone roadbeds, raised curbs, dashed lane dividers,
   * intersection zebra crosswalks, central intersection medallions/manholes, roadside streetlamps,
   * and theme-appropriate perimeter props (planters, neon pylons, stone bollards, solar beacons).
   */
  private buildRoadNetworkAndDecor(
    gridSize: number,
    boardSpan: number,
    halfSpan: number,
  ) {
    const roadGroup = new THREE.Group();
    const roadWidth = 0.72;
    const curbWidth = 0.08;
    const roadLen = boardSpan - 1.15;

    const roadMat = new THREE.MeshStandardMaterial({
      color: this.theme.roadSurfaceHex,
      roughness: this.theme.id === 'cyberpunk-neon' ? 0.34 : 0.84,
      metalness: this.theme.id === 'cyberpunk-neon' ? 0.35 : 0.04,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: this.theme.roadCurbHex,
      roughness: 0.72,
      metalness: this.theme.steelMetalness * 0.3,
    });
    const markingMat = new THREE.MeshStandardMaterial({
      color: this.theme.roadMarkingHex,
      emissive: this.theme.isDark ? this.theme.roadMarkingHex : 0x000000,
      emissiveIntensity: this.theme.isDark ? 0.75 : 0,
      roughness: 0.5,
    });
    const neonEdgeMat = new THREE.MeshStandardMaterial({
      color: this.theme.roadAccentEmissiveHex,
      emissive: this.theme.roadAccentEmissiveHex,
      emissiveIntensity: this.theme.roadAccentIntensity,
      roughness: 0.3,
    });

    const roadLines: number[] = [];
    for (let i = 0; i <= gridSize; i++) {
      roadLines.push((i - gridSize / 2) * PLOT_SPACING);
    }

    // 1. Roadbeds + Raised Curbs + Dashed Lane Markings
    roadLines.forEach((offset) => {
      // North-South Avenue (along Z)
      const roadZ = new THREE.Mesh(
        new THREE.BoxGeometry(roadWidth, 0.03, roadLen),
        roadMat,
      );
      roadZ.position.set(offset, 0.012, 0);
      roadZ.receiveShadow = true;
      roadGroup.add(roadZ);

      // East-West Street (along X)
      const roadX = new THREE.Mesh(
        new THREE.BoxGeometry(roadLen, 0.03, roadWidth),
        roadMat,
      );
      roadX.position.set(0, 0.013, offset);
      roadX.receiveShadow = true;
      roadGroup.add(roadX);

      // Raised side curbs (or glowing neon conduit strips in Cyberpunk / Space)
      [-1, 1].forEach((side) => {
        const curbZ = new THREE.Mesh(
          new THREE.BoxGeometry(curbWidth, 0.055, roadLen),
          this.theme.isDark ? neonEdgeMat : curbMat,
        );
        curbZ.position.set(offset + side * (roadWidth / 2 + curbWidth / 2), 0.025, 0);
        curbZ.receiveShadow = true;
        roadGroup.add(curbZ);

        const curbX = new THREE.Mesh(
          new THREE.BoxGeometry(roadLen, 0.055, curbWidth),
          this.theme.isDark ? neonEdgeMat : curbMat,
        );
        curbX.position.set(0, 0.026, offset + side * (roadWidth / 2 + curbWidth / 2));
        curbX.receiveShadow = true;
        roadGroup.add(curbX);
      });

      // Center dashed lane markers between intersections
      for (let cell = 0; cell < gridSize; cell++) {
        const cellCenter = (cell - (gridSize - 1) / 2) * PLOT_SPACING;
        [-0.78, 0, 0.78].forEach((segOff) => {
          const dashZ = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, 0.01, 0.36),
            markingMat,
          );
          dashZ.position.set(offset, 0.032, cellCenter + segOff);
          roadGroup.add(dashZ);

          const dashX = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.01, 0.055),
            markingMat,
          );
          dashX.position.set(cellCenter + segOff, 0.033, offset);
          roadGroup.add(dashX);
        });
      }
    });

    // 2. Intersection Plazas, Zebra Crosswalks, Manhole/Drain Discs & Corner Streetlamps
    roadLines.forEach((rx, ix) => {
      roadLines.forEach((rz, iz) => {
        // Intersection square cap
        const plaza = new THREE.Mesh(
          new THREE.BoxGeometry(roadWidth + 0.04, 0.034, roadWidth + 0.04),
          roadMat,
        );
        plaza.position.set(rx, 0.016, rz);
        plaza.receiveShadow = true;
        roadGroup.add(plaza);

        // Central manhole / roundabout emblem at interior intersections
        const isInterior =
          ix > 0 && ix < gridSize && iz > 0 && iz < gridSize;
        if (isInterior) {
          const emblem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.016, 12),
            this.theme.isDark ? neonEdgeMat : curbMat,
          );
          emblem.position.set(rx, 0.036, rz);
          roadGroup.add(emblem);
        }

        // Zebra crosswalk stripes on approaches leading into interior intersections
        const stripeOffsets = [-0.2, 0, 0.2];
        if (iz < gridSize) {
          stripeOffsets.forEach((sx) => {
            const stripe = new THREE.Mesh(
              new THREE.BoxGeometry(0.09, 0.01, 0.24),
              markingMat,
            );
            stripe.position.set(rx + sx, 0.036, rz + 0.52);
            roadGroup.add(stripe);
          });
        }
        if (iz > 0) {
          stripeOffsets.forEach((sx) => {
            const stripe = new THREE.Mesh(
              new THREE.BoxGeometry(0.09, 0.01, 0.24),
              markingMat,
            );
            stripe.position.set(rx + sx, 0.036, rz - 0.52);
            roadGroup.add(stripe);
          });
        }
        if (ix < gridSize) {
          stripeOffsets.forEach((sz) => {
            const stripe = new THREE.Mesh(
              new THREE.BoxGeometry(0.24, 0.01, 0.09),
              markingMat,
            );
            stripe.position.set(rx + 0.52, 0.036, rz + sz);
            roadGroup.add(stripe);
          });
        }
        if (ix > 0) {
          stripeOffsets.forEach((sz) => {
            const stripe = new THREE.Mesh(
              new THREE.BoxGeometry(0.24, 0.01, 0.09),
              markingMat,
            );
            stripe.position.set(rx - 0.52, 0.036, rz + sz);
            roadGroup.add(stripe);
          });
        }

        // Place elegant streetlamps at alternating road intersections so the city glows warmly
        if ((ix + iz) % 2 === 0 && (ix === 0 || ix === gridSize || iz === 0 || iz === gridSize)) {
          const lamp = createStreetLamp(this.theme, 0.92);
          const dirX = ix === 0 ? -0.48 : ix === gridSize ? 0.48 : 0.48;
          const dirZ = iz === 0 ? -0.48 : iz === gridSize ? 0.48 : 0.48;
          lamp.position.set(rx + dirX, 0.02, rz + dirZ);
          lamp.rotation.y = Math.atan2(-dirZ, -dirX);
          roadGroup.add(lamp);
        }
      });
    });

    // 3. Perimeter Corner Beacons / Theme Landmarks
    const cornerDist = halfSpan - 0.48;
    [
      [-cornerDist, -cornerDist],
      [cornerDist, -cornerDist],
      [-cornerDist, cornerDist],
      [cornerDist, cornerDist],
    ].forEach(([cx, cz]) => {
      const bollard = new THREE.Group();
      bollard.position.set(cx, 0, cz);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.24, 0.28, 8),
        curbMat,
      );
      ped.position.y = 0.14;
      ped.castShadow = true;
      bollard.add(ped);

      const cap = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        neonEdgeMat,
      );
      cap.position.y = 0.4;
      bollard.add(cap);

      roadGroup.add(bollard);
    });

    this.islandRoot.add(roadGroup);
  }

  public setBlueprintGridVisible(visible: boolean) {
    this.blueprintGridVisible = visible;
    this.blueprintGridGroup.visible = visible;
  }

  public setBroadcastMode(mode: BroadcastMode) {
    this.broadcastMode = mode;
    if (mode === 'chroma') {
      this.scene.background = null;
      this.scene.fog = null;
      this.renderer.setClearColor(0x000000, 0);
    } else {
      const bg = new THREE.Color(this.theme.skyHex);
      this.scene.background = bg;
      this.scene.fog = new THREE.FogExp2(this.theme.fogHex, this.theme.fogDensity);
      this.renderer.setClearColor(bg, 1);
    }
    requestAnimationFrame(() => this.handleResize());
  }

  public setGamePhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'REVEAL' || phase === 'CITY_COMPLETE') {
      this.userControlling = false;
    }
    const maxBuiltLevel = this.plotSlots.reduce(
      (max, s) => Math.max(max, s.builtLevel),
      0,
    );
    const maxH = getBuildingTopHeight(maxBuiltLevel);
    const extraZoom = Math.max(0, (maxH - 4) * 0.85);

    if (phase === 'LOBBY' || phase === 'QUESTION') {
      this.focusTarget.set(0, Math.min(1.1 + extraZoom * 0.28, 4.5), 0);
      this.focusDistance = (this.gridSize === 5 ? 27 : 22.5) + extraZoom;
      this.focusElevation = (this.gridSize === 5 ? 17.5 : 14.8) + extraZoom * 0.55;
    }
    if (phase === 'CITY_COMPLETE') {
      this.focusTarget.set(0, Math.min(2.2 + extraZoom * 0.35, 5.5), 0);
      this.focusDistance = (this.gridSize === 5 ? 25 : 21) + extraZoom * 1.1;
      this.focusElevation = 13.5 + extraZoom * 0.65;
    }
  }

  public syncPlots(plots: PlayerPlot[]) {
    this.activePlotsMap.clear();
    for (const p of plots) {
      this.activePlotsMap.set(p.plotIndex, p);
    }

    // Clear 3D buildings from any plot removed from state (e.g. bots cleared when LIVE connects)
    for (const slot of this.plotSlots) {
      if (!this.activePlotsMap.has(slot.plotIndex) && slot.builtLevel > 0) {
        this.clearGroup(slot.builtGroup);
        slot.builtLevel = 0;
        slot.swayTrees = [];
        slot.trophyGroup = null;
        slot.beaconMeshes = [];
        slot.spinRings = [];
        slot.missingVisual.visible = true;
      }
    }

    // Cancel any in-flight piece drop animations targeting removed plots
    if (this.activeDrops.length > 0) {
      this.activeDrops = this.activeDrops.filter((drop) => {
        if (this.activePlotsMap.has(drop.slotIndex)) return true;
        drop.obj.parent?.remove(drop.obj);
        return false;
      });
    }
  }

  public resetCity(gridSize: 4 | 5) {
    this.activeDrops = [];
    this.activePlotsMap.clear();
    this.gridSize = gridSize;
    this.buildIslandBoard(gridSize);
    this.focusTarget.set(0, 0.8, 0);
    this.focusDistance = gridSize === 5 ? 27 : 22.5;
    this.focusElevation = gridSize === 5 ? 17.5 : 14.8;
    this.userControlling = false;
  }

  /**
   * Triggers dramatic physical spring-bounce upgrades onto plots!
   * Each point upgrades the plot cleanly from Hole -> Tent -> Cottage -> Townhouse -> Apartment -> High-Rise -> Skyscraper -> Megatall Spire.
   */
  public triggerPieceDrops(commands: PieceDropCommand[]) {
    if (commands.length === 0) return;

    const heroSlot = this.plotSlots[commands[0].plotIndex];
    if (heroSlot) {
      const heroHeight = getBuildingTopHeight(
        Math.min(commands[0].newPieces, MAX_BUILDING_TIER),
      );
      this.focusTarget.set(
        heroSlot.worldX * 0.5,
        Math.min(heroHeight * 0.42, 6.2),
        heroSlot.worldZ * 0.5,
      );
      this.focusDistance = Math.max(
        this.gridSize === 5 ? 22 : 18.2,
        heroHeight * 1.55 + 8,
      );
      this.focusElevation = Math.max(12.2, heroHeight + 5.8);
    }

    for (const cmd of commands) {
      const slot = this.plotSlots[cmd.plotIndex];
      if (!slot) continue;

      const targetLevel = Math.min(cmd.newPieces, MAX_BUILDING_TIER);
      const plotData = this.activePlotsMap.get(cmd.plotIndex);
      const hasGold = cmd.isGolden || (plotData?.goldenPieces ?? 0) > 0;

      // If building reached a brand new architectural tier (or first golden upgrade), drop the upgraded building!
      if (
        targetLevel > slot.builtLevel ||
        (cmd.isGolden && !slot.trophyGroup && targetLevel >= 4)
      ) {
        const previousChild =
          slot.builtGroup.children.length > 0
            ? (slot.builtGroup.children[
                slot.builtGroup.children.length - 1
              ] as THREE.Group)
            : null;

        const assembly = buildRealisticBuildingForLevel(
          targetLevel,
          PLOT_SIZE,
          slot.plotIndex,
          cmd.colorHex,
          cmd.accentHex,
          this.theme,
          this.facadeTextures,
          this.shaderUniforms,
          hasGold,
        );

        const startHeight = 9.5 + targetLevel * 0.45;
        assembly.root.position.y = startHeight;
        assembly.root.visible = false;
        slot.builtGroup.add(assembly.root);

        slot.builtLevel = targetLevel;
        slot.swayTrees = assembly.swayTrees;
        slot.trophyGroup = assembly.trophyGroup;
        slot.beaconMeshes = assembly.beaconMeshes;
        slot.spinRings = assembly.spinRings;

        this.activeDrops.push({
          obj: assembly.root,
          targetY: 0,
          currentY: startHeight,
          velocityY: 0,
          delayRemaining: cmd.delayMs / 1000,
          hasLanded: false,
          isGolden: cmd.isGolden,
          level: targetLevel,
          worldX: slot.worldX,
          worldZ: slot.worldZ,
          slotIndex: slot.plotIndex,
          replacePreviousGroup: previousChild,
        });
      } else {
        // Already at Level 7 Megatall Spire — celebrate with a dazzling burst around the crown!
        this.spawnBurst(
          slot.worldX,
          getBuildingTopHeight(slot.builtLevel) - 1.2,
          slot.worldZ,
          cmd.isGolden ? 0xfbbf24 : cmd.colorHex,
          32,
        );
        slot.highlightOpacity = 1;
        this.callbacks.onPieceLanded?.(cmd.newPieces, cmd.isGolden);
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    hexColor: THREE.ColorRepresentation,
    count = 22,
  ) {
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.set(
          x + (Math.random() - 0.5) * 1.1,
          y + Math.random() * 0.4,
          z + (Math.random() - 0.5) * 1.1,
        );
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 3.4;
        p.vel.set(
          Math.cos(angle) * speed,
          2.8 + Math.random() * 4.2,
          Math.sin(angle) * speed,
        );
        p.rot.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI,
        );
        p.rotVel.set(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
        );
        p.scale = 0.8 + Math.random() * 0.9;
        p.life = 0;
        p.maxLife = 0.7 + Math.random() * 0.45;
        p.color.set(
          Math.random() > 0.35
            ? hexColor
            : Math.random() > 0.5
              ? 0xfef08a
              : 0xffffff,
        );
        spawned++;
      }
    }
  }

  public focusOnPlot(plotIndex: number) {
    const slot = this.plotSlots[plotIndex];
    if (!slot) return;
    const h = getBuildingTopHeight(slot.builtLevel);
    this.userControlling = false;
    this.focusTarget.set(slot.worldX * 0.75, Math.min(h * 0.4, 4.2), slot.worldZ * 0.75);
    this.focusDistance = Math.max(14.5, h * 1.65);
    this.focusElevation = Math.max(10.5, h + 4.5);
    slot.highlightOpacity = 0.95;
  }

  public setInspectMode(enabled: boolean) {
    if (this.inspectMode === enabled) return;
    this.inspectMode = enabled;
    if (enabled) {
      // Hold current framing so the host can smoothly orbit, pan, zoom, and click towers
      this.userControlling = true;
      this.userIdleTimer = 0;
      this.lastEmittedPoseKey = '';
      this.emitCameraPose(true);
    } else {
      this.userControlling = false;
      this.userIdleTimer = 0;
      this.lastEmittedPoseKey = '';
      this.callbacks.onCameraPoseChange?.(null);
      this.resetCameraView();
    }
  }

  public resetCameraView() {
    const maxBuiltLevel = this.plotSlots.reduce(
      (max, s) => Math.max(max, s.builtLevel),
      0,
    );
    const maxH = getBuildingTopHeight(maxBuiltLevel);
    const extraZoom = Math.max(0, (maxH - 4) * 0.85);
    this.userControlling = false;
    this.userIdleTimer = 0;
    this.focusTarget.set(0, Math.min(1.3 + extraZoom * 0.28, 4.8), 0);
    this.focusDistance = (this.gridSize === 5 ? 27 : 22.5) + extraZoom;
    this.focusElevation = (this.gridSize === 5 ? 17.5 : 14.8) + extraZoom * 0.55;
  }

  public setExternalCameraPose(pose: CameraPose | null) {
    this.externalCameraPose = pose;
  }

  private emitCameraPose(force = false) {
    if (!this.callbacks.onCameraPoseChange || this.externalCameraPose) return;
    const now = performance.now();
    if (!force && now - this.lastPoseEmitAt < 140) return;

    const r = (n: number) => Math.round(n * 100) / 100;
    const pos: [number, number, number] = [
      r(this.camera.position.x),
      r(this.camera.position.y),
      r(this.camera.position.z),
    ];
    const target: [number, number, number] = [
      r(this.controls.target.x),
      r(this.controls.target.y),
      r(this.controls.target.z),
    ];
    const key = `${pos[0]},${pos[1]},${pos[2]}|${target[0]},${target[1]},${target[2]}`;
    if (!force && key === this.lastEmittedPoseKey) return;

    this.lastPoseEmitAt = now;
    this.lastEmittedPoseKey = key;
    this.callbacks.onCameraPoseChange({ pos, target });
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.fov = this.broadcastMode === '9:16' || width < height ? 48 : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private updateCamera(dt: number) {
    // When running as LIVE Overlay and host is actively inspecting the board, smoothly mirror host camera
    if (this.externalCameraPose) {
      const { pos, target } = this.externalCameraPose;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        pos[0],
        7.5,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        pos[1],
        7.5,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        pos[2],
        7.5,
        dt,
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        target[0],
        7.5,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        target[1],
        7.5,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        target[2],
        7.5,
        dt,
      );
      this.controls.update();
      return;
    }

    if (this.userControlling) {
      this.userIdleTimer += dt;
      // Hold manual control indefinitely while host is inspecting the board
      if (!this.inspectMode && this.userIdleTimer > 10) {
        this.userControlling = false;
      }
    }

    if (!this.userControlling) {
      const orbitSpeed = this.inspectMode
        ? 0.045
        : this.phase === 'CITY_COMPLETE'
          ? 0.28
          : this.phase === 'REVEAL'
            ? 0.14
            : 0.085;
      this.autoOrbitAngle += dt * orbitSpeed;

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.focusTarget.x,
        3.2,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.focusTarget.y,
        3.2,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.focusTarget.z,
        3.2,
        dt,
      );

      _camGoalVec3.set(
        this.controls.target.x +
          Math.cos(this.autoOrbitAngle) * this.focusDistance,
        this.focusElevation,
        this.controls.target.z +
          Math.sin(this.autoOrbitAngle) * this.focusDistance,
      );

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _camGoalVec3.x,
        2.4,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _camGoalVec3.y,
        2.4,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _camGoalVec3.z,
        2.4,
        dt,
      );
    }

    if (this.camera.position.y < 3.8) {
      this.camera.position.y = 3.8;
    }
    this.controls.target.y = THREE.MathUtils.clamp(
      this.controls.target.y,
      0.0,
      8.5,
    );
    this.controls.update();

    if (this.inspectMode) {
      this.emitCameraPose(false);
    }
  }

  private updatePieceDrops(dt: number) {
    for (let i = this.activeDrops.length - 1; i >= 0; i--) {
      const anim = this.activeDrops[i];
      if (anim.delayRemaining > 0) {
        anim.delayRemaining -= dt;
        continue;
      }

      if (!anim.obj.visible) {
        anim.obj.visible = true;
      }

      if (!anim.hasLanded) {
        anim.velocityY -= 48 * dt;
        anim.currentY += anim.velocityY * dt;

        if (anim.currentY <= anim.targetY) {
          anim.currentY = anim.targetY;
          anim.hasLanded = true;
          anim.velocityY = 5.6;
          anim.obj.scale.set(1.1, 0.85, 1.1);

          // Cleanly remove previous smaller structure & hide excavation hole on impact!
          const slot = this.plotSlots[anim.slotIndex];
          if (slot) {
            slot.missingVisual.visible = false;
            if (
              anim.replacePreviousGroup &&
              anim.replacePreviousGroup.parent === slot.builtGroup
            ) {
              slot.builtGroup.remove(anim.replacePreviousGroup);
              this.disposeObject(anim.replacePreviousGroup);
              anim.replacePreviousGroup = null;
            }
            slot.highlightOpacity = 1.0;
            (slot.highlightRing.material as THREE.MeshBasicMaterial).color.setHex(
              anim.isGolden ? 0xfbbf24 : this.theme.outlineHex,
            );
          }

          this.spawnBurst(
            anim.worldX,
            0.65,
            anim.worldZ,
            anim.isGolden ? 0xfbbf24 : this.theme.outlineHex,
            anim.isGolden ? 34 : 22,
          );
          this.callbacks.onPieceLanded?.(anim.level, anim.isGolden);
        }
        anim.obj.position.y = anim.currentY;
      } else {
        const stiffness = 190;
        const damping = 16;
        const disp = anim.currentY - anim.targetY;
        const acc = -stiffness * disp - damping * anim.velocityY;
        anim.velocityY += acc * dt;
        anim.currentY += anim.velocityY * dt;
        if (anim.currentY < anim.targetY) {
          anim.currentY = anim.targetY;
          anim.velocityY = Math.abs(anim.velocityY) * 0.25;
        }
        anim.obj.position.y = anim.currentY;

        anim.obj.scale.x = THREE.MathUtils.damp(anim.obj.scale.x, 1, 14, dt);
        anim.obj.scale.y = THREE.MathUtils.damp(anim.obj.scale.y, 1, 14, dt);
        anim.obj.scale.z = THREE.MathUtils.damp(anim.obj.scale.z, 1, 14, dt);

        if (
          Math.abs(anim.currentY - anim.targetY) < 0.004 &&
          Math.abs(anim.velocityY) < 0.04 &&
          Math.abs(anim.obj.scale.y - 1) < 0.005
        ) {
          anim.obj.position.y = anim.targetY;
          anim.obj.scale.set(1, 1, 1);
          this.activeDrops.splice(i, 1);
        }
      }
    }
  }

  private updateParticles(dt: number) {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const t = p.life / p.maxLife;
      const curScale = p.scale * (1 - t * t);
      _dummy.position.copy(p.pos);
      _dummy.rotation.copy(p.rot);
      _dummy.scale.setScalar(Math.max(curScale, 0.001));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }

    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateIdleAnimations(dt: number) {
    this.shaderUniforms.uTime.value = this.elapsed;

    for (let i = 0; i < this.plotSlots.length; i++) {
      const slot = this.plotSlots[i];
      const phaseOffset = i * 0.65;

      if (slot.missingVisual.visible) {
        slot.holoGroup.position.y =
          0.26 + Math.sin(this.elapsed * 2.1 + phaseOffset) * 0.09;
        slot.holoGroup.rotation.y =
          Math.sin(this.elapsed * 0.9 + phaseOffset) * 0.2;
      }

      for (let t = 0; t < slot.swayTrees.length; t++) {
        const tree = slot.swayTrees[t];
        tree.rotation.z =
          Math.sin(this.elapsed * 1.9 + phaseOffset + t) * 0.055;
        tree.rotation.x =
          Math.cos(this.elapsed * 1.5 + phaseOffset + t) * 0.035;
      }

      if (slot.trophyGroup) {
        slot.trophyGroup.rotation.y += dt * 1.4;
      }

      for (let r = 0; r < slot.spinRings.length; r++) {
        slot.spinRings[r].rotation.y += dt * 0.65;
      }

      // Gentle aviation beacon blink on high-rises & skyscrapers
      for (let b = 0; b < slot.beaconMeshes.length; b++) {
        const m = slot.beaconMeshes[b].material as THREE.MeshStandardMaterial;
        m.emissiveIntensity =
          1.1 + Math.sin(this.elapsed * 3.8 + phaseOffset + b) * 0.75;
      }

      if (slot.highlightOpacity > 0.005) {
        slot.highlightOpacity = THREE.MathUtils.damp(
          slot.highlightOpacity,
          0,
          2.6,
          dt,
        );
        const mat = slot.highlightRing.material as THREE.MeshBasicMaterial;
        mat.opacity = slot.highlightOpacity * 0.78;
        slot.highlightRing.scale.setScalar(
          1 + (1 - slot.highlightOpacity) * 0.25,
        );
      } else if (slot.highlightOpacity !== 0) {
        slot.highlightOpacity = 0;
        (slot.highlightRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    }

    const posAttr = this.dustPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const y =
        this.dustBaseY[i] + Math.sin(this.elapsed * 0.7 + i * 0.9) * 0.35;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
    this.dustPoints.rotation.y = this.elapsed * 0.015;
  }

  private emitProjectedLabels() {
    if (!this.callbacks.onProjectedLabels || this.activePlotsMap.size === 0) {
      return;
    }

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const labels: ProjectedLabel[] = [];
    this.activePlotsMap.forEach((plot) => {
      const slot = this.plotSlots[plot.plotIndex];
      if (!slot) return;

      const topHeight = getBuildingTopHeight(slot.builtLevel);
      _vec3.set(slot.worldX, topHeight, slot.worldZ);
      _vec3.project(this.camera);

      const inFront = _vec3.z > -1 && _vec3.z < 1;
      const sx = (_vec3.x * 0.5 + 0.5) * width;
      const sy = (-_vec3.y * 0.5 + 0.5) * height;
      const inside =
        inFront && sx > -40 && sx < width + 40 && sy > -20 && sy < height + 20;

      _targetVec3.set(slot.worldX, topHeight, slot.worldZ);
      const dist = this.camera.position.distanceTo(_targetVec3);
      const scale = THREE.MathUtils.clamp(22 / Math.max(dist, 9), 0.72, 1.06);

      labels.push({
        plotIndex: plot.plotIndex,
        x: sx,
        y: sy,
        visible: inside,
        scale,
      });
    });

    this.callbacks.onProjectedLabels(labels);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync
      ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.08);
    this.lastTime = now;
    this.elapsed += dt;

    this.updateCamera(dt);
    this.updatePieceDrops(dt);
    this.updateParticles(dt);
    this.updateIdleAnimations(dt);

    this.renderer.render(this.scene, this.camera);
    this.emitProjectedLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.clearGroup(this.islandRoot);
    this.facadeTextures.map.dispose();
    this.facadeTextures.emissiveMap.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
