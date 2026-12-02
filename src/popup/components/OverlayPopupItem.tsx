import { motion } from 'motion/react';
import { COLOR_THEMES } from '../data/presets';
import type { ActivePopup, AnimationPreset, OverlaySettings } from '../types/overlay';

interface OverlayPopupItemProps {
  popup: ActivePopup;
  settings: OverlaySettings;
  compactPreview?: boolean;
}

function getMotionVariants(animation: AnimationPreset, tiltDeg: number, finalScale: number) {
  switch (animation) {
    case 'slam':
      return {
        initial: { opacity: 0, scale: finalScale * 1.9, rotate: tiltDeg - 4, y: -12 },
        animate: {
          opacity: 1,
          scale: finalScale,
          rotate: tiltDeg,
          y: 0,
          transition: { type: 'spring' as const, stiffness: 520, damping: 24, mass: 0.75 },
        },
        exit: {
          opacity: 0,
          scale: finalScale * 0.85,
          y: -16,
          transition: { duration: 0.24, ease: [0.4, 0, 1, 1] as const },
        },
      };
    case 'float':
      return {
        initial: { opacity: 0, scale: finalScale * 0.92, rotate: tiltDeg, y: 38 },
        animate: {
          opacity: 1,
          scale: finalScale,
          rotate: tiltDeg,
          y: 0,
          transition: { duration: 0.36, ease: [0.16, 1, 0.3, 1] as const },
        },
        exit: {
          opacity: 0,
          scale: finalScale * 0.96,
          y: -36,
          transition: { duration: 0.32, ease: [0.4, 0, 1, 1] as const },
        },
      };
    case 'glitch':
      return {
        initial: { opacity: 0, scale: finalScale * 1.08, x: -34, skewX: -14, rotate: tiltDeg },
        animate: {
          opacity: 1,
          scale: finalScale,
          x: 0,
          skewX: 0,
          rotate: tiltDeg,
          transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] as const },
        },
        exit: {
          opacity: 0,
          x: 28,
          skewX: 12,
          scale: finalScale * 0.94,
          transition: { duration: 0.18, ease: [0.4, 0, 1, 1] as const },
        },
      };
    case 'peel':
      return {
        initial: { opacity: 0, scale: finalScale * 0.65, rotate: tiltDeg - 16, y: -20 },
        animate: {
          opacity: 1,
          scale: finalScale,
          rotate: tiltDeg,
          y: 0,
          transition: { type: 'spring' as const, stiffness: 360, damping: 18 },
        },
        exit: {
          opacity: 0,
          scale: finalScale * 0.72,
          rotate: tiltDeg + 14,
          y: 18,
          transition: { duration: 0.25, ease: [0.4, 0, 1, 1] as const },
        },
      };
    case 'spring':
    default:
      return {
        initial: { opacity: 0, scale: finalScale * 0.3, rotate: tiltDeg - 8, y: 14 },
        animate: {
          opacity: 1,
          scale: finalScale,
          rotate: tiltDeg,
          y: 0,
          transition: { type: 'spring' as const, stiffness: 420, damping: 16, mass: 0.85 },
        },
        exit: {
          opacity: 0,
          scale: finalScale * 0.6,
          y: -14,
          transition: { duration: 0.22, ease: [0.4, 0, 1, 1] as const },
        },
      };
  }
}

export function OverlayPopupItem({
  popup,
  settings,
  compactPreview = false,
}: OverlayPopupItemProps) {
  const theme = COLOR_THEMES[popup.colorTheme] ?? COLOR_THEMES.vermilion;
  const finalScale = compactPreview
    ? 0.85
    : Math.max(0.55, Math.min(1.85, settings.scale * popup.emphasis));
  const variants = getMotionVariants(
    popup.animation,
    compactPreview ? -2 : popup.tiltDeg,
    finalScale
  );
  const showCombo = settings.showComboBadge && popup.isCombo;
  const comboLabel = popup.comboCount ? `COMBO ×${popup.comboCount}` : 'COMBO';

  const renderStyledContent = () => {
    switch (popup.style) {
      case 'graffiti':
        return (
          <div className="relative flex flex-col items-center select-none pointer-events-none">
            <svg
              aria-hidden="true"
              viewBox="0 0 360 140"
              className="absolute -inset-x-10 -inset-y-6 w-[calc(100%+5rem)] h-[calc(100%+3rem)] overflow-visible pointer-events-none"
            >
              <defs>
                <filter id={`spray-${popup.id}`} x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" />
                </filter>
              </defs>
              <ellipse
                cx="180"
                cy="74"
                rx="135"
                ry="42"
                fill={theme.primary}
                opacity="0.22"
                filter={`url(#spray-${popup.id})`}
              />
              <path
                d="M28 104 Q 178 124 334 90 Q 220 112 44 96 Z"
                fill={theme.secondary}
                opacity="0.92"
              />
              <circle cx="38" cy="34" r="5" fill={theme.primary} opacity="0.88" />
              <circle cx="24" cy="48" r="2.5" fill={theme.secondary} opacity="0.9" />
              <circle cx="326" cy="30" r="6" fill={theme.secondary} opacity="0.88" />
              <circle cx="342" cy="46" r="3" fill={theme.primary} opacity="0.9" />
              <path
                d="M84 102 C84 118 89 124 89 130 C89 134 83 134 83 128 C83 122 81 112 81 102 Z"
                fill={theme.primary}
                opacity="0.92"
              />
              <path
                d="M272 95 C272 110 277 116 277 121 C277 125 271 125 271 119 C271 113 269 104 269 95 Z"
                fill={theme.secondary}
                opacity="0.92"
              />
            </svg>
            {showCombo && (
              <div
                className="relative z-10 mb-0.5 px-2.5 py-0.5 font-overlay-marker text-xs tracking-wider uppercase -rotate-2 shadow-lg"
                style={{
                  backgroundColor: theme.stroke,
                  color: theme.secondary,
                  border: `2px solid ${theme.primary}`,
                }}
              >
                {comboLabel}
              </div>
            )}
            <div className="relative z-10 leading-none">
              <span
                aria-hidden="true"
                className="font-overlay-graffiti text-5xl sm:text-6xl tracking-wide uppercase whitespace-nowrap block absolute top-1.5 left-1.5"
                style={{
                  color: theme.stroke,
                  WebkitTextStroke: `8px ${theme.stroke}`,
                }}
              >
                {popup.text}
              </span>
              <span
                className="font-overlay-graffiti text-5xl sm:text-6xl tracking-wide uppercase whitespace-nowrap block relative"
                style={{
                  backgroundImage: `linear-gradient(180deg, #FFFFFF 0%, ${theme.primary} 48%, ${theme.secondary} 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: `drop-shadow(0 3px 0 ${theme.stroke}) drop-shadow(0 0 18px ${theme.glow})`,
                }}
              >
                {popup.text}
              </span>
            </div>
            {settings.showUsername && (
              <div
                className="relative z-10 mt-1.5 px-2 py-0.5 font-overlay-marker text-sm tracking-wide rotate-1"
                style={{
                  color: '#FFFFFF',
                  textShadow: `2px 2px 0 ${theme.stroke}, -1px -1px 0 ${theme.stroke}`,
                }}
              >
                @{popup.username}
              </div>
            )}
          </div>
        );

      case 'comic':
        return (
          <div className="relative flex flex-col items-center select-none pointer-events-none animate-keypop-burst">
            <svg
              aria-hidden="true"
              viewBox="0 0 320 150"
              className="absolute -inset-x-12 -inset-y-8 w-[calc(100%+6rem)] h-[calc(100%+4rem)] overflow-visible pointer-events-none"
            >
              <polygon
                points="160,4 188,30 232,12 240,42 292,34 274,68 314,88 268,104 288,136 234,124 218,148 176,128 144,148 124,122 72,140 88,106 32,110 62,80 12,62 66,50 48,18 104,34 126,8"
                fill={theme.stroke}
                transform="translate(5, 6)"
              />
              <polygon
                points="160,4 188,30 232,12 240,42 292,34 274,68 314,88 268,104 288,136 234,124 218,148 176,128 144,148 124,122 72,140 88,106 32,110 62,80 12,62 66,50 48,18 104,34 126,8"
                fill={theme.secondary}
                stroke={theme.stroke}
                strokeWidth="4"
                strokeLinejoin="miter"
              />
              <g fill={theme.primary} opacity="0.35">
                <circle cx="88" cy="54" r="3" />
                <circle cx="100" cy="48" r="2.5" />
                <circle cx="112" cy="56" r="3" />
                <circle cx="218" cy="96" r="3" />
                <circle cx="230" cy="90" r="2.5" />
                <circle cx="242" cy="98" r="3" />
              </g>
            </svg>
            {showCombo && (
              <div
                className="relative z-10 -mb-1 px-2.5 py-0.5 font-overlay-comic text-base tracking-widest uppercase -skew-x-12"
                style={{
                  backgroundColor: theme.primary,
                  color: theme.ink,
                  border: `3px solid ${theme.stroke}`,
                  boxShadow: `3px 3px 0 ${theme.stroke}`,
                }}
              >
                {comboLabel}
              </div>
            )}
            <div
              className="relative z-10 font-overlay-comic text-5xl sm:text-6xl tracking-wider uppercase whitespace-nowrap leading-none px-3 py-1"
              style={{
                color: theme.primary,
                WebkitTextStroke: `2.5px ${theme.stroke}`,
                textShadow: `4px 4px 0 ${theme.stroke}`,
              }}
            >
              {popup.text}
            </div>
            {settings.showUsername && (
              <div
                className="relative z-10 mt-0.5 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider -skew-x-6"
                style={{
                  backgroundColor: '#FFFFFF',
                  color: '#0B0C0E',
                  border: `2.5px solid ${theme.stroke}`,
                  boxShadow: `2px 2px 0 ${theme.stroke}`,
                }}
              >
                {popup.username}
              </div>
            )}
          </div>
        );

      case 'chrome':
        return (
          <div className="relative flex flex-col items-start select-none pointer-events-none animate-keypop-glitch">
            <div
              className="relative px-6 py-3.5 overflow-hidden"
              style={{
                backgroundColor: 'rgba(11, 13, 18, 0.92)',
                border: `2px solid ${theme.primary}`,
                boxShadow: `0 0 24px ${theme.glow}, inset 0 0 18px rgba(255,255,255,0.06)`,
                clipPath:
                  'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)',
              }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(255,255,255,0.16) 3px, rgba(255,255,255,0.16) 4px)',
                }}
              />
              <div
                className="absolute top-0 left-0 right-0 h-0.5"
                style={{
                  background: `linear-gradient(90deg, transparent, ${theme.secondary}, ${theme.primary}, transparent)`,
                }}
              />
              <div className="relative z-10 flex items-center gap-2.5 mb-0.5">
                {showCombo && (
                  <span
                    className="font-mono text-[11px] font-semibold tracking-wider uppercase"
                    style={{ color: theme.secondary }}
                  >
                    {comboLabel}
                  </span>
                )}
                {showCombo && settings.showUsername && (
                  <span className="text-white/35 text-xs">·</span>
                )}
                {settings.showUsername && (
                  <span className="font-mono text-[11px] font-medium text-white/80">
                    @{popup.username}
                  </span>
                )}
              </div>
              <div
                className="relative z-10 font-overlay-chrome italic font-bold text-4xl sm:text-5xl uppercase tracking-tight whitespace-nowrap leading-none"
                style={{
                  backgroundImage: `linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 45%, ${theme.primary} 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: `drop-shadow(0 0 12px ${theme.glow})`,
                }}
              >
                {popup.text}
              </div>
              {settings.showExcerpt && popup.messageExcerpt && (
                <p className="relative z-10 mt-1.5 text-xs text-white/70 max-w-xs truncate font-mono">
                  “{popup.messageExcerpt}”
                </p>
              )}
            </div>
          </div>
        );

      case 'sticker':
        return (
          <div className="relative flex flex-col items-center select-none pointer-events-none">
            <div
              className="relative px-6 py-3 rounded-2xl overflow-hidden"
              style={{
                backgroundColor: theme.primary,
                border: '6px solid #FFFFFF',
                boxShadow: '0 10px 26px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.35)',
              }}
            >
              <div
                aria-hidden="true"
                className="absolute -top-6 -left-6 w-2/3 h-14 -rotate-12 bg-white/25 blur-[1px] pointer-events-none"
              />
              <div className="relative z-10 flex items-center justify-center gap-2">
                <span
                  className="font-overlay-sticker font-extrabold text-3xl sm:text-4xl uppercase tracking-tight whitespace-nowrap leading-none"
                  style={{ color: theme.ink }}
                >
                  {popup.text}
                </span>
                {showCombo && (
                  <span
                    className="font-mono text-xs font-bold px-2 py-0.5 rounded-md whitespace-nowrap"
                    style={{
                      backgroundColor: theme.stroke,
                      color: theme.secondary,
                    }}
                  >
                    {comboLabel}
                  </span>
                )}
              </div>
              {settings.showUsername && (
                <div
                  className="relative z-10 mt-1 text-center text-xs font-bold tracking-wide opacity-85"
                  style={{ color: theme.ink }}
                >
                  {popup.username}
                </div>
              )}
            </div>
          </div>
        );

      case 'minimal':
        return (
          <div className="relative select-none pointer-events-none">
            <div className="relative bg-[#0E1015]/94 border border-white/15 px-5 py-3.5 shadow-2xl min-w-[200px]">
              <div
                className="absolute top-0 left-0 right-0 h-[3px]"
                style={{ backgroundColor: theme.primary }}
              />
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-overlay-minimal font-extrabold text-2xl sm:text-3xl tracking-tight text-white whitespace-nowrap leading-none">
                  {popup.text}
                </span>
                {showCombo && (
                  <span
                    className="font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
                    style={{ color: theme.primary }}
                  >
                    {comboLabel}
                  </span>
                )}
              </div>
              {(settings.showUsername || (settings.showExcerpt && popup.messageExcerpt)) && (
                <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-400">
                  {settings.showUsername && (
                    <span className="font-semibold text-zinc-200 whitespace-nowrap">
                      {popup.username}
                    </span>
                  )}
                  {settings.showUsername && settings.showExcerpt && popup.messageExcerpt && (
                    <span aria-hidden="true">·</span>
                  )}
                  {settings.showExcerpt && popup.messageExcerpt && (
                    <span className="truncate max-w-[240px]">{popup.messageExcerpt}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        );

      case 'bold':
      default:
        return (
          <div className="relative flex flex-col items-center select-none pointer-events-none">
            {showCombo && (
              <div
                className="mb-1 px-3 py-0.5 font-mono text-xs font-bold tracking-widest uppercase -skew-x-12"
                style={{
                  backgroundColor: theme.secondary,
                  color: '#0B0C0E',
                  boxShadow: `3px 3px 0 ${theme.stroke}`,
                }}
              >
                {comboLabel}
              </div>
            )}
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-x-4 bottom-1 h-4 -skew-x-12"
                style={{
                  backgroundColor: theme.primary,
                  boxShadow: `4px 4px 0 ${theme.stroke}`,
                }}
              />
              <span
                className="relative z-10 font-overlay-bold text-5xl sm:text-6xl uppercase tracking-wide whitespace-nowrap leading-none block"
                style={{
                  color: '#FFFFFF',
                  WebkitTextStroke: `2px ${theme.stroke}`,
                  textShadow: `5px 5px 0 ${theme.stroke}`,
                }}
              >
                {popup.text}
              </span>
            </div>
            {settings.showUsername && (
              <div
                className="mt-1.5 px-2.5 py-0.5 text-xs font-bold tracking-wider uppercase -skew-x-6"
                style={{
                  backgroundColor: theme.stroke,
                  color: '#FFFFFF',
                }}
              >
                @{popup.username}
              </div>
            )}
            {settings.showExcerpt && popup.messageExcerpt && (
              <div
                className="mt-1 px-2.5 py-0.5 text-[11px] font-medium max-w-[260px] truncate"
                style={{
                  backgroundColor: 'rgba(11, 12, 14, 0.85)',
                  color: '#E4E4E7',
                }}
              >
                {popup.messageExcerpt}
              </div>
            )}
          </div>
        );
    }
  };

  if (compactPreview) {
    return (
      <div className="flex items-center justify-center w-full h-full overflow-hidden">
        <div style={{ transform: `scale(${finalScale})` }}>{renderStyledContent()}</div>
      </div>
    );
  }

  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: `${popup.xPercent}%`,
        top: `${popup.yPercent}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: Math.floor(popup.createdAt / 100) % 1000,
      }}
    >
      <motion.div
        initial={variants.initial}
        animate={variants.animate}
        exit={variants.exit}
        style={{ willChange: 'transform, opacity' }}
      >
        {renderStyledContent()}
      </motion.div>
    </div>
  );
}
