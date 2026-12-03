import React, { useMemo, useState } from 'react';
import { TIER_CONFIGS } from '../engine/difficultyEngine';
import { getTierSolvedCount } from '../engine/gameLogic';
import { TierNumber, TierProgress } from '../engine/types';

interface BirthdayCakeProps {
  tiers: Record<TierNumber, TierProgress>;
  visibleTiers: TierNumber[];
  activeTier: TierNumber;
  highlightedTier?: TierNumber | null;
  justCompletedTier?: TierNumber | null;
  darkMode: boolean;
  onSelectTier: (tier: TierNumber) => void;
  compact?: boolean;
  interactive?: boolean;
}

interface TierGeometry {
  tier: TierNumber;
  rx: number;
  ry: number;
  bodyHeight: number;
  topY: number;
  bottomY: number;
  centerY: number;
}

const VIEW_W = 680;
const VIEW_H = 620;
const CAKE_CX = 286;
const PLATE_Y = 524;

interface TierPalette {
  bodyLeft: string;
  bodyMid: string;
  bodyRight: string;
  topLight: string;
  topMid: string;
  icing: string;
  icingHighlight: string;
  icingShadow: string;
  accent: string;
  accentSecondary: string;
  rimStroke: string;
  flavorTag: string;
}

function getTierPalette(tier: TierNumber, darkMode: boolean): TierPalette {
  switch (tier) {
    case 1:
      // Crown: Warm Vanilla Bean Ivory with Royal Gold Glaze
      return {
        bodyLeft: '#FFF6E3',
        bodyMid: '#F5E1BE',
        bodyRight: '#D6B78A',
        topLight: '#FFFDF7',
        topMid: '#F9EBCB',
        icing: '#F6C915',
        icingHighlight: '#FFF1A8',
        icingShadow: '#B88412',
        accent: '#6F2DA8',
        accentSecondary: '#FFE47A',
        rimStroke: '#C99622',
        flavorTag: 'Vanilla Gold',
      };
    case 2:
      // Ribbon: Raspberry Rose Velvet with Whipped Cream & Gold Sash
      return {
        bodyLeft: '#DE6695',
        bodyMid: '#B93E70',
        bodyRight: '#7E1E48',
        topLight: '#F499BC',
        topMid: '#D6588A',
        icing: '#FFF8EE',
        icingHighlight: '#FFFFFF',
        icingShadow: '#DFCBB4',
        accent: '#F6C915',
        accentSecondary: '#FFE680',
        rimStroke: '#F6C915',
        flavorTag: 'Berry Velvet',
      };
    case 3:
      // Biscuit: Royal Lavender-Amethyst Fondant with Champagne Drips & Quilted Pearls
      return {
        bodyLeft: '#9152C7',
        bodyMid: '#6C2FA3',
        bodyRight: '#42146E',
        topLight: '#B680E4',
        topMid: '#8545BC',
        icing: '#FBECC8',
        icingHighlight: '#FFFDF5',
        icingShadow: '#D1B37D',
        accent: '#F6C915',
        accentSecondary: '#7CE0AD',
        rimStroke: '#D4A437',
        flavorTag: 'Royal Amethyst',
      };
    case 4:
      // Ganache: Espresso Plum Chocolate with Rose-Cream Ganache & Sprinkles
      return {
        bodyLeft: '#6A325C',
        bodyMid: '#4A1D42',
        bodyRight: '#2B0D28',
        topLight: '#8B4A7A',
        topMid: '#5D2852',
        icing: '#F5C4D4',
        icingHighlight: '#FFEBF1',
        icingShadow: '#C28298',
        accent: '#F6C915',
        accentSecondary: '#67E8F9',
        rimStroke: '#D4A437',
        flavorTag: 'Plum Ganache',
      };
    case 5:
    default:
      // Grand XXL: Imperial Midnight Berry & Buttercream Swags
      return {
        bodyLeft: darkMode ? '#522082' : '#5E2792',
        bodyMid: darkMode ? '#37105E' : '#431570',
        bodyRight: darkMode ? '#1F0638' : '#280946',
        topLight: '#753BAE',
        topMid: '#4C1B7C',
        icing: '#FFF4DA',
        icingHighlight: '#FFFFFF',
        icingShadow: '#D6BC88',
        accent: '#F6C915',
        accentSecondary: '#F472B6',
        rimStroke: '#F6C915',
        flavorTag: 'Imperial Grand',
      };
  }
}

export function computeCakeGeometries(visibleTiers: TierNumber[]): TierGeometry[] {
  const count = visibleTiers.length;
  const widthBoost = count === 3 ? 1.16 : count === 4 ? 1.06 : 1.0;
  const baseBodyH = count === 3 ? 96 : count === 4 ? 80 : 68;

  const baseRxByTier: Record<TierNumber, number> = {
    1: 72,
    2: 108,
    3: 146,
    4: 182,
    5: 218,
  };

  // Stack from bottom (largest tier) up to top (Tier 1)
  const bottomToTop = [...visibleTiers].sort((a, b) => b - a);
  const result: TierGeometry[] = [];
  let cursorBottomY = PLATE_Y - 6;

  for (let i = 0; i < bottomToTop.length; i++) {
    const tier = bottomToTop[i];
    const rx = Math.round(baseRxByTier[tier] * widthBoost);
    const ry = Math.round(Math.max(13, Math.min(24, rx * 0.125)));
    const bodyHeight = i === 0 ? baseBodyH + 6 : baseBodyH;
    const bottomY = cursorBottomY;
    const topY = bottomY - bodyHeight;

    result.push({
      tier,
      rx,
      ry,
      bodyHeight,
      topY,
      bottomY,
      centerY: (topY + bottomY) * 0.5,
    });

    // Next tier rests snugly onto the top frosting ellipse of this tier
    cursorBottomY = topY + Math.round(ry * 0.32);
  }

  return result;
}

/**
 * Computes the vertical percentage (0..100) of a given tier within the BirthdayCake SVG
 * so zoom-in and zoom-out camera animations originate from the exact tapped tier.
 */
export function getTierCenterYPercent(tier: TierNumber, visibleTiers: TierNumber[]): number {
  const geoms = computeCakeGeometries(visibleTiers);
  const match = geoms.find((g) => g.tier === tier);
  if (!match) return 50;
  return Math.round((match.centerY / VIEW_H) * 1000) / 10;
}

/**
 * Generates a wavy cascading frosting drip path wrapping cleanly across the front half of a cake cylinder.
 */
function buildIcingDripPath(
  cx: number,
  topY: number,
  rx: number,
  ry: number,
  dripCount: number,
  seedOffset: number,
  maxDrop: number
): string {
  const leftX = cx - rx - 1.5;
  const rightX = cx + rx + 1.5;
  const segments: string[] = [];

  // Start at top-left edge and curve across the top front rim (using ellipse top-back arc so it caps the rim cleanly)
  segments.push(`M ${leftX.toFixed(1)} ${topY.toFixed(1)}`);
  segments.push(
    `A ${(rx + 1.5).toFixed(1)} ${(ry + 1.5).toFixed(1)} 0 0 1 ${rightX.toFixed(1)} ${topY.toFixed(1)}`
  );

  // Drop slightly on right edge
  const rightDrop = 10 + ((seedOffset * 7) % 8);
  segments.push(`L ${rightX.toFixed(1)} ${(topY + rightDrop).toFixed(1)}`);

  // Traverse from right to left creating varied rounded icing drips
  const span = rightX - leftX;
  const step = span / dripCount;

  for (let i = dripCount - 1; i >= 0; i--) {
    const xEnd = leftX + i * step;
    const xStart = xEnd + step;
    const xMid = (xStart + xEnd) * 0.5;
    const normX = (xMid - cx) / rx; // -1..1
    const curveDrop = Math.sqrt(Math.max(0, 1 - normX * normX)) * ry;
    const wave = Math.sin((i + 1) * 2.15 + seedOffset * 1.7) * 0.5 + 0.5;
    const dripDepth = 8 + wave * maxDrop;
    const peakY = topY + curveDrop + dripDepth;
    const valleyNorm = (xEnd - cx) / rx;
    const valleyCurve = Math.sqrt(Math.max(0, 1 - valleyNorm * valleyNorm)) * ry;
    const valleyY = topY + valleyCurve + 5 + ((i + seedOffset) % 3) * 2.5;

    segments.push(
      `C ${(xStart - step * 0.14).toFixed(1)} ${(peakY + 4).toFixed(1)}, ${(xMid + step * 0.24).toFixed(1)} ${(peakY + 4).toFixed(1)}, ${xMid.toFixed(1)} ${peakY.toFixed(1)}`
    );
    segments.push(
      `C ${(xMid - step * 0.24).toFixed(1)} ${(peakY + 4).toFixed(1)}, ${(xEnd + step * 0.14).toFixed(1)} ${(valleyY + 3).toFixed(1)}, ${xEnd.toFixed(1)} ${valleyY.toFixed(1)}`
    );
  }

  segments.push('Z');
  return segments.join(' ');
}

/**
 * Generates scalloped piped buttercream pearls along the curved front bottom seam of a tier.
 */
function buildBasePearls(cx: number, bottomY: number, rx: number, ry: number, count: number) {
  const items: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angle = Math.PI * (0.04 + t * 0.92); // front semi-ellipse (right to left)
    const x = cx + Math.cos(angle) * (rx - 1);
    const y = bottomY + Math.sin(angle) * (ry - 1);
    const edgeFactor = Math.sin(angle);
    items.push({ x, y, r: 3.1 + edgeFactor * 1.6 });
  }
  return items;
}

/**
 * Generates festive confetti sprinkles scattered naturally across the front face of a tier.
 */
function buildSprinkles(
  cx: number,
  topY: number,
  bottomY: number,
  rx: number,
  ry: number,
  count: number,
  seed: number
) {
  const colors = ['#F6C915', '#FFE58F', '#FF7EB6', '#7CE0AD', '#7DD3FC', '#FFFDF5'];
  const items: Array<{ x: number; y: number; angle: number; color: string }> = [];
  for (let i = 0; i < count; i++) {
    const u = ((i * 0.6180339 + seed * 0.27) % 1) * 1.66 - 0.83; // -0.83..0.83
    const v = ((i * 0.381966 + seed * 0.41) % 1) * 0.52 + 0.34; // vertical band
    const curveOffset = Math.sqrt(Math.max(0, 1 - u * u)) * ry;
    const x = cx + u * rx;
    const y = topY + (bottomY - topY) * v + curveOffset * 0.72;
    const angle = ((i * 47 + seed * 31) % 160) - 80;
    items.push({
      x,
      y,
      angle,
      color: colors[(i + seed) % colors.length],
    });
  }
  return items;
}

export const BirthdayCake: React.FC<BirthdayCakeProps> = ({
  tiers,
  visibleTiers,
  activeTier,
  highlightedTier = null,
  justCompletedTier = null,
  darkMode,
  onSelectTier,
  compact = false,
  interactive = true,
}) => {
  const [hoveredTier, setHoveredTier] = useState<TierNumber | null>(null);

  const geometries = useMemo(() => computeCakeGeometries(visibleTiers), [visibleTiers]);
  const topTierGeom = geometries[geometries.length - 1];
  const allCompleted = visibleTiers.every((t) => tiers[t].completed);

  // Recommend the first incomplete tier (from Tier 1 up)
  const nextRecommendedTier = useMemo(() => {
    const firstIncomplete = visibleTiers.find((t) => !tiers[t].completed);
    return firstIncomplete ?? visibleTiers[visibleTiers.length - 1];
  }, [tiers, visibleTiers]);

  // Candles perched on the top tier
  const candlePositions = useMemo(() => {
    if (!topTierGeom) return [];
    const offsets = allCompleted ? [-46, -24, 0, 24, 46] : [-32, 0, 32];
    const baseY = topTierGeom.topY - 2;
    return offsets.map((dx, idx) => ({
      x: CAKE_CX + dx,
      y: baseY + (Math.abs(dx) > 10 ? 3 : 0),
      height: dx === 0 ? 48 : Math.abs(dx) > 35 ? 36 : 42,
      stripeColor: idx % 3 === 0 ? '#F6C915' : idx % 3 === 1 ? '#E85D9C' : '#8B5CF6',
      delayMs: idx * 140,
    }));
  }, [topTierGeom, allCompleted]);

  // Scalloped lace doily points around cake plate
  const plateScallops = useMemo(() => {
    const count = 24;
    const pts: Array<{ x: number; y: number; r: number }> = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * (0.04 + (i / (count - 1)) * 0.92);
      pts.push({
        x: CAKE_CX + Math.cos(angle) * 244,
        y: PLATE_Y + 4 + Math.sin(angle) * 27,
        r: 7.5,
      });
    }
    return pts;
  }, []);

  const handleTierKeyDown = (e: React.KeyboardEvent, tier: TierNumber) => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectTier(tier);
    }
  };

  return (
    <div className="relative flex items-center justify-center w-full h-full select-none">
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className={`w-full h-full overflow-visible ${
          compact ? 'max-w-[500px] max-h-[470px]' : 'max-w-[680px] max-h-[600px]'
        }`}
        role="group"
        aria-label={`Grand Tier ${visibleTiers.length}-tier birthday cake selector. Tap or click any tier to zoom in and play.`}
      >
        <defs>
          {/* Ambient radial spotlight behind the cake */}
          <radialGradient id="gtCakeHalo" cx="44%" cy="50%" r="52%">
            <stop
              offset="0%"
              stopColor={darkMode ? '#F6C915' : '#D4A437'}
              stopOpacity={darkMode ? 0.16 : 0.18}
            />
            <stop
              offset="52%"
              stopColor={darkMode ? '#7C3AED' : '#A855F7'}
              stopOpacity={darkMode ? 0.12 : 0.08}
            />
            <stop offset="100%" stopColor="#12031E" stopOpacity="0" />
          </radialGradient>

          {/* Pedestal & Cake Stand metallic gold gradients */}
          <linearGradient id="gtStandGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9B6E14" />
            <stop offset="22%" stopColor="#F6D565" />
            <stop offset="48%" stopColor="#FFF0A8" />
            <stop offset="76%" stopColor="#D4A437" />
            <stop offset="100%" stopColor="#7C530A" />
          </linearGradient>

          <linearGradient id="gtPlatePorcelain" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={darkMode ? '#DDD2E8' : '#E8DEF2'} />
            <stop offset="32%" stopColor="#FFFDF9" />
            <stop offset="68%" stopColor="#F5EEE2" />
            <stop offset="100%" stopColor={darkMode ? '#B7A7C7' : '#D3C4E0'} />
          </linearGradient>

          {/* Candle flame gradient */}
          <radialGradient id="gtFlameGrad" cx="50%" cy="68%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor="#FFF08A" />
            <stop offset="76%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="gtFlameGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE047" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>

          {/* Completed tier golden shimmer glow */}
          <filter id="gtTierGlow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Per-tier 3D cylindrical gradients */}
          {geometries.map((g) => {
            const pal = getTierPalette(g.tier, darkMode);
            return (
              <React.Fragment key={`defs-${g.tier}`}>
                <linearGradient id={`gtTierBody-${g.tier}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={pal.bodyRight} />
                  <stop offset="22%" stopColor={pal.bodyLeft} />
                  <stop offset="55%" stopColor={pal.bodyMid} />
                  <stop offset="86%" stopColor={pal.bodyRight} />
                  <stop offset="100%" stopColor={pal.bodyRight} />
                </linearGradient>
                <linearGradient id={`gtTierTop-${g.tier}`} x1="15%" y1="0%" x2="85%" y2="100%">
                  <stop offset="0%" stopColor={pal.topLight} />
                  <stop offset="100%" stopColor={pal.topMid} />
                </linearGradient>
                <linearGradient id={`gtTierIcing-${g.tier}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={pal.icingShadow} />
                  <stop offset="26%" stopColor={pal.icingHighlight} />
                  <stop offset="62%" stopColor={pal.icing} />
                  <stop offset="100%" stopColor={pal.icingShadow} />
                </linearGradient>
              </React.Fragment>
            );
          })}
        </defs>

        {/* Soft Studio Spotlight Halo */}
        <ellipse cx={CAKE_CX} cy={310} rx={275} ry={255} fill="url(#gtCakeHalo)" pointerEvents="none" />

        {/* Tabletop Contact Shadow beneath Pedestal */}
        <ellipse
          cx={CAKE_CX}
          cy={594}
          rx={164}
          ry={17}
          fill={darkMode ? '#06010C' : '#4A1259'}
          fillOpacity={darkMode ? 0.72 : 0.16}
          pointerEvents="none"
        />

        {/* Ornate Pedestal Cake Stand */}
        <g pointerEvents="none">
          {/* Flared Pedestal Foot */}
          <ellipse cx={CAKE_CX} cy={585} rx={104} ry={15} fill="url(#gtStandGold)" />
          <ellipse cx={CAKE_CX} cy={581} rx={96} ry={11} fill="#FFF3B8" fillOpacity={0.35} />
          <path
            d={`M ${CAKE_CX - 66} 576 Q ${CAKE_CX - 30} 562 ${CAKE_CX - 26} 540 L ${CAKE_CX + 26} 540 Q ${CAKE_CX + 30} 562 ${CAKE_CX + 66} 576 Z`}
            fill="url(#gtStandGold)"
            stroke="#8A5E0B"
            strokeWidth={0.9}
          />
          {/* Turned Collar Ring on Stem */}
          <ellipse
            cx={CAKE_CX}
            cy={556}
            rx={34}
            ry={7.5}
            fill="url(#gtStandGold)"
            stroke="#7C530A"
            strokeWidth={0.8}
          />

          {/* Scalloped Lace Paper Doily peeking under cake plate */}
          {plateScallops.map((s, idx) => (
            <circle
              key={`doily-${idx}`}
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill={darkMode ? '#FFF7E8' : '#FFFFFF'}
              fillOpacity={darkMode ? 0.85 : 0.96}
              stroke="#D4A437"
              strokeOpacity={0.35}
              strokeWidth={0.7}
            />
          ))}

          {/* Cake Plate Underside Gold Rim */}
          <ellipse
            cx={CAKE_CX}
            cy={PLATE_Y + 6}
            rx={246}
            ry={27}
            fill="url(#gtStandGold)"
            stroke="#8A5E0B"
            strokeWidth={1.2}
          />
          {/* Cake Plate Top Porcelain Surface */}
          <ellipse
            cx={CAKE_CX}
            cy={PLATE_Y}
            rx={240}
            ry={24}
            fill="url(#gtPlatePorcelain)"
            stroke="#D4A437"
            strokeWidth={1.5}
          />
          {/* Cast Shadow of Bottom Tier onto Cake Plate */}
          {geometries[0] && (
            <ellipse
              cx={CAKE_CX}
              cy={PLATE_Y - 1}
              rx={geometries[0].rx + 10}
              ry={geometries[0].ry + 4}
              fill="#1E0631"
              fillOpacity={darkMode ? 0.45 : 0.2}
            />
          )}
        </g>

        {/* Stacked Birthday Cake Tiers (Drawn bottom -> top for natural 3D overlap) */}
        {geometries.map((g, idx) => {
          const cfg = TIER_CONFIGS[g.tier];
          const progress = tiers[g.tier];
          const solved = getTierSolvedCount(progress);
          const isCompleted = progress.completed;
          const isHovered = hoveredTier === g.tier;
          const isFocused = highlightedTier === g.tier || isHovered;
          const isJustDone = justCompletedTier === g.tier;
          const isRecommended = !allCompleted && g.tier === nextRecommendedTier;
          const isActive = g.tier === activeTier;
          const pal = getTierPalette(g.tier, darkMode);

          const leftX = CAKE_CX - g.rx;
          const rightX = CAKE_CX + g.rx;
          const bodyPath = [
            `M ${leftX} ${g.topY}`,
            `L ${leftX} ${g.bottomY}`,
            `A ${g.rx} ${g.ry} 0 0 0 ${rightX} ${g.bottomY}`,
            `L ${rightX} ${g.topY}`,
            `A ${g.rx} ${g.ry} 0 0 1 ${leftX} ${g.topY}`,
            'Z',
          ].join(' ');

          const dripCount = Math.max(7, Math.round(g.rx / 15));
          const icingPath = buildIcingDripPath(
            CAKE_CX,
            g.topY,
            g.rx,
            g.ry,
            dripCount,
            g.tier * 3 + idx,
            Math.min(20, g.bodyHeight * 0.28)
          );

          const pearlCount = Math.max(9, Math.round(g.rx / 11));
          const basePearls = buildBasePearls(CAKE_CX, g.bottomY, g.rx, g.ry, pearlCount);
          const solvedPearls = Math.round((solved / cfg.segmentCount) * basePearls.length);

          const sprinkles = buildSprinkles(
            CAKE_CX,
            g.topY,
            g.bottomY,
            g.rx,
            g.ry,
            g.tier >= 4 ? 14 : 9,
            g.tier * 5
          );

          // Callout anchor on the right side
          const labelX = 532;
          const leaderStartX = rightX + 8;
          const leaderEndX = labelX - 10;
          const labelY = g.centerY + 4;

          // Cast shadow from the tier sitting directly above this one
          const upperTier = geometries[idx + 1];

          return (
            <g
              key={g.tier}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={`Tier ${g.tier}: ${cfg.name}, ${cfg.segmentCount} segments, ${solved} of ${cfg.segmentCount} solved${isCompleted ? ', completed' : ''}. Select to zoom in and play.`}
              onClick={() => interactive && onSelectTier(g.tier)}
              onKeyDown={(e) => handleTierKeyDown(e, g.tier)}
              onMouseEnter={() => interactive && setHoveredTier(g.tier)}
              onMouseLeave={() => interactive && setHoveredTier((curr) => (curr === g.tier ? null : curr))}
              onFocus={() => interactive && setHoveredTier(g.tier)}
              onBlur={() => interactive && setHoveredTier((curr) => (curr === g.tier ? null : curr))}
              className={`${interactive ? 'cursor-pointer focus:outline-none' : ''}`}
              style={{
                transform: isFocused ? 'translate3d(0px, -4px, 0px)' : 'translate3d(0px, 0px, 0px)',
                transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {/* Soft selection/hover glow aura behind tier */}
              {(isFocused || isJustDone) && (
                <ellipse
                  cx={CAKE_CX}
                  cy={g.centerY + 4}
                  rx={g.rx + 18}
                  ry={g.bodyHeight * 0.62}
                  fill="#F6C915"
                  fillOpacity={isJustDone ? 0.34 : 0.22}
                  filter="url(#gtTierGlow)"
                  pointerEvents="none"
                />
              )}

              {/* Cylindrical Cake Sponge Body */}
              <path
                d={bodyPath}
                fill={`url(#gtTierBody-${g.tier})`}
                stroke={isFocused || isCompleted ? '#F6C915' : pal.rimStroke}
                strokeWidth={isFocused ? 2.6 : isCompleted ? 2.0 : 1.2}
                strokeOpacity={isFocused || isCompleted ? 0.95 : 0.55}
              />

              {/* Subtle Vertical Specular Highlight Band for Roundness */}
              <path
                d={`M ${CAKE_CX - g.rx * 0.52} ${g.topY + g.ry * 0.55} L ${CAKE_CX - g.rx * 0.52} ${g.bottomY + g.ry * 0.55} L ${CAKE_CX - g.rx * 0.28} ${g.bottomY + g.ry * 0.85} L ${CAKE_CX - g.rx * 0.28} ${g.topY + g.ry * 0.85} Z`}
                fill="#FFFFFF"
                fillOpacity={0.11}
                pointerEvents="none"
              />

              {/* Tier-Specific Patisserie Decorations */}
              {/* Tier 2: Satin Gold Ribbon Sash + Center Bow */}
              {g.tier === 2 && (
                <g pointerEvents="none">
                  <path
                    d={`M ${leftX} ${g.bottomY - 19} A ${g.rx} ${g.ry} 0 0 0 ${rightX} ${g.bottomY - 19} L ${rightX} ${g.bottomY - 8} A ${g.rx} ${g.ry} 0 0 1 ${leftX} ${g.bottomY - 8} Z`}
                    fill="url(#gtStandGold)"
                    fillOpacity={0.92}
                  />
                  {/* Ribbon Bow at Front Center */}
                  <g transform={`translate(${CAKE_CX}, ${g.bottomY + g.ry - 14})`}>
                    <ellipse
                      cx={-12}
                      cy={0}
                      rx={10}
                      ry={5.5}
                      transform="rotate(-14 -12 0)"
                      fill="#FFE47A"
                      stroke="#9E7112"
                      strokeWidth={1}
                    />
                    <ellipse
                      cx={12}
                      cy={0}
                      rx={10}
                      ry={5.5}
                      transform="rotate(14 12 0)"
                      fill="#F6C915"
                      stroke="#9E7112"
                      strokeWidth={1}
                    />
                    <circle cx={0} cy={0} r={4.5} fill="#FFF2A6" stroke="#9E7112" strokeWidth={1} />
                  </g>
                </g>
              )}

              {/* Tier 3: Quilted Fondant Diamond Pattern with Gold Dragee Beads */}
              {g.tier === 3 && (
                <g pointerEvents="none" opacity={0.78}>
                  {[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((u, di) => {
                    const x0 = CAKE_CX + u * g.rx;
                    const curve = Math.sqrt(Math.max(0, 1 - u * u)) * g.ry;
                    const yMid = g.centerY + curve * 0.72 + 4;
                    return (
                      <g key={`quilt-${di}`}>
                        <path
                          d={`M ${x0 - 16} ${yMid} L ${x0} ${yMid - 14} L ${x0 + 16} ${yMid} L ${x0} ${yMid + 14} Z`}
                          fill="none"
                          stroke="#E9D5FF"
                          strokeOpacity={0.35}
                          strokeWidth={1}
                        />
                        <circle cx={x0} cy={yMid} r={2.3} fill="#FFE47A" />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Tier 4: Festive Piped Garland Swags + Golden Berries */}
              {g.tier === 4 && (
                <g pointerEvents="none">
                  {[-0.78, -0.52, -0.26, 0, 0.26, 0.52].map((u, si) => {
                    const u2 = u + 0.26;
                    const x1 = CAKE_CX + u * g.rx;
                    const x2 = CAKE_CX + u2 * g.rx;
                    const xm = (x1 + x2) * 0.5;
                    const c1 = Math.sqrt(Math.max(0, 1 - u * u)) * g.ry;
                    const c2 = Math.sqrt(Math.max(0, 1 - u2 * u2)) * g.ry;
                    const cm = Math.sqrt(Math.max(0, 1 - ((u + u2) * 0.5) ** 2)) * g.ry;
                    const yBase = g.centerY + 4;
                    return (
                      <g key={`swag4-${si}`}>
                        <path
                          d={`M ${x1} ${yBase + c1 * 0.6} Q ${xm} ${yBase + cm * 0.6 + 17} ${x2} ${yBase + c2 * 0.6}`}
                          fill="none"
                          stroke="#FFEBF1"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeOpacity={0.72}
                        />
                        <circle cx={x1} cy={yBase + c1 * 0.6} r={3.2} fill="#F6C915" />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Tier 5: Grand Imperial Festooned Gold Swags & Star Emblems */}
              {g.tier === 5 && (
                <g pointerEvents="none">
                  {[-0.84, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((u, si) => {
                    const u2 = u + 0.24;
                    const x1 = CAKE_CX + u * g.rx;
                    const x2 = CAKE_CX + u2 * g.rx;
                    const xm = (x1 + x2) * 0.5;
                    const c1 = Math.sqrt(Math.max(0, 1 - u * u)) * g.ry;
                    const c2 = Math.sqrt(Math.max(0, 1 - u2 * u2)) * g.ry;
                    const cm = Math.sqrt(Math.max(0, 1 - ((u + u2) * 0.5) ** 2)) * g.ry;
                    const yBase = g.centerY + 2;
                    return (
                      <g key={`swag5-${si}`}>
                        <path
                          d={`M ${x1} ${yBase + c1 * 0.65} Q ${xm} ${yBase + cm * 0.65 + 19} ${x2} ${yBase + c2 * 0.65}`}
                          fill="none"
                          stroke="#F6C915"
                          strokeWidth={2.2}
                          strokeLinecap="round"
                          strokeOpacity={0.85}
                        />
                        <circle cx={xm} cy={yBase + cm * 0.65 + 10} r={2.2} fill="#FFF4DA" />
                        <circle cx={x1} cy={yBase + c1 * 0.65} r={3.5} fill="#FFE47A" />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Festive Sugar Sprinkles */}
              <g pointerEvents="none">
                {sprinkles.map((sp, si) => (
                  <rect
                    key={`sp-${g.tier}-${si}`}
                    x={sp.x - 3.2}
                    y={sp.y - 1.3}
                    width={6.4}
                    height={2.6}
                    rx={1.3}
                    fill={sp.color}
                    fillOpacity={0.88}
                    transform={`rotate(${sp.angle}, ${sp.x}, ${sp.y})`}
                  />
                ))}
              </g>

              {/* Top Surface of Tier */}
              <ellipse
                cx={CAKE_CX}
                cy={g.topY}
                rx={g.rx}
                ry={g.ry}
                fill={`url(#gtTierTop-${g.tier})`}
                stroke={pal.rimStroke}
                strokeOpacity={0.45}
                strokeWidth={1}
              />

              {/* Cascading Glossy Frosting Drips over Rim */}
              <path
                d={icingPath}
                fill={`url(#gtTierIcing-${g.tier})`}
                stroke={pal.icingShadow}
                strokeWidth={0.8}
                strokeOpacity={0.55}
              />

              {/* Soft Top-Surface Frosting Glaze Ellipse */}
              <ellipse
                cx={CAKE_CX}
                cy={g.topY}
                rx={g.rx - 2}
                ry={g.ry - 1.2}
                fill={pal.icing}
                fillOpacity={0.94}
              />
              {/* Glossy Crescent Highlight on Frosting Top */}
              <ellipse
                cx={CAKE_CX - g.rx * 0.2}
                cy={g.topY - g.ry * 0.16}
                rx={g.rx * 0.45}
                ry={g.ry * 0.34}
                fill={pal.icingHighlight}
                fillOpacity={0.45}
                pointerEvents="none"
              />

              {/* Cast Shadow from Upper Tier resting on this tier's top frosting */}
              {upperTier && (
                <ellipse
                  cx={CAKE_CX}
                  cy={g.topY + 2}
                  rx={upperTier.rx + 6}
                  ry={upperTier.ry + 2.5}
                  fill="#19052B"
                  fillOpacity={0.28}
                  pointerEvents="none"
                />
              )}

              {/* Piped Buttercream / Progress Pearls along Bottom Seam */}
              <g pointerEvents="none">
                {basePearls.map((p, pi) => {
                  const isPearlSolved = pi < solvedPearls || isCompleted;
                  return (
                    <circle
                      key={`pearl-${g.tier}-${pi}`}
                      cx={p.x}
                      cy={p.y}
                      r={p.r}
                      fill={
                        isCompleted
                          ? '#F6C915'
                          : isPearlSolved
                            ? '#7CE0AD'
                            : pal.icingHighlight
                      }
                      stroke={isCompleted ? '#9A6B00' : pal.icingShadow}
                      strokeWidth={0.8}
                    />
                  );
                })}
              </g>

              {/* Center Medallion Stamp on the Front Face of the Tier */}
              <g pointerEvents="none">
                <rect
                  x={CAKE_CX - 28}
                  y={g.centerY + g.ry * 0.35 - 11}
                  width={56}
                  height={22}
                  rx={11}
                  fill={isCompleted ? '#F6C915' : '#19052B'}
                  fillOpacity={isCompleted ? 0.96 : 0.82}
                  stroke={isFocused || isCompleted ? '#FFE87C' : '#D4A437'}
                  strokeWidth={isFocused ? 1.8 : 1.1}
                />
                <text
                  x={CAKE_CX}
                  y={g.centerY + g.ry * 0.35 + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isCompleted ? '#1D062E' : '#F6C915'}
                  fontSize={11.5}
                  fontWeight={800}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {isCompleted ? `✓ ${cfg.segmentCount}` : `${cfg.segmentCount}`}
                </text>
              </g>

              {/* Right-Side Clean Typographic Callout + Leader Line */}
              <g pointerEvents="none">
                <line
                  x1={leaderStartX}
                  y1={labelY}
                  x2={leaderEndX}
                  y2={labelY}
                  stroke={isFocused || isRecommended ? '#F6C915' : '#D4A437'}
                  strokeOpacity={isFocused || isRecommended ? 0.9 : 0.42}
                  strokeWidth={isFocused ? 1.8 : 1.1}
                  strokeDasharray={isFocused ? undefined : '3 4'}
                />
                <circle
                  cx={leaderStartX}
                  cy={labelY}
                  r={isFocused ? 3.8 : 2.6}
                  fill={isCompleted ? '#7CE0AD' : isFocused || isRecommended ? '#F6C915' : '#D4A437'}
                />

                {/* Tier Name */}
                <text
                  x={labelX}
                  y={labelY - 7}
                  textAnchor="start"
                  dominantBaseline="central"
                  fill={
                    isFocused
                      ? darkMode
                        ? '#FFE87C'
                        : '#7A5100'
                      : darkMode
                        ? '#F5F1FA'
                        : '#2B0938'
                  }
                  fontSize={14}
                  fontWeight={700}
                  className="gt-font-display"
                >
                  {`T${g.tier} · ${cfg.name}`}
                </text>

                {/* Progress Sub-label (clean unboxed text) */}
                <text
                  x={labelX}
                  y={labelY + 11}
                  textAnchor="start"
                  dominantBaseline="central"
                  fill={
                    isCompleted
                      ? darkMode
                        ? '#7CE0AD'
                        : '#0D7A48'
                      : isFocused || isRecommended || isActive
                        ? darkMode
                          ? '#F6C915'
                          : '#9A6B00'
                        : darkMode
                          ? '#B8A2CE'
                          : '#6A4A80'
                  }
                  fontSize={11.5}
                  fontWeight={700}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {isCompleted
                    ? `Sealed · ${cfg.segmentCount}/${cfg.segmentCount}`
                    : solved > 0
                      ? `${solved}/${cfg.segmentCount} solved`
                      : isFocused
                        ? `Play · ${cfg.segmentCount} seg`
                        : `${cfg.segmentCount} segments`}
                </text>
              </g>
            </g>
          );
        })}

        {/* Celebratory Striped Birthday Candles Perched on Tier 1 */}
        {topTierGeom && (
          <g pointerEvents="none">
            {candlePositions.map((c, idx) => (
              <g key={`candle-${idx}`}>
                {/* Gold Candle Holder Cup */}
                <ellipse
                  cx={c.x}
                  cy={c.y + 1}
                  rx={6.5}
                  ry={2.8}
                  fill="#D4A437"
                  stroke="#8A5E0B"
                  strokeWidth={0.7}
                />
                {/* Candle Wax Body */}
                <rect
                  x={c.x - 4.2}
                  y={c.y - c.height}
                  width={8.4}
                  height={c.height}
                  rx={3}
                  fill="#FFFBF0"
                  stroke="#D6C2A3"
                  strokeWidth={0.7}
                />
                {/* Diagonal Festive Stripes */}
                {[0.22, 0.48, 0.74].map((ratio, si) => {
                  const sy = c.y - c.height * ratio;
                  return (
                    <line
                      key={`stripe-${si}`}
                      x1={c.x - 3.8}
                      y1={sy + 2}
                      x2={c.x + 3.8}
                      y2={sy - 3}
                      stroke={c.stripeColor}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                    />
                  );
                })}
                {/* Wick */}
                <line
                  x1={c.x}
                  y1={c.y - c.height}
                  x2={c.x}
                  y2={c.y - c.height - 6}
                  stroke="#2B0938"
                  strokeWidth={1.3}
                />
                {/* Warm Flickering Flame Halo & Teardrop */}
                <g
                  className="gt-animate-flame"
                  style={{
                    transformOrigin: `${c.x}px ${c.y - c.height - 8}px`,
                    animationDelay: `${c.delayMs}ms`,
                  }}
                >
                  <circle
                    cx={c.x}
                    cy={c.y - c.height - 14}
                    r={18}
                    fill="url(#gtFlameGlow)"
                  />
                  <path
                    d={`M ${c.x} ${c.y - c.height - 25} C ${c.x + 6.5} ${c.y - c.height - 15}, ${c.x + 5.5} ${c.y - c.height - 6}, ${c.x} ${c.y - c.height - 6} C ${c.x - 5.5} ${c.y - c.height - 6}, ${c.x - 6.5} ${c.y - c.height - 15}, ${c.x} ${c.y - c.height - 25} Z`}
                    fill="url(#gtFlameGrad)"
                  />
                </g>
              </g>
            ))}

            {/* Gentle Golden Celebration Stars Floating Above Completed Cake or Candles */}
            {[
              { x: CAKE_CX - 66, y: topTierGeom.topY - 46, s: 6.5, delay: '0ms' },
              { x: CAKE_CX + 68, y: topTierGeom.topY - 54, s: 5.5, delay: '500ms' },
              { x: CAKE_CX - 18, y: topTierGeom.topY - 82, s: 5, delay: '900ms' },
              { x: CAKE_CX + 34, y: topTierGeom.topY - 76, s: 6, delay: '250ms' },
            ].map((star, si) => (
              <path
                key={`spark-${si}`}
                d={`M ${star.x} ${star.y - star.s} L ${star.x + star.s * 0.28} ${star.y - star.s * 0.28} L ${star.x + star.s} ${star.y} L ${star.x + star.s * 0.28} ${star.y + star.s * 0.28} L ${star.x} ${star.y + star.s} L ${star.x - star.s * 0.28} ${star.y + star.s * 0.28} L ${star.x - star.s} ${star.y} L ${star.x - star.s * 0.28} ${star.y - star.s * 0.28} Z`}
                fill="#F6C915"
                fillOpacity={allCompleted ? 0.95 : 0.65}
                className="gt-animate-sparkle"
                style={{
                  transformOrigin: `${star.x}px ${star.y}px`,
                  animationDelay: star.delay,
                }}
              />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
};
