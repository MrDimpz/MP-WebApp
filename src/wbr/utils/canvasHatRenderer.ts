import { getTrailRingAccent } from '../components/CosmeticPreview';
import type { HatCosmeticId, TrailCosmeticId } from '../types/game';

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
}

/**
 * Draws a player's equipped trail ring glow around a circular canvas avatar.
 */
export function drawCanvasTrailRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  trail?: TrailCosmeticId | null,
): void {
  if (!trail || trail === 'none') return;
  const accent = getTrailRingAccent(trail);
  if (!accent) return;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = accent.ringColor;
  ctx.lineWidth = Math.max(2, radius * 0.14);
  ctx.shadowColor = accent.glowColor;
  ctx.shadowBlur = Math.max(6, radius * 0.45);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws any purchased Short Fuse cosmetic hat on a 2D Canvas avatar
 * centered at (cx, cy) with avatar radius `r`.
 */
export function drawCanvasCosmeticHat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hat: HatCosmeticId | null | undefined,
  r: number,
  yOffset = 0,
): void {
  if (!hat || hat === 'none') return;

  ctx.save();
  ctx.translate(cx, cy - r + yOffset);

  switch (hat) {
    case 'neon_crown': {
      const w = r * 1.1;
      const h = r * 0.68;
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1.2, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, 2);
      ctx.lineTo(-w * 0.58, -h * 0.85);
      ctx.lineTo(-w * 0.2, -h * 0.35);
      ctx.lineTo(0, -h);
      ctx.lineTo(w * 0.2, -h * 0.35);
      ctx.lineTo(w * 0.58, -h * 0.85);
      ctx.lineTo(w * 0.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FF2A6D';
      ctx.beginPath();
      ctx.arc(0, -h * 0.25, Math.max(2, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_horns': {
      ctx.fillStyle = '#FF2A6D';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.12);
      ctx.quadraticCurveTo(-r * 0.95, -r * 0.35, -r * 0.5, -r * 0.65);
      ctx.quadraticCurveTo(-r * 0.45, -r * 0.2, -r * 0.22, r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.55, r * 0.12);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.35, r * 0.5, -r * 0.65);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.2, r * 0.22, r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'wizard_hat': {
      ctx.fillStyle = '#7C3AED';
      ctx.strokeStyle = '#DDD6FE';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 0.92, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, 0);
      ctx.lineTo(r * 0.08, -r * 1.05);
      ctx.lineTo(r * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      drawStarPath(ctx, 0, -r * 0.4, 4, r * 0.17, r * 0.07);
      ctx.fill();
      break;
    }

    case 'arcade_cap': {
      ctx.fillStyle = '#F6C915';
      ctx.strokeStyle = '#160524';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.72, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF2A6D';
      ctx.fillRect(r * 0.32, r * 0.02, r * 0.62, r * 0.2);
      break;
    }

    case 'plasma_halo': {
      ctx.strokeStyle = '#F6C915';
      ctx.lineWidth = Math.max(2, r * 0.11);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.28, r * 0.68, r * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'streamer_headset': {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = Math.max(2.5, r * 0.16);
      ctx.beginPath();
      ctx.arc(0, r, r * 1.06, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.fillStyle = '#FF2A6D';
      ctx.strokeStyle = '#F6C915';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-r * 1.15, r * 0.62, r * 0.26, r * 0.64, 4);
      ctx.roundRect(r * 0.89, r * 0.62, r * 0.26, r * 0.64, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'pixel_visor': {
      ctx.fillStyle = '#160524';
      ctx.fillRect(-r * 0.72, r * 0.68, r * 1.44, r * 0.34);
      ctx.fillStyle = '#F6C915';
      ctx.fillRect(-r * 0.58, r * 0.74, r * 0.42, r * 0.16);
      ctx.fillRect(r * 0.16, r * 0.74, r * 0.42, r * 0.16);
      break;
    }

    case 'party_hat': {
      ctx.fillStyle = '#F472B6';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.12);
      ctx.lineTo(0, -r * 0.92);
      ctx.lineTo(r * 0.52, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -r * 0.92, Math.max(2.2, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.arc(-r * 0.14, -r * 0.25, Math.max(1.5, r * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(r * 0.16, -r * 0.08, Math.max(1.5, r * 0.09), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cat_ears': {
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, r * 0.32);
      ctx.lineTo(-r * 0.82, -r * 0.44);
      ctx.lineTo(-r * 0.2, r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.74, r * 0.32);
      ctx.lineTo(r * 0.82, -r * 0.44);
      ctx.lineTo(r * 0.2, r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(-r * 0.64, r * 0.2);
      ctx.lineTo(-r * 0.68, -r * 0.24);
      ctx.lineTo(-r * 0.34, r * 0.03);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.64, r * 0.2);
      ctx.lineTo(r * 0.68, -r * 0.24);
      ctx.lineTo(r * 0.34, r * 0.03);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'beanie': {
      ctx.fillStyle = '#A7F3D0';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -r * 0.52, Math.max(2.6, r * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, r * 0.22, r * 0.76, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.roundRect(-r * 0.84, r * 0.06, r * 1.68, r * 0.28, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'chef_toque': {
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 0.34, -r * 0.26, r * 0.32, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.42, r * 0.36, 0, Math.PI * 2);
      ctx.arc(r * 0.34, -r * 0.26, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.26);
      ctx.strokeRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.26);
      break;
    }

    case 'pirate_hat': {
      ctx.fillStyle = '#1E1B2E';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.94, r * 0.22);
      ctx.quadraticCurveTo(-r * 0.45, -r * 0.46, 0, -r * 0.52);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.46, r * 0.94, r * 0.22);
      ctx.quadraticCurveTo(0, r * 0.02, -r * 0.94, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, -r * 0.16, Math.max(2, r * 0.13), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'top_hat': {
      ctx.fillStyle = '#1E1B2E';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-r * 0.52, -r * 0.84, r * 1.04, r * 0.84);
      ctx.strokeRect(-r * 0.52, -r * 0.84, r * 1.04, r * 0.84);
      ctx.fillStyle = '#F6C915';
      ctx.fillRect(-r * 0.52, -r * 0.2, r * 1.04, r * 0.2);
      ctx.fillStyle = '#1E1B2E';
      ctx.beginPath();
      ctx.roundRect(-r * 0.84, -r * 0.02, r * 1.68, r * 0.2, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'viking_helm': {
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.72, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F6C915';
      ctx.fillRect(-r * 0.78, r * 0.04, r * 1.56, r * 0.2);
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.04);
      ctx.quadraticCurveTo(-r * 1.22, -r * 0.18, -r * 1.02, -r * 0.68);
      ctx.quadraticCurveTo(-r * 0.88, -r * 0.28, -r * 0.54, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.72, r * 0.04);
      ctx.quadraticCurveTo(r * 1.22, -r * 0.18, r * 1.02, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.88, -r * 0.28, r * 0.54, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cowboy_hat': {
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.96, r * 0.16);
      ctx.quadraticCurveTo(0, r * 0.42, r * 0.96, r * 0.16);
      ctx.quadraticCurveTo(r * 0.74, -r * 0.04, r * 0.5, 0);
      ctx.lineTo(r * 0.34, -r * 0.52);
      ctx.quadraticCurveTo(0, -r * 0.28, -r * 0.34, -r * 0.52);
      ctx.lineTo(-r * 0.5, 0);
      ctx.quadraticCurveTo(-r * 0.74, -r * 0.04, -r * 0.96, r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F6C915';
      ctx.fillRect(-r * 0.46, -r * 0.08, r * 0.92, r * 0.16);
      break;
    }

    case 'astro_helmet': {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = Math.max(1.8, r * 0.1);
      ctx.beginPath();
      ctx.arc(0, r, r * 1.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = Math.max(1.8, r * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, r, r * 0.84, Math.PI * 1.16, Math.PI * 1.56);
      ctx.stroke();
      break;
    }

    case 'samurai_kabuto': {
      ctx.fillStyle = '#991B1B';
      ctx.strokeStyle = '#F6C915';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, r * 0.24, r * 0.8, Math.PI, 0);
      ctx.lineTo(r * 0.94, r * 0.44);
      ctx.lineTo(-r * 0.94, r * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F6C915';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.12);
      ctx.lineTo(-r * 0.68, -r * 0.72);
      ctx.lineTo(-r * 0.22, -r * 0.12);
      ctx.lineTo(0, -r * 0.4);
      ctx.lineTo(r * 0.22, -r * 0.12);
      ctx.lineTo(r * 0.68, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    default:
      break;
  }

  ctx.restore();
}
