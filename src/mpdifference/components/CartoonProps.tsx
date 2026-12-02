import React from 'react';
import type { DifferenceTarget, SceneProp, ThemePalette } from '../types/game';
import {
  CHARACTER_AND_NATURE_KINDS,
  MicroLadybug,
  MicroSparkle,
  renderCharacterOrNatureProp,
  type ResolvedPropVisuals,
} from './CartoonCharacters';

export function renderCartoonProp(
  prop: SceneProp,
  palette: ThemePalette,
  diff: DifferenceTarget | undefined,
  isAltered: boolean
): React.ReactNode {
  if (isAltered && diff?.mutation === 'missing') {
    return null;
  }
  if (!isAltered && diff?.mutation === 'added') {
    return null;
  }

  const isMutatedHere = isAltered && Boolean(diff);
  const useAltColors = isMutatedHere && diff?.mutation === 'color_shift';
  const c1 = useAltColors && diff?.altColor ? diff.altColor : prop.primaryColor;
  const c2 = useAltColors && diff?.altAccent ? diff.altAccent : prop.secondaryColor;
  const accent = prop.accentColor;
  const ink = palette.ink;
  const variant =
    isMutatedHere && diff?.mutation === 'pattern_swap' && diff.altVariant !== undefined
      ? diff.altVariant
      : prop.variant;

  const exprAlt = isMutatedHere && diff?.mutation === 'expression_swap';
  const accAlt = isMutatedHere && diff?.mutation === 'accessory_swap';
  const detailMissing = isMutatedHere && diff?.mutation === 'detail_missing';
  const detailAdded = isMutatedHere && diff?.mutation === 'detail_added';
  const poseAlt = isMutatedHere && diff?.mutation === 'clock_or_pose';

  const isFlipped = (prop.flipped ? -1 : 1) * (isMutatedHere && diff?.mutation === 'flip' ? -1 : 1);
  const dx = isMutatedHere && diff?.mutation === 'position_shift' ? (diff.altDx ?? 28) : 0;
  const dy = isMutatedHere && diff?.mutation === 'position_shift' ? (diff.altDy ?? -22) : 0;

  const transform = `translate(${prop.x + dx}, ${prop.y + dy}) rotate(${prop.rotation}) scale(${
    prop.scale * isFlipped
  }, ${prop.scale})`;

  const resolved: ResolvedPropVisuals = {
    c1,
    c2,
    accent,
    ink,
    palette,
    variant,
    exprAlt,
    accAlt,
    detailMissing,
    detailAdded,
    poseAlt,
  };

  let shape: React.ReactNode = null;

  if (CHARACTER_AND_NATURE_KINDS.has(prop.kind)) {
    shape = renderCharacterOrNatureProp(prop.kind, resolved);
  } else {
    shape = renderWorldProp(prop.kind, resolved);
  }

  return (
    <g
      key={prop.id}
      transform={transform}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shape}
    </g>
  );
}

function renderWorldProp(kind: SceneProp['kind'], v: ResolvedPropVisuals): React.ReactNode {
  const { c1, c2, accent, ink, palette, variant, exprAlt, accAlt, detailMissing, detailAdded, poseAlt } = v;

  switch (kind) {
    /* =====================================================================
       SKY & AIR CARTOON PROPS
    ===================================================================== */
    case 'sunDisc':
      return (
        <g>
          {/* Chunky cartoon sunbeams */}
          {!detailMissing &&
            [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <polygon
                key={deg}
                points={variant === 1 ? '-5,-34 5,-34 0,-46' : '-4,-33 4,-33 0,-43'}
                fill={variant === 2 ? c2 : c1}
                stroke={ink}
                strokeWidth="2"
                transform={`rotate(${deg + (poseAlt ? 22 : 0)})`}
              />
            ))}
          {/* Outer sun disc */}
          <circle cx="0" cy="0" r="28" fill={c1} stroke={ink} strokeWidth="2.8" />
          <circle cx="0" cy="0" r="21" fill="#FEF08A" opacity="0.65" />
          <path d="M-16 -12 A18 18 0 0 1 8 -18" fill="none" stroke="#FFFFFF" strokeWidth="3.2" opacity="0.7" />
          {/* Cute cartoon face on the sun! */}
          {accAlt ? (
            /* Cool cartoon sunglasses! */
            <g>
              <rect x="-15" y="-9" width="13" height="9" rx="3" fill="#1E293B" stroke={ink} strokeWidth="2" />
              <rect x="2" y="-9" width="13" height="9" rx="3" fill="#1E293B" stroke={ink} strokeWidth="2" />
              <line x1="-2" y1="-5" x2="2" y2="-5" stroke={ink} strokeWidth="2.4" />
              <path d="M-7 8 Q0 14 7 8" fill="none" stroke={ink} strokeWidth="2.4" />
            </g>
          ) : exprAlt ? (
            <>
              <circle cx="-8" cy="-5" r="3" fill={ink} />
              <path d="M4 -5 Q8 -9 12 -5" fill="none" stroke={ink} strokeWidth="2.5" />
              <circle cx="0" cy="8" r="3.6" fill="#EF4444" stroke={ink} strokeWidth="1.6" />
            </>
          ) : (
            <>
              <circle cx="-8" cy="-5" r="3" fill={ink} />
              <circle cx="8" cy="-5" r="3" fill={ink} />
              <circle cx="-13" cy="2" r="3.2" fill="#FB7185" opacity="0.65" />
              <circle cx="13" cy="2" r="3.2" fill="#FB7185" opacity="0.65" />
              <path d="M-8 6 Q0 14 8 6" fill="none" stroke={ink} strokeWidth="2.4" />
            </>
          )}
          {detailAdded && <MicroSparkle x={26} y={-24} color="#FFFFFF" ink={ink} />}
        </g>
      );

    case 'crescentMoon':
      return (
        <g>
          <path
            d="M14 -28 A28 28 0 1 0 28 16 A21 21 0 1 1 14 -28 Z"
            fill={c1}
            stroke={ink}
            strokeWidth="2.8"
          />
          {/* Sleepy cartoon moon face */}
          {exprAlt ? (
            <>
              <circle cx="-7" cy="-3" r="3" fill={ink} />
              <circle cx="-5" cy="8" r="3" fill={ink} />
            </>
          ) : (
            <>
              <path d="M-13 -4 Q-8 0 -4 -4" fill="none" stroke={ink} strokeWidth="2.3" />
              <path d="M-10 8 Q-4 13 2 9" fill="none" stroke={ink} strokeWidth="2.2" />
            </>
          )}
          {/* Hanging star charm (detailMissing hides star) */}
          {!detailMissing && (
            <g transform={poseAlt ? 'translate(18, 4)' : 'translate(18, -10)'}>
              <line x1="0" y1="-12" x2="0" y2="-4" stroke={ink} strokeWidth="1.8" />
              <path
                d="M0 -8 L2.2 -2 L8 -2 L3.4 1.6 L5.2 7.5 L0 4 L-5.2 7.5 L-3.4 1.6 L-8 -2 L-2.2 -2 Z"
                fill={c2}
                stroke={ink}
                strokeWidth="1.6"
              />
            </g>
          )}
          {/* Sleepy nightcap accessory */}
          {accAlt && (
            <g transform="translate(-8, -26) rotate(-25)">
              <path d="M-12 6 C-8 -12 8 -14 14 4 Z" fill={palette.popAccent} stroke={ink} strokeWidth="2.2" />
              <circle cx="14" cy="-6" r="4.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
            </g>
          )}
          {detailAdded && (
            <text x="16" y="-20" fontSize="11" fontWeight="900" fill="#FEF08A" stroke={ink} strokeWidth="0.6">
              Z
            </text>
          )}
        </g>
      );

    case 'cloudCluster':
      return (
        <g>
          {/* Puffy double-toned cartoon cloud */}
          <path
            d="M-38 14 H38 C48 14 55 6 55 -3 C55 -12 47 -19 38 -19 C35 -31 24 -38 12 -38 C2 -38 -6 -31 -10 -22 C-15 -26 -21 -28 -27 -27 C-38 -25 -45 -16 -45 -5 C-51 -2 -54 3 -53 8 C-52 12 -46 14 -38 14 Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.8"
          />
          {/* Soft cel-shaded lower rim */}
          <path d="M-36 9 H36 C42 9 47 5 48 0" fill="none" stroke={c2} strokeWidth="5" opacity="0.45" />
          {/* Cute tiny cloud face on variant 1 or exprAlt */}
          {exprAlt && (
            <g>
              <circle cx="-10" cy="-6" r="2.5" fill={ink} />
              <circle cx="8" cy="-6" r="2.5" fill={ink} />
              <path d="M-5 1 Q-1 5 3 1" fill="none" stroke={ink} strokeWidth="2" />
              <circle cx="-16" cy="-1" r="3" fill="#FDA4AF" opacity="0.7" />
              <circle cx="14" cy="-1" r="3" fill="#FDA4AF" opacity="0.7" />
            </g>
          )}
          {/* Raindrops on variant 2 (detailMissing hides drops) */}
          {variant === 2 && !detailMissing && (
            <g fill="#38BDF8" stroke={ink} strokeWidth="1.6">
              <path d="M-18 20 Q-22 28 -18 30 Q-14 28 -18 20 Z" />
              <path d="M0 22 Q-4 30 0 32 Q4 30 0 22 Z" />
              <path d="M18 20 Q14 28 18 30 Q22 28 18 20 Z" />
            </g>
          )}
          {/* Mini peeking rainbow on detailAdded */}
          {detailAdded && (
            <g>
              <path d="M-24 -22 A24 22 0 0 1 16 -34" fill="none" stroke="#EF4444" strokeWidth="4" />
              <path d="M-20 -20 A20 18 0 0 1 14 -30" fill="none" stroke="#FACC15" strokeWidth="3.5" />
              <path d="M-16 -18 A16 14 0 0 1 12 -26" fill="none" stroke="#38BDF8" strokeWidth="3" />
            </g>
          )}
        </g>
      );

    case 'birdFlock':
      return (
        <g>
          {/* Expressive cartoon flying swallows */}
          <g transform="translate(-16, -4)">
            <path d="M-14 0 Q-6 -12 0 -2 Q6 -12 14 0" fill="none" stroke={ink} strokeWidth="3.2" />
            <circle cx="0" cy="-2" r="3" fill={c1} stroke={ink} strokeWidth="1.4" />
          </g>
          <g transform="translate(18, -14)">
            <path d="M-12 0 Q-5 -10 0 -2 Q5 -10 12 0" fill="none" stroke={ink} strokeWidth="3" />
            <circle cx="0" cy="-2" r="2.6" fill={c2} stroke={ink} strokeWidth="1.4" />
          </g>
          {!detailMissing && (
            <g transform={poseAlt ? 'translate(-22, -20)' : 'translate(4, 12)'}>
              <path d="M-11 0 Q-5 -9 0 -2 Q5 -9 11 0" fill="none" stroke={ink} strokeWidth="2.8" />
              <circle cx="0" cy="-2" r="2.5" fill={c1} stroke={ink} strokeWidth="1.3" />
            </g>
          )}
          {detailAdded && (
            <g transform="translate(26, 8)">
              <path d="M-9 0 Q-4 -8 0 -1 Q4 -8 9 0" fill="none" stroke={ink} strokeWidth="2.6" />
              <circle cx="0" cy="-1" r="2.2" fill={palette.popAccent} stroke={ink} strokeWidth="1.2" />
            </g>
          )}
        </g>
      );

    case 'hotAirBalloon':
      return (
        <g>
          {/* Balloon envelope */}
          <path
            d="M0 -44 C26 -44 38 -22 32 4 C26 20 12 26 8 30 H-8 C-12 26 -26 20 -32 4 C-38 -22 -26 -44 0 -44 Z"
            fill={c1}
            stroke={ink}
            strokeWidth="2.8"
          />
          {/* Pattern swaps: vertical ribs / zigzag band / polka dots */}
          {variant === 0 && (
            <path d="M-15 -41 Q-4 -10 -6 29 M15 -41 Q4 -10 6 29" fill="none" stroke={c2} strokeWidth="6.5" />
          )}
          {variant === 1 && (
            <path d="M-32 -8 L-20 -18 L-8 -8 L4 -18 L16 -8 L28 -18 L33 -11" fill="none" stroke={c2} strokeWidth="6" />
          )}
          {variant === 2 && (
            <g fill={c2} stroke={ink} strokeWidth="1.5">
              <circle cx="-14" cy="-14" r="6" />
              <circle cx="14" cy="-14" r="6" />
              <circle cx="0" cy="-28" r="6" />
              <circle cx="0" cy="0" r="5" />
            </g>
          )}
          {/* Glossy cartoon shine */}
          <path d="M-22 -22 C-24 -32 -14 -38 -6 -38" fill="none" stroke="#FFFFFF" strokeWidth="3.5" opacity="0.65" />
          {/* Ropes & Wicker Basket */}
          <line x1="-7" y1="30" x2="-6" y2="40" stroke={ink} strokeWidth="2.2" />
          <line x1="7" y1="30" x2="6" y2="40" stroke={ink} strokeWidth="2.2" />
          <rect x="-11" y="40" width="22" height="14" rx="3" fill={accent} stroke={ink} strokeWidth="2.4" />
          <line x1="-11" y1="47" x2="11" y2="47" stroke={ink} strokeWidth="1.6" />
          {/* Sandbags (detailMissing hides sandbags) */}
          {!detailMissing && (
            <>
              <circle cx="-13" cy="48" r="3.5" fill="#D97706" stroke={ink} strokeWidth="1.5" />
              <circle cx="13" cy="48" r="3.5" fill="#D97706" stroke={ink} strokeWidth="1.5" />
            </>
          )}
          {/* Tiny pennant on top (detailAdded) */}
          {detailAdded && (
            <g transform="translate(0, -44)">
              <line x1="0" y1="0" x2="0" y2="-13" stroke={ink} strokeWidth="2.2" />
              <polygon points="0,-13 14,-9 0,-5" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
            </g>
          )}
        </g>
      );

    case 'kite':
      return (
        <g>
          {/* Curvy tail string */}
          <path
            d={poseAlt ? 'M0 24 Q-20 38 -8 54 Q4 64 -10 74' : 'M0 24 Q20 38 8 54 Q-4 64 10 74'}
            fill="none"
            stroke={ink}
            strokeWidth="2.2"
          />
          {/* Tail bows (detailMissing hides bows) */}
          {!detailMissing && (
            <g transform={poseAlt ? 'translate(-12, 44)' : 'translate(12, 44)'}>
              <polygon points="-7,-4 0,0 -7,4" fill={c2} stroke={ink} strokeWidth="1.5" />
              <polygon points="7,-4 0,0 7,4" fill={c2} stroke={ink} strokeWidth="1.5" />
            </g>
          )}
          {/* Diamond Kite Body */}
          <polygon points="0,-32 24,-2 0,24 -24,-2" fill={c1} stroke={ink} strokeWidth="2.8" />
          <polygon points="0,-32 24,-2 0,-2" fill={c2} stroke={ink} strokeWidth="2" />
          <polygon points="0,24 -24,-2 0,-2" fill={variant === 1 ? palette.popAccent : c2} stroke={ink} strokeWidth="2" />
          <line x1="0" y1="-32" x2="0" y2="24" stroke={ink} strokeWidth="2" />
          <line x1="-24" y1="-2" x2="24" y2="-2" stroke={ink} strokeWidth="2" />
          {exprAlt && (
            <g>
              <circle cx="-6" cy="-7" r="2.2" fill={ink} />
              <circle cx="6" cy="-7" r="2.2" fill={ink} />
              <path d="M-5 3 Q0 8 5 3" fill="none" stroke={ink} strokeWidth="2" />
            </g>
          )}
          {detailAdded && <MicroSparkle x={20} y={-22} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'biplane':
      return (
        <g>
          {/* Trailing banner or smoke puff (detailMissing hides smoke) */}
          {!detailMissing && (
            <g fill="#FFFFFF" stroke={ink} strokeWidth="1.8">
              <circle cx="-42" cy="-2" r="7" />
              <circle cx="-54" cy="-6" r="5" />
            </g>
          )}
          {/* Fuselage */}
          <path d="M-30 -2 L18 -10 C28 -10 34 -4 34 2 C34 8 28 12 16 12 L-28 6 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Tail fin */}
          <polygon points="-28,-2 -34,-18 -20,-16 -16,-4" fill={c2} stroke={ink} strokeWidth="2.4" />
          {/* Upper & Lower Biplane Wings */}
          <rect x="-10" y="-22" width="32" height="8" rx="4" fill={c2} stroke={ink} strokeWidth="2.4" />
          <rect x="-6" y="8" width="26" height="7" rx="3.5" fill={c2} stroke={ink} strokeWidth="2.4" />
          <line x1="0" y1="-14" x2="0" y2="8" stroke={ink} strokeWidth="2.2" />
          <line x1="14" y1="-14" x2="14" y2="8" stroke={ink} strokeWidth="2.2" />
          {/* Propeller (poseAlt tilts propeller angle) */}
          <ellipse
            cx="36"
            cy="2"
            rx="3.5"
            ry={poseAlt ? 14 : 9}
            fill="#FEF08A"
            stroke={ink}
            strokeWidth="2"
          />
          <circle cx="34" cy="2" r="4" fill={accent} stroke={ink} strokeWidth="2" />
          {/* Pilot goggles */}
          <circle cx="-2" cy="-10" r="5" fill="#FDE68A" stroke={ink} strokeWidth="2" />
          {variant === 1 && <circle cx="14" cy="2" r="4.5" fill="#FEF08A" stroke={ink} strokeWidth="1.5" />}
          {detailAdded && (
            <polygon points="-38,-10 -60,-18 -60,-2" fill={palette.popAccent} stroke={ink} strokeWidth="1.8" />
          )}
        </g>
      );

    case 'buntingBanner':
      return (
        <g>
          <path d="M-48 -14 Q0 8 48 -14" fill="none" stroke={ink} strokeWidth="2.6" />
          {[-34, -17, 0, 17, 34].map((fx, i) => {
            const fy = -11 + (1 - Math.abs(fx) / 48) * 11;
            const cols = [c1, c2, accent, palette.popAccent, '#FDE047'];
            if (detailMissing && i === 2) return null;
            return (
              <polygon
                key={fx}
                points={`${fx - 9},${fy} ${fx + 9},${fy} ${fx},${fy + (variant === 1 ? 24 : 18)}`}
                fill={cols[(i + variant) % cols.length]}
                stroke={ink}
                strokeWidth="2"
              />
            );
          })}
          {detailAdded && <MicroSparkle x={0} y={-14} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'rainbowArc':
      return (
        <g>
          <path d="M-42 14 A42 36 0 0 1 42 14" fill="none" stroke={ink} strokeWidth="22" />
          <path d="M-42 14 A42 36 0 0 1 42 14" fill="none" stroke={c1} strokeWidth="17" />
          <path d="M-34 14 A34 28 0 0 1 34 14" fill="none" stroke="#FACC15" strokeWidth="10" />
          <path d="M-26 14 A26 20 0 0 1 26 14" fill="none" stroke={c2} strokeWidth="6" />
          {/* Fluffy end clouds */}
          <g fill="#FFFFFF" stroke={ink} strokeWidth="2.2">
            <circle cx="-40" cy="14" r="10" />
            <circle cx="-28" cy="16" r="8" />
            <circle cx="40" cy="14" r="10" />
            <circle cx="28" cy="16" r="8" />
          </g>
          {!detailMissing && <MicroSparkle x={0} y={-28} color="#FEF08A" ink={ink} />}
          {detailAdded && <MicroSparkle x={-26} y={-18} color="#FFFFFF" ink={ink} />}
        </g>
      );

    case 'hangingLantern':
      return (
        <g>
          <line x1="0" y1="-48" x2="0" y2="-22" stroke={ink} strokeWidth="2.8" />
          <path d="M-14 -22 L14 -22 L18 -13 L-18 -13 Z" fill={accent} stroke={ink} strokeWidth="2.4" />
          {/* Warm glow halo (detailMissing turns lantern off!) */}
          {!detailMissing && <circle cx="0" cy="2" r="24" fill="#FEF08A" opacity="0.28" />}
          <rect
            x="-15"
            y="-13"
            width="30"
            height="32"
            rx={variant === 1 ? 13 : 4}
            fill={detailMissing ? '#94A3B8' : c1}
            stroke={ink}
            strokeWidth="2.6"
          />
          <rect x="-8" y="-6" width="16" height="18" rx="3" fill={detailMissing ? '#CBD5E1' : '#FEF08A'} stroke={ink} strokeWidth="1.6" />
          {variant === 2 && <path d="M-14 -12 L14 18 M14 -12 L-14 18" stroke={ink} strokeWidth="2" />}
          <path d="M-11 19 L11 19 L7 27 L-7 27 Z" fill={accent} stroke={ink} strokeWidth="2.4" />
          {/* Tassel (poseAlt swings tassel sideways) */}
          <path d={poseAlt ? 'M0 27 Q10 34 12 40' : 'M0 27 V40'} fill="none" stroke={c2} strokeWidth="3.5" />
          {detailAdded && <MicroSparkle x={18} y={-10} color="#FEF08A" ink={ink} />}
        </g>
      );

    /* =====================================================================
       ARCHITECTURE & LANDMARKS
    ===================================================================== */
    case 'weathervane':
      return (
        <g>
          <line x1="0" y1="-34" x2="0" y2="30" stroke={ink} strokeWidth="4" />
          <line x1="-22" y1="12" x2="22" y2="12" stroke={ink} strokeWidth="3" />
          <circle cx="0" cy="12" r="4.5" fill={accent} stroke={ink} strokeWidth="2" />
          {/* Arrow rotated on poseAlt */}
          <g transform={poseAlt ? 'rotate(-16 0 -16)' : ''}>
            <line x1="-28" y1="-16" x2="26" y2="-16" stroke={ink} strokeWidth="4.2" />
            <polygon points="28,-16 14,-25 14,-7" fill={c1} stroke={ink} strokeWidth="2.2" />
            <polygon
              points={variant === 1 ? '-32,-26 -16,-16 -32,-6' : '-28,-24 -14,-16 -28,-8'}
              fill={c2}
              stroke={ink}
              strokeWidth="2.2"
            />
          </g>
          {/* Rooster silhouette on top (detailMissing hides rooster) */}
          {!detailMissing && (
            <path
              d="M-6 -18 C-10 -28 0 -34 8 -26 C12 -30 14 -24 10 -18 Z"
              fill={accent}
              stroke={ink}
              strokeWidth="2"
            />
          )}
          {detailAdded && <MicroSparkle x={20} y={-28} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'archWindow':
      return (
        <g>
          {/* Outer arched cartoon frame */}
          <path
            d="M-34 42 V-10 C-34 -34 -16 -48 0 -48 C16 -48 34 -34 34 -10 V42 Z"
            fill={c1}
            stroke={ink}
            strokeWidth="2.8"
          />
          <path
            d="M-26 36 V-8 C-26 -26 -12 -38 0 -38 C12 -38 26 -26 26 -8 V36 Z"
            fill={c2}
            stroke={ink}
            strokeWidth="2.2"
          />
          {/* Glossy glass reflection */}
          <line x1="-18" y1="-16" x2="-6" y2="-28" stroke="#FFFFFF" strokeWidth="3.5" opacity="0.7" />
          <line x1="-16" y1="22" x2="10" y2="-4" stroke="#FFFFFF" strokeWidth="3" opacity="0.45" />
          {/* Curtains (detailMissing hides curtains) */}
          {!detailMissing && (
            <>
              <path d="M-26 -10 Q-12 6 -26 28 Z" fill={palette.popAccent} stroke={ink} strokeWidth="1.8" />
              <path d="M26 -10 Q12 6 26 28 Z" fill={palette.popAccent} stroke={ink} strokeWidth="1.8" />
            </>
          )}
          {/* Mullions */}
          <line x1="0" y1="-38" x2="0" y2="36" stroke={ink} strokeWidth="2.4" />
          <line x1="-26" y1="6" x2="26" y2="6" stroke={ink} strokeWidth="2.4" />
          {variant === 1 && <circle cx="0" cy="-19" r="8" fill="#FEF08A" stroke={ink} strokeWidth="2" />}
          {/* Window sill */}
          <rect x="-38" y="38" width="76" height="10" rx="3" fill={accent} stroke={ink} strokeWidth="2.4" />
          {detailAdded && (
            <g transform="translate(0, 32)">
              <circle cx="-12" cy="0" r="5" fill="#F472B6" stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="-2" r="5.5" fill="#FACC15" stroke={ink} strokeWidth="1.6" />
              <circle cx="12" cy="0" r="5" fill="#FB923C" stroke={ink} strokeWidth="1.6" />
            </g>
          )}
        </g>
      );

    case 'lighthouseTower':
      return (
        <g>
          <ellipse cx="0" cy="64" rx="34" ry="7" fill={ink} opacity="0.2" />
          {/* Striped tower */}
          <path d="M-28 62 L-17 -26 H17 L28 62 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.8" />
          <path d="M-22 18 H22 L25 38 H-25 Z" fill={c2} stroke={ink} strokeWidth="2.2" />
          <path d="M-19 -10 H19 L21 6 H-21 Z" fill={c2} stroke={ink} strokeWidth="2.2" />
          {/* Balcony & Lantern Room */}
          <rect x="-22" y="-34" width="44" height="9" rx="3" fill={ink} />
          <rect x="-14" y="-52" width="28" height="18" fill="#FEF08A" stroke={ink} strokeWidth="2.4" />
          {/* Glowing beacon beam (detailMissing switches beam off!) */}
          {!detailMissing && (
            <polygon
              points={poseAlt ? '-14,-44 -64,-60 -64,-28' : '14,-44 64,-60 64,-28'}
              fill="#FEF08A"
              opacity="0.45"
            />
          )}
          {/* Pointed dome roof */}
          <path d="M-19 -52 Q0 -74 19 -52 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          <circle cx="0" cy="-68" r="4" fill="#FACC15" stroke={ink} strokeWidth="1.8" />
          {/* Round porthole & arched door */}
          <circle cx="0" cy="12" r="5.5" fill="#38BDF8" stroke={ink} strokeWidth="2" />
          <path d="M-8 62 V44 C-8 38 8 38 8 44 V62 Z" fill={variant === 1 ? accent : '#78350F'} stroke={ink} strokeWidth="2.2" />
          {detailAdded && (
            <polygon points="0,-68 18,-62 0,-56" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
          )}
        </g>
      );

    case 'bistroAwning':
      return (
        <g>
          <path d="M-58 -20 H58 L68 14 H-68 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          {/* Stripes vs polka dots (pattern_swap) */}
          {variant !== 2 &&
            [-44, -15, 15, 44].map((sx) => (
              <rect
                key={sx}
                x={sx - 8}
                y="-19"
                width="16"
                height="32"
                fill={variant === 1 ? '#FEF08A' : c2}
                stroke={ink}
                strokeWidth="1.6"
              />
            ))}
          {variant === 2 && (
            <g fill="#FEF08A" stroke={ink} strokeWidth="1.6">
              <circle cx="-36" cy="-3" r="6" />
              <circle cx="-12" cy="-3" r="6" />
              <circle cx="12" cy="-3" r="6" />
              <circle cx="36" cy="-3" r="6" />
            </g>
          )}
          {/* Scalloped valance */}
          <path
            d="M-68 14 Q-56 28 -44 14 Q-32 28 -20 14 Q-8 28 4 14 Q16 28 28 14 Q40 28 52 14 Q60 26 68 14"
            fill={c1}
            stroke={ink}
            strokeWidth="2.6"
          />
          {!detailMissing && (
            <circle cx="0" cy="-3" r="9" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          )}
          {detailAdded && <MicroSparkle x={-48} y={-24} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'lamppost':
      return (
        <g>
          <ellipse cx="0" cy="58" rx="16" ry="4.5" fill={ink} opacity="0.2" />
          <rect x="-8" y="42" width="16" height="16" rx="3" fill="#334155" stroke={ink} strokeWidth="2.4" />
          <line x1="0" y1="42" x2="0" y2="-32" stroke={ink} strokeWidth="6" />
          <line x1="-14" y1="-16" x2="14" y2="-16" stroke={ink} strokeWidth="4" />
          {/* Glowing glass lantern head */}
          {!detailMissing && <circle cx="0" cy="-42" r="22" fill="#FEF08A" opacity="0.3" />}
          <path d="M-13 -32 L13 -32 L10 -54 L-10 -54 Z" fill={detailMissing ? '#CBD5E1' : '#FEF08A'} stroke={ink} strokeWidth="2.4" />
          <polygon points="-16,-54 0,-68 16,-54" fill={c2} stroke={ink} strokeWidth="2.4" />
          <circle cx="0" cy="-70" r="3.5" fill={c1} stroke={ink} strokeWidth="1.6" />
          {/* Hanging flower basket on lamppost! (accessory_swap or variant 1) */}
          {(accAlt || variant === 1) && (
            <g transform={poseAlt ? 'translate(-18, -8)' : 'translate(18, -8)'}>
              <line x1="0" y1="-8" x2="0" y2="2" stroke={ink} strokeWidth="2" />
              <path d="M-9 2 H9 L6 12 H-6 Z" fill={accent} stroke={ink} strokeWidth="2" />
              <circle cx="-4" cy="0" r="4" fill={palette.popAccent} stroke={ink} strokeWidth="1.4" />
              <circle cx="4" cy="0" r="4" fill="#FACC15" stroke={ink} strokeWidth="1.4" />
            </g>
          )}
          {detailAdded && (
            <g transform="translate(14, -56)">
              <ellipse cx="0" cy="0" rx="6" ry="4" fill="#38BDF8" stroke={ink} strokeWidth="1.6" />
              <polygon points="5,0 10,-2 6,2" fill="#F97316" />
            </g>
          )}
        </g>
      );

    case 'chaletGable':
      return (
        <g>
          <ellipse cx="0" cy="52" rx="48" ry="8" fill={ink} opacity="0.2" />
          <rect x="-44" y="-8" width="88" height="58" rx="3" fill={c1} stroke={ink} strokeWidth="2.8" />
          {/* Chimney with puffing smoke (detailMissing hides smoke) */}
          <rect x="20" y="-46" width="12" height="24" fill="#B45309" stroke={ink} strokeWidth="2.2" />
          {!detailMissing && (
            <g fill="#FFFFFF" stroke={ink} strokeWidth="1.8">
              <circle cx="28" cy="-54" r="6" />
              <circle cx="36" cy="-64" r="8" />
            </g>
          )}
          {/* Steep snowy alpine roof */}
          <polygon points="-56,-6 0,-52 56,-6" fill={c2} stroke={ink} strokeWidth="2.8" />
          <path d="M-54,-6 L0,-50 L54,-6 L42,-6 L0,-38 L-42,-6 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          {/* Door & Shutters */}
          <path d="M-12 50 V20 C-12 12 12 12 12 20 V50 Z" fill={accent} stroke={ink} strokeWidth="2.4" />
          <circle cx="6" cy="36" r="2.2" fill="#FDE047" />
          <rect x="-35" y="4" width="16" height="16" rx="2" fill="#FEF08A" stroke={ink} strokeWidth="2.2" />
          <rect x="19" y="4" width="16" height="16" rx="2" fill="#FEF08A" stroke={ink} strokeWidth="2.2" />
          {variant === 1 && <circle cx="0" cy="-24" r="7" fill="#FEF08A" stroke={ink} strokeWidth="2" />}
          {detailAdded && (
            <circle cx="0" cy="24" r="6" fill="#22C55E" stroke={ink} strokeWidth="1.8" />
          )}
        </g>
      );

    case 'windmill':
      return (
        <g>
          <ellipse cx="0" cy="54" rx="28" ry="6" fill={ink} opacity="0.2" />
          <path d="M-24 52 L-14 -24 H14 L24 52 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          <path d="M-16 -24 Q0 -44 16 -24 Z" fill={c2} stroke={ink} strokeWidth="2.6" />
          <path d="M-8 52 V34 C-8 28 8 28 8 34 V52 Z" fill={accent} stroke={ink} strokeWidth="2.2" />
          <circle cx="0" cy="12" r="5" fill="#FEF08A" stroke={ink} strokeWidth="1.8" />
          {/* Rotating Sails (poseAlt turns sails by 45 degrees!) */}
          <g transform={`translate(0, -18) rotate(${poseAlt ? 45 : 0})`}>
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <line x1="0" y1="0" x2="0" y2="-40" stroke={ink} strokeWidth="3.5" />
                {!(detailMissing && deg === 270) && (
                  <rect x="2" y="-38" width="11" height="28" rx="2" fill={variant === 1 ? '#FEF08A' : c2} stroke={ink} strokeWidth="2" />
                )}
              </g>
            ))}
            <circle cx="0" cy="0" r="6" fill="#FACC15" stroke={ink} strokeWidth="2.2" />
          </g>
          {detailAdded && <MicroSparkle x={22} y={-44} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'waterTower':
      return (
        <g>
          <line x1="-18" y1="10" x2="-26" y2="56" stroke={ink} strokeWidth="4" />
          <line x1="18" y1="10" x2="26" y2="56" stroke={ink} strokeWidth="4" />
          <line x1="-22" y1="34" x2="22" y2="34" stroke={ink} strokeWidth="3" />
          <line x1="-20" y1="18" x2="24" y2="48" stroke={ink} strokeWidth="2" />
          <line x1="20" y1="18" x2="-24" y2="48" stroke={ink} strokeWidth="2" />
          <rect x="-26" y="-26" width="52" height="38" rx="4" fill={c1} stroke={ink} strokeWidth="2.8" />
          <line x1="-26" y1="-12" x2="26" y2="-12" stroke={ink} strokeWidth="2.6" />
          <line x1="-26" y1="0" x2="26" y2="0" stroke={ink} strokeWidth="2.6" />
          <polygon points="-32,-26 0,-48 32,-26" fill={c2} stroke={ink} strokeWidth="2.8" />
          {!detailMissing && <circle cx="0" cy="-52" r="4" fill="#FACC15" stroke={ink} strokeWidth="1.8" />}
          {variant === 1 && <rect x="-10" y="-22" width="20" height="8" rx="2" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />}
          {detailAdded && (
            <path d="M-12 -18 Q-12 -8 -8 -6 Q-4 -8 -4 -18" fill="#38BDF8" stroke={ink} strokeWidth="1.4" />
          )}
        </g>
      );

    case 'clockDial':
      return (
        <g>
          <circle cx="0" cy="0" r="28" fill={accent} stroke={ink} strokeWidth="2.8" />
          <circle cx="0" cy="0" r="21" fill="#FFFBEB" stroke={ink} strokeWidth="2" />
          {/* Clock ticks */}
          {[0, 90, 180, 270].map((deg) => (
            <line key={deg} x1="0" y1="-18" x2="0" y2="-14" stroke={ink} strokeWidth="2.4" transform={`rotate(${deg})`} />
          ))}
          {/* Hands — poseAlt moves time dramatically from 10:10 to 4:40! */}
          <line
            x1="0"
            y1="0"
            x2={poseAlt ? 11 : -10}
            y2={poseAlt ? 8 : -8}
            stroke={ink}
            strokeWidth="3"
          />
          <line
            x1="0"
            y1="0"
            x2={poseAlt ? -12 : 12}
            y2={poseAlt ? 6 : -10}
            stroke={c1}
            strokeWidth="2.6"
          />
          <circle cx="0" cy="0" r="3.2" fill={ink} />
          {!detailMissing && <circle cx="0" cy="-32" r="4.5" fill="none" stroke={accent} strokeWidth="2.6" />}
          {variant === 1 && <circle cx="0" cy="11" r="4" fill="none" stroke={c2} strokeWidth="1.6" />}
          {detailAdded && <MicroSparkle x={22} y={-20} color="#FDE047" ink={ink} />}
        </g>
      );

    case 'grandfatherClock':
      return (
        <g>
          <ellipse cx="0" cy="62" rx="26" ry="5.5" fill={ink} opacity="0.2" />
          <rect x="-22" y="-26" width="44" height="88" rx="4" fill={c1} stroke={ink} strokeWidth="2.8" />
          <path d="M-26 -26 C-26 -50 26 -50 26 -26 Z" fill={c2} stroke={ink} strokeWidth="2.8" />
          {/* Finial spire (detailMissing hides top finial) */}
          {!detailMissing && <circle cx="0" cy="-50" r="5.5" fill="#FACC15" stroke={ink} strokeWidth="2" />}
          {/* Dial */}
          <circle cx="0" cy="-16" r="15" fill="#FFFBEB" stroke={ink} strokeWidth="2.2" />
          <line x1="0" y1="-16" x2="0" y2="-26" stroke={ink} strokeWidth="2.4" />
          <line
            x1="0"
            y1="-16"
            x2={poseAlt ? -10 : 10}
            y2={poseAlt ? -10 : -14}
            stroke="#EF4444"
            strokeWidth="2.6"
          />
          {/* Pendulum Window */}
          <rect x="-12" y="6" width="24" height="44" rx="3" fill="#1E1B4B" stroke={accent} strokeWidth="2.2" />
          <line x1="0" y1="8" x2={poseAlt ? -6 : 6} y2="38" stroke="#FACC15" strokeWidth="2.4" />
          <circle cx={poseAlt ? -6 : 6} cy="38" r="6.5" fill="#FACC15" stroke={ink} strokeWidth="2" />
          {variant === 1 && <rect x="-16" y="54" width="32" height="5" fill={accent} stroke={ink} strokeWidth="1.4" />}
          {detailAdded && <MicroSparkle x={18} y={-40} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'mesaButte':
      return (
        <g>
          <path d="M-56 34 L-36 -28 H36 L56 34 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          <path d="M-36 -28 L-28 -8 H28 L36 -28 Z" fill={c2} stroke={ink} strokeWidth="2" />
          <line x1="-44" y1="8" x2="44" y2="8" stroke="#FEF08A" strokeWidth="4.5" opacity="0.6" />
          {!detailMissing && (
            <path d="M-24 -28 L-15 -44 L-5 -28 Z" fill={c1} stroke={ink} strokeWidth="2.2" />
          )}
          {variant === 1 && <path d="M8 -28 L18 -42 L28 -28 Z" fill={c2} stroke={ink} strokeWidth="2.2" />}
          {detailAdded && (
            <g transform="translate(0, -34)">
              <rect x="-3" y="-12" width="6" height="16" rx="3" fill="#22C55E" stroke={ink} strokeWidth="1.6" />
            </g>
          )}
        </g>
      );

    case 'circusTent':
      return (
        <g>
          <ellipse cx="0" cy="48" rx="56" ry="8" fill={ink} opacity="0.2" />
          {/* Striped Big-Top Canopy */}
          <path d="M-50 44 V4 L0 -42 L50 4 V44 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.8" />
          <polygon points="0,-42 -50,4 -24,4" fill={c1} stroke={ink} strokeWidth="2" />
          <polygon points="0,-42 0,4 24,4" fill={c1} stroke={ink} strokeWidth="2" />
          <rect x="-50" y="4" width="26" height="40" fill={c1} stroke={ink} strokeWidth="2" />
          <rect x="24" y="4" width="26" height="40" fill={c2} stroke={ink} strokeWidth="2" />
          {/* Scalloped awning rim */}
          <path
            d="M-54 4 Q-40 16 -26 4 Q-12 16 2 4 Q16 16 30 4 Q42 16 54 4"
            fill={accent}
            stroke={ink}
            strokeWidth="2.4"
          />
          {/* Entrance curtain */}
          <path d="M-16 44 Q0 12 16 44 Z" fill="#1E1B4B" stroke={ink} strokeWidth="2.4" />
          {/* Top flag (poseAlt flips flag direction; detailMissing hides flag) */}
          {!detailMissing && (
            <g transform="translate(0, -42)">
              <line x1="0" y1="0" x2="0" y2="-18" stroke={ink} strokeWidth="2.6" />
              <polygon
                points={poseAlt ? '0,-18 -20,-12 0,-6' : '0,-18 20,-12 0,-6'}
                fill={palette.popAccent}
                stroke={ink}
                strokeWidth="2"
              />
            </g>
          )}
          {variant === 1 && <circle cx="0" cy="-16" r="7" fill="#FACC15" stroke={ink} strokeWidth="1.8" />}
          {detailAdded && <MicroSparkle x={-34} y={-26} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'signPost':
      return (
        <g>
          <ellipse cx="0" cy="46" rx="18" ry="5" fill={ink} opacity="0.2" />
          <rect x="-5" y="-36" width="10" height="82" rx="3" fill="#92400E" stroke={ink} strokeWidth="2.6" />
          {/* Top arrow sign */}
          <polygon points="-28,-26 22,-26 34,-16 22,-6 -28,-6" fill={c1} stroke={ink} strokeWidth="2.4" />
          <line x1="-18" y1="-16" x2="12" y2="-16" stroke={ink} strokeWidth="2.4" opacity="0.6" />
          {/* Bottom arrow sign (poseAlt points right instead of left) */}
          <polygon
            points={poseAlt ? '-22,2 28,2 38,12 28,22 -22,22' : '22,2 -28,2 -38,12 -28,22 22,22'}
            fill={c2}
            stroke={ink}
            strokeWidth="2.4"
          />
          {!detailMissing && <circle cx="0" cy="-38" r="5" fill="#FACC15" stroke={ink} strokeWidth="2" />}
          {detailAdded && (
            <g transform="translate(-14, -34)">
              <ellipse cx="0" cy="0" rx="6" ry="4.5" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
              <polygon points="5,0 10,-2 6,2" fill="#FACC15" />
            </g>
          )}
        </g>
      );

    case 'mailbox':
      return (
        <g>
          <ellipse cx="0" cy="46" rx="18" ry="5" fill={ink} opacity="0.2" />
          <rect x="-5" y="4" width="10" height="42" fill="#78350F" stroke={ink} strokeWidth="2.4" />
          {/* Rounded cartoon mailbox body */}
          <path d="M-24 6 V-14 C-24 -28 -8 -28 -8 -14 V6 Z" fill={c2} stroke={ink} strokeWidth="2.4" />
          <path d="M-16 6 V-14 C-16 -28 24 -28 24 -14 V6 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          <path d="M-10 -20 H14" stroke="#FFFFFF" strokeWidth="3" opacity="0.55" />
          {/* Red Mail Flag (poseAlt raises flag straight up!) */}
          <g transform={`translate(8, -6) rotate(${poseAlt ? -90 : 0})`}>
            <line x1="0" y1="0" x2="16" y2="0" stroke="#EF4444" strokeWidth="3.5" />
            <rect x="12" y="-6" width="8" height="7" rx="1" fill="#EF4444" stroke={ink} strokeWidth="1.6" />
          </g>
          {/* Envelope peeking out (detailMissing hides letter) */}
          {!detailMissing && (
            <g transform="translate(-24, -8) rotate(-14)">
              <rect x="-10" y="-6" width="16" height="11" rx="1.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <polyline points="-10,-6 -2,0 6,-6" fill="none" stroke={ink} strokeWidth="1.5" />
            </g>
          )}
          {detailAdded && <MicroLadybug x={14} y={-24} ink={ink} scale={0.85} />}
        </g>
      );

    /* =====================================================================
       VEHICLES & NAUTICAL
    ===================================================================== */
    case 'sailboat':
      return (
        <g>
          <path d="M-40 16 H40 L28 32 H-28 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          <line x1="-32" y1="22" x2="32" y2="22" stroke="#FFFFFF" strokeWidth="3" opacity="0.65" />
          {/* Porthole */}
          <circle cx="-12" cy="24" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />
          <circle cx="12" cy="24" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />
          {/* Mast & Main Sail */}
          <line x1="0" y1="16" x2="0" y2="-48" stroke={ink} strokeWidth="3.4" />
          <path d="M2 -42 Q34 -18 32 10 H2 Z" fill={c2} stroke={ink} strokeWidth="2.6" />
          {/* Sail emblem/stripes (pattern_swap) */}
          {variant === 1 && <line x1="2" y1="-14" x2="29" y2="-14" stroke={c1} strokeWidth="5.5" />}
          {variant === 2 && <circle cx="14" cy="-12" r="6" fill="#FACC15" stroke={ink} strokeWidth="1.6" />}
          {/* Jib Sail */}
          <path d="M-3 -34 Q-26 -14 -26 10 H-3 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />
          {/* Top pennant (detailMissing hides pennant; poseAlt flips pennant) */}
          {!detailMissing && (
            <polygon
              points={poseAlt ? '0,-48 -18,-42 0,-36' : '0,-48 18,-42 0,-36'}
              fill={palette.popAccent}
              stroke={ink}
              strokeWidth="1.8"
            />
          )}
          {detailAdded && (
            <circle cx="-30" cy="12" r="5" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2.4" />
          )}
        </g>
      );

    case 'steamTrain':
      return (
        <g>
          {/* Steam puffs (detailMissing hides steam!) */}
          {!detailMissing && (
            <g fill="#FFFFFF" stroke={ink} strokeWidth="2">
              <circle cx="-36" cy="-34" r="7.5" />
              <circle cx="-24" cy="-44" r="10" />
              <circle cx="-8" cy="-48" r="7" />
            </g>
          )}
          {/* Boiler & Cab */}
          <rect x="-46" y="-10" width="64" height="30" rx="6" fill={c1} stroke={ink} strokeWidth="2.8" />
          <rect x="14" y="-26" width="28" height="46" rx="4" fill={c2} stroke={ink} strokeWidth="2.8" />
          <rect x="10" y="-31" width="36" height="7" rx="3" fill={accent} stroke={ink} strokeWidth="2.2" />
          {/* Cab window */}
          <rect x="20" y="-18" width="16" height="14" rx="3" fill="#FEF08A" stroke={ink} strokeWidth="2" />
          {/* Smokestack */}
          <path d="M-40 -10 L-43 -28 H-29 L-32 -10 Z" fill="#1E293B" stroke={ink} strokeWidth="2.4" />
          {/* Cowcatcher */}
          <polygon points="-46,8 -58,22 -46,22" fill={accent} stroke={ink} strokeWidth="2.2" />
          {/* Expressive headlight / face on front */}
          <circle cx="-46" cy="-2" r="6" fill={exprAlt ? '#38BDF8' : '#FEF08A'} stroke={ink} strokeWidth="2" />
          {/* Chunky Wheels */}
          {[-32, -8, 24].map((wx) => (
            <g key={wx}>
              <circle cx={wx} cy="24" r="10" fill={accent} stroke={ink} strokeWidth="2.6" />
              <circle cx={wx} cy="24" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />
            </g>
          ))}
          <line x1="-32" y1="24" x2="24" y2="24" stroke={ink} strokeWidth="3.2" />
          {variant === 1 && <rect x="-26" y="-4" width="30" height="8" rx="3" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />}
          {detailAdded && <circle cx="-18" cy="-14" r="6" fill="#FACC15" stroke={ink} strokeWidth="2" />}
        </g>
      );

    case 'bicycle':
      return (
        <g>
          <ellipse cx="0" cy="34" rx="42" ry="5" fill={ink} opacity="0.2" />
          {/* Wheels */}
          {[-26, 26].map((wx) => (
            <g key={wx} transform={`translate(${wx}, 14)`}>
              <circle cx="0" cy="0" r="18" fill="none" stroke={ink} strokeWidth="4.2" />
              <circle cx="0" cy="0" r="14" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeDasharray="4 4" />
              <circle cx="0" cy="0" r="4" fill={accent} stroke={ink} strokeWidth="1.8" />
            </g>
          ))}
          {/* Frame */}
          <polyline
            points="-26,14 -6,-10 18,-10 26,14 -6,14 -6,-10"
            fill="none"
            stroke={c1}
            strokeWidth="4.5"
          />
          <line x1="18" y1="-10" x2="14" y2="-24" stroke={ink} strokeWidth="3.2" />
          <path d="M8 -24 H22" stroke={ink} strokeWidth="4" />
          <path d="M-15 -12 H1" stroke="#78350F" strokeWidth="5" />
          {/* Wicker Front Basket (detailMissing hides basket) */}
          {!detailMissing && (
            <g transform="translate(22, -16)">
              <rect x="0" y="0" width="16" height="13" rx="3" fill={c2} stroke={ink} strokeWidth="2.2" />
              {variant === 1 && <circle cx="8" cy="-3" r="4.5" fill={palette.popAccent} stroke={ink} strokeWidth="1.4" />}
            </g>
          )}
          {/* Accessory: shiny silver bicycle bell on handlebars */}
          {accAlt && <circle cx="11" cy="-28" r="4.5" fill="#FACC15" stroke={ink} strokeWidth="1.8" />}
          {detailAdded && (
            <g transform="translate(-34, -8)">
              <rect x="0" y="0" width="15" height="10" rx="2" fill={accent} stroke={ink} strokeWidth="1.8" />
            </g>
          )}
        </g>
      );

    case 'buoy':
      return (
        <g>
          <path d="M-22 24 H22 L15 6 H-15 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          <rect x="-18" y="12" width="36" height="6" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          <path d="M-11 6 L-6 -26 H6 L11 6 Z" fill="none" stroke={ink} strokeWidth="3" />
          <rect x="-9" y="-34" width="18" height="9" rx="2" fill={c2} stroke={ink} strokeWidth="2.2" />
          {!detailMissing && <circle cx="0" cy="-42" r="6" fill="#FEF08A" stroke={ink} strokeWidth="2" />}
          {/* Splash waves at base */}
          <path d="M-28 26 Q-14 20 0 26 Q14 20 28 26" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          {detailAdded && (
            <g transform="translate(14, -36)">
              <ellipse cx="0" cy="0" rx="6" ry="4" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
              <polygon points="5,0 10,-2 6,2" fill="#F97316" />
            </g>
          )}
        </g>
      );

    case 'pirateChest':
      return (
        <g>
          <ellipse cx="0" cy="28" rx="34" ry="7" fill={ink} opacity="0.24" />
          {/* Chest Box */}
          <rect x="-30" y="-2" width="60" height="28" rx="4" fill="#92400E" stroke={ink} strokeWidth="2.8" />
          {/* Curved Lid (poseAlt props lid open with overflowing gold!) */}
          <path
            d={poseAlt ? 'M-30 -6 C-30 -32 30 -32 30 -6 Z' : 'M-30 -2 C-30 -24 30 -24 30 -2 Z'}
            fill="#B45309"
            stroke={ink}
            strokeWidth="2.8"
          />
          {/* Gold Coins overflowing when open or detailAdded */}
          {(poseAlt || detailAdded) && (
            <g fill="#FACC15" stroke={ink} strokeWidth="1.6">
              <circle cx="-12" cy="-4" r="5.5" />
              <circle cx="0" cy="-6" r="6" />
              <circle cx="12" cy="-4" r="5.5" />
            </g>
          )}
          {/* Gold metal straps */}
          <rect x="-22" y="-20" width="7" height="46" fill={c1} stroke={ink} strokeWidth="1.8" />
          <rect x="15" y="-20" width="7" height="46" fill={c1} stroke={ink} strokeWidth="1.8" />
          {/* Padlock (detailMissing removes padlock) */}
          {!detailMissing && (
            <g>
              <rect x="-7" y="-6" width="14" height="14" rx="3" fill="#FACC15" stroke={ink} strokeWidth="2.2" />
              <circle cx="0" cy="1" r="2.2" fill={ink} />
            </g>
          )}
          {variant === 1 && <circle cx="0" cy="-14" r="4.5" fill={c2} stroke={ink} strokeWidth="1.5" />}
        </g>
      );

    /* =====================================================================
       TABLETOP, WORKSHOP, CARNIVAL & COZY CARTOON PROPS
    ===================================================================== */
    case 'wateringCan':
      return (
        <g>
          <ellipse cx="0" cy="24" rx="26" ry="5" fill={ink} opacity="0.2" />
          <path d="M-22 2 L-38 -18 L-44 -13 L-24 12 Z" fill={c1} stroke={ink} strokeWidth="2.5" />
          <ellipse cx="-42" cy="-17" rx="6.5" ry="4" transform="rotate(-35 -42 -17)" fill={c2} stroke={ink} strokeWidth="2" />
          {/* Water droplets (detailMissing hides droplets) */}
          {!detailMissing && (
            <g fill="#38BDF8" stroke={ink} strokeWidth="1.4">
              <circle cx="-50" cy="-10" r="2.8" />
              <circle cx="-54" cy="-2" r="2.6" />
            </g>
          )}
          <rect x="-22" y="-12" width="40" height="34" rx="6" fill={c1} stroke={ink} strokeWidth="2.8" />
          <path d="M18 -6 C34 -6 34 16 18 16" fill="none" stroke={ink} strokeWidth="4.5" />
          <path d="M-12 -12 C-12 -28 14 -28 14 -12" fill="none" stroke={ink} strokeWidth="4" />
          {variant === 1 && <circle cx="-2" cy="5" r="7" fill="#FEF08A" stroke={ink} strokeWidth="1.8" />}
          {variant === 2 && <rect x="-15" y="1" width="26" height="9" rx="3" fill={c2} stroke={ink} strokeWidth="1.6" />}
          {detailAdded && (
            <g transform="translate(-2, -20)">
              <circle cx="0" cy="0" r="6" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="0" r="2.4" fill="#FEF08A" />
            </g>
          )}
        </g>
      );

    case 'telescope':
      return (
        <g>
          <line x1="0" y1="2" x2="-24" y2="48" stroke="#78350F" strokeWidth="5.5" />
          <line x1="0" y1="2" x2="24" y2="48" stroke="#78350F" strokeWidth="5.5" />
          <line x1="0" y1="2" x2="0" y2="44" stroke={ink} strokeWidth="3.2" />
          <g transform={`rotate(${poseAlt ? -42 : -20})`}>
            <rect x="-34" y="-11" width="68" height="18" rx="5" fill={c1} stroke={ink} strokeWidth="2.6" />
            <rect x="26" y="-14" width="14" height="24" rx="3" fill={c2} stroke={ink} strokeWidth="2.4" />
            <rect x="-44" y="-6" width="12" height="9" rx="2" fill={accent} stroke={ink} strokeWidth="2" />
            <line x1="-22" y1="-6" x2="16" y2="-6" stroke="#FFFFFF" strokeWidth="3" opacity="0.55" />
            {!detailMissing && (
              <rect x="-10" y="-21" width="24" height="7" rx="3" fill={accent} stroke={ink} strokeWidth="1.8" />
            )}
            {variant === 1 && <rect x="-6" y="-11" width="12" height="18" fill="#FACC15" stroke={ink} strokeWidth="1.6" />}
          </g>
          {detailAdded && <MicroSparkle x={38} y={-24} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'orrery':
      return (
        <g>
          <rect x="-26" y="34" width="52" height="11" rx="4" fill={accent} stroke={ink} strokeWidth="2.6" />
          <line x1="0" y1="34" x2="0" y2="-22" stroke={ink} strokeWidth="4" />
          <ellipse cx="0" cy="-4" rx="44" ry="15" fill="none" stroke={accent} strokeWidth="3" />
          <ellipse cx="0" cy="-4" rx="25" ry="9" fill="none" stroke={ink} strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="0" cy="-4" r="10.5" fill="#FACC15" stroke={ink} strokeWidth="2.4" />
          <circle cx={poseAlt ? 34 : -34} cy="-10" r="7" fill={c2} stroke={ink} strokeWidth="2.2" />
          <circle cx={poseAlt ? -32 : 32} cy="6" r="6.5" fill={c1} stroke={ink} strokeWidth="2.2" />
          {!detailMissing && <circle cx="0" cy="-20" r="6" fill={palette.popAccent} stroke={ink} strokeWidth="1.8" />}
          {detailAdded && <MicroSparkle x={-22} y={-26} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'constellationFrame':
      return (
        <g>
          <rect x="-36" y="-30" width="72" height="60" rx="6" fill={c1} stroke={ink} strokeWidth="2.8" />
          <rect x="-28" y="-22" width="56" height="44" rx="3" fill="#1E1B4B" stroke={accent} strokeWidth="2" />
          <polyline
            points={poseAlt ? '-18,-10 -4,8 10,-6 20,10' : '-18,10 -6,-8 8,-2 18,-14'}
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.2"
          />
          {(poseAlt
            ? [[-18, -10], [-4, 8], [10, -6], [20, 10]]
            : [[-18, 10], [-6, -8], [8, -2], [18, -14]]
          ).map(([sx, sy], i) => (
            <circle key={i} cx={sx} cy={sy} r="3.4" fill={c2} stroke="#FFFFFF" strokeWidth="1" />
          ))}
          {!detailMissing && <circle cx="-16" cy="-12" r="5" fill="#FACC15" stroke={ink} strokeWidth="1.2" />}
          {detailAdded && <MicroSparkle x={16} y={10} color="#38BDF8" ink={ink} />}
        </g>
      );

    case 'bistroTable':
      return (
        <g>
          <ellipse cx="0" cy="40" rx="22" ry="5" fill={ink} opacity="0.2" />
          <line x1="0" y1="-6" x2="0" y2="38" stroke={ink} strokeWidth="4.5" />
          <path d="M-20 38 H20" stroke={ink} strokeWidth="4.5" />
          <ellipse cx="0" cy="-6" rx="36" ry="10" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Coffee cup */}
          <rect x="-18" y="-20" width="11" height="10" rx="3" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          {/* Croissant or Vase (detailMissing hides right item) */}
          {!detailMissing && (
            <path d="M6 -10 Q15 -22 24 -10 Q15 -6 6 -10 Z" fill="#F59E0B" stroke={ink} strokeWidth="2" />
          )}
          {variant === 1 && <ellipse cx="0" cy="-6" rx="24" ry="6" fill={c2} opacity="0.65" />}
          {detailAdded && (
            <g transform="translate(0, -16)">
              <rect x="-4" y="-10" width="8" height="10" rx="2" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="-14" r="4" fill="#FDE047" stroke={ink} strokeWidth="1.4" />
            </g>
          )}
        </g>
      );

    case 'pocketWatch':
      return (
        <g>
          <circle cx="0" cy="-29" r="7" fill="none" stroke={accent} strokeWidth="3" />
          <circle cx="0" cy="0" r="25" fill={c1} stroke={ink} strokeWidth="2.8" />
          <circle cx="0" cy="0" r="19" fill="#FFFBEB" stroke={ink} strokeWidth="1.8" />
          <line x1="0" y1="0" x2="0" y2="-12" stroke={ink} strokeWidth="2.4" />
          <line x1="0" y1="0" x2={poseAlt ? -11 : 11} y2={poseAlt ? -4 : 5} stroke={c2} strokeWidth="2.8" />
          <circle cx="0" cy="0" r="2.8" fill={ink} />
          {!detailMissing && <circle cx="0" cy="9" r="4.5" fill="none" stroke={ink} strokeWidth="1.6" />}
          {detailAdded && <MicroSparkle x={18} y={-20} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'gearCluster':
      return (
        <g>
          <g transform={poseAlt ? 'rotate(22 -8 -4)' : ''}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <rect
                key={deg}
                x="-12"
                y="-30"
                width="8"
                height="9"
                rx="2"
                fill={c1}
                stroke={ink}
                strokeWidth="2"
                transform={`rotate(${deg} -8 -4)`}
              />
            ))}
            <circle cx="-8" cy="-4" r="21" fill={c1} stroke={ink} strokeWidth="2.6" />
            <circle cx="-8" cy="-4" r="8" fill="#FEF08A" stroke={ink} strokeWidth="2.2" />
          </g>
          {!detailMissing && (
            <g transform="translate(20, 14)">
              <circle cx="0" cy="0" r="13" fill={c2} stroke={ink} strokeWidth="2.4" />
              <circle cx="0" cy="0" r="5" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
            </g>
          )}
          {detailAdded && <MicroSparkle x={18} y={-20} color="#FDE047" ink={ink} />}
        </g>
      );

    case 'clayAmphora':
      return (
        <g>
          <ellipse cx="0" cy="40" rx="18" ry="5" fill={ink} opacity="0.2" />
          <path d="M-11 -28 H11 L8 -14 C24 -4 24 26 11 38 H-11 C-24 26 -24 -4 -8 -14 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          <path d="M-9 -18 C-24 -18 -26 -2 -17 4" fill="none" stroke={ink} strokeWidth="3.2" />
          <path d="M9 -18 C24 -18 26 -2 17 4" fill="none" stroke={ink} strokeWidth="3.2" />
          <path d="M-18 4 H18" stroke={c2} strokeWidth="6" />
          {variant === 1 && <path d="M-16 17 L-8 10 L0 17 L8 10 L16 17" fill="none" stroke="#FEF08A" strokeWidth="3" />}
          {variant === 2 && (
            <g fill="#FEF08A" stroke={ink} strokeWidth="1.3">
              <circle cx="-8" cy="18" r="3.6" />
              <circle cx="0" cy="18" r="3.6" />
              <circle cx="8" cy="18" r="3.6" />
            </g>
          )}
          {!detailMissing && <rect x="-13" y="-32" width="26" height="6" rx="3" fill={accent} stroke={ink} strokeWidth="2" />}
          {detailAdded && <MicroLadybug x={8} y={-8} ink={ink} scale={0.9} />}
        </g>
      );

    case 'saxophone':
      return (
        <g>
          <line x1="-14" y1="42" x2="14" y2="42" stroke={ink} strokeWidth="4" />
          <line x1="0" y1="42" x2="0" y2="12" stroke={ink} strokeWidth="3.2" />
          <path
            d="M-18 -32 L-4 -26 V16 C-4 30 18 30 18 14 V2 H26"
            fill="none"
            stroke={ink}
            strokeWidth="13.5"
          />
          <path
            d="M-18 -32 L-4 -26 V16 C-4 30 18 30 18 14 V2 H26"
            fill="none"
            stroke={c1}
            strokeWidth="8.5"
          />
          <ellipse cx="22" cy="2" rx="10" ry="5.5" fill={c2} stroke={ink} strokeWidth="2.4" />
          {/* Keys */}
          <circle cx="-4" cy="-10" r="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
          <circle cx="-4" cy="-1" r="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
          <circle cx="-4" cy="8" r="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
          {/* Floating Musical Note (detailMissing hides note; detailAdded adds extra note) */}
          {!detailMissing && (
            <g transform="translate(24, -18)">
              <circle cx="0" cy="4" r="4.5" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
              <path d="M4 4 V-12 L13 -9" fill="none" stroke={ink} strokeWidth="2.4" />
            </g>
          )}
          {detailAdded && (
            <g transform="translate(6, -30)">
              <circle cx="0" cy="4" r="4" fill="#38BDF8" stroke={ink} strokeWidth="1.6" />
              <line x1="3.5" y1="4" x2="3.5" y2="-10" stroke={ink} strokeWidth="2.2" />
            </g>
          )}
        </g>
      );

    case 'vinylShelf':
      return (
        <g>
          <rect x="-34" y="-26" width="68" height="54" rx="5" fill={c1} stroke={ink} strokeWidth="2.8" />
          <line x1="-34" y1="0" x2="34" y2="0" stroke={ink} strokeWidth="3" />
          {[-24, -17, -10, -3, 12, 19].map((rx, i) => (
            <rect
              key={rx}
              x={rx}
              y="-22"
              width="5.5"
              height="20"
              rx="1"
              fill={i % 2 === 0 ? c2 : accent}
              stroke={ink}
              strokeWidth="1.4"
            />
          ))}
          {/* Leaning Vinyl Record (detailMissing hides record) */}
          {!detailMissing && (
            <g transform="translate(14, 14)">
              <circle cx="0" cy="0" r="10.5" fill="#1E293B" stroke={ink} strokeWidth="2" />
              <circle cx="0" cy="0" r="4" fill={palette.popAccent} stroke={ink} strokeWidth="1.2" />
            </g>
          )}
          {variant === 1 && <rect x="-24" y="6" width="22" height="16" rx="2" fill="#FEF08A" stroke={ink} strokeWidth="1.8" />}
          {detailAdded && <MicroSparkle x={-22} y={-32} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'teaCup':
      return (
        <g>
          <ellipse cx="0" cy="18" rx="22" ry="6" fill={c2} stroke={ink} strokeWidth="2.4" />
          <path d="M-16 -8 H16 L11 14 H-11 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          <path d="M14 -4 C24 -4 24 8 13 8" fill="none" stroke={ink} strokeWidth="3.5" />
          {/* Steam swirls (detailMissing removes steam!) */}
          {!detailMissing && (
            <path
              d="M-5 -15 Q-10 -24 -3 -31 M5 -15 Q10 -24 3 -31"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.8"
            />
          )}
          {/* Cup motif (pattern_swap) */}
          {variant === 1 && <circle cx="0" cy="3" r="4.5" fill="#FEF08A" stroke={ink} strokeWidth="1.4" />}
          {variant === 2 && <path d="M-12 3 H12" stroke="#FEF08A" strokeWidth="3.5" />}
          {/* Cute tea bag tag hanging over rim (detailAdded) */}
          {detailAdded && (
            <g>
              <line x1="-6" y1="-8" x2="-10" y2="2" stroke={ink} strokeWidth="1.6" />
              <rect x="-14" y="2" width="8" height="8" rx="1.5" fill={palette.popAccent} stroke={ink} strokeWidth="1.4" />
            </g>
          )}
        </g>
      );

    case 'bookStack':
      return (
        <g>
          <ellipse cx="0" cy="24" rx="30" ry="5" fill={ink} opacity="0.2" />
          <rect x="-28" y="8" width="56" height="13" rx="3" fill={c1} stroke={ink} strokeWidth="2.4" />
          <rect x="-24" y="-5" width="48" height="13" rx="3" fill={c2} stroke={ink} strokeWidth="2.4" />
          <rect x="-26" y="-18" width="46" height="13" rx="3" fill={accent} stroke={ink} strokeWidth="2.4" />
          {/* Bookmark ribbon sticking out (detailMissing hides bookmark; poseAlt moves it) */}
          {!detailMissing && (
            <polygon
              points={poseAlt ? '-16,-5 -10,-5 -10,14 -13,10 -16,14' : '12,-5 18,-5 18,14 15,10 12,14'}
              fill={palette.popAccent}
              stroke={ink}
              strokeWidth="1.6"
            />
          )}
          {variant === 1 && <rect x="-14" y="-18" width="8" height="13" fill="#FEF08A" stroke={ink} strokeWidth="1.4" />}
          {detailAdded && (
            <g transform="translate(0, -24)">
              <circle cx="0" cy="0" r="6" fill="#EF4444" stroke={ink} strokeWidth="1.8" />
              <path d="M0 -6 Q4 -12 8 -8" fill="none" stroke="#16A34A" strokeWidth="2.2" />
            </g>
          )}
        </g>
      );

    case 'cakeStand':
      return (
        <g>
          <ellipse cx="0" cy="28" rx="22" ry="5" fill={ink} opacity="0.2" />
          <path d="M-12 26 H12 L5 14 H-5 Z" fill="#E2E8F0" stroke={ink} strokeWidth="2.2" />
          <ellipse cx="0" cy="14" rx="28" ry="6" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />
          {/* Frosted Cartoon Layer Cake */}
          <rect x="-20" y="-10" width="40" height="22" rx="4" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Dripping pink/cream icing */}
          <path
            d="M-21 -10 H21 V-2 Q14 6 8 -2 Q2 6 -4 -2 Q-10 6 -16 -2 Q-20 4 -21 -2 Z"
            fill={c2}
            stroke={ink}
            strokeWidth="2.2"
          />
          {/* Cherry on top (detailMissing removes the cherry!) */}
          {!detailMissing && (
            <g transform="translate(0, -16)">
              <circle cx="0" cy="0" r="6" fill="#EF4444" stroke={ink} strokeWidth="2" />
              <path d="M0 -6 Q4 -14 10 -12" fill="none" stroke="#16A34A" strokeWidth="2.2" />
            </g>
          )}
          {/* Lit birthday candle (detailAdded) */}
          {detailAdded && (
            <g transform="translate(11, -18)">
              <rect x="-2.5" y="-6" width="5" height="12" fill="#38BDF8" stroke={ink} strokeWidth="1.4" />
              <path d="M0 -14 Q4 -9 0 -6 Q-4 -9 0 -14 Z" fill="#FACC15" stroke={ink} strokeWidth="1.2" />
            </g>
          )}
          {variant === 1 && (
            <g fill="#FEF08A">
              <circle cx="-10" cy="3" r="2.5" />
              <circle cx="0" cy="3" r="2.5" />
              <circle cx="10" cy="3" r="2.5" />
            </g>
          )}
        </g>
      );

    case 'iceCreamCart':
      return (
        <g>
          <ellipse cx="0" cy="36" rx="38" ry="6" fill={ink} opacity="0.2" />
          {/* Cart Box */}
          <rect x="-32" y="-4" width="60" height="30" rx="5" fill={c1} stroke={ink} strokeWidth="2.8" />
          <rect x="-26" y="4" width="48" height="12" rx="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          {/* Umbrella Canopy */}
          <line x1="0" y1="-4" x2="0" y2="-36" stroke={ink} strokeWidth="3.5" />
          <path d="M-38 -24 C-38 -48 38 -48 38 -24 Z" fill={c2} stroke={ink} strokeWidth="2.6" />
          <path d="M-14 -24 C-14 -44 14 -44 14 -24 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          {/* Wheel */}
          <circle cx="-14" cy="28" r="11" fill={accent} stroke={ink} strokeWidth="2.6" />
          <circle cx="-14" cy="28" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />
          <line x1="18" y1="26" x2="18" y2="36" stroke={ink} strokeWidth="3.5" />
          {/* Handle */}
          <path d="M28 0 H40 V-8" fill="none" stroke={ink} strokeWidth="3.5" />
          {/* Giant Ice Cream Cone emblem (detailMissing hides scoop) */}
          {!detailMissing && (
            <g transform="translate(0, -14)">
              <polygon points="-5,0 5,0 0,10" fill="#F59E0B" stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="-4" r="6" fill="#F472B6" stroke={ink} strokeWidth="1.8" />
            </g>
          )}
          {detailAdded && <MicroSparkle x={28} y={-38} color="#FEF08A" ink={ink} />}
        </g>
      );

    case 'popcornBucket':
      return (
        <g>
          <ellipse cx="0" cy="28" rx="20" ry="5" fill={ink} opacity="0.2" />
          {/* Fluffy cartoon popcorn kernels spilling over top */}
          <g fill="#FEF08A" stroke={ink} strokeWidth="2">
            <circle cx="-12" cy="-14" r="7" />
            <circle cx="0" cy="-19" r="8" />
            <circle cx="12" cy="-14" r="7" />
            {!detailMissing && <circle cx="-6" cy="-24" r="6" />}
          </g>
          {/* Striped Red & White Bucket */}
          <path d="M-20 -12 H20 L15 26 H-15 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.6" />
          <polygon points="-14,-12 -6,-12 -5,26 -11,26" fill={c1} stroke={ink} strokeWidth="1.6" />
          <polygon points="6,-12 14,-12 11,26 5,26" fill={c1} stroke={ink} strokeWidth="1.6" />
          <rect x="-12" y="0" width="24" height="12" rx="3" fill={c2} stroke={ink} strokeWidth="1.8" />
          {variant === 1 && <circle cx="0" cy="6" r="3.5" fill="#FEF08A" stroke={ink} strokeWidth="1.2" />}
          {detailAdded && <circle cx="20" cy="22" r="4.5" fill="#FEF08A" stroke={ink} strokeWidth="1.6" />}
        </g>
      );

    case 'beachUmbrella':
      return (
        <g>
          <ellipse cx="0" cy="40" rx="28" ry="6" fill={ink} opacity="0.22" />
          <g transform={`rotate(${poseAlt ? 14 : -10})`}>
            <line x1="0" y1="-28" x2="0" y2="42" stroke={ink} strokeWidth="4.5" />
            <path d="M-44 -4 C-44 -36 44 -36 44 -4 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
            <path d="M-18 -4 C-18 -34 18 -34 18 -4 Z" fill={variant === 1 ? '#FEF08A' : c2} stroke={ink} strokeWidth="2.2" />
            {!detailMissing && <circle cx="0" cy="-32" r="5" fill="#FACC15" stroke={ink} strokeWidth="2" />}
          </g>
          {detailAdded && (
            <g transform="translate(22, 34)">
              <circle cx="0" cy="0" r="8" fill="#38BDF8" stroke={ink} strokeWidth="2" />
              <path d="M-7 -3 Q0 2 7 -3" fill="none" stroke="#FACC15" strokeWidth="3" />
            </g>
          )}
        </g>
      );

    default:
      return null;
  }
}
