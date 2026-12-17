import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { InteractiveGameSlug } from '@/lib/interactive-daily-limits';
import { FREE_ROUND_PROMO_DURATION_MS } from '@/lib/interactive-daily-limits';
import { useOverlayPromoSplashReceiver } from '@/lib/live-overlay';

interface FreeRoundPromoSplashProps {
  isOpen: boolean;
  /** Timestamp (ms) when this splash was triggered, used to animate the 3s progress bar */
  triggeredAt?: number;
  durationMs?: number;
  isOverlay?: boolean;
}

/**
 * 3-second branded interstitial shown between round end and the scoreboard
 * whenever a player is playing an interactive game without a Streamer Key
 * (during their 3 free rounds per day).
 */
export const FreeRoundPromoSplash: React.FC<FreeRoundPromoSplashProps> = ({
  isOpen,
  triggeredAt = 0,
  durationMs = FREE_ROUND_PROMO_DURATION_MS,
  isOverlay = false,
}) => {
  const [progressPct, setProgressPct] = useState(100);

  useEffect(() => {
    if (!isOpen) return;
    const startMs = triggeredAt || Date.now();
    const safeDuration = Math.max(500, durationMs);
    let rafId = 0;

    const tick = () => {
      const elapsed = Date.now() - startMs;
      const pct = Math.max(0, Math.min(100, ((safeDuration - elapsed) / safeDuration) * 100));
      setProgressPct(pct);
      if (elapsed < safeDuration) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tick();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, triggeredAt, durationMs]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-[#0A0214]/92 backdrop-blur-md ${
        isOverlay ? 'pointer-events-none' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Thankyou for playing games by The Missing Piece"
    >
      <div className="relative w-full max-w-md rounded-3xl p-[2px] bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#7A5311] shadow-[0_28px_90px_rgba(0,0,0,0.9),0_0_60px_rgba(246,201,21,0.32)]">
        <div className="relative rounded-[22px] bg-gradient-to-b from-[#330B57] via-[#21063A] to-[#12031F] px-6 py-8 sm:px-8 sm:py-10 text-center overflow-hidden">
          {/* Warm Royal Gold Spotlight Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-72 h-52 rounded-full bg-[radial-gradient(circle,rgba(246,201,21,0.36)_0%,rgba(246,201,21,0.08)_48%,transparent_72%)] blur-xl"
          />

          {/* Centered Brand Logo */}
          <div className="relative mx-auto w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute -inset-2 rounded-full bg-gradient-to-tr from-[#F6C915] via-[#FFE47A] to-amber-500 opacity-50 blur-lg animate-pulse"
            />
            <div className="relative w-full h-full rounded-full border-[3px] border-[#F6C915] bg-[#1A052D] p-2 shadow-[0_0_28px_rgba(246,201,21,0.45)] flex items-center justify-center">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-full h-full rounded-full object-contain"
              />
            </div>
          </div>

          {/* Brand Eyebrow */}
          <div className="relative mt-5 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.22em] text-[#FFE47A]">
            <Sparkles className="w-3.5 h-3.5 text-[#F6C915]" />
            <span>The Missing Piece</span>
            <Sparkles className="w-3.5 h-3.5 text-[#F6C915]" />
          </div>

          {/* Exact Requested Message */}
          <p className="relative mt-3 text-lg sm:text-xl font-extrabold leading-snug text-white text-balance">
            Thankyou for playing games by{' '}
            <span className="text-[#FFE47A]">The Missing Piece</span>, find more at{' '}
            <span className="text-[#F6C915] underline decoration-[#F6C915]/60 underline-offset-4">
              missingpiecepuzzles.fun
            </span>
          </p>

          {/* Smooth 3-Second Progress Track */}
          <div className="relative mt-6 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-[#FFE47A] transition-[width] duration-75 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Passive overlay counterpart rendered inside LIVE Overlays so stream viewers
 * see the exact same 3-second Thank-You pop-up between round end and scoreboard.
 */
export const OverlayFreeRoundPromoSplash: React.FC<{
  gameId: InteractiveGameSlug;
}> = ({ gameId }) => {
  const splash = useOverlayPromoSplashReceiver(gameId);

  if (!splash) return null;

  return (
    <FreeRoundPromoSplash
      isOpen
      triggeredAt={splash.triggeredAt}
      durationMs={splash.durationMs}
      isOverlay
    />
  );
};
