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

    case 'propeller_cap': {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.2;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.72, Math.PI, Math.PI * 1.5);
      ctx.lineTo(0, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.72, Math.PI * 1.5, 0);
      ctx.lineTo(0, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.32, r * 0.7, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = Math.max(1.8, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.54);
      ctx.lineTo(0, -r * 0.8);
      ctx.stroke();
      const spinFactor = Math.max(0.24, Math.abs(Math.cos(performance.now() * 0.014)));
      const bladeSpan = r * 0.44 * spinFactor;
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(-bladeSpan, -r * 0.8, bladeSpan, Math.max(2, r * 0.12), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.beginPath();
      ctx.ellipse(bladeSpan, -r * 0.8, bladeSpan, Math.max(2, r * 0.12), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.8, Math.max(2, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'frog_hat': {
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, r * 0.24, r * 0.78, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const ex of [-r * 0.44, r * 0.44]) {
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, -r * 0.42, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, -r * 0.42, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex + (ex < 0 ? r * 0.04 : -r * 0.04), -r * 0.42, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(251, 113, 133, 0.88)';
      ctx.beginPath();
      ctx.arc(-r * 0.56, r * 0.08, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
      ctx.arc(r * 0.56, r * 0.08, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'santa_hat': {
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, r * 0.12);
      ctx.bezierCurveTo(-r * 0.7, -r * 0.62, r * 0.1, -r * 0.86, r * 0.76, -r * 0.34);
      ctx.quadraticCurveTo(r * 0.96, -r * 0.14, r * 0.88, r * 0.04);
      ctx.quadraticCurveTo(r * 0.54, -r * 0.24, r * 0.68, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-r * 0.84, r * 0.02, r * 1.62, r * 0.28, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.92, -r * 0.04, Math.max(2.6, r * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bucket_hat': {
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, r * 0.02);
      ctx.lineTo(-r * 0.46, -r * 0.5);
      ctx.quadraticCurveTo(0, -r * 0.6, r * 0.46, -r * 0.5);
      ctx.lineTo(r * 0.6, r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(-r * 0.55, -r * 0.16, r * 1.1, r * 0.16);
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.moveTo(-r * 0.96, r * 0.24);
      ctx.quadraticCurveTo(0, -r * 0.02, r * 0.96, r * 0.24);
      ctx.lineTo(r * 0.64, 0);
      ctx.quadraticCurveTo(0, -r * 0.1, -r * 0.64, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'grad_cap': {
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 1.1;
      ctx.fillRect(-r * 0.52, -r * 0.12, r * 1.04, r * 0.3);
      ctx.strokeRect(-r * 0.52, -r * 0.12, r * 1.04, r * 0.3);
      ctx.fillStyle = '#312E81';
      ctx.strokeStyle = '#A5B4FC';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.96, -r * 0.3);
      ctx.lineTo(0, r * 0.08);
      ctx.lineTo(-r * 0.96, -r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(1.8, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.3);
      ctx.lineTo(r * 0.78, -r * 0.14);
      ctx.lineTo(r * 0.78, r * 0.34);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(r * 0.78, r * 0.38, Math.max(2.2, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'jester_hat': {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.2;
      ctx.fillStyle = '#9333EA';
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, r * 0.14);
      ctx.quadraticCurveTo(-r * 1.08, -r * 0.24, -r * 0.96, -r * 0.68);
      ctx.quadraticCurveTo(-r * 0.56, -r * 0.46, -r * 0.18, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.moveTo(r * 0.54, r * 0.14);
      ctx.quadraticCurveTo(r * 1.08, -r * 0.24, r * 0.96, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.56, -r * 0.46, r * 0.18, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, r * 0.1);
      ctx.quadraticCurveTo(-r * 0.04, -r * 0.88, r * 0.32, -r * 0.64);
      ctx.quadraticCurveTo(r * 0.18, -r * 0.3, r * 0.34, r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 0.9;
      for (const [bx, by] of [
        [-r * 0.96, -r * 0.68],
        [r * 0.32, -r * 0.64],
        [r * 0.96, -r * 0.68],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(2.2, r * 0.14), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'sombrero': {
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#9A3412';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, 0);
      ctx.quadraticCurveTo(0, -r * 0.86, r * 0.44, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 1.12, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, r * 0.1);
      ctx.lineTo(-r * 0.56, 0);
      ctx.lineTo(-r * 0.28, r * 0.18);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.28, r * 0.18);
      ctx.lineTo(r * 0.56, 0);
      ctx.lineTo(r * 0.84, r * 0.1);
      ctx.stroke();
      break;
    }

    case 'detective_hat': {
      ctx.fillStyle = '#A16207';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, r * 0.14, r * 0.66, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, r * 0.18);
      ctx.quadraticCurveTo(-r * 0.72, -r * 0.02, -r * 0.48, r * 0.12);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.3, -r * 1.02, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 1.02, r * 0.18);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.02, r * 0.48, r * 0.12);
      ctx.quadraticCurveTo(r * 0.72, r * 0.3, r * 1.02, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(0, r * 0.14);
      ctx.moveTo(-r * 0.32, -r * 0.4);
      ctx.lineTo(-r * 0.32, r * 0.14);
      ctx.moveTo(r * 0.32, -r * 0.4);
      ctx.lineTo(r * 0.32, r * 0.14);
      ctx.stroke();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(0, -r * 0.52, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flower_crown': {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = Math.max(3, r * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.14);
      ctx.quadraticCurveTo(0, -r * 0.18, r * 0.82, r * 0.14);
      ctx.stroke();
      const flowers: Array<{ x: number; y: number; rad: number; petal: string; center: string }> = [
        { x: -r * 0.62, y: r * 0.04, rad: r * 0.21, petal: '#FB7185', center: '#FEF08A' },
        { x: -r * 0.3, y: -r * 0.04, rad: r * 0.16, petal: '#38BDF8', center: '#FFFFFF' },
        { x: 0, y: -r * 0.08, rad: r * 0.24, petal: '#FACC15', center: '#F97316' },
        { x: r * 0.3, y: -r * 0.04, rad: r * 0.16, petal: '#F472B6', center: '#FEF08A' },
        { x: r * 0.62, y: r * 0.04, rad: r * 0.21, petal: '#C084FC', center: '#FEF08A' },
      ];
      for (const f of flowers) {
        ctx.fillStyle = f.petal;
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(2.4, f.rad), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = f.center;
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(1.2, f.rad * 0.38), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'pharaoh_nemes': {
      ctx.fillStyle = '#F6C915';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.94, r * 0.64);
      ctx.lineTo(-r * 0.72, -r * 0.34);
      ctx.quadraticCurveTo(0, -r * 0.62, r * 0.72, -r * 0.34);
      ctx.lineTo(r * 0.94, r * 0.64);
      ctx.lineTo(r * 0.64, r * 0.64);
      ctx.lineTo(r * 0.58, r * 0.12);
      ctx.quadraticCurveTo(0, -r * 0.04, -r * 0.58, r * 0.12);
      ctx.lineTo(-r * 0.64, r * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = Math.max(1.6, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(-r * 0.66, -r * 0.12);
      ctx.lineTo(r * 0.66, -r * 0.12);
      ctx.moveTo(-r * 0.76, r * 0.14);
      ctx.lineTo(-r * 0.58, r * 0.14);
      ctx.moveTo(r * 0.58, r * 0.14);
      ctx.lineTo(r * 0.76, r * 0.14);
      ctx.moveTo(-r * 0.84, r * 0.38);
      ctx.lineTo(-r * 0.62, r * 0.38);
      ctx.moveTo(r * 0.62, r * 0.38);
      ctx.lineTo(r * 0.84, r * 0.38);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.12);
      ctx.lineTo(-r * 0.13, -r * 0.48);
      ctx.quadraticCurveTo(0, -r * 0.64, r * 0.13, -r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.42, Math.max(1.4, r * 0.06), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default:
      break;
  }

  ctx.restore();
}
