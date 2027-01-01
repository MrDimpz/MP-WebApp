import React from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Timer,
  X,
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
  isLiveConnected: boolean;
  hideScoreboard: boolean;
  onToggleHideScoreboard: () => void;
  onNextQuestion: () => void;
  onResetCameraView: () => void;
  isOverlay?: boolean;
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
  isLiveConnected,
  hideScoreboard,
  onToggleHideScoreboard,
  onNextQuestion,
  onResetCameraView,
  isOverlay = false,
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
          {!isOverlay && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onStartGame}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Start 20-Question City
              </button>
              {!isLiveConnected && (
                <button
                  type="button"
                  onClick={onTriggerBurst}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-amber-600" />
                  Claim Plots with Chat Burst
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // QUESTION OVERLAY — large 90% stage card for maximum stream readability (3D board remains live behind it)
  if (phase === 'QUESTION' && question) {
    const pct = Math.max(0, Math.min(100, (timeRemaining / questionDuration) * 100));
    const urgent = timeRemaining <= 5;

    return (
      <div
        className={`pointer-events-none absolute inset-x-0 flex items-center justify-center ${
          isOverlay
            ? 'inset-y-0 z-30 p-[5%]'
            : 'top-[64px] bottom-[118px] z-20 px-[5%] py-2'
        }`}
      >
        <div
          className="animate-hud-pop pointer-events-auto w-full h-full bg-white/95 backdrop-blur-md border-2 border-indigo-200/90 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.4)] rounded-3xl overflow-hidden flex flex-col"
        >
          {/* Smooth Countdown Timer Bar */}
          <div className="h-3 sm:h-4 w-full bg-slate-100 shrink-0">
            <div
              className={`h-full transition-[width] duration-100 ease-linear ${
                urgent
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-cyan-500 via-indigo-500 to-fuchsia-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between px-5 sm:px-10 py-4 sm:py-7 gap-4 sm:gap-6">
            {/* Header Metadata & Big Timer */}
            <div className="flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3 text-sm sm:text-lg text-slate-600 font-semibold flex-wrap">
                <span className="px-3 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold">
                  {question.category}
                </span>
                <span className="font-mono tabular-nums font-bold text-slate-500">
                  Q{questionNumber}/{totalQuestions}
                </span>
                {isPaused && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-bold text-xs sm:text-sm">
                    Paused
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                {!isOverlay && (
                  <button
                    type="button"
                    onClick={onToggleShowChoices}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-xs sm:text-sm font-semibold text-slate-600 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {showChoices ? 'Switch to Fill-in-Blank' : 'Show A–D Hints'}
                  </button>
                )}
                <div
                  className={`flex items-center gap-1.5 font-mono text-2xl sm:text-4xl font-extrabold tabular-nums ${
                    urgent ? 'text-rose-600 animate-pulse' : 'text-slate-900'
                  }`}
                >
                  <Timer className="w-6 h-6 sm:w-8 sm:h-8" />
                  {Math.ceil(timeRemaining)}s
                </div>
              </div>
            </div>

            {/* Hero Question Prompt */}
            <div className="flex-1 min-h-0 flex flex-col justify-center">
              <h2
                className={`font-display font-extrabold text-slate-900 text-center leading-tight ${
                  isVertical
                    ? 'text-2xl sm:text-3xl'
                    : 'text-2xl sm:text-4xl lg:text-5xl'
                }`}
                style={{ textWrap: 'balance' }}
              >
                {question.prompt}
              </h2>

              {/* Optional 4 Multiple-Choice Hints */}
              {showChoices ? (
                <div
                  className={`mt-5 sm:mt-8 grid gap-3 sm:gap-4 ${
                    isVertical ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {question.choices.map((choice, idx) => {
                    const selected =
                      humanSubmittedAnswer?.toUpperCase() === LETTERS[idx];
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => onSelectChoice(idx)}
                        className={`flex items-center gap-3.5 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-5 rounded-2xl border-2 text-left font-bold transition-colors cursor-pointer ${
                          isVertical
                            ? 'text-base sm:text-xl'
                            : 'text-base sm:text-2xl lg:text-[26px]'
                        } ${
                          selected
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-md'
                            : 'bg-slate-50/95 hover:bg-indigo-50 border-slate-200/90 text-slate-900 hover:border-indigo-400'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl font-mono text-base sm:text-2xl font-extrabold flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-white/20 text-white'
                              : 'bg-white border-2 border-slate-200 text-indigo-700'
                          }`}
                        >
                          {LETTERS[idx]}
                        </span>
                        <span className="leading-snug break-words">{choice}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-6 text-center text-base sm:text-2xl font-semibold text-slate-500">
                  Fill-in-the-blank mode active — type your answer in live chat!
                </p>
              )}
            </div>

            {/* Footer Join & Answer Hint */}
            <div className="pt-3 sm:pt-4 border-t border-slate-200/80 text-xs sm:text-base text-slate-600 flex items-center justify-between gap-2 flex-wrap shrink-0">
              <span>
                New viewer? Type{' '}
                <code className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-bold">
                  !play
                </code>{' '}
                in chat to claim a plot
              </span>
              <span className="font-semibold text-slate-700">
                Answer <strong className="text-slate-900">A–D</strong> or type the full answer in chat
              </span>
            </div>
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

  // BETWEEN-ROUNDS LEADERBOARD — hideable so host can pause & manipulate the 3D board for players
  if (phase === 'LEADERBOARD') {
    if (hideScoreboard) {
      if (isOverlay) return null;
      return (
        <div className="pointer-events-none absolute top-[68px] right-3 z-20 flex flex-col items-end gap-1.5">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onResetCameraView}
              title="Reset camera back to full city overview"
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-slate-700 text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-cyan-600" />
              Reset View
            </button>
            <button
              type="button"
              onClick={onToggleHideScoreboard}
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-slate-800 text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              Show Scoreboard
            </button>
            <button
              type="button"
              onClick={onNextQuestion}
              className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Next Question
            </button>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 text-slate-100 text-[11px] font-medium backdrop-blur-sm shadow-sm">
            Paused · Drag to rotate · Scroll to zoom · Click a name to focus
          </span>
        </div>
      );
    }

    return (
      <div className="pointer-events-none absolute top-[72px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`relative animate-hud-pop pointer-events-auto bg-white/95 border border-slate-200/90 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.18)] rounded-2xl px-5 py-4 ${
            isVertical ? 'w-full' : 'max-w-[460px] w-full'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                City Builders Standings
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {completionPct}% Puzzle Completed ·{' '}
                {isPaused ? 'Timer paused' : 'Next question shortly'}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Award className="w-5 h-5 text-amber-500" />
              {!isOverlay && (
                <button
                  type="button"
                  onClick={onToggleHideScoreboard}
                  aria-label="Hide scoreboard to view and manipulate board"
                  title="Hide scoreboard & pause to show the city board"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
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

          {!isOverlay && (
            <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleHideScoreboard}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
                Hide Scoreboard
              </button>
              <button
                type="button"
                onClick={onNextQuestion}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Next Question
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // CITY COMPLETE PODIUM (After Question 20) — dismissible so players can admire & inspect the final 3D board!
  if (phase === 'CITY_COMPLETE') {
    if (hideScoreboard) {
      if (isOverlay) return null;
      return (
        <div className="pointer-events-none absolute top-[68px] right-3 z-20 flex flex-col items-end gap-1.5">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onResetCameraView}
              title="Reset camera back to full city overview"
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-slate-700 text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-cyan-600" />
              Reset View
            </button>
            <button
              type="button"
              onClick={onToggleHideScoreboard}
              className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-slate-800 text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              Show Scoreboard
            </button>
            <button
              type="button"
              onClick={onStartNewCity}
              className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New City
            </button>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 text-slate-100 text-[11px] font-medium backdrop-blur-sm shadow-sm">
            Drag to rotate · Scroll to zoom · Click a name to focus
          </span>
        </div>
      );
    }

    const podium = sortedPlayers.slice(0, 3);
    const medalColors = ['#f59e0b', '#94a3b8', '#d97706'];

    return (
      <div className="pointer-events-none absolute top-[72px] left-3 right-3 z-20 flex justify-center">
        <div
          className={`relative animate-hud-pop pointer-events-auto bg-white/95 border border-amber-200 shadow-[0_18px_44px_-12px_rgba(15,23,42,0.24)] rounded-2xl px-5 py-5 ${
            isVertical ? 'w-full' : 'max-w-[540px] w-full'
          }`}
        >
          {!isOverlay && (
            <button
              type="button"
              onClick={onToggleHideScoreboard}
              aria-label="Hide final scoreboard to view board"
              title="Hide scoreboard to view final city board"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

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

          {!isOverlay && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onToggleHideScoreboard}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <EyeOff className="w-4 h-4" />
                View Final Board
              </button>
              <button
                type="button"
                onClick={onStartNewCity}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Start New City
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};
