import React from 'react';
import { Sparkles, Trophy, X, SkipForward } from 'lucide-react';
import { GwIntWinnerInfo } from '../types';

interface SolvePopupModalProps {
  winner: GwIntWinnerInfo | null;
  autoNextCountdown: number | null;
  compact?: boolean;
  onNextPuzzle?: () => void;
  onDismiss?: () => void;
}

export const SolvePopupModal: React.FC<SolvePopupModalProps> = ({
  winner,
  autoNextCountdown,
  compact = false,
  onNextPuzzle,
  onDismiss,
}) => {
  if (!winner) return null;

  const solvers =
    winner.solvers && winner.solvers.length > 0
      ? winner.solvers
      : winner.isHostReveal
      ? []
      : [
          {
            username: winner.username,
            nickname: winner.nickname,
            avatarUrl: winner.avatarUrl,
            prize: winner.prize,
            totalWins: winner.totalWins,
            solvedAt: 0,
          },
        ];

  const primarySolver = solvers[0] || null;
  const extraSolvers = solvers.slice(1);

  return (
    <div
      className={`${
        compact ? 'absolute' : 'fixed'
      } inset-0 z-50 flex items-center justify-center p-4 bg-[#12031E]/80 backdrop-blur-sm`}
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle Solved"
    >
      <div
        className={`gw-vote-pop relative w-full ${
          compact ? 'max-w-[420px]' : 'max-w-[480px]'
        } rounded-2xl p-[3px] gw-gold-bezel shadow-[0_24px_70px_rgba(0,0,0,0.85)]`}
      >
        <div
          className={`relative rounded-[13px] bg-gradient-to-b from-[#2E0B4A] via-[#1C0530] to-[#140322] text-center text-white ${
            compact ? 'p-5 space-y-3' : 'p-6 space-y-4'
          }`}
        >
          {!compact && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close Winner Popup"
              className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5D8F5] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Top Badge */}
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-xs font-extrabold uppercase tracking-wider shadow">
            <Sparkles className="w-3.5 h-3.5" />
            {winner.isHostReveal
              ? 'Answer Revealed'
              : solvers.length > 1
              ? `Puzzle Solved · ${solvers.length} Winners!`
              : 'Puzzle Solved!'}
          </div>

          {/* Primary Solver Avatar & Nickname */}
          {primarySolver && (
            <div className="flex flex-col items-center gap-2">
              <div className="relative">
                {primarySolver.avatarUrl ? (
                  <img
                    src={primarySolver.avatarUrl}
                    alt={primarySolver.nickname}
                    className={`${
                      compact ? 'w-20 h-20' : 'w-24 h-24'
                    } rounded-full object-cover border-[3px] border-[#F6C915] shadow-[0_0_28px_rgba(246,201,21,0.55)]`}
                  />
                ) : (
                  <div
                    className={`${
                      compact ? 'w-20 h-20 text-3xl' : 'w-24 h-24 text-4xl'
                    } rounded-full bg-gradient-to-br from-[#6D28D9] to-[#3B0764] border-[3px] border-[#F6C915] shadow-[0_0_28px_rgba(246,201,21,0.45)] flex items-center justify-center font-gw-display font-extrabold text-[#FFE47A]`}
                  >
                    {primarySolver.nickname.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#F6C915] text-[#1D0830] flex items-center justify-center shadow-lg border-2 border-[#1C0530]">
                  <Trophy className="w-3.5 h-3.5" />
                </span>
              </div>

              <div>
                <div
                  className={`font-gw-display font-bold text-white tracking-wide leading-tight ${
                    compact ? 'text-2xl' : 'text-3xl'
                  }`}
                >
                  {primarySolver.nickname}
                </div>
                <div className="text-xs font-bold text-[#FFE47A] mt-0.5">
                  Total Wins: {primarySolver.totalWins}
                </div>
              </div>
            </div>
          )}

          {/* Additional Credited Solvers (who answered within the invisible 4s lag grace window) */}
          {extraSolvers.length > 0 && (
            <div className="rounded-xl bg-[#25083C]/90 border border-emerald-400/35 px-3 py-2.5 space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                Also Credited
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {extraSolvers.map((solver) => (
                  <div
                    key={solver.username}
                    className="gw-vote-pop inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-[#160426] border border-[#F6C915]/55 shadow"
                  >
                    {solver.avatarUrl ? (
                      <img
                        src={solver.avatarUrl}
                        alt={solver.nickname}
                        className="w-6 h-6 rounded-full object-cover border border-[#F6C915] shrink-0"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-[#4C1D95] text-[#FFE47A] text-[11px] font-extrabold flex items-center justify-center border border-[#F6C915]/60 shrink-0">
                        {solver.nickname.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="text-xs font-extrabold text-white max-w-[120px] truncate">
                      {solver.nickname}
                    </span>
                    <span className="text-[10px] font-extrabold text-emerald-300">
                      {solver.totalWins}W
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Final Answer Box */}
          <div className="rounded-xl bg-black/40 border border-[#F6C915]/35 px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#C8B2DE]">
              {winner.category}
            </div>
            <div
              className={`font-gw-display font-bold tracking-wider text-[#FFE47A] mt-0.5 ${
                compact ? 'text-xl' : 'text-2xl'
              }`}
            >
              {winner.phrase}
            </div>
          </div>

          {/* Prize Badge */}
          {winner.prize > 0 && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-gw-display text-2xl font-extrabold shadow-lg">
              +£{winner.prize.toLocaleString()}
              {solvers.length > 1 && (
                <span className="text-xs font-sans font-black uppercase tracking-wide opacity-80">
                  each
                </span>
              )}
            </div>
          )}

          {/* Host Action Button OR Overlay Countdown */}
          {!compact && onNextPuzzle ? (
            <div className="pt-1">
              <button
                type="button"
                onClick={onNextPuzzle}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] hover:brightness-105 text-[#1D0830] text-sm font-extrabold uppercase tracking-wider cursor-pointer shadow-lg inline-flex items-center justify-center gap-2"
              >
                <SkipForward className="w-4 h-4" />
                {autoNextCountdown !== null
                  ? `Next Puzzle (${autoNextCountdown}s)`
                  : 'Next Puzzle'}
              </button>
            </div>
          ) : autoNextCountdown !== null ? (
            <div className="text-xs font-bold text-[#D1BEE8]">
              Next puzzle in {autoNextCountdown}s...
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
