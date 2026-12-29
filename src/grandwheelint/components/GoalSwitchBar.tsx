import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';

export interface GoalSwitchBarProps {
  likeProgress: number;
  likeGoal: number;
  roseProgress: number;
  roseSingleGoal: number;
  roseCumulativeGoal: number;
  remainingVowelsCount: number;
  /** Optional pulse trigger so live likes/roses briefly jump the bar to that tracker */
  pulseMode?: 'likes' | 'roses' | null;
  pulseSeq?: number;
  darkMode?: boolean;
  compact?: boolean;
  interactive?: boolean;
}

export const GoalSwitchBar: React.FC<GoalSwitchBarProps> = ({
  likeProgress,
  likeGoal,
  roseProgress,
  roseSingleGoal,
  roseCumulativeGoal,
  remainingVowelsCount,
  pulseMode,
  pulseSeq,
  darkMode = true,
  compact = false,
  interactive = false,
}) => {
  const showLikes = likeGoal > 0;
  const [activeSlide, setActiveSlide] = useState<'likes' | 'roses'>(
    showLikes ? 'likes' : 'roses'
  );

  // If Likes goal is turned off ("Never"), always show the Rose Vowel bar
  useEffect(() => {
    if (!showLikes) {
      setActiveSlide('roses');
    }
  }, [showLikes]);

  // Jump to whichever bar just received live activity (like or rose)
  useEffect(() => {
    if (!pulseMode || !pulseSeq) return;
    if (pulseMode === 'likes' && !showLikes) return;
    setActiveSlide(pulseMode);
  }, [pulseMode, pulseSeq, showLikes]);

  // Smoothly switch between Likes (Free Letter) and Roses (Random Vowel) every 5 seconds
  useEffect(() => {
    if (!showLikes) return;
    const id = window.setInterval(() => {
      setActiveSlide((prev) => (prev === 'likes' ? 'roses' : 'likes'));
    }, 5000);
    return () => window.clearInterval(id);
  }, [showLikes, pulseSeq]);

  const likePct = Math.min(
    100,
    Math.round((likeProgress / Math.max(1, likeGoal)) * 100)
  );
  const rosePct = Math.min(
    100,
    Math.round((roseProgress / Math.max(1, roseCumulativeGoal)) * 100)
  );

  const isLikes = activeSlide === 'likes' && showLikes;

  const containerTone = isLikes
    ? darkMode
      ? 'bg-[#1A052C]/92 border-pink-500/40'
      : 'bg-white border-pink-300'
    : darkMode
      ? 'bg-[#250722]/94 border-rose-400/50'
      : 'bg-rose-50/95 border-rose-300';

  const handleManualToggle = () => {
    if (!interactive || !showLikes) return;
    setActiveSlide((prev) => (prev === 'likes' ? 'roses' : 'likes'));
  };

  return (
    <div
      role={interactive && showLikes ? 'button' : undefined}
      tabIndex={interactive && showLikes ? 0 : undefined}
      onClick={handleManualToggle}
      onKeyDown={
        interactive && showLikes
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleManualToggle();
              }
            }
          : undefined
      }
      title={
        interactive && showLikes
          ? 'Switches between Likes (Free Letter) & Roses (Random Vowel) — click to flip'
          : undefined
      }
      className={`relative z-10 shrink-0 ${
        compact ? 'px-2.5 py-1.5 rounded-xl' : 'px-3 py-1.5 rounded-xl'
      } border flex items-center gap-2 transition-colors duration-300 ${containerTone} ${
        interactive && showLikes ? 'cursor-pointer select-none' : ''
      }`}
    >
      {isLikes ? (
        <>
          <Heart
            className={`${
              compact ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5'
            } text-pink-500 dark:text-pink-400 fill-pink-500 dark:fill-pink-400 shrink-0`}
          />
          <div className="flex-1 min-w-[44px] h-2 rounded-full bg-black/25 dark:bg-black/55 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-500 via-[#F6C915] to-emerald-400 transition-all duration-300"
              style={{ width: `${likePct}%` }}
            />
          </div>
          <span
            className={`${
              compact ? 'text-[10px]' : 'text-[11px]'
            } font-extrabold tracking-wide whitespace-nowrap tabular-nums ${
              darkMode ? 'text-pink-100' : 'text-pink-700'
            }`}
          >
            {likeProgress.toLocaleString()}/{likeGoal.toLocaleString()}{' '}
            {compact ? '→ FREE LETTER' : 'Likes → Free Letter'}
          </span>
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="text-sm leading-none shrink-0 drop-shadow-[0_0_6px_rgba(244,63,94,0.65)]"
          >
            🌹
          </span>
          <div className="flex-1 min-w-[36px] h-2 rounded-full bg-black/25 dark:bg-black/55 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-pink-400 to-[#F6C915] transition-all duration-300"
              style={{ width: `${remainingVowelsCount > 0 ? rosePct : 100}%` }}
            />
          </div>
          <span
            className={`${
              compact ? 'text-[10px]' : 'text-[11px]'
            } font-extrabold tracking-wide whitespace-nowrap tabular-nums ${
              darkMode ? 'text-[#FFE47A]' : 'text-rose-800'
            }`}
          >
            {remainingVowelsCount > 0 ? (
              compact ? (
                <>
                  {roseSingleGoal} (1 USER) OR {roseProgress}/{roseCumulativeGoal} → VOWEL
                </>
              ) : (
                <>
                  {roseSingleGoal} Roses (1 person) or {roseProgress}/{roseCumulativeGoal} Total → Random Vowel
                </>
              )
            ) : compact ? (
              <>
                ALL VOWELS OPEN · {roseProgress}/{roseCumulativeGoal} SAVED
              </>
            ) : (
              <>
                All Vowels Revealed · {roseProgress}/{roseCumulativeGoal} Roses Saved
              </>
            )}
          </span>
        </>
      )}

      {/* Subtle 2-dot alternating indicator */}
      {showLikes && (
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1 pl-1 border-l border-white/15 shrink-0"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full transition-all ${
              isLikes ? 'bg-pink-400 scale-110' : 'bg-white/25'
            }`}
          />
          <span
            className={`w-1.5 h-1.5 rounded-full transition-all ${
              !isLikes ? 'bg-[#F6C915] scale-110' : 'bg-white/25'
            }`}
          />
        </span>
      )}
    </div>
  );
};
