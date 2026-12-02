import React from 'react';
import type { PropKind, ThemePalette } from '../types/game';

export interface ResolvedPropVisuals {
  c1: string;
  c2: string;
  accent: string;
  ink: string;
  palette: ThemePalette;
  variant: number;
  exprAlt: boolean;
  accAlt: boolean;
  detailMissing: boolean;
  detailAdded: boolean;
  poseAlt: boolean;
}

export const CHARACTER_AND_NATURE_KINDS = new Set<PropKind>([
  'cartoonCat',
  'cartoonDog',
  'cartoonOwl',
  'cartoonFrog',
  'cartoonFox',
  'cartoonCrab',
  'cartoonParrot',
  'cartoonPenguin',
  'cartoonChef',
  'cartoonRobot',
  'seagull',
  'butterfly',
  'beeHive',
  'pottedMonstera',
  'pineTree',
  'saguaro',
  'mushroomCluster',
  'flowerBox',
  'sunflowerPot',
  'palmTree',
]);

/** Reusable tiny cartoon ladybug perched as a clever micro-detail */
export const MicroLadybug: React.FC<{ x: number; y: number; ink: string; scale?: number }> = ({
  x,
  y,
  ink,
  scale = 1,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <ellipse cx="0" cy="0" rx="6" ry="5" fill="#EF4444" stroke={ink} strokeWidth="1.6" />
    <circle cx="-5.5" cy="0" r="3" fill={ink} />
    <line x1="-2.5" y1="0" x2="5.5" y2="0" stroke={ink} strokeWidth="1.2" />
    <circle cx="1" cy="-2.2" r="1.1" fill={ink} />
    <circle cx="2" cy="2.1" r="1.1" fill={ink} />
  </g>
);

/** Reusable cartoon musical note / heart / sparkle micro-detail */
export const MicroSparkle: React.FC<{ x: number; y: number; color: string; ink: string }> = ({
  x,
  y,
  color,
  ink,
}) => (
  <g transform={`translate(${x}, ${y})`}>
    <path
      d="M0 -8 L2.4 -2.4 L8 0 L2.4 2.4 L0 8 L-2.4 2.4 L-8 0 L-2.4 -2.4 Z"
      fill={color}
      stroke={ink}
      strokeWidth="1.3"
    />
  </g>
);

export function renderCharacterOrNatureProp(
  kind: PropKind,
  v: ResolvedPropVisuals
): React.ReactNode {
  const { c1, c2, accent, ink, palette, variant, exprAlt, accAlt, detailMissing, detailAdded, poseAlt } = v;

  switch (kind) {
    /* =====================================================================
       EXPRESSIVE CARTOON CHARACTERS & CRITTERS
    ===================================================================== */
    case 'cartoonCat':
      return (
        <g>
          {/* Ground shadow */}
          <ellipse cx="0" cy="30" rx="22" ry="6" fill={ink} opacity="0.2" />
          {/* Tail (pose_alt curls tail up to the opposite side) */}
          <path
            d={
              poseAlt
                ? 'M12 22 C30 22 36 -8 18 -14'
                : 'M12 24 C28 28 32 8 22 4'
            }
            fill="none"
            stroke={ink}
            strokeWidth="9.5"
            strokeLinecap="round"
          />
          <path
            d={
              poseAlt
                ? 'M12 22 C30 22 36 -8 18 -14'
                : 'M12 24 C28 28 32 8 22 4'
            }
            fill="none"
            stroke={c1}
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          {/* Body */}
          <ellipse cx="0" cy="12" rx="16" ry="19" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Belly patch */}
          <ellipse cx="0" cy="16" rx="9" ry="12" fill="#FFFBEB" opacity="0.9" />
          {/* Pattern stripes or spots on body */}
          {variant === 1 && (
            <g stroke={ink} strokeWidth="2.2" opacity="0.55">
              <path d="M-14 8 H-7 M14 8 H7 M-15 15 H-8 M15 15 H8" />
            </g>
          )}
          {variant === 2 && (
            <g fill={c2} stroke={ink} strokeWidth="1.2">
              <circle cx="-10" cy="11" r="3.4" />
              <circle cx="10" cy="15" r="3.4" />
            </g>
          )}
          {/* Paws */}
          <ellipse cx="-8" cy="28" rx="5.5" ry="3.8" fill="#FFFBEB" stroke={ink} strokeWidth="2.2" />
          <ellipse cx="8" cy="28" rx="5.5" ry="3.8" fill="#FFFBEB" stroke={ink} strokeWidth="2.2" />
          {/* Ears */}
          <polygon points="-14,-15 -11,-32 -1,-20" fill={c1} stroke={ink} strokeWidth="2.4" />
          <polygon points="14,-15 11,-32 1,-20" fill={c1} stroke={ink} strokeWidth="2.4" />
          <polygon points="-11,-17 -9,-26 -4,-20" fill="#FDA4AF" />
          <polygon points="11,-17 9,-26 4,-20" fill="#FDA4AF" />
          {/* Head */}
          <ellipse cx="0" cy="-11" rx="16" ry="13" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Forehead shine */}
          <path d="M-8 -19 Q-2 -22 4 -19" fill="none" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.65" />
          {/* Eyes: expression_swap switches happy open eyes to cheeky wink + surprised mouth */}
          {exprAlt ? (
            <>
              <circle cx="-6" cy="-12" r="4" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <circle cx="-5.5" cy="-12" r="2" fill={ink} />
              <path d="M3 -12 Q6.5 -16 10 -12" fill="none" stroke={ink} strokeWidth="2.3" />
              <circle cx="0" cy="-4.5" r="2.8" fill="#FB7185" stroke={ink} strokeWidth="1.4" />
            </>
          ) : (
            <>
              <circle cx="-6" cy="-12" r="4" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <circle cx="6" cy="-12" r="4" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <circle cx="-5.5" cy="-12" r="2" fill={ink} />
              <circle cx="5.5" cy="-12" r="2" fill={ink} />
              <circle cx="-6.6" cy="-13.3" r="0.9" fill="#FFFFFF" />
              <circle cx="4.4" cy="-13.3" r="0.9" fill="#FFFFFF" />
              <path d="M-4 -5 Q0 -2 4 -5" fill="none" stroke={ink} strokeWidth="2" />
            </>
          )}
          {/* Pink nose */}
          <polygon points="-2.5,-8.5 2.5,-8.5 0,-6" fill="#FB7185" stroke={ink} strokeWidth="1.1" />
          {/* Whiskers (detail_missing hides whiskers) */}
          {!detailMissing && (
            <g stroke={ink} strokeWidth="1.6">
              <line x1="-13" y1="-9" x2="-22" y2="-11" />
              <line x1="-13" y1="-6" x2="-22" y2="-5" />
              <line x1="13" y1="-9" x2="22" y2="-11" />
              <line x1="13" y1="-6" x2="22" y2="-5" />
            </g>
          )}
          {/* Collar / Bowtie (accessory_swap swaps collar bell for oversized bowtie or tiny beret) */}
          <path d="M-11 1 Q0 5 11 1" fill="none" stroke={c2} strokeWidth="4.2" />
          {accAlt ? (
            <g transform="translate(0, 3)">
              <polygon points="-10,-4 0,0 -10,4" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
              <polygon points="10,-4 0,0 10,4" fill={palette.popAccent} stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="0" r="2.8" fill="#FDE047" stroke={ink} strokeWidth="1.4" />
            </g>
          ) : (
            <circle cx="0" cy="5" r="3.6" fill="#FDE047" stroke={ink} strokeWidth="1.6" />
          )}
          {detailAdded && (
            <g transform="translate(-14, -26) rotate(-18)">
              <ellipse cx="0" cy="0" rx="8" ry="4" fill={palette.popAccent} stroke={ink} strokeWidth="1.8" />
              <circle cx="0" cy="-4" r="2.2" fill="#FDE047" stroke={ink} strokeWidth="1.2" />
            </g>
          )}
        </g>
      );

    case 'cartoonDog':
      return (
        <g>
          <ellipse cx="0" cy="30" rx="24" ry="6" fill={ink} opacity="0.2" />
          {/* Wagging tail */}
          <path
            d={poseAlt ? 'M-14 14 Q-32 4 -26 -10' : 'M-14 16 Q-28 24 -32 10'}
            fill="none"
            stroke={ink}
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          <path
            d={poseAlt ? 'M-14 14 Q-32 4 -26 -10' : 'M-14 16 Q-28 24 -32 10'}
            fill="none"
            stroke={c1}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          {/* Body */}
          <ellipse cx="0" cy="14" rx="18" ry="16" fill={c1} stroke={ink} strokeWidth="2.6" />
          {variant === 1 && <ellipse cx="6" cy="12" rx="7" ry="6" fill={c2} stroke={ink} strokeWidth="1.5" />}
          {variant === 2 && <ellipse cx="-4" cy="16" rx="10" ry="8" fill="#FFFBEB" />}
          {/* Paws */}
          <ellipse cx="-10" cy="27" rx="6" ry="4" fill={c1} stroke={ink} strokeWidth="2.2" />
          <ellipse cx="10" cy="27" rx="6" ry="4" fill={c1} stroke={ink} strokeWidth="2.2" />
          {/* Floppy ears */}
          <ellipse cx="-16" cy="-6" rx="6.5" ry="12" transform="rotate(14 -16 -6)" fill={c2} stroke={ink} strokeWidth="2.4" />
          <ellipse cx="16" cy="-6" rx="6.5" ry="12" transform="rotate(-14 16 -6)" fill={c2} stroke={ink} strokeWidth="2.4" />
          {/* Head */}
          <ellipse cx="0" cy="-10" rx="16" ry="14" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Muzzle */}
          <ellipse cx="0" cy="-4" rx="10" ry="7" fill="#FFFBEB" stroke={ink} strokeWidth="2" />
          <ellipse cx="0" cy="-7" rx="4.5" ry="3.2" fill={ink} />
          {/* Eyes & tongue */}
          {exprAlt ? (
            <>
              <path d="M-9 -14 Q-6 -18 -3 -14" fill="none" stroke={ink} strokeWidth="2.4" />
              <path d="M3 -14 Q6 -18 9 -14" fill="none" stroke={ink} strokeWidth="2.4" />
              <path d="M-3 -1 Q0 7 3 -1 Z" fill="#FB7185" stroke={ink} strokeWidth="1.6" />
            </>
          ) : (
            <>
              <circle cx="-6" cy="-14" r="3.6" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <circle cx="6" cy="-14" r="3.6" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <circle cx="-5.5" cy="-14" r="1.9" fill={ink} />
              <circle cx="5.5" cy="-14" r="1.9" fill={ink} />
              <path d="M-4 -2 Q0 2 4 -2" fill="none" stroke={ink} strokeWidth="2" />
            </>
          )}
          {/* Accessory: bandana vs sailor cap */}
          {accAlt ? (
            <g transform="translate(0, -24)">
              <path d="M-12 2 C-12 -10 12 -10 12 2 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
              <rect x="-14" y="0" width="28" height="5" rx="2" fill="#3B82F6" stroke={ink} strokeWidth="2" />
            </g>
          ) : (
            <polygon points="-12,2 12,2 0,14" fill={palette.popAccent} stroke={ink} strokeWidth="2" />
          )}
          {/* Dog bone detail */}
          {!detailMissing && (
            <g transform="translate(18, 25) rotate(-12)">
              <rect x="-7" y="-2.5" width="14" height="5" fill="#FFFBEB" stroke={ink} strokeWidth="1.6" />
              <circle cx="-7" cy="-2.5" r="2.6" fill="#FFFBEB" stroke={ink} strokeWidth="1.4" />
              <circle cx="-7" cy="2.5" r="2.6" fill="#FFFBEB" stroke={ink} strokeWidth="1.4" />
              <circle cx="7" cy="-2.5" r="2.6" fill="#FFFBEB" stroke={ink} strokeWidth="1.4" />
              <circle cx="7" cy="2.5" r="2.6" fill="#FFFBEB" stroke={ink} strokeWidth="1.4" />
            </g>
          )}
          {detailAdded && <MicroSparkle x={18} y={-24} color="#FDE047" ink={ink} />}
        </g>
      );

    case 'cartoonOwl':
      return (
        <g>
          <ellipse cx="0" cy="30" rx="20" ry="5" fill={ink} opacity="0.2" />
          {/* Wings (pose_alt flaps wings out) */}
          <ellipse
            cx={poseAlt ? -24 : -18}
            cy={poseAlt ? 0 : 8}
            rx="8"
            ry="15"
            transform={poseAlt ? 'rotate(42 -24 0)' : 'rotate(10 -18 8)'}
            fill={c2}
            stroke={ink}
            strokeWidth="2.4"
          />
          <ellipse
            cx={poseAlt ? 24 : 18}
            cy={poseAlt ? 0 : 8}
            rx="8"
            ry="15"
            transform={poseAlt ? 'rotate(-42 24 0)' : 'rotate(-10 18 8)'}
            fill={c2}
            stroke={ink}
            strokeWidth="2.4"
          />
          {/* Ear tufts */}
          {!detailMissing && (
            <>
              <polygon points="-17,-20 -9,-14 -20,-8" fill={c1} stroke={ink} strokeWidth="2.2" />
              <polygon points="17,-20 9,-14 20,-8" fill={c1} stroke={ink} strokeWidth="2.2" />
            </>
          )}
          {/* Round body */}
          <ellipse cx="0" cy="4" rx="20" ry="25" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Belly oval with scalloped feathers */}
          <ellipse cx="0" cy="12" rx="13" ry="15" fill="#FEF3C7" stroke={ink} strokeWidth="1.8" />
          {variant !== 2 && (
            <path d="M-7 8 Q-3 12 0 8 Q3 12 7 8 M-6 15 Q-2 19 0 15 Q2 19 6 15" fill="none" stroke={ink} strokeWidth="1.8" />
          )}
          {variant === 2 && (
            <g fill={c2}>
              <circle cx="-5" cy="11" r="2.6" />
              <circle cx="5" cy="11" r="2.6" />
              <circle cx="0" cy="18" r="2.6" />
            </g>
          )}
          {/* Big Cartoon Owl Eyes */}
          <circle cx="-7.5" cy="-7" r="7.5" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
          <circle cx="7.5" cy="-7" r="7.5" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
          {exprAlt ? (
            <>
              <path d="M-12 -7 H-3" stroke={ink} strokeWidth="2.6" />
              <circle cx="7.5" cy="-7" r="3.4" fill={ink} />
              <circle cx="6.2" cy="-8.4" r="1.2" fill="#FFFFFF" />
            </>
          ) : (
            <>
              <circle cx="-7.5" cy="-7" r="3.4" fill={ink} />
              <circle cx="7.5" cy="-7" r="3.4" fill={ink} />
              <circle cx="-8.8" cy="-8.4" r="1.2" fill="#FFFFFF" />
              <circle cx="6.2" cy="-8.4" r="1.2" fill="#FFFFFF" />
            </>
          )}
          {/* Beak */}
          <polygon points="-4,-1 4,-1 0,6" fill="#F59E0B" stroke={ink} strokeWidth="1.8" />
          {/* Claws */}
          <path d="M-9 28 L-12 33 M-7 28 L-7 33 M7 28 L7 33 M9 28 L12 33" stroke="#F59E0B" strokeWidth="2.6" />
          {/* Accessory: round spectacles or wizard hat */}
          {accAlt && (
            <g transform="translate(0, -24)">
              <polygon points="-14,6 0,-18 14,6" fill={palette.popAccent} stroke={ink} strokeWidth="2.2" />
              <ellipse cx="0" cy="6" rx="18" ry="4.5" fill={palette.popAccent} stroke={ink} strokeWidth="2.2" />
              <circle cx="0" cy="-6" r="2.8" fill="#FDE047" />
            </g>
          )}
          {detailAdded && (
            <g transform="translate(0, 5)">
              <polygon points="-8,-3 0,0 -8,3" fill={palette.popAccent} stroke={ink} strokeWidth="1.5" />
              <polygon points="8,-3 0,0 8,3" fill={palette.popAccent} stroke={ink} strokeWidth="1.5" />
            </g>
          )}
        </g>
      );

    case 'cartoonFrog':
      return (
        <g>
          {/* Lily pad base */}
          <ellipse cx="0" cy="24" rx="28" ry="9" fill="#16A34A" stroke={ink} strokeWidth="2.4" />
          <polygon points="0,24 28,20 26,28" fill={palette.ground} stroke={ink} strokeWidth="1.6" />
          {/* Chubby green frog body */}
          <ellipse cx="0" cy="10" rx="20" ry="15" fill={c1} stroke={ink} strokeWidth="2.6" />
          <ellipse cx="0" cy="14" rx="13" ry="9" fill="#DCFCE7" />
          {/* Back legs */}
          <ellipse cx="-18" cy="18" rx="7" ry="6" fill={c1} stroke={ink} strokeWidth="2.2" />
          <ellipse cx="18" cy="18" rx="7" ry="6" fill={c1} stroke={ink} strokeWidth="2.2" />
          {/* Big perched cartoon eyes */}
          <circle cx="-10" cy="-7" r="8" fill={c1} stroke={ink} strokeWidth="2.4" />
          <circle cx="10" cy="-7" r="8" fill={c1} stroke={ink} strokeWidth="2.4" />
          <circle cx="-10" cy="-7" r="5" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          <circle cx="10" cy="-7" r="5" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          {exprAlt ? (
            <>
              <circle cx="-8.5" cy="-7" r="2.2" fill={ink} />
              <circle cx="8.5" cy="-7" r="2.2" fill={ink} />
              <path d="M-8 6 Q0 2 8 6" fill="none" stroke={ink} strokeWidth="2.2" />
            </>
          ) : (
            <>
              <circle cx="-10" cy="-7" r="2.4" fill={ink} />
              <circle cx="10" cy="-7" r="2.4" fill={ink} />
              <circle cx="-11" cy="-8.2" r="0.9" fill="#FFFFFF" />
              <circle cx="9" cy="-8.2" r="0.9" fill="#FFFFFF" />
              <path d="M-10 4 Q0 11 10 4" fill="none" stroke={ink} strokeWidth="2.2" />
            </>
          )}
          {/* Rosy cheeks */}
          {!detailMissing && (
            <>
              <circle cx="-13" cy="3" r="3" fill="#FDA4AF" opacity="0.85" />
              <circle cx="13" cy="3" r="3" fill="#FDA4AF" opacity="0.85" />
            </>
          )}
          {/* Pose alt: playful curled frog tongue sticking out! */}
          {poseAlt && (
            <path d="M2 7 C14 7 24 0 22 -8" fill="none" stroke="#F43F5E" strokeWidth="3.5" strokeLinecap="round" />
          )}
          {/* Accessory: little gold frog-prince crown */}
          {accAlt && (
            <polygon
              points="-8,-14 -10,-25 -4,-19 0,-27 4,-19 10,-25 8,-14"
              fill="#FACC15"
              stroke={ink}
              strokeWidth="1.8"
            />
          )}
          {variant === 1 && (
            <g fill={c2} opacity="0.7">
              <circle cx="-14" cy="11" r="2.6" />
              <circle cx="14" cy="11" r="2.6" />
            </g>
          )}
          {detailAdded && (
            <g transform="translate(-20, 22)">
              <circle cx="0" cy="0" r="6" fill="#F472B6" stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="0" r="2.4" fill="#FEF08A" />
            </g>
          )}
        </g>
      );

    case 'cartoonFox':
      return (
        <g>
          <ellipse cx="0" cy="30" rx="22" ry="6" fill={ink} opacity="0.2" />
          {/* Fluffy white-tipped tail */}
          <path
            d={poseAlt ? 'M12 20 C34 10 32 -14 14 -10' : 'M12 24 C34 26 36 4 22 2'}
            fill="none"
            stroke={ink}
            strokeWidth="13"
            strokeLinecap="round"
          />
          <path
            d={poseAlt ? 'M12 20 C34 10 32 -14 14 -10' : 'M12 24 C34 26 36 4 22 2'}
            fill="none"
            stroke={c1}
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          {!detailMissing && (
            <circle cx={poseAlt ? 16 : 22} cy={poseAlt ? -10 : 2} r="4.8" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          )}
          {/* Body */}
          <ellipse cx="0" cy="13" rx="15" ry="17" fill={c1} stroke={ink} strokeWidth="2.6" />
          <ellipse cx="0" cy="15" rx="8" ry="12" fill="#FFFBEB" />
          {/* Pointy Fox Ears */}
          <polygon points="-15,-14 -14,-34 -2,-20" fill={c1} stroke={ink} strokeWidth="2.4" />
          <polygon points="15,-14 14,-34 2,-20" fill={c1} stroke={ink} strokeWidth="2.4" />
          <polygon points="-12,-17 -11,-28 -5,-20" fill="#1E1B4B" />
          <polygon points="12,-17 11,-28 5,-20" fill="#1E1B4B" />
          {/* Fox Head */}
          <path d="M-18 -10 C-18 -23 18 -23 18 -10 C18 0 6 4 0 4 C-6 4 -18 0 -18 -10 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* White cheek fur */}
          <path d="M-17 -9 C-12 -10 -5 -4 0 4 C-8 4 -16 0 -17 -9 Z" fill="#FFFBEB" />
          <path d="M17 -9 C12 -10 5 -4 0 4 C8 4 16 0 17 -9 Z" fill="#FFFBEB" />
          <circle cx="0" cy="2" r="3" fill={ink} />
          {/* Eyes */}
          {exprAlt ? (
            <>
              <path d="M-10 -12 Q-6 -16 -2 -12" fill="none" stroke={ink} strokeWidth="2.4" />
              <path d="M2 -12 Q6 -16 10 -12" fill="none" stroke={ink} strokeWidth="2.4" />
            </>
          ) : (
            <>
              <circle cx="-7" cy="-12" r="3.4" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
              <circle cx="7" cy="-12" r="3.4" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
              <circle cx="-6.5" cy="-12" r="1.8" fill={ink} />
              <circle cx="6.5" cy="-12" r="1.8" fill={ink} />
            </>
          )}
          {/* Cozy striped scarf accessory */}
          {accAlt ? (
            <g>
              <rect x="-12" y="1" width="24" height="7" rx="3.5" fill={c2} stroke={ink} strokeWidth="2" />
              <rect x="4" y="5" width="7" height="14" rx="2" fill={c2} stroke={ink} strokeWidth="2" />
              <line x1="4" y1="11" x2="11" y2="11" stroke="#FDE047" strokeWidth="2.5" />
            </g>
          ) : (
            variant === 1 && <path d="M-10 3 H10" stroke={palette.popAccent} strokeWidth="3.5" />
          )}
          {detailAdded && <MicroLadybug x={-12} y={24} ink={ink} scale={0.9} />}
        </g>
      );

    case 'cartoonCrab':
      return (
        <g>
          <ellipse cx="0" cy="22" rx="24" ry="5" fill={ink} opacity="0.2" />
          {/* Scuttling crab legs */}
          {[-1, 1].map((dir) => (
            <g key={dir} stroke={ink} strokeWidth="2.6" fill="none">
              <path d={`M${dir * 16} 10 L${dir * 26} 14 L${dir * 28} 20`} />
              <path d={`M${dir * 14} 14 L${dir * 22} 20 L${dir * 23} 25`} />
            </g>
          ))}
          {/* Raised Claws (poseAlt lowers right claw) */}
          <g>
            <path d="M-16 0 L-26 -14" stroke={ink} strokeWidth="4" />
            <path d="M-26 -14 C-36 -18 -34 -30 -24 -26 L-27 -18 L-20 -26 C-14 -20 -18 -10 -26 -14 Z" fill={c1} stroke={ink} strokeWidth="2.2" />
          </g>
          <g transform={poseAlt ? 'translate(0, 14) rotate(25 18 0)' : ''}>
            <path d="M16 0 L26 -14" stroke={ink} strokeWidth="4" />
            <path d="M26 -14 C36 -18 34 -30 24 -26 L27 -18 L20 -26 C14 -20 18 -10 26 -14 Z" fill={c1} stroke={ink} strokeWidth="2.2" />
          </g>
          {/* Eye stalks */}
          <line x1="-8" y1="-6" x2="-10" y2="-18" stroke={ink} strokeWidth="3" />
          <line x1="8" y1="-6" x2="10" y2="-18" stroke={ink} strokeWidth="3" />
          <circle cx="-10" cy="-20" r="5.5" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          <circle cx="10" cy="-20" r="5.5" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          <circle cx={exprAlt ? -11.5 : -9.5} cy="-20" r="2.4" fill={ink} />
          <circle cx={exprAlt ? 11.5 : 9.5} cy="-20" r="2.4" fill={ink} />
          {/* Shell Body */}
          <ellipse cx="0" cy="6" rx="22" ry="14" fill={c1} stroke={ink} strokeWidth="2.8" />
          <path d="M-14 -2 Q0 -7 14 -2" fill="none" stroke="#FFFFFF" strokeWidth="2.8" opacity="0.55" />
          {/* Pattern dots on shell */}
          {variant === 1 && (
            <g fill={c2} opacity="0.85">
              <circle cx="-9" cy="3" r="3" />
              <circle cx="9" cy="3" r="3" />
              <circle cx="0" cy="1" r="2.5" />
            </g>
          )}
          {/* Mouth */}
          {exprAlt ? (
            <circle cx="0" cy="10" r="3.5" fill={ink} />
          ) : (
            <path d="M-8 8 Q0 15 8 8" fill="none" stroke={ink} strokeWidth="2.4" />
          )}
          {/* Accessory: tiny pirate bandana or sunglasses */}
          {accAlt && (
            <g>
              <rect x="-15" y="-23" width="11" height="6" rx="2" fill="#1E293B" stroke={ink} strokeWidth="1.5" />
              <rect x="4" y="-23" width="11" height="6" rx="2" fill="#1E293B" stroke={ink} strokeWidth="1.5" />
              <line x1="-4" y1="-20" x2="4" y2="-20" stroke={ink} strokeWidth="2" />
            </g>
          )}
          {!detailMissing && <circle cx="0" cy="-12" r="2.6" fill="#38BDF8" stroke={ink} strokeWidth="1.2" />}
          {detailAdded && (
            <g fill="#E0F2FE" stroke={ink} strokeWidth="1.4">
              <circle cx="14" cy="-32" r="4" />
              <circle cx="21" cy="-38" r="2.6" />
            </g>
          )}
        </g>
      );

    case 'cartoonParrot':
      return (
        <g>
          {/* Wooden perch */}
          <line x1="-22" y1="26" x2="22" y2="26" stroke="#78350F" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="-22" y1="26" x2="22" y2="26" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          {/* Long colorful tail feathers */}
          <path d="M-6 22 L-16 42 L-6 36 L-2 44 L4 22 Z" fill={c2} stroke={ink} strokeWidth="2.2" />
          {/* Body */}
          <ellipse cx="0" cy="6" rx="15" ry="20" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Wing (poseAlt lifts wing) */}
          <path
            d={poseAlt ? 'M-8 0 C-30 -16 -32 8 -10 14 Z' : 'M-12 -2 C-22 6 -18 22 -4 20 C-2 10 -4 2 -12 -2 Z'}
            fill={c2}
            stroke={ink}
            strokeWidth="2.4"
          />
          {/* Crest feathers (detailMissing hides top crest) */}
          {!detailMissing && (
            <path d="M-2 -18 Q-8 -30 -1 -28 Q4 -34 7 -22" fill={accent} stroke={ink} strokeWidth="2" />
          )}
          {/* Head */}
          <circle cx="4" cy="-10" r="12" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* White face patch */}
          <ellipse cx="8" cy="-10" rx="7" ry="6" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          {/* Eye */}
          {exprAlt ? (
            <path d="M6 -11 Q9 -14 12 -11" fill="none" stroke={ink} strokeWidth="2.2" />
          ) : (
            <circle cx="9" cy="-11" r="2.6" fill={ink} />
          )}
          {/* Curved Cartoon Beak */}
          <path d="M14 -13 C26 -13 26 -2 15 -2 Z" fill="#FACC15" stroke={ink} strokeWidth="2.2" />
          <path d="M14 -5 C21 -5 20 1 13 0 Z" fill="#F59E0B" stroke={ink} strokeWidth="1.8" />
          {/* Accessory: Pirate Eye Patch or Miniature Tricorne Hat */}
          {accAlt && (
            <g transform="translate(3, -22)">
              <path d="M-13 4 Q0 -12 13 4 Z" fill="#1E1B4B" stroke={ink} strokeWidth="2" />
              <circle cx="0" cy="-2" r="2.8" fill="#FACC15" />
            </g>
          )}
          {variant === 1 && <path d="M-12 6 H4" stroke="#FACC15" strokeWidth="3.5" />}
          {detailAdded && <MicroSparkle x={22} y={-24} color="#FDE047" ink={ink} />}
        </g>
      );

    case 'cartoonPenguin':
      return (
        <g>
          <ellipse cx="0" cy="30" rx="20" ry="5.5" fill={ink} opacity="0.2" />
          {/* Orange flippers / feet */}
          <ellipse cx="-9" cy="27" rx="7.5" ry="4" fill="#F97316" stroke={ink} strokeWidth="2.2" />
          <ellipse cx="9" cy="27" rx="7.5" ry="4" fill="#F97316" stroke={ink} strokeWidth="2.2" />
          {/* Wings (poseAlt raises wings happily) */}
          <ellipse
            cx={poseAlt ? -22 : -18}
            cy={poseAlt ? -2 : 8}
            rx="6"
            ry="13"
            transform={poseAlt ? 'rotate(50 -22 -2)' : 'rotate(16 -18 8)'}
            fill="#1E293B"
            stroke={ink}
            strokeWidth="2.4"
          />
          <ellipse
            cx={poseAlt ? 22 : 18}
            cy={poseAlt ? -2 : 8}
            rx="6"
            ry="13"
            transform={poseAlt ? 'rotate(-50 22 -2)' : 'rotate(-16 18 8)'}
            fill="#1E293B"
            stroke={ink}
            strokeWidth="2.4"
          />
          {/* Body */}
          <ellipse cx="0" cy="4" rx="18" ry="24" fill="#1E293B" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="0" cy="9" rx="12" ry="17" fill="#FFFFFF" />
          {/* Eyes */}
          {exprAlt ? (
            <>
              <path d="M-10 -9 Q-7 -13 -4 -9" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
              <path d="M4 -9 Q7 -13 10 -9" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
            </>
          ) : (
            <>
              <circle cx="-7" cy="-9" r="3.6" fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
              <circle cx="7" cy="-9" r="3.6" fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
              <circle cx="-6.5" cy="-9" r="1.8" fill={ink} />
              <circle cx="6.5" cy="-9" r="1.8" fill={ink} />
            </>
          )}
          {/* Beak */}
          <polygon points="-5,-3 5,-3 0,4" fill="#F97316" stroke={ink} strokeWidth="1.8" />
          {/* Scarf */}
          {!detailMissing && (
            <g>
              <rect x="-13" y="2" width="26" height="7" rx="3.5" fill={c1} stroke={ink} strokeWidth="2" />
              <rect x="4" y="6" width="7" height="13" rx="2" fill={c1} stroke={ink} strokeWidth="2" />
            </g>
          )}
          {/* Accessory: Pom-pom winter beanie */}
          {accAlt && (
            <g transform="translate(0, -18)">
              <path d="M-14 4 C-14 -12 14 -12 14 4 Z" fill={c2} stroke={ink} strokeWidth="2.2" />
              <rect x="-15" y="1" width="30" height="5" rx="2.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <circle cx="0" cy="-10" r="4.8" fill="#FDE047" stroke={ink} strokeWidth="1.8" />
            </g>
          )}
          {variant === 1 && <circle cx="0" cy="14" r="3.5" fill={c2} stroke={ink} strokeWidth="1.4" />}
          {detailAdded && <MicroSparkle x={18} y={-20} color="#38BDF8" ink={ink} />}
        </g>
      );

    case 'cartoonChef':
      return (
        <g>
          <ellipse cx="0" cy="34" rx="22" ry="6" fill={ink} opacity="0.2" />
          {/* Chef Coat Body */}
          <path d="M-18 32 L-15 4 C-15 -2 15 -2 15 4 L18 32 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.6" />
          {/* Double-breasted buttons (detailMissing removes buttons) */}
          {!detailMissing && (
            <g fill={ink}>
              <circle cx="-5" cy="12" r="2" />
              <circle cx="5" cy="12" r="2" />
              <circle cx="-5" cy="20" r="2" />
              <circle cx="5" cy="20" r="2" />
            </g>
          )}
          {/* Neckerchief / Bowtie (accessory_swap) */}
          {accAlt ? (
            <g transform="translate(0, 4)">
              <polygon points="-10,-4 0,0 -10,4" fill={c2} stroke={ink} strokeWidth="1.8" />
              <polygon points="10,-4 0,0 10,4" fill={c2} stroke={ink} strokeWidth="1.8" />
              <circle cx="0" cy="0" r="2.8" fill="#FACC15" stroke={ink} strokeWidth="1.4" />
            </g>
          ) : (
            <polygon points="-11,2 11,2 0,11" fill={c1} stroke={ink} strokeWidth="2" />
          )}
          {/* Holding wooden spoon (poseAlt waves spoon up) */}
          <g transform={poseAlt ? 'translate(22, 2) rotate(-32)' : 'translate(22, 16) rotate(18)'}>
            <line x1="0" y1="12" x2="0" y2="-10" stroke="#92400E" strokeWidth="3.8" />
            <ellipse cx="0" cy="-14" rx="5.5" ry="7" fill="#D97706" stroke={ink} strokeWidth="2" />
          </g>
          {/* Head */}
          <circle cx="0" cy="-10" r="13.5" fill="#FDE68A" stroke={ink} strokeWidth="2.6" />
          {/* Cheeks */}
          <circle cx="-8.5" cy="-7" r="2.6" fill="#FDA4AF" opacity="0.85" />
          <circle cx="8.5" cy="-7" r="2.6" fill="#FDA4AF" opacity="0.85" />
          {/* Eyes & Iconic Curled Moustache */}
          {exprAlt ? (
            <>
              <circle cx="-5" cy="-12" r="2.2" fill={ink} />
              <path d="M2 -12 Q5 -15 8 -12" fill="none" stroke={ink} strokeWidth="2.2" />
              <circle cx="0" cy="-4" r="2.8" fill="#EF4444" stroke={ink} strokeWidth="1.3" />
            </>
          ) : (
            <>
              <circle cx="-5" cy="-12" r="2.2" fill={ink} />
              <circle cx="5" cy="-12" r="2.2" fill={ink} />
              <path
                d="M0 -6 C-4 -9 -10 -7 -11 -4 C-8 -2 -3 -3 0 -5 C3 -3 8 -2 11 -4 C10 -7 4 -9 0 -6 Z"
                fill="#451A03"
                stroke={ink}
                strokeWidth="1.4"
              />
            </>
          )}
          {/* Puffy Chef Toque Hat */}
          <path
            d="M-13 -20 C-20 -26 -16 -38 -7 -36 C-5 -44 5 -44 7 -36 C16 -38 20 -26 13 -20 Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.4"
          />
          <rect x="-13" y="-23" width="26" height="6" rx="2" fill={variant === 1 ? c1 : '#F1F5F9'} stroke={ink} strokeWidth="2" />
          {detailAdded && (
            <circle cx="0" cy="-31" r="4" fill={palette.popAccent} stroke={ink} strokeWidth="1.4" />
          )}
        </g>
      );

    case 'cartoonRobot':
      return (
        <g>
          <ellipse cx="0" cy="34" rx="22" ry="5.5" fill={ink} opacity="0.2" />
          {/* Legs */}
          <rect x="-11" y="20" width="8" height="12" rx="2" fill={c2} stroke={ink} strokeWidth="2.2" />
          <rect x="3" y="20" width="8" height="12" rx="2" fill={c2} stroke={ink} strokeWidth="2.2" />
          {/* Arms (poseAlt waves left arm up) */}
          <path
            d={poseAlt ? 'M-18 4 L-28 -10' : 'M-18 4 L-26 16'}
            stroke={ink}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M18 4 L26 16" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          {/* Torso */}
          <rect x="-18" y="-2" width="36" height="24" rx="6" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Chest screen */}
          <rect x="-11" y="3" width="22" height="13" rx="3" fill="#0F172A" stroke={ink} strokeWidth="1.8" />
          {variant === 0 && (
            <path d="M-8 10 L-4 6 L0 12 L4 7 L8 10" fill="none" stroke="#4ADE80" strokeWidth="2" />
          )}
          {variant === 1 && (
            <g>
              <circle cx="-5" cy="9.5" r="3" fill="#F43F5E" />
              <circle cx="5" cy="9.5" r="3" fill="#FACC15" />
            </g>
          )}
          {variant === 2 && (
            <path d="M-7 9.5 H7 M0 5.5 V13.5" stroke="#38BDF8" strokeWidth="2.2" />
          )}
          {/* Antenna */}
          {!detailMissing && (
            <g>
              <line x1="0" y1="-28" x2="0" y2="-38" stroke={ink} strokeWidth="2.8" />
              <circle cx="0" cy="-40" r="4.5" fill={accAlt ? '#4ADE80' : '#EF4444'} stroke={ink} strokeWidth="1.8" />
            </g>
          )}
          {/* Boxy Head */}
          <rect x="-16" y="-28" width="32" height="24" rx="6" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Eyes & Mouth */}
          {exprAlt ? (
            <>
              <path d="M-10 -18 L-4 -18 M4 -18 L10 -18" stroke="#FACC15" strokeWidth="3.2" />
              <circle cx="0" cy="-10" r="3" fill="#FACC15" stroke={ink} strokeWidth="1.2" />
            </>
          ) : (
            <>
              <circle cx="-6.5" cy="-18" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.8" />
              <circle cx="6.5" cy="-18" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.8" />
              <rect x="-8" y="-11" width="16" height="4" rx="2" fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
            </>
          )}
          {accAlt && (
            <g transform="translate(0, -1)">
              <polygon points="-9,-3 0,0 -9,3" fill={palette.popAccent} stroke={ink} strokeWidth="1.5" />
              <polygon points="9,-3 0,0 9,3" fill={palette.popAccent} stroke={ink} strokeWidth="1.5" />
            </g>
          )}
          {detailAdded && <MicroSparkle x={22} y={-32} color="#FDE047" ink={ink} />}
        </g>
      );

    case 'seagull':
      return (
        <g>
          {/* Legs */}
          {!detailMissing && (
            <g stroke="#F97316" strokeWidth="2.6">
              <line x1="-3" y1="13" x2="-5" y2="23" />
              <line x1="5" y1="13" x2="7" y2="23" />
            </g>
          )}
          {/* Plump cartoon gull body */}
          <ellipse cx="0" cy="4" rx="19" ry="11" fill="#FFFFFF" stroke={ink} strokeWidth="2.5" />
          {/* Wing (poseAlt lifts wing high) */}
          <path
            d={
              poseAlt
                ? 'M-14 -2 C-16 -24 6 -24 10 2 Z'
                : 'M-14 2 C-4 -10 10 -6 12 6 C2 10 -8 8 -14 2 Z'
            }
            fill={c2}
            stroke={ink}
            strokeWidth="2.3"
          />
          {/* Head */}
          <circle cx="15" cy="-5" r="8.5" fill="#FFFFFF" stroke={ink} strokeWidth="2.5" />
          {/* Beak */}
          <polygon points="22,-7 34,-3 22,1" fill={c1} stroke={ink} strokeWidth="2" />
          {/* Eye */}
          {exprAlt ? (
            <path d="M14 -7 Q17 -10 20 -7" fill="none" stroke={ink} strokeWidth="2.2" />
          ) : (
            <circle cx="17" cy="-7" r="2.2" fill={ink} />
          )}
          {/* Accessory: little striped sailor cap */}
          {accAlt && (
            <g transform="translate(15, -14)">
              <path d="M-7 2 C-7 -6 7 -6 7 2 Z" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <rect x="-8" y="0" width="16" height="3.5" rx="1.5" fill="#2563EB" stroke={ink} strokeWidth="1.5" />
            </g>
          )}
          {variant === 1 && <path d="M-19 2 L-28 -3 L-26 6 Z" fill={c2} stroke={ink} strokeWidth="2" />}
          {detailAdded && (
            <g transform="translate(32, 0)">
              <ellipse cx="0" cy="0" rx="5" ry="2.8" fill="#38BDF8" stroke={ink} strokeWidth="1.3" />
              <polygon points="4,0 9,-3 9,3" fill="#38BDF8" stroke={ink} strokeWidth="1.2" />
            </g>
          )}
        </g>
      );

    case 'butterfly':
      return (
        <g>
          {/* Upper wings */}
          <path
            d={poseAlt ? 'M0 0 C-14 -26 -30 -16 -22 2 C-14 10 -4 8 0 4 Z' : 'M0 0 C-20 -22 -34 -8 -24 8 C-16 16 -6 10 0 4 Z'}
            fill={c1}
            stroke={ink}
            strokeWidth="2.3"
          />
          <path
            d={poseAlt ? 'M0 0 C14 -26 30 -16 22 2 C14 10 4 8 0 4 Z' : 'M0 0 C20 -22 34 -8 24 8 C16 16 6 10 0 4 Z'}
            fill={c1}
            stroke={ink}
            strokeWidth="2.3"
          />
          {/* Lower wings */}
          <path d="M0 4 C-18 10 -24 26 -10 28 C-2 29 0 14 0 4 Z" fill={c2} stroke={ink} strokeWidth="2.3" />
          <path d="M0 4 C18 10 24 26 10 28 C2 29 0 14 0 4 Z" fill={c2} stroke={ink} strokeWidth="2.3" />
          {/* Wing spots / pattern */}
          {!detailMissing && (
            <>
              <circle cx="-14" cy="-4" r={variant === 1 ? 5.5 : 3.8} fill="#FEF08A" stroke={ink} strokeWidth="1.4" />
              <circle cx="14" cy="-4" r={variant === 1 ? 5.5 : 3.8} fill="#FEF08A" stroke={ink} strokeWidth="1.4" />
            </>
          )}
          {variant === 2 && (
            <>
              <circle cx="-9" cy="17" r="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
              <circle cx="9" cy="17" r="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
            </>
          )}
          {/* Body & Antennae */}
          <rect x="-3" y="-10" width="6" height="28" rx="3" fill={ink} />
          <path d="M-2 -10 Q-10 -22 -14 -18 M2 -10 Q10 -22 14 -18" fill="none" stroke={ink} strokeWidth="2" />
          <circle cx="-14" cy="-18" r="2.2" fill={accent} stroke={ink} strokeWidth="1.2" />
          <circle cx="14" cy="-18" r="2.2" fill={accent} stroke={ink} strokeWidth="1.2" />
          {detailAdded && <MicroSparkle x={0} y={-24} color="#FDE047" ink={ink} />}
        </g>
      );

    case 'beeHive':
      return (
        <g>
          {/* Branch stub */}
          <line x1="-22" y1="-26" x2="22" y2="-26" stroke="#78350F" strokeWidth="5.5" />
          <line x1="-22" y1="-26" x2="22" y2="-26" stroke={ink} strokeWidth="1.6" />
          {/* Tiered cartoon golden beehive */}
          <ellipse cx="0" cy="-14" rx="14" ry="8" fill={c1} stroke={ink} strokeWidth="2.4" />
          <ellipse cx="0" cy="-3" rx="20" ry="9" fill={c1} stroke={ink} strokeWidth="2.4" />
          <ellipse cx="0" cy="9" rx="18" ry="9" fill={c1} stroke={ink} strokeWidth="2.4" />
          <ellipse cx="0" cy="19" rx="12" ry="7" fill={c1} stroke={ink} strokeWidth="2.4" />
          {/* Entrance hole */}
          <ellipse cx="0" cy="4" rx="5.5" ry="6.5" fill={ink} />
          {/* Dripping honey */}
          {variant === 1 && (
            <path d="M-12 14 Q-12 24 -8 24 Q-4 24 -4 14" fill="#F59E0B" stroke={ink} strokeWidth="1.6" />
          )}
          {/* Cute buzzing cartoon bee (detailMissing hides bee; poseAlt moves bee to opposite side) */}
          {!detailMissing && (
            <g transform={poseAlt ? 'translate(-24, -4)' : 'translate(24, -8)'}>
              <ellipse cx="-2" cy="-5" rx="4" ry="3" fill="#E0F2FE" stroke={ink} strokeWidth="1.3" />
              <ellipse cx="2" cy="-5" rx="4" ry="3" fill="#E0F2FE" stroke={ink} strokeWidth="1.3" />
              <ellipse cx="0" cy="0" rx="6.5" ry="4.5" fill="#FACC15" stroke={ink} strokeWidth="1.8" />
              <line x1="-2" y1="-4" x2="-2" y2="4" stroke={ink} strokeWidth="2" />
              <line x1="2" y1="-4" x2="2" y2="4" stroke={ink} strokeWidth="2" />
            </g>
          )}
          {detailAdded && (
            <g transform="translate(-18, 16)">
              <circle cx="0" cy="0" r="5" fill="#F472B6" stroke={ink} strokeWidth="1.5" />
              <circle cx="0" cy="0" r="2" fill="#FDE047" />
            </g>
          )}
        </g>
      );

    /* =====================================================================
       NATURE & BOTANICAL CARTOON PROPS
    ===================================================================== */
    case 'pottedMonstera':
      return (
        <g>
          <ellipse cx="0" cy="42" rx="22" ry="5.5" fill={ink} opacity="0.2" />
          {/* Lush cel-shaded leaves */}
          <path d="M0 8 C-30 -8 -40 -34 -18 -44 C-4 -50 4 -28 0 8 Z" fill={c1} stroke={ink} strokeWidth="2.5" />
          <path d="M0 8 C30 -8 40 -34 18 -44 C4 -50 -4 -28 0 8 Z" fill={c2} stroke={ink} strokeWidth="2.5" />
          <path d="M0 6 C-14 -24 -12 -50 0 -58 C12 -50 14 -24 0 6 Z" fill={c1} stroke={ink} strokeWidth="2.5" />
          {/* Leaf veins */}
          <path d="M0 4 L-16 -32 M0 4 L16 -32 M0 2 L0 -46" stroke={ink} strokeWidth="1.8" opacity="0.55" />
          {/* Terracotta Pot */}
          <path d="M-21 8 H21 L16 40 H-16 Z" fill={accent} stroke={ink} strokeWidth="2.6" />
          <rect x="-25" y="2" width="50" height="10" rx="4" fill={accent} stroke={ink} strokeWidth="2.5" />
          <line x1="-18" y1="6" x2="8" y2="6" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.45" />
          {/* Pot patterns */}
          {variant === 1 && <path d="M-18 22 L-10 17 L-2 22 L6 17 L14 22" fill="none" stroke="#FEF08A" strokeWidth="3" />}
          {variant === 2 && (
            <g fill="#FEF08A" stroke={ink} strokeWidth="1.3">
              <circle cx="-9" cy="24" r="3.4" />
              <circle cx="0" cy="24" r="3.4" />
              <circle cx="9" cy="24" r="3.4" />
            </g>
          )}
          {/* Little blossom on center leaf */}
          {!detailMissing && (
            <g transform="translate(0, -56)">
              <circle cx="0" cy="0" r="6" fill={palette.popAccent} stroke={ink} strokeWidth="1.8" />
              <circle cx="0" cy="0" r="2.4" fill="#FEF08A" />
            </g>
          )}
          {detailAdded && <MicroLadybug x={14} y={-24} ink={ink} />}
        </g>
      );

    case 'pineTree':
      return (
        <g>
          <ellipse cx="0" cy="48" rx="28" ry="6" fill={ink} opacity="0.2" />
          <rect x="-7" y="24" width="14" height="24" rx="2" fill="#78350F" stroke={ink} strokeWidth="2.5" />
          {/* 3 plump scalloped cartoon pine tiers */}
          <path d="M0 -12 L-40 30 Q-20 24 0 32 Q20 24 40 30 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          <path d="M0 -34 L-33 10 Q-16 4 0 12 Q16 4 33 10 Z" fill={c2} stroke={ink} strokeWidth="2.6" />
          <path d="M0 -56 L-25 -12 Q-12 -18 0 -10 Q12 -18 25 -12 Z" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Snow or berries */}
          {!detailMissing && (
            <path d="M0 -56 L-12 -34 Q0 -40 12 -34 Z" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          )}
          {variant === 1 && (
            <g fill={palette.popAccent} stroke={ink} strokeWidth="1.4">
              <circle cx="-12" cy="-18" r="3.8" />
              <circle cx="12" cy="2" r="3.8" />
              <circle cx="-14" cy="20" r="3.8" />
            </g>
          )}
          {variant === 2 && (
            <g fill="#FDE047" stroke={ink} strokeWidth="1.4">
              <circle cx="8" cy="-16" r="3.6" />
              <circle cx="-10" cy="4" r="3.6" />
              <circle cx="14" cy="20" r="3.6" />
            </g>
          )}
          {detailAdded && (
            <path
              d="M0 -68 L3 -61 L10 -61 L4.5 -56.5 L6.5 -50 L0 -54 L-6.5 -50 L-4.5 -56.5 L-10 -61 L-3 -61 Z"
              fill="#FACC15"
              stroke={ink}
              strokeWidth="1.6"
            />
          )}
        </g>
      );

    case 'saguaro':
      return (
        <g>
          <ellipse cx="0" cy="44" rx="22" ry="5.5" fill={ink} opacity="0.2" />
          {/* Left cactus arm */}
          <path d="M-8 4 H-24 C-28 4 -30 0 -30 -8 V-24" fill="none" stroke={ink} strokeWidth="15" strokeLinecap="round" />
          <path d="M-8 4 H-24 C-28 4 -30 0 -30 -8 V-24" fill="none" stroke={c1} strokeWidth="9.5" strokeLinecap="round" />
          {/* Right cactus arm (poseAlt moves arm much lower) */}
          <path
            d={poseAlt ? 'M8 14 H24 C28 14 30 10 30 2 V-8' : 'M8 -6 H24 C28 -6 30 -10 30 -18 V-30'}
            fill="none"
            stroke={ink}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d={poseAlt ? 'M8 14 H24 C28 14 30 10 30 2 V-8' : 'M8 -6 H24 C28 -6 30 -10 30 -18 V-30'}
            fill="none"
            stroke={c1}
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          {/* Main trunk */}
          <rect x="-10" y="-40" width="20" height="84" rx="10" fill={c1} stroke={ink} strokeWidth="2.6" />
          {/* Vertical ribs */}
          <line x1="-3" y1="-34" x2="-3" y2="38" stroke={ink} strokeWidth="1.4" opacity="0.4" />
          <line x1="4" y1="-34" x2="4" y2="38" stroke={ink} strokeWidth="1.4" opacity="0.4" />
          {/* Cactus flower on top (detailMissing hides flower) */}
          {!detailMissing && (
            <g transform="translate(0, -44)">
              <circle cx="0" cy="0" r="6.5" fill={c2} stroke={ink} strokeWidth="1.8" />
              <circle cx="0" cy="0" r="2.6" fill="#FDE047" />
            </g>
          )}
          {/* Accessory: cute tiny sombrero on the cactus! */}
          {accAlt && (
            <g transform="translate(0, -40)">
              <ellipse cx="0" cy="2" rx="18" ry="5" fill="#FACC15" stroke={ink} strokeWidth="2" />
              <path d="M-9 2 C-9 -12 9 -12 9 2 Z" fill="#EF4444" stroke={ink} strokeWidth="2" />
            </g>
          )}
          {/* Cute cartoon face on variant 1 or exprAlt */}
          {exprAlt && (
            <g>
              <circle cx="-4" cy="-14" r="2.2" fill={ink} />
              <circle cx="4" cy="-14" r="2.2" fill={ink} />
              <path d="M-4 -8 Q0 -4 4 -8" fill="none" stroke={ink} strokeWidth="2" />
            </g>
          )}
          {detailAdded && <MicroLadybug x={-26} y={-24} ink={ink} />}
        </g>
      );

    case 'mushroomCluster':
      return (
        <g>
          <ellipse cx="0" cy="26" rx="28" ry="6" fill={ink} opacity="0.2" />
          {/* Small side mushroom */}
          <g transform="translate(18, 8)">
            <rect x="-5" y="0" width="10" height="16" rx="4" fill="#FEF3C7" stroke={ink} strokeWidth="2.2" />
            <path d="M-15 2 C-15 -14 15 -14 15 2 Z" fill={c2} stroke={ink} strokeWidth="2.2" />
            <circle cx="-4" cy="-4" r="2.5" fill="#FFFFFF" />
            <circle cx="5" cy="-3" r="2.2" fill="#FFFFFF" />
          </g>
          {/* Main big storybook toadstool */}
          <rect x="-10" y="-2" width="20" height="28" rx="6" fill="#FFFBEB" stroke={ink} strokeWidth="2.6" />
          <path d="M-28 2 C-28 -26 28 -26 28 2 Z" fill={c1} stroke={ink} strokeWidth="2.8" />
          {/* Spots (detailMissing removes spots!) */}
          {!detailMissing && (
            <g fill="#FFFFFF" stroke={ink} strokeWidth="1.4">
              <circle cx="-12" cy="-7" r="4.5" />
              <circle cx="2" cy="-13" r="5" />
              <circle cx="14" cy="-6" r="4" />
            </g>
          )}
          {/* Grass blades */}
          <path d="M-24 25 Q-20 14 -14 25 M24 25 Q28 15 32 25" fill="none" stroke="#16A34A" strokeWidth="3.2" />
          {variant === 1 && <path d="M-12 24 H12" stroke="#16A34A" strokeWidth="3" />}
          {detailAdded && <MicroLadybug x={-14} y={-17} ink={ink} />}
        </g>
      );

    case 'flowerBox':
      return (
        <g>
          <rect x="-34" y="2" width="68" height="22" rx="4" fill={accent} stroke={ink} strokeWidth="2.6" />
          <line x1="-32" y1="10" x2="32" y2="10" stroke={ink} strokeWidth="1.8" opacity="0.45" />
          {(variant === 2 ? [-23, -8, 8, 23] : [-21, 0, 21]).map((fx, i) => (
            <g key={fx} transform={`translate(${fx}, -8)`}>
              <line x1="0" y1="10" x2="0" y2="-2" stroke="#16A34A" strokeWidth="3.2" />
              <ellipse cx="-5" cy="4" rx="4.5" ry="2.2" transform="rotate(-25 -5 4)" fill="#22C55E" stroke={ink} strokeWidth="1.2" />
              {!(detailMissing && i === 1) && (
                <>
                  <circle cx="0" cy="-6" r="8" fill={i % 2 === 1 ? c2 : c1} stroke={ink} strokeWidth="2" />
                  <circle cx="0" cy="-6" r="3.2" fill="#FEF08A" stroke={ink} strokeWidth="1.2" />
                </>
              )}
            </g>
          ))}
          {detailAdded && <MicroLadybug x={20} y={13} ink={ink} scale={0.9} />}
        </g>
      );

    case 'sunflowerPot':
      return (
        <g>
          <ellipse cx="0" cy="36" rx="20" ry="5" fill={ink} opacity="0.2" />
          <path d="M0 10 Q-4 -8 0 -22" fill="none" stroke="#16A34A" strokeWidth="5" />
          <ellipse cx="-10" cy="-4" rx="8" ry="4.5" transform="rotate(-25 -10 -4)" fill="#22C55E" stroke={ink} strokeWidth="2" />
          <ellipse cx="10" cy="-2" rx="8" ry="4.5" transform="rotate(25 10 -2)" fill="#22C55E" stroke={ink} strokeWidth="2" />
          {/* Sunflower petals */}
          <g transform="translate(0, -26)">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-14"
                rx="5"
                ry="8.5"
                fill={c1}
                stroke={ink}
                strokeWidth="1.8"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="11" fill="#78350F" stroke={ink} strokeWidth="2.4" />
            {/* Cute smiling sunflower face */}
            {exprAlt ? (
              <>
                <circle cx="-3.5" cy="-2" r="1.8" fill="#FEF08A" />
                <path d="M1.5 -2 Q4 -5 6.5 -2" fill="none" stroke="#FEF08A" strokeWidth="1.8" />
                <circle cx="0" cy="4" r="2.2" fill="#FEF08A" />
              </>
            ) : (
              <>
                <circle cx="-3.5" cy="-2" r="1.8" fill="#FEF08A" />
                <circle cx="3.5" cy="-2" r="1.8" fill="#FEF08A" />
                <path d="M-4 3 Q0 7 4 3" fill="none" stroke="#FEF08A" strokeWidth="1.8" />
              </>
            )}
          </g>
          {/* Pot */}
          <path d="M-16 10 H16 L12 34 H-12 Z" fill={c2} stroke={ink} strokeWidth="2.4" />
          <rect x="-19" y="5" width="38" height="7" rx="3" fill={c2} stroke={ink} strokeWidth="2.2" />
          {!detailMissing && <path d="M-13 21 H13" stroke="#FEF08A" strokeWidth="3" />}
          {detailAdded && <MicroLadybug x={-12} y={-24} ink={ink} scale={0.85} />}
        </g>
      );

    case 'palmTree':
      return (
        <g>
          <ellipse cx="0" cy="52" rx="22" ry="5.5" fill={ink} opacity="0.2" />
          {/* Curved cartoon palm trunk */}
          <path d="M-4 50 Q-14 8 2 -28" fill="none" stroke={ink} strokeWidth="15" strokeLinecap="round" />
          <path d="M-4 50 Q-14 8 2 -28" fill="none" stroke="#B45309" strokeWidth="9.5" strokeLinecap="round" />
          {/* Palm fronds */}
          <g transform="translate(2, -30)">
            <path d="M0 0 C-22 -16 -42 -6 -44 10 C-26 2 -12 4 0 0 Z" fill={c1} stroke={ink} strokeWidth="2.4" />
            <path d="M0 0 C22 -16 42 -6 44 10 C26 2 12 4 0 0 Z" fill={c1} stroke={ink} strokeWidth="2.4" />
            <path d="M0 0 C-16 -26 -34 -24 -40 -12 C-22 -12 -10 -4 0 0 Z" fill={c2} stroke={ink} strokeWidth="2.4" />
            <path d="M0 0 C16 -26 34 -24 40 -12 C22 -12 10 -4 0 0 Z" fill={c2} stroke={ink} strokeWidth="2.4" />
            {/* Coconuts (detailMissing removes coconuts!) */}
            {!detailMissing && (
              <g fill="#78350F" stroke={ink} strokeWidth="2">
                <circle cx="-6" cy="6" r="5.5" />
                <circle cx="6" cy="7" r="5.5" />
              </g>
            )}
          </g>
          {detailAdded && (
            <g transform="translate(18, -38)">
              <circle cx="0" cy="0" r="5.5" fill="#FB7185" stroke={ink} strokeWidth="1.6" />
              <circle cx="0" cy="0" r="2.2" fill="#FEF08A" />
            </g>
          )}
        </g>
      );

    default:
      return null;
  }
}
