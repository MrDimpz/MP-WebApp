import { ArrowRight, RotateCcw, Star, Trophy, Clock } from 'lucide-react';
import type { LevelConfig } from '../game/levels';
import type { WordEntry } from '../game/StrataEngine';

interface ResultModalProps {
  outcome: 'won' | 'timeout' | null;
  darkMode: boolean;
  level: LevelConfig;
  score: number;
  starsEarned: 0 | 1 | 2 | 3;
  timeRemaining: number;
  wordsFound: WordEntry[];
  hasNextLevel: boolean;
  nextLevelUnlocked: boolean;
  onRetry: () => void;
  onNextLevel: () => void;
  onOpenLevels: () => void;
  onOpenLeaderboard: () => void;
}

export function ResultModal({
  outcome,
  darkMode,
  level,
  score,
  starsEarned,
  timeRemaining,
  wordsFound,
  hasNextLevel,
  nextLevelUnlocked,
  onRetry,
  onNextLevel,
  onOpenLevels,
  onOpenLeaderboard,
}: ResultModalProps) {
  if (!outcome) return null;

  const isWin = outcome === 'won';
  const bestWord = wordsFound.reduce<WordEntry | null>(
    (best, curr) => (!best || curr.score > best.score ? curr : best),
    null
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F031A]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isWin ? 'Level Complete' : 'Time Expired'}
    >
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-5 ${
          darkMode
            ? 'bg-[#1B062E] border-[#D4A437]/45 text-[#F5F1FA]'
            : 'bg-[#FFFDFA] border-[#D4A437]/65 text-[#2B0938]'
        }`}
      >
        {/* Header */}
        <div className="text-center space-y-2">
          <div
            className={`inline-flex items-center justify-center w-12 h-12 rounded-xl border ${
              darkMode
                ? 'bg-[#2C0B48] border-[#D4A437]/40'
                : 'bg-[#FFF6DA] border-[#D4A437]/50'
            }`}
          >
            {isWin ? (
              <Trophy className="w-6 h-6 text-[#F6C915]" />
            ) : (
              <Clock className="w-6 h-6 text-[#F87171]" />
            )}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {isWin ? `${level.name} Cleared` : 'Time Expired'}
          </h2>
          <p
            className={`text-xs ${
              darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
            }`}
          >
            {isWin
              ? `Stratum 0${level.id} mastered · ${level.formation}`
              : `Reached ${score} / ${level.targetScore} target score`}
          </p>
        </div>

        {/* Star rating */}
        {isWin && (
          <div
            className="flex items-center justify-center gap-2 py-1"
            aria-label={`Earned ${starsEarned} of 3 stars`}
          >
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-8 h-8 ${
                  starsEarned >= s
                    ? 'fill-[#F6C915] text-[#D4A437]'
                    : darkMode
                    ? 'text-[#4B266B]'
                    : 'text-[#D6C6E4]'
                }`}
              />
            ))}
          </div>
        )}

        {/* Metrics breakdown */}
        <div
          className={`grid grid-cols-3 gap-3 py-3 border-y text-center ${
            darkMode ? 'border-[#D4A437]/20' : 'border-[#2B0938]/12'
          }`}
        >
          <div>
            <div
              className={`text-[11px] ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
              }`}
            >
              Score
            </div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              {score}
            </div>
          </div>
          <div>
            <div
              className={`text-[11px] ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
              }`}
            >
              Time Left
            </div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              {Math.max(0, Math.ceil(timeRemaining))}s
            </div>
          </div>
          <div>
            <div
              className={`text-[11px] ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
              }`}
            >
              Words
            </div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              {wordsFound.length}
            </div>
          </div>
        </div>

        {/* Best word highlight */}
        {bestWord && (
          <div
            className={`flex items-center justify-between text-xs px-3.5 py-2.5 rounded-xl border ${
              darkMode
                ? 'bg-[#26093F] border-[#D4A437]/25'
                : 'bg-[#F6F0FA] border-[#D4A437]/35'
            }`}
          >
            <span className={darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'}>
              Top Anagram
            </span>
            <span
              className={`font-display font-bold tracking-wide font-mono-num ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9E6E04]'
              }`}
            >
              {bestWord.word} · +{bestWord.score}
            </span>
          </div>
        )}

        {/* Primary & secondary CTAs */}
        <div className="flex flex-col gap-2.5 pt-1">
          {isWin && hasNextLevel && nextLevelUnlocked ? (
            <button
              type="button"
              onClick={onNextLevel}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F6C915] hover:bg-[#FFD942] text-[#2B0938] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-md"
            >
              <span>Next Stratum</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F6C915] hover:bg-[#FFD942] text-[#2B0938] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-md"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onRetry}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#2B0B46] border-[#D4A437]/25 hover:bg-[#3A115C] text-[#F5F1FA]'
                  : 'bg-[#F6F0FA] border-[#D4A437]/40 hover:bg-[#ECE0F6] text-[#2B0938]'
              }`}
            >
              Replay
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#2B0B46] border-[#D4A437]/25 hover:bg-[#3A115C] text-[#F5F1FA]'
                  : 'bg-[#F6F0FA] border-[#D4A437]/40 hover:bg-[#ECE0F6] text-[#2B0938]'
              }`}
            >
              All Tiers
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#2B0B46] border-[#D4A437]/40 hover:bg-[#3A115C] text-[#F6C915]'
                  : 'bg-[#FFF6DA] border-[#D4A437]/50 hover:bg-[#FDECB8] text-[#8C6103]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Ranks</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
