import * as THREE from 'three';
import { FacePalette } from '../types/cube';

/**
 * Generates high-DPI 512x512 procedural HTML5 Canvas textures for lettered cube tiles.
 * Includes a subtle tactile matte surface gradient, crisp inner tile rim, bold geometric letter,
 * and a clear orientation underline beneath every letter so symmetrical characters
 * (O, H, X, N, I, S, Z) always communicate upright direction unambiguously.
 */
export class TileTextureFactory {
  private cache = new Map<string, THREE.CanvasTexture>();
  private maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
  }

  getTileTexture(palette: FacePalette, letter: string): THREE.CanvasTexture {
    const key = `${palette.id}:${letter}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      // Base matte fill
      ctx.fillStyle = palette.tileHex;
      ctx.fillRect(0, 0, size, size);

      // Subtle tactile radial sheen (soft light center, gently grounded edges)
      const grad = ctx.createRadialGradient(
        size * 0.38,
        size * 0.32,
        size * 0.06,
        size * 0.5,
        size * 0.5,
        size * 0.72,
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      const isDarkInk =
        palette.inkHex === '#0F172A' ||
        palette.inkHex === '#111827' ||
        palette.inkHex === '#1E0833';

      // Subtle machined inset frame
      const inset = 28;
      const radius = 38;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(inset, inset, size - inset * 2, size - inset * 2, radius);
      ctx.strokeStyle = isDarkInk
        ? 'rgba(30, 8, 51, 0.16)'
        : 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      // Bold geometric letter
      ctx.save();
      ctx.fillStyle = palette.inkHex;
      ctx.font = '800 264px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = isDarkInk
        ? 'rgba(255, 255, 255, 0.25)'
        : 'rgba(18, 3, 30, 0.32)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 4;
      ctx.fillText(letter.toUpperCase(), size * 0.5, size * 0.455);
      ctx.restore();

      // Crisp orientation underline bar beneath the letter
      const barWidth = 176;
      const barHeight = 20;
      const barX = (size - barWidth) * 0.5;
      const barY = size * 0.775;
      ctx.save();
      ctx.fillStyle = palette.inkHex;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barWidth, barHeight, 10);
      ctx.fill();

      // Subtle directional notch centered on the bottom edge of the bar
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.roundRect(size * 0.5 - 32, barY + barHeight + 10, 64, 7, 3.5);
      ctx.fill();
      ctx.restore();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;

    this.cache.set(key, texture);
    return texture;
  }

  disposeAll() {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
  }
}

/**
 * Generates a soft radial studio contact shadow texture for grounding the cube.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(18, 3, 30, 0.74)');
    grad.addColorStop(0.55, 'rgba(18, 3, 30, 0.3)');
    grad.addColorStop(1, 'rgba(18, 3, 30, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
