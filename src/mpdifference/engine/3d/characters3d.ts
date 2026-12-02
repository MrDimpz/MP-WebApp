import * as THREE from 'three';
import type { PropKind, ThemePalette } from '../../types/game';
import { addPart, Scene3DResources } from './materials3d';

export interface Prop3DVisuals {
  c1: string;
  c2: string;
  accent: string;
  ink: string;
  palette: ThemePalette;
  variant: number;
  exprAlt: boolean;
  accAlt: boolean;
  detailMissing: boolean;
  detailAdded: boolean;
  poseAlt: boolean;
}

export const CHAR_AND_NATURE_3D_KINDS = new Set<PropKind>([
  'cartoonCat',
  'cartoonDog',
  'cartoonOwl',
  'cartoonFrog',
  'cartoonFox',
  'cartoonCrab',
  'cartoonParrot',
  'cartoonPenguin',
  'cartoonChef',
  'cartoonRobot',
  'seagull',
  'butterfly',
  'beeHive',
  'pottedMonstera',
  'pineTree',
  'saguaro',
  'mushroomCluster',
  'flowerBox',
  'sunflowerPot',
  'palmTree',
]);

/** Reusable glossy 3D cartoon eye pair (with normal open eyes OR winking/surprised expression) */
export function addCartoonEyes3D(
  parent: THREE.Object3D,
  res: Scene3DResources,
  y: number,
  z: number,
  spacing: number,
  radius: number,
  exprAlt: boolean
) {
  const whiteMat = res.glossy('#FFFFFF', 0.14, 0.9);
  const pupilMat = res.glossy('#140E1C', 0.08, 1.0);
  const sparkleMat = res.emissive('#FFFFFF', '#FFFFFF', 0.5);

  [-1, 1].forEach((side) => {
    const x = side * spacing;
    if (exprAlt && side === 1) {
      // Cheeky winking eye bar
      addPart(
        parent,
        res.trackGeo(new THREE.CapsuleGeometry(radius * 0.28, radius * 1.1, 4, 8)),
        pupilMat,
        [x, y, z + radius * 0.3],
        [0, 0, Math.PI / 2]
      );
    } else {
      addPart(parent, res.trackGeo(new THREE.SphereGeometry(radius, 12, 10)), whiteMat, [x, y, z]);
      addPart(
        parent,
        res.trackGeo(new THREE.SphereGeometry(radius * 0.54, 10, 8)),
        pupilMat,
        [x, y, z + radius * 0.62]
      );
      addPart(
        parent,
        res.trackGeo(new THREE.SphereGeometry(radius * 0.22, 6, 6)),
        sparkleMat,
        [x - radius * 0.24, y + radius * 0.24, z + radius * 1.0]
      );
    }
  });
}

/** Reusable 3D glossy red ladybug micro-detail */
export function addLadybug3D(
  parent: THREE.Object3D,
  res: Scene3DResources,
  pos: [number, number, number],
  scale = 1
) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.scale.setScalar(scale);
  addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), res.glossy('#EF4444', 0.15, 0.95), [0, 0, 0], [0, 0, 0], [1.2, 0.8, 1]);
  addPart(g, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), res.glossy('#140E1C', 0.2), [-0.13, 0, 0]);
  addPart(g, res.trackGeo(new THREE.SphereGeometry(0.032, 6, 6)), res.glossy('#140E1C', 0.2), [0.02, 0.08, 0.06]);
  addPart(g, res.trackGeo(new THREE.SphereGeometry(0.032, 6, 6)), res.glossy('#140E1C', 0.2), [0.04, 0.08, -0.06]);
  parent.add(g);
}

/** Reusable 3D glowing golden star/sparkle micro-detail */
export function addStar3D(
  parent: THREE.Object3D,
  res: Scene3DResources,
  pos: [number, number, number],
  color = '#FACC15',
  scale = 1
) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.scale.setScalar(scale);
  const mat = res.emissive(color, color, 0.65);
  addPart(g, res.trackGeo(new THREE.OctahedronGeometry(0.15, 0)), mat, [0, 0, 0], [0, 0, 0], [1, 1.3, 0.6]);
  addPart(g, res.trackGeo(new THREE.OctahedronGeometry(0.15, 0)), mat, [0, 0, 0], [0, 0, Math.PI / 4], [1.3, 0.6, 0.6]);
  parent.add(g);
}

/** Reusable 3D Bowtie accessory */
export function addBowtie3D(
  parent: THREE.Object3D,
  res: Scene3DResources,
  pos: [number, number, number],
  color: string,
  scale = 1
) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.scale.setScalar(scale);
  const mat = res.glossy(color, 0.25, 0.7);
  addPart(g, res.trackGeo(new THREE.ConeGeometry(0.14, 0.24, 8)), mat, [-0.13, 0, 0], [0, 0, -Math.PI / 2]);
  addPart(g, res.trackGeo(new THREE.ConeGeometry(0.14, 0.24, 8)), mat, [0.13, 0, 0], [0, 0, Math.PI / 2]);
  addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), res.metal('#FACC15', 0.25, 0.8), [0, 0, 0.02]);
  parent.add(g);
}

export function buildCharacterOrNature3D(
  kind: PropKind,
  v: Prop3DVisuals,
  res: Scene3DResources
): THREE.Group {
  const g = new THREE.Group();
  const { c1, c2, accent, palette, variant, exprAlt, accAlt, detailMissing, detailAdded, poseAlt } = v;
  const m1 = res.clay(c1, 0.62);
  const m2 = res.clay(c2, 0.58);
  const mAcc = res.clay(accent, 0.52);
  const mPop = res.glossy(palette.popAccent, 0.22, 0.8);
  const mCream = res.clay('#FFFBEB', 0.68);
  const mGold = res.metal('#FACC15', 0.22, 0.85);
  const mDark = res.glossy('#1E1B2E', 0.28);
  const mPink = res.glossy('#FB7185', 0.25, 0.7);
  const mOrange = res.glossy('#F97316', 0.25, 0.75);
  const mGreen = res.clay('#22C55E', 0.68);
  const mBrown = res.clay('#78350F', 0.76);

  switch (kind) {
    /* =====================================================================
       EXPRESSIVE 3D CARTOON CHARACTERS & CRITTERS
    ===================================================================== */
    case 'cartoonCat': {
      // Sculpted plush body & cream tummy
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.46, 18, 14)), m1, [0, -0.22, 0], [0, 0, 0], [0.95, 1.15, 0.9]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.32, 14, 12)), mCream, [0, -0.26, 0.22], [0, 0, 0], [0.85, 1.0, 0.7]);
      // Paws
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), mCream, [-0.22, -0.68, 0.22], [0, 0, 0], [1.1, 0.7, 1.3]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), mCream, [0.22, -0.68, 0.22], [0, 0, 0], [1.1, 0.7, 1.3]);
      // Curled 3D Tube tail (poseAlt curls high up behind head)
      const tailCurve = new THREE.CatmullRomCurve3(
        poseAlt
          ? [new THREE.Vector3(0.3, -0.5, -0.15), new THREE.Vector3(0.72, -0.1, -0.1), new THREE.Vector3(0.55, 0.55, 0.05)]
          : [new THREE.Vector3(0.3, -0.5, -0.15), new THREE.Vector3(0.75, -0.45, 0.05), new THREE.Vector3(0.6, -0.05, 0.15)]
      );
      addPart(g, res.trackGeo(new THREE.TubeGeometry(tailCurve, 16, 0.095, 8, false)), m1);
      // Head
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.42, 18, 14)), m1, [0, 0.36, 0.06], [0, 0, 0], [1.08, 0.95, 0.95]);
      // Pointy 3D Ears with pink inner cones
      [-1, 1].forEach((s) => {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.17, 0.36, 10)), m1, [s * 0.28, 0.75, 0.04], [0, 0, -s * 0.24]);
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.09, 0.22, 8)), mPink, [s * 0.28, 0.73, 0.11], [0, 0, -s * 0.24]);
      });
      // Glossy 3D Eyes & nose
      addCartoonEyes3D(g, res, 0.4, 0.36, 0.16, 0.105, exprAlt);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.065, 10, 8)), mPink, [0, 0.29, 0.44], [0, 0, 0], [1.3, 0.85, 0.9]);
      if (exprAlt) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), mPink, [0, 0.18, 0.42]);
      }
      // Whiskers (detailMissing hides whiskers)
      if (!detailMissing) {
        [-1, 1].forEach((s) => {
          addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6)), mDark, [s * 0.42, 0.3, 0.32], [0, 0, Math.PI / 2 + s * 0.15]);
          addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6)), mDark, [s * 0.42, 0.22, 0.32], [0, 0, Math.PI / 2 - s * 0.15]);
        });
      }
      // Collar + Bell OR Bowtie (accessory_swap)
      addPart(g, res.trackGeo(new THREE.TorusGeometry(0.31, 0.055, 8, 20)), m2, [0, 0.04, 0.04], [Math.PI / 2, 0, 0]);
      if (accAlt) {
        addBowtie3D(g, res, [0, 0.02, 0.36], palette.popAccent, 1.15);
      } else {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.095, 10, 8)), mGold, [0, -0.02, 0.36]);
      }
      // Pattern spots on variant 2
      if (variant === 2) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), m2, [-0.36, -0.18, 0.18]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), m2, [0.36, -0.28, 0.16]);
      }
      // Cute French beret on detailAdded
      if (detailAdded) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.12, 14)), mPop, [-0.14, 0.78, 0.04], [0, 0, 0.32]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.06, 8, 8)), mGold, [-0.18, 0.87, 0.04]);
      }
      break;
    }

    case 'cartoonDog': {
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.45, 18, 14)), m1, [0, -0.24, 0], [0, 0, 0], [1.05, 1.0, 0.95]);
      // Floppy paws
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), m1, [-0.24, -0.66, 0.24], [0, 0, 0], [1.1, 0.7, 1.25]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), m1, [0.24, -0.66, 0.24], [0, 0, 0], [1.1, 0.7, 1.25]);
      // Wagging tail (poseAlt raises tail high)
      addPart(
        g,
        res.trackGeo(new THREE.CapsuleGeometry(0.08, 0.32, 6, 8)),
        m1,
        [-0.48, poseAlt ? 0.02 : -0.34, -0.18],
        [0, 0, poseAlt ? 0.65 : 2.1]
      );
      // Head & rounded snout
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.42, 18, 14)), m1, [0, 0.32, 0.08]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.24, 14, 12)), mCream, [0, 0.2, 0.38], [0, 0, 0], [1.15, 0.82, 0.9]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.1, 10, 8)), mDark, [0, 0.27, 0.56], [0, 0, 0], [1.25, 0.9, 0.85]);
      // Floppy Ears
      [-1, 1].forEach((s) => {
        addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.13, 0.34, 6, 10)), m2, [s * 0.44, 0.24, 0.04], [0, 0, s * 0.28]);
      });
      // Eyes & happy tongue on exprAlt
      addCartoonEyes3D(g, res, 0.42, 0.38, 0.16, 0.095, exprAlt);
      if (exprAlt) {
        addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.065, 0.14, 4, 8)), mPink, [0, 0.06, 0.48], [0.35, 0, 0]);
      }
      // Accessory: Bandana vs Sailor Cap
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), res.clay('#FFFFFF', 0.6), [0, 0.64, 0.06]);
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16)), res.glossy('#2563EB', 0.25), [0, 0.68, 0.06]);
      } else {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.26, 0.34, 4)), mPop, [0, -0.06, 0.36], [Math.PI, 0, 0]);
      }
      // Dog bone resting by paw (detailMissing removes bone)
      if (!detailMissing) {
        const bone = new THREE.Group();
        bone.position.set(0.54, -0.62, 0.28);
        bone.rotation.z = 0.2;
        addPart(bone, res.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8)), mCream, [0, 0, 0], [0, 0, Math.PI / 2]);
        [-0.17, 0.17].forEach((bx) => {
          addPart(bone, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), mCream, [bx, 0.05, 0]);
          addPart(bone, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), mCream, [bx, -0.05, 0]);
        });
        g.add(bone);
      }
      if (variant === 1) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), m2, [0.22, -0.18, 0.32]);
      }
      if (detailAdded) addStar3D(g, res, [0.46, 0.68, 0.15]);
      break;
    }

    case 'cartoonOwl': {
      // Plump round owl body
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.52, 18, 16)), m1, [0, -0.06, 0], [0, 0, 0], [0.95, 1.18, 0.88]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.36, 14, 12)), mCream, [0, -0.18, 0.25], [0, 0, 0], [0.88, 1.0, 0.65]);
      // Wings (poseAlt flaps wings outward)
      [-1, 1].forEach((s) => {
        addPart(
          g,
          res.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)),
          m2,
          [s * (poseAlt ? 0.66 : 0.48), poseAlt ? 0.1 : -0.12, 0],
          [0, 0, s * (poseAlt ? -0.95 : -0.2)],
          [0.62, 1.4, 0.85]
        );
      });
      // Ear tufts (detailMissing hides tufts)
      if (!detailMissing) {
        [-1, 1].forEach((s) => {
          addPart(g, res.trackGeo(new THREE.ConeGeometry(0.14, 0.3, 8)), m1, [s * 0.34, 0.54, 0.04], [0, 0, -s * 0.42]);
        });
      }
      // Big owl eyes & beak
      addCartoonEyes3D(g, res, 0.24, 0.36, 0.19, 0.16, exprAlt);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.11, 0.24, 8)), mOrange, [0, 0.06, 0.48], [Math.PI * 0.65, 0, 0]);
      // Claws
      [-0.2, 0.2].forEach((cx) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), mOrange, [cx, -0.68, 0.15], [0, 0, 0], [1.2, 0.6, 1.3]);
      });
      // Wizard Hat accessory
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.07, 16)), mPop, [0, 0.56, 0.04]);
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.32, 0.68, 14)), mPop, [0, 0.9, 0.04]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mGold, [0, 1.24, 0.04]);
      }
      if (variant === 2) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), m2, [-0.14, -0.14, 0.48]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), m2, [0.14, -0.14, 0.48]);
      }
      if (detailAdded) addBowtie3D(g, res, [0, -0.08, 0.46], palette.popAccent, 1.0);
      break;
    }

    case 'cartoonFrog': {
      // Lily pad disc
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 24)), res.clay('#16A34A', 0.65), [0, -0.58, 0]);
      // Plump frog body
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.48, 18, 14)), m1, [0, -0.18, 0], [0, 0, 0], [1.15, 0.85, 0.95]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.34, 14, 10)), res.clay('#DCFCE7', 0.65), [0, -0.24, 0.24], [0, 0, 0], [1, 0.75, 0.7]);
      // Frog back legs
      [-1, 1].forEach((s) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.22, 12, 10)), m1, [s * 0.48, -0.4, 0.02], [0, 0, 0], [0.95, 0.75, 1.2]);
      });
      // Perched big frog eyes
      [-1, 1].forEach((s) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.21, 14, 12)), m1, [s * 0.28, 0.3, 0.14]);
      });
      addCartoonEyes3D(g, res, 0.32, 0.27, 0.28, 0.135, exprAlt);
      // Rosy cheeks (detailMissing hides cheeks)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), mPink, [-0.36, -0.04, 0.34]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), mPink, [0.36, -0.04, 0.34]);
      }
      // Curled pink frog tongue sticking out on poseAlt!
      if (poseAlt) {
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.05, -0.08, 0.44),
          new THREE.Vector3(0.42, -0.04, 0.52),
          new THREE.Vector3(0.62, 0.24, 0.48),
        ]);
        addPart(g, res.trackGeo(new THREE.TubeGeometry(tCurve, 12, 0.055, 8, false)), mPink);
      }
      // Golden Frog-Prince Crown on accAlt!
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.24, 6)), mGold, [0, 0.46, 0.08]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.06, 8, 8)), mPop, [0, 0.58, 0.24]);
      }
      // Lily blossom on detailAdded
      if (detailAdded) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mPop, [-0.52, -0.46, 0.32], [0, 0, 0], [1.2, 0.7, 1.2]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mGold, [-0.52, -0.39, 0.34]);
      }
      break;
    }

    case 'cartoonFox': {
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.42, 16, 14)), m1, [0, -0.22, 0], [0, 0, 0], [0.92, 1.15, 0.9]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.28, 12, 10)), mCream, [0, -0.24, 0.22], [0, 0, 0], [0.85, 1.0, 0.7]);
      // Big fluffy fox tail (poseAlt curls tail up)
      const fTail = new THREE.CatmullRomCurve3(
        poseAlt
          ? [new THREE.Vector3(0.25, -0.45, -0.15), new THREE.Vector3(0.75, 0.02, -0.12), new THREE.Vector3(0.55, 0.58, 0.02)]
          : [new THREE.Vector3(0.25, -0.48, -0.15), new THREE.Vector3(0.78, -0.42, 0.05), new THREE.Vector3(0.66, 0.02, 0.16)]
      );
      addPart(g, res.trackGeo(new THREE.TubeGeometry(fTail, 14, 0.15, 10, false)), m1);
      if (!detailMissing) {
        addPart(
          g,
          res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)),
          mCream,
          poseAlt ? [0.55, 0.58, 0.02] : [0.66, 0.02, 0.16]
        );
      }
      // Pointy fox head & snout
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.4, 16, 14)), m1, [0, 0.34, 0.08], [0, 0, 0], [1.14, 0.9, 0.95]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.18, 0.34, 12)), mCream, [0, 0.22, 0.44], [Math.PI / 2, 0, 0]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), mDark, [0, 0.22, 0.62]);
      // Tall pointy ears
      [-1, 1].forEach((s) => {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.17, 0.44, 10)), m1, [s * 0.28, 0.78, 0.04], [0, 0, -s * 0.18]);
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.09, 0.24, 8)), mDark, [s * 0.28, 0.85, 0.08], [0, 0, -s * 0.18]);
      });
      addCartoonEyes3D(g, res, 0.4, 0.36, 0.17, 0.095, exprAlt);
      // Cozy Scarf accessory
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.32, 0.09, 10, 20)), m2, [0, 0.04, 0.06], [Math.PI / 2, 0, 0]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.18, 0.42, 0.1)), m2, [0.22, -0.18, 0.32], [0, 0, -0.15]);
      }
      if (detailAdded) addLadybug3D(g, res, [-0.32, -0.58, 0.28], 1.1);
      break;
    }

    case 'cartoonCrab': {
      // Wide glossy crab shell
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.5, 18, 14)), res.glossy(c1, 0.22, 0.85), [0, -0.15, 0], [0, 0, 0], [1.28, 0.75, 0.92]);
      // Scuttling legs
      [-1, 1].forEach((s) => {
        [0.18, -0.15].forEach((zOff) => {
          addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.055, 0.32, 4, 8)), m1, [s * 0.68, -0.34, zOff], [0, 0, s * 0.78]);
        });
      });
      // Raised Big Claws (poseAlt lowers right claw)
      [-1, 1].forEach((s) => {
        const low = poseAlt && s === 1;
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8)), m1, [s * 0.56, low ? -0.22 : 0.12, 0.12], [0, 0, s * (low ? 1.2 : 0.42)]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.22, 12, 10)), res.glossy(c1, 0.2, 0.85), [s * 0.7, low ? -0.32 : 0.38, 0.16], [0, 0, 0], [1.1, 0.85, 0.85]);
      });
      // Eye stalks
      [-0.22, 0.22].forEach((ex) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8)), m1, [ex, 0.34, 0.14]);
      });
      addCartoonEyes3D(g, res, 0.52, 0.16, 0.22, 0.13, exprAlt);
      if (accAlt) {
        // Cool dark sunglasses over eye stalks
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.26, 0.15, 0.1)), mDark, [-0.22, 0.52, 0.3]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.26, 0.15, 0.1)), mDark, [0.22, 0.52, 0.3]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.22, 0.05, 0.08)), mDark, [0, 0.52, 0.3]);
      }
      if (variant === 1) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), m2, [-0.26, 0.12, 0.24]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), m2, [0.26, 0.12, 0.24]);
      }
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), res.glossy('#38BDF8', 0.15, 0.9), [0, 0.26, 0.24]);
      }
      if (detailAdded) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), res.glass('#E0F2FE', 0.72), [0.38, 0.76, 0.18]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), res.glass('#E0F2FE', 0.72), [0.54, 0.92, 0.18]);
      }
      break;
    }

    case 'cartoonParrot': {
      // Wooden perch bar
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 1.1, 10)), mBrown, [0, -0.52, 0], [0, 0, Math.PI / 2]);
      // Long colorful tail feathers
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.18, 0.62, 8)), m2, [-0.14, -0.78, -0.18], [0.25, 0, -0.2]);
      // Plump body & head
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.4, 16, 14)), m1, [0, -0.08, 0], [0, 0, 0], [0.92, 1.25, 0.92]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.32, 16, 12)), m1, [0.06, 0.42, 0.06]);
      // Wing (poseAlt raises wing out!)
      addPart(
        g,
        res.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)),
        m2,
        [poseAlt ? -0.58 : -0.34, poseAlt ? 0.16 : -0.08, 0.06],
        [0, 0, poseAlt ? -1.1 : -0.2],
        [0.55, 1.45, 0.9]
      );
      // Curved yellow beak
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.16, 0.42, 10)), mGold, [0.42, 0.36, 0.16], [0, 0, -Math.PI * 0.42]);
      // Eye
      addCartoonEyes3D(g, res, 0.48, 0.28, 0.12, 0.095, exprAlt);
      // Crest feathers (detailMissing hides crest)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.09, 0.32, 8)), mAcc, [0.04, 0.82, 0.04], [0, 0, 0.18]);
      }
      // Pirate Tricorne Hat on accAlt!
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.32, 0.26, 0.18, 3)), mDark, [0.04, 0.74, 0.06]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), mGold, [0.04, 0.76, 0.26]);
      }
      if (detailAdded) addStar3D(g, res, [0.54, 0.76, 0.15]);
      break;
    }

    case 'cartoonPenguin': {
      const mNavy = res.glossy('#1E293B', 0.32, 0.55);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.48, 18, 16)), mNavy, [0, -0.06, 0], [0, 0, 0], [0.95, 1.25, 0.9]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.36, 14, 12)), res.clay('#FFFFFF', 0.65), [0, -0.14, 0.22], [0, 0, 0], [0.88, 1.1, 0.7]);
      // Orange feet
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mOrange, [-0.22, -0.66, 0.18], [0, 0, 0], [1.1, 0.55, 1.4]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mOrange, [0.22, -0.66, 0.18], [0, 0, 0], [1.1, 0.55, 1.4]);
      // Flippers (poseAlt raises flippers happily)
      [-1, 1].forEach((s) => {
        addPart(
          g,
          res.trackGeo(new THREE.CapsuleGeometry(0.09, 0.36, 6, 8)),
          mNavy,
          [s * (poseAlt ? 0.58 : 0.48), poseAlt ? 0.14 : -0.12, 0.04],
          [0, 0, s * (poseAlt ? -1.05 : -0.25)]
        );
      });
      addCartoonEyes3D(g, res, 0.3, 0.34, 0.16, 0.095, exprAlt);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.12, 0.26, 10)), mOrange, [0, 0.16, 0.48], [Math.PI * 0.55, 0, 0]);
      // Scarf (detailMissing hides scarf)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.34, 0.085, 10, 20)), m1, [0, 0.02, 0.06], [Math.PI / 2, 0, 0]);
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.16, 0.36, 0.09)), m1, [0.24, -0.18, 0.34], [0, 0, -0.12]);
      }
      // Winter pom-pom beanie on accAlt
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), m2, [0, 0.44, 0.02]);
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.35, 0.065, 8, 20)), res.clay('#FFFFFF', 0.7), [0, 0.46, 0.02], [Math.PI / 2, 0, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.13, 10, 8)), mGold, [0, 0.82, 0.02]);
      }
      if (detailAdded) addStar3D(g, res, [0.48, 0.65, 0.16], '#38BDF8');
      break;
    }

    case 'cartoonChef': {
      // White chef jacket cylinder
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.72, 16)), res.clay('#FFFFFF', 0.65), [0, -0.32, 0]);
      // Buttons (detailMissing removes buttons)
      if (!detailMissing) {
        [-0.12, 0.12].forEach((bx) => {
          [-0.22, -0.44].forEach((by) => {
            addPart(g, res.trackGeo(new THREE.SphereGeometry(0.048, 8, 8)), mDark, [bx, by, 0.36]);
          });
        });
      }
      // Head
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.34, 16, 14)), res.clay('#FDE68A', 0.62), [0, 0.32, 0.04]);
      addCartoonEyes3D(g, res, 0.37, 0.32, 0.13, 0.075, exprAlt);
      // Iconic Curled Moustache (or red surprised 'O' on exprAlt)
      if (exprAlt) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), res.glossy('#EF4444', 0.25), [0, 0.19, 0.35]);
      } else {
        addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8)), mBrown, [0, 0.22, 0.36], [0, 0, Math.PI / 2]);
      }
      // Puffy 3D Chef Toque Hat!
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16)), variant === 1 ? m1 : res.clay('#FFFFFF', 0.65), [0, 0.66, 0.04]);
      [-0.18, 0, 0.18].forEach((hx, i) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(i === 1 ? 0.26 : 0.2, 12, 10)), res.clay('#FFFFFF', 0.65), [hx, 0.86, 0.04]);
      });
      // Neckerchief vs Bowtie on accAlt
      if (accAlt) {
        addBowtie3D(g, res, [0, 0.02, 0.36], c2, 1.15);
      } else {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.24, 0.28, 4)), m1, [0, -0.05, 0.35], [Math.PI, 0, 0]);
      }
      // Wooden spoon held in hand (poseAlt lifts spoon high!)
      const sp = new THREE.Group();
      sp.position.set(0.55, poseAlt ? 0.28 : -0.15, 0.18);
      sp.rotation.z = poseAlt ? -0.45 : 0.22;
      addPart(sp, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 8)), mBrown, [0, 0, 0]);
      addPart(sp, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), res.clay('#D97706', 0.6), [0, 0.32, 0], [0, 0, 0], [1, 1.3, 0.5]);
      g.add(sp);
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), mPop, [0, 0.88, 0.26]);
      break;
    }

    case 'cartoonRobot': {
      // Metallic glossy robot body
      const mBody = res.metal(c1, 0.28, 0.68);
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.76, 0.62, 0.56)), mBody, [0, -0.18, 0]);
      // Legs
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 10)), m2, [-0.2, -0.62, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 10)), m2, [0.2, -0.62, 0]);
      // Arms (poseAlt waves left arm up)
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.08, 0.38, 6, 8)), m2, [-0.54, poseAlt ? 0.12 : -0.18, 0], [0, 0, poseAlt ? 0.72 : -0.22]);
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.08, 0.38, 6, 8)), m2, [0.54, -0.18, 0], [0, 0, 0.22]);
      // Chest screen
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.46, 0.32, 0.08)), mDark, [0, -0.18, 0.29]);
      addPart(
        g,
        res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)),
        res.emissive(variant === 1 ? '#F43F5E' : '#4ADE80', variant === 1 ? '#F43F5E' : '#4ADE80', 0.9),
        [-0.1, -0.18, 0.34]
      );
      addPart(
        g,
        res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)),
        res.emissive('#FACC15', '#FACC15', 0.9),
        [0.1, -0.18, 0.34]
      );
      // Boxy Head
      addPart(g, res.trackGeo(new THREE.BoxGeometry(0.68, 0.52, 0.54)), mBody, [0, 0.44, 0]);
      // Glowing eyes
      if (exprAlt) {
        addPart(g, res.trackGeo(new THREE.BoxGeometry(0.44, 0.12, 0.08)), res.emissive('#38BDF8', '#38BDF8', 0.95), [0, 0.48, 0.28]);
      } else {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), res.emissive('#FEF08A', '#FACC15', 0.9), [-0.16, 0.48, 0.28]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), res.emissive('#FEF08A', '#FACC15', 0.9), [0.16, 0.48, 0.28]);
      }
      // Antenna (detailMissing hides antenna)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8)), mDark, [0, 0.82, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), res.emissive(accAlt ? '#4ADE80' : '#EF4444', accAlt ? '#4ADE80' : '#EF4444', 0.85), [0, 0.98, 0]);
      }
      if (accAlt) addBowtie3D(g, res, [0, 0.14, 0.32], palette.popAccent, 1.0);
      if (detailAdded) addStar3D(g, res, [0.48, 0.84, 0.15]);
      break;
    }

    case 'seagull': {
      const mWhite = res.clay('#FFFFFF', 0.58);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.42, 16, 12)), mWhite, [0, -0.06, 0], [0, 0, 0], [1.35, 0.8, 0.85]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.26, 14, 12)), mWhite, [0.4, 0.22, 0.06]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.11, 0.34, 8)), mOrange, [0.74, 0.18, 0.08], [0, 0, -Math.PI / 2]);
      // Wing (poseAlt raises wing up!)
      addPart(
        g,
        res.trackGeo(new THREE.SphereGeometry(0.28, 12, 10)),
        m2,
        [-0.08, poseAlt ? 0.34 : 0.02, 0.18],
        [0, 0, poseAlt ? 0.65 : -0.15],
        [1.3, 0.55, 0.6]
      );
      addCartoonEyes3D(g, res, 0.28, 0.24, 0.06, 0.075, exprAlt);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6)), mOrange, [-0.08, -0.44, 0]);
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6)), mOrange, [0.12, -0.44, 0]);
      }
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.12, 14)), res.glossy('#2563EB', 0.25), [0.4, 0.48, 0.06]);
      }
      if (detailAdded) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.12, 10, 8)), res.glossy('#38BDF8', 0.2), [0.92, 0.16, 0.1], [0, 0, 0], [1.4, 0.7, 0.7]);
      }
      break;
    }

    case 'butterfly': {
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.085, 0.52, 6, 10)), mDark, [0, 0, 0.05]);
      [-1, 1].forEach((s) => {
        // Upper wing
        addPart(
          g,
          res.trackGeo(new THREE.SphereGeometry(0.36, 14, 10)),
          res.glossy(c1, 0.26, 0.7),
          [s * 0.42, poseAlt ? 0.28 : 0.16, 0],
          [0, -s * (poseAlt ? 0.45 : 0.15), -s * 0.25],
          [1.15, 0.88, 0.22]
        );
        // Lower wing
        addPart(
          g,
          res.trackGeo(new THREE.SphereGeometry(0.26, 12, 10)),
          res.glossy(c2, 0.28, 0.65),
          [s * 0.3, -0.24, 0],
          [0, -s * 0.15, s * 0.2],
          [0.95, 1.0, 0.22]
        );
        if (!detailMissing) {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), mGold, [s * 0.44, poseAlt ? 0.28 : 0.16, 0.12]);
        }
      });
      if (detailAdded) addStar3D(g, res, [0, 0.58, 0.12]);
      break;
    }

    case 'beeHive': {
      // Wooden branch
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 10)), mBrown, [0, 0.66, 0], [0, 0, Math.PI / 2]);
      // Tiered golden beehive rings
      [
        [0.44, 0.34],
        [0.2, 0.48],
        [-0.06, 0.46],
        [-0.3, 0.34],
      ].forEach(([y, r]) => {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(r, 16, 12)), res.glossy(c1, 0.3, 0.65), [0, y, 0], [0, 0, 0], [1, 0.56, 1]);
      });
      // Entrance hole
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), mDark, [0, 0.08, 0.42]);
      // Cute 3D buzzing bee (detailMissing hides bee; poseAlt flips bee side)
      if (!detailMissing) {
        const bee = new THREE.Group();
        bee.position.set(poseAlt ? -0.64 : 0.64, 0.18, 0.24);
        addPart(bee, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mGold, [0, 0, 0], [0, 0, 0], [1.25, 0.9, 0.9]);
        addPart(bee, res.trackGeo(new THREE.TorusGeometry(0.145, 0.032, 6, 12)), mDark, [0, 0, 0], [0, Math.PI / 2, 0]);
        addPart(bee, res.trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), res.glass('#E0F2FE', 0.8), [0, 0.16, 0], [0, 0, 0], [1.1, 0.4, 1.3]);
        g.add(bee);
      }
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), mPop, [-0.45, -0.36, 0.24]);
      break;
    }

    /* =====================================================================
       3D NATURE & BOTANICAL MINIATURES
    ===================================================================== */
    case 'pottedMonstera': {
      // Sculpted terracotta pot
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.42, 0.3, 0.64, 16)), mAcc, [0, -0.42, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.48, 0.45, 0.16, 16)), mAcc, [0, -0.08, 0]);
      // Pattern dots/band on pot
      if (variant === 1) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.38, 0.045, 8, 20)), mGold, [0, -0.38, 0], [Math.PI / 2, 0, 0]);
      } else if (variant === 2) {
        [-0.22, 0, 0.22].forEach((dx) => {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.065, 8, 8)), mGold, [dx, -0.38, 0.36]);
        });
      }
      // Big lush sculpted 3D leaves
      [
        [-0.36, 0.44, 0.05, 0.5, m1],
        [0.36, 0.44, 0.05, -0.5, m2],
        [0, 0.64, -0.05, 0, m1],
      ].forEach(([lx, ly, lz, rz, mat]) => {
        addPart(
          g,
          res.trackGeo(new THREE.SphereGeometry(0.34, 14, 10)),
          mat as THREE.Material,
          [lx as number, ly as number, lz as number],
          [0.18, 0, rz as number],
          [0.85, 1.25, 0.26]
        );
      });
      // Top blossom (detailMissing hides flower)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), mPop, [0, 0.96, 0.08]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), mGold, [0, 0.96, 0.2]);
      }
      if (detailAdded) addLadybug3D(g, res, [0.34, 0.46, 0.24], 1.15);
      break;
    }

    case 'pineTree': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.15, 0.19, 0.56, 10)), mBrown, [0, -0.62, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.68, 0.68, 14)), m1, [0, -0.18, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.56, 0.64, 14)), m2, [0, 0.24, 0]);
      addPart(g, res.trackGeo(new THREE.ConeGeometry(0.42, 0.58, 14)), m1, [0, 0.64, 0]);
      // Snowy top cap (detailMissing hides snow cap)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.24, 0.32, 12)), res.clay('#FFFFFF', 0.72), [0, 0.8, 0]);
      }
      // Ornaments/berries
      if (variant === 1 || variant === 2) {
        const bMat = variant === 1 ? mPop : mGold;
        [[-0.3, -0.15, 0.42], [0.28, 0.22, 0.34], [-0.22, 0.52, 0.25]].forEach(([bx, by, bz]) => {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.085, 8, 8)), bMat, [bx, by, bz]);
        });
      }
      if (detailAdded) addStar3D(g, res, [0, 1.05, 0], '#FACC15', 1.25);
      break;
    }

    case 'saguaro': {
      // Chunky 3D Saguaro Cactus
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.21, 1.15, 8, 12)), m1, [0, -0.02, 0]);
      // Left arm
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.13, 0.28, 6, 10)), m1, [-0.32, -0.02, 0], [0, 0, Math.PI / 2]);
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.13, 0.42, 6, 10)), m1, [-0.46, 0.22, 0]);
      // Right arm (poseAlt drops right arm lower)
      const ry = poseAlt ? -0.32 : 0.14;
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.13, 0.28, 6, 10)), m1, [0.32, ry, 0], [0, 0, Math.PI / 2]);
      addPart(g, res.trackGeo(new THREE.CapsuleGeometry(0.13, 0.4, 6, 10)), m1, [0.46, ry + 0.22, 0]);
      // Cactus flower on top (detailMissing hides flower)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), m2, [0, 0.78, 0]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), mGold, [0, 0.85, 0.1]);
      }
      // Cute mini Sombrero on accAlt!
      if (accAlt) {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 16)), mGold, [0, 0.74, 0]);
        addPart(g, res.trackGeo(new THREE.ConeGeometry(0.24, 0.34, 14)), res.glossy('#EF4444', 0.25), [0, 0.92, 0]);
      }
      if (exprAlt) addCartoonEyes3D(g, res, 0.26, 0.19, 0.085, 0.065, false);
      if (detailAdded) addLadybug3D(g, res, [-0.46, 0.44, 0.14], 1.05);
      break;
    }

    case 'mushroomCluster': {
      // Main giant toadstool
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 14)), mCream, [-0.1, -0.32, 0]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.54, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), res.glossy(c1, 0.22, 0.8), [-0.1, -0.06, 0], [0, 0, 0], [1, 0.82, 1]);
      // White spots on cap (detailMissing removes spots!)
      if (!detailMissing) {
        [[-0.36, 0.16, 0.28], [0.02, 0.32, 0.24], [0.22, 0.14, 0.32]].forEach(([sx, sy, sz]) => {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.095, 8, 8)), res.clay('#FFFFFF', 0.55), [sx, sy, sz]);
        });
      }
      // Side mini mushroom
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 0.36, 12)), mCream, [0.44, -0.42, 0.12]);
      addPart(g, res.trackGeo(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), res.glossy(c2, 0.24, 0.75), [0.44, -0.24, 0.12]);
      if (detailAdded) addLadybug3D(g, res, [-0.34, 0.3, 0.26], 1.15);
      break;
    }

    case 'flowerBox': {
      addPart(g, res.trackGeo(new THREE.BoxGeometry(1.24, 0.42, 0.46)), mAcc, [0, -0.28, 0]);
      const xs = variant === 2 ? [-0.45, -0.15, 0.15, 0.45] : [-0.4, 0, 0.4];
      xs.forEach((fx, i) => {
        addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8)), mGreen, [fx, 0.08, 0]);
        if (!(detailMissing && i === 1)) {
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), res.glossy(i % 2 === 1 ? c2 : c1, 0.25, 0.7), [fx, 0.32, 0.04], [0, 0, 0], [1, 1, 0.55]);
          addPart(g, res.trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), mGold, [fx, 0.32, 0.13]);
        }
      });
      if (detailAdded) addLadybug3D(g, res, [0.42, -0.24, 0.26], 1.0);
      break;
    }

    case 'sunflowerPot': {
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.32, 0.24, 0.5, 14)), m2, [0, -0.46, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.36, 0.34, 0.12, 14)), m2, [0, -0.2, 0]);
      addPart(g, res.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8)), mGreen, [0, 0.14, 0]);
      // Sunflower bloom
      const head = new THREE.Group();
      head.position.set(0, 0.54, 0.06);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        addPart(head, res.trackGeo(new THREE.SphereGeometry(0.12, 8, 8)), res.glossy(c1, 0.28), [Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.02], [0, 0, a], [1.2, 0.75, 0.5]);
      }
      addPart(head, res.trackGeo(new THREE.SphereGeometry(0.24, 14, 12)), mBrown, [0, 0, 0.04], [0, 0, 0], [1, 1, 0.65]);
      addCartoonEyes3D(head, res, 0.05, 0.16, 0.085, 0.055, exprAlt);
      g.add(head);
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.TorusGeometry(0.28, 0.035, 8, 18)), mGold, [0, -0.46, 0], [Math.PI / 2, 0, 0]);
      }
      if (detailAdded) addLadybug3D(g, res, [-0.26, 0.56, 0.22], 1.0);
      break;
    }

    case 'palmTree': {
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, -0.78, 0),
        new THREE.Vector3(-0.2, -0.1, 0),
        new THREE.Vector3(0.06, 0.58, 0),
      ]);
      addPart(g, res.trackGeo(new THREE.TubeGeometry(trunkCurve, 14, 0.14, 10, false)), res.clay('#B45309', 0.76));
      // 5 drooping 3D palm fronds
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addPart(
          g,
          res.trackGeo(new THREE.SphereGeometry(0.36, 12, 8)),
          i % 2 === 0 ? m1 : m2,
          [0.06 + Math.cos(a) * 0.42, 0.58, Math.sin(a) * 0.42],
          [0.25, -a, 0.35],
          [1.45, 0.28, 0.52]
        );
      }
      // Coconuts (detailMissing hides coconuts!)
      if (!detailMissing) {
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.13, 10, 8)), mBrown, [-0.08, 0.44, 0.15]);
        addPart(g, res.trackGeo(new THREE.SphereGeometry(0.13, 10, 8)), mBrown, [0.16, 0.42, 0.15]);
      }
      if (detailAdded) addPart(g, res.trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), mPop, [0.36, 0.72, 0.2]);
      break;
    }

    default:
      break;
  }

  return g;
}
