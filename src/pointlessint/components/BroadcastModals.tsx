import React from 'react';
import {
  ArrowRight,
  Award,
  RotateCcw,
  Skull,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type {
  Contestant,
  FinalGuessSlot,
  PointlessQuestion,
} from '../types/game';

const TROPHY_IMG = '/assets/pointless/trophy-award.jpg';

/* ── Red X Strike Overlay ─────────────────────────────────────────────────── */

export const RedXOverlay: React.FC<{
  visible: boolean;
  label?: string;
  contained?: boolean;
}> = ({ visible, label = '100 POINTS', contained = false }) => {
  if (!visible) return null;
  return (
    <div
      className={`${
        contained ? 'absolute' : 'fixed'
      } inset-0 z-50 pointer-events-none flex items-center justify-center bg-red-950/35 backdrop-blur-[2px]`}
    >
      <div className="animate-pl-strike flex flex-col items-center">
        <div
          className={`${
            contained ? 'w-28 h-28' : 'w-36 h-36 sm:w-44 sm:h-44'
          } rounded-3xl bg-gradient-to-b from-red-600 to-red-800 border-4 border-red-300 shadow-[0_0_60px_rgba(239,68,68,0.85)] flex items-center justify-center`}
        >
          <X
            className={`${
              contained ? 'w-20 h-20' : 'w-24 h-24 sm:w-32 sm:h-32'
            } text-white stroke-[4]`}
          />
        </div>
        <div
          className={`mt-3 px-4 py-1 rounded-lg bg-red-700 border border-red-300 text-white font-pl-display ${
            contained ? 'text-lg' : 'text-xl'
          } font-bold uppercase tracking-widest shadow-xl`}
        >
          {label}
        </div>
      </div>
    </div>
  );
};

/* ── Elimination Modal ────────────────────────────────────────────────────── */

export const EliminationModal: React.FC<{
  eliminated: Contestant | null;
  roundNumber: number;
  survivors: Contestant[];
  onContinue: () => void;
}> = ({ eliminated, roundNumber, survivors, onContinue }) => {
  if (!eliminated) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0B0115]/80 backdrop-blur-sm">
      <div className="pl-pop-in w-full max-w-lg rounded-2xl bg-gradient-to-b from-[#2B0944] to-[#12031E] border-2 border-[#F6C915]/50 shadow-2xl overflow-hidden text-white">
        <div className="bg-red-950/55 border-b border-red-500/35 px-6 py-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-red-600/25 border border-red-400/50 flex items-center justify-center shrink-0">
            <Skull className="w-6 h-6 text-red-400" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-red-300">
              End of Round {roundNumber}
            </div>
            <h3 className="font-pl-display text-2xl font-bold uppercase tracking-wide">
              High Score Eliminated
            </h3>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-xl bg-[#140322]/90 border border-red-500/35 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <DecoratedAvatar
                handle={eliminated.username || eliminated.name}
                displayName={eliminated.name}
                src={eliminated.avatarUrl}
                alt={eliminated.name}
                className="w-11 h-11 border-2 border-red-400/70"
                fallbackClassName="text-base font-extrabold text-white"
                fallbackStyle={{ backgroundColor: eliminated.avatarColor }}
              />
              <div className="min-w-0">
                <div className="font-bold text-lg truncate">{eliminated.name}</div>
                <div className="text-xs text-[#C8B2DE]">
                  Leaving the studio with the highest round score
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-bold uppercase text-red-300">Score</div>
              <div className="font-pl-mono text-3xl font-extrabold text-red-400 tabular-nums">
                {eliminated.roundScore}
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#FFE47A] mb-2">
              Advancing to Next Round ({survivors.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {survivors.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg bg-[#22073A]/85 border border-[#F6C915]/25 px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <DecoratedAvatar
                      handle={s.username || s.name}
                      displayName={s.name}
                      src={s.avatarUrl}
                      alt={s.name}
                      className="w-6 h-6 border border-[#F6C915]/50"
                      fallbackClassName="text-[10px] font-black text-white"
                      fallbackStyle={{ backgroundColor: s.avatarColor }}
                    />
                    <span className="text-sm font-bold truncate">{s.name}</span>
                  </div>
                  <span className="font-pl-mono text-sm font-extrabold text-emerald-300 tabular-nums">
                    {s.roundScore}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
          >
            <span>Continue to Next Round</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ── Final Category Picker Modal ──────────────────────────────────────────── */

export const FinalCategoryModal: React.FC<{
  finalist: Contestant;
  jackpot: number;
  choices: PointlessQuestion[];
  onPickCategory: (questionId: string) => void;
}> = ({ finalist, jackpot, choices, onPickCategory }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0B0115]/85 backdrop-blur-sm">
      <div className="pl-pop-in w-full max-w-2xl rounded-2xl bg-gradient-to-b from-[#2B0944] to-[#12031E] border-2 border-[#F6C915]/65 shadow-2xl overflow-hidden text-white">
        <div className="relative h-36 overflow-hidden">
          <img
            src={TROPHY_IMG}
            alt="Pointless Live Trophy"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1D0630] via-[#1D0630]/60 to-transparent" />
          <div className="absolute bottom-3 left-6 right-6 flex items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#F6C915] text-[#220636] text-[10px] font-extrabold uppercase tracking-wider mb-1">
                <Trophy className="w-3 h-3" /> Grand Final
              </div>
              <h3 className="font-pl-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
                {finalist.name} Plays for £{jackpot.toLocaleString()}
              </h3>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#D5BEEB]">
            Choose your Final category below (in TikTok LIVE mode, viewers can also vote{' '}
            <strong className="text-[#FFE47A]">1</strong>,{' '}
            <strong className="text-[#FFE47A]">2</strong>, or{' '}
            <strong className="text-[#FFE47A]">3</strong>). You will have 60 seconds to give{' '}
            <strong className="text-white">3 answers</strong>. If even one scores{' '}
            <strong className="text-[#FFE47A]">0 (Pointless)</strong>, you win the jackpot!
          </p>

          <div className="grid grid-cols-1 gap-2.5">
            {choices.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onPickCategory(q.id)}
                className="group text-left rounded-xl p-4 bg-[#1E0732] hover:bg-[#360E57] border border-[#F6C915]/30 hover:border-[#F6C915] transition-all flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#FFE47A]">
                    <span>Option {idx + 1}</span>
                    <span>·</span>
                    <span>{q.category}</span>
                  </div>
                  <div className="font-pl-display text-xl font-bold uppercase tracking-wide text-white mt-0.5">
                    {q.title}
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-[#F6C915]/15 group-hover:bg-[#F6C915] text-[#FFE47A] group-hover:text-[#220636] font-extrabold text-xs uppercase tracking-wider transition-colors shrink-0">
                  Select
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ── Game Over / Jackpot Celebration Modal ────────────────────────────────── */

export const GameOverModal: React.FC<{
  finalist: Contestant | null;
  jackpot: number;
  jackpotWon: boolean;
  finalQuestion: PointlessQuestion | null;
  finalSlots: FinalGuessSlot[];
  onPlayAgain: () => void;
  onBackToSetup: () => void;
}> = ({
  finalist,
  jackpot,
  jackpotWon,
  finalQuestion,
  finalSlots,
  onPlayAgain,
  onBackToSetup,
}) => {
  const pointlessList = finalQuestion
    ? finalQuestion.answers.filter((a) => a.score === 0)
    : [];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0B0115]/85 backdrop-blur-sm overflow-y-auto">
      <div className="pl-pop-in w-full max-w-2xl rounded-2xl bg-gradient-to-b from-[#2B0944] to-[#12031E] border-2 border-[#F6C915]/70 shadow-2xl overflow-hidden text-white my-auto">
        <div className="relative h-40 overflow-hidden">
          <img
            src={TROPHY_IMG}
            alt="Pointless Live Finale"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A052C] via-[#1A052C]/55 to-transparent" />
          <div className="absolute bottom-4 left-6 right-6">
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-extrabold uppercase tracking-wider mb-1.5 ${
                jackpotWon
                  ? 'bg-[#F6C915] text-[#220636]'
                  : 'bg-[#3D1260] border border-[#F6C915]/40 text-[#FFE47A]'
              }`}
            >
              {jackpotWon ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" /> Pointless Jackpot Won!
                </>
              ) : (
                <>
                  <Award className="w-3.5 h-3.5" /> Pointless Trophy Winner
                </>
              )}
            </div>
            <h2 className="font-pl-display text-3xl sm:text-4xl font-bold uppercase tracking-wide">
              {jackpotWon
                ? `${finalist?.name ?? 'Champion'} Wins £${jackpot.toLocaleString()}!`
                : `${finalist?.name ?? 'Champion'} Takes the Trophy!`}
            </h2>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Final 3 Answers Recap */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {finalSlots.map((slot) => (
              <div
                key={slot.index}
                className={`rounded-xl p-3 border text-center ${
                  slot.isPointless
                    ? 'bg-[#78350F]/45 border-[#F6C915]'
                    : slot.isCorrect
                      ? 'bg-[#2B0944]/85 border-[#F6C915]/35'
                      : 'bg-red-950/45 border-red-500/45'
                }`}
              >
                <div className="text-[10px] font-bold uppercase text-[#C8B2DE]">
                  Shot {slot.index + 1}
                </div>
                <div className="font-pl-display text-base font-bold uppercase truncate mt-0.5">
                  {slot.matchedAnswerText || slot.guess || '—'}
                </div>
                <div
                  className={`font-pl-mono text-xl font-extrabold mt-1 tabular-nums ${
                    slot.isPointless
                      ? 'text-[#F6C915]'
                      : slot.isCorrect
                        ? 'text-emerald-300'
                        : 'text-red-400'
                  }`}
                >
                  {slot.isPointless ? '0 · ZERO!' : slot.score ?? 100}
                </div>
              </div>
            ))}
          </div>

          {/* All Pointless Answers Revealed */}
          {pointlessList.length > 0 && (
            <div className="rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 p-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A] mb-2">
                All Pointless Answers (0) for “{finalQuestion?.title}”
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pointlessList.map((a) => (
                  <span
                    key={a.id}
                    className="px-2.5 py-1 rounded-md bg-[#F6C915]/15 border border-[#F6C915]/45 text-[#FFF5C0] text-xs font-bold"
                  >
                    {a.text}
                  </span>
                ))}
              </div>
              {finalQuestion?.cohostNote && (
                <p className="text-xs text-[#C8B2DE] mt-2.5">{finalQuestion.cohostNote}</p>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play New Show</span>
            </button>
            <button
              type="button"
              onClick={onBackToSetup}
              className="sm:w-44 py-3.5 rounded-xl bg-[#2B0944] hover:bg-[#3B1061] border border-[#F6C915]/35 text-white font-bold text-sm uppercase tracking-wider cursor-pointer"
            >
              Studio Setup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
