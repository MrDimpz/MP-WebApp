import React from 'react';
import { Award, Check, Clock, HelpCircle, Lock, Minus, Plus, Sparkles, X } from 'lucide-react';
import type {
  BoardTileState,
  FinalGuessSlot,
  GamePhase,
  PointlessAnswer,
  PointlessQuestion,
} from '../types/game';

interface QuestionBoardProps {
  question: PointlessQuestion | null;
  phase: GamePhase;
  roundLabel: string;
  passNumber: number;
  timeLeft?: number;
  maxTimer?: number;
  guessTimer?: number;
  onAdjustGuessTimer?: (nextSeconds: number) => void;
  boardTiles: BoardTileState[];
  selectedClueId: string | null;
  onSelectClue: (clueId: string) => void;
  claimedOpenAnswers: Array<{
    answer: PointlessAnswer;
    contestantName: string;
    avatarColor: string;
  }>;
  showPointlessSummary: boolean;
  finalSlots: FinalGuessSlot[];
  activeFinalRevealIdx: number | null;
  onHostRevealTile?: (answerId: string) => void;
}

export const QuestionBoard: React.FC<QuestionBoardProps> = ({
  question,
  phase,
  roundLabel,
  passNumber,
  timeLeft,
  maxTimer = 30,
  guessTimer = 30,
  onAdjustGuessTimer,
  boardTiles,
  selectedClueId,
  onSelectClue,
  claimedOpenAnswers,
  showPointlessSummary,
  finalSlots,
  activeFinalRevealIdx,
  onHostRevealTile,
}) => {
  const bulbIndices = Array.from({ length: 18 }, (_, i) => i);

  if (!question) {
    return (
      <div className="pl-gold-bezel rounded-2xl p-[3px]">
        <div className="rounded-[13px] bg-gradient-to-b from-[#2B0944] to-[#12031E] p-8 text-center text-[#D5BEEB]">
          Preparing studio question board...
        </div>
      </div>
    );
  }

  const isBoardKind = question.kind === 'BOARD' || question.kind === 'HEAD_TO_HEAD';
  const isFinalKind = question.kind === 'FINAL';
  const isOpenKind = question.kind === 'OPEN';
  const pointlessAnswers = question.answers.filter((a) => a.score === 0);
  const canSelectClue = phase === 'GUESSING' && isBoardKind;
  const showDisplayTimer = typeof timeLeft === 'number';
  const effectiveTimeLeft = timeLeft ?? 0;
  const isCountingDown = phase === 'GUESSING' || phase === 'FINAL_GUESSING';
  const isUrgent = isCountingDown && effectiveTimeLeft <= 5 && effectiveTimeLeft > 0;
  const timerPct =
    maxTimer > 0 ? Math.max(0, Math.min(100, (effectiveTimeLeft / maxTimer) * 100)) : 0;

  return (
    <div className="pl-gold-bezel rounded-2xl p-[3px] shadow-2xl">
      <div className="relative rounded-[13px] bg-gradient-to-b from-[#26073F] via-[#19052B] to-[#0E0218] p-3.5 sm:p-5 overflow-hidden text-white">
        {/* Subtle Missing Piece Studio Watermark */}
        <img
          src="/assets/aistudio/3d_logo_944e5372.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-10 -bottom-10 w-56 h-56 object-contain opacity-[0.06]"
        />

        {/* Top Chase Bulbs */}
        <div
          aria-hidden="true"
          className="flex items-center justify-between px-2 pb-2.5 mb-2.5 border-b border-[#F6C915]/20"
        >
          {bulbIndices.map((idx) => (
            <span
              key={idx}
              className={`w-1.5 h-1.5 rounded-full bg-[#FFE47A] shadow-[0_0_8px_#F6C915] ${
                idx % 2 === 0 ? 'pl-studio-bulb' : 'pl-studio-bulb-alt'
              }`}
            />
          ))}
        </div>

        {/* Category & Question Header + Top-Right Display Timer */}
        <div className="relative z-10 flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-[#F6C915]/15 border border-[#F6C915]/50 text-[#FFE47A] text-[11px] font-extrabold uppercase tracking-wider">
                {roundLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isFinalKind && (
                <span className="px-2.5 py-1 rounded-md bg-[#3B1061]/80 border border-purple-300/25 text-[#E9D5FF] text-[11px] font-bold uppercase tracking-wider">
                  {question.kind === 'HEAD_TO_HEAD'
                    ? `Board ${Math.min(passNumber, 3)} / 3`
                    : '1 Guess Per Round'}
                </span>
              )}
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                {question.category}
              </span>
            </div>

            <div className="text-[11px] font-pl-mono font-bold text-[#FFE47A]/90">
              {pointlessAnswers.length} Pointless answer{pointlessAnswers.length === 1 ? '' : 's'}{' '}
              hidden
            </div>
          </div>

          {/* Display Timer Box (Top-Right Corner) */}
          {showDisplayTimer && (
            <div
              className={`w-[98px] sm:w-[112px] shrink-0 rounded-xl border-2 px-2 py-2 flex flex-col items-center justify-between gap-1.5 shadow-lg transition-colors ${
                isUrgent
                  ? 'bg-red-950/90 border-red-400 text-red-100 animate-pulse shadow-[0_0_24px_rgba(239,68,68,0.45)]'
                  : isCountingDown
                    ? 'bg-[#140322]/95 border-[#F6C915]/75 text-[#FFE47A] shadow-[0_0_20px_rgba(246,201,21,0.2)]'
                    : 'bg-[#140322]/85 border-[#F6C915]/35 text-[#D5BEEB]'
              }`}
            >
              <div className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-widest opacity-90">
                <Clock className="w-3 h-3 text-[#F6C915]" />
                <span>{isFinalKind ? 'Final' : 'Timer'}</span>
              </div>

              <div
                className={`font-pl-mono text-2xl sm:text-3xl font-extrabold leading-none tabular-nums ${
                  isUrgent
                    ? 'text-red-200'
                    : isCountingDown
                      ? 'text-[#F6C915]'
                      : 'text-white/90'
                }`}
              >
                {String(effectiveTimeLeft).padStart(2, '0')}
                <span className="text-xs font-bold ml-0.5 opacity-80">s</span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-black/55 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-linear ${
                    isUrgent
                      ? 'bg-red-400'
                      : isCountingDown
                        ? 'bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-[#FFE47A]'
                        : 'bg-[#6A458C]'
                  }`}
                  style={{ width: isCountingDown ? `${timerPct}%` : '0%' }}
                />
              </div>

              {!isFinalKind && onAdjustGuessTimer && (
                <div className="w-full flex items-center justify-between gap-1 pt-0.5 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => onAdjustGuessTimer(guessTimer - 5)}
                    disabled={guessTimer <= 30}
                    aria-label="Decrease answer timer by 5 seconds"
                    title="Decrease timer (-5s, min 30s)"
                    className="w-6 h-5 rounded bg-[#2B0944] hover:bg-[#3B1061] disabled:opacity-35 border border-[#F6C915]/35 text-[#FFE47A] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-pl-mono text-[10px] font-bold text-[#D5BEEB] tabular-nums">
                    {guessTimer}s
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustGuessTimer(guessTimer + 5)}
                    disabled={guessTimer >= 120}
                    aria-label="Increase answer timer by 5 seconds"
                    title="Increase timer (+5s)"
                    className="w-6 h-5 rounded bg-[#2B0944] hover:bg-[#3B1061] disabled:opacity-35 border border-[#F6C915]/35 text-[#FFE47A] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Prompt */}
        <div className="relative z-10 mb-4 rounded-xl bg-[#11031D]/85 border border-[#F6C915]/30 px-4 py-3">
          <div className="text-[11px] font-semibold text-[#D5BEEB] mb-1">
            {question.surveyLine}
          </div>
          <h2 className="font-pl-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-white leading-tight">
            {question.prompt}
          </h2>
        </div>

        {/* BOARD & HEAD-TO-HEAD: Clickable Clue Tiles */}
        {isBoardKind && (
          <div className="relative z-10 space-y-2.5">
            {canSelectClue && (
              <div className="text-xs text-[#FFE47A] font-medium flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Click an unrevealed board clue to target it, or type the answer directly.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {boardTiles.map((tile, idx) => {
                const isSelected = selectedClueId === tile.answer.id && !tile.revealed;
                const isPointlessTile = tile.revealed && tile.answer.score === 0;

                return (
                  <div
                    key={tile.answer.id}
                    className="pl-tile-perspective h-[74px]"
                  >
                    <div className={`pl-tile-inner ${tile.revealed ? 'is-flipped' : ''}`}>
                      {/* Front Face: Clue */}
                      <button
                        type="button"
                        disabled={!canSelectClue}
                        onClick={() => canSelectClue && onSelectClue(tile.answer.id)}
                        className={`pl-tile-face pl-tile-front rounded-xl px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 border transition-all ${
                          isSelected
                            ? 'border-[#F6C915] ring-2 ring-[#F6C915]/60 bg-[#4A1478]'
                            : 'border-[#F6C915]/30 hover:border-[#F6C915]/70'
                        } ${canSelectClue ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-md bg-[#12031E]/85 border border-[#F6C915]/40 text-[#FFE47A] font-pl-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-pl-display text-base sm:text-lg font-bold tracking-wide text-white truncate">
                              {tile.answer.clue || tile.answer.text}
                            </span>
                          </div>
                          {tile.answer.clueHint && (
                            <div className="text-[11px] text-[#D5BEEB]/85 truncate mt-0.5 pl-7">
                              {tile.answer.clueHint}
                            </div>
                          )}
                        </div>
                        {isSelected ? (
                          <span className="px-2 py-0.5 rounded bg-[#F6C915] text-[#220636] text-[10px] font-extrabold uppercase shrink-0">
                            Selected
                          </span>
                        ) : onHostRevealTile && phase !== 'GUESSING' ? (
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              onHostRevealTile(tile.answer.id);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation();
                                onHostRevealTile(tile.answer.id);
                              }
                            }}
                            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-[#E9D5FF] shrink-0"
                          >
                            Reveal
                          </span>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#D5BEEB]/45 shrink-0" />
                        )}
                      </button>

                      {/* Back Face: Revealed Answer + Score */}
                      <div
                        className={`pl-tile-face pl-tile-back rounded-xl px-3.5 py-2 flex items-center justify-between gap-2.5 border ${
                          isPointlessTile
                            ? 'pl-tile-pointless border-[#F6C915]'
                            : tile.missedReveal
                              ? 'bg-[#1D0733]/90 border-white/15 opacity-85'
                              : 'pl-tile-revealed border-[#F6C915]/55'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#D5BEEB]/85 truncate">
                            {tile.answer.clue}
                            {tile.claimedByName ? ` · ${tile.claimedByName}` : ''}
                          </div>
                          <div className="font-pl-display text-base sm:text-lg font-bold uppercase tracking-wide text-white truncate">
                            {tile.answer.text}
                          </div>
                        </div>
                        <div
                          className={`min-w-[48px] h-11 rounded-lg flex flex-col items-center justify-center font-pl-mono font-extrabold border shrink-0 ${
                            isPointlessTile
                              ? 'bg-[#F6C915] text-[#220636] border-[#FFF5C0]'
                              : 'bg-[#12031E] text-[#FFE47A] border-[#F6C915]/50'
                          }`}
                        >
                          <span className="text-lg leading-none">{tile.answer.score}</span>
                          {isPointlessTile && (
                            <span className="text-[8px] font-extrabold uppercase tracking-tighter">
                              ZERO!
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* OPEN ROUND: Claimed Answers & Pointless Summary */}
        {isOpenKind && (
          <div className="relative z-10 space-y-3">
            <div className="rounded-xl bg-[#12031E]/85 border border-[#F6C915]/25 p-3.5 min-h-[170px]">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFE47A]">
                  Claimed Answers This Round ({claimedOpenAnswers.length})
                </span>
                <span className="text-[11px] text-[#C8B2DE]">
                  Duplicate answers score 100
                </span>
              </div>

              {claimedOpenAnswers.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="text-sm font-semibold text-[#E9D5FF]">
                    Open Floor — Name any valid answer from the category!
                  </div>
                  <div className="text-xs text-[#B89AD4] mt-1">
                    Obscure correct answers drop the column toward 0. Avoid obvious high-scoring picks.
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {claimedOpenAnswers.map((item) => {
                    const isZero = item.answer.score === 0;
                    return (
                      <div
                        key={item.answer.id}
                        className={`pl-pop-in flex items-center justify-between gap-2 rounded-lg px-3 py-2 border ${
                          isZero
                            ? 'bg-[#78350F]/45 border-[#F6C915]/75'
                            : 'bg-[#2B0944]/75 border-[#F6C915]/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-pl-display text-sm sm:text-base font-bold uppercase tracking-wide text-white truncate">
                            {item.answer.text}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#D5BEEB]">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: item.avatarColor }}
                            />
                            <span className="truncate">{item.contestantName}</span>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md font-pl-mono text-sm font-extrabold tabular-nums shrink-0 ${
                            isZero
                              ? 'bg-[#F6C915] text-[#220636]'
                              : 'bg-[#12031E] text-[#FFE47A] border border-[#F6C915]/35'
                          }`}
                        >
                          {item.answer.score}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {showPointlessSummary && (
              <div className="rounded-xl bg-[#451A03]/45 border border-[#F6C915]/55 p-3.5 pl-pop-in">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFE47A] mb-2">
                  <Sparkles className="w-4 h-4 text-[#F6C915]" />
                  <span>Pointless Answers (0 Points) From This Board</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pointlessAnswers.map((ans) => (
                    <span
                      key={ans.id}
                      className="px-2.5 py-1 rounded-md bg-[#F6C915]/15 border border-[#F6C915]/50 text-[#FFF5C0] text-xs font-bold"
                    >
                      {ans.text}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-[#FFE47A]/85 mt-2">{question.cohostNote}</p>
              </div>
            )}
          </div>
        )}

        {/* FINAL ROUND: 3 Finalist Answer Slots */}
        {isFinalKind && (
          <div className="relative z-10 space-y-3">
            <div className="text-xs text-[#FFE47A] font-semibold flex items-center gap-1.5">
              <Award className="w-4 h-4 shrink-0 text-[#F6C915]" />
              <span>
                Find just ONE Pointless (0) answer out of 3 shots to win the entire Jackpot!
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {finalSlots.map((slot) => {
                const isActive = activeFinalRevealIdx === slot.index;
                return (
                  <div
                    key={slot.index}
                    className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 transition-all ${
                      slot.revealed && slot.isPointless
                        ? 'pl-tile-pointless border-[#F6C915] pl-pointless-glow'
                        : slot.revealed && slot.isCorrect
                          ? 'pl-tile-revealed border-[#F6C915]/60'
                          : slot.revealed
                            ? 'bg-red-950/50 border-red-500/60'
                            : isActive
                              ? 'bg-[#3D1260] border-[#F6C915] ring-2 ring-[#F6C915]/50'
                              : 'bg-[#12031E]/85 border-[#F6C915]/25'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[#2B0944] border border-[#F6C915]/45 text-[#FFE47A] font-pl-mono font-extrabold text-sm flex items-center justify-center shrink-0">
                        #{slot.index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                          Final Shot {slot.index + 1}
                        </div>
                        <div className="font-pl-display text-lg font-bold uppercase tracking-wide text-white truncate">
                          {slot.matchedAnswerText || slot.guess || 'Awaiting Finalist Answer...'}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {slot.revealed ? (
                        slot.isPointless ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F6C915] text-[#220636] font-pl-mono font-extrabold text-sm">
                            <Sparkles className="w-4 h-4" /> 0 · JACKPOT!
                          </span>
                        ) : slot.isCorrect ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/30 border border-emerald-400/60 text-emerald-200 font-pl-mono font-extrabold text-base tabular-nums">
                            <Check className="w-4 h-4" /> {slot.score}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/80 text-white font-pl-mono font-extrabold text-sm">
                            <X className="w-4 h-4" /> 100
                          </span>
                        )
                      ) : slot.guess ? (
                        <span className="px-2.5 py-1 rounded-md bg-[#F6C915]/20 border border-[#F6C915]/50 text-[#FFE47A] text-xs font-bold uppercase">
                          Locked In
                        </span>
                      ) : (
                        <span className="text-xs text-[#9E7FBC] font-semibold">Pending</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Chase Bulbs */}
        <div
          aria-hidden="true"
          className="relative z-10 flex items-center justify-between px-2 pt-3 mt-3 border-t border-[#F6C915]/20"
        >
          {bulbIndices.map((idx) => (
            <span
              key={idx}
              className={`w-1.5 h-1.5 rounded-full bg-[#FFE47A] shadow-[0_0_8px_#F6C915] ${
                idx % 2 === 1 ? 'pl-studio-bulb' : 'pl-studio-bulb-alt'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
