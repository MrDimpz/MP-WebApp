import * as THREE from 'three';
import {
  CityThemeConfig,
  ThemeShaderUniforms,
  applyThemeProceduralShader,
} from './themes';

export interface FacadeTexturePair {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface BuildingAssembly {
  root: THREE.Group;
  swayTrees: THREE.Group[];
  trophyGroup: THREE.Group | null;
  beaconMeshes: THREE.Mesh[];
  spinRings: THREE.Object3D[];
}

export const MAX_BUILDING_TIER = 20;

export const BUILDING_TIER_NAMES: readonly string[] = [
  'Excavation Pit', // 0
  'Canvas Pup Tent', // 1
  'Expedition Basecamp', // 2
  'Timber Log Cabin', // 3
  'Stone Cottage', // 4
  'Suburban Bungalow', // 5
  'Two-Story Townhouse', // 6
  'Victorian Manor', // 7
  'Corner Bakery Flats', // 8
  'Mid-Rise Apartments', // 9
  'Grand Boutique Hotel', // 10
  'Civic Clocktower', // 11
  'Corporate High-Rise', // 12
  'Art-Deco Ziggurat', // 13
  'Cantilever Eco-Tower', // 14
  'Twin Skybridge Towers', // 15
  'Twisting Diagrid Tower', // 16
  'Supertall Exoskeleton', // 17
  'Observatory Citadel', // 18
  'Megatall Twin-Ring Spire', // 19
  'Apex Arcology Landmark', // 20
] as const;

export function getBuildingTierName(pieces: number): string {
  const idx = Math.max(0, Math.min(Math.floor(pieces), MAX_BUILDING_TIER));
  return BUILDING_TIER_NAMES[idx];
}

const TIER_TOP_HEIGHTS: readonly number[] = [
  0.75, // 0: Excavation Pit
  1.45, // 1: Canvas Pup Tent
  1.9, // 2: Expedition Basecamp
  2.45, // 3: Timber Log Cabin
  2.95, // 4: Stone Cottage
  3.45, // 5: Suburban Bungalow
  4.1, // 6: Two-Story Townhouse
  4.85, // 7: Victorian Manor
  5.5, // 8: Corner Bakery Flats
  6.2, // 9: Mid-Rise Apartments
  7.0, // 10: Grand Boutique Hotel
  7.85, // 11: Civic Clocktower
  8.75, // 12: Corporate High-Rise
  9.7, // 13: Art-Deco Ziggurat
  10.65, // 14: Cantilever Eco-Tower
  11.55, // 15: Twin Skybridge Towers
  12.5, // 16: Twisting Diagrid Tower
  13.5, // 17: Supertall Exoskeleton
  14.55, // 18: Observatory Citadel
  15.7, // 19: Megatall Twin-Ring Spire
  17.0, // 20: Apex Arcology Landmark
];

/**
 * Returns the world Y height where the floating HTML nameplate should sit above a given building level (0..20).
 */
export function getBuildingTopHeight(level: number): number {
  const clamped = Math.max(0, Math.min(Math.floor(level), MAX_BUILDING_TIER));
  return TIER_TOP_HEIGHTS[clamped];
}

/**
 * Creates a rounded interlocking jigsaw puzzle piece 2D Shape centered at (0, 0).
 */
export function createJigsawShape(
  size: number,
  tabs: { top: number; right: number; bottom: number; left: number } = {
    top: 1,
    right: 1,
    bottom: -1,
    left: -1,
  },
): THREE.Shape {
  const s = size / 2;
  const tabNeck = size * 0.11;
  const tabHead = size * 0.165;
  const tabDepth = size * 0.185;

  const shape = new THREE.Shape();
  shape.moveTo(-s, -s);

  const drawEdge = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    sign: number,
  ) => {
    if (sign === 0) {
      shape.lineTo(x1, y1);
      return;
    }
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const nx = (dy / len) * sign;
    const ny = (-dx / len) * sign;

    const pt = (t: number, n: number): [number, number] => [
      x0 + dx * t + nx * n,
      y0 + dy * t + ny * n,
    ];

    const [p1x, p1y] = pt(0.36, 0);
    shape.lineTo(p1x, p1y);

    const [c1x, c1y] = pt(0.41, -tabDepth * 0.15);
    const [c2x, c2y] = pt(0.5 - tabNeck / len, tabDepth * 0.25);
    const [p2x, p2y] = pt(0.5 - tabHead / len, tabDepth * 0.62);
    shape.bezierCurveTo(c1x, c1y, c2x, c2y, p2x, p2y);

    const [c3x, c3y] = pt(0.5 - tabHead / len, tabDepth * 1.08);
    const [c4x, c4y] = pt(0.5 + tabHead / len, tabDepth * 1.08);
    const [p3x, p3y] = pt(0.5 + tabHead / len, tabDepth * 0.62);
    shape.bezierCurveTo(c3x, c3y, c4x, c4y, p3x, p3y);

    const [c5x, c5y] = pt(0.5 + tabNeck / len, tabDepth * 0.25);
    const [c6x, c6y] = pt(0.59, -tabDepth * 0.15);
    const [p4x, p4y] = pt(0.64, 0);
    shape.bezierCurveTo(c5x, c5y, c6x, c6y, p4x, p4y);

    shape.lineTo(x1, y1);
  };

  drawEdge(-s, -s, s, -s, tabs.bottom);
  drawEdge(s, -s, s, s, tabs.right);
  drawEdge(s, s, -s, s, tabs.top);
  drawEdge(-s, s, -s, -s, tabs.left);

  return shape;
}

export function createRoundedRectShape(
  width: number,
  height: number,
  radius: number,
): THREE.Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.12)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMat(
  color: THREE.ColorRepresentation,
  roughness: number,
  metalness: number,
  uniforms?: ThemeShaderUniforms,
  shaderKey?: string,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  if (uniforms && shaderKey) {
    applyThemeProceduralShader(m, uniforms, shaderKey);
  }
  return m;
}

function makeGlassMat(theme: CityThemeConfig): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: theme.glassHex,
    emissive: theme.glassEmissiveHex,
    emissiveIntensity: theme.glassEmissiveIntensity,
    roughness: 0.14,
    metalness: 0.25,
  });
}

function makeGlowAccentMat(
  colorHex: string,
  theme: CityThemeConfig,
  boost = 1.0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: theme.isDark ? theme.glassEmissiveHex : colorHex,
    emissiveIntensity: (theme.isDark ? 1.35 : 0.45) * boost,
    roughness: 0.22,
    metalness: 0.4,
  });
}

function makeBrushedGoldMat(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.24,
    roughness: 0.15,
    metalness: 0.92,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
  });
}

function makeFacadeMat(
  facadeTex: FacadeTexturePair,
  theme: CityThemeConfig,
  repeatX: number,
  repeatY: number,
  tintHex?: string,
): THREE.MeshStandardMaterial {
  const map = facadeTex.map.clone();
  map.needsUpdate = true;
  map.repeat.set(repeatX, repeatY);

  const emMap = facadeTex.emissiveMap.clone();
  emMap.needsUpdate = true;
  emMap.repeat.set(repeatX, repeatY);

  return new THREE.MeshStandardMaterial({
    color: tintHex
      ? new THREE.Color(tintHex).lerp(new THREE.Color(0xffffff), 0.74)
      : 0xffffff,
    map,
    emissive: 0xffffff,
    emissiveMap: emMap,
    emissiveIntensity: theme.isDark ? 1.08 : 0.48,
    roughness: theme.isDark ? 0.24 : 0.34,
    metalness: theme.steelMetalness * 0.65,
  });
}

function createSwayingTree(theme: CityThemeConfig, scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05 * scale, 0.085 * scale, 0.34 * scale, 8),
    makeMat(theme.id === 'space-colony' ? 0x64748b : 0x78350f, 0.85, 0.08),
  );
  trunk.position.y = 0.17 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const tiers = [
    { r: 0.28, h: 0.38, y: 0.44 },
    { r: 0.22, h: 0.34, y: 0.68 },
    { r: 0.15, h: 0.28, y: 0.9 },
  ];
  tiers.forEach((t, i) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(t.r * scale, t.h * scale, 8),
      makeMat(
        theme.foliageHexes[i],
        theme.id === 'cyberpunk-neon' ? 0.42 : 0.78,
        theme.id === 'cyberpunk-neon' ? 0.18 : 0.02,
      ),
    );
    cone.position.y = t.y * scale;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  });

  return tree;
}

export function createStreetLamp(
  theme: CityThemeConfig,
  height = 1.05,
): THREE.Group {
  const lamp = new THREE.Group();
  const poleMat = makeMat(theme.steelHex, 0.35, theme.steelMetalness);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.085, 0.12, 8),
    poleMat,
  );
  base.position.y = 0.06;
  lamp.add(base);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.032, height, 8),
    poleMat,
  );
  pole.position.y = height / 2 + 0.06;
  pole.castShadow = true;
  lamp.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.03), poleMat);
  arm.position.set(0.09, height + 0.03, 0);
  lamp.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: theme.roadAccentEmissiveHex,
      emissiveIntensity: theme.isDark ? 1.8 : 1.05,
      roughness: 0.15,
    }),
  );
  bulb.position.set(0.18, height - 0.03, 0);
  lamp.add(bulb);

  return lamp;
}

function addBeaconTip(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  theme: CityThemeConfig,
  beaconMeshes: THREE.Mesh[],
) {
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 10, 10),
    new THREE.MeshStandardMaterial({
      color: theme.beaconHex,
      emissive: theme.beaconHex,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );
  tip.position.set(x, y, z);
  parent.add(tip);
  beaconMeshes.push(tip);
}

/**
 * TIER 0 (UNBUILT): Realistic Excavation Hole in the Ground.
 */
export function createExcavationHoleVisual(
  plotSize: number,
  seed: number,
  theme: CityThemeConfig,
): {
  root: THREE.Group;
  holoGroup: THREE.Group;
  dashedBorder: THREE.LineLoop;
} {
  const root = new THREE.Group();
  const tabs = {
    top: seed % 2 === 0 ? 1 : -1,
    right: (seed + 1) % 2 === 0 ? 1 : -1,
    bottom: seed % 3 === 0 ? -1 : 1,
    left: (seed + 2) % 2 === 0 ? -1 : 1,
  };

  const jigsawShape = createJigsawShape(plotSize * 0.78, tabs);

  // Raised rough earth/stone excavation berm lip around the pit perimeter
  const rimOuter = createRoundedRectShape(plotSize * 0.82, plotSize * 0.82, 0.22);
  const rimHole = createRoundedRectShape(plotSize * 0.62, plotSize * 0.62, 0.14);
  rimOuter.holes.push(rimHole);

  const bermGeo = new THREE.ExtrudeGeometry(rimOuter, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  bermGeo.rotateX(-Math.PI / 2);
  const bermMesh = new THREE.Mesh(
    bermGeo,
    makeMat(theme.pitEarthUpperHex, 0.92, 0.03),
  );
  bermMesh.position.y = 0.01;
  bermMesh.receiveShadow = true;
  bermMesh.castShadow = true;
  root.add(bermMesh);

  // Stepped recessed excavation pit walls
  const step1Outer = createRoundedRectShape(plotSize * 0.64, plotSize * 0.64, 0.14);
  const step1Inner = createRoundedRectShape(plotSize * 0.48, plotSize * 0.48, 0.1);
  step1Outer.holes.push(step1Inner);
  const step1Geo = new THREE.ExtrudeGeometry(step1Outer, {
    depth: 0.08,
    bevelEnabled: false,
  });
  step1Geo.rotateX(-Math.PI / 2);
  const step1Mesh = new THREE.Mesh(
    step1Geo,
    makeMat(theme.pitEarthDeepHex, 0.95, 0.02),
  );
  step1Mesh.position.y = 0.025;
  step1Mesh.receiveShadow = true;
  root.add(step1Mesh);

  // Deep dark excavated hole bottom
  const pitFloorGeo = new THREE.PlaneGeometry(plotSize * 0.52, plotSize * 0.52);
  pitFloorGeo.rotateX(-Math.PI / 2);
  const pitFloor = new THREE.Mesh(
    pitFloorGeo,
    new THREE.MeshStandardMaterial({
      color: theme.isDark ? 0x050814 : 0x292018,
      roughness: 0.98,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  pitFloor.position.y = 0.018;
  pitFloor.receiveShadow = true;
  root.add(pitFloor);

  // Excavated dirt mounds around hole
  const rockMat = makeMat(theme.pitEarthUpperHex, 0.9, 0.04);
  [
    [-0.82, 0.16, -0.78],
    [0.78, 0.15, -0.84],
    [-0.86, 0.14, 0.72],
    [0.84, 0.16, 0.68],
  ].forEach(([px, py, pz], idx) => {
    const mound = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.11 + (idx % 2) * 0.04, 0),
      rockMat,
    );
    mound.scale.set(1.2, 0.55, 1.1);
    mound.position.set(px, py, pz);
    mound.castShadow = true;
    root.add(mound);
  });

  // Corner surveyor stakes
  const stakeMat = makeMat(
    theme.isDark ? theme.outlineHex : 0xd97706,
    0.55,
    0.2,
  );
  const stakeDist = plotSize * 0.36;
  [
    [-stakeDist, -stakeDist],
    [stakeDist, -stakeDist],
    [stakeDist, stakeDist],
    [-stakeDist, stakeDist],
  ].forEach(([sx, sz]) => {
    const stake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6),
      stakeMat,
    );
    stake.position.set(sx, 0.24, sz);
    stake.castShadow = true;
    root.add(stake);
  });

  // Glowing dashed "Missing Piece" jigsaw perimeter
  const points2D = jigsawShape.getSpacedPoints(80);
  const linePoints = points2D.map((p) => new THREE.Vector3(p.x, 0.055, -p.y));
  const borderGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
  const dashedBorder = new THREE.LineLoop(
    borderGeo,
    new THREE.LineDashedMaterial({
      color: theme.outlineHex,
      dashSize: 0.14,
      gapSize: 0.08,
      transparent: true,
      opacity: 0.9,
    }),
  );
  dashedBorder.computeLineDistances();
  root.add(dashedBorder);

  // Faint bobbing holographic tent silhouette inside the excavation pit
  const holoGroup = new THREE.Group();
  holoGroup.position.y = 0.26;
  const holoPrism = new THREE.ConeGeometry(0.42, 0.48, 4);
  const holoEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(holoPrism),
    new THREE.LineBasicMaterial({
      color: theme.holoHex,
      transparent: true,
      opacity: 0.45,
    }),
  );
  holoEdges.rotation.y = Math.PI / 4;
  holoEdges.position.y = 0.24;
  holoGroup.add(holoEdges);
  root.add(holoGroup);

  return { root, holoGroup, dashedBorder };
}

function buildJigsawBasePad(
  plotSize: number,
  colorHex: string,
  accentHex: string,
  seed: number,
  theme: CityThemeConfig,
  uniforms: ThemeShaderUniforms,
): THREE.Group {
  const base = new THREE.Group();
  const tabs = {
    top: seed % 2 === 0 ? 1 : -1,
    right: (seed + 1) % 2 === 0 ? 1 : -1,
    bottom: seed % 3 === 0 ? -1 : 1,
    left: (seed + 2) % 2 === 0 ? -1 : 1,
  };

  const jigsawShape = createJigsawShape(plotSize * 0.78, tabs);
  const slabGeo = new THREE.ExtrudeGeometry(jigsawShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 10,
  });
  slabGeo.rotateX(-Math.PI / 2);

  const baseColor = new THREE.Color(accentHex);
  if (theme.id === 'cyberpunk-neon') {
    baseColor.lerp(new THREE.Color(0x1e293b), 0.52);
  } else if (theme.id === 'medieval-stone') {
    baseColor.lerp(new THREE.Color(0xa8a29e), 0.55);
  } else if (theme.id === 'space-colony') {
    baseColor.lerp(new THREE.Color(0x475569), 0.5);
  }

  const slab = new THREE.Mesh(
    slabGeo,
    makeMat(baseColor, theme.wallRoughness, 0.08, uniforms, 'slab'),
  );
  slab.position.y = 0.04;
  slab.castShadow = true;
  slab.receiveShadow = true;
  base.add(slab);

  const trimRing = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.08, 1.86),
    makeMat(
      theme.id === 'cyberpunk-neon' ? colorHex : theme.wallSecondaryHex,
      0.55,
      theme.steelMetalness * 0.4,
    ),
  );
  trimRing.position.y = 0.27;
  trimRing.castShadow = true;
  trimRing.receiveShadow = true;
  base.add(trimRing);

  return base;
}

export function buildGoldenPuzzleTrophy(topY: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, topY, 0);

  const goldMat = makeBrushedGoldMat();
  const trophyShape = createJigsawShape(0.62, {
    top: 1,
    right: 1,
    bottom: -1,
    left: -1,
  });
  const pieceGeo = new THREE.ExtrudeGeometry(trophyShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 10,
  });
  pieceGeo.center();

  const pieceMesh = new THREE.Mesh(pieceGeo, goldMat);
  pieceMesh.castShadow = true;
  group.add(pieceMesh);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.026, 8, 32),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.85,
    }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.36;
  group.add(halo);

  return group;
}

function makeGableRoof(
  halfW: number,
  peakH: number,
  depth: number,
  mat: THREE.Material,
): THREE.Mesh {
  const gable = new THREE.Shape();
  gable.moveTo(-halfW, 0);
  gable.lineTo(halfW, 0);
  gable.lineTo(0, peakH);
  gable.closePath();
  const geo = new THREE.ExtrudeGeometry(gable, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Master 20-Tier Realistic Architectural Progression Builder (Levels 1 through 20).
 * Every single question in a 20-question session unlocks a distinct building type!
 */
export function buildRealisticBuildingForLevel(
  rawLevel: number,
  plotSize: number,
  seed: number,
  colorHex: string,
  accentHex: string,
  theme: CityThemeConfig,
  facadeTex: FacadeTexturePair,
  uniforms: ThemeShaderUniforms,
  hasGoldenBonus: boolean,
): BuildingAssembly {
  const level = Math.max(1, Math.min(Math.floor(rawLevel), MAX_BUILDING_TIER));
  const root = new THREE.Group();
  const swayTrees: THREE.Group[] = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const spinRings: THREE.Object3D[] = [];
  let trophyGroup: THREE.Group | null = null;

  const basePad = buildJigsawBasePad(
    plotSize,
    colorHex,
    accentHex,
    seed,
    theme,
    uniforms,
  );
  root.add(basePad);

  const groundY = 0.31;
  const wallMat = makeMat(
    theme.wallPrimaryHex,
    theme.wallRoughness,
    theme.id === 'space-colony' ? 0.35 : 0.04,
    uniforms,
    'wall',
  );
  const secondaryMat = makeMat(
    theme.wallSecondaryHex,
    Math.min(0.92, theme.wallRoughness + 0.08),
    0.08,
  );
  const accentMat = makeMat(colorHex, 0.52, 0.14);
  const steelMat = makeMat(
    theme.steelHex,
    theme.steelRoughness,
    theme.steelMetalness,
  );
  const trimMat = makeMat(theme.trimHex, 0.5, 0.2);
  const glassMat = makeGlassMat(theme);
  const glowMat = makeGlowAccentMat(colorHex, theme);
  const woodMat = makeMat(
    theme.id === 'space-colony' ? 0x64748b : 0x78350f,
    0.84,
    0.05,
  );
  const b = new THREE.Group();
  b.position.y = groundY;
  root.add(b);

  switch (level) {
    // =========================================================================
    // TIER 1: CANVAS PUP TENT + CAMPFIRE
    // =========================================================================
    case 1: {
      const gravel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 0.88, 0.05, 16),
        makeMat(theme.pitEarthUpperHex, 0.94, 0.02),
      );
      gravel.position.y = 0.025;
      gravel.receiveShadow = true;
      b.add(gravel);

      const fabric = new THREE.Color(theme.tentFabricHex).lerp(
        new THREE.Color(colorHex),
        0.34,
      );
      const tent = makeGableRoof(0.56, 0.78, 1.0, makeMat(fabric, 0.88, 0.02));
      tent.position.set(-0.08, 0.04, -0.06);
      b.add(tent);

      const fly = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 1.08), accentMat);
      fly.position.set(-0.08, 0.82, -0.06);
      b.add(fly);

      const doorTri = new THREE.Shape();
      doorTri.moveTo(-0.22, 0);
      doorTri.lineTo(0.22, 0);
      doorTri.lineTo(0, 0.52);
      doorTri.closePath();
      const door = new THREE.Mesh(
        new THREE.ShapeGeometry(doorTri),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: theme.glassEmissiveHex,
          emissiveIntensity: 0.45,
        }),
      );
      door.position.set(-0.08, 0.05, 0.475);
      b.add(door);

      // Campfire ring + ember
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const st = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.05, 0),
          secondaryMat,
        );
        st.position.set(0.5 + Math.cos(a) * 0.13, 0.06, 0.52 + Math.sin(a) * 0.13);
        b.add(st);
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.18, 6),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: theme.id === 'space-colony' ? 0x38bdf8 : 0xf97316,
          emissiveIntensity: 1.5,
        }),
      );
      flame.position.set(0.5, 0.13, 0.52);
      b.add(flame);
      break;
    }

    // =========================================================================
    // TIER 2: EXPEDITION BASECAMP (Large Safari Pavilion Tent + Side Awning)
    // =========================================================================
    case 2: {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.44), woodMat);
      deck.position.y = 0.06;
      deck.receiveShadow = true;
      deck.castShadow = true;
      b.add(deck);

      const fabric = new THREE.Color(theme.tentFabricHex).lerp(
        new THREE.Color(colorHex),
        0.25,
      );
      const canvasMat = makeMat(fabric, 0.85, 0.02);

      // Raised tent sidewalls + pitched canvas roof
      const tentWalls = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.58, 1.06),
        canvasMat,
      );
      tentWalls.position.set(-0.1, 0.41, -0.05);
      tentWalls.castShadow = true;
      b.add(tentWalls);

      const roof = makeGableRoof(0.7, 0.56, 1.16, accentMat);
      roof.position.set(-0.1, 0.7, -0.05);
      b.add(roof);

      // Extended side shade awning supported by wooden poles
      const awning = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.96), canvasMat);
      awning.position.set(0.64, 0.66, -0.05);
      awning.rotation.z = -0.22;
      awning.castShadow = true;
      b.add(awning);

      [-0.44, 0.36].forEach((pz) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.6, 6),
          woodMat,
        );
        post.position.set(0.84, 0.34, pz);
        b.add(post);
      });

      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        glassMat,
      );
      lantern.position.set(0.68, 0.46, 0.25);
      b.add(lantern);

      // Flagpole on top
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.48, 6),
        steelMat,
      );
      pole.position.set(-0.1, 1.46, 0.5);
      b.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.02), accentMat);
      flag.position.set(0.02, 1.62, 0.5);
      b.add(flag);
      break;
    }

    // =========================================================================
    // TIER 3: TIMBER LOG CABIN + STONE CHIMNEY + FIREWOOD PORCH
    // =========================================================================
    case 3: {
      const stoneBase = new THREE.Mesh(
        new THREE.BoxGeometry(1.44, 0.2, 1.34),
        secondaryMat,
      );
      stoneBase.position.y = 0.1;
      stoneBase.castShadow = true;
      b.add(stoneBase);

      const logMat = makeMat(
        theme.id === 'cyberpunk-neon' ? 0x334155 : 0x92400e,
        0.86,
        0.04,
      );
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.88, 1.12), logMat);
      cabin.position.y = 0.64;
      cabin.castShadow = true;
      cabin.receiveShadow = true;
      b.add(cabin);

      // Crossed log corner ends
      [0.34, 0.58, 0.82].forEach((ly) => {
        const logX = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 1.44, 8),
          logMat,
        );
        logX.rotation.z = Math.PI / 2;
        logX.position.set(0, ly, 0.56);
        b.add(logX);
      });

      const roof = makeGableRoof(0.84, 0.78, 1.34, accentMat);
      roof.position.y = 1.08;
      b.add(roof);

      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.86, 0.24),
        secondaryMat,
      );
      chimney.position.set(0.46, 1.56, -0.18);
      chimney.castShadow = true;
      b.add(chimney);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.08), trimMat);
      door.position.set(0, 0.48, 0.58);
      b.add(door);

      [-0.4, 0.4].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.08), glassMat);
        win.position.set(wx, 0.66, 0.58);
        b.add(win);
      });

      const pine = createSwayingTree(theme, 0.78);
      pine.position.set(-0.82, 0, 0.66);
      b.add(pine);
      swayTrees.push(pine);
      break;
    }

    // =========================================================================
    // TIER 4: STONE & TIMBER COTTAGE + PICKET YARD
    // =========================================================================
    case 4: {
      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.26, 1.32),
        secondaryMat,
      );
      footing.position.y = 0.13;
      footing.castShadow = true;
      b.add(footing);

      const walls = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.08, 1.24), wallMat);
      walls.position.y = 0.8;
      walls.castShadow = true;
      walls.receiveShadow = true;
      b.add(walls);

      // Timber framing beams
      [
        [-0.7, -0.61],
        [0.7, -0.61],
        [-0.7, 0.61],
        [0.7, 0.61],
      ].forEach(([cx, cz]) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 0.09), trimMat);
        beam.position.set(cx, 0.8, cz);
        b.add(beam);
      });

      const roof = makeGableRoof(0.9, 0.94, 1.42, accentMat);
      roof.position.y = 1.34;
      b.add(roof);

      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.8, 0.24),
        secondaryMat,
      );
      chimney.position.set(0.42, 1.98, -0.22);
      b.add(chimney);

      const porch = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.16, 0.34),
        secondaryMat,
      );
      porch.position.set(0, 0.08, 0.78);
      b.add(porch);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.6, 0.07), accentMat);
      door.position.set(0, 0.54, 0.63);
      b.add(door);

      [-0.44, 0.44].forEach((wx) => {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.08), glassMat);
        pane.position.set(wx, 0.82, 0.63);
        b.add(pane);
      });

      const tree = createSwayingTree(theme, 0.86);
      tree.position.set(-0.84, 0, 0.74);
      b.add(tree);
      swayTrees.push(tree);
      break;
    }

    // =========================================================================
    // TIER 5: SUBURBAN BUNGALOW (L-Shaped Home + Side Garage + Dormer)
    // =========================================================================
    case 5: {
      // Main house block
      const mainBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 1.24, 1.42),
        wallMat,
      );
      mainBody.position.set(-0.3, 0.62, 0);
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      b.add(mainBody);

      const mainRoof = makeGableRoof(0.7, 0.88, 1.54, accentMat);
      mainRoof.position.set(-0.3, 1.24, 0);
      b.add(mainRoof);

      // Attached side wing / garage
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.96, 1.08),
        secondaryMat,
      );
      wing.position.set(0.54, 0.48, 0.1);
      wing.castShadow = true;
      b.add(wing);

      const wingRoof = makeGableRoof(0.46, 0.56, 1.18, accentMat);
      wingRoof.rotation.y = Math.PI / 2;
      wingRoof.position.set(0.54, 0.96, 0.1);
      b.add(wingRoof);

      // Garage door + front picture windows
      const garageDoor = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.56, 0.06),
        trimMat,
      );
      garageDoor.position.set(0.54, 0.3, 0.65);
      b.add(garageDoor);

      const frontWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.42, 0.08),
        glassMat,
      );
      frontWin.position.set(-0.3, 0.72, 0.72);
      b.add(frontWin);

      // Attic dormer
      const dormer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.42), wallMat);
      dormer.position.set(-0.3, 1.66, 0.45);
      b.add(dormer);
      const dormerGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.06),
        glassMat,
      );
      dormerGlass.position.set(-0.3, 1.66, 0.67);
      b.add(dormerGlass);

      const tree = createSwayingTree(theme, 0.95);
      tree.position.set(0.84, 0, -0.72);
      b.add(tree);
      swayTrees.push(tree);
      break;
    }

    // =========================================================================
    // TIER 6: TWO-STORY URBAN TOWNHOUSE + BALCONY + STREETLAMP
    // =========================================================================
    case 6: {
      const floor1 = new THREE.Mesh(
        new THREE.BoxGeometry(1.52, 1.12, 1.36),
        secondaryMat,
      );
      floor1.position.y = 0.56;
      floor1.castShadow = true;
      b.add(floor1);

      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 0.11, 1.46),
        trimMat,
      );
      cornice.position.y = 1.16;
      b.add(cornice);

      const floor2 = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.16, 1.32), wallMat);
      floor2.position.y = 1.78;
      floor2.castShadow = true;
      b.add(floor2);

      const roof = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 1.18, 0.9, 4),
        accentMat,
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.81;
      roof.castShadow = true;
      b.add(roof);

      const balcony = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.09, 0.3),
        steelMat,
      );
      balcony.position.set(0, 1.24, 0.78);
      b.add(balcony);

      [-0.44, 0.44].forEach((wx) => {
        [0.58, 1.78].forEach((wy) => {
          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.38, 0.08),
            glassMat,
          );
          pane.position.set(wx, wy, 0.68);
          b.add(pane);
        });
      });

      const tree = createSwayingTree(theme, 0.92);
      tree.position.set(-0.88, 0, 0.78);
      b.add(tree);
      swayTrees.push(tree);

      const lamp = createStreetLamp(theme, 1.0);
      lamp.position.set(0.86, 0, 0.78);
      b.add(lamp);
      break;
    }

    // =========================================================================
    // TIER 7: VICTORIAN MANOR HOUSE (Corner Turret + Conical Spire)
    // =========================================================================
    case 7: {
      const manorBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 2.38, 1.36),
        wallMat,
      );
      manorBody.position.set(-0.1, 1.19, -0.06);
      manorBody.castShadow = true;
      manorBody.receiveShadow = true;
      b.add(manorBody);

      const mainRoof = makeGableRoof(0.84, 0.98, 1.48, accentMat);
      mainRoof.position.set(-0.1, 2.38, -0.06);
      b.add(mainRoof);

      // Iconic Cylindrical Corner Turret + Conical Witch-Hat Spire
      const turret = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.44, 2.86, 12),
        secondaryMat,
      );
      turret.position.set(0.62, 1.43, 0.56);
      turret.castShadow = true;
      b.add(turret);

      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.52, 1.24, 12),
        accentMat,
      );
      spire.position.set(0.62, 3.48, 0.56);
      spire.castShadow = true;
      b.add(spire);

      // Turret & manor glowing windows
      [0.85, 1.85, 2.55].forEach((wy) => {
        const tWin = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.34, 0.08),
          glassMat,
        );
        tWin.position.set(0.62, wy, 0.98);
        b.add(tWin);
      });
      [-0.48, 0.05].forEach((wx) => {
        [0.72, 1.78].forEach((wy) => {
          const mWin = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.42, 0.08),
            glassMat,
          );
          mWin.position.set(wx, wy, 0.63);
          b.add(mWin);
        });
      });

      const tree = createSwayingTree(theme, 0.95);
      tree.position.set(-0.88, 0, 0.78);
      b.add(tree);
      swayTrees.push(tree);
      break;
    }

    // =========================================================================
    // TIER 8: THREE-STORY CORNER BAKERY & FLATS (Storefront + Skylight)
    // =========================================================================
    case 8: {
      const groundShop = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 1.05, 1.56),
        secondaryMat,
      );
      groundShop.position.y = 0.525;
      groundShop.castShadow = true;
      b.add(groundShop);

      const shopWindow = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.72, 1.6),
        glassMat,
      );
      shopWindow.position.y = 0.44;
      b.add(shopWindow);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.12, 0.36),
        accentMat,
      );
      awning.position.set(0, 0.92, 0.9);
      awning.rotation.x = 0.25;
      b.add(awning);

      const upperFloors = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 2.75, 1.52),
        makeFacadeMat(facadeTex, theme, 1.0, 0.55, colorHex),
      );
      upperFloors.position.y = 2.42;
      upperFloors.castShadow = true;
      b.add(upperFloors);

      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.22, 1.62),
        trimMat,
      );
      parapet.position.y = 3.88;
      b.add(parapet);

      // Rooftop glass greenhouse skylight
      const skylight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.54, 0.52, 4),
        glassMat,
      );
      skylight.rotation.y = Math.PI / 4;
      skylight.position.y = 4.24;
      b.add(skylight);
      break;
    }

    // =========================================================================
    // TIER 9: FOUR-STORY MID-RISE APARTMENTS + ROOFTOP WATER TOWER
    // =========================================================================
    case 9: {
      const lobby = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.0, 1.6),
        secondaryMat,
      );
      lobby.position.y = 0.5;
      lobby.castShadow = true;
      b.add(lobby);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.64, 3.6, 1.54),
        makeFacadeMat(facadeTex, theme, 1.05, 0.85, colorHex),
      );
      body.position.y = 2.8;
      body.castShadow = true;
      b.add(body);

      [1.02, 2.8, 4.62].forEach((cy) => {
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(1.74, 0.12, 1.64),
          cy === 4.62 ? accentMat : trimMat,
        );
        band.position.y = cy;
        b.add(band);
      });

      // Classic rooftop water tower on stilts
      const wt = new THREE.Group();
      wt.position.set(0.38, 4.68, -0.26);
      [
        [-0.12, -0.12],
        [0.12, -0.12],
        [-0.12, 0.12],
        [0.12, 0.12],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.42, 6),
          steelMat,
        );
        leg.position.set(lx, 0.21, lz);
        wt.add(leg);
      });
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.46, 12),
        woodMat,
      );
      tank.position.y = 0.6;
      wt.add(tank);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.2, 12), steelMat);
      cap.position.y = 0.92;
      wt.add(cap);
      b.add(wt);

      const hvac = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.34, 0.44),
        steelMat,
      );
      hvac.position.set(-0.36, 4.86, 0.24);
      b.add(hvac);
      break;
    }

    // =========================================================================
    // TIER 10: FIVE-STORY GRAND BOUTIQUE HOTEL (U-Shaped Courtyard + Flagpoles)
    // =========================================================================
    case 10: {
      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(1.78, 1.15, 1.7),
        secondaryMat,
      );
      podium.position.y = 0.575;
      podium.castShadow = true;
      b.add(podium);

      // Entrance canopy marquee
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.14, 0.44),
        accentMat,
      );
      canopy.position.set(0, 0.88, 0.96);
      b.add(canopy);

      // Rear core + two flanking forward wings (U-shaped grand hotel)
      const hotelMat = makeFacadeMat(facadeTex, theme, 1.1, 1.1, colorHex);
      const rearCore = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 4.35, 0.92),
        hotelMat,
      );
      rearCore.position.set(0, 3.3, -0.34);
      rearCore.castShadow = true;
      b.add(rearCore);

      [-0.56, 0.56].forEach((wx) => {
        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 4.05, 0.72),
          hotelMat,
        );
        wing.position.set(wx, 3.15, 0.42);
        wing.castShadow = true;
        b.add(wing);
      });

      // Rooftop penthouse conservatory + twin flagpoles
      const pent = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.72, 0.68),
        glassMat,
      );
      pent.position.set(0, 5.82, -0.34);
      b.add(pent);

      const pentRoof = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.12, 0.78),
        accentMat,
      );
      pentRoof.position.set(0, 6.22, -0.34);
      b.add(pentRoof);

      [-0.56, 0.56].forEach((fx) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.022, 0.76, 6),
          steelMat,
        );
        pole.position.set(fx, 5.56, 0.52);
        b.add(pole);
      });
      break;
    }

    // =========================================================================
    // TIER 11: SIX-STORY CIVIC CLOCKTOWER HALL
    // =========================================================================
    case 11: {
      const hall = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, 3.2, 1.66),
        makeFacadeMat(facadeTex, theme, 1.1, 0.8, colorHex),
      );
      hall.position.y = 1.6;
      hall.castShadow = true;
      b.add(hall);

      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(1.84, 0.18, 1.76),
        trimMat,
      );
      cornice.position.y = 3.26;
      b.add(cornice);

      // Rising Central Clocktower Shaft
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 2.75, 1.06),
        wallMat,
      );
      tower.position.y = 4.72;
      tower.castShadow = true;
      b.add(tower);

      // 4 Illuminated Clock Faces
      const dialMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      });
      [
        [0, 5.45, 0.54, 0],
        [0, 5.45, -0.54, Math.PI],
        [0.54, 5.45, 0, Math.PI / 2],
        [-0.54, 5.45, 0, -Math.PI / 2],
      ].forEach(([cx, cy, cz, rotY]) => {
        const dial = new THREE.Mesh(new THREE.CircleGeometry(0.32, 18), dialMat);
        dial.position.set(cx, cy, cz);
        dial.rotation.y = rotY;
        b.add(dial);
      });

      // Stepped Copper/Accent Cupola Spire
      const cupola = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 1.35, 4),
        accentMat,
      );
      cupola.rotation.y = Math.PI / 4;
      cupola.position.y = 6.76;
      cupola.castShadow = true;
      b.add(cupola);
      break;
    }

    // =========================================================================
    // TIER 12: EIGHT-STORY CORPORATE HIGH-RISE + TERRACE
    // =========================================================================
    case 12: {
      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(1.78, 1.15, 1.7),
        secondaryMat,
      );
      podium.position.y = 0.575;
      podium.castShadow = true;
      b.add(podium);

      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 4.4, 1.54),
        makeFacadeMat(facadeTex, theme, 1.2, 1.2, colorHex),
      );
      lower.position.y = 3.35;
      lower.castShadow = true;
      b.add(lower);

      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 1.85, 1.16),
        makeFacadeMat(facadeTex, theme, 0.95, 0.65, colorHex),
      );
      upper.position.y = 6.48;
      upper.castShadow = true;
      b.add(upper);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.16, 1.24),
        glowMat,
      );
      crown.position.y = 7.46;
      b.add(crown);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.055, 0.85, 8),
        steelMat,
      );
      mast.position.y = 7.95;
      b.add(mast);
      addBeaconTip(b, 0, 8.4, 0, 0.07, theme, beaconMeshes);
      break;
    }

    // =========================================================================
    // TIER 13: ART-DECO ZIGGURAT SKYSCRAPER (Stepped Wedding-Cake Setbacks)
    // =========================================================================
    case 13: {
      const tiers = [
        { w: 1.8, h: 2.2, y: 1.1, repY: 0.7 },
        { w: 1.54, h: 2.2, y: 3.3, repY: 0.7 },
        { w: 1.24, h: 1.9, y: 5.35, repY: 0.6 },
        { w: 0.92, h: 1.4, y: 7.0, repY: 0.45 },
      ];
      tiers.forEach((t) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(t.w, t.h, t.w),
          makeFacadeMat(facadeTex, theme, 1.1, t.repY, colorHex),
        );
        mesh.position.y = t.y;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        b.add(mesh);

        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(t.w + 0.08, 0.1, t.w + 0.08),
          glowMat,
        );
        trim.position.y = t.y + t.h / 2 + 0.04;
        b.add(trim);
      });

      const spireBase = new THREE.Mesh(
        new THREE.ConeGeometry(0.56, 1.0, 4),
        accentMat,
      );
      spireBase.rotation.y = Math.PI / 4;
      spireBase.position.y = 8.22;
      b.add(spireBase);

      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.06, 0.95, 8),
        steelMat,
      );
      needle.position.y = 8.95;
      b.add(needle);
      addBeaconTip(b, 0, 9.45, 0, 0.07, theme, beaconMeshes);
      break;
    }

    // =========================================================================
    // TIER 14: CANTILEVERED GLASS ECO-TOWER (Sky-Garden Terraces)
    // =========================================================================
    case 14: {
      const blocks = [
        { w: 1.56, h: 2.8, d: 1.48, x: 0, y: 1.4, z: 0 },
        { w: 1.42, h: 2.6, d: 1.36, x: 0.24, y: 4.1, z: -0.14 },
        { w: 1.34, h: 2.5, d: 1.28, x: -0.2, y: 6.65, z: 0.16 },
        { w: 1.08, h: 1.85, d: 1.06, x: 0.08, y: 8.82, z: -0.06 },
      ];
      blocks.forEach((blk, idx) => {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(blk.w, blk.h, blk.d),
          makeFacadeMat(facadeTex, theme, 1.1, 0.9, colorHex),
        );
        box.position.set(blk.x, blk.y, blk.z);
        box.castShadow = true;
        box.receiveShadow = true;
        b.add(box);

        // Hanging Sky-Garden Trees on each cantilevered ledge!
        if (idx < 3) {
          const skyTree = createSwayingTree(theme, 0.65);
          skyTree.position.set(
            blk.x + (idx % 2 === 0 ? -0.45 : 0.45),
            blk.y + blk.h / 2,
            blk.z + 0.36,
          );
          b.add(skyTree);
          swayTrees.push(skyTree);
        }
      });

      const solarCap = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.12, 1.14),
        glowMat,
      );
      solarCap.position.set(0.08, 9.8, -0.06);
      b.add(solarCap);
      addBeaconTip(b, 0.08, 10.22, -0.06, 0.07, theme, beaconMeshes);
      break;
    }

    // =========================================================================
    // TIER 15: TWIN-TOWER SKYBRIDGE COMPLEX
    // =========================================================================
    case 15: {
      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(1.86, 1.1, 1.66),
        steelMat,
      );
      podium.position.y = 0.55;
      podium.castShadow = true;
      b.add(podium);

      const twinMat = makeFacadeMat(facadeTex, theme, 0.85, 2.2, colorHex);
      [-0.5, 0.5].forEach((tx) => {
        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(0.76, 8.2, 1.24),
          twinMat,
        );
        shaft.position.set(tx, 5.2, 0);
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        b.add(shaft);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.24, 1.28),
          accentMat,
        );
        cap.position.set(tx, 9.42, 0);
        b.add(cap);

        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.048, 1.45, 8),
          steelMat,
        );
        spire.position.set(tx, 10.25, 0);
        b.add(spire);
        addBeaconTip(b, tx, 11.0, 0, 0.065, theme, beaconMeshes);
      });

      // Two Illuminated Enclosed Glass Skybridges Connecting Both Towers!
      [4.8, 7.6].forEach((by) => {
        const bridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.44, 0.62),
          glassMat,
        );
        bridge.position.set(0, by, 0);
        bridge.castShadow = true;
        b.add(bridge);

        const bridgeBeam = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.1, 0.68),
          glowMat,
        );
        bridgeBeam.position.set(0, by - 0.24, 0);
        b.add(bridgeBeam);
      });
      break;
    }

    // =========================================================================
    // TIER 16: TWISTING DIAGRID SKYSCRAPER (Spiraled Rotating Segments)
    // =========================================================================
    case 16: {
      const podium = new THREE.Mesh(
        new THREE.CylinderGeometry(0.96, 1.08, 1.1, 8),
        steelMat,
      );
      podium.position.y = 0.55;
      podium.castShadow = true;
      b.add(podium);

      const segCount = 9;
      const segH = 1.06;
      const twistMat = makeFacadeMat(facadeTex, theme, 1.0, 0.35, colorHex);
      for (let i = 0; i < segCount; i++) {
        const t = i / (segCount - 1);
        const width = THREE.MathUtils.lerp(1.48, 0.86, t);
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(width, segH, width),
          twistMat,
        );
        seg.position.y = 1.1 + i * segH + segH / 2;
        seg.rotation.y = i * 0.16;
        seg.castShadow = true;
        seg.receiveShadow = true;
        b.add(seg);

        // Glowing accent floor collar every 3 segments
        if (i % 3 === 2) {
          const collar = new THREE.Mesh(
            new THREE.BoxGeometry(width + 0.08, 0.08, width + 0.08),
            glowMat,
          );
          collar.position.y = 1.1 + (i + 1) * segH;
          collar.rotation.y = i * 0.16;
          b.add(collar);
        }
      }

      const topY = 1.1 + segCount * segH;
      const helipad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.58, 0.14, 16),
        steelMat,
      );
      helipad.position.y = topY + 0.07;
      b.add(helipad);

      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.05, 1.2, 8),
        steelMat,
      );
      spire.position.y = topY + 0.72;
      b.add(spire);
      addBeaconTip(b, 0, topY + 1.35, 0, 0.07, theme, beaconMeshes);
      break;
    }

    // =========================================================================
    // TIER 17: SUPERTALL EXOSKELETON SKYSCRAPER + TWIN SPIRES
    // =========================================================================
    case 17: {
      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(1.86, 1.2, 1.8),
        steelMat,
      );
      podium.position.y = 0.6;
      podium.castShadow = true;
      b.add(podium);

      const shaft1 = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 6.1, 1.58),
        makeFacadeMat(facadeTex, theme, 1.2, 2.0, colorHex),
      );
      shaft1.position.y = 4.25;
      shaft1.castShadow = true;
      b.add(shaft1);

      const skyLobby = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, 0.28, 1.66),
        glowMat,
      );
      skyLobby.position.y = 7.36;
      b.add(skyLobby);

      const shaft2 = new THREE.Mesh(
        new THREE.BoxGeometry(1.28, 3.2, 1.22),
        makeFacadeMat(facadeTex, theme, 1.0, 1.2, colorHex),
      );
      shaft2.position.y = 9.08;
      shaft2.castShadow = true;
      b.add(shaft2);

      // External vertical exoskeleton columns
      [
        [-0.84, -0.8],
        [0.84, -0.8],
        [-0.84, 0.8],
        [0.84, 0.8],
      ].forEach(([rx, rz]) => {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 7.6, 0.14),
          steelMat,
        );
        col.position.set(rx, 4.9, rz);
        b.add(col);
      });

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.85, 0.88),
        accentMat,
      );
      crown.position.y = 11.08;
      b.add(crown);

      [-0.28, 0.28].forEach((sx) => {
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.06, 1.65, 8),
          steelMat,
        );
        spire.position.set(sx, 12.25, 0);
        b.add(spire);
        addBeaconTip(b, sx, 13.1, 0, 0.075, theme, beaconMeshes);
      });
      break;
    }

    // =========================================================================
    // TIER 18: IMPERIAL OBSERVATORY CITADEL (Geodesic Dome + Viewing Ring)
    // =========================================================================
    case 18: {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.18, 1.4, 8),
        steelMat,
      );
      base.rotation.y = Math.PI / 8;
      base.position.y = 0.7;
      base.castShadow = true;
      b.add(base);

      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 1.04, 8.6, 8),
        makeFacadeMat(facadeTex, theme, 1.4, 2.8, colorHex),
      );
      core.rotation.y = Math.PI / 8;
      core.position.y = 5.7;
      core.castShadow = true;
      b.add(core);

      // Wide Cantilevered Observation Deck Ring
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(1.26, 0.96, 0.56, 16),
        steelMat,
      );
      deck.position.y = 10.15;
      deck.castShadow = true;
      b.add(deck);

      const deckGlow = new THREE.Mesh(
        new THREE.TorusGeometry(1.24, 0.06, 8, 32),
        glowMat,
      );
      deckGlow.rotation.x = Math.PI / 2;
      deckGlow.position.y = 10.3;
      b.add(deckGlow);

      // Glowing Geodesic Observatory Dome on Top!
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.86, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        glassMat,
      );
      dome.position.y = 10.42;
      b.add(dome);

      // Vertical buttress fins
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 9.2, 0.28),
          accentMat,
        );
        fin.position.set(Math.cos(a) * 0.98, 5.4, Math.sin(a) * 0.98);
        fin.rotation.y = -a;
        b.add(fin);
      }

      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.06, 2.55, 8),
        steelMat,
      );
      antenna.position.y = 12.55;
      b.add(antenna);
      addBeaconTip(b, 0, 13.85, 0, 0.085, theme, beaconMeshes);
      break;
    }

    // =========================================================================
    // TIER 19: MEGATALL TWIN-RING SKYPORT SPIRE
    // =========================================================================
    case 19: {
      const plaza = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 1.35, 1.9),
        steelMat,
      );
      plaza.position.y = 0.675;
      plaza.castShadow = true;
      b.add(plaza);

      const lower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 1.12, 6.2, 8),
        makeFacadeMat(facadeTex, theme, 1.5, 2.4, colorHex),
      );
      lower.rotation.y = Math.PI / 8;
      lower.position.y = 4.45;
      lower.castShadow = true;
      b.add(lower);

      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.86, 4.6, 8),
        makeFacadeMat(facadeTex, theme, 1.1, 1.8, colorHex),
      );
      upper.rotation.y = Math.PI / 8;
      upper.position.y = 9.85;
      upper.castShadow = true;
      b.add(upper);

      // Dual Glowing Skyport Rings Encircling the Spire!
      [7.4, 11.4].forEach((ry, idx) => {
        const radius = idx === 0 ? 1.24 : 0.94;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(radius, 0.12, 12, 32),
          steelMat,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        ring.castShadow = true;
        b.add(ring);

        const glow = new THREE.Mesh(
          new THREE.TorusGeometry(radius + 0.1, 0.045, 8, 32),
          glowMat,
        );
        glow.rotation.x = Math.PI / 2;
        glow.position.y = ry;
        b.add(glow);
      });

      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.62, 1.55, 8),
        accentMat,
      );
      crown.rotation.y = Math.PI / 8;
      crown.position.y = 12.92;
      b.add(crown);

      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.075, 1.85, 8),
        steelMat,
      );
      needle.position.y = 14.25;
      b.add(needle);
      addBeaconTip(b, 0, 15.2, 0, 0.09, theme, beaconMeshes);
      break;
    }

    // =========================================================================
    // TIER 20: APEX ARCOLOGY LANDMARK (Colossal Wonder + Orbiting Halo + Trophy)
    // =========================================================================
    case 20:
    default: {
      // Triple-stepped monumental plaza pyramid
      const stepA = new THREE.Mesh(
        new THREE.BoxGeometry(1.94, 0.85, 1.94),
        steelMat,
      );
      stepA.position.y = 0.425;
      stepA.castShadow = true;
      b.add(stepA);

      const stepB = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.85, 1.66),
        secondaryMat,
      );
      stepB.position.y = 1.25;
      stepB.castShadow = true;
      b.add(stepB);

      // Soaring Faceted Crystal-and-Steel Arcology Shaft
      const shaftLower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 1.12, 6.4, 8),
        makeFacadeMat(facadeTex, theme, 1.6, 2.8, colorHex),
      );
      shaftLower.rotation.y = Math.PI / 8;
      shaftLower.position.y = 4.85;
      shaftLower.castShadow = true;
      b.add(shaftLower);

      const shaftUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.82, 5.2, 8),
        makeFacadeMat(facadeTex, theme, 1.2, 2.2, colorHex),
      );
      shaftUpper.rotation.y = Math.PI / 8;
      shaftUpper.position.y = 10.65;
      shaftUpper.castShadow = true;
      b.add(shaftUpper);

      // 4 Towering Gold-Trimmed Structural Mega-Ribs
      const goldTrim = makeBrushedGoldMat();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 11.4, 0.22),
          goldTrim,
        );
        rib.position.set(Math.cos(a) * 0.9, 6.8, Math.sin(a) * 0.9);
        rib.rotation.y = -a;
        b.add(rib);
      }

      // Dynamic Slowly Rotating Halo Rings Around the Arcology Crown!
      const haloPivot = new THREE.Group();
      haloPivot.position.y = 11.4;
      const outerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.32, 0.065, 10, 36),
        goldTrim,
      );
      outerHalo.rotation.x = Math.PI / 2.25;
      haloPivot.add(outerHalo);

      const innerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.06, 0.045, 8, 32),
        glowMat,
      );
      innerHalo.rotation.x = -Math.PI / 2.35;
      haloPivot.add(innerHalo);
      b.add(haloPivot);
      spinRings.push(haloPivot);

      // Illuminated Diamond Spire Finial
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.64, 0),
        glassMat,
      );
      diamond.scale.set(0.9, 1.75, 0.9);
      diamond.position.y = 13.9;
      b.add(diamond);

      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.08, 1.85, 8),
        goldTrim,
      );
      needle.position.y = 15.25;
      b.add(needle);
      addBeaconTip(b, 0, 16.22, 0, 0.095, theme, beaconMeshes);

      trophyGroup = buildGoldenPuzzleTrophy(16.9);
      root.add(trophyGroup);
      break;
    }
  }

  // Bestow a hovering Golden Puzzle Trophy for Fastest Answer winners on Tiers 4..19 as well
  if (hasGoldenBonus && !trophyGroup && level >= 4) {
    trophyGroup = buildGoldenPuzzleTrophy(getBuildingTopHeight(level) - 0.15);
    root.add(trophyGroup);
  }

  return { root, swayTrees, trophyGroup, beaconMeshes, spinRings };
}
