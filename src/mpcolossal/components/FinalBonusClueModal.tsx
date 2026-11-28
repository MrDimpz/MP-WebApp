import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';

interface FinalBonusClueModalProps {
  isOpen: boolean;
  onSolved: () => void;
}

const TARGET_ANSWER = 'CAKE';

export const FinalBonusClueModal: React.FC<FinalBonusClueModalProps> = ({
  isOpen,
  onSolved,
}) => {
  const [letters, setLetters] = useState<string[]>(['', '', '', '']);
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [isWrong, setIsWrong] = useState<boolean>(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const solvedFiredRef = useRef<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setLetters(['', '', '', '']);
      setIsSolved(false);
      setIsWrong(false);
      solvedFiredRef.current = false;
      const focusTimer = window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 60);
      return () => window.clearTimeout(focusTimer);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const evaluateLetters = (next: string[]) => {
    const joined = next.join('').toUpperCase();
    if (joined.length === TARGET_ANSWER.length && next.every((ch) => ch.length === 1)) {
      if (joined === TARGET_ANSWER) {
        setIsWrong(false);
        setIsSolved(true);
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onSolved();
        }
      } else {
        setIsWrong(true);
      }
    } else {
      setIsWrong(false);
    }
  };

  const handleChange = (index: number, rawValue: string) => {
    if (isSolved) return;
    const cleaned = rawValue.replace(/[^a-zA-Z]/g, '').toUpperCase();
    if (!cleaned) {
      const next = [...letters];
      next[index] = '';
      setLetters(next);
      setIsWrong(false);
      return;
    }

    const next = [...letters];
    // Support pasting or fast typing multiple letters into a single cell
    for (let offset = 0; offset < cleaned.length && index + offset < TARGET_ANSWER.length; offset++) {
      next[index + offset] = cleaned[offset];
    }
    setLetters(next);
    evaluateLetters(next);

    const nextFocus = Math.min(TARGET_ANSWER.length - 1, index + cleaned.length);
    if (next[nextFocus] === '' || index + cleaned.length < TARGET_ANSWER.length) {
      inputRefs.current[nextFocus]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isSolved) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...letters];
      if (next[index]) {
        next[index] = '';
        setLetters(next);
        setIsWrong(false);
      } else if (index > 0) {
        next[index - 1] = '';
        setLetters(next);
        setIsWrong(false);
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (e.key === 'ArrowRight' && index < TARGET_ANSWER.length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      evaluateLetters(letters);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (isSolved) return;
    const pasted = e.clipboardData.getData('text').replace(/[^a-zA-Z]/g, '').toUpperCase();
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', ''];
    for (let i = 0; i < TARGET_ANSWER.length && i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setLetters(next);
    evaluateLetters(next);
    const focusIdx = Math.min(TARGET_ANSWER.length - 1, pasted.length);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Final Bonus Clue"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#12031D]/80 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-md rounded-3xl border-2 border-[#D4A437] bg-white dark:bg-[#1c0729] text-[#2B0938] dark:text-[#F5F3F7] shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-200">
        {/* Header Bar */}
        <div className="px-6 py-4 bg-[#2B0938] text-[#F6C915] border-b border-[#D4A437]/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold tracking-tight text-sm">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Final Reward Clue</span>
          </div>
          <span className="font-mono-tabular text-xs font-bold text-amber-200">4 LETTERS</span>
        </div>

        <div className="p-6 sm:p-8 flex flex-col items-center text-center space-y-6">
          {/* Clue Text */}
          <div className="space-y-2">
            <p className="text-lg sm:text-xl font-bold leading-snug text-[#2B0938] dark:text-white [text-wrap:balance]">
              &ldquo;Congratulations on finishing the Grid, A slice of this is your reward&rdquo;
            </p>
            <p className="text-xs font-mono-tabular text-slate-500 dark:text-purple-300">
              1 ACROSS · (4)
            </p>
          </div>

          {/* 4-Letter Crossword Input Tiles */}
          <div className="flex items-center justify-center gap-2.5 sm:gap-3">
            {letters.map((letter, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={1}
                value={letter}
                disabled={isSolved}
                aria-label={`Letter ${idx + 1} of 4`}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onPaste={handlePaste}
                className={`w-14 h-14 sm:w-16 sm:h-16 text-center text-2xl sm:text-3xl font-black uppercase rounded-xl border-2 transition-all outline-none ${
                  isSolved
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 scale-105'
                    : isWrong
                      ? 'bg-rose-500/10 border-rose-500 text-rose-700 dark:text-rose-300'
                      : 'bg-purple-50 dark:bg-[#2a0c3f] border-purple-300 dark:border-purple-700 text-[#2B0938] dark:text-white focus:border-[#F6C915] focus:ring-2 focus:ring-[#F6C915]/40'
                }`}
              />
            ))}
          </div>

          {/* Status Feedback */}
          <div className="min-h-[28px] flex items-center justify-center">
            {isSolved ? (
              <div className="inline-flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Correct! Preparing your reward...</span>
              </div>
            ) : isWrong ? (
              <p className="text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400">
                Not quite — backspace and try a 4-letter celebratory treat!
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-purple-300">
                Type your 4-letter answer to claim your reward
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
