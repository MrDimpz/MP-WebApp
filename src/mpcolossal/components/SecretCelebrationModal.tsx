import React, { useEffect, useRef, useState } from 'react';
import { Award, CakeSlice, Compass, Sparkles, Trophy, Volume2 } from 'lucide-react';
import secretCartoonImg from '@/assets/images/colossal_secret_cartoon_1795884805225.jpg';
import finaleCartoonImg from '@/assets/images/colossal_finale_cartoon_1795884806708.jpg';
import cakeSliceImg from '@/assets/images/colossal_cake_slice_1795903323856.jpg';

export type SecretModalVariant = 'reveal' | 'finale';

interface SecretCelebrationModalProps {
  variant: SecretModalVariant | null;
  secretWordCount: number;
  totalWordsSolved: number;
  elapsedSeconds: number;
  atlasScore: number;
  onPrimaryAction: () => void;
  onReplayFanfare?: () => void;
  onOpenLeaderboard?: () => void;
  onReturnToTitle?: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  shape: 'star' | 'ribbon' | 'circle' | 'spark';
  alpha: number;
  decay: number;
  gravity: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface AmbientEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  color: string;
}

const EXPLOSION_COLORS = [
  '#F6C915',
  '#FF4D6D',
  '#10B981',
  '#A855F7',
  '#38BDF8',
  '#FB923C',
  '#FEF08A',
];

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  points: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export const SecretCelebrationModal: React.FC<SecretCelebrationModalProps> = ({
  variant,
  secretWordCount,
  totalWordsSolved,
  elapsedSeconds,
  atlasScore,
  onPrimaryAction,
  onReplayFanfare,
  onOpenLeaderboard,
  onReturnToTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spawnFinaleSalvoRef = useRef<(() => void) | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [cakeImgFailed, setCakeImgFailed] = useState(false);
  const [displayedWords, setDisplayedWords] = useState(totalWordsSolved);
  const [displayedScore, setDisplayedScore] = useState(atlasScore);

  useEffect(() => {
    setImgFailed(false);
    setCakeImgFailed(false);
  }, [variant]);

  // Dramatic staggered count-up synced right after Slab 4 (Stats) slams into place
  useEffect(() => {
    if (variant !== 'finale') {
      setDisplayedWords(totalWordsSolved);
      setDisplayedScore(atlasScore);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setDisplayedWords(totalWordsSolved);
      setDisplayedScore(atlasScore);
      return;
    }

    setDisplayedWords(0);
    setDisplayedScore(0);

    let rafId = 0;
    const startDelayMs = 1220;
    const durationMs = 1050;
    const startTimer = window.setTimeout(() => {
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplayedWords(Math.round(totalWordsSolved * eased));
        setDisplayedScore(Math.round(atlasScore * eased));
        if (t < 1) {
          rafId = window.requestAnimationFrame(step);
        }
      };
      rafId = window.requestAnimationFrame(step);
    }, startDelayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [variant, totalWordsSolved, atlasScore]);

  // Multi-wave high-energy firework, shockwave & golden ember canvas synced to each slab impact
  useEffect(() => {
    if (!variant) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const particles: BurstParticle[] = [];
    const rings: ShockwaveRing[] = [];
    const embers: AmbientEmber[] = [];
    const timers: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Seed gentle rising golden embers for finale atmosphere
    if (variant === 'finale') {
      for (let i = 0; i < 42; i++) {
        embers.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -(0.35 + Math.random() * 0.9),
          size: 1.8 + Math.random() * 3.2,
          alpha: 0.25 + Math.random() * 0.6,
          twinklePhase: Math.random() * Math.PI * 2,
          color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#F6C915' : '#FFFFFF',
        });
      }
    }

    const spawnExplosion = (cx: number, cy: number, count: number, power = 1) => {
      rings.push({
        x: cx,
        y: cy,
        radius: 12,
        maxRadius: Math.min(canvas.width, canvas.height) * 0.44 * power,
        color: EXPLOSION_COLORS[Math.floor(Math.random() * EXPLOSION_COLORS.length)],
        alpha: 0.95,
      });

      if (variant === 'finale' && power >= 1.05) {
        rings.push({
          x: cx,
          y: cy,
          radius: 4,
          maxRadius: Math.min(canvas.width, canvas.height) * 0.28 * power,
          color: '#FEF08A',
          alpha: 0.85,
        });
      }

      const shapes: BurstParticle['shape'][] = ['star', 'ribbon', 'circle', 'spark'];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.32;
        const speed = (3.8 + Math.random() * 12.8) * power;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.4 * power,
          size: 5 + Math.random() * 9.5,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.3,
          color: EXPLOSION_COLORS[Math.floor(Math.random() * EXPLOSION_COLORS.length)],
          shape: shapes[i % shapes.length],
          alpha: 1,
          decay: 0.0075 + Math.random() * 0.0085,
          gravity: 0.13 + Math.random() * 0.08,
        });
      }
    };

    const scheduleSalvo = () => {
      if (variant === 'finale') {
        // Opening flash burst
        spawnExplosion(canvas.width * 0.5, canvas.height * 0.45, 95, 1.15);

        // Synced directly to the 5 broken-slam impacts + punchline drop!
        const finaleSchedule: Array<[number, number, number, number, number]> = [
          [340, 0.5, 0.2, 65, 0.95],    // Slab 1 impact (Top Banner)
          [660, 0.26, 0.34, 70, 1.0],   // Slab 2 impact (Trophy & Headline from left)
          [1000, 0.74, 0.52, 85, 1.12], // Slab 3 impact (Cake from right)
          [1340, 0.28, 0.7, 70, 1.0],   // Slab 4 impact (Stats from bottom-left)
          [1680, 0.5, 0.76, 135, 1.35], // Slab 5 lock-in slam (Footer buttons)
          [2020, 0.5, 0.48, 125, 1.3],  // Punchline drop ("What are you going to do now?")
          [2420, 0.18, 0.3, 75, 1.05],
          [2680, 0.82, 0.3, 75, 1.05],
          [3080, 0.5, 0.24, 110, 1.2],
        ];
        for (const [delay, rx, ry, cnt, pwr] of finaleSchedule) {
          timers.push(
            window.setTimeout(() => {
              spawnExplosion(canvas.width * rx, canvas.height * ry, cnt, pwr);
            }, delay)
          );
        }
        return;
      }

      // Reveal variant salvo
      spawnExplosion(canvas.width * 0.5, canvas.height * 0.46, 110, 1.25);
      const revealSchedule: Array<[number, number, number, number, number]> = [
        [260, 0.22, 0.34, 65, 1.0],
        [480, 0.78, 0.32, 65, 1.0],
        [820, 0.32, 0.68, 60, 0.95],
        [1120, 0.68, 0.65, 60, 0.95],
        [1520, 0.5, 0.24, 90, 1.15],
      ];
      for (const [delay, rx, ry, cnt, pwr] of revealSchedule) {
        timers.push(
          window.setTimeout(() => {
            spawnExplosion(canvas.width * rx, canvas.height * ry, cnt, pwr);
          }, delay)
        );
      }
    };

    spawnFinaleSalvoRef.current = scheduleSalvo;
    scheduleSalvo();

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Floating golden celebratory embers
      for (const ember of embers) {
        ember.x += ember.vx;
        ember.y += ember.vy;
        ember.twinklePhase += 0.06;
        if (ember.y < -12) {
          ember.y = canvas.height + 12;
          ember.x = Math.random() * canvas.width;
        }
        if (ember.x < -12) ember.x = canvas.width + 12;
        if (ember.x > canvas.width + 12) ember.x = -12;

        const twinkle = 0.45 + 0.55 * Math.sin(ember.twinklePhase);
        ctx.save();
        ctx.globalAlpha = ember.alpha * twinkle;
        ctx.fillStyle = ember.color;
        drawStar(ctx, ember.x, ember.y, ember.size * 1.4, ember.size * 0.45, 4);
        ctx.restore();
      }

      // Expanding shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.radius += (ring.maxRadius - ring.radius) * 0.12 + 4.5;
        ring.alpha *= 0.92;
        if (ring.alpha < 0.02 || ring.radius >= ring.maxRadius) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.982;
        p.vy = p.vy * 0.985 + p.gravity;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'star') {
          drawStar(ctx, 0, 0, p.size, p.size * 0.44, 5);
        } else if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size * 0.7, -p.size * 0.28, p.size * 1.4, p.size * 0.56);
        } else if (p.shape === 'spark') {
          drawStar(ctx, 0, 0, p.size * 1.15, p.size * 0.25, 4);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    return () => {
      spawnFinaleSalvoRef.current = null;
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [variant]);

  if (!variant) return null;

  const isReveal = variant === 'reveal';
  const formatTime = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    if (hrs > 0) {
      return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
    }
    return `${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isReveal ? 'Hidden Extension Unlocked' : 'Colossal Atlas Completed'}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#12031D]/85 backdrop-blur-sm overflow-y-auto overflow-x-hidden ${
        !isReveal ? 'colossal-backdrop-in' : ''
      }`}
    >
      {/* Dramatic Opening Flash, Lock-In Flash & Rotating Golden Sunburst Behind Card (Finale) */}
      {!isReveal && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(254,240,138,0.95)_0%,rgba(246,201,21,0.55)_38%,transparent_75%)] colossal-flash-burst"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(254,240,138,0.85)_0%,rgba(246,201,21,0.35)_45%,transparent_78%)] colossal-lock-flash"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed left-1/2 top-1/2 z-0 w-[140vmax] h-[140vmax] colossal-sunburst-spin"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, rgba(246, 201, 21, 0.16) 0deg 10deg, transparent 10deg 24deg)',
              maskImage: 'radial-gradient(circle at center, black 0%, rgba(0,0,0,0.45) 40%, transparent 70%)',
              WebkitMaskImage:
                'radial-gradient(circle at center, black 0%, rgba(0,0,0,0.45) 40%, transparent 70%)',
            }}
          />
        </>
      )}

      {/* Full-screen Visual Explosion Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      />

      {/* Comic Pop-Up Card */}
      {isReveal ? (
        <div className="relative z-10 w-full max-w-lg my-auto animate-in zoom-in-75 fade-in duration-300">
          <div className="relative rounded-3xl border-4 border-[#1D0830] shadow-[10px_10px_0px_#1D0830] overflow-hidden bg-gradient-to-b from-[#FFF8D6] via-[#FFFDF2] to-[#FCE7F3] text-[#1D0830]">
            {/* Top Comic Action Banner */}
            <div className="px-5 py-3 border-b-4 border-[#1D0830] flex items-center justify-between gap-2 bg-[#F6C915] text-[#1D0830]">
              <div className="flex items-center gap-2 font-black tracking-tight text-sm">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>PLOT TWIST!</span>
              </div>
              <span className="font-mono-tabular text-xs font-extrabold">+25 × 200 VAULT</span>
            </div>

            <div className="p-5 sm:p-7 flex flex-col items-center text-center space-y-4 sm:space-y-5">
              {/* Prominent Comic Banner: The Cake is a Lie! */}
              <div className="w-full -rotate-1 bg-[#DC2626] text-[#FEF08A] border-4 border-[#1D0830] rounded-2xl px-4 py-2.5 shadow-[5px_5px_0px_#1D0830]">
                <p className="text-2xl sm:text-3xl font-black tracking-tight uppercase drop-shadow-xs">
                  The Cake is a Lie!
                </p>
              </div>

              {/* Cartoon Illustration */}
              <div className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-2xl border-4 border-[#1D0830] shadow-[6px_6px_0px_#1D0830] overflow-hidden bg-[#2B0938] shrink-0">
                {!imgFailed ? (
                  <img
                    src={secretCartoonImg}
                    alt="Mischievous puzzle master opening a hidden trapdoor under a crossword grid"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#3b0d47] to-[#1D0830] text-[#F6C915] p-4">
                    <Compass className="w-12 h-12" />
                  </div>
                )}
              </div>

              {/* Comic Speech Bubble */}
              <div className="relative bg-white border-4 border-[#1D0830] rounded-2xl px-5 py-3.5 shadow-[5px_5px_0px_#1D0830]">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-tight text-[#1D0830] [text-wrap:balance]">
                  “You really thought I&apos;d make it that easy!”
                </h2>
              </div>

              <p className="text-sm sm:text-base font-semibold text-[#3b0d47] leading-relaxed max-w-md">
                A hidden <strong className="font-extrabold">25 × 200</strong> underground vault
                with <strong className="font-extrabold">{secretWordCount.toLocaleString()} brand-new clues</strong>{' '}
                just cracked open beneath the bottom of the Colossal Atlas.
              </p>

              <button
                type="button"
                onClick={onPrimaryAction}
                className="w-full sm:w-auto px-7 py-3.5 text-base font-black text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] active:translate-y-0.5 border-4 border-[#1D0830] rounded-2xl shadow-[5px_5px_0px_#1D0830] transition-transform cursor-pointer whitespace-nowrap"
              >
                Bring It On!
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* GRAND FINALE: 5-Section Broken Slam Assembly */
        <div className="relative z-10 w-full max-w-lg my-auto colossal-multi-shake">
          {/* Golden Victory Aura Behind Assembled Finale Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-[#F6C915]/40 via-[#FF4D6D]/25 to-[#10B981]/35 blur-2xl colossal-aura-pulse"
          />

          {/* Unified silhouette drop-shadow so each flying slab carries a crisp comic shadow that merges seamlessly on impact */}
          <div className="relative flex flex-col text-[#1D0830] drop-shadow-[10px_10px_0px_#1D0830]">
            {/* SLAB 1: Top Comic Action Banner — slams DOWN from above */}
            <div className="relative z-50 overflow-hidden px-5 py-3 border-4 border-[#1D0830] rounded-t-3xl flex items-center justify-between gap-2 bg-[#2B0938] text-[#F6C915] colossal-slam-top">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-[#FEF08A]/45 to-transparent colossal-sheen-sweep"
              />
              <div className="relative flex items-center gap-2 font-black tracking-tight text-sm">
                <Trophy className="w-4 h-4 shrink-0 colossal-trophy-spin" />
                <span>GRAND CHAMPION</span>
              </div>
              <span className="relative font-mono-tabular text-xs font-extrabold tabular-nums">
                {displayedWords.toLocaleString()} WORDS
              </span>
            </div>

            {/* SLAB 2: Trophy & Congratulations Headline — slams in from LEFT */}
            <div className="relative z-40 px-5 sm:px-7 pt-5 sm:pt-7 pb-4 sm:pb-5 border-x-4 border-[#1D0830] bg-gradient-to-b from-[#FEF9C3] to-[#FFFBE0] colossal-slam-left">
              <div className="flex items-center justify-center gap-3">
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-3 border-[#1D0830] shadow-[4px_4px_0px_#1D0830] overflow-hidden bg-[#2B0938] shrink-0">
                  {!imgFailed ? (
                    <img
                      src={finaleCartoonImg}
                      alt="Golden crossword champion trophy surrounded by fanfare trumpets and fireworks"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#3b0d47] to-[#1D0830] text-[#F6C915]">
                      <Award className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="text-left space-y-1">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-tight text-[#1D0830] [text-wrap:balance]">
                    Congratulations! You Conquered the Entire Colossal Atlas!
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#3b0d47] leading-snug">
                    Every single clue across the 200×200 broadsheet and the hidden 25×200 vault has
                    been solved.
                  </p>
                </div>
              </div>
            </div>

            {/* SLAB 3: Inviting Slice of Cake & Closing Question — slams in from RIGHT */}
            <div className="relative z-30 -mt-px px-5 sm:px-7 pb-4 sm:pb-5 border-x-4 border-[#1D0830] bg-gradient-to-b from-[#FFFBE0] via-[#FFFDF5] to-[#F7FEF8] text-center colossal-slam-right">
              <div className="w-full bg-[#2B0938] text-[#F6C915] border-4 border-[#1D0830] rounded-2xl overflow-hidden shadow-[6px_6px_0px_#1D0830]">
                <div className="relative w-full aspect-[4/3] max-h-56 overflow-hidden border-b-4 border-[#1D0830] bg-[#1a0624]">
                  {!cakeImgFailed ? (
                    <img
                      src={cakeSliceImg}
                      alt="A rich, inviting multi-layer chocolate and vanilla slice of celebration cake topped with fresh berries"
                      referrerPolicy="no-referrer"
                      onError={() => setCakeImgFailed(true)}
                      className="w-full h-full object-cover colossal-cake-zoom"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#3b0d47] to-[#1D0830] text-[#F6C915] p-4">
                      <CakeSlice className="w-12 h-12" />
                      <span className="text-sm font-bold">Your Well-Earned Slice of Cake</span>
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent via-white/40 to-transparent colossal-sheen-sweep-once"
                  />
                </div>
                <div className="px-5 py-4 space-y-1">
                  <p className="text-xs font-bold text-amber-200 tracking-wide colossal-fade-up">
                    Okay, now the cake is real.
                  </p>
                  <p className="text-xl sm:text-2xl font-black tracking-tight text-[#F6C915] colossal-punchline-drop">
                    What are you going to do now?
                  </p>
                </div>
              </div>
            </div>

            {/* SLAB 4: Clean Tabular Summary — slams diagonally from BOTTOM-LEFT */}
            <div className="relative z-20 -mt-px px-5 sm:px-7 pb-4 sm:pb-5 border-x-4 border-[#1D0830] bg-gradient-to-b from-[#F7FEF8] to-[#F0FDF5] colossal-slam-diag-left">
              <div className="w-full grid grid-cols-3 gap-2.5 text-center font-mono-tabular tabular-nums">
                <div className="p-2.5 bg-white border-2 border-[#1D0830] rounded-xl colossal-stat-pop-1">
                  <div className="text-[11px] font-bold text-[#581c6b]">Words</div>
                  <div className="text-base font-black text-[#1D0830]">
                    {displayedWords.toLocaleString()}
                  </div>
                </div>
                <div className="p-2.5 bg-white border-2 border-[#1D0830] rounded-xl colossal-stat-pop-2">
                  <div className="text-[11px] font-bold text-[#581c6b]">Time</div>
                  <div className="text-base font-black text-[#1D0830]">
                    {formatTime(elapsedSeconds)}
                  </div>
                </div>
                <div className="p-2.5 bg-white border-2 border-[#1D0830] rounded-xl colossal-stat-pop-3">
                  <div className="text-[11px] font-bold text-[#581c6b]">Score</div>
                  <div className="text-base font-black text-[#1D0830]">
                    {displayedScore.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* SLAB 5: Action Buttons Footer — slams UP from below to lock the entire card shut */}
            <div className="relative z-10 -mt-px px-5 sm:px-7 pt-1 pb-5 sm:pb-7 border-x-4 border-b-4 border-[#1D0830] rounded-b-3xl bg-gradient-to-b from-[#F0FDF5] to-[#ECFDF5] colossal-slam-bottom">
              <div className="w-full flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="relative overflow-hidden px-5 py-2.5 text-sm font-black text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] border-3 border-[#1D0830] rounded-xl shadow-[4px_4px_0px_#1D0830] transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/55 to-transparent colossal-sheen-sweep"
                  />
                  <span className="relative">Inspect Completed Board</span>
                </button>
                {onReplayFanfare && (
                  <button
                    type="button"
                    onClick={() => {
                      onReplayFanfare();
                      spawnFinaleSalvoRef.current?.();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-extrabold text-[#1D0830] bg-white hover:bg-amber-50 border-3 border-[#1D0830] rounded-xl shadow-[4px_4px_0px_#1D0830] transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Fanfare</span>
                  </button>
                )}
                {onOpenLeaderboard && (
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-extrabold text-[#1D0830] bg-emerald-200 hover:bg-emerald-300 border-3 border-[#1D0830] rounded-xl shadow-[4px_4px_0px_#1D0830] transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>Leaderboard</span>
                  </button>
                )}
                {onReturnToTitle && (
                  <button
                    type="button"
                    onClick={onReturnToTitle}
                    className="px-4 py-2.5 text-sm font-bold text-[#3b0d47] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Title Screen
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
