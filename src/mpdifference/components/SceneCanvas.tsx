import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { BonusFrogTarget, DailyPuzzle, DifferenceTarget } from '../types/game';
import { renderPuzzlePlate3D } from '../engine/3d/scene3dRenderer';
import { CartoonBackdrop } from './CartoonBackdrops';
import { renderCartoonProp } from './CartoonProps';

interface SceneCanvasProps {
  puzzle: DailyPuzzle;
  mode: 'original' | 'altered';
  foundIds: string[];
  foundBonusFrog?: boolean;
  hintDiffId: string | null;
  missFlash: { x: number; y: number; key: number } | null;
  loupeActive: boolean;
  hoverPos: { x: number; y: number; source: 'original' | 'altered' } | null;
  onHoverChange: (pos: { x: number; y: number; source: 'original' | 'altered' } | null) => void;
  onCanvasClick: (x: number, y: number, mode: 'original' | 'altered') => void;
  disabled?: boolean;
  compactHeader?: boolean;
}

const VIEW_W = 800;
const VIEW_H = 600;
const ZOOM_RADIUS = 72;
const ZOOM_SPAN = 88;

const PoisonDartFrog2D: React.FC<{ frog: BonusFrogTarget }> = ({ frog }) => {
  const colors =
    frog.morph === 'azureus'
      ? { body: '#2563EB', limb: '#1D4ED8', pad: '#38BDF8' }
      : frog.morph === 'bumblebee'
        ? { body: '#FACC15', limb: '#EAB308', pad: '#FEF08A' }
        : { body: '#EF4444', limb: '#2563EB', pad: '#60A5FA' };

  const s = frog.scale * 1.15;
  return (
    <g
      transform={`translate(${frog.x}, ${frog.y}) scale(${frog.facing * s}, ${s})`}
      pointerEvents="none"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="0" cy="14" rx="22" ry="6" fill="rgba(12, 8, 22, 0.3)" />
      {/* Tucked hind leg */}
      <ellipse cx="-10" cy="6" rx="11" ry="7" transform="rotate(-24 -10 6)" fill={colors.limb} stroke="#090D16" strokeWidth="2.4" />
      <ellipse cx="-2" cy="12" rx="7" ry="3.2" fill={colors.pad} stroke="#090D16" strokeWidth="1.8" />
      {/* Front foreleg */}
      <path d="M10 3 L14 13" stroke={colors.limb} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M10 3 L14 13" stroke="#090D16" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="15" cy="14" r="2.8" fill={colors.pad} stroke="#090D16" strokeWidth="1.4" />
      {/* Arched glossy poison dart frog torso & snout */}
      <path
        d="M-19 5 C-17 -10, -2 -14, 12 -8 C18 -5, 22 -1, 20 4 C16 8, 4 9, -8 9 C-15 9, -20 8, -19 5 Z"
        fill={colors.body}
        stroke="#090D16"
        strokeWidth="2.5"
      />
      {/* Aposematic black spots or bands */}
      {frog.morph === 'bumblebee' ? (
        <>
          <path d="M-11 -6 Q-9 1 -11 7" stroke="#090D16" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M-1 -10 Q1 -1 -1 7" stroke="#090D16" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M8 -8 Q10 -2 8 5" stroke="#090D16" strokeWidth="3.6" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="-9" cy="-2" r="3.4" fill="#090D16" />
          <circle cx="0" cy="-6" r="3.6" fill="#090D16" />
          <circle cx="7" cy="-3" r="2.6" fill="#090D16" />
          <circle cx="-3" cy="3" r="2.5" fill="#090D16" />
        </>
      )}
      {/* Glossy dark eye + specular highlight */}
      <circle cx="13" cy="-5" r="3.8" fill="#090D16" />
      <circle cx="14.2" cy="-6.2" r="1.3" fill="#FFFFFF" />
      {/* Wet-skin sheen */}
      <path d="M-6 -8 Q2 -11 8 -8" stroke="rgba(255,255,255,0.65)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </g>
  );
};

export const SceneCanvas: React.FC<SceneCanvasProps> = React.memo(({
  puzzle,
  mode,
  foundIds,
  foundBonusFrog = false,
  hintDiffId,
  missFlash,
  loupeActive,
  hoverPos,
  onHoverChange,
  onCanvasClick,
  disabled = false,
  compactHeader = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loupeDirtyRef = useRef<boolean>(false);
  const pendingHoverRef = useRef<{ x: number; y: number } | null>(null);
  const hoverRafRef = useRef<number>(0);
  const [localHover, setLocalHover] = useState(false);
  const [plate3D, setPlate3D] = useState<HTMLCanvasElement | null>(null);
  const [fallback2D, setFallback2D] = useState(false);

  const diffByPropId = useMemo(() => {
    const map = new Map<string, DifferenceTarget>();
    puzzle.differences.forEach((d) => map.set(d.propId, d));
    return map;
  }, [puzzle.differences]);

  useEffect(() => {
    return () => {
      if (hoverRafRef.current) {
        window.cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = 0;
      }
    };
  }, []);

  // Render (or fetch cached) Three.js sculpted 3D cartoon diorama plate
  useEffect(() => {
    const rendered = renderPuzzlePlate3D(puzzle, mode);
    if (rendered) {
      setPlate3D(rendered);
      setFallback2D(false);
    } else {
      setPlate3D(null);
      setFallback2D(true);
    }
  }, [puzzle, mode]);

  // Draw base 3D plate once when plate3D changes
  useEffect(() => {
    if (!plate3D || !displayCanvasRef.current) return;
    const dst = displayCanvasRef.current;
    if (dst.width !== plate3D.width || dst.height !== plate3D.height) {
      dst.width = plate3D.width;
      dst.height = plate3D.height;
    }
    const ctx = dst.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(plate3D, 0, 0, dst.width, dst.height);
    loupeDirtyRef.current = false;
  }, [plate3D]);

  // Only redraw on hover when the 2.4× optical loupe is active (or once when turning off to restore base plate)
  useEffect(() => {
    if (!plate3D || !displayCanvasRef.current) return;
    const needsLoupe = Boolean(loupeActive && hoverPos && !disabled);
    if (!needsLoupe && !loupeDirtyRef.current) return;

    const dst = displayCanvasRef.current;
    const ctx = dst.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(plate3D, 0, 0, dst.width, dst.height);

    if (needsLoupe && hoverPos) {
      const sx = dst.width / VIEW_W;
      const sy = dst.height / VIEW_H;
      const cx = hoverPos.x * sx;
      const cy = hoverPos.y * sy;
      const r = ZOOM_RADIUS * sx;

      const srcSpanW = ZOOM_SPAN * sx;
      const srcSpanH = ZOOM_SPAN * sy;
      const srcX = cx - srcSpanW / 2;
      const srcY = cy - srcSpanH / 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = puzzle.palette.skyTop;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Draw zoomed 2.4× crop from the high-res 3D render buffer
      ctx.drawImage(
        plate3D,
        srcX,
        srcY,
        srcSpanW,
        srcSpanH,
        cx - r,
        cy - r,
        r * 2,
        r * 2
      );
      ctx.restore();
      loupeDirtyRef.current = true;
    } else {
      loupeDirtyRef.current = false;
    }
  }, [plate3D, loupeActive, hoverPos, disabled, puzzle.palette.skyTop]);

  const toViewBoxCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;

    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return {
        x: Math.max(0, Math.min(VIEW_W, transformed.x)),
        y: Math.max(0, Math.min(VIEW_H, transformed.y)),
      };
    }

    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const renderedW = VIEW_W * scale;
    const renderedH = VIEW_H * scale;
    const offsetX = rect.left + (rect.width - renderedW) / 2;
    const offsetY = rect.top + (rect.height - renderedH) / 2;
    return {
      x: Math.max(0, Math.min(VIEW_W, (clientX - offsetX) / scale)),
      y: Math.max(0, Math.min(VIEW_H, (clientY - offsetY) / scale)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    if (loupeActive) {
      const coords = toViewBoxCoords(e.clientX, e.clientY);
      if (coords) {
        setLocalHover(true);
        onHoverChange({ ...coords, source: mode });
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const coords = toViewBoxCoords(e.clientX, e.clientY);
    if (!coords) return;
    pendingHoverRef.current = coords;
    if (!hoverRafRef.current) {
      hoverRafRef.current = window.requestAnimationFrame(() => {
        hoverRafRef.current = 0;
        const next = pendingHoverRef.current;
        if (!next) return;
        setLocalHover((prev) => (prev ? prev : true));
        onHoverChange({ ...next, source: mode });
      });
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' && loupeActive) return;
    pendingHoverRef.current = null;
    if (hoverRafRef.current) {
      window.cancelAnimationFrame(hoverRafRef.current);
      hoverRafRef.current = 0;
    }
    setLocalHover(false);
    if (!hoverPos || hoverPos.source === mode) {
      onHoverChange(null);
    }
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (disabled) return;
    const coords = toViewBoxCoords(e.clientX, e.clientY);
    if (coords) {
      onCanvasClick(coords.x, coords.y, mode);
    }
  };

  const uidSuffix = `${puzzle.date}-${mode}${compactHeader ? '-prev' : ''}`;
  const hintDiff = hintDiffId ? puzzle.differences.find((d) => d.id === hintDiffId) : null;
  const using3D = Boolean(plate3D && !fallback2D);

  const fallback2DContent = (
    <>
      <CartoonBackdrop theme={puzzle.theme} palette={puzzle.palette} uidSuffix={uidSuffix} />
      {puzzle.props.map((prop) =>
        renderCartoonProp(prop, puzzle.palette, diffByPropId.get(prop.id), mode === 'altered')
      )}
      {puzzle.bonusFrog && <PoisonDartFrog2D frog={puzzle.bonusFrog} />}
    </>
  );

  return (
    <div className="relative w-full lg:h-full flex flex-col items-center justify-center min-h-0">
      <div className="w-full lg:max-h-full aspect-[4/3] flex flex-col">
        {/* Framed 4:3 print surface in Royal Purple & Metallic Gold */}
        <div className="relative flex-1 min-h-0 flex items-center justify-center rounded-lg sm:rounded-xl overflow-hidden bg-white dark:bg-[#230733] p-0.5 sm:p-1.5 shadow-md sm:shadow-lg border sm:border-2 border-[#4a1259]/30 dark:border-[#D4A437]/50">
          <div className="relative w-full max-h-full aspect-[4/3] rounded-md sm:rounded-lg overflow-hidden">
            {/* Sculpted Three.js 3D Cartoon Diorama Layer */}
            {using3D && (
              <canvas
                ref={displayCanvasRef}
                className="w-full h-full block select-none pointer-events-none"
                aria-hidden="true"
              />
            )}

            {/* Pinpoint 800×600 Interactive Overlay (+ automatic 2D fallback if WebGL unavailable) */}
            <svg
              ref={svgRef}
              viewBox="0 0 800 600"
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              onClick={handleClick}
              className={`absolute inset-0 w-full h-full select-none block ${
                loupeActive ? 'touch-none' : 'touch-manipulation'
              } ${
                disabled ? 'cursor-default' : loupeActive ? 'cursor-none' : 'cursor-crosshair'
              }`}
              role="img"
              aria-label={`${mode === 'original' ? 'Original' : 'Altered'} 3D cartoon diorama`}
            >
              {!using3D && fallback2DContent}

              {/* Crisp comic-book ink inner panel frame */}
              <rect
                x="3"
                y="3"
                width="794"
                height="594"
                rx="10"
                fill="none"
                stroke={puzzle.palette.ink}
                strokeWidth="5"
                opacity="0.88"
                pointerEvents="none"
              />

              {/* Found difference markers centered on the exact prop location on this plate */}
              {puzzle.differences.map((diff) => {
                if (!foundIds.includes(diff.id)) return null;
                const cx = mode === 'original' ? diff.origX : diff.altX;
                const cy = mode === 'original' ? diff.origY : diff.altY;
                const r = Math.max(26, Math.min(54, diff.hitRadius * 0.74));
                return (
                  <g key={diff.id} transform={`translate(${cx}, ${cy})`} pointerEvents="none">
                    <circle
                      cx="0"
                      cy="0"
                      r={r}
                      fill="rgba(16, 185, 129, 0.2)"
                      stroke="#10B981"
                      strokeWidth="4"
                      className="animate-spot-ring"
                    />
                    <circle
                      cx={r * 0.72}
                      cy={-r * 0.72}
                      r="11"
                      fill="#10B981"
                      stroke="#1D0830"
                      strokeWidth="2.2"
                    />
                    <path
                      d={`M${r * 0.72 - 4} ${-r * 0.72} l3 3 l5 -6`}
                      fill="none"
                      stroke="#1D0830"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}

              {/* Spotted hidden Poison Dart Frog bonus ring */}
              {foundBonusFrog && puzzle.bonusFrog && (
                <g
                  transform={`translate(${puzzle.bonusFrog.x}, ${puzzle.bonusFrog.y})`}
                  pointerEvents="none"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="26"
                    fill="rgba(34, 211, 238, 0.2)"
                    stroke="#22D3EE"
                    strokeWidth="3.8"
                    className="animate-spot-ring"
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r="30"
                    fill="none"
                    stroke="#F6C915"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                  <rect
                    x="-22"
                    y="-38"
                    width="44"
                    height="16"
                    rx="8"
                    fill="#0E7490"
                    stroke="#F6C915"
                    strokeWidth="1.8"
                  />
                  <text
                    x="0"
                    y="-27"
                    textAnchor="middle"
                    fill="#FEF08A"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    +350
                  </text>
                </g>
              )}

              {/* Hint pulse marker */}
              {hintDiff && !foundIds.includes(hintDiff.id) && (
                <g
                  transform={`translate(${mode === 'original' ? hintDiff.origX : hintDiff.altX}, ${
                    mode === 'original' ? hintDiff.origY : hintDiff.altY
                  })`}
                  pointerEvents="none"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r={Math.max(38, hintDiff.hitRadius)}
                    fill="rgba(246, 201, 21, 0.18)"
                    stroke="#F6C915"
                    strokeWidth="4"
                    strokeDasharray="8 6"
                    className="animate-hint-pulse"
                  />
                </g>
              )}

              {/* Miss flash marker */}
              {missFlash && (
                <g
                  key={missFlash.key}
                  transform={`translate(${missFlash.x}, ${missFlash.y})`}
                  pointerEvents="none"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="22"
                    fill="rgba(239, 68, 68, 0.22)"
                    stroke="#EF4444"
                    strokeWidth="3.2"
                    className="animate-miss-flash"
                  />
                  <path
                    d="M-7 -7 L7 7 M7 -7 L-7 7"
                    stroke="#EF4444"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    className="animate-miss-flash"
                  />
                </g>
              )}

              {/* Mirrored tracking bubble on opposite plate */}
              {!loupeActive && hoverPos && hoverPos.source !== mode && !disabled && (
                <g transform={`translate(${hoverPos.x}, ${hoverPos.y})`} pointerEvents="none">
                  <circle
                    cx="0"
                    cy="0"
                    r="24"
                    fill="none"
                    stroke="#2B0938"
                    strokeWidth="4.5"
                    opacity="0.45"
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r="24"
                    fill="rgba(246, 201, 21, 0.16)"
                    stroke="#F6C915"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M-14 -12 A18 18 0 0 1 10 -16"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r="2.8"
                    fill="#F6C915"
                    stroke="#2B0938"
                    strokeWidth="1.2"
                  />
                </g>
              )}

              {/* Synchronized Gold Optical Loupe Magnifier */}
              {loupeActive && hoverPos && !disabled && (
                <g pointerEvents="none">
                  {!using3D && (
                    <>
                      <defs>
                        <clipPath id={`loupe-clip-${uidSuffix}`}>
                          <circle cx={hoverPos.x} cy={hoverPos.y} r={ZOOM_RADIUS} />
                        </clipPath>
                      </defs>
                      <g clipPath={`url(#loupe-clip-${uidSuffix})`}>
                        <rect
                          x={hoverPos.x - ZOOM_RADIUS}
                          y={hoverPos.y - ZOOM_RADIUS}
                          width={ZOOM_RADIUS * 2}
                          height={ZOOM_RADIUS * 2}
                          fill={puzzle.palette.skyTop}
                        />
                        <svg
                          x={hoverPos.x - ZOOM_RADIUS}
                          y={hoverPos.y - ZOOM_RADIUS}
                          width={ZOOM_RADIUS * 2}
                          height={ZOOM_RADIUS * 2}
                          viewBox={`${hoverPos.x - ZOOM_SPAN / 2} ${
                            hoverPos.y - ZOOM_SPAN / 2
                          } ${ZOOM_SPAN} ${ZOOM_SPAN}`}
                        >
                          <CartoonBackdrop
                            theme={puzzle.theme}
                            palette={puzzle.palette}
                            uidSuffix={`loupe-${uidSuffix}`}
                          />
                          {puzzle.props.map((prop) =>
                            renderCartoonProp(
                              prop,
                              puzzle.palette,
                              diffByPropId.get(prop.id),
                              mode === 'altered'
                            )
                          )}
                          {puzzle.bonusFrog && <PoisonDartFrog2D frog={puzzle.bonusFrog} />}
                        </svg>
                      </g>
                    </>
                  )}
                  <circle
                    cx={hoverPos.x}
                    cy={hoverPos.y}
                    r={ZOOM_RADIUS}
                    fill="none"
                    stroke="#F6C915"
                    strokeWidth="4.8"
                  />
                  <circle
                    cx={hoverPos.x}
                    cy={hoverPos.y}
                    r={ZOOM_RADIUS + 3}
                    fill="none"
                    stroke="#2B0938"
                    strokeWidth="2"
                  />
                  {localHover && (
                    <path
                      d={`M${hoverPos.x - 8} ${hoverPos.y} H${hoverPos.x + 8} M${hoverPos.x} ${
                        hoverPos.y - 8
                      } V${hoverPos.y + 8}`}
                      stroke="#F6C915"
                      strokeWidth="1.5"
                      opacity="0.85"
                    />
                  )}
                </g>
              )}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
});
