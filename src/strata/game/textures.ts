import * as THREE from 'three';
import { LETTER_POINTS } from './dictionary';

export interface LayerMaterialPalette {
  faceBg: string;
  faceAccent: string;
  letterColor: string;
  bodyHex: number;
  rimHex: number;
  pipColor: string;
}

/**
 * The Missing Piece royal ceramic/mineral stratum color coding:
 * Layer 0 (Base): Deep Royal Amethyst-Obsidian + Radiant Missing Piece Gold glyph
 * Layer 1 (Mid):  Warm Champagne-Lilac Sandstone + Deep Royal Plum ink glyph
 * Layer 2 (Top):  Matte Architectural Ivory + Deep Obsidian-Plum ink glyph
 */
export const LAYER_PALETTES: Record<number, LayerMaterialPalette> = {
  0: {
    faceBg: '#270B3D',
    faceAccent: '#4A196D',
    letterColor: '#F6C915',
    bodyHex: 0x220836,
    rimHex: 0xd4a437,
    pipColor: '#F6C915',
  },
  1: {
    faceBg: '#DFD0EC',
    faceAccent: '#BFA7D6',
    letterColor: '#2B0938',
    bodyHex: 0xcab5dc,
    rimHex: 0xc89948,
    pipColor: '#5B2182',
  },
  2: {
    faceBg: '#FBF8F1',
    faceAccent: '#DFD1EB',
    letterColor: '#1D0830',
    bodyHex: 0xf1ebe0,
    rimHex: 0xf6c915,
    pipColor: '#9A6F00',
  },
};

const tileTextureCache = new Map<string, THREE.CanvasTexture>();

export function getTileFaceTexture(
  letter: string,
  layer: number,
  maxAnisotropy: number,
  state: 'normal' | 'hint' | 'docked' = 'normal'
): THREE.CanvasTexture {
  const key = `${letter.toUpperCase()}_${layer}_${state}`;
  const cached = tileTextureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palette = LAYER_PALETTES[layer] ?? LAYER_PALETTES[2];

  // 1. Base ceramic surface fill
  ctx.fillStyle = state === 'hint' ? '#3D260C' : palette.faceBg;
  ctx.fillRect(0, 0, size, size);

  // Subtle radial surface lighting variation
  const grad = ctx.createRadialGradient(
    size * 0.35,
    size * 0.3,
    20,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  if (state === 'hint') {
    grad.addColorStop(0, 'rgba(246, 201, 21, 0.30)');
    grad.addColorStop(1, 'rgba(26, 5, 42, 0.34)');
  } else if (layer === 0) {
    grad.addColorStop(0, 'rgba(246, 201, 21, 0.08)');
    grad.addColorStop(1, 'rgba(10, 2, 18, 0.30)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
    grad.addColorStop(1, 'rgba(43, 9, 56, 0.09)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 2. Micro ceramic grain speckles (deterministic pattern)
  ctx.fillStyle = layer === 0 ? 'rgba(246,201,21,0.035)' : 'rgba(43,9,56,0.035)';
  let seed = letter.charCodeAt(0) * 97 + layer * 31;
  for (let i = 0; i < 240; i++) {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    const px = (seed >>> 16) % size;
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    const py = (seed >>> 16) % size;
    ctx.fillRect(px, py, 2, 2);
  }

  // 3. Recessed hairline architectural border
  const margin = 36;
  ctx.strokeStyle =
    state === 'hint'
      ? '#F6C915'
      : state === 'docked'
        ? '#34D399'
        : palette.faceAccent;
  ctx.lineWidth = state === 'normal' ? 6 : 12;
  ctx.strokeRect(margin, margin, size - margin * 2, size - margin * 2);

  // Corner gold ticks
  const tickLen = 22;
  ctx.strokeStyle = state === 'docked' ? '#34D399' : '#D4A437';
  ctx.lineWidth = 4;
  const corners: Array<[number, number, number, number]> = [
    [margin, margin, 1, 1],
    [size - margin, margin, -1, 1],
    [margin, size - margin, 1, -1],
    [size - margin, size - margin, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tickLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tickLen, cy);
    ctx.stroke();
  }

  // 4. Crisp engraved center letterform
  ctx.fillStyle = state === 'hint' ? '#FFE47A' : palette.letterColor;
  ctx.font = '800 286px "Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter.toUpperCase(), size / 2, size / 2 + 12);

  // 5. Layer stratum pips (top-left: 1 pip = base, 2 = mid, 3 = top)
  const pipCount = layer + 1;
  ctx.fillStyle = state === 'hint' ? '#F6C915' : palette.pipColor;
  for (let i = 0; i < pipCount; i++) {
    ctx.beginPath();
    ctx.arc(76 + i * 24, 76, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Letter point score (bottom-right)
  const pts = LETTER_POINTS[letter.toUpperCase()] ?? 15;
  ctx.fillStyle = state === 'hint' ? '#F6C915' : palette.pipColor;
  ctx.font = '700 40px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(pts), size - 62, size - 56);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;

  tileTextureCache.set(key, texture);
  return texture;
}

/** Procedural honed royal obsidian-plum stone + concentric gold dial texture for the puzzle plinth */
export function createPlinthSurfaceTexture(
  maxAnisotropy: number,
  isRotating: boolean
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base royal obsidian-plum stone
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    40,
    size / 2,
    size / 2,
    size * 0.55
  );
  grad.addColorStop(0, isRotating ? '#300E4B' : '#280B3F');
  grad.addColorStop(1, '#180527');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine mineral grain
  let seed = 4217;
  ctx.fillStyle = 'rgba(246,201,21,0.03)';
  for (let i = 0; i < 1600; i++) {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    const x = (seed >>> 16) % size;
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    const y = (seed >>> 16) % size;
    ctx.fillRect(x, y, 2, 2);
  }

  // Architectural concentric Missing Piece Gold calibration rings
  ctx.strokeStyle = isRotating ? 'rgba(246, 201, 21, 0.34)' : 'rgba(212, 164, 55, 0.22)';
  ctx.lineWidth = 3;
  [160, 290, 415, 470].forEach((r) => {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Subtle compass/azimuth index ticks so rotation is immediately legible
  const tickCount = isRotating ? 36 : 12;
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = major ? 426 : 445;
    const r1 = 468;
    ctx.strokeStyle =
      major && isRotating
        ? 'rgba(246, 201, 21, 0.65)'
        : 'rgba(212, 164, 55, 0.28)';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(angle) * r0, size / 2 + Math.sin(angle) * r0);
    ctx.lineTo(size / 2 + Math.cos(angle) * r1, size / 2 + Math.sin(angle) * r1);
    ctx.stroke();
  }

  // Crosshair alignment hairlines
  ctx.strokeStyle = isRotating ? 'rgba(246, 201, 21, 0.16)' : 'rgba(212, 164, 55, 0.11)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 56);
  ctx.lineTo(size / 2, size - 56);
  ctx.moveTo(56, size / 2);
  ctx.lineTo(size - 56, size / 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

/** Procedural machined dark royal-iron texture for heavy physics blocker cubes */
export function createBlockerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#220A36';
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal milled gold grooves
  ctx.strokeStyle = 'rgba(246, 201, 21, 0.25)';
  ctx.lineWidth = 8;
  for (let d = -size; d < size * 2; d += 44) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + size, size);
    ctx.stroke();
  }

  // Outer machined plum-steel bezel
  ctx.strokeStyle = '#6A3A8E';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // Center gold lock/weight emblem
  ctx.strokeStyle = '#F6C915';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(size / 2 - 26, size / 2 - 26);
  ctx.lineTo(size / 2 + 26, size / 2 + 26);
  ctx.moveTo(size / 2 + 26, size / 2 - 26);
  ctx.lineTo(size / 2 - 26, size / 2 + 26);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

/** Soft feathered radial contact shadow texture for tabletop grounding */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    10,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(12, 2, 22, 0.72)');
  grad.addColorStop(0.58, 'rgba(18, 4, 32, 0.36)');
  grad.addColorStop(1, 'rgba(18, 4, 32, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function disposeCachedTextures(): void {
  tileTextureCache.forEach((tex) => tex.dispose());
  tileTextureCache.clear();
}
