import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  isStar: boolean;
}

/**
 * Lightweight, pointer-events-none drifting winter snowfall overlay.
 * Pauses automatically when tab is hidden or when user prefers reduced motion.
 */
export function ChristmasSnowfall({ disabled = false }: { disabled?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = 1;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = 1;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakeCount = width < 768 ? 28 : 42;
    const flakes: Snowflake[] = Array.from({ length: flakeCount }, (_, i) => {
      const depth = (i % 3) / 2; // 0, 0.5, 1
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.4 + depth * 2.4 + Math.random() * 1.1,
        vy: 18 + depth * 26 + Math.random() * 14,
        vx: -6 + Math.random() * 12,
        swayAmp: 10 + Math.random() * 18,
        swayFreq: 0.45 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + depth * 0.42 + Math.random() * 0.14,
        isStar: i % 9 === 0,
      };
    });

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      if (document.hidden) {
        lastTs = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const rawDtMs = now - lastTs;
      if (rawDtMs < 32) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.06, Math.max(0.001, rawDtMs / 1000));
      lastTs = now;
      elapsed += dt;

      const isDark = document.documentElement.classList.contains('dark');
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * dt;

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x < -14) f.x = width + 14;
        else if (f.x > width + 14) f.x = -14;

        ctx.save();
        ctx.translate(f.x, f.y);
        if (isDark) {
          ctx.fillStyle = `rgba(248, 252, 255, ${f.alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(180, 212, 200, ${(f.alpha * 0.72).toFixed(3)})`;
        }

        if (f.isStar && f.r >= 2.6) {
          ctx.strokeStyle = isDark
            ? `rgba(254, 243, 199, ${(f.alpha * 0.85).toFixed(3)})`
            : `rgba(15, 81, 50, ${(f.alpha * 0.35).toFixed(3)})`;
          ctx.lineWidth = 1;
          for (let a = 0; a < 3; a++) {
            const ang = (a * Math.PI) / 3 + elapsed * 0.2;
            const dx = Math.cos(ang) * f.r * 1.4;
            const dy = Math.sin(ang) * f.r * 1.4;
            ctx.beginPath();
            ctx.moveTo(-dx, -dy);
            ctx.lineTo(dx, dy);
            ctx.stroke();
          }
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [disabled]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[55] h-full w-full"
    />
  );
}

const GARLAND_BULBS = [
  { color: '#EF4444', glow: 'rgba(239, 68, 68, 0.75)', delay: '0s' },
  { color: '#F6C915', glow: 'rgba(246, 201, 21, 0.8)', delay: '0.45s' },
  { color: '#22C55E', glow: 'rgba(34, 197, 94, 0.75)', delay: '0.9s' },
  { color: '#7DD3FC', glow: 'rgba(125, 211, 252, 0.75)', delay: '1.35s' },
  { color: '#F6C915', glow: 'rgba(246, 201, 21, 0.8)', delay: '0.25s' },
  { color: '#EF4444', glow: 'rgba(239, 68, 68, 0.75)', delay: '0.7s' },
  { color: '#22C55E', glow: 'rgba(34, 197, 94, 0.75)', delay: '1.15s' },
  { color: '#FDE68A', glow: 'rgba(253, 230, 138, 0.8)', delay: '1.6s' },
  { color: '#EF4444', glow: 'rgba(239, 68, 68, 0.75)', delay: '0.35s' },
  { color: '#7DD3FC', glow: 'rgba(125, 211, 252, 0.75)', delay: '0.8s' },
  { color: '#F6C915', glow: 'rgba(246, 201, 21, 0.8)', delay: '1.25s' },
  { color: '#22C55E', glow: 'rgba(34, 197, 94, 0.75)', delay: '1.7s' },
  { color: '#EF4444', glow: 'rgba(239, 68, 68, 0.75)', delay: '0.5s' },
  { color: '#F6C915', glow: 'rgba(246, 201, 21, 0.8)', delay: '1.0s' },
  { color: '#22C55E', glow: 'rgba(34, 197, 94, 0.75)', delay: '1.45s' },
  { color: '#7DD3FC', glow: 'rgba(125, 211, 252, 0.75)', delay: '0.15s' },
];

/**
 * Slim, non-intrusive festive string-light strip along the top edge of the site.
 */
export function ChristmasGarland() {
  return (
    <div
      aria-hidden="true"
      className="christmas-garland pointer-events-none relative w-full h-[18px] overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1440 22"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d="M0,4 Q90,15 180,5 T360,5 T540,5 T720,5 T900,5 T1080,5 T1260,5 T1440,4"
          fill="none"
          stroke="rgba(16, 82, 52, 0.65)"
          strokeWidth="2"
        />
      </svg>
      <div className="relative flex h-full w-full items-center justify-around px-3">
        {GARLAND_BULBS.map((bulb, idx) => (
          <span
            key={idx}
            className="christmas-bulb inline-block h-[9px] w-[7px] rounded-full"
            style={{
              backgroundColor: bulb.color,
              boxShadow: `0 0 8px 1.5px ${bulb.glow}`,
              animationDelay: bulb.delay,
              transform: `translateY(${idx % 2 === 0 ? '2px' : '-1px'})`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
