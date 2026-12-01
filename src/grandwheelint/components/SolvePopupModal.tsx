import React, { useState } from 'react';
import { Sparkles, Trophy, X, SkipForward } from 'lucide-react';
import { GwIntSolverEntry, GwIntWinnerInfo } from '../types';

interface SolvePopupModalProps {
  winner: GwIntWinnerInfo | null;
  autoNextCountdown: number | null;
  compact?: boolean;
  onNextPuzzle?: () => void;
  onDismiss?: () => void;
}

const SolverAvatar: React.FC<{
  solver: GwIntSolverEntry;
  sizeClass: string;
  textClass: string;
  borderClass?: string;
}> = ({
  solver,
  sizeClass,
  textClass,
  borderClass = 'border-[3px] border-[#F6C915]',
}) => {
  const cleanHandle = (solver.username || '').trim().replace(/^@+/, '').toLowerCase();
  const proxyUrl = cleanHandle
    ? `/api/tiktok/avatar/${encodeURIComponent(cleanHandle)}`
    : '';
  const initialSrc = solver.avatarUrl || proxyUrl;
  const [src, setSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(!initialSrc);

  React.useEffect(() => {
    const next = solver.avatarUrl || proxyUrl;
    setSrc(next);
    setFailed(!next);
  }, [solver.avatarUrl, proxyUrl]);

  const handleError = () => {
    if (proxyUrl && src !== proxyUrl) {
      setSrc(proxyUrl);
      return;
    }
    setFailed(true);
  };

  if (!failed && src) {
    return (
      <img
        src={src}
        alt={solver.nickname}
        referrerPolicy="no-referrer"
        onError={handleError}
        className={`${sizeClass} rounded-full object-cover ${borderClass} shadow-[0_0_24px_rgba(246,201,21,0.5)] bg-[#2B0944]`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${textClass} rounded-full bg-gradient-to-br from-[#6D28D9] to-[#3B0764] ${borderClass} shadow-[0_0_24px_rgba(246,201,21,0.4)] flex items-center justify-center font-gw-display font-extrabold text-[#FFE47A]`}
    >
      {(solver.nickname || solver.username || '?').slice(0, 1).toUpperCase()}
    </div>
  );
};

export const SolvePopupModal: React.FC<SolvePopupModalProps> = ({
  winner,
  autoNextCountdown,
  compact = false,
  onNextPuzzle,
  onDismiss,
}) => {
  if (!winner) return null;

  const solvers: GwIntSolverEntry[] =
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

  const isMultiWinner = solvers.length > 1;
  const firstSolvedAt = solvers[0]?.solvedAt || 0;

  return (
    <div
      className={`${
        compact ? 'absolute' : 'fixed'
      } inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#12031E]/82 backdrop-blur-sm`}
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle Solved"
    >
      <div
        className={`gw-vote-pop relative w-full ${
          compact
            ? 'max-w-[440px]'
            : isMultiWinner
            ? 'max-w-[540px]'
            : 'max-w-[480px]'
        } rounded-2xl p-[3px] gw-gold-bezel shadow-[0_24px_70px_rgba(0,0,0,0.85)]`}
      >
        <div
          className={`relative rounded-[13px] bg-gradient-to-b from-[#2E0B4A] via-[#1C0530] to-[#140322] text-center text-white ${
            compact ? 'p-4 space-y-2.5' : 'p-5 sm:p-6 space-y-3.5'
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
              : isMultiWinner
              ? `Puzzle Solved · ${solvers.length} Winners!`
              : 'Puzzle Solved!'}
          </div>

          {/* Single Winner Showcase */}
          {solvers.length === 1 && (
            <div className="flex flex-col items-center gap-2">
              <div className="relative">
                <SolverAvatar
                  solver={solvers[0]}
                  sizeClass={compact ? 'w-20 h-20' : 'w-24 h-24'}
                  textClass={compact ? 'text-3xl' : 'text-4xl'}
                />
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
                  {solvers[0].nickname}
                </div>
                <div className="text-xs font-bold text-[#FFE47A] mt-0.5">
                  Total Wins: {solvers[0].totalWins}
                </div>
              </div>
            </div>
          )}

          {/* Multi-Winner Showcase (all viewers who answered correctly within 4 seconds) */}
          {isMultiWinner && (
            <div className="rounded-xl bg-[#24073B]/90 border border-[#F6C915]/40 px-3 py-3 space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                All Winners Within 4 Seconds
              </div>
              <div className="flex flex-wrap items-start justify-center gap-3 max-h-[220px] overflow-y-auto py-1">
                {solvers.map((solver, idx) => {
                  const deltaSec =
                    idx > 0 && firstSolvedAt > 0 && solver.solvedAt > firstSolvedAt
                      ? ((solver.solvedAt - firstSolvedAt) / 1000).toFixed(1)
                      : null;
                  const many = solvers.length >= 5;
                  return (
                    <div
                      key={`${solver.username}_${idx}`}
                      className={`gw-vote-pop flex flex-col items-center gap-1.5 ${
                        many ? 'w-[84px]' : 'w-[104px]'
                      }`}
                    >
                      <div className="relative">
                        <SolverAvatar
                          solver={solver}
                          sizeClass={
                            many
                              ? compact
                                ? 'w-12 h-12'
                                : 'w-14 h-14'
                              : compact
                              ? 'w-14 h-14'
                              : 'w-16 h-16'
                          }
                          textClass={many ? 'text-lg' : 'text-2xl'}
                          borderClass={
                            idx === 0
                              ? 'border-[3px] border-[#F6C915]'
                              : 'border-2 border-emerald-400'
                          }
                        />
                        <span
                          className={`absolute -bottom-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full text-[10px] font-black flex items-center justify-center shadow border-2 border-[#1C0530] ${
                            idx === 0
                              ? 'bg-[#F6C915] text-[#1D0830]'
                              : 'bg-emerald-400 text-[#052E16]'
                          }`}
                        >
                          {idx === 0 ? <Trophy className="w-3 h-3" /> : `#${idx + 1}`}
                        </span>
                      </div>

                      <div className="w-full leading-tight">
                        <div
                          className={`font-gw-display font-bold text-white truncate ${
                            many ? 'text-xs' : 'text-sm'
                          }`}
                          title={solver.nickname}
                        >
                          {solver.nickname}
                        </div>
                        <div className="text-[10px] font-bold text-[#FFE47A] flex items-center justify-center gap-1">
                          <span>{solver.totalWins}W</span>
                          {deltaSec && (
                            <span className="text-emerald-300">+{deltaSec}s</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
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
              {isMultiWinner && (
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
