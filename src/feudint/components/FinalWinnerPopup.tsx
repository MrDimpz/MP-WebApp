import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crown, Sparkles, Trophy, Users } from 'lucide-react';
import type { FinalWinnerCelebrationData } from '../types/game';

interface FinalWinnerPopupProps {
  data: FinalWinnerCelebrationData;
  compact?: boolean;
  readOnly?: boolean;
  onViewScoreboardNow?: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
}

const ChampionAvatar: React.FC<{
  data: FinalWinnerCelebrationData;
  compact?: boolean;
}> = ({ data, compact = false }) => {
  const cleanHandle = (data.championUsername || '').trim().replace(/^@+/, '').toLowerCase();
  const isLikelyRealHandle =
    Boolean(cleanHandle) &&
    !data.championId.startsWith('bot-') &&
    !data.championId.startsWith('local-');
  const proxyUrl = isLikelyRealHandle
    ? `/api/tiktok/avatar/${encodeURIComponent(cleanHandle)}`
    : '';
  const initialSrc = data.championAvatarUrl || proxyUrl;
  const [src, setSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(!initialSrc);

  useEffect(() => {
    const next = data.championAvatarUrl || proxyUrl;
    setSrc(next);
    setFailed(!next);
  }, [data.championAvatarUrl, proxyUrl]);

  const handleError = () => {
    if (proxyUrl && src !== proxyUrl) {
      setSrc(proxyUrl);
      return;
    }
    setFailed(true);
  };

  const sizeClass = compact ? 'w-20 h-20 text-3xl' : 'w-28 h-28 sm:w-32 sm:h-32 text-4xl';

  return (
    <div className="relative inline-flex items-center justify-center">
      <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-[#F6C915] via-[#FFE47A] to-emerald-400 opacity-75 blur-md animate-pulse" />
      <div className="relative rounded-full p-1 bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] shadow-[0_0_36px_rgba(246,201,21,0.65)]">
        {!failed && src ? (
          <img
            src={src}
            alt={data.championName}
            referrerPolicy="no-referrer"
            onError={handleError}
            className={`${sizeClass} rounded-full object-cover bg-[#2B0944]`}
          />
        ) : (
          <div
            style={{ backgroundColor: data.championAvatarColor || '#6D28D9' }}
            className={`${sizeClass} rounded-full flex items-center justify-center font-feud-display font-black text-white uppercase`}
          >
            {(data.championName || 'C').slice(0, 1)}
          </div>
        )}
      </div>
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-gradient-to-b from-[#FFE47A] to-[#D4A437] text-[#1D0830] flex items-center justify-center shadow-lg border-2 border-white/80">
        <Crown className="w-5 h-5" />
      </div>
    </div>
  );
};

export const FinalWinnerPopup: React.FC<FinalWinnerPopupProps> = ({
  data,
  compact = false,
  readOnly = false,
  onViewScoreboardNow,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      if (compact && canvas.parentElement) {
        canvas.width = canvas.parentElement.clientWidth || 540;
        canvas.height = canvas.parentElement.clientHeight || 720;
      } else {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = ['#F6C915', '#FFE47A', '#FFFFFF', '#A855F7', '#10B981', '#F43F5E', '#38BDF8'];
    const count = compact ? 75 : 150;
    const pieces: ConfettiPiece[] = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.85,
      vx: (Math.random() - 0.5) * 3.2,
      vy: 2.4 + Math.random() * 3.8,
      w: 7 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.18,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > canvas.height + 20) {
          p.y = -15;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [compact]);

  const progressPct = Math.max(0, Math.min(100, (data.secondsLeft / 8) * 100));

  return (
    <div
      className={`${
        compact ? 'absolute inset-0 z-50 rounded-2xl' : 'fixed inset-0 z-50'
      } bg-[#12031E]/88 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden`}
      role="dialog"
      aria-modal="true"
      aria-label="Final Winner Celebration"
    >
      <canvas
        ref={canvasRef}
        className={`${compact ? 'absolute' : 'fixed'} inset-0 pointer-events-none z-0`}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 feud-gold-bezel feud-pop-in rounded-2xl p-[3px] w-full ${
          compact ? 'max-w-[440px]' : 'max-w-lg'
        } shadow-[0_30px_90px_rgba(0,0,0,0.92)]`}
      >
        <div
          className={`bg-gradient-to-b from-[#340A54] via-[#1E0534] to-[#12031F] rounded-[14px] text-center text-white relative overflow-hidden ${
            compact ? 'p-5 space-y-4' : 'p-7 sm:p-9 space-y-5'
          }`}
        >
          {/* Radiant Studio Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[#F6C915]/20 blur-3xl"
          />

          <div className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#F6C915]/20 border border-[#F6C915]/60 text-[#FFE47A] text-xs font-extrabold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Feud Live Grand Champion</span>
            <Sparkles className="w-3.5 h-3.5" />
          </div>

          <div className="relative z-10 pt-2">
            <ChampionAvatar data={data} compact={compact} />
          </div>

          <div className="relative z-10 space-y-1.5">
            <h2
              className={`font-feud-display font-bold uppercase tracking-wide text-white drop-shadow-[0_2px_10px_rgba(246,201,21,0.35)] ${
                compact ? 'text-3xl' : 'text-4xl sm:text-5xl'
              }`}
            >
              {data.championName}
            </h2>
            <div className="flex items-center justify-center gap-2 font-feud-mono font-bold text-[#FFE47A] tabular-nums">
              <Trophy className="w-4 h-4 text-[#F6C915]" />
              <span className={compact ? 'text-base' : 'text-xl'}>
                {data.championScore.toLocaleString()} Total Pts
              </span>
              {data.championFinalScore > 0 && (
                <span className="text-xs sm:text-sm text-emerald-300">
                  (+{data.championFinalScore} Top 10)
                </span>
              )}
            </div>
          </div>

          {/* Duel Outcome Strip */}
          <div className="relative z-10 rounded-xl bg-black/35 border border-[#F6C915]/30 p-3 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
              {data.duelHeadline}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#440E6E]/75 border border-[#F6C915]/45 px-2.5 py-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-bold text-[#FFE47A]">
                  <Crown className="w-3.5 h-3.5" />
                  Finalists
                </span>
                <span className="font-feud-mono font-bold text-white tabular-nums">
                  {data.finalistsRoundScore}
                </span>
              </div>
              <div className="rounded-lg bg-emerald-950/75 border border-emerald-400/45 px-2.5 py-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                  <Users className="w-3.5 h-3.5" />
                  Chat
                </span>
                <span className="font-feud-mono font-bold text-white tabular-nums">
                  {data.chatRoundScore}
                </span>
              </div>
            </div>
          </div>

          {/* 8-Second Scoreboard Transition Bar */}
          <div className="relative z-10 space-y-2 pt-1">
            <div className="w-full h-2 rounded-full bg-black/50 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D4A437] via-[#FFE47A] to-emerald-400 transition-all duration-1000 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#D8C5EC]">
              <span className="font-semibold tabular-nums">
                Full scoreboard in {data.secondsLeft}s…
              </span>
              {!readOnly && onViewScoreboardNow && (
                <button
                  type="button"
                  onClick={onViewScoreboardNow}
                  className="inline-flex items-center gap-1 font-extrabold text-[#FFE47A] hover:underline cursor-pointer"
                >
                  <span>View Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
