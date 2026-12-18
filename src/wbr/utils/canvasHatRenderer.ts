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

    case 'unicorn_horn': {
      const t = performance.now() * 0.001;
      // Pastel ears
      ctx.fillStyle = '#FDF2F8';
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.3);
      ctx.lineTo(-r * 0.84, -r * 0.36);
      ctx.lineTo(-r * 0.24, r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.72, r * 0.3);
      ctx.lineTo(r * 0.84, -r * 0.36);
      ctx.lineTo(r * 0.24, r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mane tufts
      const tufts: Array<[number, number, number, string]> = [
        [-r * 0.34, r * 0.08, r * 0.22, '#A78BFA'],
        [r * 0.34, r * 0.08, r * 0.22, '#67E8F9'],
        [0, r * 0.12, r * 0.24, '#F472B6'],
      ];
      for (const [tx, ty, tr, col] of tufts) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Golden spiral horn
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.06);
      ctx.lineTo(0, -r * 0.96);
      ctx.lineTo(r * 0.24, r * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = Math.max(1.2, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.16);
      ctx.lineTo(r * 0.17, -r * 0.28);
      ctx.moveTo(-r * 0.13, -r * 0.42);
      ctx.lineTo(r * 0.12, -r * 0.52);
      ctx.moveTo(-r * 0.07, -r * 0.66);
      ctx.lineTo(r * 0.07, -r * 0.73);
      ctx.stroke();
      // Twinkling sparkles
      const s1 = 0.5 + 0.5 * Math.sin(t * 5.2);
      const s2 = 0.5 + 0.5 * Math.cos(t * 4.4);
      ctx.fillStyle = `rgba(103, 232, 249, ${0.35 + s1 * 0.65})`;
      drawStarPath(ctx, -r * 0.52, -r * 0.54, 4, r * (0.14 + s1 * 0.1), r * 0.05);
      ctx.fill();
      ctx.fillStyle = `rgba(253, 224, 71, ${0.35 + s2 * 0.65})`;
      drawStarPath(ctx, r * 0.54, -r * 0.64, 4, r * (0.12 + s2 * 0.1), r * 0.045);
      ctx.fill();
      break;
    }

    case 'devil_set': {
      const t = performance.now() * 0.001;
      const sway = Math.sin(t * 5.2) * 0.24;
      // Swishing devil tail from bottom-right of avatar
      ctx.save();
      ctx.translate(r * 0.72, r * 1.56);
      ctx.rotate(sway);
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = Math.max(2.6, r * 0.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.62, r * 0.12, r * 0.64, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.65, -r * 0.72, r * 0.36, -r * 0.68);
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(r * 0.14, -r * 0.76);
      ctx.lineTo(r * 0.54, -r * 0.88);
      ctx.lineTo(r * 0.42, -r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Fiery crimson horns on top
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.2);
      ctx.quadraticCurveTo(-r * 1.05, -r * 0.24, -r * 0.64, -r * 0.72);
      ctx.quadraticCurveTo(-r * 0.52, -r * 0.24, -r * 0.24, r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.62, r * 0.2);
      ctx.quadraticCurveTo(r * 1.05, -r * 0.24, r * 0.64, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.52, -r * 0.24, r * 0.24, r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'flaming_crown': {
      const t = performance.now() * 0.001;
      const pulse = 1 + Math.sin(t * 11) * 0.14;
      const sway = Math.sin(t * 8.5) * r * 0.08;
      // Dancing fire plumes behind crown
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, 0);
      ctx.quadraticCurveTo(-r * 0.74, -r * 0.64 * pulse, -r * 0.34, -r * 0.42);
      ctx.quadraticCurveTo(sway, -r * 1.06 * pulse, r * 0.34, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.74, -r * 0.64 * pulse, r * 0.62, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, 0);
      ctx.quadraticCurveTo(-r * 0.38, -r * 0.46 * pulse, -r * 0.16, -r * 0.3);
      ctx.quadraticCurveTo(sway * 0.6, -r * 0.82 * pulse, r * 0.16, -r * 0.3);
      ctx.quadraticCurveTo(r * 0.38, -r * 0.46 * pulse, r * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      // Golden crown base
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#9A3412';
      ctx.lineWidth = Math.max(1.2, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.12);
      ctx.lineTo(-r * 0.64, -r * 0.44);
      ctx.lineTo(-r * 0.22, -r * 0.16);
      ctx.lineTo(0, -r * 0.56);
      ctx.lineTo(r * 0.22, -r * 0.16);
      ctx.lineTo(r * 0.64, -r * 0.44);
      ctx.lineTo(r * 0.56, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, Math.max(2, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'angel_wings': {
      const t = performance.now() * 0.001;
      const bob = Math.sin(t * 3.8) * r * 0.09;
      const flap = Math.sin(t * 5.2) * 0.24;
      // Halo
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.34 + bob, r * 0.64, r * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Left & right flapping feathered wings
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(dir * r * 0.88, r * 0.96);
        ctx.rotate(dir * flap);
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.12);
        ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.68, dir * r * 0.58, -r * 0.98);
        ctx.quadraticCurveTo(dir * r * 0.28, -r * 0.74, dir * r * 0.1, -r * 0.44);
        ctx.quadraticCurveTo(dir * r * 0.64, -r * 0.36, dir * r * 0.44, -r * 0.02);
        ctx.quadraticCurveTo(dir * r * 0.2, -r * 0.06, 0, r * 0.14);
        ctx.quadraticCurveTo(dir * r * 0.42, r * 0.18, dir * r * 0.24, r * 0.4);
        ctx.quadraticCurveTo(dir * r * 0.06, r * 0.32, 0, r * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'ufo_beam': {
      const t = performance.now() * 0.001;
      const hover = Math.sin(t * 4) * r * 0.1;
      const beamAlpha = 0.18 + 0.14 * Math.sin(t * 6);
      // Tractor beam
      ctx.fillStyle = `rgba(52, 211, 153, ${beamAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, -r * 0.24 + hover);
      ctx.lineTo(r * 0.36, -r * 0.24 + hover);
      ctx.lineTo(r * 0.78, r * 0.96);
      ctx.lineTo(-r * 0.78, r * 0.96);
      ctx.closePath();
      ctx.fill();
      // Glass dome
      ctx.fillStyle = '#67E8F9';
      ctx.strokeStyle = '#0E7490';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, -r * 0.34 + hover, r * 0.38, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Metallic saucer disc
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.28 + hover, r * 0.76, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Blinking hull lights
      const lights = ['#34D399', '#FDE047', '#F472B6'];
      for (let i = 0; i < 3; i++) {
        const lx = (i - 1) * r * 0.44;
        const ly = -r * 0.26 + (i === 1 ? r * 0.05 : 0) + hover;
        ctx.fillStyle = lights[i];
        ctx.globalAlpha = 0.45 + 0.55 * Math.sin(t * 8 + i * 2.1);
        ctx.beginPath();
        ctx.arc(lx, ly, Math.max(1.8, r * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'orbiting_stars': {
      const t = performance.now() * 0.001;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.24, r * 0.94, r * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      const colors = ['#FDE047', '#38BDF8', '#F472B6'];
      for (let i = 0; i < 3; i++) {
        const ang = t * 3.1 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * r * 0.94;
        const sy = -r * 0.24 + Math.sin(ang) * r * 0.26;
        const depth = 0.72 + 0.35 * ((Math.sin(ang) + 1) * 0.5);
        ctx.fillStyle = colors[i];
        drawStarPath(ctx, sx, sy, 4, r * 0.2 * depth, r * 0.08 * depth);
        ctx.fill();
      }
      break;
    }

    case 'thunder_cloud': {
      const t = performance.now() * 0.001;
      const bob = Math.sin(t * 3.6) * r * 0.08;
      // Flashing lightning bolt
      const flash = Math.sin(t * 7.5) > 0.25 ? 1 : 0.18;
      ctx.fillStyle = `rgba(250, 204, 21, ${flash})`;
      ctx.beginPath();
      ctx.moveTo(r * 0.06, -r * 0.1 + bob);
      ctx.lineTo(-r * 0.22, r * 0.32 + bob);
      ctx.lineTo(0, r * 0.32 + bob);
      ctx.lineTo(-r * 0.14, r * 0.68 + bob);
      ctx.lineTo(r * 0.26, r * 0.18 + bob);
      ctx.lineTo(r * 0.04, r * 0.18 + bob);
      ctx.closePath();
      ctx.fill();
      // Storm cloud puffs
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 0.42, -r * 0.26 + bob, r * 0.28, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.42 + bob, r * 0.36, 0, Math.PI * 2);
      ctx.arc(r * 0.42, -r * 0.24 + bob, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-r * 0.46, -r * 0.26 + bob, r * 0.92, r * 0.24);
      break;
    }

    case 'halo_horns': {
      const t = performance.now() * 0.001;
      const bob = Math.sin(t * 4.0) * r * 0.09;
      const tilt = Math.sin(t * 2.6) * 0.08;
      // Curved crimson devil horns
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.22);
      ctx.quadraticCurveTo(-r * 1.05, -r * 0.22, -r * 0.64, -r * 0.68);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.22, -r * 0.22, r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.62, r * 0.22);
      ctx.quadraticCurveTo(r * 1.05, -r * 0.22, r * 0.64, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.22, r * 0.22, r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Floating glowing golden halo
      ctx.save();
      ctx.translate(0, -r * 0.44 + bob);
      ctx.rotate(tilt);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
      ctx.lineWidth = Math.max(4, r * 0.2);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.62, r * 0.17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.62, r * 0.17, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Alternating twinkle sparkles
      const sp1 = 0.25 + 0.75 * Math.abs(Math.sin(t * 4.5));
      const sp2 = 0.25 + 0.75 * Math.abs(Math.cos(t * 4.5));
      ctx.fillStyle = `rgba(255, 255, 255, ${sp1.toFixed(2)})`;
      drawStarPath(ctx, -r * 0.62, 0, 4, r * 0.14, r * 0.05);
      ctx.fill();
      ctx.fillStyle = `rgba(253, 224, 71, ${sp2.toFixed(2)})`;
      drawStarPath(ctx, r * 0.62, 0, 4, r * 0.13, r * 0.05);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'fairy_wings': {
      const t = performance.now() * 0.001;
      const flap = Math.sin(t * 6.4) * 0.28;
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(dir * r * 0.86, r * 0.96);
        ctx.rotate(dir * flap);
        // Upper iridescent wing
        ctx.fillStyle = 'rgba(240, 171, 252, 0.78)';
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.08);
        ctx.quadraticCurveTo(dir * r * 0.82, -r * 0.78, dir * r * 0.64, -r * 1.06);
        ctx.quadraticCurveTo(dir * r * 0.26, -r * 0.94, 0, -r * 0.34);
        ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.3, dir * r * 0.56, r * 0.08);
        ctx.quadraticCurveTo(dir * r * 0.28, r * 0.16, 0, r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Lower pastel aqua wing lobe
        ctx.fillStyle = 'rgba(103, 232, 249, 0.76)';
        ctx.strokeStyle = '#A78BFA';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.04);
        ctx.quadraticCurveTo(dir * r * 0.58, r * 0.14, dir * r * 0.42, r * 0.5);
        ctx.quadraticCurveTo(dir * r * 0.18, r * 0.54, 0, r * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Luminous wing vein
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.04);
        ctx.quadraticCurveTo(dir * r * 0.36, -r * 0.46, dir * r * 0.52, -r * 0.82);
        ctx.stroke();
        ctx.restore();
      }
      // Twinkling pixie dust
      const dustColors = ['#FEF08A', '#67E8F9', '#F9A8D4'];
      for (let i = 0; i < 4; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const yOff = i < 2 ? r * 0.26 : r * 1.38;
        const dx = dir * r * (1.28 + 0.12 * Math.sin(t * 4 + i));
        const dy = yOff + Math.cos(t * 3.5 + i * 1.7) * r * 0.12;
        const alpha = 0.25 + 0.75 * Math.abs(Math.sin(t * 5.2 + i * 1.5));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = dustColors[i % dustColors.length];
        drawStarPath(ctx, dx, dy, 4, Math.max(2, r * 0.13), Math.max(0.8, r * 0.05));
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'bikini': {
      // Halter straps & band across lower front of avatar
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, r * 1.24);
      ctx.lineTo(-r * 0.2, r * 0.96);
      ctx.moveTo(r * 0.32, r * 1.24);
      ctx.lineTo(r * 0.2, r * 0.96);
      ctx.moveTo(-r * 0.76, r * 1.48);
      ctx.quadraticCurveTo(0, r * 1.56, r * 0.76, r * 1.48);
      ctx.stroke();
      // Two bright coral-pink bikini cups with gold trim
      ctx.fillStyle = '#F43F5E';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = Math.max(1.1, r * 0.055);
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, r * 1.5);
      ctx.quadraticCurveTo(-r * 0.32, r * 1.08, -r * 0.06, r * 1.5);
      ctx.quadraticCurveTo(-r * 0.32, r * 1.58, -r * 0.6, r * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.06, r * 1.5);
      ctx.quadraticCurveTo(r * 0.32, r * 1.08, r * 0.6, r * 1.5);
      ctx.quadraticCurveTo(r * 0.32, r * 1.58, r * 0.06, r * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center gold bow/flower knot
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, r * 1.5, Math.max(1.8, r * 0.08), 0, Math.PI * 2);
      ctx.fill();
      // Matching bikini bottoms near lower edge
      ctx.fillStyle = '#F43F5E';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = Math.max(1.1, r * 0.055);
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 1.7);
      ctx.quadraticCurveTo(0, r * 1.8, r * 0.52, r * 1.7);
      ctx.lineTo(r * 0.16, r * 1.98);
      ctx.quadraticCurveTo(0, r * 2.02, -r * 0.16, r * 1.98);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cyber_cat_ears': {
      const t = performance.now() * 0.001;
      // Glowing cyan headband
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = Math.max(2, r * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.64, r * 0.14);
      ctx.quadraticCurveTo(0, -r * 0.2, r * 0.64, r * 0.14);
      ctx.stroke();
      // Left & right holo ears + live equalizer bars
      for (const dir of [-1, 1]) {
        ctx.fillStyle = 'rgba(8, 145, 178, 0.48)';
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.64, r * 0.12);
        ctx.lineTo(dir * r * 0.74, -r * 0.64);
        ctx.lineTo(dir * r * 0.18, -r * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const bar1H = r * (0.12 + 0.2 * Math.abs(Math.sin(t * 7.2 + (dir < 0 ? 0 : 1.2))));
        const bar2H = r * (0.1 + 0.18 * Math.abs(Math.cos(t * 6.5 + (dir < 0 ? 0.5 : 0))));
        ctx.fillStyle = '#F472B6';
        ctx.fillRect(dir * r * 0.56 - r * 0.05, -r * 0.04 - bar1H, r * 0.1, bar1H);
        ctx.fillStyle = '#67E8F9';
        ctx.fillRect(dir * r * 0.4 - r * 0.05, -r * 0.04 - bar2H, r * 0.1, bar2H);
      }
      break;
    }

    case 'dragon_horns': {
      const t = performance.now() * 0.001;
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#1E1B4B';
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.52, r * 0.2);
        ctx.quadraticCurveTo(dir * r * 1.1, -r * 0.14, dir * r * 0.98, -r * 0.78);
        ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.48, dir * r * 0.64, -r * 0.36);
        ctx.quadraticCurveTo(dir * r * 0.54, -r * 0.58, dir * r * 0.32, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.82, -r * 0.34);
        ctx.lineTo(dir * r * 0.56, -r * 0.2);
        ctx.stroke();
      }
      // Rising pulsing embers
      const emberCols = ['#FDE047', '#FB923C', '#EF4444'];
      for (let i = 0; i < 4; i++) {
        const phase = (t * 1.2 + i * 0.27) % 1;
        const ex = (i - 1.5) * r * 0.52 + Math.sin(t * 5 + i) * r * 0.08;
        const ey = -r * 0.15 - phase * r * 0.72;
        ctx.fillStyle = emberCols[i % emberCols.length];
        ctx.globalAlpha = Math.sin(phase * Math.PI);
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(1.6, r * 0.09 * (1 - phase * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'cosmic_ring': {
      const t = performance.now() * 0.001;
      ctx.save();
      ctx.translate(0, r);
      ctx.rotate(-0.3);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.38)';
      ctx.lineWidth = Math.max(4, r * 0.2);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.42, r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = Math.max(1.8, r * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.42, r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = Math.max(1.1, r * 0.05);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.22, r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Orbiting twin moons
      const a1 = t * 2.4;
      const a2 = a1 + Math.PI;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(Math.cos(a1) * r * 1.42, Math.sin(a1) * r * 0.38, Math.max(2.6, r * 0.13), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#67E8F9';
      ctx.beginPath();
      ctx.arc(Math.cos(a2) * r * 1.22, Math.sin(a2) * r * 0.3, Math.max(2.1, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'phoenix_crest': {
      const t = performance.now() * 0.001;
      const pulse = 1 + Math.sin(t * 7.5) * 0.08;
      ctx.save();
      ctx.scale(1, pulse);
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FDBA74';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.44, r * 0.14);
        ctx.quadraticCurveTo(dir * r * 0.92, -r * 0.38, dir * r * 0.62, -r * 0.88);
        ctx.quadraticCurveTo(dir * r * 0.4, -r * 0.45, dir * r * 0.24, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, r * 0.08);
      ctx.quadraticCurveTo(0, -r * 1.08, r * 0.32, r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.04);
      ctx.quadraticCurveTo(0, -r * 0.68, r * 0.16, r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Golden brow circlet & gem
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(2.4, r * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, r * 0.12);
      ctx.quadraticCurveTo(0, -r * 0.04, r * 0.58, r * 0.12);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, r * 0.04, Math.max(2.2, r * 0.11), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default:
      break;
  }

  ctx.restore();
}
