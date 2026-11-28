import React, { useEffect } from 'react';
import { Calendar, Flame, Shuffle, Sparkles, Trophy, X } from 'lucide-react';
import { formatDisplayDate } from '../game/generator';
import { computeCrossjigScore, GameMode, MODE_CONFIGS, PlayerStats } from '../game/types';
import { formatDuration } from './PuzzleLedger';

interface CompletionModalProps {
  open: boolean;
  darkMode: boolean;
  mode: GameMode;
  dailyDate?: string;
  todayDateKey: string;
  elapsedSeconds: number;
  movesCount: number;
  hintsUsed: number;
  wordCount: number;
  lastScore: number | null;
  stats: PlayerStats;
  boardWidth?: number | null;
  tileRows: number;
  onClose: () => void;
  onPlayRandom: () => void;
  onOpenCalendar: () => void;
  onOpenLeaderboard: () => void;
}

export const CompletionModal: React.FC<CompletionModalProps> = ({
  open,
  darkMode,
  mode,
  dailyDate,
  todayDateKey,
  elapsedSeconds,
  movesCount,
  hintsUsed,
  wordCount,
  lastScore,
  stats,
  boardWidth,
  tileRows,
  onClose,
  onPlayRandom,
  onOpenCalendar,
  onOpenLeaderboard,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const modeCfg = MODE_CONFIGS[mode];
  const score =
    lastScore ?? computeCrossjigScore(mode, elapsedSeconds, movesCount, hintsUsed);
  const isTodayDaily = mode === 'daily' && (!dailyDate || dailyDate === todayDateKey);
  const subtitle =
    mode === 'daily'
      ? `${isTodayDaily ? 'Daily Challenge' : 'Archive Challenge'} · ${formatDisplayDate(
          dailyDate || todayDateKey
        )}`
      : `${modeCfg.label} · ${modeCfg.description}`;

  const boardMaxWidthClass =
    tileRows === 5
      ? 'max-w-[392px] sm:max-w-[420px]'
      : tileRows === 4
        ? 'max-w-[404px] sm:max-w-[440px]'
        : 'max-w-[412px] sm:max-w-[456px]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crossjig-completion-title"
      onClick={onClose}
    >
      <div
        style={
          boardWidth && boardWidth > 0
            ? { width: `${boardWidth}px`, maxWidth: 'calc(100vw - 16px)' }
            : undefined
        }
        className={`animate-modal-sheet-in relative flex max-h-[92dvh] flex-col overflow-hidden rounded-3xl border-2 shadow-2xl transition-colors ${
          boardWidth && boardWidth > 0 ? '' : `w-full ${boardMaxWidthClass}`
        } ${
          darkMode
            ? 'border-[#D4A437] bg-[#1E0530] text-[#FAF7FF]'
            : 'border-[#D4A437] bg-[#FFFFFF] text-[#1D0830]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle mobile bottom-sheet handle bar */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span
            className={`h-1 w-10 rounded-full ${
              darkMode ? 'bg-[#D4A437]/45' : 'bg-[#D9C6EC]'
            }`}
          />
        </div>

        {/* Fixed Modal Header with 44px+ Close Touch Target */}
        <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F6C915]/50 bg-[#F6C915]/20 px-2.5 py-0.5 text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#9E7400] dark:text-[#F6C915] sm:px-3 sm:py-1 sm:text-[11px]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Crossword Fused</span>
            </div>

            <h2
              id="crossjig-completion-title"
              className={`mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl ${
                darkMode ? 'text-[#F6C915]' : 'text-[#2B0938]'
              }`}
            >
              Puzzle Complete!
            </h2>

            <p
              className={`mt-1 text-xs font-medium leading-snug sm:text-sm ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              {subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close completion pop-up"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors active:scale-95 cursor-pointer ${
              darkMode
                ? 'bg-white/5 text-[#D6CBE2] hover:bg-white/15 hover:text-[#F6C915]'
                : 'bg-[#F5EFFA] text-[#5E3A73] hover:bg-[#EADBF6] hover:text-[#2B0938]'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body (safe for short/landscape mobile screens) */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-2 sm:px-6 sm:py-3">
          {/* Score Banner */}
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
              darkMode
                ? 'border-[#F6C915]/45 bg-[#2A0944]'
                : 'border-[#D4A437] bg-[#FBF7EE]'
            }`}
          >
            <div className="min-w-0">
              <div
                className={`text-[11px] font-extrabold uppercase tracking-wider sm:text-xs ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
                }`}
              >
                Puzzle Score
              </div>
              {hintsUsed > 0 && (
                <div
                  className={`mt-0.5 text-[11px] font-semibold ${
                    darkMode ? 'text-[#C2B2D4]' : 'text-[#6D4C82]'
                  }`}
                >
                  {hintsUsed} hint{hintsUsed === 1 ? '' : 's'} used
                </div>
              )}
            </div>
            <span className="shrink-0 font-mono-tabular text-xl font-black text-[#10B981] sm:text-2xl">
              +{score.toLocaleString()} pts
            </span>
          </div>

          {/* 3-Column Telemetry Strip */}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center sm:mt-3.5 sm:gap-2.5">
            <div
              className={`rounded-xl border px-2 py-2.5 sm:p-2.5 ${
                darkMode
                  ? 'border-[#D4A437]/25 bg-[#150324]'
                  : 'border-[#E6DAF2] bg-[#F8F4FC]'
              }`}
            >
              <div
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  darkMode ? 'text-[#C2B2D4]' : 'text-[#6D4C82]'
                }`}
              >
                Time
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-extrabold sm:text-lg">
                {formatDuration(elapsedSeconds)}
              </div>
            </div>

            <div
              className={`rounded-xl border px-2 py-2.5 sm:p-2.5 ${
                darkMode
                  ? 'border-[#D4A437]/25 bg-[#150324]'
                  : 'border-[#E6DAF2] bg-[#F8F4FC]'
              }`}
            >
              <div
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  darkMode ? 'text-[#C2B2D4]' : 'text-[#6D4C82]'
                }`}
              >
                Moves
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-extrabold sm:text-lg">
                {movesCount}
              </div>
            </div>

            <div
              className={`rounded-xl border px-2 py-2.5 sm:p-2.5 ${
                darkMode
                  ? 'border-[#D4A437]/25 bg-[#150324]'
                  : 'border-[#E6DAF2] bg-[#F8F4FC]'
              }`}
            >
              <div
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  darkMode ? 'text-[#C2B2D4]' : 'text-[#6D4C82]'
                }`}
              >
                Words
              </div>
              <div
                className={`mt-0.5 font-mono-tabular text-base font-extrabold sm:text-lg ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#2B0938]'
                }`}
              >
                {wordCount}
              </div>
            </div>
          </div>

          {/* Compact Career Progress Line */}
          <div
            className={`mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold ${
              darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Trophy className="h-3.5 w-3.5 text-[#F6C915]" />
              <strong
                className={`font-mono-tabular font-extrabold ${
                  darkMode ? 'text-[#FAF7FF]' : 'text-[#1D0830]'
                }`}
              >
                {stats.totalSolved}
              </strong>{' '}
              solved
            </span>
            {stats.dailyStreak > 0 && (
              <>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                  <strong
                    className={`font-mono-tabular font-extrabold ${
                      darkMode ? 'text-[#F6C915]' : 'text-[#2B0938]'
                    }`}
                  >
                    {stats.dailyStreak}
                  </strong>{' '}
                  day streak
                </span>
              </>
            )}
          </div>
        </div>

        {/* Pinned Thumb-Zone Action Footer */}
        <div
          className={`shrink-0 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-6 ${
            darkMode
              ? 'border-[#D4A437]/25 bg-[#190429]'
              : 'border-[#EDE3F5] bg-[#FCF9FF]'
          }`}
        >
          {/* Primary Actions: Random & Calendar */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onPlayRandom}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F6C915] px-3 py-2.5 text-sm font-extrabold text-[#1D0830] shadow-sm transition-all hover:bg-[#FFE047] active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <Shuffle className="h-4 w-4 shrink-0" />
              <span>Random</span>
            </button>

            <button
              type="button"
              onClick={onOpenCalendar}
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-extrabold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
                darkMode
                  ? 'border-[#F6C915] bg-[#2B0944] text-[#F6C915] hover:bg-[#380C59]'
                  : 'border-[#2B0938] bg-[#2B0938] text-[#F6C915] hover:bg-[#3B0D4E]'
              }`}
            >
              <Calendar className="h-4 w-4 shrink-0" />
              <span>Calendar</span>
            </button>
          </div>

          {/* Secondary Actions: Leaderboard & View Grid */}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors active:scale-[0.98] whitespace-nowrap cursor-pointer sm:text-sm ${
                darkMode
                  ? 'border-[#D4A437]/40 bg-white/5 text-[#FAF7FF] hover:bg-white/10 hover:text-[#F6C915]'
                  : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:bg-[#EADBF6]'
              }`}
            >
              <Trophy className="h-4 w-4 shrink-0 text-[#F6C915]" />
              <span>Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition-colors active:scale-[0.98] whitespace-nowrap cursor-pointer sm:text-sm ${
                darkMode
                  ? 'border-[#D4A437]/30 bg-transparent text-[#D6CBE2] hover:bg-white/10 hover:text-white'
                  : 'border-[#D9C6EC] bg-white text-[#5E3A73] hover:bg-[#F5EFFA] hover:text-[#1D0830]'
              }`}
            >
              <span className="sm:hidden">View Grid</span>
              <span className="hidden sm:inline">Close &amp; View Grid</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
