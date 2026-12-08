import React from 'react';
import { Crown, Flame, Play, Users } from 'lucide-react';
import type { Player } from '../types/game';

export type TransitionPlayerLike = Pick<Player, 'id' | 'name' | 'score'> & {
  isHuman?: boolean;
};

interface FinalTransitionModalProps {
  finalists: TransitionPlayerLike[];
  remainingChat: TransitionPlayerLike[];
  threshold: number;
  finalTimer: number;
  autoAdvanceCountdown?: number | null;
  compact?: boolean;
  readOnly?: boolean;
  onStartFinal?: () => void;
}

export const FinalTransitionModal: React.FC<FinalTransitionModalProps> = ({
  finalists,
  remainingChat,
  threshold,
  finalTimer,
  autoAdvanceCountdown = null,
  compact = false,
  readOnly = false,
  onStartFinal,
}) => {
  return (
    <div
      className={
        compact
          ? 'absolute inset-0 z-40 bg-[#12031E]/88 backdrop-blur-sm flex items-center justify-center p-2.5 overflow-y-auto rounded-2xl'
          : 'fixed inset-0 z-40 bg-[#12031E]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto'
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby="final-transition-heading"
    >
      <div
        className={`feud-gold-bezel feud-pop-in rounded-2xl p-[3px] w-full my-auto ${
          compact ? 'max-w-[480px] max-h-full' : 'max-w-2xl'
        }`}
      >
        <div
          className={`bg-gradient-to-b from-[#2A0944] via-[#1C0530] to-[#140322] rounded-[14px] text-white ${
            compact ? 'p-4 space-y-3.5 max-h-full overflow-y-auto feud-scroll' : 'p-6 sm:p-8 space-y-6'
          }`}
        >
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#FFE47A]">
              <Flame className="w-4 h-4 text-[#F6C915]" />
              <span>Threshold Reached · {threshold}+ Points</span>
            </div>
            <h2
              id="final-transition-heading"
              className={`font-feud-display font-bold uppercase tracking-wide text-white text-balance ${
                compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
              }`}
            >
              The Top 10 Final Round
            </h2>
            <p className={`${compact ? 'text-xs' : 'text-sm'} text-[#D8C5EC] max-w-lg mx-auto leading-relaxed`}>
              {finalists.length} players crossed the {threshold}-point mark! They now face{' '}
              <strong className="text-emerald-300">The Remaining Chat</strong> on a hidden 10-answer board with{' '}
              <strong className="text-[#FFE47A]">{finalTimer} seconds</strong> for unlimited rapid-fire guesses.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Finalists Roster */}
            <div className={`bg-[#2B0944]/95 border border-[#F6C915]/50 rounded-xl ${compact ? 'p-3 space-y-2' : 'p-4 space-y-3'}`}>
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-1.5 text-[#FFE47A] font-bold text-xs sm:text-sm">
                  <Crown className="w-4 h-4 text-[#F6C915]" />
                  <span>Finalists</span>
                </div>
                <span className="font-feud-mono text-[11px] text-[#D8C5EC] tabular-nums">
                  {finalists.length} qualified
                </span>
              </div>
              <ul className={`space-y-1 ${compact ? 'max-h-32' : 'max-h-40'} overflow-y-auto feud-scroll pr-1`}>
                {finalists.map((p) => (
                  <li key={p.id} className="flex items-center justify-between text-xs sm:text-sm gap-2">
                    <span
                      className={`font-semibold truncate ${
                        p.isHuman && !readOnly ? 'text-[#FFE47A]' : 'text-white'
                      }`}
                    >
                      {p.name}
                    </span>
                    <span className="font-feud-mono text-xs text-[#FFE47A] tabular-nums shrink-0">
                      {p.score} pts
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Remaining Chat Roster */}
            <div className={`bg-emerald-950/60 border border-emerald-400/40 rounded-xl ${compact ? 'p-3 space-y-2' : 'p-4 space-y-3'}`}>
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-1.5 text-emerald-300 font-bold text-xs sm:text-sm">
                  <Users className="w-4 h-4" />
                  <span>The Remaining Chat</span>
                </div>
                <span className="font-feud-mono text-[11px] text-[#D8C5EC] tabular-nums">
                  {remainingChat.length} challengers
                </span>
              </div>
              {remainingChat.length > 0 ? (
                <ul className={`space-y-1 ${compact ? 'max-h-32' : 'max-h-40'} overflow-y-auto feud-scroll pr-1`}>
                  {remainingChat.map((p) => (
                    <li key={p.id} className="flex items-center justify-between text-xs sm:text-sm gap-2">
                      <span
                        className={`truncate ${
                          p.isHuman && !readOnly ? 'text-emerald-200 font-semibold' : 'text-[#E5D8F5]'
                        }`}
                      >
                        {p.name}
                      </span>
                      <span className="font-feud-mono text-xs text-[#C8B2DE] tabular-nums shrink-0">
                        {p.score} pts
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#C8B2DE] py-3 text-center">
                  Every player qualified as a Finalist! Battle for the Top 10 crown.
                </p>
              )}
            </div>
          </div>

          {!readOnly && onStartFinal ? (
            <div className="pt-1">
              <button
                type="button"
                onClick={onStartFinal}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-xl font-bold uppercase tracking-wider shadow-[0_10px_28px_-6px_rgba(246,201,21,0.55)] hover:brightness-105 transition-all flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {autoAdvanceCountdown !== null
                    ? `Start Top 10 Challenge (${autoAdvanceCountdown}s)`
                    : 'Start Top 10 Challenge'}
                </span>
              </button>
            </div>
          ) : readOnly && autoAdvanceCountdown !== null ? (
            <div className="pt-1 text-center text-xs font-extrabold uppercase tracking-widest text-emerald-300 font-feud-mono tabular-nums">
              Starting Top 10 Challenge in {autoAdvanceCountdown}s…
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
