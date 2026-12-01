import React from 'react';
import { BoardCell } from '../data/puzzles';

interface PuzzleBoardProps {
  grid: BoardCell[][];
  category: string;
  revealedPositions: Set<string>;
  highlightedPositions: Set<string>;
  compact?: boolean;
  darkMode?: boolean;
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  grid,
  category,
  revealedPositions,
  highlightedPositions,
  compact = false,
  darkMode = true,
}) => {
  return (
    <div className="w-full flex flex-col items-center">
      {/* Main Missing Piece Studio Frame */}
      <div
        className={`w-full rounded-xl p-[3px] gw-gold-bezel ${
          darkMode
            ? 'shadow-[0_14px_40px_rgba(10,1,20,0.68)]'
            : 'shadow-[0_12px_32px_rgba(43,9,56,0.22)]'
        }`}
      >
        <div
          className={`w-full rounded-[9px] bg-[#140322] border border-[#5B2C82]/60 board-inset-shadow ${
            compact ? 'p-1.5 sm:p-2' : 'p-2 sm:p-3 lg:p-3.5'
          }`}
        >
          <div className="grid grid-rows-4 gap-1 sm:gap-1.5">
            {grid.map((row, rowIdx) => (
              <div key={rowIdx} className="grid grid-cols-14 gap-1 sm:gap-1.5">
                {row.map((cell, colIdx) => {
                  const key = `${rowIdx}-${colIdx}`;

                  if (cell.isCorner) {
                    return (
                      <div
                        key={key}
                        aria-hidden="true"
                        className="aspect-[3/4] rounded-[4px] bg-[#1C0630] border border-[#3B0E63]/70 shadow-inner"
                      />
                    );
                  }

                  // Unused royal amethyst studio board tile
                  if (!cell.char) {
                    return (
                      <div
                        key={key}
                        aria-hidden="true"
                        className="aspect-[3/4] rounded-[4px] bg-gradient-to-b from-[#451370] to-[#290845] border border-[#6E2FA3]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_-2px_4px_rgba(12,1,24,0.55)]"
                      />
                    );
                  }

                  const isRevealed =
                    cell.isAutoRevealed || revealedPositions.has(key);
                  const isHighlighted = highlightedPositions.has(key);

                  return (
                    <div
                      key={key}
                      className="aspect-[3/4] tile-perspective"
                    >
                      <div
                        className={`tile-inner ${isRevealed ? 'is-flipped' : ''}`}
                      >
                        {/* Front face: Crisp ivory tile awaiting reveal */}
                        <div
                          className={`tile-face rounded-[4px] border border-[#D9C6EC] shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(29,8,48,0.18)] ${
                            isHighlighted
                              ? 'tile-highlight bg-[#F6C915]'
                              : 'bg-gradient-to-b from-[#FFFDF7] to-[#EFE8F6]'
                          }`}
                        />

                        {/* Back face: Revealed bold Missing Piece letter */}
                        <div className="tile-face tile-back rounded-[4px] bg-gradient-to-b from-[#FFFFFF] to-[#F7F1FC] border border-[#F6C915]/85 shadow-[inset_0_1px_2px_rgba(255,255,255,1),0_0_8px_rgba(246,201,21,0.3)] flex items-center justify-center select-none">
                          <span
                            className={`font-gw-display font-bold leading-none text-[#1D0830] ${
                              compact
                                ? 'text-xs sm:text-sm'
                                : 'text-sm sm:text-xl md:text-2xl lg:text-[1.65rem]'
                            }`}
                          >
                            {cell.char}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Banner directly below board */}
      {!compact && (
        <div className="relative -mt-1 z-10 w-[84%] sm:w-[70%] max-w-md">
          <div
            className={`rounded-b-lg p-[2px] pt-0 gw-gold-bezel ${
              darkMode
                ? 'shadow-[0_8px_22px_rgba(10,1,20,0.55)]'
                : 'shadow-[0_8px_20px_rgba(43,9,56,0.2)]'
            }`}
          >
            <div className="rounded-b-[6px] bg-gradient-to-b from-[#340A54] to-[#1B052C] px-5 py-1.5 sm:py-2 text-center border-t border-[#F6C915]/35">
              <div className="font-gw-display text-sm sm:text-base lg:text-lg font-bold tracking-[0.14em] uppercase text-[#FFE47A] truncate">
                {category}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
