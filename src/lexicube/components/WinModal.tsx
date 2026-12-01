import { ArrowRight, CheckCircle2, Shuffle, Sparkles, Trophy, X } from 'lucide-react';
import { CubeSize } from '../types/cube';
import { formatTime } from './TopBar';

interface WinModalProps {
  open: boolean;
  size: CubeSize;
  moves: number;
  elapsedSec: number;
  hintsUsed: number;
  solveScore: number;
  totalScore: number;
  isNewBest: boolean;
  darkMode: boolean;
  onScrambleAgain: () => void;
  onNextSize: () => void;
  onInspectCube: () => void;
  onOpenLeaderboard: () => void;
}

export function WinModal({
  open,
  size,
  moves,
  elapsedSec,
  hintsUsed,
  solveScore,
  totalScore,
  isNewBest,
  darkMode,
  onScrambleAgain,
  onNextSize,
  onInspectCube,
  onOpenLeaderboard,
}: WinModalProps) {
  if (!open) return null;

  const nextSize: CubeSize | null = size === 3 ? 4 : size === 4 ? 5 : null;
  const mutedText = darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lexicube-win-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#10031C]/75 px-4"
    >
      <div
        className={`relative w-full max-w-md rounded-2xl border-2 p-6 ${
          darkMode
            ? 'border-[#D4A437]/75 bg-[#200735] text-[#F8F4FF] shadow-[0_24px_64px_rgba(8,1,16,0.85),inset_0_1px_0_rgba(246,201,21,0.25)]'
            : 'border-[#D4A437] bg-[#FFFDFA] text-[#2B0938] shadow-[0_24px_54px_rgba(43,9,56,0.28)]'
        }`}
      >
        <button
          type="button"
          onClick={onInspectCube}
          aria-label="Close modal and inspect cube"
          className={`absolute top-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer md:top-4 md:right-4 md:h-8 md:w-8 ${
            darkMode
              ? 'text-[#CBB9DF] hover:bg-[#361057] hover:text-white'
              : 'text-[#6B4C80] hover:bg-[#EFE5F8] hover:text-[#2B0938]'
          }`}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3 pr-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F6C915]/20 text-[#F6C915] ring-1 ring-[#F6C915]/50">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="lexicube-win-title"
                className="text-xl font-extrabold"
                style={{ fontFamily: 'var(--lc-font-display)' }}
              >
                Cube Solved!
              </h2>
              {isNewBest && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#F6C915] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1A052A]">
                  <Sparkles className="h-3 w-3" /> New Best
                </span>
              )}
            </div>
            <p className={`text-sm ${mutedText}`}>
              All 6 faces and {size * 6} words aligned upright.
            </p>
          </div>
        </div>

        {/* Score Banner */}
        <div
          className={`mb-4 flex items-center justify-between rounded-xl border px-4 py-3 ${
            darkMode
              ? 'border-[#F6C915]/40 bg-[#2D0D4A]'
              : 'border-[#D4A437]/60 bg-[#FFF8DC]'
          }`}
        >
          <div>
            <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
              Solve Score Earned
            </p>
            <p
              className={`font-mono text-2xl font-extrabold tabular-nums ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9A6D00]'
              }`}
              style={{ fontFamily: 'var(--lc-font-mono)' }}
            >
              +{solveScore.toLocaleString()} pts
            </p>
          </div>
          <div className="text-right">
            <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
              Career Total
            </p>
            <p
              className="font-mono text-base font-bold tabular-nums"
              style={{ fontFamily: 'var(--lc-font-mono)' }}
            >
              {totalScore.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Clean Tabular Summary Row */}
        <div
          className={`my-4 grid grid-cols-3 divide-x rounded-xl border py-3.5 text-center ${
            darkMode
              ? 'divide-[#D4A437]/25 border-[#D4A437]/30 bg-[#140423]/75'
              : 'divide-[#D4A437]/35 border-[#D4A437]/45 bg-[#F8F3FC]'
          }`}
        >
          <div>
            <p className={`text-xs ${mutedText}`}>Time</p>
            <p
              className="mt-1 font-mono text-lg font-bold tabular-nums"
              style={{ fontFamily: 'var(--lc-font-mono)' }}
            >
              {formatTime(elapsedSec)}
            </p>
          </div>
          <div>
            <p className={`text-xs ${mutedText}`}>Moves</p>
            <p
              className="mt-1 font-mono text-lg font-bold tabular-nums"
              style={{ fontFamily: 'var(--lc-font-mono)' }}
            >
              {moves}
            </p>
          </div>
          <div>
            <p className={`text-xs ${mutedText}`}>Hints</p>
            <p
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                darkMode ? 'text-[#FFE47A]' : 'text-[#8A6100]'
              }`}
              style={{ fontFamily: 'var(--lc-font-mono)' }}
            >
              {hintsUsed}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onScrambleAgain}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F6C915] px-4 text-sm font-extrabold text-[#1A052A] transition-colors hover:bg-[#FFE066] active:bg-[#E2B50F] whitespace-nowrap cursor-pointer md:rounded-lg"
          >
            <Shuffle className="h-4 w-4" />
            <span>Scramble Again</span>
          </button>

          {nextSize ? (
            <button
              type="button"
              onClick={onNextSize}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer md:rounded-lg ${
                darkMode
                  ? 'border-[#D4A437]/45 bg-[#310E4E] text-[#F8F4FF] hover:bg-[#3F1364]'
                  : 'border-[#D4A437]/60 bg-[#F4EBFB] text-[#2B0938] hover:bg-[#E9D8F7]'
              }`}
            >
              <span>Try {nextSize}×{nextSize}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onInspectCube}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer md:rounded-lg ${
                darkMode
                  ? 'border-[#D4A437]/45 bg-[#310E4E] text-[#F8F4FF] hover:bg-[#3F1364]'
                  : 'border-[#D4A437]/60 bg-[#F4EBFB] text-[#2B0938] hover:bg-[#E9D8F7]'
              }`}
            >
              <span>Inspect Cube</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenLeaderboard}
          className={`mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
            darkMode
              ? 'border-[#D4A437]/30 bg-[#140423]/70 text-[#FFE47A] hover:bg-[#2A0B45]'
              : 'border-[#D4A437]/45 bg-[#F8F3FC] text-[#5B21B6] hover:bg-[#EFE4FA]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5 text-[#F6C915]" />
          <span>View Public Leaderboard</span>
        </button>
      </div>
    </div>
  );
}
