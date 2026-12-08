import React, { useEffect, useRef } from 'react';
import { Crown, RotateCcw, SlidersHorizontal, Trophy, Users } from 'lucide-react';
import type { Player } from '../types/game';

export type ScoreboardPlayerLike = Pick<
  Player,
  'id' | 'name' | 'score' | 'isFinalist' | 'finalRoundScore'
> & {
  username?: string;
  avatarUrl?: string;
  isHuman?: boolean;
};

interface FinalScoreboardModalProps {
  players: ScoreboardPlayerLike[];
  finalistsRoundScore: number;
  chatRoundScore: number;
  autoAdvanceCountdown?: number | null;
  compact?: boolean;
  readOnly?: boolean;
  onPlayAgain?: () => void;
  onBackToSetup?: () => void;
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

export const FinalScoreboardModal: React.FC<FinalScoreboardModalProps> = ({
  players,
  finalistsRoundScore,
  chatRoundScore,
  autoAdvanceCountdown = null,
  compact = false,
  readOnly = false,
  onPlayAgain,
  onBackToSetup,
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
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;
      } else {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = ['#F6C915', '#FFE47A', '#FFFFFF', '#A855F7', '#10B981', '#F43F5E'];
    const count = compact ? 65 : 120;
    const pieces: ConfettiPiece[] = Array.from({ length: count }, () => ({
      x: Math.random() * Math.max(canvas.width, 320),
      y: -20 - Math.random() * Math.max(canvas.height, 420) * 0.75,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 2.0 + Math.random() * 2.8,
      w: 6 + Math.random() * 5,
      h: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14,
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

  const rankedAll = [...players].sort(
    (a, b) => b.score - a.score || b.finalRoundScore - a.finalRoundScore || a.name.localeCompare(b.name)
  );
  const finalists = rankedAll.filter((p) => p.isFinalist);
  const chatPlayers = rankedAll.filter((p) => !p.isFinalist);
  const overallWinner = finalists[0] ?? rankedAll[0];
  const topChatChallenger = [...chatPlayers].sort(
    (a, b) => b.finalRoundScore - a.finalRoundScore || b.score - a.score
  )[0];

  const duelHeadline =
    finalistsRoundScore > chatRoundScore
      ? 'Finalists defended the board!'
      : chatRoundScore > finalistsRoundScore
      ? 'The Remaining Chat stole the Top 10!'
      : 'Dead heat between Finalists & Chat!';

  const tableRows = (finalists.length > 0 ? finalists : rankedAll).slice(0, compact ? 8 : 10);

  return (
    <div
      className={
        compact
          ? 'absolute inset-0 z-40 bg-[#12031E]/88 backdrop-blur-sm flex items-start justify-center pt-2 px-2.5 pb-3 overflow-y-auto rounded-2xl'
          : 'fixed inset-0 z-50 bg-[#12031E]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto'
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby="final-scoreboard-title"
    >
      <canvas
        ref={canvasRef}
        className={compact ? 'absolute inset-0 pointer-events-none z-0' : 'fixed inset-0 pointer-events-none z-0'}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 feud-gold-bezel feud-pop-in rounded-2xl p-[3px] w-full ${
          compact ? 'max-w-[490px] max-h-full mt-0.5' : 'max-w-2xl my-auto'
        }`}
      >
        <div
          className={`bg-gradient-to-b from-[#2B0944] via-[#1B052F] to-[#130320] rounded-[14px] text-white ${
            compact ? 'p-3.5 space-y-2.5 max-h-full overflow-y-auto feud-scroll' : 'p-6 sm:p-8 space-y-6'
          }`}
        >
          {/* Grand Champion Header */}
          <div className="text-center space-y-1.5">
            <div
              className={`${
                compact ? 'w-11 h-11 rounded-xl' : 'w-16 h-16 rounded-2xl'
              } mx-auto bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] flex items-center justify-center shadow-[0_0_32px_rgba(246,201,21,0.55)]`}
            >
              <Trophy className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
            </div>
            <p className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-[#FFE47A] pt-0.5">
              Grand Champion · Feud Live Final Scoreboard
            </p>
            <h2
              id="final-scoreboard-title"
              className={`font-feud-display font-bold uppercase tracking-wide text-white truncate ${
                compact ? 'text-2xl' : 'text-3xl sm:text-5xl'
              }`}
            >
              {overallWinner?.name ?? 'Champion'}
            </h2>
            <p
              className={`font-feud-mono font-bold text-[#FFE47A] tabular-nums ${
                compact ? 'text-sm' : 'text-lg sm:text-xl'
              }`}
            >
              {(overallWinner?.score ?? 0).toLocaleString()} Total Points
              {overallWinner && overallWinner.finalRoundScore > 0
                ? ` · +${overallWinner.finalRoundScore} in Top 10`
                : ''}
            </p>
          </div>

          {/* Finalists vs. The Chat Comparison Breakdown */}
          <div className={compact ? 'space-y-2' : 'space-y-3'}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                className={`font-feud-display font-bold uppercase tracking-wide text-white ${
                  compact ? 'text-sm' : 'text-lg'
                }`}
              >
                Finalists vs. The Chat
              </h3>
              <span className="text-[11px] font-bold text-[#FFE47A]">{duelHeadline}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <div
                className={`${compact ? 'p-2.5' : 'p-4'} rounded-xl border ${
                  finalistsRoundScore >= chatRoundScore
                    ? 'bg-[#380E5C] border-[#F6C915]'
                    : 'bg-[#24073D] border-white/12'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 font-bold text-[#FFE47A] ${
                      compact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                    <span className="truncate">Finalists</span>
                  </span>
                  <span
                    className={`font-feud-mono font-bold text-white tabular-nums shrink-0 ${
                      compact ? 'text-base' : 'text-2xl'
                    }`}
                  >
                    {finalistsRoundScore}
                  </span>
                </div>
                {!compact && (
                  <p className="text-xs text-[#D8C5EC] mt-1.5">
                    Top 10 points scored across {finalists.length} qualified{' '}
                    {finalists.length === 1 ? 'finalist' : 'finalists'}.
                  </p>
                )}
              </div>

              <div
                className={`${compact ? 'p-2.5' : 'p-4'} rounded-xl border ${
                  chatRoundScore > finalistsRoundScore
                    ? 'bg-emerald-950/75 border-emerald-400'
                    : 'bg-[#24073D] border-white/12'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 font-bold text-emerald-300 ${
                      compact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">The Chat</span>
                  </span>
                  <span
                    className={`font-feud-mono font-bold text-white tabular-nums shrink-0 ${
                      compact ? 'text-base' : 'text-2xl'
                    }`}
                  >
                    {chatRoundScore}
                  </span>
                </div>
                {!compact && (
                  <p className="text-xs text-[#D8C5EC] mt-1.5">
                    {topChatChallenger
                      ? `Top challenger: ${topChatChallenger.name} (+${topChatChallenger.finalRoundScore} pts)`
                      : 'Collective score from remaining chat players.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Finalist Rankings Table */}
          <div className="space-y-1.5">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#C8B2DE]">
              Final Leaderboard
            </h3>
            <div className="rounded-xl border border-[#F6C915]/25 overflow-hidden bg-[#140322]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] sm:text-[11px] uppercase tracking-wider text-[#C8B2DE]">
                    <th className={compact ? 'py-1.5 px-2.5 font-bold' : 'py-2.5 px-4 font-bold'}>
                      Rank
                    </th>
                    <th className={compact ? 'py-1.5 px-2.5 font-bold' : 'py-2.5 px-4 font-bold'}>
                      Player
                    </th>
                    <th
                      className={`${
                        compact ? 'py-1.5 px-2.5' : 'py-2.5 px-4'
                      } font-bold text-right`}
                    >
                      Top 10
                    </th>
                    <th
                      className={`${
                        compact ? 'py-1.5 px-2.5' : 'py-2.5 px-4'
                      } font-bold text-right`}
                    >
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-white/8 ${compact ? 'text-xs' : 'text-sm'}`}>
                  {tableRows.map((p, idx) => (
                    <tr
                      key={p.id}
                      className={
                        idx === 0
                          ? 'bg-[#3D1260]/65'
                          : p.isHuman
                          ? 'bg-[#340A54]/70'
                          : undefined
                      }
                    >
                      <td
                        className={`${
                          compact ? 'py-1.5 px-2.5' : 'py-2.5 px-4'
                        } font-feud-mono text-xs text-[#C8B2DE] tabular-nums`}
                      >
                        #{idx + 1}
                      </td>
                      <td
                        className={`${
                          compact ? 'py-1.5 px-2.5' : 'py-2.5 px-4'
                        } font-bold text-white max-w-[160px] truncate`}
                      >
                        {p.name}
                        {p.isHuman && !readOnly && (
                          <span className="ml-2 text-xs font-semibold text-[#FFE47A]">
                            (You)
                          </span>
                        )}
                      </td>
                      <td
                        className={`${
                          compact ? 'py-1.5 px-2.5' : 'py-2.5 px-4'
                        } text-right font-feud-mono text-xs text-emerald-300 tabular-nums`}
                      >
                        +{p.finalRoundScore}
                      </td>
                      <td
                        className={`${
                          compact ? 'py-1.5 px-2.5' : 'py-2.5 px-4'
                        } text-right font-feud-mono font-bold text-[#FFE47A] tabular-nums`}
                      >
                        {p.score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Actions (Host view) or Auto-Run countdown (Overlay view) */}
          {!readOnly ? (
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              {onPlayAgain && (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="w-full sm:flex-1 py-3 px-6 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-lg font-bold uppercase tracking-wider hover:brightness-105 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {autoAdvanceCountdown !== null
                      ? `Play Again (${autoAdvanceCountdown}s)`
                      : 'Play Again'}
                  </span>
                </button>
              )}
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  className="w-full sm:w-auto py-3 px-5 rounded-xl bg-white/10 hover:bg-white/16 border border-[#F6C915]/35 text-[#FFE47A] text-sm font-bold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Host Setup</span>
                </button>
              )}
            </div>
          ) : autoAdvanceCountdown !== null ? (
            <div className="pt-1 text-center text-xs font-extrabold uppercase tracking-widest text-emerald-300 font-feud-mono tabular-nums">
              Starting Next Show in {autoAdvanceCountdown}s…
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
