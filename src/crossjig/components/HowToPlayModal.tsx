import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface HowToPlayModalProps {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
}

const DEMO_LEFT = [
  ['G', 'R', 'A'],
  ['E', '#', '#'],
  ['C', 'E', 'L'],
];

const DEMO_MID = [
  ['P', 'P', 'L'],
  ['P', '#', 'A'],
  ['E', 'B', 'R'],
];

const DEMO_RIGHT = [
  ['I', 'N', 'G'],
  ['#', '#', 'H'],
  ['A', 'N', 'T'],
];

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, darkMode, onClose }) => {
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2.5 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
      onClick={onClose}
    >
      <div
        className={`animate-modal-sheet-in flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border-2 shadow-2xl ${
          darkMode
            ? 'border-[#D4A437] bg-[#1E0530] text-[#FAF7FF]'
            : 'border-[#D4A437] bg-[#FFFFFF] text-[#1D0830]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span
            className={`h-1 w-10 rounded-full ${
              darkMode ? 'bg-[#D4A437]/45' : 'bg-[#D9C6EC]'
            }`}
          />
        </div>

        {/* Fixed Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 sm:px-6 sm:pt-5">
          <h2
            id="how-to-play-title"
            className={`font-display text-xl font-extrabold sm:text-2xl ${
              darkMode ? 'text-[#F6C915]' : 'text-[#2B0938]'
            }`}
          >
            How to Play CrossJig
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors active:scale-95 cursor-pointer ${
              darkMode
                ? 'bg-white/5 text-[#D6CBE2] hover:bg-white/15 hover:text-white'
                : 'bg-[#F5EFFA] text-[#5E3A73] hover:bg-[#EADBF6] hover:text-[#1D0830]'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Rules Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-2 sm:px-6 sm:py-3">
          <p
            className={`text-sm leading-relaxed ${
              darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
            }`}
          >
            Reassemble a scrambled crossword from 3×3 square word fragments so that every horizontal
            and vertical line spells a real English word.
          </p>

          {/* Visual Mini Diagram */}
          <div
            className={`mt-4 rounded-xl border p-3.5 sm:p-4 ${
              darkMode
                ? 'border-[#D4A437]/40 bg-[#140322]'
                : 'border-[#D9C6EC] bg-[#F6F0FA]'
            }`}
          >
            <div className="mx-auto grid max-w-[240px] grid-cols-3 gap-2">
              {[DEMO_LEFT, DEMO_MID, DEMO_RIGHT].map((block, bIdx) => (
                <div
                  key={bIdx}
                  className="grid aspect-square grid-cols-3 grid-rows-3 gap-[1px] rounded-[4px] border border-[#D4A437]/60 bg-[#3B1054] overflow-hidden"
                >
                  {block.flat().map((ch, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold ${
                        ch === '#' ? 'bg-[#160424]' : 'bg-[#FAF7F0] text-[#1D0830]'
                      }`}
                    >
                      {ch === '#' ? '' : ch}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <p
              className={`mt-3 text-center text-xs ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              Align seams horizontally and vertically:{' '}
              <strong
                className={`font-mono-tabular ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#2B0938]'
                }`}
              >
                GRAPPLING
              </strong>{' '}
              ·{' '}
              <strong
                className={`font-mono-tabular ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#2B0938]'
                }`}
              >
                CELEBRANT
              </strong>
            </p>
          </div>

          <ol
            className={`mt-4 space-y-2.5 text-sm ${
              darkMode ? 'text-[#E7DDF2]' : 'text-[#2B0938]'
            }`}
          >
            <li>
              <strong className={darkMode ? 'font-bold text-[#F6C915]' : 'font-bold text-[#1D0830]'}>
                1. Drag or tap to swap.
              </strong>{' '}
              Touch and drag any 3×3 fragment onto another slot to swap positions, or tap two tiles in
              sequence.
            </li>
            <li>
              <strong className={darkMode ? 'font-bold text-[#F6C915]' : 'font-bold text-[#1D0830]'}>
                2. Watch black-square patterns.
              </strong>{' '}
              Black squares and interlocking letters narrow down where each fragment fits.
            </li>
            <li>
              <strong className={darkMode ? 'font-bold text-[#F6C915]' : 'font-bold text-[#1D0830]'}>
                3. Pin, Check, or use a Hint.
              </strong>{' '}
              Pin tiles you are confident about, use Check for a brief placement check, or turn on
              Auto-lock for a relaxed session.
            </li>
            <li>
              <strong className={darkMode ? 'font-bold text-[#F6C915]' : 'font-bold text-[#1D0830]'}>
                4. 1-Year Daily Archive.
              </strong>{' '}
              Open the Archive calendar anytime to play or revisit any daily 3×5 crossword jigsaw
              from the trailing 365 days.
            </li>
          </ol>
        </div>

        {/* Pinned Bottom Button */}
        <div
          className={`shrink-0 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-6 ${
            darkMode
              ? 'border-[#D4A437]/25 bg-[#190429]'
              : 'border-[#EDE3F5] bg-[#FCF9FF]'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full rounded-xl bg-[#F6C915] px-4 py-2.5 text-sm font-extrabold text-[#1D0830] transition-colors hover:bg-[#FFE047] active:scale-[0.98] cursor-pointer"
          >
            Back to Puzzle
          </button>
        </div>
      </div>
    </div>
  );
};
