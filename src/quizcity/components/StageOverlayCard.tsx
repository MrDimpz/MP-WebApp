import React from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import {
  GamePhase,
  PlayerPlot,
  Question,
  RoundWinner,
} from '../types/game';
import { getBuildingTierName } from '../three/puzzleGeometry';

interface StageOverlayCardProps {
  phase: GamePhase;
  question: Question | null;
  questionNumber: number;
  totalQuestions: number;
  timeRemaining: number;
  questionDuration: number;
  isPaused: boolean;
  showChoices: boolean;
  onToggleShowChoices: () => void;
  onStartGame: () => void;
  onSelectChoice: (choiceIndex: number) => void;
  onStartNewCity: () => void;
  onTriggerBurst: () => void;
  roundWinners: RoundWinner[];
  plots: PlayerPlot[];
  totalPiecesPlaced: number;
  targetCityPieces: number;
  humanSubmittedAnswer: string | null;
  isVertical: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;

export const StageOverlayCard: React.FC<StageOverlayCardProps> = ({
  phase,
  question,
  questionNumber,
  totalQuestions,
  timeRemaining,
  questionDuration,
  isPaused,
  showChoices,
  onToggleShowChoices,
  onStartGame,
  onSelectChoice,
  onStartNewCity,
  onTriggerBurst,
  roundWinners,
  plots,
  totalPiecesPlaced,
  targetCityPieces,
  humanSubmittedAnswer,
  isVertical,
}) => {
  const sortedPlayers = [...plots].sort((a, b) => {
    if (b.pieces !== a.pieces) return b.pieces - a.pieces;
    return b.goldenPieces - a.goldenPieces;
  });

  const fastestOverall = [...plots]
    .filter((p) => p.fastestAnswerMs !== null)
    .sort((a, b) => (a.fastestAnswerMs ?? 99999) - (b.fastestAnswerMs ?? 99999))[0];

  const completionPct = Math.min(
    100,
    Math.round((totalPiecesPlaced / Math.max(targetCityPieces, 1)) * 100),
  );

  // LOBBY OVERLAY — compact top-positioned card so empty hollow puzzle city shines in center
  if (phase === 'LOBBY') {
    return (
      <div className="pointer-events-none absolute top-[72px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`animate-hud-pop pointer-events-auto bg-white/95 border border-slate-200/90 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.18)] rounded-2xl px-5 py-4 text-center ${
            isVertical ? 'w-full' : 'max-w-[540px] w-full'
          }`}
        >
          <p className="text-xs font-semibold text-indigo-700 tracking-wide">
            3D Jigsaw Trivia Diorama · 20-Question Session
          </p>
          <h1
            className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 mt-1 leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Missing Piece: Quiz City
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
            Type{' '}
            <code className="px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-bold text-xs">
              !play
            </code>{' '}
            in live chat to join and claim your plot, then answer{' '}
            <span className="font-semibold text-slate-800">A–D</span> or the full
            answer to drop 3D puzzle towers!
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onStartGame}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Start 20-Question City
            </button>
            <button
              type="button"
              onClick={onTriggerBurst}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-600" />
              Claim Plots with Chat Burst
            </button>
          </div>
        </div>
      </div>
    );
  }

  // QUESTION OVERLAY — compact high-center banner keeping the 3D city open beneath
  if (phase === 'QUESTION' && question) {
    const pct = Math.max(0, Math.min(100, (timeRemaining / questionDuration) * 100));
    const urgent = timeRemaining <= 5;

    return (
      <div className="pointer-events-none absolute top-[68px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`animate-hud-pop pointer-events-auto bg-white/95 border border-slate-200/90 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.2)] rounded-2xl overflow-hidden ${
            isVertical ? 'w-full' : 'max-w-[660px] w-full'
          }`}
        >
          {/* Smooth Countdown Timer Bar */}
          <div className="h-1.5 w-full bg-slate-100">
            <div
              className={`h-full transition-[width] duration-100 ease-linear ${
                urgent
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-teal-500 via-indigo-500 to-amber-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="px-4 sm:px-5 py-3.5">
            {/* Clean Unboxed Metadata Row */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-600 font-semibold">
                <span className="text-indigo-700">{question.category}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  Q{questionNumber}/{totalQuestions}
                </span>
                {isPaused && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-amber-700 font-bold">Paused</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onToggleShowChoices}
                  className="text-[11px] font-semibold text-slate-500 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {showChoices ? 'Switch to Fill-in-Blank' : 'Show A–D Hints'}
                </button>
                <div
                  className={`flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
                    urgent ? 'text-rose-600' : 'text-slate-800'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  {Math.ceil(timeRemaining)}s
                </div>
              </div>
            </div>

            {/* Question Text */}
            <h2
              className="font-display text-base sm:text-lg font-bold text-slate-900 mt-1.5 leading-snug"
              style={{ textWrap: 'balance' }}
            >
              {question.prompt}
            </h2>

            {/* Optional 4 Multiple-Choice Hints */}
            {showChoices ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {question.choices.map((choice, idx) => {
                  const selected =
                    humanSubmittedAnswer?.toUpperCase() === LETTERS[idx];
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => onSelectChoice(idx)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-slate-50/90 hover:bg-indigo-50 border-slate-200/90 text-slate-800 hover:border-indigo-300'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {LETTERS[idx]}
                      </span>
                      <span className="truncate">{choice}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Fill-in-the-blank mode active — type your answer in live chat or
                the play bar below!
              </p>
            )}
            <p className="mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-2 flex-wrap">
              <span>
                New viewer? Type{' '}
                <code className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-bold">
                  !play
                </code>{' '}
                in chat to claim a plot
              </span>
              <span className="font-medium text-slate-600">
                Answer <strong className="text-slate-800">A–D</strong> or type it
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // REVEAL & BUILD OVERLAY — compact celebratory strip so pieces dropping in 3D are 100% visible
  if (phase === 'REVEAL' && question) {
    const fastest = roundWinners.find((w) => w.isFastest);
    const correctChoice = question.choices[question.answerIndex];
    const correctLetter = LETTERS[question.answerIndex];

    return (
      <div className="pointer-events-none absolute top-[68px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`animate-hud-pop pointer-events-auto bg-white/95 border border-teal-200 shadow-[0_14px_34px_-12px_rgba(13,148,136,0.22)] rounded-2xl px-5 py-3.5 ${
            isVertical ? 'w-full' : 'max-w-[600px] w-full'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
              <span className="text-xs font-semibold text-teal-700">
                Correct Answer
              </span>
              <span className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                {correctLetter}. {correctChoice}
              </span>
            </div>

            <span className="font-mono text-xs font-bold tabular-nums text-indigo-700">
              {roundWinners.length}{' '}
              {roundWinners.length === 1 ? 'Piece' : 'Pieces'} Snapping In
            </span>
          </div>

          {question.funFact && (
            <p className="text-xs text-slate-600 mt-1.5 leading-snug">
              {question.funFact}
            </p>
          )}

          {fastest ? (
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Fastest Golden Bonus:</span>
                <span className="font-bold text-slate-900">
                  {fastest.username}
                </span>
                <span className="text-slate-400">→</span>
                <span className="font-semibold text-indigo-700">
                  {getBuildingTierName(fastest.newLevel)}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  ({(fastest.elapsedMs / 1000).toFixed(2)}s)
                </span>
              </div>
              {roundWinners.length > 1 && (
                <span className="text-[11px] text-slate-500 truncate max-w-[240px]">
                  Also built:{' '}
                  {roundWinners
                    .slice(1, 5)
                    .map((w) => w.username)
                    .join(', ')}
                  {roundWinners.length > 5
                    ? ` +${roundWinners.length - 5}`
                    : ''}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
              No pieces claimed this round — next blueprint piece coming up!
            </p>
          )}
        </div>
      </div>
    );
  }

  // BETWEEN-ROUNDS LEADERBOARD (4 seconds)
  if (phase === 'LEADERBOARD') {
    return (
      <div className="pointer-events-none absolute top-[72px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`animate-hud-pop pointer-events-auto bg-white/95 border border-slate-200/90 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.18)] rounded-2xl px-5 py-4 ${
            isVertical ? 'w-full' : 'max-w-[460px] w-full'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                City Builders Standings
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {completionPct}% Puzzle Completed · Next question shortly
              </p>
            </div>
            <Award className="w-5 h-5 text-amber-500 shrink-0" />
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {sortedPlayers.slice(0, 5).map((player, idx) => (
              <div
                key={player.plotIndex}
                className="flex items-center justify-between py-1.5 text-xs sm:text-[13px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-slate-400 w-5">
                    #{idx + 1}
                  </span>
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                    style={{ backgroundColor: player.colorHex }}
                  >
                    {player.avatarInitial}
                  </span>
                  <span className="font-semibold text-slate-800 truncate">
                    {player.username}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono font-bold tabular-nums text-slate-700 shrink-0">
                  <span>🧩 {player.pieces}</span>
                  {player.goldenPieces > 0 && (
                    <span className="text-amber-600 text-[11px]">
                      ★{player.goldenPieces}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // CITY COMPLETE PODIUM (After Question 20)
  if (phase === 'CITY_COMPLETE') {
    const podium = sortedPlayers.slice(0, 3);
    const medalColors = ['#f59e0b', '#94a3b8', '#d97706'];

    return (
      <div className="pointer-events-none absolute top-[72px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`animate-hud-pop pointer-events-auto bg-white/95 border border-amber-200 shadow-[0_18px_44px_-12px_rgba(15,23,42,0.24)] rounded-2xl px-5 py-5 ${
            isVertical ? 'w-full' : 'max-w-[540px] w-full'
          }`}
        >
          <div className="text-center">
            <p className="text-xs font-semibold text-amber-700">
              20 Questions Completed · {completionPct}% Puzzle Assembled
            </p>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              City Complete Podium
            </h2>
          </div>

          {podium.length > 0 ? (
            <div className="mt-4 grid grid-cols-3 gap-2.5 items-end">
              {[podium[1], podium[0], podium[2]].map((entry, visualIdx) => {
                const rank = visualIdx === 1 ? 1 : visualIdx === 0 ? 2 : 3;
                if (!entry) {
                  return <div key={rank} />;
                }
                const isFirst = rank === 1;
                return (
                  <div
                    key={entry.plotIndex}
                    className={`rounded-xl border p-3 text-center ${
                      isFirst
                        ? 'bg-amber-50/90 border-amber-300 pb-4'
                        : 'bg-slate-50/90 border-slate-200'
                    }`}
                  >
                    <div className="flex justify-center mb-1.5">
                      {isFirst ? (
                        <Crown className="w-5 h-5 text-amber-500" />
                      ) : (
                        <span
                          className="font-mono text-xs font-bold"
                          style={{ color: medalColors[rank - 1] }}
                        >
                          #{rank}
                        </span>
                      )}
                    </div>
                    <div
                      className="w-8 h-8 mx-auto rounded-lg flex items-center justify-center text-xs font-bold text-white"
                      style={{ backgroundColor: entry.colorHex }}
                    >
                      {entry.avatarInitial}
                    </div>
                    <p className="text-xs font-bold text-slate-900 mt-1.5 truncate">
                      {entry.username}
                    </p>
                    <p className="font-mono text-xs font-bold tabular-nums text-slate-700 mt-0.5">
                      🧩 {entry.pieces}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-xs text-slate-500 mt-4">
              No pieces were placed during this session.
            </p>
          )}

          {fastestOverall && (
            <div className="mt-3.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                Fastest Answer Award
              </span>
              <span className="font-bold text-slate-900 font-mono tabular-nums">
                {fastestOverall.username} ·{' '}
                {((fastestOverall.fastestAnswerMs ?? 0) / 1000).toFixed(2)}s
              </span>
            </div>
          )}

          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={onStartNewCity}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Start New City
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
