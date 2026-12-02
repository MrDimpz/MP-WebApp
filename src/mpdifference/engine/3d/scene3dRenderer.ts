import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { DailyPuzzle, DifferenceTarget, PropLayer } from '../../types/game';
import { buildBackdrop3D, GROUND_Y } from './backdrops3d';
import { buildPoisonDartFrog3D } from './characters3d';
import { Scene3DResources } from './materials3d';
import { buildProp3D } from './props3d';

const VIEW_W = 800;
const VIEW_H = 600;

interface RendererSingleton {
  renderer: THREE.WebGLRenderer;
  envMap: THREE.Texture;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  width: number;
  height: number;
}

let singleton: RendererSingleton | null = null;
let webglUnavailable = false;

// Small LRU cache of pre-rendered crisp 3D plate bitmaps keyed by `${date}-${seed}-${mode}`
const plateCache = new Map<string, HTMLCanvasElement>();
const MAX_CACHE_ENTRIES = 4;

/**
 * Frees all cached 3D diorama bitmaps and tears down the shared offscreen WebGLRenderer
 * when leaving MP Difference so RAM & VRAM return to baseline immediately.
 */
export function releaseMPDifference3DResources(): void {
  for (const canvas of plateCache.values()) {
    canvas.width = 0;
    canvas.height = 0;
  }
  plateCache.clear();

  if (singleton) {
    try {
      singleton.envMap.dispose();
      const gl = singleton.renderer.getContext();
      singleton.renderer.dispose();
      singleton.renderer.domElement.width = 0;
      singleton.renderer.domElement.height = 0;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Ignore WebGL teardown errors
    }
    singleton = null;
  }
}

function detectSoftwareWebGL(): { available: boolean; isSoftwareGl: boolean } {
  if (typeof document === 'undefined') return { available: false, isSoftwareGl: true };
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return { available: false, isSoftwareGl: true };

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen|Basic Render Driver/i.test(
      rendererStr
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { available: true, isSoftwareGl };
  } catch {
    return { available: false, isSoftwareGl: true };
  }
}

function getSharedRenderer(): RendererSingleton | null {
  if (webglUnavailable) return null;
  if (singleton) return singleton;

  const probe = detectSoftwareWebGL();
  if (!probe.available) {
    webglUnavailable = true;
    return null;
  }

  try {
    const isSoftwareGl = probe.isSoftwareGl;
    // Crisp 1280×960 on GPU (sharp for 2.4× Optical Loupe at 36% less RAM/VRAM); 800×600 on software GL
    const width = isSoftwareGl ? 800 : 1280;
    const height = isSoftwareGl ? 600 : 960;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      singleton = null;
    });

    singleton = {
      renderer,
      envMap,
      isSoftwareGl,
      maxAnisotropy,
      width,
      height,
    };
    return singleton;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

/**
 * Unprojects an exact 800×600 logical screen coordinate through the 3D camera
 * onto the prop's target depth plane (or directly onto the 3D diorama floor
 * for foreground/micro props) so 3D visuals align with pixel precision to the
 * 800×600 hitboxes, found rings, hints, and synchronized loupe, while resting
 * flush on GROUND_Y!
 */
function placePropInCameraSpace(
  camera: THREE.PerspectiveCamera,
  screenX: number,
  screenY: number,
  layer: PropLayer,
  baseScale: number,
  refDist: number,
  minLocalY: number
): { position: THREE.Vector3; camDist: number; grounded: boolean } {
  const ndcX = (screenX / VIEW_W) * 2 - 1;
  const ndcY = 1 - (screenY / VIEW_H) * 2;

  const rayOrigin = camera.position.clone();
  const rayTarget = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera);
  const rayDir = rayTarget.sub(rayOrigin).normalize();

  // For foreground/micro props below the horizon, solve exact ray t so that
  // center P(t) projects to exact (screenX, screenY) AND bottom P(t).y + minLocalY * worldScale(t) = GROUND_Y!
  // Clamp pt.z >= -7.4 so grounded props stay strictly in front of all 3D backdrop structures (z <= -9.6).
  if ((layer === 'fg' || layer === 'micro') && rayDir.y < -0.04) {
    const denom = rayDir.y + minLocalY * (baseScale / refDist);
    if (denom < -0.02) {
      const tGround = (GROUND_Y - rayOrigin.y) / denom;
      if (tGround > 6 && tGround < 42) {
        const pt = rayOrigin.clone().addScaledVector(rayDir, tGround);
        if (pt.z >= -7.4 && pt.z <= 11.5) {
          return { position: pt, camDist: tGround, grounded: true };
        }
      }
    }
  }

  // Otherwise intersect the layer's clean diorama depth plane — strictly in front of all 3D backdrop walls & scenery!
  const planeZByLayer: Record<PropLayer, number> = {
    sky: -7.8,
    far: -6.6,
    mid: -4.0,
    fg: -1.2,
    micro: 1.8,
  };
  const targetZ = planeZByLayer[layer];
  const t = (targetZ - rayOrigin.z) / rayDir.z;
  const pt = rayOrigin.clone().addScaledVector(rayDir, t);

  return { position: pt, camDist: t, grounded: false };
}

function getLightingForTheme(theme: DailyPuzzle['theme']) {
  const isNight = theme === 'observatory' || theme === 'jazzrooftop';
  const isWarm = theme === 'mesa' || theme === 'clockshop' || theme === 'cafe';
  return {
    keyColor: isNight ? 0xffe4b5 : isWarm ? 0xfff3d6 : 0xfff8eb,
    keyIntensity: isNight ? 2.15 : 2.55,
    hemiSky: isNight ? 0x93c5fd : 0xe0f2fe,
    hemiGround: isNight ? 0x3b1d5a : 0x8b6b4d,
    hemiIntensity: isNight ? 0.95 : 1.15,
    rimColor: isNight ? 0x60a5fa : 0xfde68a,
    rimIntensity: isNight ? 1.1 : 0.8,
  };
}

/**
 * Renders an entire sculpted 3D cartoon diorama plate ('original' or 'altered')
 * to an offscreen crisp bitmap canvas, caches it, and disposes all per-scene
 * Three.js GPU resources immediately.
 */
export function renderPuzzlePlate3D(
  puzzle: DailyPuzzle,
  mode: 'original' | 'altered'
): HTMLCanvasElement | null {
  const cacheKey = `${puzzle.date}-${puzzle.seed}-${mode}`;
  const cached = plateCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order
    plateCache.delete(cacheKey);
    plateCache.set(cacheKey, cached);
    return cached;
  }

  const ctx = getSharedRenderer();
  if (!ctx) return null;

  const { renderer, envMap, isSoftwareGl, maxAnisotropy, width, height } = ctx;
  const res = new Scene3DResources(maxAnisotropy);

  try {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(puzzle.palette.skyBottom);
    scene.environment = envMap;
    // Gentle atmospheric horizon haze to separate 3D depth planes beautifully
    scene.fog = new THREE.Fog(puzzle.palette.skyBottom, 34, 72);

    const camera = new THREE.PerspectiveCamera(30, VIEW_W / VIEW_H, 0.5, 160);
    camera.position.set(0, 5.1, 24.2);
    camera.lookAt(0, -0.5, -2.5);
    camera.updateMatrixWorld(true);

    // Balanced 3-point cartoon miniature studio lighting
    const lightCfg = getLightingForTheme(puzzle.theme);

    const hemi = new THREE.HemisphereLight(
      lightCfg.hemiSky,
      lightCfg.hemiGround,
      lightCfg.hemiIntensity
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(lightCfg.keyColor, lightCfg.keyIntensity);
    keyLight.position.set(11, 18, 13);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(lightCfg.rimColor, lightCfg.rimIntensity);
    rimLight.position.set(-14, 9, -8);
    scene.add(rimLight);

    // 1. Build the 3D themed world diorama backdrop
    buildBackdrop3D(scene, puzzle.theme, puzzle.palette, res);

    // 2. Build & place every sculpted 3D prop with pinpoint 800×600 alignment
    const diffByPropId = new Map<string, DifferenceTarget>();
    puzzle.differences.forEach((d) => diffByPropId.set(d.propId, d));

    const isAltered = mode === 'altered';
    const refDist = 24.5; // Reference camera distance for consistent 1:1 visual scale
    const shadowDiscGeo = res.trackGeo(new THREE.PlaneGeometry(1.45, 1.45));
    const shadowDiscMat = res.contactShadowMat();
    const bbox = new THREE.Box3();

    puzzle.props.forEach((prop, idx) => {
      const diff = diffByPropId.get(prop.id);
      const group = buildProp3D(prop, puzzle.palette, diff, isAltered, res);
      if (!group) return;

      const isMutActive = Boolean(diff && isAltered);
      const dx = isMutActive && diff?.mutation === 'position_shift' ? diff.altDx || 0 : 0;
      const dy = isMutActive && diff?.mutation === 'position_shift' ? diff.altDy || 0 : 0;

      const sx = prop.x + dx;
      const sy = prop.y + dy;

      // Measure actual unscaled bottom Y of this sculpted model for exact floor contact
      bbox.setFromObject(group);
      const minLocalY = Number.isFinite(bbox.min.y) ? Math.min(-0.35, bbox.min.y) : -0.7;

      const baseScale = prop.scale * 1.24;

      const { position, camDist, grounded } = placePropInCameraSpace(
        camera,
        sx,
        sy,
        prop.layer,
        baseScale,
        refDist,
        minLocalY
      );

      // Compensate perspective distance so screen-projected size matches prop.scale!
      const worldScale = baseScale * (camDist / refDist);

      group.position.copy(position);
      group.scale.multiplyScalar(worldScale);

      // Gentle 3/4 miniature turntable yaw (makes every model clearly 3D while keeping faces/details readable)
      const gentleYaw = ((idx % 5) - 2) * 0.085;
      group.rotation.y += gentleYaw;
      if (prop.rotation) {
        group.rotation.z -= THREE.MathUtils.degToRad(prop.rotation);
      }

      scene.add(group);

      // Add soft radial contact shadow underneath grounded props (also looks great on software WebGL)
      if (grounded) {
        const shadowMesh = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
        shadowMesh.rotation.x = -Math.PI / 2;
        shadowMesh.position.set(position.x, GROUND_Y + 0.03, position.z);
        shadowMesh.scale.setScalar(worldScale * 1.05);
        shadowMesh.renderOrder = 2;
        scene.add(shadowMesh);
      }
    });

    // 2b. Hide the small glossy 3D Poison Dart Frog identically in BOTH Plate A & Plate B
    if (puzzle.bonusFrog) {
      const bf = puzzle.bonusFrog;
      const frogGroup = buildPoisonDartFrog3D(bf.morph, bf.facing, res);
      bbox.setFromObject(frogGroup);
      const minFrogY = Number.isFinite(bbox.min.y) ? Math.min(-0.35, bbox.min.y) : -0.46;
      const frogBaseScale = bf.scale * 1.22;

      const {
        position: frogPos,
        camDist: frogCamDist,
        grounded: frogGrounded,
      } = placePropInCameraSpace(camera, bf.x, bf.y, 'micro', frogBaseScale, refDist, minFrogY);

      const frogWorldScale = frogBaseScale * (frogCamDist / refDist);
      frogGroup.position.copy(frogPos);
      frogGroup.scale.multiplyScalar(frogWorldScale);
      scene.add(frogGroup);

      if (frogGrounded) {
        const frogShadow = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
        frogShadow.rotation.x = -Math.PI / 2;
        frogShadow.position.set(frogPos.x, GROUND_Y + 0.025, frogPos.z);
        frogShadow.scale.setScalar(frogWorldScale * 0.85);
        frogShadow.renderOrder = 2;
        scene.add(frogShadow);
      }
    }

    // 3. Render one crisp frame and copy into an independent cached 2D canvas
    renderer.render(scene, camera);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const out2d = outCanvas.getContext('2d');
    if (out2d) {
      out2d.drawImage(renderer.domElement, 0, 0, width, height);
    }

    // Store in LRU cache and immediately release backing bitmap of evicted canvas
    if (plateCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = plateCache.keys().next().value;
      if (oldestKey) {
        const evicted = plateCache.get(oldestKey);
        if (evicted) {
          evicted.width = 0;
          evicted.height = 0;
        }
        plateCache.delete(oldestKey);
      }
    }
    plateCache.set(cacheKey, outCanvas);

    return outCanvas;
  } catch {
    return null;
  } finally {
    res.dispose();
  }
}
