import type { TombstoneCosmeticId } from '@/wbr/types/game';

export const ALL_TOMBSTONE_IDS: readonly TombstoneCosmeticId[] = [
  'classic_stone',
  'mossy_slab',
  'wooden_cross',
  'celtic_cross',
  'pixel_grave',
  'pirate_anchor',
  'viking_runestone',
  'cherry_shrine',
  'sword_in_stone',
  'skull_shrine',
  'pharaoh_obelisk',
  'crystal_spire',
  'neon_holo',
  'cyber_terminal',
  'lava_obsidian',
  'angel_statue',
  'gold_monument',
  'royal_throne',
  'ufo_beam_grave',
  'dragon_totem',
  'diamond_trophy',
] as const;

export const RANDOM_BOT_TOMBSTONES: readonly TombstoneCosmeticId[] = [
  'classic_stone',
  'mossy_slab',
  'wooden_cross',
  'celtic_cross',
  'pixel_grave',
  'pirate_anchor',
  'viking_runestone',
  'cherry_shrine',
  'sword_in_stone',
  'skull_shrine',
  'pharaoh_obelisk',
  'crystal_spire',
  'neon_holo',
  'lava_obsidian',
  'gold_monument',
];

function drawRoundedArch(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  archH: number
): void {
  const hw = w / 2;
  ctx.beginPath();
  ctx.moveTo(-hw, 0);
  ctx.lineTo(-hw, -h + archH);
  ctx.quadraticCurveTo(-hw, -h, 0, -h);
  ctx.quadraticCurveTo(hw, -h, hw, -h + archH);
  ctx.lineTo(hw, 0);
  ctx.closePath();
}

/**
 * Draws a crisp, unmistakable player tombstone anchored at (x, y) where y is the ground contact line.
 * Designed for MultiWorm canvas rendering (scale ~ 1.0 gives ~32px tall headstone).
 */
export function drawTombstoneOnCanvas(
  ctx: CanvasRenderingContext2D,
  styleId: TombstoneCosmeticId | string,
  x: number,
  y: number,
  scale = 1,
  accentColor = '#F6C915',
  nickname = '',
  timeSec = 0,
  rot = 0,
  submerged = false
): void {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(scale, scale);
  if (submerged) {
    ctx.globalAlpha = 0.82;
  }

  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 5.2 + x * 0.1);

  // Subtle ground shadow / plinth base
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 14, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  switch (styleId) {
    case 'mossy_slab': {
      drawRoundedArch(ctx, 22, 28, 10);
      ctx.fillStyle = '#5c6b63';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#25312b';
      ctx.stroke();
      // Moss patches & draping vines
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-6, -24, 5, 0, Math.PI * 2);
      ctx.arc(-1, -26, 4.5, 0, Math.PI * 2);
      ctx.arc(5, -24, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -21);
      ctx.quadraticCurveTo(-5, -14, -8, -8);
      ctx.moveTo(4, -22);
      ctx.quadraticCurveTo(6, -15, 3, -10);
      ctx.stroke();
      ctx.fillStyle = '#d1fae5';
      ctx.font = '900 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, -11);
      break;
    }

    case 'wooden_cross': {
      // Dirt mound
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 4, 0, Math.PI, 0);
      ctx.fill();
      // Vertical post & crossbar
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-3.5, -31, 7, 31, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-11, -24, 22, 6, 1.5);
      ctx.fill();
      ctx.stroke();
      // Rope binding at intersection
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, -24);
      ctx.lineTo(4, -18);
      ctx.moveTo(4, -24);
      ctx.lineTo(-4, -18);
      ctx.stroke();
      break;
    }

    case 'celtic_cross': {
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      // Plinth
      ctx.fillRect(-10, -4, 20, 4);
      ctx.strokeRect(-10, -4, 20, 4);
      // Ring
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -21, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      // Cross shaft & arms
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3.5, -32, 7, 29);
      ctx.strokeRect(-3.5, -32, 7, 29);
      ctx.fillRect(-11, -24, 22, 6);
      ctx.strokeRect(-11, -24, 22, 6);
      // Celtic center gem
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(0, -21, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pixel_grave': {
      // Stepped 8-bit silhouette
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(-12, -3, 24, 3);
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(-10, -24, 20, 21);
      ctx.fillRect(-7, -28, 14, 4);
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-10, -24, 20, 21);
      // Pixel heart
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-4, -19, 3, 3);
      ctx.fillRect(1, -19, 3, 3);
      ctx.fillRect(-5, -16, 10, 3);
      ctx.fillRect(-3, -13, 6, 2);
      ctx.fillRect(-1, -11, 2, 2);
      break;
    }

    case 'pirate_anchor': {
      // Heavy iron anchor
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(0, -5);
      ctx.moveTo(-8, -22);
      ctx.lineTo(8, -22);
      ctx.stroke();
      // Flukes arc
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -11, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      // Top ring
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -30, 3.5, 0, Math.PI * 2);
      ctx.stroke();
      // Tiny skull badge
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -14, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2, -15, 1.3, 1.3);
      ctx.fillRect(0.7, -15, 1.3, 1.3);
      break;
    }

    case 'viking_runestone': {
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-11, -18);
      ctx.lineTo(-4, -31);
      ctx.lineTo(5, -29);
      ctx.lineTo(11, -16);
      ctx.lineTo(9, 0);
      ctx.closePath();
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glowing cyan runes
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.7 + 0.3 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, -21);
      ctx.lineTo(5, -17);
      ctx.lineTo(0, -13);
      ctx.moveTo(0, -16);
      ctx.lineTo(-5, -11);
      ctx.stroke();
      break;
    }

    case 'cherry_shrine': {
      // Japanese stone torii/lantern shrine
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-8, -24, 16, 24);
      ctx.strokeRect(-8, -24, 16, 24);
      // Curved pagoda roof
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(-14, -23);
      ctx.quadraticCurveTo(0, -32, 14, -23);
      ctx.lineTo(11, -20);
      ctx.lineTo(-11, -20);
      ctx.closePath();
      ctx.fill();
      // Sakura blossoms
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(-8, -17, 3, 0, Math.PI * 2);
      ctx.arc(8, -14, 2.8, 0, Math.PI * 2);
      ctx.arc(4, -26, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(-3, -15, 6, 9);
      break;
    }

    case 'sword_in_stone': {
      // Cracked boulder
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-10, -12);
      ctx.lineTo(0, -16);
      ctx.lineTo(11, -11);
      ctx.lineTo(13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Plunged steel blade
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-2.2, -26, 4.4, 13);
      // Golden crossguard & hilt
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-9, -27, 18, 3.2);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-1.8, -34, 3.6, 7);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -35, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'skull_shrine': {
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = '#6b21a8';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-10, -16, 20, 16);
      ctx.strokeRect(-10, -16, 20, 16);
      // Grinning skull on top
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(0, -23, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-4.5, -18, 9, 4);
      // Glowing purple eyes
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(-3, -24, 2, 0, Math.PI * 2);
      ctx.arc(3, -24, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2.5, -16.5, 1.2, 2.5);
      ctx.fillRect(1.3, -16.5, 1.2, 2.5);
      break;
    }

    case 'pharaoh_obelisk': {
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-6, -27);
      ctx.lineTo(0, -35);
      ctx.lineTo(6, -27);
      ctx.lineTo(9, 0);
      ctx.closePath();
      const grad = ctx.createLinearGradient(-9, -35, 9, 0);
      grad.addColorStop(0, '#fde047');
      grad.addColorStop(0.5, '#eab308');
      grad.addColorStop(1, '#a16207');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#422006';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Lapis stripes & Eye of Horus dot
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-5.5, -22, 11, 2.5);
      ctx.fillRect(-6.5, -14, 13, 2.5);
      ctx.fillRect(-7.5, -7, 15, 2.5);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -28, 2.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crystal_spire': {
      // Three faceted amethyst crystals
      const drawShard = (ox: number, h: number, w: number, col: string) => {
        ctx.beginPath();
        ctx.moveTo(ox - w, 0);
        ctx.lineTo(ox - w * 0.7, -h * 0.75);
        ctx.lineTo(ox, -h);
        ctx.lineTo(ox + w * 0.7, -h * 0.75);
        ctx.lineTo(ox + w, 0);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      };
      drawShard(-7, 20, 5, '#7e22ce');
      drawShard(7, 22, 5, '#9333ea');
      drawShard(0, 33, 6.5, '#c084fc');
      break;
    }

    case 'neon_holo': {
      // Emitter base
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-11, -5, 22, 5);
      ctx.strokeRect(-11, -5, 22, 5);
      // Translucent holo arch
      drawRoundedArch(ctx, 20, 29, 9);
      ctx.fillStyle = `rgba(34, 211, 238, ${0.24 + 0.16 * pulse})`;
      ctx.fill();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Scanlines
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.55)';
      ctx.lineWidth = 1;
      for (let sy = -24; sy <= -8; sy += 4) {
        ctx.beginPath();
        ctx.moveTo(-7, sy);
        ctx.lineTo(7, sy);
        ctx.stroke();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, -14);
      break;
    }

    case 'cyber_terminal': {
      // Stand + CRT monitor
      ctx.fillStyle = '#334155';
      ctx.fillRect(-6, -5, 12, 5);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-12, -28, 24, 23, 3);
      ctx.fill();
      ctx.stroke();
      // Screen
      ctx.fillStyle = '#022c22';
      ctx.fillRect(-9.5, -25, 19, 16);
      ctx.fillStyle = pulse > 0.45 ? '#34d399' : '#6ee7b7';
      ctx.font = '900 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('404', 0, -18);
      ctx.font = '700 5.5px monospace';
      ctx.fillText('KO', 0, -11.5);
      break;
    }

    case 'lava_obsidian': {
      drawRoundedArch(ctx, 22, 30, 8);
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glowing magma cracks
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.65 + 0.35 * pulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, -24);
      ctx.lineTo(0, -17);
      ctx.lineTo(-4, -9);
      ctx.moveTo(0, -17);
      ctx.lineTo(6, -11);
      ctx.lineTo(3, -3);
      ctx.stroke();
      break;
    }

    case 'angel_statue': {
      // Wings behind stone
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.quadraticCurveTo(-19, -28, -14, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.quadraticCurveTo(19, -28, 14, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Marble headstone
      drawRoundedArch(ctx, 16, 24, 7);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.stroke();
      // Golden halo
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -30, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'gold_monument': {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(-12, -4, 24, 4);
      drawRoundedArch(ctx, 22, 30, 10);
      const g = ctx.createLinearGradient(-11, -30, 11, 0);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.5, '#facc15');
      g.addColorStop(1, '#ca8a04');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#713f12';
      ctx.font = '900 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, -12);
      // Star emblem
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -23, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'royal_throne': {
      // Velvet mausoleum + crown
      drawRoundedArch(ctx, 22, 27, 9);
      ctx.fillStyle = '#581c87';
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Crown perched on top
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-8, -26);
      ctx.lineTo(-9, -34);
      ctx.lineTo(-3, -30);
      ctx.lineTo(0, -36);
      ctx.lineTo(3, -30);
      ctx.lineTo(9, -34);
      ctx.lineTo(8, -26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -14, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ufo_beam_grave': {
      // Tractor beam
      ctx.fillStyle = `rgba(74, 222, 128, ${0.22 + 0.18 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(-4, -27);
      ctx.lineTo(4, -27);
      ctx.lineTo(11, -3);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();
      // Mini headstone
      drawRoundedArch(ctx, 16, 16, 6);
      ctx.fillStyle = '#64748b';
      ctx.fill();
      // Hovering saucer
      const hover = Math.sin(timeSec * 4) * 2;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(0, -29 + hover, 11, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -31 + hover, 4.5, Math.PI, 0);
      ctx.fill();
      break;
    }

    case 'dragon_totem': {
      // Obsidian carved dragon pillar
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-10, -24);
      ctx.lineTo(-14, -33);
      ctx.lineTo(-5, -28);
      ctx.lineTo(0, -34);
      ctx.lineTo(5, -28);
      ctx.lineTo(14, -33);
      ctx.lineTo(10, -24);
      ctx.lineTo(9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fierce glowing eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-4, -19, 2.2, 0, Math.PI * 2);
      ctx.arc(4, -19, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Ember glow
      ctx.fillStyle = `rgba(249, 115, 22, ${0.6 + 0.4 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, -10, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'diamond_trophy': {
      // Base
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-9, -6, 18, 6);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-9, -6, 18, 6);
      // Diamond gem spire
      ctx.beginPath();
      ctx.moveTo(0, -35);
      ctx.lineTo(11, -21);
      ctx.lineTo(0, -6);
      ctx.lineTo(-11, -21);
      ctx.closePath();
      const dg = ctx.createLinearGradient(-11, -35, 11, -6);
      dg.addColorStop(0, '#e0f2fe');
      dg.addColorStop(0.5, '#38bdf8');
      dg.addColorStop(1, '#818cf8');
      ctx.fillStyle = dg;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Sparkle star
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * pulse})`;
      ctx.beginPath();
      ctx.arc(4, -27, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'classic_stone':
    default: {
      // Classic granite stone
      ctx.fillStyle = '#475569';
      ctx.fillRect(-12, -3.5, 24, 3.5);
      drawRoundedArch(ctx, 21, 28, 10);
      const sg = ctx.createLinearGradient(0, -28, 0, 0);
      sg.addColorStop(0, '#cbd5e1');
      sg.addColorStop(1, '#64748b');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.font = '900 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, -12);
      break;
    }
  }

  // Subtle player name tag below tombstone if short
  if (nickname) {
    const label = nickname.length > 9 ? nickname.slice(0, 8) + '…' : nickname;
    ctx.font = '800 8.5px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(label, 0, 4);
    ctx.fillStyle = accentColor || '#e2e8f0';
    ctx.fillText(label, 0, 4);
  }

  ctx.restore();
}
