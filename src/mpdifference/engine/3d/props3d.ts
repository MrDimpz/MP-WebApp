import * as THREE from 'three';
import type { DifferenceTarget, PropKind, SceneProp, ThemePalette } from '../../types/game';
import { addPart, Scene3DResources } from './materials3d';
import {
  addBowtie3D,
  addCartoonEyes3D,
  addLadybug3D,
  addStar3D,
  buildCharacterOrNature3D,
  CHAR_AND_NATURE_3D_KINDS,
  type Prop3DVisuals,
} from './characters3d';

/**
 * Mirrors a 3D prop cleanly across its local X=0 plane without breaking
 * backface culling, normals, or shadows (swaps triangle winding on each
 * freshly-constructed geometry so FrontSide remains outward-facing).
 */
function mirrorGroupX(group: THREE.Group): void {
  group.scale.x *= -1;
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const geo = obj.geometry;
    if (!geo) return;
    const index = geo.getIndex();
    if (index) {
      const arr = index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      index.needsUpdate = true;
    } else {
      const pos = geo.getAttribute('position');
      if (!pos) return;
      const attrs = Object.values(geo.attributes);
      for (const rawAttr of attrs) {
        if (!(rawAttr instanceof THREE.BufferAttribute)) continue;
        const itemSize = rawAttr.itemSize;
        const arr = rawAttr.array as Float32Array;
        for (let i = 0; i < rawAttr.count; i += 3) {
          for (let k = 0; k < itemSize; k++) {
            const idx1 = (i + 1) * itemSize + k;
            const idx2 = (i + 2) * itemSize + k;
            const tmp = arr[idx1];
            arr[idx1] = arr[idx2];
            arr[idx2] = tmp;
          }
        }
        rawAttr.needsUpdate = true;
      }
    }
  });
}

function buildWorldProp3D(kind: PropKind, v: Prop3DVisuals, res: Scene3DResources): THREE.Group {
  const g = new THREE.Group();
  const { c1, c2, accent, palette, variant, exprAlt, accAlt, detailMissing, detailAdded, poseAlt } = v;
  const m1 = res.clay(c1, 0.56);
  const m2 = res.clay(c2, 0.54);
  const mAcc = res.clay(accent, 0.52);
  const mPop = res.glossy(palette.popAccent, 0.22, 0.8);
  const mWhite = res.clay('#FFFFFF', 0.6);
  const mCream = res.clay('#FFFBEB', 0.64);
  const mGold = res.metal('#FACC15', 0.22, 0.84);
  const mBrass = res.metal('#D97706', 0.26, 0.8);
  const mSilver = res.metal('#CBD5E1', 0.22, 0.82);
  const mDark = res.glossy('#1E1B2E', 0.26);
  const mWood = res.clay('#92400E', 0.72);
  const mGlass = res.glass('#BAE6FD', 0.62);

  switch (kind) {
    /* =====================================================================
       SKY & AIR 3D MINIATURES
    ===================================================================== */
    case 'sunDisc': {
      const sunMat = res.emissive(c1, c1, 0.55);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.52, 20, 16)), sunMat, [0, 0, 0], [0, 0, 0], [1, 1, 0.6], false, false);
      const rayCount = detailMissing ? 6 : 10;
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2;
        addPart(
          g,
          res.trackGeo(new THREE.ConeGeometry(0.11, 0.34, 8)),
          res.glossy(c2, 0.25),
          [Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0],
          [0, 0, a - Math.PI / 2],
          [1, 1, 0.7],
          false,
          false
        );
      }
      addCartoonEyes3D(g, res, 0.08, 0.28, 0.16, 0.075, exprAlt);
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.24, 0.13, 0.08)), mDark, [-0.16, 0.08, 0.36], [0, 0, 0], [1, 1, 1], false, false);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.24, 0.13, 0.08)), mDark, [0.16, 0.08, 0.36], [0, 0, 0], [1, 1, 1], false, false);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.06)), mDark, [0, 0.09, 0.36], [0, 0, 0], [1, 1, 1], false, false);
      }
      if (detailAdded) addStar3D(g, res, [0.72, 0.64, 0.15]);
      break;
    }

    case 'crescentMoon': {
      // Sculpted 3D crescent from partial torus
      addPart(
        g,
        res.trackGeo(new THREE.TorusGeometry(0.46, 0.2, 14, 26, Math.PI * 1.38)),
        res.emissive(c1, c1, 0.45),
        [0.08, 0, 0],
        [0, 0, Math.PI * 0.52],
        [1, 1, 0.8],
        false,
        false
      );
      if (!detailMissing) {
        addStar3D(g, res, [0.46, 0.24, 0.12], c2, 1.15);
      }
      if (accAlt) {
        // Cozy sleeping nightcap on moon tip!
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.24, 0.56, 12)), mPop, [0.12, 0.64, 0.04], [0, 0, -0.45], [1, 1, 1], false, false);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), mWhite, [0.34, 0.88, 0.04], [0, 0, 0], [1, 1, 1], false, false);
      }
      if (detailAdded) addStar3D(g, res, [-0.54, -0.36, 0.12], '#38BDF8', 0.9);
      break;
    }

    case 'cloudCluster': {
      const cloudMat = res.clay(c1, 0.72);
      [
        [-0.44, -0.06, 0, 0.32],
        [-0.14, 0.14, 0.04, 0.42],
        [0.24, 0.1, 0.02, 0.38],
        [0.52, -0.08, 0, 0.28],
        [0.02, -0.14, 0.05, 0.34],
      ].forEach(([cx, cy, cz, r]) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(r, 14, 12)), cloudMat, [cx, cy, cz], [0, 0, 0], [1, 0.88, 0.82], false, false);
      });
      if (exprAlt) {
        addCartoonEyes3D(g, res, 0.02, 0.32, 0.18, 0.065, false);
      }
      if (!detailMissing && variant === 1) {
        [-0.24, 0, 0.24].forEach((rx) => {
          addPart(g, res.trackGeo(new THREE.ConeGeometry(0.06, 0.22, 8)), res.glossy('#38BDF8', 0.2), [rx, -0.54, 0.05], [0, 0, 0], [1, 1, 1], false, false);
        });
      }
      if (detailAdded) addStar3D(g, res, [0.58, 0.42, 0.12], '#FACC15', 1.1);
      break;
    }

    case 'birdFlock': {
      const birds: [number, number, number][] = detailMissing
        ? [[-0.42, 0.18, 0.85], [0.22, 0.02, 1.0]]
        : [[-0.48, 0.22, 0.85], [0.05, 0.06, 1.0], [0.5, -0.16, 0.8]];
      birds.forEach(([bx, by, sc]) => {
        const b = new THREE.Group();
        b.position.set(bx, by, 0);
        b.scale.setScalar(sc);
        addPart(b, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), m1, [0, 0, 0], [0, 0, 0], [1.4, 0.8, 0.8], false, false);
        const wingY = poseAlt ? -0.08 : 0.12;
        const wingTilt = poseAlt ? -0.55 : 0.55;
        addPart(b, res.trackGeo(new THREE.BoxGeometry(0.32, 0.05, 0.14)), m1, [-0.16, wingY, 0], [0, 0, -wingTilt], [1, 1, 1], false, false);
        addPart(b, res.trackGeo(new THREE.BoxGeometry(0.32, 0.05, 0.14)), m1, [0.16, wingY, 0], [0, 0, wingTilt], [1, 1, 1], false, false);
        g.add(b);
      });
      if (detailAdded) addStar3D(g, res, [0, 0.42, 0.1]);
      break;
    }

    case 'hotAirBalloon': {
      // Plump ribbed 3D balloon envelope
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.56, 20, 16)), res.glossy(c1, 0.26, 0.7), [0, 0.28, 0], [0, 0, 0], [1, 1.14, 1]);
      // Equatorial stripe / pattern
      if (variant === 0) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.55, 0.085, 10, 24)), m2, [0, 0.28, 0], [Math.PI / 2, 0, 0]);
      } else if (variant === 1) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), m2, [Math.cos(a) * 0.54, 0.28, Math.sin(a) * 0.54]);
        }
      } else {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.52, 0.07, 8, 24)), mGold, [0, 0.42, 0], [Math.PI / 2, 0, 0]);
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.52, 0.07, 8, 24)), m2, [0, 0.14, 0], [Math.PI / 2, 0, 0]);
      }
      // Skirt & burner
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.18, 14)), mAcc, [0, -0.32, 0]);
      // Suspension ropes
      [-0.14, 0.14].forEach((rx) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6)), mDark, [rx, -0.52, 0]);
      });
      // Woven wicker basket
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.36, 0.28, 0.32)), mWood, [0, -0.74, 0]);
      // Sandbags (detailMissing hides sandbags)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mCream, [-0.22, -0.74, 0.1]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mCream, [0.22, -0.74, 0.1]);
      }
      if (accAlt) {
        // Little flag pennant on top
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6)), mGold, [0, 1.0, 0]);
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.12, 0.28, 4)), mPop, [0.14, 1.08, 0], [0, 0, -Math.PI / 2]);
      }
      if (detailAdded) addStar3D(g, res, [0.58, 0.72, 0.18]);
      break;
    }

    case 'kite': {
      // Sculpted 3D diamond kite
      addPart(g, res.trackGeo(new THREE.OctahedronGeometry(0.52, 0)), res.glossy(c1, 0.24, 0.75), [0, 0.22, 0], [0, 0, 0], [0.85, 1.15, 0.22]);
      addPart(g, res.trackGeo(new THREE.OctahedronGeometry(0.32, 0)), res.glossy(c2, 0.24, 0.75), [0, 0.22, 0.05], [0, 0, 0], [0.85, 1.15, 0.16]);
      // Cross spars
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6)), mWood, [0, 0.22, 0.08]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6)), mWood, [0, 0.22, 0.08], [0, 0, Math.PI / 2]);
      // Curving string tail with bows
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.36, 0),
        new THREE.Vector3(poseAlt ? -0.26 : 0.24, -0.62, 0.04),
        new THREE.Vector3(poseAlt ? 0.18 : -0.18, -0.92, 0.06),
      ]);
      addPart(g, res.trackGeo(new THREE.TubeGeometry(curve, 12, 0.028, 6, false)), mDark);
      if (!detailMissing) {
        addBowtie3D(g, res, [poseAlt ? -0.22 : 0.22, -0.6, 0.08], accent, 0.8);
        addBowtie3D(g, res, [poseAlt ? 0.12 : -0.12, -0.84, 0.08], c2, 0.72);
      }
      if (detailAdded) addStar3D(g, res, [0.46, 0.56, 0.14]);
      break;
    }

    case 'biplane': {
      // Chunky 3D toy biplane fuselage
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.22, 0.82, 8, 12)), res.glossy(c1, 0.22, 0.8), [0, 0, 0], [0, 0, Math.PI / 2]);
      // Double wings
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.36, 0.07, 1.18)), res.glossy(c2, 0.24, 0.7), [0.1, 0.32, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.36, 0.07, 1.05)), res.glossy(c2, 0.24, 0.7), [0.1, -0.18, 0]);
      // Wing struts
      [-0.36, 0.36].forEach((sz) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6)), mDark, [0.1, 0.07, sz]);
      });
      // Tail fin
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.28, 0.36, 0.07)), m1, [-0.54, 0.18, 0]);
      // Propeller nose
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mGold, [0.62, 0, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.05, 0.56, 0.08)), mDark, [0.68, 0, 0], [poseAlt ? 0.6 : 0, 0, 0]);
      }
      // Landing wheels
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12)), mDark, [0.2, -0.34, 0.22], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12)), mDark, [0.2, -0.34, -0.22], [Math.PI / 2, 0, 0]);
      // Trailing scarf / banner on accAlt or detailAdded
      if (accAlt || detailAdded) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.55, 0.24, 0.05)), mPop, [-1.05, 0.04, 0]);
      }
      break;
    }

    case 'buntingBanner': {
      const rope = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.92, 0.25, 0),
        new THREE.Vector3(0, -0.1, 0.08),
        new THREE.Vector3(0.92, 0.25, 0),
      ]);
      addPart(g, res.trackGeo(new THREE.TubeGeometry(rope, 16, 0.028, 6, false)), mDark, [0, 0, 0], [0, 0, 0], [1, 1, 1], false, false);
      const cols = [c1, c2, accent, palette.popAccent, c1];
      for (let i = 0; i < 5; i++) {
        if (detailMissing && i === 2) continue;
        const t = (i + 0.5) / 5;
        const pt = rope.getPoint(t);
        addPart(
          g,
          res.trackGeo(new THREE.ConeGeometry(0.17, 0.34, 4)),
          res.glossy(cols[i], 0.28),
          [pt.x, pt.y - 0.18, pt.z],
          [Math.PI, 0, 0],
          [1, 1, 0.35],
          false,
          false
        );
      }
      if (detailAdded) addStar3D(g, res, [0, 0.26, 0.12]);
      break;
    }

    case 'rainbowArc': {
      const bands = detailMissing
        ? ['#EF4444', '#FACC15', '#3B82F6']
        : ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6'];
      bands.forEach((col, i) => {
        const r = 0.88 - i * 0.11;
        addPart(
          g,
          res.trackGeo(new THREE.TorusGeometry(r, 0.058, 10, 28, Math.PI)),
          res.emissive(col, col, 0.32),
          [0, -0.35, 0],
          [0, 0, 0],
          [1, 1, 0.7],
          false,
          false
        );
      });
      // Fluffy clouds at both ends
      [-0.78, 0.78].forEach((cx) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), mWhite, [cx, -0.34, 0.08], [0, 0, 0], [1.2, 0.85, 0.85], false, false);
      });
      if (detailAdded) addStar3D(g, res, [0, 0.62, 0.12]);
      break;
    }

    case 'hangingLantern': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6)), mDark, [0, 0.64, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 14)), mDark, [0, 0.44, 0]);
      // Glowing paper globe
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.42, 18, 14)), res.emissive(c1, c1, 0.65), [0, 0.04, 0], [0, 0, 0], [1, 1.08, 1]);
      if (variant === 1) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.42, 0.04, 8, 20)), mGold, [0, 0.04, 0], [Math.PI / 2, 0, 0]);
      }
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.12, 14)), mDark, [0, -0.38, 0]);
      // Tassel (detailMissing hides tassel)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.11, 0.36, 10)), mGold, [0, -0.62, 0]);
      }
      if (detailAdded) addStar3D(g, res, [0.46, 0.32, 0.16]);
      break;
    }

    /* =====================================================================
       ARCHITECTURE & LANDMARKS 3D MINIATURES
    ===================================================================== */
    case 'weathervane': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 1.25, 10)), mDark, [0, -0.1, 0]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mGold, [0, 0.18, 0]);
      // Crossbar arrow
      const rotY = poseAlt ? Math.PI : 0;
      const arr = new THREE.Group();
      arr.position.set(0, 0.38, 0);
      arr.rotation.y = rotY;
      addPart(arr, res.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8)), mGold, [0, 0, 0], [0, 0, Math.PI / 2]);
      addPart(arr, res.trackGeo(new THREE.ConeGeometry(0.14, 0.28, 6)), mGold, [0.6, 0, 0], [0, 0, -Math.PI / 2]);
      // Rooster topper (detailMissing hides rooster)
      if (!detailMissing) {
        addPart(arr, res.trackGeo(new THREE.SphereGeometry(0.2, 12, 10)), res.glossy(c1, 0.25), [0, 0.24, 0], [0, 0, 0], [1.2, 0.9, 0.7]);
        addPart(arr, res.trackGeo(new THREE.ConeGeometry(0.09, 0.22, 8)), mPop, [0.22, 0.38, 0], [0, 0, -0.4]);
      }
      g.add(arr);
      if (detailAdded) addStar3D(g, res, [-0.52, 0.64, 0.1]);
      break;
    }

    case 'archWindow': {
      // Frame arch
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.96, 0.96, 0.22)), m2, [0, -0.2, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.22, 20)), m2, [0, 0.28, 0], [Math.PI / 2, 0, 0]);
      // Glowing glass panes
      const paneMat = variant === 2 ? res.emissive('#FDE047', '#FACC15', 0.6) : res.glossy(c1, 0.18, 0.9);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.76, 0.8, 0.26)), paneMat, [0, -0.18, 0.02]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 20)), paneMat, [0, 0.22, 0.02], [Math.PI / 2, 0, 0]);
      // Mullion bars (detailMissing removes center bar)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.07, 1.1, 0.3)), mWhite, [0, 0.02, 0.04]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.8, 0.07, 0.3)), mWhite, [0, -0.12, 0.04]);
      }
      // Sill + flower pot on detailAdded
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.14, 0.14, 0.36)), mAcc, [0, -0.68, 0.08]);
      if (detailAdded) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mPop, [0.28, -0.48, 0.16]);
      }
      break;
    }

    case 'lighthouseTower': {
      // Striped tapered 3D lighthouse tower
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.32, 0.46, 1.18, 18)), mWhite, [0, -0.18, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.37, 0.41, 0.28, 18)), res.glossy(c1, 0.28), [0, -0.35, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.33, 0.36, 0.26, 18)), res.glossy(c1, 0.28), [0, 0.12, 0]);
      // Gallery deck
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 18)), mDark, [0, 0.44, 0]);
      // Lantern glass room
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 14)), res.emissive('#FEF08A', '#FACC15', 0.9), [0, 0.64, 0]);
      // Red cupola dome
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.34, 0.34, 14)), res.glossy(c1, 0.25), [0, 0.96, 0]);
      // Door
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.2, 0.32, 0.12)), mWood, [0, -0.6, 0.42]);
      }
      // Sweeping translucent light beam (poseAlt flips beam left/right!)
      const dir = poseAlt ? -1 : 1;
      addPart(
        g,
        res.trackGeo(new THREE.ConeGeometry(0.36, 1.05, 14)),
        res.glass('#FEF08A', 0.42),
        [dir * 0.72, 0.64, 0.06],
        [0, 0, dir * Math.PI / 2],
        [1, 1, 0.6],
        false,
        false
      );
      if (detailAdded) addStar3D(g, res, [0, 1.24, 0]);
      break;
    }

    case 'bistroAwning': {
      // Striped angled 3D café canopy
      const stripes = 5;
      const w = 1.4 / stripes;
      for (let i = 0; i < stripes; i++) {
        const sx = -0.7 + w * (i + 0.5);
        const smat = i % 2 === 0 ? res.glossy(c1, 0.3) : mWhite;
        addPart(g, res.trackGeo(new THREE.BoxGeometry(w - 0.01, 0.14, 0.72)), smat, [sx, 0.22, 0], [0.42, 0, 0]);
        if (!detailMissing) {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(w * 0.48, 10, 8)), smat, [sx, 0.02, 0.32], [0, 0, 0], [1, 0.75, 0.55]);
        }
      }
      // Side brackets
      [-0.68, 0.68].forEach((bx) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 8)), mDark, [bx, -0.18, -0.22]);
      });
      if (detailAdded) addStar3D(g, res, [0, 0.52, 0.1]);
      break;
    }

    case 'lamppost': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 0.28, 12)), mDark, [0, -0.72, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.085, 1.25, 10)), mDark, [0, -0.02, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.06)), mDark, [0, 0.42, 0]);
      // Glowing lantern head
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.36, 6)), res.emissive(c1, c1, 0.85), [0, 0.72, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.3, 0.22, 6)), mDark, [0, 0.98, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mGold, [0, 1.12, 0]);
      }
      if (accAlt) addBowtie3D(g, res, [0, 0.36, 0.08], palette.popAccent, 0.95);
      if (detailAdded) addStar3D(g, res, [0.36, 0.86, 0.12]);
      break;
    }

    case 'chaletGable': {
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.1, 0.72, 0.75)), mWood, [0, -0.32, 0]);
      // Pitched snow-covered alpine roof
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.95, 0.68, 4)), res.clay(c1, 0.6), [0, 0.38, 0], [0, Math.PI / 4, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.98, 0.22, 4)), mWhite, [0, 0.62, 0], [0, Math.PI / 4, 0]);
      // Glowing chalet window
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.1)), res.emissive('#FEF08A', '#FACC15', 0.7), [0, -0.22, 0.38]);
      // Chimney with puff (detailMissing hides chimney)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.22, 0.38, 0.22)), res.clay('#B91C1C', 0.7), [0.36, 0.66, -0.1]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mWhite, [0.42, 0.96, -0.1]);
      }
      if (detailAdded) addStar3D(g, res, [-0.46, 0.76, 0.16]);
      break;
    }

    case 'windmill': {
      // Tapered Dutch windmill tower
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.32, 0.52, 1.15, 12)), m1, [0, -0.2, 0]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), m2, [0, 0.36, 0]);
      // 4 Spinning windmill sails (poseAlt rotates 45deg!)
      const sails = new THREE.Group();
      sails.position.set(0, 0.34, 0.36);
      sails.rotation.z = poseAlt ? Math.PI / 4 : 0.12;
      for (let i = 0; i < 4; i++) {
        if (detailMissing && i === 3) continue;
        const a = (i / 4) * Math.PI * 2;
        const arm = new THREE.Group();
        arm.rotation.z = a;
        addPart(arm, res.trackGeo(new THREE.BoxGeometry(0.06, 0.68, 0.05)), mWood, [0, 0.34, 0]);
        addPart(arm, res.trackGeo(new THREE.BoxGeometry(0.2, 0.52, 0.03)), mCream, [0.1, 0.38, 0.02]);
        sails.add(arm);
      }
      addPart(sails, res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), mGold, [0, 0, 0.04]);
      g.add(sails);
      if (detailAdded) addLadybug3D(g, res, [0.3, -0.58, 0.46], 1.0);
      break;
    }

    case 'waterTower': {
      // Wooden tripod legs
      [-0.3, 0, 0.3].forEach((lx) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.05, 0.065, 0.7, 8)), mWood, [lx, -0.52, 0], [0, 0, -lx * 0.35]);
      });
      // Staved barrel tank
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.68, 16)), m1, [0, 0.16, 0]);
      // Iron hoops (detailMissing removes center hoop)
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.47, 0.035, 8, 22)), mDark, [0, 0.34, 0], [Math.PI / 2, 0, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.47, 0.035, 8, 22)), mDark, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
      }
      // Conical roof
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.56, 0.44, 16)), m2, [0, 0.72, 0]);
      if (detailAdded) addStar3D(g, res, [0, 1.05, 0]);
      break;
    }

    case 'clockDial': {
      // Sculpted brass clock bezel & cream dial face
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.2, 24)), mGold, [0, 0, 0], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.23, 24)), mCream, [0, 0, 0.01], [Math.PI / 2, 0, 0]);
      // Hour dots (detailMissing skips 12 o'clock ruby)
      for (let i = 0; i < 4; i++) {
        if (detailMissing && i === 0) continue;
        const a = (i / 4) * Math.PI * 2;
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), i === 0 ? mPop : mDark, [Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0.14]);
      }
      // Clock hands (poseAlt shifts time dramatically!)
      const hAng = poseAlt ? -1.4 : 0.45;
      const mAng = poseAlt ? 1.85 : -0.7;
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.06, 0.28, 0.05)), mDark, [Math.sin(hAng) * 0.12, Math.cos(hAng) * 0.12, 0.16], [0, 0, -hAng]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.045, 0.4, 0.05)), m1, [Math.sin(mAng) * 0.18, Math.cos(mAng) * 0.18, 0.18], [0, 0, -mAng]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), mGold, [0, 0, 0.2]);
      if (detailAdded) addBowtie3D(g, res, [0, -0.66, 0.12], palette.popAccent, 0.9);
      break;
    }

    case 'grandfatherClock': {
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.66, 1.48, 0.42)), mWood, [0, -0.06, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.76, 0.24, 0.48)), mWood, [0, 0.72, 0]);
      // Dial
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 18)), mCream, [0, 0.38, 0.21], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.04, 0.18, 0.04)), mDark, [0, 0.42, 0.26], [0, 0, poseAlt ? 1.2 : -0.5]);
      // Pendulum alcove
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.38, 0.68, 0.08)), mDark, [0, -0.28, 0.19]);
      if (!detailMissing) {
        const pTilt = poseAlt ? 0.32 : -0.28;
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 6)), mGold, [Math.sin(pTilt) * 0.16, -0.24, 0.25], [0, 0, pTilt]);
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14)), mGold, [Math.sin(pTilt) * 0.34, -0.46, 0.26], [Math.PI / 2, 0, 0]);
      }
      if (detailAdded) addStar3D(g, res, [0, 0.98, 0.08]);
      break;
    }

    case 'mesaButte': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.55, 0.85, 0.85, 8)), m1, [0, -0.22, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.62, 0.72, 0.22, 8)), m2, [0, 0.05, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), res.clay('#22C55E', 0.7), [-0.52, -0.54, 0.48]);
      }
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mPop, [0, 0.32, 0.18]);
      break;
    }

    case 'circusTent': {
      // Chunky striped Big Top tent!
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.7, 0.74, 0.56, 16)), mWhite, [0, -0.42, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.84, 0.78, 12)), res.glossy(c1, 0.28), [0, 0.24, 0]);
      // Decorative ring bands
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.75, 0.075, 8, 20)), mGold, [0, -0.14, 0], [Math.PI / 2, 0, 0]);
      // Tent doorway
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.18)), mDark, [0, -0.48, 0.68]);
      // Top flag pennant (detailMissing removes flag)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 6)), mGold, [0, 0.78, 0]);
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.14, 0.32, 4)), m2, [0.16, 0.88, 0], [0, 0, -Math.PI / 2]);
      }
      if (detailAdded) addStar3D(g, res, [0, 0.34, 0.46]);
      break;
    }

    case 'signPost': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 1.38, 10)), mWood, [0, -0.1, 0]);
      // Upper arrow sign
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.95, 0.26, 0.09)), m1, [0.12, 0.34, 0.06], [0, 0, poseAlt ? -0.15 : 0.08]);
      // Lower arrow sign (detailMissing removes lower sign)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.82, 0.24, 0.09)), m2, [-0.14, -0.02, 0.06], [0, 0, poseAlt ? 0.14 : -0.08]);
      }
      if (detailAdded) addLadybug3D(g, res, [0.36, 0.52, 0.1], 1.0);
      break;
    }

    case 'mailbox': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 0.88, 10)), mWood, [0, -0.44, 0]);
      // Rounded cartoon mailbox body
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.54, 0.34, 0.72)), res.glossy(c1, 0.24, 0.75), [0, 0.14, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.72, 16)), res.glossy(c1, 0.24, 0.75), [0, 0.31, 0], [Math.PI / 2, 0, 0]);
      // Front lid
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.08)), m2, [0, 0.16, 0.38]);
      // Red flag (poseAlt flips flag down/up; detailMissing hides flag)
      if (!detailMissing) {
        addPart(
          g,
          res.trackGeo(new THREE.BoxGeometry(0.06, 0.38, 0.12)),
          res.glossy('#EF4444', 0.22),
          [0.32, poseAlt ? 0.12 : 0.38, 0.08],
          [poseAlt ? Math.PI / 2 : 0, 0, 0]
        );
      }
      if (detailAdded) {
        // White envelope sticking out!
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.32, 0.2, 0.06)), mWhite, [0, 0.2, 0.48], [0.25, 0, 0.1]);
      }
      break;
    }

    /* =====================================================================
       VEHICLES & NAUTICAL 3D MINIATURES
    ===================================================================== */
    case 'sailboat': {
      // Sculpted boat hull
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.68, 0.48, 0.34, 16)), res.glossy(c1, 0.26, 0.7), [0, -0.46, 0], [0, 0, 0], [1.25, 1, 0.65]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.45, 0.08, 0.62)), mWhite, [0, -0.32, 0]);
      // Mast
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 1.25, 8)), mWood, [-0.04, 0.26, 0]);
      // Main billowing sail
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.52, 0.96, 3)), mWhite, [0.24, 0.28, 0.05], [0, 0, -0.15], [1, 1, 0.22]);
      // Jib sail (detailMissing hides jib sail)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.32, 0.72, 3)), res.glossy(c2, 0.28), [-0.28, 0.18, 0.04], [0, 0, 0.2], [1, 1, 0.2]);
      }
      // Top pennant
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.09, 0.26, 4)), mPop, [0.1, 0.88, 0], [0, 0, -Math.PI / 2]);
      if (detailAdded) addPart(g, res.trackGeo(new THREE.TorusGeometry(0.14, 0.05, 8, 16)), mPop, [0.42, -0.44, 0.4]);
      break;
    }

    case 'steamTrain': {
      // Chunky toy locomotive boiler & cab
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.76, 16)), res.glossy(c1, 0.24, 0.8), [0.14, -0.06, 0], [0, 0, Math.PI / 2]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.48, 0.64, 0.56)), res.glossy(c2, 0.26, 0.7), [-0.42, 0.06, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.56, 0.1, 0.62)), mDark, [-0.42, 0.4, 0]);
      // Brass smokestack + steam puff (detailMissing hides puff)
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.13, 0.09, 0.34, 12)), mGold, [0.36, 0.34, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mWhite, [0.32, 0.66, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.21, 10, 8)), mWhite, [0.1, 0.82, 0]);
      }
      // Cowcatcher
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.22, 0.28, 4)), mGold, [0.64, -0.26, 0], [0, 0, -Math.PI / 2]);
      // Wheels
      [-0.44, -0.04, 0.34].forEach((wx) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.58, 14)), mDark, [wx, -0.42, 0], [Math.PI / 2, 0, 0]);
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10)), mGold, [wx, -0.42, 0], [Math.PI / 2, 0, 0]);
      });
      if (detailAdded) addStar3D(g, res, [0.56, 0.18, 0.22]);
      break;
    }

    case 'bicycle': {
      // Twin chunky 3D tires
      [-0.5, 0.5].forEach((wx) => {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.32, 0.065, 10, 22)), mDark, [wx, -0.24, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mSilver, [wx, -0.24, 0]);
      });
      // Tubular frame
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.66, 8)), res.glossy(c1, 0.22, 0.8), [0, -0.06, 0], [0, 0, Math.PI / 2]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 8)), res.glossy(c1, 0.22, 0.8), [-0.26, 0.02, 0], [0, 0, -0.35]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 8)), res.glossy(c1, 0.22, 0.8), [0.36, 0.06, 0], [0, 0, 0.28]);
      // Seat & handlebars
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.14)), mWood, [-0.34, 0.32, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8)), mSilver, [0.28, 0.4, 0], [Math.PI / 2, 0, 0]);
      // Front basket (detailMissing hides basket)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.3)), mGold, [0.54, 0.28, 0]);
      }
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mPop, [0.54, 0.46, 0]);
      break;
    }

    case 'buoy': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.42, 0.54, 0.36, 16)), res.glossy(c1, 0.25, 0.75), [0, -0.44, 0]);
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.46, 0.06, 8, 20)), mWhite, [0, -0.38, 0], [Math.PI / 2, 0, 0]);
      // Cage tripod
      [-0.22, 0.22].forEach((lx) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8)), m1, [lx * 0.7, 0.08, 0], [0, 0, lx * 0.65]);
      });
      // Glowing beacon light
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), res.emissive(c2, c2, 0.85), [0, 0.52, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.2, 0.18, 12)), mDark, [0, 0.74, 0]);
      }
      if (detailAdded) addStar3D(g, res, [0.42, 0.58, 0.12]);
      break;
    }

    case 'pirateChest': {
      // Heavy wooden chest base
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.05, 0.54, 0.68)), mWood, [0, -0.32, 0]);
      // Gold trim bands
      [-0.36, 0.36].forEach((bx) => {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.1, 0.56, 0.72)), mGold, [bx, -0.32, 0]);
      });
      // Rounded lid (poseAlt opens lid revealing gold coins!)
      const lid = new THREE.Group();
      lid.position.set(0, -0.05, -0.34);
      lid.rotation.x = poseAlt ? -0.82 : 0;
      addPart(lid, res.trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 1.05, 16, 1, false, 0, Math.PI)), mWood, [0, 0, 0.34], [0, 0, Math.PI / 2]);
      g.add(lid);
      // Center lock (detailMissing hides lock)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.12)), mGold, [0, -0.1, 0.36]);
      }
      // Sparkling gold coins & gem
      if (poseAlt || detailAdded) {
        [-0.24, 0, 0.24].forEach((cx) => {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.13, 10, 8)), mGold, [cx, 0.04, 0.08]);
        });
        addPart(g, res.trackGeo(new THREE.OctahedronGeometry(0.14, 0)), mPop, [0, 0.16, 0.16]);
      }
      break;
    }

    /* =====================================================================
       TABLETOP, WORKSHOP, COZY & CARNIVAL 3D MINIATURES
    ===================================================================== */
    case 'wateringCan': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.38, 0.44, 0.68, 16)), res.glossy(c1, 0.24, 0.8), [0, -0.22, 0]);
      // Handle torus
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.3, 0.06, 8, 18, Math.PI * 1.2)), m2, [-0.42, -0.16, 0], [0, 0, Math.PI * 0.45]);
      // Spout + rose nozzle
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.055, 0.09, 0.68, 10)), res.glossy(c1, 0.24, 0.8), [0.56, 0.06, 0], [0, 0, -0.82]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.17, 0.2, 12)), mGold, [0.84, 0.32, 0], [0, 0, 0.72]);
      }
      if (detailAdded) addLadybug3D(g, res, [0, -0.18, 0.44], 1.1);
      break;
    }

    case 'telescope': {
      // Wooden tripod legs
      [-0.32, 0, 0.32].forEach((lx, i) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.92, 8)), mWood, [lx, -0.44, i === 1 ? -0.18 : 0.14], [i === 1 ? -0.2 : 0.15, 0, -lx * 0.65]);
      });
      // Brass optical tube (poseAlt tilts higher)
      const tube = new THREE.Group();
      tube.position.set(0, 0.16, 0);
      tube.rotation.z = poseAlt ? 0.62 : 0.22;
      addPart(tube, res.trackGeo(new THREE.CylinderGeometry(0.2, 0.11, 1.15, 16)), mGold, [0, 0, 0], [0, 0, -Math.PI / 2]);
      addPart(tube, res.trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.14, 16)), mBrass, [0.56, 0, 0], [0, 0, -Math.PI / 2]);
      addPart(tube, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 16)), mGlass, [0.62, 0, 0], [0, 0, -Math.PI / 2]);
      if (!detailMissing) {
        addPart(tube, res.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10)), mDark, [0.1, 0.26, 0], [0, 0, -Math.PI / 2]);
      }
      g.add(tube);
      if (detailAdded) addStar3D(g, res, [0.76, 0.56, 0.1]);
      break;
    }

    case 'orrery': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 0.24, 16)), mBrass, [0, -0.62, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.66, 10)), mGold, [0, -0.24, 0]);
      // Glowing Sun sphere
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.24, 16, 14)), res.emissive('#FACC15', '#F59E0B', 0.8), [0, 0.18, 0]);
      // Orbit rings & mini planets
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.56, 0.03, 8, 28)), mGold, [0, 0.18, 0], [Math.PI * 0.4, 0.2, 0]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.13, 12, 10)), res.glossy(c1, 0.22), [poseAlt ? -0.54 : 0.54, 0.22, 0.14]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.1, 10, 8)), res.glossy(c2, 0.22), [poseAlt ? 0.36 : -0.36, 0.36, -0.18]);
      }
      if (detailAdded) addStar3D(g, res, [0, 0.64, 0.1]);
      break;
    }

    case 'constellationFrame': {
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.12, 0.88, 0.14)), mGold, [0, 0, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.94, 0.72, 0.17)), res.clay('#1E1B4B', 0.6), [0, 0, 0.01]);
      const pts: [number, number][] = [[-0.32, 0.18], [-0.08, 0.04], [0.16, 0.2], [0.32, -0.12]];
      pts.forEach(([sx, sy], i) => {
        if (detailMissing && i === 2) return;
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), res.emissive('#FEF08A', '#FACC15', 0.9), [sx, sy, 0.12]);
      });
      if (detailAdded) addStar3D(g, res, [0.46, 0.38, 0.16]);
      break;
    }

    case 'bistroTable': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 22)), mWhite, [0, 0.14, 0]);
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.68, 0.045, 8, 24)), mGold, [0, 0.14, 0], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.86, 10)), mDark, [0, -0.32, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 0.09, 14)), mDark, [0, -0.74, 0]);
      // Little café cup on top (detailMissing hides cup)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.13, 0.1, 0.18, 12)), res.glossy(c1, 0.2), [0.18, 0.28, 0.12]);
      }
      if (detailAdded) {
        // Croissant / cake on table!
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mPop, [-0.22, 0.27, 0.16]);
      }
      break;
    }

    case 'pocketWatch': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.54, 0.54, 0.22, 24)), mGold, [0, -0.08, 0], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.25, 24)), mCream, [0, -0.08, 0.01], [Math.PI / 2, 0, 0]);
      // Crown & ring loop at top
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 10)), mGold, [0, 0.52, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.16, 0.04, 8, 16)), mGold, [0, 0.72, 0]);
      }
      // Hands
      const ang = poseAlt ? 1.5 : -0.7;
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.05, 0.34, 0.05)), mDark, [Math.sin(ang) * 0.14, -0.08 + Math.cos(ang) * 0.14, 0.16], [0, 0, -ang]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.06, 0.22, 0.05)), m1, [0.1, -0.08, 0.17], [0, 0, -Math.PI / 2]);
      if (detailAdded) addStar3D(g, res, [0.48, 0.42, 0.14]);
      break;
    }

    case 'gearCluster': {
      const makeGear = (r: number, mat: THREE.Material, pos: [number, number, number], rotZ: number) => {
        const gg = new THREE.Group();
        gg.position.set(pos[0], pos[1], pos[2]);
        gg.rotation.z = rotZ;
        addPart(gg, res.trackGeo(new THREE.TorusGeometry(r, r * 0.26, 8, 20)), mat, [0, 0, 0]);
        const teeth = 8;
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * Math.PI * 2;
          addPart(gg, res.trackGeo(new THREE.BoxGeometry(r * 0.3, r * 0.32, r * 0.34)), mat, [Math.cos(a) * (r * 1.18), Math.sin(a) * (r * 1.18), 0], [0, 0, a]);
        }
        g.add(gg);
      };
      makeGear(0.38, mGold, [-0.18, -0.1, 0], poseAlt ? 0.4 : 0);
      if (!detailMissing) {
        makeGear(0.24, mBrass, [0.42, 0.28, 0.08], poseAlt ? -0.35 : 0.2);
      }
      if (detailAdded) addStar3D(g, res, [-0.52, 0.44, 0.14]);
      break;
    }

    case 'clayAmphora': {
      // Sculpted rounded terracotta vase
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.46, 18, 14)), m1, [0, -0.18, 0], [0, 0, 0], [0.95, 1.15, 0.95]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 0.42, 14)), m1, [0, 0.44, 0]);
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.23, 0.055, 8, 18)), m2, [0, 0.64, 0], [Math.PI / 2, 0, 0]);
      // Decorative stripe band
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.44, 0.055, 8, 20)), m2, [0, -0.16, 0], [Math.PI / 2, 0, 0]);
      // Side handles (detailMissing hides right handle)
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.18, 0.045, 8, 14)), m1, [-0.36, 0.26, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.18, 0.045, 8, 14)), m1, [0.36, 0.26, 0]);
      }
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mPop, [0, 0.78, 0]);
      break;
    }

    case 'saxophone': {
      // Iconic curved golden jazz sax tube!
      const saxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, 0.64, 0),
        new THREE.Vector3(-0.14, 0.44, 0),
        new THREE.Vector3(-0.12, -0.44, 0),
        new THREE.Vector3(0.16, -0.58, 0),
        new THREE.Vector3(0.36, -0.18, 0),
      ]);
      addPart(g, res.trackGeo(new THREE.TubeGeometry(saxCurve, 22, 0.11, 10, false)), mGold);
      // Flared brass bell
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.28, 0.34, 16)), mGold, [0.42, 0.02, 0], [0, 0, -0.35]);
      // Keys (detailMissing hides keys)
      if (!detailMissing) {
        [-0.22, 0, 0.22].forEach((ky) => {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.06, 8, 8)), mWhite, [-0.24, ky, 0.1]);
        });
      }
      if (detailAdded) addStar3D(g, res, [0.56, 0.42, 0.14], '#38BDF8');
      break;
    }

    case 'vinylShelf': {
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.18, 0.74, 0.48)), mWood, [0, -0.16, 0]);
      // Vinyl record peeking out!
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 20)), mDark, [0.16, 0.36, 0], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14)), res.glossy(c1, 0.25), [0.16, 0.36, 0], [Math.PI / 2, 0, 0]);
      // Colorful album spines
      [-0.4, -0.22, -0.04].forEach((ax, i) => {
        if (detailMissing && i === 1) return;
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.12, 0.56, 0.44)), i % 2 === 0 ? m1 : m2, [ax, -0.14, 0.06]);
      });
      if (detailAdded) addStar3D(g, res, [-0.46, 0.46, 0.14]);
      break;
    }

    case 'teaCup': {
      // Saucer
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.62, 0.44, 0.1, 20)), mWhite, [0, -0.46, 0]);
      // Rounded ceramic teacup
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.42, 0.3, 0.52, 18)), res.glossy(c1, 0.2, 0.85), [0, -0.16, 0]);
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.2, 0.055, 8, 16)), res.glossy(c1, 0.2, 0.85), [0.42, -0.14, 0]);
      // Hot tea top surface
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16)), res.glossy('#92400E', 0.15, 0.9), [0, 0.08, 0]);
      // Cute 3D steam puffs (detailMissing hides steam!)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.12, 10, 8)), mWhite, [-0.08, 0.38, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mWhite, [0.1, 0.62, 0]);
      }
      if (variant === 1) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mGold, [0, -0.14, 0.38]);
      }
      if (detailAdded) addLadybug3D(g, res, [-0.44, -0.38, 0.28], 1.0);
      break;
    }

    case 'bookStack': {
      // 3 Stacked chunky colorful storybook volumes
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.06, 0.24, 0.72)), res.glossy(c1, 0.3), [0, -0.42, 0], [0, 0.08, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.96, 0.24, 0.68)), res.glossy(c2, 0.3), [-0.04, -0.18, 0], [0, -0.1, 0]);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.84, 0.22, 0.62)), res.glossy(accent, 0.3), [0.06, 0.06, 0], [0, 0.12, 0]);
      }
      // Little bookmark ribbon
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.1, 0.26, 0.05)), mGold, [0.22, -0.32, 0.38]);
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), res.glossy('#EF4444', 0.18, 0.9), [0, 0.3, 0]);
      break;
    }

    case 'cakeStand': {
      // Pedestal
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.66, 0.62, 0.09, 20)), mWhite, [0, -0.24, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.12, 0.32, 0.4, 14)), mWhite, [0, -0.48, 0]);
      // Two-tier frosted cartoon cake!
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 18)), res.glossy(c1, 0.28), [0, -0.02, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 18)), res.glossy(c2, 0.28), [0, 0.3, 0]);
      // Glossy red cherry on top (detailMissing removes cherry!)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), res.glossy('#EF4444', 0.12, 0.95), [0, 0.56, 0]);
      }
      if (detailAdded) {
        // Lit birthday candle!
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8)), mGold, [0.16, 0.62, 0.08]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), res.emissive('#F97316', '#FACC15', 1.0), [0.16, 0.84, 0.08]);
      }
      break;
    }

    case 'iceCreamCart': {
      // Cart box & wheels
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.95, 0.52, 0.6)), res.glossy(c1, 0.25), [0, -0.24, 0]);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.0, 0.12, 0.66)), mWhite, [0, 0.06, 0]);
      [-0.36, 0.36].forEach((wx) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.68, 14)), mDark, [wx, -0.52, 0], [Math.PI / 2, 0, 0]);
      });
      // Striped umbrella on cart
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8)), mSilver, [0, 0.42, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.68, 0.34, 10)), res.glossy(c2, 0.25), [0, 0.78, 0]);
      // Giant ice cream cone display (detailMissing hides scoop)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.12, 0.28, 10)), mGold, [0.34, 0.22, 0.16], [Math.PI, 0, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mPop, [0.34, 0.38, 0.16]);
      }
      if (detailAdded) addStar3D(g, res, [0, 1.06, 0]);
      break;
    }

    case 'popcornBucket': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.46, 0.34, 0.74, 16)), res.glossy(c1, 0.26), [0, -0.22, 0]);
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.42, 0.055, 8, 20)), mWhite, [0, -0.18, 0], [Math.PI / 2, 0, 0]);
      // Overflowing fluffy popcorn puffs!
      const puffs: [number, number, number][] = [
        [-0.22, 0.24, 0.1],
        [0.02, 0.34, 0.04],
        [0.24, 0.22, 0.12],
        [-0.1, 0.22, -0.14],
        [0.14, 0.28, -0.12],
      ];
      puffs.forEach(([px, py, pz], i) => {
        if (detailMissing && i === 1) return;
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.17, 10, 8)), res.clay(i % 2 === 0 ? '#FEF08A' : '#FFFBEB', 0.68), [px, py, pz]);
      });
      if (detailAdded) addStar3D(g, res, [0.44, 0.48, 0.14]);
      break;
    }

    case 'beachUmbrella': {
      const tilt = poseAlt ? -0.26 : 0.16;
      const u = new THREE.Group();
      u.rotation.z = tilt;
      addPart(u, res.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.38, 8)), mWhite, [0, -0.08, 0]);
      addPart(u, res.trackGeo(new THREE.ConeGeometry(0.84, 0.42, 8)), res.glossy(c1, 0.28), [0, 0.56, 0]);
      // Alternate stripe ribs
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addPart(u, res.trackGeo(new THREE.ConeGeometry(0.24, 0.44, 4)), res.glossy(c2, 0.28), [Math.cos(a) * 0.22, 0.55, Math.sin(a) * 0.22], [0, -a, 0]);
      }
      if (!detailMissing) {
        addPart(u, res.trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), mGold, [0, 0.8, 0]);
      }
      g.add(u);
      if (detailAdded) {
        // Beach ball resting under umbrella!
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.22, 14, 12)), mPop, [0.36, -0.56, 0.24]);
      }
      break;
    }

    default: {
      // Safe sculptural fallback
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.45, 16, 14)), m1, [0, 0, 0]);
      break;
    }
  }

  return g;
}

/**
 * Builds the complete 3D sculpted cartoon prop for either the Original or
 * Altered plate, faithfully honoring all 11 MP Difference mutation types!
 */
export function buildProp3D(
  prop: SceneProp,
  palette: ThemePalette,
  diff: DifferenceTarget | undefined,
  isAltered: boolean,
  res: Scene3DResources
): THREE.Group | null {
  const mut = diff?.mutation;
  if (mut === 'missing' && isAltered) return null;
  if (mut === 'added' && !isAltered) return null;

  const isMutActive = Boolean(diff && isAltered);
  const c1 = isMutActive && mut === 'color_shift' && diff?.altColor ? diff.altColor : prop.primaryColor;
  const accent = isMutActive && mut === 'color_shift' && diff?.altAccent ? diff.altAccent : prop.accentColor;
  const variant =
    isMutActive && mut === 'pattern_swap' && diff?.altVariant !== undefined
      ? diff.altVariant
      : prop.variant;

  const visuals: Prop3DVisuals = {
    c1,
    c2: prop.secondaryColor,
    accent,
    ink: palette.ink,
    palette,
    variant,
    exprAlt: isMutActive && mut === 'expression_swap',
    accAlt: isMutActive && mut === 'accessory_swap',
    detailMissing: isMutActive && mut === 'detail_missing',
    detailAdded: isMutActive && mut === 'detail_added',
    poseAlt: isMutActive && mut === 'clock_or_pose',
  };

  const group = CHAR_AND_NATURE_3D_KINDS.has(prop.kind)
    ? buildCharacterOrNature3D(prop.kind, visuals, res)
    : buildWorldProp3D(prop.kind, visuals, res);

  // Honor base prop flip + 'flip' difference mutation cleanly without inverted normals
  const flipped = Boolean(prop.flipped) !== Boolean(isMutActive && mut === 'flip');
  if (flipped) {
    mirrorGroupX(group);
  }

  return group;
}
