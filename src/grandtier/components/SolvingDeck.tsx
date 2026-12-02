import React, { useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Delete,
  Eye,
  HelpCircle,
  Lightbulb,
  Check,
} from 'lucide-react';
import {
  getAnswerEnumeration,
  getLetterCount,
  normalizeAnswer,
  TIER_CONFIGS,
} from '../engine/difficultyEngine';
import { PuzzleSegment, TierNumber, TierProgress } from '../engine/types';

interface SolvingDeckProps {
  tierProgress: TierProgress;
  selectedIndex: number;
  guess: string;
  feedbackState: 'idle' | 'wrong' | 'solved';
  lastPointsEarned: number;
  darkMode: boolean;
  onChangeGuess: (next: string) => void;
  onSubmitGuess: () => void;
  onPrevSegment: () => void;
  onNextSegment: () => void;
  onSelectSegment: (index: number) => void;
  onUseClueNote: () => void;
  onUseLetterHint: () => void;
  onRevealAnswer: () => void;
}

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export const SolvingDeck: React.FC<SolvingDeckProps> = ({
  tierProgress,
  selectedIndex,
  guess,
  feedbackState,
  lastPointsEarned,
  darkMode,
  onChangeGuess,
  onSubmitGuess,
  onPrevSegment,
  onNextSegment,
  onSelectSegment,
  onUseClueNote,
  onUseLetterHint,
  onRevealAnswer,
}) => {
  const tierConfig = TIER_CONFIGS[tierProgress.tier as TierNumber];
  const segment: PuzzleSegment = tierProgress.segments[selectedIndex];
  const answer = segment.clue.answer;
  const totalLetters = getLetterCount(answer);
  const enumeration = getAnswerEnumeration(answer);
  const isLocked = segment.status !== 'unsolved';

  const wordGroups = useMemo(() => {
    const words = answer.trim().split(/\s+/);
    let cursor = 0;
    return words.map((word) => {
      const letters = word
        .replace(/[^A-Z]/gi, '')
        .toUpperCase()
        .split('')
        .map((char) => {
          const idx = cursor;
          cursor += 1;
          return { char, idx };
        });
      return letters;
    });
  }, [answer]);

  const cleanGuess = normalizeAnswer(guess).slice(0, totalLetters);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const formattedMobileValue = useMemo(() => {
    if (!cleanGuess) return '';
    const parts: string[] = [];
    let cursor = 0;
    for (const group of wordGroups) {
      if (cursor >= cleanGuess.length) break;
      parts.push(cleanGuess.slice(cursor, cursor + group.length));
      cursor += group.length;
    }
    return parts.join(' ');
  }, [cleanGuess, wordGroups]);

  const sectors = useMemo(() => {
    const count = tierConfig.sectorCount;
    if (count <= 1) return [];
    const perSector = tierConfig.segmentCount / count;
    return Array.from({ length: count }, (_, sIdx) => {
      const start = sIdx * perSector;
      const end = start + perSector;
      const slice = tierProgress.segments.slice(start, end);
      const solved = slice.filter((s) => s.status !== 'unsolved').length;
      const isCurrent = selectedIndex >= start && selectedIndex < end;
      return {
        label: ROMAN[sIdx] ?? `${sIdx + 1}`,
        start,
        end,
        solved,
        total: perSector,
        isCurrent,
      };
    });
  }, [tierConfig, tierProgress.segments, selectedIndex]);

  const handleKeyPress = (letter: string) => {
    if (isLocked) return;
    if (cleanGuess.length >= totalLetters) return;
    onChangeGuess(cleanGuess + letter);
  };

  const handleBackspace = () => {
    if (isLocked) return;
    if (cleanGuess.length === 0) return;
    onChangeGuess(cleanGuess.slice(0, -1));
  };

  const handleFocusMobileInput = () => {
    if (isLocked) return;
    mobileInputRef.current?.focus();
  };

  const maxWordLen = Math.max(...wordGroups.map((w) => w.length));
  const ultraCompactSlots = maxWordLen >= 11;
  const compactSlots = maxWordLen >= 8 || totalLetters >= 11;

  const slotSizeClass = ultraCompactSlots
    ? 'w-[22px] h-8 text-xs sm:w-7 sm:h-9 sm:text-sm'
    : compactSlots
      ? 'w-7 h-9 text-xs sm:w-8 sm:h-10 sm:text-sm'
      : 'w-8 h-10 text-sm sm:w-9 sm:h-11 sm:text-base';

  return (
    <aside
      className={`w-full lg:w-[430px] xl:w-[460px] shrink-0 h-auto lg:h-full flex flex-col border-t lg:border-t-0 lg:border-l px-3.5 py-3.5 sm:px-5 sm:py-5 lg:overflow-y-auto ${
        darkMode
          ? 'bg-[#19062C]/96 border-[#D4A437]/25 text-[#F5F1FA]'
          : 'bg-[#FFFDFA]/96 border-[#D4A437]/50 text-[#2B0938]'
      }`}
    >
      {/* Segment Navigation Row */}
      <div
        className={`order-1 flex items-center justify-between gap-2 sm:gap-3 pb-3 sm:pb-4 border-b ${
          darkMode ? 'border-[#D4A437]/20' : 'border-[#D4A437]/35'
        }`}
      >
        <div className="min-w-0">
          <div
            className={`flex items-center gap-1.5 sm:gap-2 text-xs font-medium truncate ${
              darkMode ? 'text-[#CEBBE3]' : 'text-[#5C3475]'
            }`}
          >
            <span>Tier {tierProgress.tier}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{tierConfig.name}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`gt-font-mono-num font-bold shrink-0 ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
              }`}
            >
              #{selectedIndex + 1}/{tierConfig.segmentCount}
            </span>
          </div>
          <div
            className={`flex items-center gap-1.5 sm:gap-2 mt-0.5 text-[11px] sm:text-xs truncate ${
              darkMode ? 'text-[#A28AB9]' : 'text-[#73528A]'
            }`}
          >
            <span className="truncate">{segment.clue.style}</span>
            <span aria-hidden="true">·</span>
            <span className="gt-font-mono-num shrink-0">
              Diff {segment.clue.complexity.toFixed(1)}/5
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onPrevSegment}
            aria-label="Previous segment"
            title="Previous segment (Left Arrow)"
            className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              darkMode
                ? 'bg-[#290B44] hover:bg-[#38105C] text-[#F1E8FA] border-[#D4A437]/25'
                : 'bg-[#F4ECFA] hover:bg-[#E8D8F7] text-[#3B0F54] border-[#D4A437]/45'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNextSegment}
            aria-label="Next segment"
            title="Next segment (Right Arrow or Tab)"
            className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              darkMode
                ? 'bg-[#290B44] hover:bg-[#38105C] text-[#F1E8FA] border-[#D4A437]/25'
                : 'bg-[#F4ECFA] hover:bg-[#E8D8F7] text-[#3B0F54] border-[#D4A437]/45'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sector Jumper for 16, 32, and 64 Segment Tiers */}
      {sectors.length > 0 && (
        <div
          className={`order-3 lg:order-2 pt-3.5 pb-1 lg:py-3 border-t lg:border-t-0 lg:border-b ${
            darkMode ? 'border-[#D4A437]/20' : 'border-[#D4A437]/35'
          }`}
        >
          <div
            className={`flex items-center justify-between text-xs mb-2 ${
              darkMode ? 'text-[#B29BC8]' : 'text-[#6D4D85]'
            }`}
          >
            <span>Wheel Sectors</span>
            <span className="gt-font-mono-num">
              {tierConfig.segmentCount / sectors.length} wedges each
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {sectors.map((sec) => {
              const allDone = sec.solved === sec.total;
              return (
                <button
                  key={sec.label}
                  type="button"
                  onClick={() => {
                    const firstUnsolvedInSector = tierProgress.segments
                      .slice(sec.start, sec.end)
                      .findIndex((s) => s.status === 'unsolved');
                    onSelectSegment(
                      firstUnsolvedInSector >= 0 ? sec.start + firstUnsolvedInSector : sec.start
                    );
                  }}
                  className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                    sec.isCurrent
                      ? darkMode
                        ? 'bg-[#F6C915]/20 text-[#FFE47A] border border-[#F6C915]/65'
                        : 'bg-[#F6C915]/30 text-[#3B0F54] border border-[#B45309]/60'
                      : allDone
                        ? darkMode
                          ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-400/60'
                        : darkMode
                          ? 'bg-[#24093D] text-[#C8B5DC] hover:text-white border border-transparent hover:border-[#D4A437]/30'
                          : 'bg-[#F3EBF9] text-[#4E2868] hover:bg-[#E7D8F5] border border-transparent hover:border-[#D4A437]/45'
                  }`}
                >
                  <span className="font-semibold">{sec.label}</span>
                  <span className="gt-font-mono-num text-[11px] opacity-85">
                    {sec.solved}/{sec.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Word Clue & Answer Entry */}
      <div className="order-2 lg:order-3 py-3.5 sm:py-5 flex-1 flex flex-col justify-between gap-3.5 sm:gap-5">
        <div>
          <div className="flex items-baseline justify-between gap-3 mb-1.5 sm:mb-2.5">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
              }`}
            >
              Active Clue
            </span>
            <span
              className={`text-xs gt-font-mono-num font-semibold ${
                darkMode ? 'text-[#CBB7DF]' : 'text-[#6A4A80]'
              }`}
            >
              {enumeration}
            </span>
          </div>

          <p
            className={`gt-font-display text-[17px] sm:text-[21px] leading-[1.35] font-semibold ${
              darkMode ? 'text-[#FAF5EA]' : 'text-[#2B0938]'
            }`}
          >
            {segment.clue.clue}
          </p>

          {/* Stage 1 Hint Note (when unlocked or segment solved) */}
          {(segment.stage1HintUsed || isLocked) && (
            <div
              className={`mt-2.5 sm:mt-3.5 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border text-xs leading-relaxed ${
                darkMode
                  ? 'bg-[#260A3F] border-[#D4A437]/35 text-[#F2DFAD]'
                  : 'bg-[#FDF7E3] border-[#D4A437]/60 text-[#4A2506]'
              }`}
            >
              <span
                className={`font-bold ${darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'}`}
              >
                Wordplay Note:{' '}
              </span>
              {segment.clue.hintNote}
            </div>
          )}

          {/* Interactive Letter Slots */}
          <div
            onClick={handleFocusMobileInput}
            className={`mt-3.5 sm:mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 sm:gap-x-4 gap-y-2 ${
              !isLocked ? 'cursor-text' : ''
            } ${feedbackState === 'wrong' ? 'gt-animate-shake' : ''}`}
            aria-label="Answer letter slots"
          >
            {wordGroups.map((letters, wIdx) => (
              <div
                key={wIdx}
                className={`flex items-center ${ultraCompactSlots ? 'gap-1' : 'gap-1 sm:gap-1.5'}`}
              >
                {letters.map(({ char, idx }) => {
                  const isHinted = segment.revealedIndices.includes(idx);
                  const typedChar = cleanGuess[idx] ?? '';
                  const isActiveCursor = !isLocked && idx === cleanGuess.length;

                  const displayChar = isLocked
                    ? char
                    : typedChar
                      ? typedChar
                      : isHinted
                        ? char
                        : '';

                  const isShowingGhostHint = !isLocked && !typedChar && isHinted;

                  const slotColors = isLocked
                    ? segment.status === 'solved'
                      ? darkMode
                        ? 'bg-[#FAF5EA] text-[#220636] border-[#F6C915]'
                        : 'bg-[#2B0938] text-[#F6C915] border-[#D4A437]'
                      : darkMode
                        ? 'bg-[#C4B7CE] text-[#1D0B29] border-[#9683A6]'
                        : 'bg-[#D9CEE2] text-[#2B0938] border-[#9D87B0]'
                    : feedbackState === 'wrong'
                      ? darkMode
                        ? 'bg-[#3B1020] text-[#FFD1D9] border-[#F43F5E]'
                        : 'bg-rose-100 text-rose-900 border-rose-500'
                      : isActiveCursor
                        ? darkMode
                          ? 'bg-[#361157] text-[#FAF5EA] border-[#F6C915]'
                          : 'bg-[#FEF3C7] text-[#2B0938] border-[#D4A437]'
                        : typedChar
                          ? darkMode
                            ? 'bg-[#2B0B46] text-[#FAF5EA] border-[#9B62CC]'
                            : 'bg-[#EFE4FA] text-[#2B0938] border-[#7E3FB3]'
                          : isShowingGhostHint
                            ? darkMode
                              ? 'bg-[#382510] text-[#FFE47A] border-[#F6C915]/60'
                              : 'bg-[#FEF9C3] text-[#9A6B00] border-[#D4A437]'
                            : darkMode
                              ? 'bg-[#200736] text-[#9F87B8] border-[#441E68]'
                              : 'bg-[#F8F3FC] text-[#8E6FA6] border-[#D1BCE6]';

                  return (
                    <div
                      key={idx}
                      className={`${slotSizeClass} rounded-md flex items-center justify-center gt-font-mono-num font-bold border transition-colors ${slotColors}`}
                    >
                      {displayChar}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Explicit Status Message */}
          <div className="mt-3 min-h-[22px] flex items-center justify-center lg:justify-between text-center lg:text-left text-xs">
            {isLocked ? (
              <span
                className={`flex items-center gap-1.5 font-semibold ${
                  darkMode ? 'text-emerald-300' : 'text-emerald-700'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {segment.status === 'solved'
                  ? `Segment integrated · +${segment.pointsAwarded} pts`
                  : 'Segment revealed and integrated'}
              </span>
            ) : feedbackState === 'wrong' ? (
              <span
                className={`font-semibold ${darkMode ? 'text-rose-300' : 'text-rose-700'}`}
              >
                Not a match — check letter count {enumeration} and try again
              </span>
            ) : lastPointsEarned > 0 && feedbackState === 'solved' ? (
              <span
                className={`font-semibold ${
                  darkMode ? 'text-emerald-300' : 'text-emerald-700'
                }`}
              >
                Segment locked in · +{lastPointsEarned} pts
              </span>
            ) : (
              <span className={darkMode ? 'text-[#A28AB9]' : 'text-[#73528A]'}>
                <span className="lg:hidden">Tap answer box below to type · Go to integrate</span>
                <span className="hidden lg:inline">
                  Type directly or tap keys below · Enter to integrate
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Mobile Input + Progressive Hints + Desktop QWERTY Keyboard */}
        <div className="space-y-2.5 sm:space-y-3.5">
          {!isLocked && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitGuess();
              }}
              className="lg:hidden space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={mobileInputRef}
                  type="text"
                  inputMode="text"
                  enterKeyHint="done"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-label="Type your answer"
                  placeholder={`Type ${totalLetters} letters…`}
                  value={formattedMobileValue}
                  onChange={(e) => {
                    const nextClean = normalizeAnswer(e.target.value).slice(0, totalLetters);
                    onChangeGuess(nextClean);
                  }}
                  className={`flex-1 min-w-0 h-11 px-3.5 rounded-lg text-base text-center gt-font-mono-num tracking-wider uppercase border focus:outline-none ${
                    darkMode
                      ? 'bg-[#24083C] text-[#FAF5EA] placeholder-[#8E73A8] border-[#D4A437]/40 focus:border-[#F6C915]'
                      : 'bg-white text-[#2B0938] placeholder-[#9B7FB3] border-[#D4A437]/60 focus:border-[#4A1259]'
                  }`}
                />
                {cleanGuess.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeGuess('');
                      mobileInputRef.current?.focus();
                    }}
                    aria-label="Clear typed letters"
                    className={`px-3 h-11 rounded-lg active:scale-95 text-xs font-semibold border shrink-0 cursor-pointer ${
                      darkMode
                        ? 'bg-[#2B0B47] text-[#DFD1EE] border-[#51257A]'
                        : 'bg-[#F3EBF9] text-[#4A1259] border-[#D1BCE6]'
                    }`}
                  >
                    Clear
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={cleanGuess.length < totalLetters}
                className="w-full h-11 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] active:scale-[0.99] text-[#1D062E] text-sm font-extrabold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shadow-sm"
              >
                Integrate Segment
              </button>
            </form>
          )}

          {/* 3-Step Progressive Hint Row */}
          {!isLocked ? (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onUseClueNote}
                disabled={segment.stage1HintUsed}
                className={`px-2 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  darkMode
                    ? 'bg-[#260A3F] hover:bg-[#350F57] text-[#FFE47A] border-[#D4A437]/30'
                    : 'bg-[#F7F0FC] hover:bg-[#ECE0F8] text-[#4A1259] border-[#D4A437]/50'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#D4A437]" />
                <span>Clue Note</span>
              </button>

              <button
                type="button"
                onClick={onUseLetterHint}
                disabled={segment.revealedIndices.length >= totalLetters}
                className={`px-2 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  darkMode
                    ? 'bg-[#260A3F] hover:bg-[#350F57] text-[#FFE47A] border-[#D4A437]/30'
                    : 'bg-[#F7F0FC] hover:bg-[#ECE0F8] text-[#4A1259] border-[#D4A437]/50'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0 text-[#D4A437]" />
                <span>
                  <span className="hidden sm:inline">Reveal </span>Letter
                </span>
              </button>

              <button
                type="button"
                onClick={onRevealAnswer}
                className={`px-2 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  darkMode
                    ? 'bg-[#260A3F] hover:bg-[#3D1635] text-[#F1D2C4] border-[#D4A437]/25'
                    : 'bg-[#FBF3F0] hover:bg-[#F5E3DC] text-[#7A3520] border-[#D4A437]/40'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>Show Word</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onNextSegment}
              className="w-full py-2.5 sm:py-3 px-4 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            >
              Next Unsolved Segment
            </button>
          )}

          {/* Tactile On-Screen Keyboard (Desktop) */}
          <div className="hidden lg:block space-y-1.5 pt-0.5">
            {KEYBOARD_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex items-center justify-center gap-1">
                {row.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleKeyPress(letter)}
                    className={`flex-1 min-w-0 h-10 rounded-md active:scale-95 text-xs font-bold border transition-transform cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      darkMode
                        ? 'bg-[#2B0B47] hover:bg-[#3D1263] text-[#FAF5EA] border-[#51257A]'
                        : 'bg-[#F3EBF9] hover:bg-[#E5D4F5] text-[#2B0938] border-[#C9B0E3]'
                    }`}
                  >
                    {letter}
                  </button>
                ))}
                {rowIdx === 2 && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={handleBackspace}
                    aria-label="Backspace"
                    className={`px-3 h-10 rounded-md active:scale-95 border flex items-center justify-center transition-transform cursor-pointer disabled:opacity-40 shrink-0 ${
                      darkMode
                        ? 'bg-[#361057] hover:bg-[#491873] text-[#FFE47A] border-[#653194]'
                        : 'bg-[#E9D8F7] hover:bg-[#DCC3F2] text-[#3B0F54] border-[#BDA0DB]'
                    }`}
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}

            {/* Primary Submit Action (Desktop) */}
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                disabled={isLocked || cleanGuess.length === 0}
                onClick={() => onChangeGuess('')}
                className={`px-4 h-11 rounded-lg text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  darkMode
                    ? 'bg-[#290B44] hover:bg-[#38105C] text-[#DFD1EE] border-[#4E2375]'
                    : 'bg-[#F4ECFA] hover:bg-[#E8D8F7] text-[#4A1259] border-[#D1BCE6]'
                }`}
              >
                Clear
              </button>
              <button
                type="button"
                disabled={isLocked || cleanGuess.length < totalLetters}
                onClick={onSubmitGuess}
                className="flex-1 h-11 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] active:scale-[0.99] text-[#1D062E] text-sm font-extrabold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shadow-sm"
              >
                Integrate Segment
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
