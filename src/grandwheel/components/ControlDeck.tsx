import React from 'react';
import { RotateCw, Sparkles, CheckCircle2, X } from 'lucide-react';
import { CONSONANTS, VOWELS } from '../data/puzzles';
import { VOWEL_COST } from '../data/wheelConfig';

export type TurnPhase =
  | 'CHOOSE_ACTION'
  | 'SPINNING'
  | 'PICK_CONSONANT'
  | 'PICK_VOWEL'
  | 'REVEALING'
  | 'FREE_SPIN_PROMPT'
  | 'ROUND_WON'
  | 'SOLO_GAME_OVER';

interface ActionButtonsProps {
  phase: TurnPhase;
  canSpin: boolean;
  canBuyVowel: boolean;
  canSolve: boolean;
  hasRemainingConsonants: boolean;
  hasRemainingVowels: boolean;
  playerRoundBank: number;
  darkMode: boolean;
  onSpin: () => void;
  onBuyVowel: () => void;
  onCancelVowel: () => void;
  onSolve: () => void;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  phase,
  canSpin,
  canBuyVowel,
  canSolve,
  hasRemainingConsonants,
  hasRemainingVowels,
  playerRoundBank,
  darkMode,
  onSpin,
  onBuyVowel,
  onCancelVowel,
  onSolve,
}) => {
  const vowelTitle = !hasRemainingVowels
    ? 'All vowels have been revealed'
    : playerRoundBank < VOWEL_COST
    ? `Need £${VOWEL_COST} in round bank to buy a vowel`
    : `Buy a vowel for £${VOWEL_COST}`;

  const spinTitle = !hasRemainingConsonants
    ? 'All consonants have been revealed — buy a vowel or solve!'
    : 'Spin the wheel (Spacebar)';

  const disabledClass = darkMode
    ? 'bg-[#220838] text-[#7D6396] border border-[#3E1B5C] cursor-not-allowed'
    : 'bg-[#EDE3F5] text-[#9A81B0] border border-[#D9C6EC] cursor-not-allowed';

  return (
    <div className="w-full grid grid-cols-3 gap-2">
      <button
        type="button"
        onClick={onSpin}
        disabled={!canSpin}
        title={spinTitle}
        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg font-extrabold text-sm transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] ${
          canSpin
            ? 'bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] shadow-[0_4px_16px_rgba(246,201,21,0.35)] hover:brightness-105 active:scale-[0.98] cursor-pointer'
            : disabledClass
        }`}
      >
        <RotateCw className={`w-4 h-4 shrink-0 ${phase === 'SPINNING' ? 'animate-spin' : ''}`} />
        <span className="truncate">Spin Wheel</span>
      </button>

      {phase === 'PICK_VOWEL' ? (
        <button
          type="button"
          onClick={onCancelVowel}
          className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg font-bold text-sm transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
            darkMode
              ? 'bg-[#123A36] text-[#A7F3D0] border border-[#10B981]/70 hover:bg-[#164A44]'
              : 'bg-[#ECFDF5] text-[#065F46] border border-[#10B981] hover:bg-[#D1FAE5]'
          }`}
        >
          <X className="w-4 h-4 shrink-0" />
          <span className="truncate">Cancel Vowel</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onBuyVowel}
          disabled={!canBuyVowel}
          title={vowelTitle}
          className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg font-bold text-sm transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
            canBuyVowel
              ? darkMode
                ? 'bg-[#123532] text-[#6EE7B7] border border-[#10B981]/65 hover:bg-[#174642] active:scale-[0.98] cursor-pointer'
                : 'bg-[#ECFDF5] text-[#047857] border border-[#10B981]/70 hover:bg-[#D1FAE5] active:scale-[0.98] cursor-pointer'
              : disabledClass
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="truncate">Vowel (£{VOWEL_COST})</span>
        </button>
      )}

      <button
        type="button"
        onClick={onSolve}
        disabled={!canSolve}
        className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg font-bold text-sm transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] ${
          canSolve
            ? darkMode
              ? 'bg-[#340A54] text-[#FAF7FF] border border-[#D4A437]/65 hover:bg-[#46116E] active:scale-[0.98] cursor-pointer'
              : 'bg-[#2B0938] text-[#FAF7FF] border border-[#D4A437] hover:bg-[#3E0F54] active:scale-[0.98] cursor-pointer'
            : disabledClass
        }`}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#F6C915]" />
        <span className="truncate">Solve Puzzle</span>
      </button>
    </div>
  );
};

interface LetterKeyboardProps {
  phase: TurnPhase;
  guessedLetters: Set<string>;
  onSelectLetter: (letter: string) => void;
  activeWedgeValue: number | null;
  darkMode: boolean;
}

export const LetterKeyboard: React.FC<LetterKeyboardProps> = ({
  phase,
  guessedLetters,
  onSelectLetter,
  activeWedgeValue,
  darkMode,
}) => {
  const consonantsActive = phase === 'PICK_CONSONANT';
  const vowelsActive = phase === 'PICK_VOWEL';

  return (
    <div
      className={`w-full rounded-xl border p-3 sm:p-3.5 transition-colors ${
        darkMode
          ? 'bg-[#1A052B]/95 border-[#4B216E] shadow-[0_10px_28px_rgba(10,1,20,0.45)]'
          : 'bg-white/95 border-[#D9C6EC] shadow-[0_6px_20px_rgba(43,9,56,0.08)]'
      }`}
    >
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Consonants Block */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span
              className={`text-xs font-bold tracking-wide ${
                consonantsActive
                  ? darkMode
                    ? 'text-[#F6C915]'
                    : 'text-[#9A6700]'
                  : darkMode
                    ? 'text-[#C6B4D9]'
                    : 'text-[#5E3A73]'
              }`}
            >
              Consonants
              {consonantsActive && activeWedgeValue
                ? ` · £${activeWedgeValue.toLocaleString('en-GB')} each`
                : ''}
            </span>
            {consonantsActive && (
              <span
                className={`text-[11px] font-bold ${
                  darkMode ? 'text-[#FFE47A]' : 'text-[#9A6700]'
                }`}
              >
                Pick a letter
              </span>
            )}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {CONSONANTS.map((letter) => {
              const isGuessed = guessedLetters.has(letter);
              const isEnabled = consonantsActive && !isGuessed;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => onSelectLetter(letter)}
                  aria-label={`Guess consonant ${letter}${isGuessed ? ' (already guessed)' : ''}`}
                  className={`font-gw-display h-9 sm:h-10 rounded-md font-bold text-sm sm:text-base transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] ${
                    isGuessed
                      ? darkMode
                        ? 'bg-[#12031F] text-[#513469] border border-[#2B1042] line-through cursor-not-allowed'
                        : 'bg-[#F3ECF9] text-[#B8A1CC] border border-[#E5D8F2] line-through cursor-not-allowed'
                      : isEnabled
                        ? darkMode
                          ? 'bg-gradient-to-b from-[#4B1478] to-[#2F0A4F] text-white border border-[#F6C915]/80 shadow-[0_2px_10px_rgba(246,201,21,0.22)] hover:from-[#5D1A94] hover:to-[#3E0D68] hover:border-[#FFE47A] active:scale-95 cursor-pointer'
                          : 'bg-gradient-to-b from-[#3E0F5E] to-[#26073D] text-[#FFE47A] border border-[#D4A437] shadow-[0_2px_8px_rgba(43,9,56,0.2)] hover:brightness-110 active:scale-95 cursor-pointer'
                        : darkMode
                          ? 'bg-[#25093D] text-[#9E84B8] border border-[#3E1B5C] cursor-default'
                          : 'bg-[#F8F3FC] text-[#6B4882] border border-[#DFCFEF] cursor-default'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline Divider */}
        <div
          className={`hidden sm:block w-px self-stretch ${
            darkMode ? 'bg-[#4B216E]' : 'bg-[#E5D8F2]'
          }`}
        />
        <div
          className={`sm:hidden h-px w-full ${
            darkMode ? 'bg-[#4B216E]' : 'bg-[#E5D8F2]'
          }`}
        />

        {/* Vowels Block */}
        <div className="sm:w-[136px] shrink-0 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span
              className={`text-xs font-bold tracking-wide ${
                vowelsActive
                  ? darkMode
                    ? 'text-[#34D399]'
                    : 'text-[#047857]'
                  : darkMode
                    ? 'text-[#C6B4D9]'
                    : 'text-[#5E3A73]'
              }`}
            >
              Vowels · £{VOWEL_COST}
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-2 gap-1.5 flex-1">
            {VOWELS.map((letter) => {
              const isGuessed = guessedLetters.has(letter);
              const isEnabled = vowelsActive && !isGuessed;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => onSelectLetter(letter)}
                  aria-label={`Buy vowel ${letter}${isGuessed ? ' (already guessed)' : ''}`}
                  className={`font-gw-display h-9 sm:h-10 rounded-md font-bold text-sm sm:text-base transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
                    isGuessed
                      ? darkMode
                        ? 'bg-[#12031F] text-[#513469] border border-[#2B1042] line-through cursor-not-allowed'
                        : 'bg-[#F3ECF9] text-[#B8A1CC] border border-[#E5D8F2] line-through cursor-not-allowed'
                      : isEnabled
                        ? 'bg-gradient-to-b from-[#059669] to-[#047857] text-white border border-[#34D399] shadow-[0_2px_10px_rgba(16,185,129,0.3)] hover:brightness-110 active:scale-95 cursor-pointer'
                        : darkMode
                          ? 'bg-[#16292B] text-[#6B9F96] border border-[#224447] cursor-default'
                          : 'bg-[#F0FAF6] text-[#4C8276] border border-[#C6E8DC] cursor-default'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
