import React from 'react';
import { Crown, Flame, Play, Users } from 'lucide-react';
import type { Player } from '../types/game';

interface FinalTransitionModalProps {
  finalists: Player[];
  remainingChat: Player[];
  threshold: number;
  finalTimer: number;
  onStartFinal: () => void;
}

export const FinalTransitionModal: React.FC<FinalTransitionModalProps> = ({
  finalists,
  remainingChat,
  threshold,
  finalTimer,
  onStartFinal,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 bg-[#12031E]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="final-transition-heading"
    >
      <div className="feud-gold-bezel feud-pop-in rounded-2xl p-[3px] w-full max-w-2xl my-auto">
        <div className="bg-gradient-to-b from-[#2A0944] via-[#1C0530] to-[#140322] rounded-[14px] p-6 sm:p-8 space-y-6 text-white">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#FFE47A]">
              <Flame className="w-4 h-4 text-[#F6C915]" />
              <span>Threshold Reached · {threshold}+ Points</span>
            </div>
            <h2
              id="final-transition-heading"
              className="font-feud-display text-3xl sm:text-4xl font-bold uppercase tracking-wide text-white text-balance"
            >
              The Top 10 Final Round
            </h2>
            <p className="text-sm text-[#D8C5EC] max-w-lg mx-auto leading-relaxed">
              {finalists.length} players crossed the {threshold}-point mark! They now face{' '}
              <strong className="text-emerald-300">The Remaining Chat</strong> on a 10-answer board with{' '}
              <strong className="text-[#FFE47A]">{finalTimer} seconds</strong> of rapid-fire guesses.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Finalists Roster */}
            <div className="bg-[#2B0944]/95 border border-[#F6C915]/50 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2 text-[#FFE47A] font-bold text-sm">
                  <Crown className="w-4 h-4 text-[#F6C915]" />
                  <span>Finalists</span>
                </div>
                <span className="font-feud-mono text-xs text-[#D8C5EC] tabular-nums">
                  {finalists.length} qualified
                </span>
              </div>
              <ul className="space-y-1.5 max-h-40 overflow-y-auto feud-scroll pr-1">
                {finalists.map((p) => (
                  <li key={p.id} className="flex items-center justify-between text-sm gap-2">
                    <span
                      className={`font-semibold truncate ${
                        p.isHuman ? 'text-[#FFE47A]' : 'text-white'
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
            <div className="bg-emerald-950/60 border border-emerald-400/40 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                  <Users className="w-4 h-4" />
                  <span>The Remaining Chat</span>
                </div>
                <span className="font-feud-mono text-xs text-[#D8C5EC] tabular-nums">
                  {remainingChat.length} challengers
                </span>
              </div>
              {remainingChat.length > 0 ? (
                <ul className="space-y-1.5 max-h-40 overflow-y-auto feud-scroll pr-1">
                  {remainingChat.map((p) => (
                    <li key={p.id} className="flex items-center justify-between text-sm gap-2">
                      <span
                        className={`truncate ${
                          p.isHuman ? 'text-emerald-200 font-semibold' : 'text-[#E5D8F5]'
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
                <p className="text-xs text-[#C8B2DE] py-4 text-center">
                  Every player qualified as a Finalist! Battle for the Top 10 crown.
                </p>
              )}
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={onStartFinal}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-feud-display text-xl font-bold uppercase tracking-wider shadow-[0_10px_28px_-6px_rgba(246,201,21,0.55)] hover:brightness-105 transition-all flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start Top 10 Challenge</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
