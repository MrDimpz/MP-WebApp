import React from 'react';
import type { PuzzleTheme, ThemePalette } from '../types/game';

interface CartoonBackdropProps {
  theme: PuzzleTheme;
  palette: ThemePalette;
  uidSuffix: string;
}

export const CartoonBackdrop: React.FC<CartoonBackdropProps> = ({
  theme,
  palette,
  uidSuffix,
}) => {
  const ink = palette.ink;

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={`sky-${uidSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.skyTop} />
          <stop offset="68%" stopColor={palette.skyBottom} />
          <stop offset="100%" stopColor={palette.highlight} stopOpacity="0.92" />
        </linearGradient>

        <linearGradient id={`ground-${uidSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.ground} />
          <stop offset="100%" stopColor={palette.groundAccent} />
        </linearGradient>

        {/* Subtle comic halftone dot texture */}
        <pattern
          id={`comic-dots-${uidSuffix}`}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="3" cy="3" r="1.15" fill={ink} opacity="0.045" />
          <circle cx="9" cy="9" r="0.95" fill="#FFFFFF" opacity="0.065" />
        </pattern>
      </defs>

      {/* Sky Canvas */}
      <rect x="0" y="0" width="800" height="600" fill={`url(#sky-${uidSuffix})`} />

      {/* Soft comic sky bands for cartoon depth */}
      <path
        d="M0 165 Q200 140 400 165 T800 155 L800 390 L0 390 Z"
        fill="#FFFFFF"
        opacity="0.1"
      />
      <path
        d="M0 245 Q220 220 440 248 T800 235 L800 390 L0 390 Z"
        fill="#FFFFFF"
        opacity="0.1"
      />

      {/* ====================================================================
          1. BOTANICAL CONSERVATORY
      ==================================================================== */}
      {theme === 'conservatory' && (
        <g>
          {/* Distant tropical hills through glass */}
          <path
            d="M0 340 Q130 275 260 325 T560 305 T800 330 L800 395 L0 395 Z"
            fill={palette.horizon}
            stroke={ink}
            strokeWidth="2.5"
          />
          {/* Sunbeams pouring through dome */}
          <polygon points="180,55 310,55 190,375 45,375" fill="#FFFFFF" opacity="0.12" />
          <polygon points="480,55 610,55 710,375 545,375" fill="#FFFFFF" opacity="0.11" />

          {/* Grand Victorian Glasshouse Arches */}
          <path
            d="M25 375 C25 85 775 85 775 375"
            fill="none"
            stroke={palette.structure}
            strokeWidth="12"
          />
          <path
            d="M25 375 C25 85 775 85 775 375"
            fill="none"
            stroke={ink}
            strokeWidth="2.8"
          />
          <path
            d="M115 375 C115 135 685 135 685 375"
            fill="none"
            stroke={palette.structure}
            strokeWidth="7"
          />
          <path
            d="M115 375 C115 135 685 135 685 375"
            fill="none"
            stroke={ink}
            strokeWidth="2"
          />
          {/* Glass ribs & crossbars */}
          {[140, 260, 400, 540, 660].map((vx) => (
            <g key={vx}>
              <line x1={vx} y1="112" x2={vx} y2="375" stroke={palette.structure} strokeWidth="5.5" />
              <line x1={vx} y1="112" x2={vx} y2="375" stroke={ink} strokeWidth="1.8" />
            </g>
          ))}
          <path
            d="M72 248 Q400 218 728 248"
            fill="none"
            stroke={palette.structureTrim}
            strokeWidth="4.5"
          />
          <path
            d="M72 248 Q400 218 728 248"
            fill="none"
            stroke={ink}
            strokeWidth="1.6"
          />

          {/* Hanging cartoon ivy swags along the glass ribs */}
          {[
            [110, 175], [220, 145], [340, 130], [460, 130], [580, 145], [690, 175],
          ].map(([vx, vy], i) => (
            <g key={i} transform={`translate(${vx}, ${vy})`}>
              <path
                d="M0 0 Q-8 22 4 42 Q12 58 2 72"
                fill="none"
                stroke="#1E7B4E"
                strokeWidth="3.2"
              />
              <ellipse cx="-6" cy="16" rx="7" ry="4" transform="rotate(-25 -6 16)" fill="#4ADE80" stroke={ink} strokeWidth="1.6" />
              <ellipse cx="8" cy="30" rx="7" ry="4" transform="rotate(20 8 30)" fill="#22C55E" stroke={ink} strokeWidth="1.6" />
              <ellipse cx="-4" cy="48" rx="6.5" ry="3.8" transform="rotate(-18 -4 48)" fill="#4ADE80" stroke={ink} strokeWidth="1.6" />
              <ellipse cx="7" cy="64" rx="5.5" ry="3.4" transform="rotate(24 7 64)" fill="#16A34A" stroke={ink} strokeWidth="1.6" />
            </g>
          ))}

          {/* Lush background bush hedge along base of glass wall */}
          <path
            d="M0 375 C25 322 85 325 105 358 C135 312 205 312 230 356 C265 320 330 325 352 356 C390 308 465 312 490 358 C525 318 595 316 620 356 C655 315 735 315 760 352 C780 332 795 342 800 355 L800 392 L0 392 Z"
            fill="#2E9E5B"
            stroke={ink}
            strokeWidth="2.8"
          />
          {/* Hedge highlights & little berries */}
          {[58, 168, 295, 428, 558, 695].map((bx, i) => (
            <g key={bx}>
              <path
                d={`M${bx - 16} 342 Q${bx} 330 ${bx + 16} 342`}
                fill="none"
                stroke="#86EFAC"
                strokeWidth="3.5"
              />
              <circle cx={bx + (i % 2 === 0 ? 12 : -14)} cy={356} r="4.2" fill={palette.popAccent} stroke={ink} strokeWidth="1.5" />
            </g>
          ))}

          {/* Checkered Conservatory Floor */}
          <rect x="0" y="375" width="800" height="225" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          {/* Perspective stone tiles */}
          {[0, 1, 2, 3, 4].map((row) => (
            <line
              key={row}
              x1="0"
              y1={405 + row * 42}
              x2="800"
              y2={405 + row * 42}
              stroke={ink}
              strokeWidth="1.8"
              opacity="0.28"
            />
          ))}
          {[-140, -10, 120, 260, 400, 540, 680, 810, 940].map((gx) => (
            <line
              key={gx}
              x1={400 + (gx - 400) * 0.42}
              y1="375"
              x2={gx}
              y2="600"
              stroke={ink}
              strokeWidth="1.8"
              opacity="0.26"
            />
          ))}
          {/* Warm brick garden curb */}
          <rect x="0" y="368" width="800" height="14" fill={palette.warmAccent} stroke={ink} strokeWidth="2.6" />
          {[50, 150, 250, 350, 450, 550, 650, 750].map((lx) => (
            <line key={lx} x1={lx} y1="368" x2={lx} y2="382" stroke={ink} strokeWidth="2" />
          ))}
        </g>
      )}

      {/* ====================================================================
          2. HARBOR LIGHTHOUSE
      ==================================================================== */}
      {theme === 'lighthouse' && (
        <g>
          {/* Distant cartoon rocky islands */}
          <path
            d="M0 335 Q95 275 190 318 Q285 280 390 332 L390 365 L0 365 Z"
            fill={palette.horizon}
            stroke={ink}
            strokeWidth="2.6"
          />
          <path
            d="M520 332 Q620 278 720 314 Q768 295 800 315 L800 365 L520 365 Z"
            fill={palette.horizon}
            stroke={ink}
            strokeWidth="2.6"
          />
          {/* Tiny distant harbor keeper's cottage on left hill */}
          <g transform="translate(115, 294)">
            <rect x="-18" y="-8" width="36" height="22" fill="#FFFDF7" stroke={ink} strokeWidth="2.2" />
            <polygon points="-23,-8 0,-25 23,-8" fill={palette.structureTrim} stroke={ink} strokeWidth="2.2" />
            <rect x="-5" y="2" width="10" height="12" fill={palette.warmAccent} stroke={ink} strokeWidth="1.6" />
            <rect x="8" y="-2" width="6" height="6" fill="#FDE047" stroke={ink} strokeWidth="1.4" />
          </g>

          {/* Cartoon Ocean Layers */}
          <rect x="0" y="348" width="800" height="252" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          {/* Rolling cartoon wave bands with foam highlights */}
          {[382, 424, 468, 520, 568].map((wy, rowIdx) => (
            <g key={wy}>
              <path
                d={`M${-20 + (rowIdx % 2) * 35} ${wy} Q45 ${wy - 14} 110 ${wy} T240 ${wy} T370 ${wy} T500 ${wy} T630 ${wy} T760 ${wy} T840 ${wy}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                opacity="0.52"
              />
              <path
                d={`M${-20 + (rowIdx % 2) * 35} ${wy + 5} Q45 ${wy - 9} 110 ${wy + 5} T240 ${wy + 5} T370 ${wy + 5} T500 ${wy + 5} T630 ${wy + 5} T760 ${wy + 5} T840 ${wy + 5}`}
                fill="none"
                stroke={ink}
                strokeWidth="1.6"
                opacity="0.28"
              />
            </g>
          ))}

          {/* Left rocky cartoon headland */}
          <path
            d="M0 492 Q78 468 158 484 Q228 494 268 542 L292 600 L0 600 Z"
            fill="#E8C794"
            stroke={ink}
            strokeWidth="3"
          />
          <path
            d="M0 505 Q78 485 152 500 Q206 510 236 555 L260 600 L0 600 Z"
            fill="#D4A96A"
            opacity="0.55"
          />
          {/* Grass tufts & rocks on headland */}
          <path d="M40 486 Q45 468 54 484 Q62 465 70 484" fill="none" stroke="#16A34A" strokeWidth="4" />
          <ellipse cx="145" cy="542" rx="22" ry="12" fill="#94A3B8" stroke={ink} strokeWidth="2.4" />
          <ellipse cx="170" cy="548" rx="14" ry="8" fill="#CBD5E1" stroke={ink} strokeWidth="2.2" />

          {/* Right Wooden Harbor Jetty Pier */}
          <g>
            {[468, 560, 652, 744].map((px) => (
              <g key={px}>
                <rect x={px} y="492" width="22" height="108" fill="#7C4A2D" stroke={ink} strokeWidth="2.6" />
                <rect x={px + 4} y="492" width="6" height="108" fill="#A06540" opacity="0.55" />
                {/* Rope wrap */}
                <path d={`M${px - 2} 512 H${px + 24} M${px - 2} 518 H${px + 24}`} stroke="#FDE68A" strokeWidth="3.2" />
              </g>
            ))}
            <rect x="430" y="472" width="370" height="28" rx="6" fill="#C98A55" stroke={ink} strokeWidth="3" />
            <rect x="430" y="472" width="370" height="9" rx="3" fill="#E8B47E" opacity="0.7" />
            {[485, 540, 595, 650, 705, 760].map((bx) => (
              <line key={bx} x1={bx} y1="472" x2={bx} y2="500" stroke={ink} strokeWidth="2" opacity="0.45" />
            ))}
            {/* Mooring bollard */}
            <rect x="454" y="454" width="18" height="20" rx="4" fill="#475569" stroke={ink} strokeWidth="2.4" />
            <rect x="449" y="449" width="28" height="8" rx="3" fill="#64748B" stroke={ink} strokeWidth="2.2" />
          </g>
        </g>
      )}

      {/* ====================================================================
          3. CELESTIAL OBSERVATORY
      ==================================================================== */}
      {theme === 'observatory' && (
        <g>
          {/* Cartoon Starry Cosmos */}
          {[
            [62, 58, 1], [154, 112, 0.7], [242, 46, 1.1], [348, 95, 0.8], [462, 52, 1.2],
            [575, 108, 0.75], [682, 48, 1], [748, 134, 0.85], [108, 185, 0.7], [658, 192, 0.9],
            [305, 165, 0.65], [512, 178, 0.8],
          ].map(([sx, sy, sc], i) => (
            <g key={i} transform={`translate(${sx}, ${sy}) scale(${sc})`}>
              <path
                d="M0 -8 L2.2 -2.2 L8 0 L2.2 2.2 L0 8 L-2.2 2.2 L-8 0 L-2.2 -2.2 Z"
                fill={i % 3 === 0 ? '#FEF08A' : '#FFFFFF'}
                stroke={ink}
                strokeWidth="0.9"
              />
            </g>
          ))}
          {/* Whimsical ringed cartoon planet in sky slit */}
          <g transform="translate(565, 138) rotate(-18)">
            <ellipse cx="0" cy="0" rx="34" ry="9" fill="none" stroke="#FDE047" strokeWidth="4" />
            <circle cx="0" cy="0" r="16" fill="#F97316" stroke={ink} strokeWidth="2.2" />
            <path d="M-12 -5 Q0 2 12 -5" fill="none" stroke="#FDBA74" strokeWidth="3.5" />
            <path d="M-32 2 A34 9 0 0 0 32 2" fill="none" stroke="#FDE047" strokeWidth="4" />
          </g>
          {/* Shooting star */}
          <path d="M210 120 L268 88" stroke="#FEF08A" strokeWidth="3.5" opacity="0.7" />
          <circle cx="268" cy="88" r="4.5" fill="#FEF08A" stroke={ink} strokeWidth="1.4" />

          {/* Grand Observatory Brass Dome Interior */}
          <path
            d="M0 375 L0 215 C90 75 710 75 800 215 L800 375 Z"
            fill={palette.horizon}
            opacity="0.48"
          />
          <path
            d="M36 375 C36 92 764 92 764 375"
            fill="none"
            stroke={palette.structure}
            strokeWidth="16"
          />
          <path
            d="M36 375 C36 92 764 92 764 375"
            fill="none"
            stroke={palette.structureTrim}
            strokeWidth="6"
          />
          <path
            d="M36 375 C36 92 764 92 764 375"
            fill="none"
            stroke={ink}
            strokeWidth="2.8"
          />
          {/* Dome brass rivets */}
          {[
            [62, 275], [116, 195], [206, 136], [312, 108], [488, 108], [594, 136], [684, 195], [738, 275],
          ].map(([rx, ry], i) => (
            <circle key={i} cx={rx} cy={ry} r="4.2" fill="#FDE047" stroke={ink} strokeWidth="1.6" />
          ))}

          {/* Wooden Balcony Balustrade */}
          <rect x="0" y="346" width="800" height="12" fill={palette.structureTrim} stroke={ink} strokeWidth="2.4" />
          {[32, 92, 152, 212, 272, 332, 392, 452, 512, 572, 632, 692, 752].map((bx) => (
            <rect key={bx} x={bx} y="358" width="10" height="22" fill={palette.structure} stroke={ink} strokeWidth="2" />
          ))}

          {/* Polished Rotunda Floor with Celestial Compass Rose */}
          <rect x="0" y="376" width="800" height="224" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          <ellipse cx="400" cy="492" rx="320" ry="74" fill={palette.structureTrim} opacity="0.22" stroke={ink} strokeWidth="2.4" />
          <ellipse cx="400" cy="492" rx="220" ry="48" fill="none" stroke={palette.structureTrim} strokeWidth="3.5" />
          <ellipse cx="400" cy="492" rx="120" ry="25" fill="none" stroke={ink} strokeWidth="2" strokeDasharray="8 6" />
          <line x1="80" y1="492" x2="720" y2="492" stroke={ink} strokeWidth="1.6" opacity="0.25" />
          <line x1="400" y1="418" x2="400" y2="566" stroke={ink} strokeWidth="1.6" opacity="0.25" />
        </g>
      )}

      {/* ====================================================================
          4. CANAL CAFÉ TERRACE
      ==================================================================== */}
      {theme === 'cafe' && (
        <g>
          {/* Colourful storybook European townhouses across the street */}
          {[
            { x: 0, w: 125, h: 175, body: '#FDE68A', roof: '#EF4444' },
            { x: 120, w: 140, h: 210, body: '#FBCFE8', roof: '#3B82F6' },
            { x: 255, w: 135, h: 185, body: '#BAE6FD', roof: '#F97316' },
            { x: 385, w: 150, h: 220, body: '#FED7AA', roof: '#10B981' },
            { x: 530, w: 135, h: 190, body: '#DDD6FE', roof: '#EC4899' },
            { x: 660, w: 145, h: 200, body: '#BBF7D0', roof: '#EF4444' },
          ].map((b, idx) => (
            <g key={idx}>
              <rect
                x={b.x}
                y={370 - b.h}
                width={b.w}
                height={b.h}
                fill={b.body}
                stroke={ink}
                strokeWidth="2.6"
              />
              {/* Pitched cartoon roof */}
              <polygon
                points={`${b.x - 6},${370 - b.h} ${b.x + b.w / 2},${370 - b.h - 46} ${b.x + b.w + 6},${370 - b.h}`}
                fill={b.roof}
                stroke={ink}
                strokeWidth="2.6"
              />
              {/* Little dormer / windows */}
              <rect
                x={b.x + 20}
                y={370 - b.h + 28}
                width="26"
                height="34"
                rx="10"
                fill="#FFFFFF"
                stroke={ink}
                strokeWidth="2.2"
              />
              <rect
                x={b.x + b.w - 46}
                y={370 - b.h + 28}
                width="26"
                height="34"
                rx="10"
                fill="#FEF08A"
                stroke={ink}
                strokeWidth="2.2"
              />
              {/* Shutters */}
              <rect x={b.x + 11} y={370 - b.h + 30} width="8" height="30" rx="2" fill={b.roof} stroke={ink} strokeWidth="1.5" />
              <rect x={b.x + b.w - 19} y={370 - b.h + 30} width="8" height="30" rx="2" fill={b.roof} stroke={ink} strokeWidth="1.5" />
            </g>
          ))}

          {/* Overhead festive cartoon bunting string */}
          <path d="M0 150 Q200 205 400 158 Q600 205 800 148" fill="none" stroke={ink} strokeWidth="2.2" />
          {[55, 115, 175, 235, 295, 355, 445, 505, 565, 625, 685, 745].map((fx, i) => {
            const fy = i < 6 ? 155 + Math.sin((i / 5) * Math.PI) * 32 : 155 + Math.sin(((i - 6) / 5) * Math.PI) * 32;
            const flagColors = ['#EF4444', '#FACC15', '#38BDF8', '#4ADE80', '#F472B6', '#FB923C'];
            return (
              <polygon
                key={fx}
                points={`${fx - 10},${fy} ${fx + 10},${fy} ${fx},${fy + 22}`}
                fill={flagColors[i % flagColors.length]}
                stroke={ink}
                strokeWidth="1.8"
              />
            );
          })}

          {/* Cobblestone Café Plaza */}
          <rect x="0" y="368" width="800" height="232" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          <rect x="0" y="364" width="800" height="14" fill="#94A3B8" stroke={ink} strokeWidth="2.6" />
          {/* Playful rounded cobblestones */}
          {[
            [45, 405], [140, 425], [245, 398], [355, 430], [465, 402], [585, 426], [695, 400],
            [95, 485], [215, 505], [325, 478], [445, 512], [555, 482], [670, 508],
            [60, 558], [185, 565], [310, 550], [435, 570], [565, 555], [710, 562],
          ].map(([cx, cy], i) => (
            <rect
              key={i}
              x={cx}
              y={cy}
              width={44 + (i % 3) * 10}
              height="18"
              rx="8"
              fill={i % 2 === 0 ? '#FFFFFF' : palette.groundAccent}
              opacity="0.34"
              stroke={ink}
              strokeWidth="1.6"
            />
          ))}
        </g>
      )}

      {/* ====================================================================
          5. ALPINE CHALET & RAIL
      ==================================================================== */}
      {theme === 'chalet' && (
        <g>
          {/* Chunky cel-shaded cartoon mountain peaks */}
          <path
            d="M-10 365 L125 148 L265 340 L415 122 L560 328 L705 155 L810 340 L810 385 L-10 385 Z"
            fill={palette.horizon}
            stroke={ink}
            strokeWidth="3"
          />
          {/* Cel-shaded shadow halves on peaks */}
          <polygon points="125,148 265,340 165,355" fill={ink} opacity="0.16" />
          <polygon points="415,122 560,328 455,355" fill={ink} opacity="0.16" />
          <polygon points="705,155 810,340 735,355" fill={ink} opacity="0.16" />

          {/* Crisp cartoon snow caps */}
          <path d="M125 148 L174 222 L145 206 L124 226 L102 206 L78 220 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />
          <path d="M415 122 L472 204 L438 188 L414 210 L386 188 L358 202 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />
          <path d="M705 155 L752 224 L724 208 L704 228 L682 210 L656 222 Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />

          {/* Arched Stone Alpine Viaduct Bridge */}
          <rect x="0" y="314" width="800" height="58" fill="#CBD5E1" stroke={ink} strokeWidth="2.8" />
          <rect x="0" y="308" width="800" height="10" fill="#94A3B8" stroke={ink} strokeWidth="2.4" />
          {[55, 185, 315, 445, 575, 705].map((ax) => (
            <path
              key={ax}
              d={`M${ax} 372 V346 A38 24 0 0 1 ${ax + 76} 346 V372 Z`}
              fill={palette.skyBottom}
              stroke={ink}
              strokeWidth="2.4"
            />
          ))}

          {/* Rolling Snowy Hills */}
          <path
            d="M0 374 Q190 342 390 374 T800 364 L800 600 L0 600 Z"
            fill={`url(#ground-${uidSuffix})`}
            stroke={ink}
            strokeWidth="3"
          />
          <path
            d="M0 475 Q240 438 495 478 T800 458"
            fill="none"
            stroke="#93C5FD"
            strokeWidth="5"
            opacity="0.55"
          />
          {/* Wooden Alpine Rail Fence */}
          <g stroke={ink} strokeWidth="2.2">
            <rect x="18" y="422" width="165" height="7" rx="3" fill="#B45309" />
            <rect x="18" y="438" width="165" height="7" rx="3" fill="#B45309" />
            {[30, 82, 134, 174].map((fx) => (
              <rect key={fx} x={fx} y="412" width="10" height="44" rx="2" fill="#92400E" />
            ))}
          </g>
        </g>
      )}

      {/* ====================================================================
          6. CLOCKMAKER'S ATELIER
      ==================================================================== */}
      {theme === 'clockshop' && (
        <g>
          {/* Warm Storybook Timber Wall & Striped Wallpaper */}
          <rect x="0" y="0" width="800" height="385" fill={palette.skyBottom} />
          {[0, 64, 128, 192, 256, 320, 384, 448, 512, 576, 640, 704, 768].map((wx) => (
            <rect key={wx} x={wx} y="0" width="32" height="385" fill={palette.skyTop} opacity="0.22" />
          ))}

          {/* Decorative Arched Wood Wall Panels */}
          {[40, 175, 310, 445, 580, 715].map((px) => (
            <rect
              key={px}
              x={px}
              y="32"
              width="102"
              height="275"
              rx="14"
              fill="none"
              stroke={palette.structure}
              strokeWidth="4"
              opacity="0.55"
            />
          ))}

          {/* Wooden Workshop Shelf across Mid-Wall */}
          <rect x="28" y="294" width="744" height="16" rx="4" fill="#92400E" stroke={ink} strokeWidth="2.8" />
          <rect x="28" y="294" width="744" height="5" fill="#D97706" opacity="0.55" />
          {[90, 260, 430, 600, 710].map((bx) => (
            <polygon
              key={bx}
              points={`${bx},310 ${bx + 14},310 ${bx},332`}
              fill="#78350F"
              stroke={ink}
              strokeWidth="2"
            />
          ))}

          {/* Wainscoting Trim */}
          <rect x="0" y="352" width="800" height="28" fill="#78350F" stroke={ink} strokeWidth="2.8" />
          <rect x="0" y="346" width="800" height="10" fill={palette.structureTrim} stroke={ink} strokeWidth="2.4" />

          {/* Wooden Plank Workshop Floor + Woven Oval Rug */}
          <rect x="0" y="378" width="800" height="222" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          {[412, 448, 486, 528, 570].map((fy) => (
            <line key={fy} x1="0" y1={fy} x2="800" y2={fy} stroke={ink} strokeWidth="2" opacity="0.26" />
          ))}
          <ellipse cx="400" cy="498" rx="275" ry="62" fill={palette.warmAccent} stroke={ink} strokeWidth="2.8" />
          <ellipse cx="400" cy="498" rx="235" ry="48" fill={palette.structureTrim} stroke={ink} strokeWidth="2.2" />
          <ellipse cx="400" cy="498" rx="185" ry="34" fill={palette.coolAccent} stroke={ink} strokeWidth="2" />
        </g>
      )}

      {/* ====================================================================
          7. CANYON MESA & PUEBLO
      ==================================================================== */}
      {theme === 'mesa' && (
        <g>
          {/* Layered Cartoon Redrock Mesas & Natural Arch */}
          <path
            d="M-10 338 L85 338 L112 248 L248 248 L272 338 L462 338 L496 218 L678 218 L712 338 L810 338 L810 388 L-10 388 Z"
            fill={palette.horizon}
            stroke={ink}
            strokeWidth="3"
          />
          {/* Horizontal sandstone strata stripes */}
          <line x1="106" y1="278" x2="256" y2="278" stroke={palette.highlight} strokeWidth="4" opacity="0.5" />
          <line x1="488" y1="254" x2="688" y2="254" stroke={palette.highlight} strokeWidth="4.5" opacity="0.5" />
          <line x1="478" y1="288" x2="698" y2="288" stroke={palette.warmAccent} strokeWidth="5" opacity="0.45" />

          {/* Cartoon Natural Stone Arch in mid-left */}
          <path
            d="M270 375 C270 282 435 282 435 375 L395 375 C395 322 310 322 310 375 Z"
            fill={palette.structure}
            stroke={ink}
            strokeWidth="2.8"
          />

          {/* Tiny adobe pueblo dwelling on right plateau */}
          <g transform="translate(590, 218)">
            <rect x="-36" y="-26" width="72" height="26" fill="#FDE68A" stroke={ink} strokeWidth="2.2" />
            <rect x="-20" y="-44" width="42" height="18" fill="#FCD34D" stroke={ink} strokeWidth="2.2" />
            <rect x="-8" y="-14" width="12" height="14" fill="#7C2D12" stroke={ink} strokeWidth="1.6" />
            {/* Wooden ladder */}
            <line x1="18" y1="0" x2="24" y2="-32" stroke="#78350F" strokeWidth="2.2" />
            <line x1="26" y1="0" x2="32" y2="-32" stroke="#78350F" strokeWidth="2.2" />
            <line x1="19" y1="-10" x2="27" y2="-10" stroke="#78350F" strokeWidth="1.8" />
            <line x1="21" y1="-20" x2="29" y2="-20" stroke="#78350F" strokeWidth="1.8" />
          </g>

          {/* Desert Floor & Winding Canyon Trail */}
          <path
            d="M0 372 Q220 344 450 376 T800 366 L800 600 L0 600 Z"
            fill={`url(#ground-${uidSuffix})`}
            stroke={ink}
            strokeWidth="3"
          />
          <path
            d="M340 375 Q410 435 310 495 T390 600 L505 600 Q415 515 485 452 T415 374 Z"
            fill="#FDE68A"
            opacity="0.45"
            stroke={ink}
            strokeWidth="2"
          />
          {/* Desert pebbles & tufts */}
          {[
            [95, 485], [220, 520], [560, 495], [685, 535], [140, 560],
          ].map(([px, py], i) => (
            <ellipse key={i} cx={px} cy={py} rx={12 + (i % 3) * 4} ry="6" fill="#C2410C" opacity="0.32" stroke={ink} strokeWidth="1.6" />
          ))}
        </g>
      )}

      {/* ====================================================================
          8. MIDNIGHT ROOFTOP STUDIO
      ==================================================================== */}
      {theme === 'jazzrooftop' && (
        <g>
          {/* Twinkling cartoon stars */}
          {[
            [72, 48], [185, 92], [312, 44], [468, 86], [610, 46], [732, 98], [248, 138], [540, 128],
          ].map(([sx, sy], i) => (
            <path
              key={i}
              d={`M${sx} ${sy - 7} L${sx + 2} ${sy - 2} L${sx + 7} ${sy} L${sx + 2} ${sy + 2} L${sx} ${sy + 7} L${sx - 2} ${sy + 2} L${sx - 7} ${sy} L${sx - 2} ${sy - 2} Z`}
              fill="#FEF08A"
              stroke={ink}
              strokeWidth="0.9"
            />
          ))}

          {/* Expressive Cartoon City Skyline */}
          {[
            { x: 0, w: 86, h: 155, fill: '#312E81' },
            { x: 80, w: 94, h: 215, fill: '#3B2C7A' },
            { x: 168, w: 84, h: 168, fill: '#272663' },
            { x: 245, w: 112, h: 235, fill: '#4338CA' },
            { x: 350, w: 92, h: 175, fill: '#2E2A6E' },
            { x: 435, w: 108, h: 222, fill: '#3730A3' },
            { x: 536, w: 88, h: 162, fill: '#282560' },
            { x: 618, w: 106, h: 242, fill: '#4C1D95' },
            { x: 718, w: 86, h: 184, fill: '#312E81' },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={372 - b.h} width={b.w} height={b.h} fill={b.fill} stroke={ink} strokeWidth="2.8" />
              {/* Antenna spire on tall buildings */}
              {b.h > 210 && (
                <g>
                  <line x1={b.x + b.w / 2} y1={372 - b.h} x2={b.x + b.w / 2} y2={372 - b.h - 26} stroke={ink} strokeWidth="2.6" />
                  <circle cx={b.x + b.w / 2} cy={372 - b.h - 28} r="4" fill="#F43F5E" stroke={ink} strokeWidth="1.5" />
                </g>
              )}
              {/* Warm glowing cartoon windows */}
              {[0, 1, 2].map((row) =>
                [0, 1].map((col) => {
                  const lit = (i + row + col) % 3 !== 0;
                  return (
                    <rect
                      key={`${row}-${col}`}
                      x={b.x + 16 + col * 32}
                      y={372 - b.h + 22 + row * 34}
                      width="18"
                      height="20"
                      rx="3"
                      fill={lit ? '#FDE047' : '#1E1B4B'}
                      stroke={ink}
                      strokeWidth="1.6"
                    />
                  );
                })
              )}
            </g>
          ))}

          {/* String of Rooftop Fairy Bulbs */}
          <path d="M0 175 Q200 225 400 185 Q600 225 800 172" fill="none" stroke={ink} strokeWidth="2.2" />
          {[65, 145, 225, 305, 385, 465, 545, 625, 705].map((lx, i) => {
            const ly = i < 5 ? 185 + Math.sin((i / 4) * Math.PI) * 26 : 185 + Math.sin(((i - 4) / 4) * Math.PI) * 26;
            const bulbCols = ['#FDE047', '#FB923C', '#38BDF8', '#F472B6', '#4ADE80'];
            return (
              <g key={lx}>
                <circle cx={lx} cy={ly + 6} r="10" fill={bulbCols[i % bulbCols.length]} opacity="0.22" />
                <circle cx={lx} cy={ly + 6} r="5.5" fill={bulbCols[i % bulbCols.length]} stroke={ink} strokeWidth="1.6" />
              </g>
            );
          })}

          {/* Brick Rooftop Parapet Wall & Tiled Deck */}
          <rect x="0" y="366" width="800" height="234" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          <rect x="0" y="352" width="800" height="22" fill="#B45309" stroke={ink} strokeWidth="2.8" />
          <rect x="0" y="346" width="800" height="10" rx="2" fill="#E2E8F0" stroke={ink} strokeWidth="2.4" />
          {[60, 140, 220, 300, 380, 460, 540, 620, 700, 760].map((bx) => (
            <line key={bx} x1={bx} y1="356" x2={bx} y2="374" stroke={ink} strokeWidth="1.8" opacity="0.6" />
          ))}
        </g>
      )}

      {/* ====================================================================
          9. BOARDWALK FUNFAIR (NEW CARTOON WORLD!)
      ==================================================================== */}
      {theme === 'carnival' && (
        <g>
          {/* Giant Cartoon Ferris Wheel in distance */}
          <g transform="translate(610, 245)">
            <line x1="0" y1="0" x2="-58" y2="128" stroke={palette.structure} strokeWidth="6" />
            <line x1="0" y1="0" x2="58" y2="128" stroke={palette.structure} strokeWidth="6" />
            <line x1="0" y1="0" x2="-58" y2="128" stroke={ink} strokeWidth="2" />
            <line x1="0" y1="0" x2="58" y2="128" stroke={ink} strokeWidth="2" />
            <circle cx="0" cy="0" r="92" fill="none" stroke="#F43F5E" strokeWidth="7" />
            <circle cx="0" cy="0" r="92" fill="none" stroke={ink} strokeWidth="2.2" />
            <circle cx="0" cy="0" r="64" fill="none" stroke="#FACC15" strokeWidth="3.5" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const gx = Math.cos(rad) * 92;
              const gy = Math.sin(rad) * 92;
              const cartCols = ['#38BDF8', '#FACC15', '#4ADE80', '#F472B6'];
              return (
                <g key={deg}>
                  <line x1="0" y1="0" x2={gx} y2={gy} stroke={ink} strokeWidth="2" opacity="0.55" />
                  <rect
                    x={gx - 10}
                    y={gy - 4}
                    width="20"
                    height="15"
                    rx="5"
                    fill={cartCols[idx % cartCols.length]}
                    stroke={ink}
                    strokeWidth="2"
                  />
                </g>
              );
            })}
            <circle cx="0" cy="0" r="13" fill="#FACC15" stroke={ink} strokeWidth="2.4" />
          </g>

          {/* Distant Roller Coaster Loop & Midway Booths */}
          <path
            d="M0 325 Q85 205 170 305 Q245 225 320 330"
            fill="none"
            stroke="#F97316"
            strokeWidth="7"
          />
          <path
            d="M0 325 Q85 205 170 305 Q245 225 320 330"
            fill="none"
            stroke={ink}
            strokeWidth="2"
          />
          {[55, 115, 185, 255].map((rx) => (
            <line key={rx} x1={rx} y1="268" x2={rx} y2="372" stroke={ink} strokeWidth="2.2" opacity="0.5" />
          ))}

          {/* Festive Bunting Pennants */}
          <path d="M0 135 Q200 185 400 142 Q600 185 800 132" fill="none" stroke={ink} strokeWidth="2.2" />
          {[50, 120, 190, 260, 330, 470, 540, 610, 680, 750].map((fx, i) => {
            const fy = i < 5 ? 142 + Math.sin((i / 4) * Math.PI) * 26 : 142 + Math.sin(((i - 5) / 4) * Math.PI) * 26;
            const cols = ['#EF4444', '#FACC15', '#38BDF8', '#A855F7', '#4ADE80'];
            return (
              <polygon
                key={fx}
                points={`${fx - 12},${fy} ${fx + 12},${fy} ${fx},${fy + 25}`}
                fill={cols[i % cols.length]}
                stroke={ink}
                strokeWidth="1.9"
              />
            );
          })}

          {/* Wooden Carnival Boardwalk */}
          <rect x="0" y="368" width="800" height="232" fill={`url(#ground-${uidSuffix})`} stroke={ink} strokeWidth="3" />
          <rect x="0" y="360" width="800" height="16" fill="#EF4444" stroke={ink} strokeWidth="2.6" />
          {[40, 120, 200, 280, 360, 440, 520, 600, 680, 760].map((wx) => (
            <circle key={wx} cx={wx} cy="368" r="4" fill="#FEF08A" stroke={ink} strokeWidth="1.4" />
          ))}
          {[405, 445, 488, 535, 582].map((py) => (
            <line key={py} x1="0" y1={py} x2="800" y2={py} stroke={ink} strokeWidth="2" opacity="0.28" />
          ))}
        </g>
      )}

      {/* ====================================================================
          10. PIRATE COVE LAGOON (NEW CARTOON WORLD!)
      ==================================================================== */}
      {theme === 'piratecove' && (
        <g>
          {/* Tropical Cartoon Volcano Island */}
          <path
            d="M45 348 L155 182 L212 182 L322 348 Z"
            fill="#6D4C41"
            stroke={ink}
            strokeWidth="3"
          />
          <path d="M155 182 L170 205 L184 192 L198 206 L212 182 Z" fill="#F97316" stroke={ink} strokeWidth="2" />
          {/* Cute cartoon smoke puffs from volcano */}
          <circle cx="185" cy="158" r="14" fill="#F1F5F9" stroke={ink} strokeWidth="2" opacity="0.85" />
          <circle cx="206" cy="138" r="18" fill="#F8FAFC" stroke={ink} strokeWidth="2" opacity="0.85" />

          {/* Distant Emerald Cove Cliffs */}
          <path
            d="M520 348 Q615 245 710 295 Q765 268 800 288 L800 358 L520 358 Z"
            fill="#16A34A"
            stroke={ink}
            strokeWidth="2.8"
          />

          {/* Sparkling Turquoise Lagoon Water */}
          <rect x="0" y="344" width="800" height="122" fill="#06B6D4" stroke={ink} strokeWidth="2.8" />
          {[374, 408, 438].map((wy, idx) => (
            <path
              key={wy}
              d={`M${idx * 25} ${wy} Q65 ${wy - 10} 130 ${wy} T260 ${wy} T390 ${wy} T520 ${wy} T650 ${wy} T780 ${wy}`}
              fill="none"
              stroke="#CFFAFE"
              strokeWidth="4"
              opacity="0.7"
            />
          ))}

          {/* Curved Golden Sandy Cove Beach with Foam Edge */}
          <path
            d="M0 448 Q185 415 385 452 T800 436 L800 600 L0 600 Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.8"
          />
          <path
            d="M0 462 Q185 429 385 466 T800 450 L800 600 L0 600 Z"
            fill={`url(#ground-${uidSuffix})`}
            stroke={ink}
            strokeWidth="2.6"
          />
          {/* Tiny shells & starfish details on sand */}
          {[
            [118, 535], [275, 558], [492, 530], [665, 562],
          ].map(([sx, sy], i) => (
            <circle key={i} cx={sx} cy={sy} r="5" fill={i % 2 === 0 ? '#FB7185' : '#FDE047'} stroke={ink} strokeWidth="1.6" />
          ))}
        </g>
      )}

      {/* Comic Paper Halftone Overlay */}
      <rect
        x="0"
        y="0"
        width="800"
        height="600"
        fill={`url(#comic-dots-${uidSuffix})`}
        pointerEvents="none"
      />
    </g>
  );
};
