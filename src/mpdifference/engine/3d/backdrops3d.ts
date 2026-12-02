import * as THREE from 'three';
import type { PuzzleTheme, ThemePalette } from '../../types/game';
import { addPart, Scene3DResources } from './materials3d';

export const GROUND_Y = -2.4;

/** Helper: sculpted 3D cartoon pine tree for alpine/coastal backgrounds */
function addBgPine(
  parent: THREE.Object3D,
  res: Scene3DResources,
  x: number,
  y: number,
  z: number,
  scale: number,
  snowy: boolean
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.9, 8)), res.clay('#78350F', 0.78), [0, 0.45, 0]);
  addPart(g, res.trackGeo(new THREE.ConeGeometry(0.95, 1.35, 10)), res.clay('#15803D', 0.75), [0, 1.25, 0]);
  addPart(g, res.trackGeo(new THREE.ConeGeometry(0.75, 1.2, 10)), res.clay('#16A34A', 0.75), [0, 1.95, 0]);
  addPart(g, res.trackGeo(new THREE.ConeGeometry(0.55, 1.0, 10)), res.clay('#22C55E', 0.72), [0, 2.55, 0]);
  if (snowy) {
    addPart(g, res.trackGeo(new THREE.ConeGeometry(0.36, 0.55, 10)), res.clay('#FFFFFF', 0.68), [0, 2.86, 0]);
  }
  parent.add(g);
}

/** Helper: sculpted 3D tiered stone fountain for conservatory / town piazza */
function addBgFountain(
  parent: THREE.Object3D,
  res: Scene3DResources,
  x: number,
  y: number,
  z: number,
  scale = 1
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const stone = res.clay('#E2E8F0', 0.68);
  const stoneDark = res.clay('#CBD5E1', 0.72);
  const water = res.glossy('#38BDF8', 0.14, 0.95);
  // Outer octagonal basin
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(2.35, 2.5, 0.75, 12)), stone, [0, 0.38, 0]);
  addPart(g, res.trackGeo(new THREE.TorusGeometry(2.35, 0.16, 8, 24)), stoneDark, [0, 0.78, 0], [Math.PI / 2, 0, 0]);
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(2.15, 2.15, 0.12, 18)), water, [0, 0.68, 0]);
  // Center pedestal + upper bowls
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.36, 0.52, 1.95, 12)), stoneDark, [0, 1.35, 0]);
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(1.18, 0.45, 0.38, 16)), stone, [0, 2.15, 0]);
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(1.02, 1.02, 0.08, 16)), water, [0, 2.34, 0]);
  addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 0.95, 10)), stoneDark, [0, 2.75, 0]);
  addPart(g, res.trackGeo(new THREE.SphereGeometry(0.32, 12, 10)), res.glossy('#7DD3FC', 0.15, 0.95), [0, 3.35, 0]);
  // Sparkling water splash droplets
  [-0.55, 0.55].forEach((sx) => {
    addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), res.glass('#E0F2FE', 0.8), [sx, 2.85, 0.25]);
    addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), res.glass('#E0F2FE', 0.8), [sx * 1.9, 1.55, 0.45]);
  });
  parent.add(g);
}

/** Helper: draped overhead fairy-light / pennant garland string */
function addDrapedGarland(
  parent: THREE.Object3D,
  res: Scene3DResources,
  pStart: [number, number, number],
  pEnd: [number, number, number],
  sag: number,
  colors: string[],
  mode: 'bulbs' | 'pennants',
  count = 11
) {
  const midX = (pStart[0] + pEnd[0]) / 2;
  const midY = (pStart[1] + pEnd[1]) / 2 - sag;
  const midZ = (pStart[2] + pEnd[2]) / 2;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(...pStart),
    new THREE.Vector3(midX, midY, midZ),
    new THREE.Vector3(...pEnd),
  ]);
  addPart(
    parent,
    res.trackGeo(new THREE.TubeGeometry(curve, 20, 0.045, 6, false)),
    res.clay('#1E1B2E', 0.6),
    [0, 0, 0],
    [0, 0, 0],
    [1, 1, 1],
    false,
    false
  );
  for (let i = 1; i < count; i++) {
    const pt = curve.getPoint(i / count);
    const col = colors[i % colors.length];
    if (mode === 'bulbs') {
      addPart(
        parent,
        res.trackGeo(new THREE.SphereGeometry(0.22, 10, 8)),
        res.emissive(col, col, 1.05),
        [pt.x, pt.y - 0.16, pt.z],
        [0, 0, 0],
        [1, 1, 1],
        false,
        false
      );
    } else {
      addPart(
        parent,
        res.trackGeo(new THREE.ConeGeometry(0.28, 0.56, 4)),
        res.glossy(col, 0.28),
        [pt.x, pt.y - 0.3, pt.z],
        [Math.PI, 0, 0],
        [1, 1, 0.28],
        false,
        false
      );
    }
  }
}

export function buildBackdrop3D(
  scene: THREE.Scene,
  theme: PuzzleTheme,
  palette: ThemePalette,
  res: Scene3DResources
): void {
  const world = new THREE.Group();
  scene.add(world);

  // 1. Vibrant Layered Sky Cyclorama Plane in the far back
  const skyTex = res.createSkyTexture(theme, palette);
  const skyGeo = res.trackGeo(new THREE.PlaneGeometry(94, 52));
  const skyMat = res.trackMat(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      fog: false,
    })
  );
  addPart(world, skyGeo, skyMat, [0, 7.2, -33], [0, 0, 0], [1, 1, 1], false, false);

  // 2. Main Sculpted 3D Ground Plane (extends seamlessly past camera edges)
  const groundTex = res.createGroundTexture(theme, palette);
  const groundGeo = res.trackGeo(new THREE.PlaneGeometry(68, 38));
  const isWater = theme === 'lighthouse';
  const groundMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: isWater ? 0.2 : 0.76,
      metalness: isWater ? 0.12 : 0.02,
    })
  );
  const groundMesh = addPart(
    world,
    groundGeo,
    groundMat,
    [0, GROUND_Y, -3],
    [-Math.PI / 2, 0, 0],
    [1, 1, 1],
    false,
    true
  );
  groundMesh.receiveShadow = true;

  const trimMat = res.clay(palette.structureTrim, 0.48);
  const structMat = res.clay(palette.structure, 0.62);
  const horizonMat = res.clay(palette.horizon, 0.74);
  const warmMat = res.clay(palette.warmAccent, 0.55);
  const whiteMat = res.clay('#FFFFFF', 0.66);
  const creamMat = res.clay('#FEF3C7', 0.68);
  const woodMat = res.clay('#92400E', 0.72);
  const darkWoodMat = res.clay('#5C3A21', 0.74);
  const goldMat = res.metal('#FACC15', 0.24, 0.84);
  const darkIronMat = res.metal('#1E293B', 0.35, 0.65);

  // =========================================================================
  // 1. CONSERVATORY — Grand Victorian Glasshouse, Tiered Fountain & Hanging Blooms
  // =========================================================================
  if (theme === 'conservatory') {
    const ribMat = res.metal(palette.structure, 0.32, 0.58);

    // Distant lush garden hill silhouettes visible through the glasshouse wall
    [-11, -3, 6, 13].forEach((hx, i) => {
      addPart(
        world,
        res.trackGeo(new THREE.SphereGeometry(4.5 + (i % 2), 14, 10)),
        res.clay(i % 2 === 0 ? '#4ADE80' : '#22C55E', 0.82),
        [hx, GROUND_Y + 0.8, -21.5],
        [0, 0, 0],
        [1.5, 0.85, 0.8],
        false,
        false
      );
    });

    // Vaulted Victorian Glasshouse Arched Iron Ribs (3 receding depth bays!)
    [-11.5, -14.8, -18.2].forEach((zPos, i) => {
      const r = 11.8 + i * 2.1;
      addPart(world, res.trackGeo(new THREE.TorusGeometry(r, 0.22, 10, 44, Math.PI)), ribMat, [0, GROUND_Y + 0.4, zPos], [0, 0, 0], [1.18, 0.92, 1]);
      // Cross purlin bars along upper arch
      for (let aIdx = 1; aIdx <= 5; aIdx++) {
        const ang = (aIdx / 6) * Math.PI;
        const px = Math.cos(ang) * r * 1.18;
        const py = GROUND_Y + 0.4 + Math.sin(ang) * r * 0.92;
        addPart(world, res.trackGeo(new THREE.BoxGeometry(0.16, 0.16, 3.6)), ribMat, [px, py, zPos - 1.7], [0, 0, ang]);
      }
    });

    // Translucent glass roof canopy panels catching sunlit highlights
    addPart(
      world,
      res.trackGeo(new THREE.CylinderGeometry(12.2, 12.2, 7.4, 24, 1, true, 0, Math.PI)),
      res.glass('#E0F2FE', 0.22),
      [0, GROUND_Y + 0.5, -14.8],
      [Math.PI / 2, 0, -Math.PI / 2],
      [0.92, 1, 1.18],
      false,
      false
    );

    // Ornate central glasshouse finial lantern cupola
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(1.9, 2.3, 1.1, 12)), ribMat, [0, GROUND_Y + 11.2, -14.8]);
    addPart(world, res.trackGeo(new THREE.ConeGeometry(2.1, 1.5, 12)), goldMat, [0, GROUND_Y + 12.4, -14.8]);

    // Vertical iron columns with curling botanical ivy leaves
    [-11, -6.5, -2.5, 2.5, 6.5, 11].forEach((x, idx) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.17, 0.22, 9.6, 10)), ribMat, [x, GROUND_Y + 4.8, -14.8]);
      // Climbing ivy blossoms on columns
      for (let k = 0; k < 5; k++) {
        addPart(
          world,
          res.trackGeo(new THREE.SphereGeometry(0.28, 8, 8)),
          res.clay(k % 2 === 0 ? '#22C55E' : '#4ADE80', 0.72),
          [x + Math.sin(k * 1.6 + idx) * 0.28, GROUND_Y + 2.0 + k * 1.3, -14.5]
        );
      }
    });
    addPart(world, res.trackGeo(new THREE.BoxGeometry(28, 0.34, 0.34)), goldMat, [0, GROUND_Y + 5.0, -14.5]);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(28, 0.24, 0.24)), goldMat, [0, GROUND_Y + 7.6, -14.5]);

    // 4 Hanging Floral Baskets suspended from the upper iron arch!
    [-8.4, -3.8, 3.8, 8.4].forEach((bx, i) => {
      const by = GROUND_Y + 7.2 + (Math.abs(bx) < 5 ? 1.4 : 0.2);
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6)), darkIronMat, [bx, by + 1.1, -11.5]);
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.68, 0.42, 0.55, 12)), warmMat, [bx, by, -11.5]);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.68, 12, 10)), res.clay('#16A34A', 0.72), [bx, by + 0.35, -11.5], [0, 0, 0], [1.2, 0.65, 1.1]);
      const bloomCol = i % 2 === 0 ? '#FB7185' : '#FACC15';
      [-0.4, 0, 0.4].forEach((fx) => {
        addPart(world, res.trackGeo(new THREE.SphereGeometry(0.22, 8, 8)), res.glossy(bloomCol, 0.25), [bx + fx, by + 0.52, -11.1]);
      });
    });

    // Ornate 3D Tiered Stone Fountain centerpiece in rear alcove!
    addBgFountain(world, res, 0, GROUND_Y, -12.3, 0.96);

    // Sculpted botanical bushes & colorful hydrangea clusters flanking fountain
    const bushCols = ['#22C55E', '#16A34A', '#4ADE80', '#15803D'];
    const flowerCols = ['#FB7185', '#FACC15', '#C084FC', '#38BDF8'];
    for (let i = 0; i < 19; i++) {
      const bx = -13.5 + i * 1.5;
      if (Math.abs(bx) < 2.3) continue; // keep fountain crisp
      const r = 1.1 + (i % 3) * 0.32;
      addPart(
        world,
        res.trackGeo(new THREE.SphereGeometry(r, 14, 12)),
        res.clay(bushCols[i % bushCols.length], 0.78),
        [bx, GROUND_Y + r * 0.66, -12.4 + (i % 2) * 0.45],
        [0, 0, 0],
        [1.15, 0.88, 0.9]
      );
      addPart(
        world,
        res.trackGeo(new THREE.SphereGeometry(0.24, 8, 8)),
        res.glossy(flowerCols[i % flowerCols.length], 0.22),
        [bx + 0.25, GROUND_Y + r * 0.92, -11.4]
      );
    }

    // Stepped terracotta planter border & miniature stone pathway leading from fountain
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 0.5, 0.75)), warmMat, [0, GROUND_Y + 0.25, -10.8]);
    // Flanking decorative garden lanterns on pedestals
    [-9.5, 9.5].forEach((lx) => {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(0.7, 1.3, 0.7)), res.clay('#E2E8F0', 0.7), [lx, GROUND_Y + 0.65, -10.6]);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.32, 12, 10)), res.emissive('#FEF08A', '#FACC15', 0.85), [lx, GROUND_Y + 1.55, -10.6]);
    });
    // Ornamental stone border carpet inlay on floor
    addPart(world, res.trackGeo(new THREE.RingGeometry(4.2, 4.65, 36)), goldMat, [0, GROUND_Y + 0.03, 0.2], [-Math.PI / 2, 0, 0], [1.45, 0.88, 1], false, true);
  }

  // =========================================================================
  // 2. LIGHTHOUSE — Rocky Coastal Village, Clipper Ship & Detailed Harbor Pier
  // =========================================================================
  if (theme === 'lighthouse') {
    // Multi-layered distant archipelago islands & rocky sea stacks
    addPart(world, res.trackGeo(new THREE.ConeGeometry(6.8, 5.2, 14)), res.clay('#38BDF8', 0.82), [-12.5, GROUND_Y + 2.0, -22.5], [0, 0.2, 0], [1.5, 0.9, 0.8], false, false);
    addPart(world, res.trackGeo(new THREE.ConeGeometry(7.2, 5.6, 14)), res.clay('#0EA5E9', 0.82), [11.5, GROUND_Y + 2.1, -23.0], [0, 0.5, 0], [1.5, 0.95, 0.8], false, false);

    // Main mid-distant grassy coastal cliff islands
    addPart(world, res.trackGeo(new THREE.ConeGeometry(5.8, 4.5, 16)), horizonMat, [-9.6, GROUND_Y + 1.8, -16.2], [0, 0, 0], [1.45, 1, 0.9]);
    addPart(world, res.trackGeo(new THREE.ConeGeometry(6.0, 4.3, 16)), horizonMat, [10.4, GROUND_Y + 1.7, -17.0], [0, 0.4, 0], [1.55, 0.92, 0.88]);
    // Sea stack rock pillars jutting from water
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.9, 1.55, 3.2, 9)), res.clay('#64748B', 0.82), [-1.6, GROUND_Y + 1.3, -15.4]);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.65, 1.15, 2.2, 8)), res.clay('#475569', 0.82), [0.4, GROUND_Y + 0.9, -16.4]);

    // Distant 3D Tall Clipper Ship sailing across the horizon bay!
    const ship = new THREE.Group();
    ship.position.set(3.2, GROUND_Y + 0.35, -18.5);
    ship.rotation.y = -0.35;
    addPart(ship, res.trackGeo(new THREE.BoxGeometry(2.8, 0.65, 0.95)), darkWoodMat, [0, 0.35, 0]);
    addPart(ship, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 8)), woodMat, [-0.5, 1.9, 0]);
    addPart(ship, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8)), woodMat, [0.55, 1.65, 0]);
    addPart(ship, res.trackGeo(new THREE.BoxGeometry(0.12, 1.45, 1.25)), whiteMat, [-0.4, 2.1, 0], [0, 0, 0.14]);
    addPart(ship, res.trackGeo(new THREE.BoxGeometry(0.12, 1.15, 1.05)), creamMat, [0.62, 1.9, 0], [0, 0, 0.14]);
    world.add(ship);

    // Coastal Lighthouse Keeper's Cottage + Red Boathouse + Pine Grove on left island!
    const cot = new THREE.Group();
    cot.position.set(-9.4, GROUND_Y + 3.4, -15.0);
    addPart(cot, res.trackGeo(new THREE.BoxGeometry(2.4, 1.45, 1.6)), whiteMat, [0, 0.72, 0]);
    addPart(cot, res.trackGeo(new THREE.ConeGeometry(1.95, 1.2, 4)), trimMat, [0, 2.02, 0], [0, Math.PI / 4, 0]);
    addPart(cot, res.trackGeo(new THREE.BoxGeometry(0.36, 0.9, 0.36)), res.clay('#B91C1C', 0.72), [0.65, 2.15, -0.25]);
    addPart(cot, res.trackGeo(new THREE.SphereGeometry(0.32, 10, 8)), whiteMat, [0.85, 2.85, -0.25]);
    addPart(cot, res.trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), whiteMat, [1.25, 3.35, -0.25]);
    [-0.55, 0.55].forEach((wx) => {
      addPart(cot, res.trackGeo(new THREE.BoxGeometry(0.44, 0.52, 0.12)), res.emissive('#FDE047', '#FDE047', 0.8), [wx, 0.78, 0.82]);
    });
    world.add(cot);

    // Coastal pine cluster on both islands
    addBgPine(world, res, -12.4, GROUND_Y + 2.4, -15.4, 0.78, false);
    addBgPine(world, res, -7.2, GROUND_Y + 2.6, -15.6, 0.65, false);
    addBgPine(world, res, 9.2, GROUND_Y + 2.8, -16.4, 0.82, false);
    addBgPine(world, res, 11.4, GROUND_Y + 2.6, -16.0, 0.72, false);

    // Little red boathouse perched at the water's edge on right island
    const bh = new THREE.Group();
    bh.position.set(8.8, GROUND_Y + 0.55, -13.6);
    addPart(bh, res.trackGeo(new THREE.BoxGeometry(2.0, 1.2, 1.5)), res.clay('#EF4444', 0.62), [0, 0.6, 0]);
    addPart(bh, res.trackGeo(new THREE.ConeGeometry(1.65, 0.95, 4)), res.clay('#1E293B', 0.68), [0, 1.65, 0], [0, Math.PI / 4, 0]);
    addPart(bh, res.trackGeo(new THREE.BoxGeometry(0.65, 0.75, 0.12)), darkWoodMat, [0, 0.4, 0.76]);
    world.add(bh);

    // Sculpted 3D whitecap foam wave ribbons across ocean mid-ground
    [-12.2, -8.4, -4.8].forEach((wz, idx) => {
      for (let wx = -11; wx <= 11; wx += 4.4) {
        addPart(
          world,
          res.trackGeo(new THREE.CapsuleGeometry(0.12, 1.4, 4, 8)),
          whiteMat,
          [wx + (idx % 2) * 1.8, GROUND_Y + 0.08, wz],
          [0, 0, Math.PI / 2],
          [1, 1, 0.6],
          false,
          true
        );
      }
    });

    // Rear-Left Sandy Rocky Headland with boulders & driftwood (kept behind gameplay stage)
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(4.8, 6.2, 1.15, 16)), res.clay('#E8C794', 0.82), [-10.4, GROUND_Y + 0.36, -12.6], [0, 0.3, 0], [1.35, 1, 0.75]);
    addPart(world, res.trackGeo(new THREE.DodecahedronGeometry(1.15, 0)), res.clay('#94A3B8', 0.8), [-12.2, GROUND_Y + 1.05, -11.4]);
    addPart(world, res.trackGeo(new THREE.DodecahedronGeometry(0.82, 0)), res.clay('#64748B', 0.8), [-10.8, GROUND_Y + 0.9, -11.0]);

    // Rear-Right Timber Harbor Pier with rope posts, wooden crates & life ring (kept behind gameplay stage)
    addPart(world, res.trackGeo(new THREE.BoxGeometry(11.5, 0.42, 3.2)), res.clay('#C98A55', 0.72), [8.8, GROUND_Y + 0.85, -11.8]);
    [4.4, 7.2, 10.0, 12.8].forEach((px) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 2.2, 10)), darkWoodMat, [px, GROUND_Y + 0.65, -10.4]);
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 2.2, 10)), darkWoodMat, [px, GROUND_Y + 0.65, -13.2]);
    });
    // Draped harbor rope connecting pier posts
    addDrapedGarland(world, res, [4.4, GROUND_Y + 1.65, -13.2], [12.8, GROUND_Y + 1.65, -13.2], 0.35, ['#E5D3B3'], 'bulbs', 2);
    // Harbor mooring bollard, cargo crates & red-white life preserver
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.26, 0.32, 0.68, 12)), darkIronMat, [4.8, GROUND_Y + 1.34, -10.9]);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(0.95, 0.85, 0.95)), res.clay('#D97706', 0.72), [11.8, GROUND_Y + 1.48, -11.8], [0, 0.25, 0]);
    addPart(world, res.trackGeo(new THREE.TorusGeometry(0.42, 0.14, 10, 18)), res.glossy('#EF4444', 0.25), [11.2, GROUND_Y + 1.45, -11.2]);
  }

  // =========================================================================
  // 3. OBSERVATORY — Grand Brass Dome, Refracting Telescope, Planets & Book Gallery
  // =========================================================================
  if (theme === 'observatory') {
    // Monumental 3D Brass Observatory Dome Shell & Slit Frame
    addPart(world, res.trackGeo(new THREE.TorusGeometry(13.6, 0.45, 12, 48, Math.PI)), goldMat, [0, GROUND_Y + 0.6, -15.2], [0, 0, 0], [1.18, 0.96, 1]);
    addPart(world, res.trackGeo(new THREE.TorusGeometry(11.8, 0.25, 10, 44, Math.PI)), res.metal('#92400E', 0.32, 0.78), [0, GROUND_Y + 0.6, -12.6], [0, 0, 0], [1.18, 0.96, 1]);
    // Giant brass dome gear track ring along upper balcony
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 0.55, 0.6)), goldMat, [0, GROUND_Y + 5.6, -14.8]);
    for (let gx = -12; gx <= 12; gx += 1.5) {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(0.42, 0.48, 0.72)), res.metal('#B45309', 0.28, 0.8), [gx, GROUND_Y + 5.95, -14.8]);
    }

    // Cosmic Vista Outside Dome: Ringed Saturn Planet + Cratered Moon + Twin Nebula Orbs
    const planet = new THREE.Group();
    planet.position.set(7.2, 5.4, -22.5);
    planet.rotation.z = -0.32;
    addPart(planet, res.trackGeo(new THREE.SphereGeometry(1.65, 22, 18)), res.glossy('#F97316', 0.32), [0, 0, 0], [0, 0, 0], [1, 1, 1], false, false);
    addPart(planet, res.trackGeo(new THREE.TorusGeometry(2.75, 0.2, 10, 36)), res.emissive('#FDE047', '#FACC15', 0.6), [0, 0, 0], [Math.PI * 0.42, 0, 0], [1, 1, 1], false, false);
    addPart(planet, res.trackGeo(new THREE.TorusGeometry(3.25, 0.09, 8, 36)), res.emissive('#38BDF8', '#38BDF8', 0.5), [0, 0, 0], [Math.PI * 0.42, 0, 0], [1, 1, 1], false, false);
    world.add(planet);

    // Glowing lavender moon on upper left sky
    addPart(world, res.trackGeo(new THREE.SphereGeometry(1.15, 18, 14)), res.emissive('#E0E7FF', '#A5B4FC', 0.55), [-8.4, 6.2, -23.5], [0, 0, 0], [1, 1, 1], false, false);
    addPart(world, res.trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), res.clay('#818CF8', 0.7), [-8.7, 6.45, -22.4], [0, 0, 0], [1, 1, 1], false, false);

    // Grand Background Brass Refractor Telescope mounted on observatory balcony!
    const tele = new THREE.Group();
    tele.position.set(-5.8, GROUND_Y + 3.4, -13.2);
    addPart(tele, res.trackGeo(new THREE.CylinderGeometry(0.55, 0.85, 3.4, 14)), darkIronMat, [0, -1.7, 0]);
    const barrel = new THREE.Group();
    barrel.rotation.z = -0.58;
    barrel.rotation.y = 0.28;
    addPart(barrel, res.trackGeo(new THREE.CylinderGeometry(0.68, 0.44, 5.2, 18)), goldMat, [0.4, 1.2, 0], [0, 0, Math.PI / 2]);
    addPart(barrel, res.trackGeo(new THREE.CylinderGeometry(0.76, 0.76, 0.4, 18)), res.metal('#B45309', 0.25, 0.85), [2.9, 1.2, 0], [0, 0, Math.PI / 2]);
    addPart(barrel, res.trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 18)), res.glass('#38BDF8', 0.75), [3.12, 1.2, 0], [0, 0, Math.PI / 2]);
    tele.add(barrel);
    world.add(tele);

    // Curved Library Bookcases & Brass Armillary Sphere on right gallery
    [6.4, 10.6].forEach((bx) => {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(3.4, 5.2, 1.1)), darkWoodMat, [bx, GROUND_Y + 2.6, -13.6]);
      const bookCols = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#A855F7'];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          addPart(
            world,
            res.trackGeo(new THREE.BoxGeometry(0.42, 0.85, 0.75)),
            res.clay(bookCols[(r * 3 + c) % bookCols.length], 0.62),
            [bx - 1.25 + c * 0.5, GROUND_Y + 1.2 + r * 1.35, -13.15]
          );
        }
      }
    });

    // Brass Armillary Sphere Monument in center rear
    const arm = new THREE.Group();
    arm.position.set(1.8, GROUND_Y + 3.2, -12.2);
    addPart(arm, res.trackGeo(new THREE.CylinderGeometry(0.45, 0.7, 2.2, 12)), structMat, [0, -2.1, 0]);
    addPart(arm, res.trackGeo(new THREE.TorusGeometry(1.15, 0.08, 8, 28)), goldMat, [0, 0, 0], [0.4, 0.3, 0]);
    addPart(arm, res.trackGeo(new THREE.TorusGeometry(1.15, 0.08, 8, 28)), goldMat, [0, 0, 0], [-0.6, 0.8, 0.4]);
    addPart(arm, res.trackGeo(new THREE.SphereGeometry(0.32, 12, 10)), res.emissive('#FACC15', '#F59E0B', 0.9), [0, 0, 0]);
    world.add(arm);

    // Balustrade railing & glowing astronomer globe sconces
    addPart(world, res.trackGeo(new THREE.BoxGeometry(28, 0.36, 0.58)), goldMat, [0, GROUND_Y + 2.25, -10.4]);
    for (let x = -12; x <= 12; x += 2) {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.25, 8)), structMat, [x, GROUND_Y + 1.12, -10.4]);
      if (Math.abs(x) === 4 || Math.abs(x) === 10) {
        addPart(world, res.trackGeo(new THREE.SphereGeometry(0.3, 10, 8)), res.emissive('#FEF08A', '#FACC15', 0.95), [x, GROUND_Y + 2.65, -10.4]);
      }
    }

    // Inlaid 3D Brass Celestial Compass Rings & 8 Star Points on floor
    [6.0, 3.8, 1.8].forEach((r) => {
      addPart(world, res.trackGeo(new THREE.TorusGeometry(r, 0.085, 8, 48)), goldMat, [0, GROUND_Y + 0.05, 0.6], [Math.PI / 2, 0, 0], [1, 1, 1], false, true);
    });
  }

  // =========================================================================
  // 4. CAFE — Storybook European Town Square, Clock Spire, Fountain & String Lights
  // =========================================================================
  if (theme === 'cafe') {
    // Distant Storybook Cathedral Clock-Tower Spire rising above the pastel rooftops!
    const spire = new THREE.Group();
    spire.position.set(0.2, GROUND_Y + 5.8, -19.5);
    addPart(spire, res.trackGeo(new THREE.BoxGeometry(3.4, 6.2, 3.2)), creamMat, [0, 3.1, 0]);
    addPart(spire, res.trackGeo(new THREE.ConeGeometry(2.7, 4.4, 4)), res.clay('#3B82F6', 0.55), [0, 8.2, 0], [0, Math.PI / 4, 0]);
    addPart(spire, res.trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 20)), whiteMat, [0, 4.6, 1.6], [Math.PI / 2, 0, 0]);
    addPart(spire, res.trackGeo(new THREE.TorusGeometry(0.96, 0.1, 8, 24)), goldMat, [0, 4.6, 1.68]);
    world.add(spire);

    // 6 Detailed Multi-Story Pastel European Townhouses with striped awnings, flower boxes & chimneys!
    const houses = [
      { x: -11.8, w: 4.3, h: 6.8, body: '#FDE68A', roof: '#EF4444', awning: '#EF4444' },
      { x: -7.2, w: 4.5, h: 7.9, body: '#FBCFE8', roof: '#3B82F6', awning: '#3B82F6' },
      { x: -2.4, w: 4.5, h: 7.1, body: '#BAE6FD', roof: '#F97316', awning: '#F97316' },
      { x: 2.5, w: 4.6, h: 8.1, body: '#FED7AA', roof: '#10B981', awning: '#10B981' },
      { x: 7.3, w: 4.5, h: 7.2, body: '#DDD6FE', roof: '#EC4899', awning: '#EC4899' },
      { x: 11.9, w: 4.4, h: 7.4, body: '#BBF7D0', roof: '#EF4444', awning: '#F59E0B' },
    ];
    houses.forEach((h, i) => {
      const g = new THREE.Group();
      g.position.set(h.x, GROUND_Y, -14.8);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(h.w, h.h, 3.6)), res.clay(h.body, 0.68), [0, h.h / 2, 0]);
      // Timber cornice & decorative trim band
      addPart(g, res.trackGeo(new THREE.BoxGeometry(h.w + 0.25, 0.34, 3.8)), whiteMat, [0, h.h - 0.1, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(h.w + 0.15, 0.22, 3.72)), woodMat, [0, 3.2, 0]);
      // Pitched gable roof + brick chimney
      addPart(g, res.trackGeo(new THREE.ConeGeometry(h.w * 0.78, 2.7, 4)), res.clay(h.roof, 0.55), [0, h.h + 1.32, 0], [0, Math.PI / 4, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.65, 1.35, 0.65)), res.clay('#B91C1C', 0.74), [h.w * 0.24, h.h + 1.5, -0.4]);
      // Ground-floor striped café awning & arched doorway
      addPart(g, res.trackGeo(new THREE.BoxGeometry(h.w * 0.82, 0.25, 1.25)), res.glossy(h.awning, 0.28), [0, 2.8, 2.1], [0.38, 0, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.15, 2.05, 0.2)), darkWoodMat, [0, 1.05, 1.82]);
      // Glowing upper windows with shutters & colorful flower boxes!
      [-1.02, 1.02].forEach((wx) => {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.96, 1.3, 0.18)), res.emissive('#FEF08A', '#FDE047', 0.45), [wx, h.h - 1.75, 1.82]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.32, 1.34, 0.16)), res.clay(h.roof, 0.6), [wx - 0.64, h.h - 1.75, 1.82]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.32, 1.34, 0.16)), res.clay(h.roof, 0.6), [wx + 0.64, h.h - 1.75, 1.82]);
        // Window flowerbox
        addPart(g, res.trackGeo(new THREE.BoxGeometry(1.1, 0.28, 0.34)), woodMat, [wx, h.h - 2.48, 1.94]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.24, 8, 8)), res.glossy(i % 2 === 0 ? '#FB7185' : '#FACC15', 0.25), [wx, h.h - 2.24, 2.0]);
      });
      world.add(g);
    });

    // Overhead festive café bistro string lights crisscrossing the town square!
    addDrapedGarland(world, res, [-12.5, GROUND_Y + 7.2, -12.0], [12.5, GROUND_Y + 7.4, -12.0], 1.5, ['#FEF08A', '#FDBA74', '#FDE047'], 'bulbs', 13);
    addDrapedGarland(world, res, [-12.5, GROUND_Y + 5.8, -11.4], [12.5, GROUND_Y + 6.0, -11.4], 1.1, ['#EF4444', '#FACC15', '#38BDF8', '#4ADE80'], 'pennants', 12);

    // Rear piazza fountain + stone sidewalk curb + vintage globe streetlamps
    addBgFountain(world, res, 0, GROUND_Y, -11.7, 0.78);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 0.38, 0.85)), res.clay('#94A3B8', 0.75), [0, GROUND_Y + 0.19, -10.6]);
    [-9.6, -4.8, 4.8, 9.6].forEach((lx) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.1, 0.16, 3.2, 8)), darkIronMat, [lx, GROUND_Y + 1.6, -10.6]);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.36, 12, 10)), res.emissive('#FEF08A', '#FACC15', 0.9), [lx, GROUND_Y + 3.35, -10.6]);
    });
  }

  // =========================================================================
  // 5. CHALET — 3-Tier Alpine Peaks, Cable Car Lift, Viaduct, Snow Village & Pines
  // =========================================================================
  if (theme === 'chalet') {
    // Far majestic glacier mountain range
    const farPeaks = [
      { x: -15.5, r: 6.4, h: 11.2, z: -23.5 },
      { x: -5.5, r: 7.4, h: 12.6, z: -24.5 },
      { x: 5.5, r: 7.2, h: 12.0, z: -24.0 },
      { x: 15.2, r: 6.4, h: 10.8, z: -23.5 },
    ];
    farPeaks.forEach((pk) => {
      addPart(world, res.trackGeo(new THREE.ConeGeometry(pk.r, pk.h, 7)), res.clay('#93C5FD', 0.8), [pk.x, GROUND_Y + pk.h * 0.45, pk.z], [0, 0.5, 0], [1, 1, 1], false, false);
      addPart(world, res.trackGeo(new THREE.ConeGeometry(pk.r * 0.48, pk.h * 0.48, 7)), whiteMat, [pk.x, GROUND_Y + pk.h * 0.72, pk.z], [0, 0.5, 0], [1, 1, 1], false, false);
    });

    // Mid-distant chunky snow-capped Alpine peaks
    const peaks = [
      { x: -10.8, r: 5.6, h: 9.4, z: -18.8 },
      { x: 0.4, r: 6.6, h: 11.2, z: -20.2 },
      { x: 11.2, r: 5.8, h: 9.2, z: -18.8 },
    ];
    peaks.forEach((pk) => {
      addPart(world, res.trackGeo(new THREE.ConeGeometry(pk.r, pk.h, 7)), horizonMat, [pk.x, GROUND_Y + pk.h * 0.45, pk.z], [0, 0.3, 0]);
      addPart(world, res.trackGeo(new THREE.ConeGeometry(pk.r * 0.46, pk.h * 0.46, 7)), whiteMat, [pk.x, GROUND_Y + pk.h * 0.74, pk.z], [0, 0.3, 0]);
    });

    // Overhead 3D Alpine Cable Car Gondola Lift crisscrossing the mountain valley!
    const cable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-15, GROUND_Y + 6.2, -16.5),
      new THREE.Vector3(0, GROUND_Y + 7.2, -16.5),
      new THREE.Vector3(15, GROUND_Y + 9.4, -16.5),
    ]);
    addPart(world, res.trackGeo(new THREE.TubeGeometry(cable, 24, 0.055, 6, false)), darkIronMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false, false);
    [0.24, 0.66].forEach((t, i) => {
      const pt = cable.getPoint(t);
      const cabin = new THREE.Group();
      cabin.position.set(pt.x, pt.y - 0.85, pt.z);
      addPart(cabin, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6)), darkIronMat, [0, 0.45, 0], [0, 0, 0], [1, 1, 1], false, false);
      addPart(cabin, res.trackGeo(new THREE.BoxGeometry(1.15, 0.85, 0.8)), res.glossy(i === 0 ? '#EF4444' : '#F59E0B', 0.25), [0, -0.15, 0], [0, 0, 0], [1, 1, 1], false, false);
      addPart(cabin, res.trackGeo(new THREE.BoxGeometry(0.85, 0.36, 0.84)), res.emissive('#FEF08A', '#FDE047', 0.65), [0, -0.04, 0], [0, 0, 0], [1, 1, 1], false, false);
      world.add(cabin);
    });

    // Multi-Arch Stone Railway Viaduct Bridge with snowy top ledge
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 0.58, 1.5)), res.clay('#94A3B8', 0.75), [0, GROUND_Y + 3.4, -13.2]);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 0.22, 1.65)), whiteMat, [0, GROUND_Y + 3.74, -13.2]);
    for (let x = -12; x <= 12; x += 4.8) {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(1.15, 3.4, 1.3)), res.clay('#CBD5E1', 0.76), [x, GROUND_Y + 1.7, -13.2]);
      if (x < 12) {
        addPart(world, res.trackGeo(new THREE.TorusGeometry(1.85, 0.36, 8, 16, Math.PI)), res.clay('#CBD5E1', 0.76), [x + 2.4, GROUND_Y + 1.4, -13.2]);
      }
    }

    // Cozy Alpine Village Chalets tucked along the snowy ridge + snowy pine forest!
    [
      { x: -8.6, z: -15.4, sc: 1.05 },
      { x: 6.4, z: -15.2, sc: 1.15 },
      { x: 11.4, z: -14.8, sc: 0.92 },
    ].forEach((ch) => {
      const g = new THREE.Group();
      g.position.set(ch.x, GROUND_Y + 0.1, ch.z);
      g.scale.setScalar(ch.sc);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(2.6, 1.85, 2.0)), woodMat, [0, 0.92, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(2.35, 1.5, 4)), res.clay('#B91C1C', 0.6), [0, 2.55, 0], [0, Math.PI / 4, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(2.42, 0.45, 4)), whiteMat, [0, 3.05, 0], [0, Math.PI / 4, 0]);
      [-0.6, 0.6].forEach((wx) => {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.54, 0.56, 0.14)), res.emissive('#FEF08A', '#F59E0B', 0.85), [wx, 1.05, 1.02]);
      });
      // Chimney smoke puffs
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.36, 0.85, 0.36)), res.clay('#64748B', 0.75), [0.7, 2.8, -0.3]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), whiteMat, [0.85, 3.55, -0.3]);
      world.add(g);
    });

    // Dense snow-dusted pine grove along the backdrop
    [-12.8, -10.8, -5.8, -3.4, 2.8, 4.4, 9.2, 13.0].forEach((px, i) => {
      addBgPine(world, res, px, GROUND_Y, -11.4 - (i % 2) * 1.4, 0.85 + (i % 3) * 0.22, true);
    });

    // Rustic wooden alpine fence & sculpted snowdrifts along rear meadow edge
    for (let i = 0; i < 4; i++) {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(0.28, 1.55, 0.28)), darkWoodMat, [-11.8 + i * 1.8, GROUND_Y + 0.75, -10.2]);
    }
    addPart(world, res.trackGeo(new THREE.BoxGeometry(6.0, 0.22, 0.18)), woodMat, [-9.1, GROUND_Y + 1.18, -10.2]);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(6.0, 0.22, 0.18)), woodMat, [-9.1, GROUND_Y + 0.66, -10.2]);
    // Sculpted snowdrifts on back-left/right corners
    addPart(world, res.trackGeo(new THREE.SphereGeometry(2.4, 14, 10)), whiteMat, [-12.2, GROUND_Y - 0.1, -10.8], [0, 0, 0], [1.4, 0.45, 0.7]);
    addPart(world, res.trackGeo(new THREE.SphereGeometry(2.2, 14, 10)), whiteMat, [12.2, GROUND_Y - 0.1, -10.8], [0, 0, 0], [1.35, 0.42, 0.7]);
  }

  // =========================================================================
  // 6. CLOCKSHOP — Victorian Horologist's Atelier, Giant Brass Gears & Packed Shelves
  // =========================================================================
  if (theme === 'clockshop') {
    // Cozy wood-paneled workshop back wall with exposed timber beams
    addPart(world, res.trackGeo(new THREE.BoxGeometry(34, 16, 0.8)), res.clay(palette.skyBottom, 0.76), [0, GROUND_Y + 8.0, -15.6], [0, 0, 0], [1, 1, 1], false, true);
    [-12, -6, 0, 6, 12].forEach((bx) => {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(0.55, 16, 1.05)), darkWoodMat, [bx, GROUND_Y + 8.0, -15.3]);
    });
    // Wainscoting baseboard & brass rail
    addPart(world, res.trackGeo(new THREE.BoxGeometry(34, 2.4, 1.05)), darkWoodMat, [0, GROUND_Y + 1.2, -14.8]);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(34, 0.36, 1.2)), goldMat, [0, GROUND_Y + 2.45, -14.7]);

    // Twin Arched Leaded-Glass Workshop Windows letting in warm golden sunlight!
    [-8.8, 8.8].forEach((wx) => {
      const wg = new THREE.Group();
      wg.position.set(wx, GROUND_Y + 6.2, -14.9);
      addPart(wg, res.trackGeo(new THREE.BoxGeometry(3.4, 3.8, 0.35)), darkWoodMat, [0, 0, 0]);
      addPart(wg, res.trackGeo(new THREE.BoxGeometry(2.9, 3.3, 0.4)), res.emissive('#FEF9C3', '#FDE047', 0.55), [0, 0, 0.04]);
      addPart(wg, res.trackGeo(new THREE.BoxGeometry(0.18, 3.5, 0.48)), darkWoodMat, [0, 0, 0.08]);
      addPart(wg, res.trackGeo(new THREE.BoxGeometry(3.1, 0.18, 0.48)), darkWoodMat, [0, 0.4, 0.08]);
      addPart(wg, res.trackGeo(new THREE.BoxGeometry(3.1, 0.18, 0.48)), darkWoodMat, [0, -0.7, 0.08]);
      world.add(wg);
    });

    // Giant Interlocking Sculpted 3D Brass Clockwork Gears on center back wall!
    const addWallGear = (x: number, y: number, r: number, mat: THREE.Material) => {
      const gg = new THREE.Group();
      gg.position.set(x, y, -14.7);
      addPart(gg, res.trackGeo(new THREE.TorusGeometry(r, r * 0.22, 8, 24)), mat, [0, 0, 0]);
      addPart(gg, res.trackGeo(new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.3, 12)), mat, [0, 0, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        addPart(gg, res.trackGeo(new THREE.BoxGeometry(r * 0.26, r * 0.3, 0.28)), mat, [Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, 0], [0, 0, a]);
      }
      world.add(gg);
    };
    addWallGear(-1.8, GROUND_Y + 7.6, 1.95, goldMat);
    addWallGear(1.6, GROUND_Y + 8.6, 1.35, res.metal('#D97706', 0.25, 0.82));
    addWallGear(2.4, GROUND_Y + 5.9, 1.05, res.metal('#CBD5E1', 0.24, 0.8));

    // Double-tier wooden workshop display shelves packed with curios, bottles & miniature clocks!
    [GROUND_Y + 4.4, GROUND_Y + 6.9].forEach((sy, tier) => {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(28, 0.4, 1.75)), woodMat, [0, sy, -13.9]);
      const curioCols = ['#EF4444', '#38BDF8', '#10B981', '#F59E0B', '#A855F7', '#FACC15'];
      for (let cx = -11.5; cx <= 11.5; cx += 2.3) {
        if (Math.abs(cx) < 3.4 && tier === 1) continue;
        const idx = Math.abs(Math.round(cx)) + tier * 3;
        if (idx % 3 === 0) {
          // Miniature mantel clock
          addPart(world, res.trackGeo(new THREE.BoxGeometry(0.85, 1.05, 0.55)), darkWoodMat, [cx, sy + 0.72, -13.6]);
          addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 14)), creamMat, [cx, sy + 0.82, -13.3], [Math.PI / 2, 0, 0]);
        } else if (idx % 3 === 1) {
          // Glowing apothecary / oil jar
          addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 12)), res.glossy(curioCols[idx % curioCols.length], 0.18, 0.9), [cx, sy + 0.65, -13.6]);
        } else {
          // Stack of horology manuals
          addPart(world, res.trackGeo(new THREE.BoxGeometry(0.9, 0.32, 0.7)), res.clay(curioCols[idx % curioCols.length], 0.65), [cx, sy + 0.36, -13.6]);
          addPart(world, res.trackGeo(new THREE.BoxGeometry(0.76, 0.28, 0.64)), res.clay(curioCols[(idx + 2) % curioCols.length], 0.65), [cx, sy + 0.66, -13.6]);
        }
      }
    });

    // Hanging Warm Brass Workshop Pendant Lamps from ceiling rafters
    [-5.6, 0, 5.6].forEach((lx) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6)), darkIronMat, [lx, GROUND_Y + 11.2, -11.5]);
      addPart(world, res.trackGeo(new THREE.ConeGeometry(0.95, 0.55, 14)), res.glossy('#15803D', 0.24, 0.8), [lx, GROUND_Y + 10.0, -11.5]);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.32, 10, 8)), res.emissive('#FEF08A', '#FACC15', 1.1), [lx, GROUND_Y + 9.68, -11.5]);
    });

    // Plush Multi-Ringed Woven Persian Rug on the timber floor
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(6.2, 6.2, 0.08, 40)), warmMat, [0, GROUND_Y + 0.04, 0.8], [0, 0, 0], [1.45, 1, 0.78], false, true);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(5.1, 5.1, 0.1, 40)), goldMat, [0, GROUND_Y + 0.05, 0.8], [0, 0, 0], [1.45, 1, 0.78], false, true);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(4.6, 4.6, 0.11, 40)), trimMat, [0, GROUND_Y + 0.055, 0.8], [0, 0, 0], [1.45, 1, 0.78], false, true);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 0.13, 40)), res.clay(palette.coolAccent, 0.72), [0, GROUND_Y + 0.065, 0.8], [0, 0, 0], [1.45, 1, 0.78], false, true);
  }

  // =========================================================================
  // 7. MESA — Redrock Canyon Amphitheater, Cliff Pueblo, Hoodoos & Desert Creek
  // =========================================================================
  if (theme === 'mesa') {
    // Far hazy canyon range silhouettes
    [-14, -4, 6, 15].forEach((mx, i) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(3.2, 5.4, 7.2 + (i % 2) * 1.8, 8)), res.clay('#FB923C', 0.82), [mx, GROUND_Y + 3.4, -23.5], [0, 0.4, 0], [1.3, 1, 0.85], false, false);
    });

    // Sculpted Multi-Terraced Redrock Flat-Topped Mesas with sandstone strata bands
    const mesas = [
      { x: -11.0, rt: 3.4, rb: 5.2, h: 6.2, z: -17.4 },
      { x: 10.2, rt: 4.1, rb: 5.8, h: 7.2, z: -18.0 },
    ];
    mesas.forEach((m) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(m.rt, m.rb, m.h, 9)), horizonMat, [m.x, GROUND_Y + m.h / 2, m.z]);
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(m.rt * 1.06, m.rt * 1.18, 0.7, 9)), res.clay(palette.highlight, 0.72), [m.x, GROUND_Y + m.h * 0.68, m.z]);
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(m.rt * 1.24, m.rt * 1.36, 0.65, 9)), res.clay('#EA580C', 0.76), [m.x, GROUND_Y + m.h * 0.34, m.z]);
    });

    // Dramatic Natural 3D Redrock Arch + Sculpted Balancing Hoodoo Spire!
    addPart(world, res.trackGeo(new THREE.TorusGeometry(4.0, 0.92, 10, 26, Math.PI)), structMat, [-1.6, GROUND_Y + 0.1, -14.6], [0, 0.16, 0]);
    // Balancing sandstone hoodoo spire on left mid-ground
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.55, 1.05, 3.2, 8)), res.clay('#C2410C', 0.78), [-7.4, GROUND_Y + 1.6, -13.4]);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(1.15, 0.65, 0.9, 8)), res.clay('#EA580C', 0.76), [-7.4, GROUND_Y + 3.4, -13.4]);

    // Multi-Tiered Cliffside Adobe Pueblo perched on right mesa with ladders & glowing windows!
    const pueblo = new THREE.Group();
    pueblo.position.set(9.8, GROUND_Y + 7.1, -17.4);
    addPart(pueblo, res.trackGeo(new THREE.BoxGeometry(3.8, 1.6, 2.4)), res.clay('#FDE68A', 0.76), [0, 0.8, 0]);
    addPart(pueblo, res.trackGeo(new THREE.BoxGeometry(2.3, 1.25, 1.8)), res.clay('#FCD34D', 0.76), [-0.4, 2.15, 0]);
    addPart(pueblo, res.trackGeo(new THREE.BoxGeometry(1.2, 0.85, 1.2)), res.clay('#FDE68A', 0.76), [-0.7, 3.15, 0]);
    // Wooden ladder leaning against pueblo wall + warm doorway
    addPart(pueblo, res.trackGeo(new THREE.BoxGeometry(0.55, 0.85, 0.12)), darkWoodMat, [0.8, 0.45, 1.22]);
    addPart(pueblo, res.trackGeo(new THREE.BoxGeometry(0.5, 0.5, 0.12)), res.emissive('#FEF08A', '#F59E0B', 0.75), [-0.4, 2.2, 0.92]);
    addPart(pueblo, res.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6)), woodMat, [0.3, 1.1, 1.35], [-0.24, 0, 0]);
    addPart(pueblo, res.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6)), woodMat, [0.62, 1.1, 1.35], [-0.24, 0, 0]);
    world.add(pueblo);

    // Winding Turquoise Desert Oasis Creek cutting across mid-back!
    const creek = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-15, GROUND_Y + 0.08, -10.8),
      new THREE.Vector3(-5, GROUND_Y + 0.08, -9.6),
      new THREE.Vector3(4, GROUND_Y + 0.08, -11.0),
      new THREE.Vector3(15, GROUND_Y + 0.08, -9.4),
    ]);
    addPart(world, res.trackGeo(new THREE.TubeGeometry(creek, 28, 0.95, 8, false)), res.glossy('#06B6D4', 0.16, 0.92), [0, 0, 0], [0, 0, 0], [1, 0.12, 1], false, true);

    // Desert sandstone boulders, sagebrush tufts & weathered wagon wheel along canyon edge
    [-11.8, -9.2, 9.6, 12.2].forEach((rx, i) => {
      addPart(world, res.trackGeo(new THREE.DodecahedronGeometry(0.85 + (i % 2) * 0.35, 0)), res.clay('#C2410C', 0.82), [rx, GROUND_Y + 0.55, -10.8 - (i % 2) * 1.2]);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.55, 10, 8)), res.clay('#65A30D', 0.78), [rx + (i < 2 ? 1.1 : -1.1), GROUND_Y + 0.36, -10.5]);
    });
    // Weathered wooden wagon wheel propped against rock on back-left
    const wheel = new THREE.Group();
    wheel.position.set(-11.4, GROUND_Y + 1.05, -10.1);
    wheel.rotation.y = 0.45;
    addPart(wheel, res.trackGeo(new THREE.TorusGeometry(0.92, 0.11, 8, 20)), woodMat, [0, 0, 0]);
    for (let s = 0; s < 4; s++) {
      addPart(wheel, res.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.8, 6)), woodMat, [0, 0, 0], [0, 0, (s / 4) * Math.PI]);
    }
    world.add(wheel);
  }

  // =========================================================================
  // 8. JAZZROOFTOP — Dual-Depth Art-Deco Skyline, Penthouse Marquee & Searchlights
  // =========================================================================
  if (theme === 'jazzrooftop') {
    // Sweeping dramatic midnight searchlight beams angled across the night sky!
    [-6.5, 5.8].forEach((sx, i) => {
      addPart(
        world,
        res.trackGeo(new THREE.ConeGeometry(2.6, 18, 16, 1, true)),
        res.glass('#FEF08A', 0.14),
        [sx, GROUND_Y + 11.0, -24.0],
        [0, 0, i === 0 ? -0.35 : 0.38],
        [1, 1, 0.4],
        false,
        false
      );
    });

    // Far silhouette skyscrapers (deep midnight layer)
    [-14, -7.5, -1.5, 4.5, 10.5, 15].forEach((tx, i) => {
      const h = 11.5 + (i % 3) * 2.4;
      addPart(world, res.trackGeo(new THREE.BoxGeometry(3.8, h, 3.0)), res.clay('#1E1B4B', 0.7), [tx, GROUND_Y + h / 2, -23.0], [0, 0, 0], [1, 1, 1], false, false);
      // Glowing antenna beacon spire
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.12, 2.2, 6)), res.metal('#94A3B8', 0.3, 0.8), [tx, GROUND_Y + h + 1.1, -23.0], [0, 0, 0], [1, 1, 1], false, false);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), res.emissive('#EF4444', '#EF4444', 1.2), [tx, GROUND_Y + h + 2.25, -23.0], [0, 0, 0], [1, 1, 1], false, false);
    });

    // Mid-ground Art-Deco Stepped Skyscrapers with illuminated golden window grids!
    const towers = [
      { x: -12.6, w: 3.4, h: 8.4, col: '#312E81' },
      { x: -8.8, w: 3.6, h: 10.8, col: '#3B2C7A' },
      { x: -4.9, w: 3.3, h: 7.9, col: '#272663' },
      { x: -0.8, w: 4.2, h: 11.8, col: '#4338CA' },
      { x: 3.5, w: 3.5, h: 8.8, col: '#2E2A6E' },
      { x: 7.5, w: 3.9, h: 11.2, col: '#3730A3' },
      { x: 11.8, w: 3.7, h: 9.4, col: '#4C1D95' },
    ];
    towers.forEach((t, i) => {
      const tg = new THREE.Group();
      tg.position.set(t.x, GROUND_Y, -17.6);
      addPart(tg, res.trackGeo(new THREE.BoxGeometry(t.w, t.h, 3.2)), res.clay(t.col, 0.65), [0, t.h / 2, 0]);
      // Stepped Art-Deco crown
      addPart(tg, res.trackGeo(new THREE.BoxGeometry(t.w * 0.68, 1.3, 2.3)), res.clay(t.col, 0.62), [0, t.h + 0.65, 0]);
      addPart(tg, res.trackGeo(new THREE.BoxGeometry(t.w * 0.74, 0.16, 2.4)), goldMat, [0, t.h + 1.32, 0]);
      // Lit golden windows
      for (let r = 0; r < 4; r++) {
        [-0.82, 0, 0.82].forEach((wx, c) => {
          const lit = (i + r * 2 + c) % 3 !== 0;
          addPart(
            tg,
            res.trackGeo(new THREE.BoxGeometry(0.52, 0.72, 0.14)),
            lit ? res.emissive('#FDE047', '#FACC15', 0.88) : res.clay('#1E1B4B', 0.5),
            [wx, t.h - 1.2 - r * 1.35, 1.62]
          );
        });
      }
      world.add(tg);
    });

    // Classic Rooftop Water Tower silhouette on back-left parapet
    const wt = new THREE.Group();
    wt.position.set(-10.8, GROUND_Y + 1.6, -11.4);
    [-0.7, 0.7].forEach((lx) => {
      addPart(wt, res.trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 8)), darkWoodMat, [lx, 1.2, 0]);
    });
    addPart(wt, res.trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 1.85, 14)), woodMat, [0, 3.1, 0]);
    addPart(wt, res.trackGeo(new THREE.ConeGeometry(1.38, 1.0, 14)), darkIronMat, [0, 4.5, 0]);
    world.add(wt);

    // Neon Jazz Club Rooftop Stairhead Penthouse on back-right!
    const club = new THREE.Group();
    club.position.set(10.2, GROUND_Y + 1.5, -11.4);
    addPart(club, res.trackGeo(new THREE.BoxGeometry(3.4, 3.2, 2.2)), res.clay('#7C2D12', 0.74), [0, 1.6, 0]);
    addPart(club, res.trackGeo(new THREE.BoxGeometry(2.8, 0.85, 0.35)), res.emissive('#EC4899', '#F43F5E', 1.05), [0, 2.95, 1.2]);
    addPart(club, res.trackGeo(new THREE.BoxGeometry(1.1, 2.1, 0.18)), res.emissive('#FDE047', '#F59E0B', 0.65), [0, 1.05, 1.12]);
    world.add(club);

    // Brick Rooftop Parapet Wall + Limestone Coping + Glowing Terrace Lanterns
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 1.5, 0.95)), res.clay('#B45309', 0.78), [0, GROUND_Y + 0.75, -10.5]);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30.4, 0.36, 1.2)), res.clay('#E2E8F0', 0.65), [0, GROUND_Y + 1.56, -10.5]);
    [-6.5, -1.5, 3.5].forEach((px) => {
      addPart(world, res.trackGeo(new THREE.BoxGeometry(0.95, 0.85, 0.95)), res.clay('#78350F', 0.74), [px, GROUND_Y + 2.1, -10.5]);
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.68, 12, 10)), res.clay('#15803D', 0.76), [px, GROUND_Y + 2.8, -10.5]);
    });

    // Twin Crisscrossing Glowing Edison Fairy-Bulb Cables draped across the night sky!
    const bulbCols = ['#FDE047', '#FB923C', '#38BDF8', '#F472B6', '#4ADE80'];
    addDrapedGarland(world, res, [-13, GROUND_Y + 9.2, -11.5], [13, GROUND_Y + 8.8, -11.5], 1.7, bulbCols, 'bulbs', 14);
    addDrapedGarland(world, res, [-13, GROUND_Y + 6.6, -10.8], [13, GROUND_Y + 7.0, -10.8], 1.2, bulbCols.slice().reverse(), 'bulbs', 12);

    // Raised warm-lit crimson velvet jazz bandstand rug on rooftop floor
    addPart(world, res.trackGeo(new THREE.BoxGeometry(11.5, 0.1, 6.2)), res.clay('#7F1D1D', 0.78), [0, GROUND_Y + 0.05, 0.8], [0, 0, 0], [1, 1, 1], false, true);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(10.8, 0.12, 5.5)), goldMat, [0, GROUND_Y + 0.055, 0.8], [0, 0, 0], [1, 1, 1], false, true);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(10.4, 0.13, 5.1)), res.clay('#4C1D95', 0.76), [0, GROUND_Y + 0.06, 0.8], [0, 0, 0], [1, 1, 1], false, true);
  }

  // =========================================================================
  // 9. CARNIVAL — Giant Lit Ferris Wheel, Roller Coaster, Midway Booths & Balloons
  // =========================================================================
  if (theme === 'carnival') {
    // Sweeping 3D Wooden Roller Coaster Arches swooping across the left skyline!
    const coasterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-15.5, GROUND_Y + 2.2, -18.0),
      new THREE.Vector3(-11.2, GROUND_Y + 8.6, -18.0),
      new THREE.Vector3(-6.4, GROUND_Y + 4.4, -18.0),
      new THREE.Vector3(-2.4, GROUND_Y + 6.6, -18.0),
      new THREE.Vector3(1.5, GROUND_Y + 2.6, -18.0),
    ]);
    addPart(world, res.trackGeo(new THREE.TubeGeometry(coasterCurve, 36, 0.24, 8, false)), res.glossy('#F97316', 0.3), [0, 0, 0]);
    for (let i = 1; i <= 11; i++) {
      const pt = coasterCurve.getPoint(i / 12);
      const h = pt.y - GROUND_Y;
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, h, 6)), whiteMat, [pt.x, GROUND_Y + h / 2, -18.1]);
    }

    // Giant Illuminated 3D Ferris Wheel on right skyline (with spokes, twinkling bulbs & 10 gondolas!)
    const wheel = new THREE.Group();
    wheel.position.set(7.6, GROUND_Y + 6.0, -15.6);
    addPart(wheel, res.trackGeo(new THREE.TorusGeometry(4.5, 0.24, 10, 36)), res.glossy('#F43F5E', 0.26), [0, 0, 0]);
    addPart(wheel, res.trackGeo(new THREE.TorusGeometry(3.0, 0.13, 8, 32)), goldMat, [0, 0, 0]);
    addPart(wheel, res.trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.7, 16)), goldMat, [0, 0, 0], [Math.PI / 2, 0, 0]);
    // 10 radial spokes + glowing bulbs
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addPart(wheel, res.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 9.0, 6)), whiteMat, [0, 0, 0], [0, 0, a]);
      addPart(wheel, res.trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), res.emissive('#FEF08A', '#FACC15', 1.0), [Math.cos(a) * 4.5, Math.sin(a) * 4.5, 0.22]);
    }
    // Support A-frame legs
    addPart(wheel, res.trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 6.8, 10)), structMat, [-2.4, -3.0, -0.45], [0, 0, -0.34]);
    addPart(wheel, res.trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 6.8, 10)), structMat, [2.4, -3.0, -0.45], [0, 0, 0.34]);
    // 10 colorful 3D gondolas
    const gCols = ['#38BDF8', '#FACC15', '#4ADE80', '#F472B6', '#A855F7'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addPart(wheel, res.trackGeo(new THREE.BoxGeometry(0.92, 0.68, 0.68)), res.glossy(gCols[i % gCols.length], 0.24), [Math.cos(a) * 4.5, Math.sin(a) * 4.5 - 0.34, 0.16]);
    }
    world.add(wheel);

    // Striped Carnival Midway Booths & Carousel Pavilion along the back boardwalk!
    const booths = [
      { x: -10.4, col: '#EF4444', roof: '#FACC15' },
      { x: -4.2, col: '#3B82F6', roof: '#F472B6' },
      { x: 1.6, col: '#10B981', roof: '#F97316' },
    ];
    booths.forEach((b) => {
      const bg = new THREE.Group();
      bg.position.set(b.x, GROUND_Y, -12.6);
      addPart(bg, res.trackGeo(new THREE.BoxGeometry(3.4, 2.6, 2.2)), res.glossy(b.col, 0.28), [0, 1.3, 0]);
      addPart(bg, res.trackGeo(new THREE.BoxGeometry(2.6, 1.3, 0.2)), res.emissive('#FEF08A', '#FDE047', 0.55), [0, 1.65, 1.12]);
      addPart(bg, res.trackGeo(new THREE.ConeGeometry(2.55, 1.45, 8)), res.glossy(b.roof, 0.26), [0, 3.3, 0]);
      addPart(bg, res.trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), goldMat, [0, 4.15, 0]);
      world.add(bg);
    });

    // Overhead Carnival Pennant Bunting & Twinkling Fairground String Lights!
    addDrapedGarland(world, res, [-13.5, GROUND_Y + 8.4, -11.4], [13.5, GROUND_Y + 8.4, -11.4], 1.6, ['#EF4444', '#FACC15', '#38BDF8', '#4ADE80', '#EC4899'], 'pennants', 15);
    addDrapedGarland(world, res, [-13.5, GROUND_Y + 6.4, -10.8], [13.5, GROUND_Y + 6.4, -10.8], 1.1, ['#FEF08A', '#F472B6', '#38BDF8', '#4ADE80'], 'bulbs', 13);

    // Floating Helium Balloon Clusters tied to left & right boardwalk posts!
    [-11.6, 11.6].forEach((bx) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.0, 8)), whiteMat, [bx, GROUND_Y + 1.0, -10.4]);
      [
        [-0.4, 3.4, '#EF4444'],
        [0.05, 4.1, '#FACC15'],
        [0.45, 3.55, '#38BDF8'],
      ].forEach(([dx, dy, col]) => {
        addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, (dy as number) - 1.8, 6)), whiteMat, [bx + (dx as number) * 0.5, GROUND_Y + 1.8 + ((dy as number) - 1.8) * 0.5, -10.4]);
        addPart(world, res.trackGeo(new THREE.SphereGeometry(0.46, 12, 10)), res.glossy(col as string, 0.15, 0.95), [bx + (dx as number), GROUND_Y + (dy as number), -10.4], [0, 0, 0], [0.95, 1.15, 0.95]);
      });
    });

    // Red-and-Gold Lit Boardwalk Curb
    addPart(world, res.trackGeo(new THREE.BoxGeometry(30, 0.58, 0.88)), res.glossy('#EF4444', 0.28), [0, GROUND_Y + 0.29, -10.6]);
    for (let x = -11; x <= 11; x += 2.0) {
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.2, 8, 8)), res.emissive('#FEF08A', '#FACC15', 0.95), [x, GROUND_Y + 0.65, -10.3]);
    }
  }

  // =========================================================================
  // 10. PIRATECOVE — Smoking Volcano, Waterfall Cliffs, Pirate Galleon & Tiki Torches
  // =========================================================================
  if (theme === 'piratecove') {
    // Towering Smoking Tropical Volcano Island on back-left
    addPart(world, res.trackGeo(new THREE.ConeGeometry(5.4, 7.6, 12)), res.clay('#6D4C41', 0.82), [-8.8, GROUND_Y + 3.4, -18.2]);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(1.18, 1.5, 0.78, 12)), res.emissive('#F97316', '#EA580C', 0.85), [-8.8, GROUND_Y + 6.9, -18.2]);
    // Lava glow stream down volcano slope
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.32, 2.8, 8)), res.emissive('#FB923C', '#EF4444', 0.75), [-8.1, GROUND_Y + 5.6, -16.6], [0.35, 0, -0.32]);
    // Rising 3D volcano smoke plume puffs
    addPart(world, res.trackGeo(new THREE.SphereGeometry(0.85, 12, 10)), whiteMat, [-8.4, GROUND_Y + 8.2, -17.8]);
    addPart(world, res.trackGeo(new THREE.SphereGeometry(1.1, 12, 10)), whiteMat, [-7.2, GROUND_Y + 9.4, -17.6]);
    addPart(world, res.trackGeo(new THREE.SphereGeometry(0.9, 12, 10)), whiteMat, [-5.6, GROUND_Y + 10.1, -17.5]);

    // Emerald Jungle Cove Cliffs on back-right with Cascading Sparkling Waterfall!
    addPart(world, res.trackGeo(new THREE.SphereGeometry(5.4, 16, 12)), res.clay('#15803D', 0.78), [10.8, GROUND_Y + 2.2, -17.8], [0, 0, 0], [1.45, 1.15, 0.9]);
    addPart(world, res.trackGeo(new THREE.CylinderGeometry(3.2, 4.2, 4.6, 10)), res.clay('#78716C', 0.82), [8.8, GROUND_Y + 2.3, -16.8]);
    // Cascading turquoise waterfall plunging into lagoon + misty splash!
    addPart(world, res.trackGeo(new THREE.BoxGeometry(1.4, 4.8, 0.4)), res.emissive('#67E8F9', '#06B6D4', 0.55), [8.2, GROUND_Y + 2.4, -14.6], [0.14, 0, 0]);
    [7.6, 8.2, 8.8].forEach((fx) => {
      addPart(world, res.trackGeo(new THREE.SphereGeometry(0.55, 10, 8)), whiteMat, [fx, GROUND_Y + 0.35, -14.1]);
    });

    // Anchored 3D Pirate Galleon Ship bobbing in the turquoise lagoon!
    const galleon = new THREE.Group();
    galleon.position.set(1.2, GROUND_Y + 0.4, -13.6);
    galleon.rotation.y = 0.25;
    // Wooden ship hull + raised stern castle
    addPart(galleon, res.trackGeo(new THREE.CylinderGeometry(2.2, 1.4, 1.1, 14)), darkWoodMat, [0, 0.55, 0], [0, 0, 0], [1.45, 1, 0.58]);
    addPart(galleon, res.trackGeo(new THREE.BoxGeometry(1.7, 1.35, 1.45)), woodMat, [-1.9, 1.15, 0]);
    addPart(galleon, res.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.14)), res.emissive('#FDE047', '#F59E0B', 0.85), [-1.9, 1.25, 0.74]);
    // Mainmast, foremast & billowing cream sails + Jolly Roger flag!
    [-0.5, 1.1].forEach((mx, i) => {
      const mh = i === 0 ? 4.4 : 3.4;
      addPart(galleon, res.trackGeo(new THREE.CylinderGeometry(0.08, 0.11, mh, 8)), woodMat, [mx, 0.9 + mh / 2, 0]);
      addPart(galleon, res.trackGeo(new THREE.BoxGeometry(0.14, mh * 0.45, i === 0 ? 2.1 : 1.55)), creamMat, [mx + 0.22, 1.5 + mh * 0.36, 0], [0, 0, -0.14]);
      addPart(galleon, res.trackGeo(new THREE.BoxGeometry(0.14, mh * 0.26, i === 0 ? 1.5 : 1.1)), creamMat, [mx + 0.18, 1.5 + mh * 0.74, 0], [0, 0, -0.1]);
    });
    // Black pirate flag atop mainmast
    addPart(galleon, res.trackGeo(new THREE.BoxGeometry(0.95, 0.55, 0.08)), darkIronMat, [-0.05, 5.2, 0]);
    addPart(galleon, res.trackGeo(new THREE.SphereGeometry(0.13, 8, 8)), whiteMat, [-0.05, 5.22, 0.06]);
    world.add(galleon);

    // Sparkling Multi-Band Turquoise Lagoon Water & White Foamy Surf Ribbon
    addPart(world, res.trackGeo(new THREE.BoxGeometry(36, 0.16, 9.2)), res.glossy('#06B6D4', 0.16, 0.9), [0, GROUND_Y + 0.06, -12.4], [0, 0, 0], [1, 1, 1], false, true);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(36, 0.18, 1.2)), res.glossy('#22D3EE', 0.18, 0.85), [0, GROUND_Y + 0.08, -8.3], [0, 0, 0], [1, 1, 1], false, true);
    addPart(world, res.trackGeo(new THREE.BoxGeometry(36, 0.2, 0.65)), whiteMat, [0, GROUND_Y + 0.1, -7.5], [0, 0, 0], [1, 1, 1], false, true);

    // Weathered Stone Tiki Totem Statue + Glowing Bamboo Tiki Torches framing the cove beach!
    const tiki = new THREE.Group();
    tiki.position.set(-11.4, GROUND_Y, -11.2);
    tiki.rotation.y = 0.42;
    addPart(tiki, res.trackGeo(new THREE.CylinderGeometry(0.95, 1.12, 3.1, 10)), res.clay('#78716C', 0.82), [0, 1.55, 0]);
    addPart(tiki, res.trackGeo(new THREE.BoxGeometry(1.5, 0.34, 0.35)), res.clay('#57534E', 0.82), [0, 2.35, 0.9]);
    addPart(tiki, res.trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), res.emissive('#4ADE80', '#22C55E', 0.9), [-0.36, 1.95, 0.92]);
    addPart(tiki, res.trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), res.emissive('#4ADE80', '#22C55E', 0.9), [0.36, 1.95, 0.92]);
    world.add(tiki);

    // Wooden Pirate Plank Jetty on right shoreline + Lit Tiki Torches
    addPart(world, res.trackGeo(new THREE.BoxGeometry(4.4, 0.3, 2.4)), woodMat, [11.2, GROUND_Y + 0.45, -11.2], [0, -0.25, 0]);
    [-7.8, 8.2].forEach((tx) => {
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8)), woodMat, [tx, GROUND_Y + 1.1, -10.5]);
      addPart(world, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.14, 0.45, 8)), darkWoodMat, [tx, GROUND_Y + 2.25, -10.5]);
      addPart(world, res.trackGeo(new THREE.ConeGeometry(0.26, 0.65, 8)), res.emissive('#F97316', '#FACC15', 1.15), [tx, GROUND_Y + 2.75, -10.5]);
    });
  }
}
