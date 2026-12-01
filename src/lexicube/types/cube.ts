export type CubeSize = 3 | 4 | 5;

export type FaceId = 'F' | 'B' | 'U' | 'D' | 'R' | 'L';

export type Axis = 'x' | 'y' | 'z';

export interface SliceMove {
  axis: Axis;
  /** Integer layer index from 0 to size - 1 along the axis */
  layer: number;
  /** +1 for +90deg around positive axis, -1 for -90deg */
  dir: 1 | -1;
}

export interface FacePalette {
  id: FaceId;
  name: string;
  label: string;
  tileHex: string;
  inkHex: string;
  accentHex: string;
  swatchHex: string;
  /** Outward canonical normal [x, y, z] */
  normal: [number, number, number];
  /** Left-to-right reading axis [x, y, z] */
  right: [number, number, number];
  /** Bottom-to-top upright axis [x, y, z] */
  up: [number, number, number];
}

export interface WordPuzzleSet {
  id: string;
  title: string;
  size: CubeSize;
  faces: Record<FaceId, string[]>;
}

export interface FaceProgress {
  faceId: FaceId;
  words: string[];
  solvedRows: boolean[];
  faceSolved: boolean;
  /** World normal of the face currently hosting the best match for this color face */
  currentWorldNormal: [number, number, number];
}

export interface CubeStatusSnapshot {
  faces: Record<FaceId, FaceProgress>;
  totalRows: number;
  solvedRowCount: number;
  solvedFaceCount: number;
  isFullySolved: boolean;
}

export interface MoveHint {
  move: SliceMove;
  notation: string;
  description: string;
  stepsRemaining: number;
}

export type GamePhase = 'ready' | 'scrambling' | 'playing' | 'solved';
