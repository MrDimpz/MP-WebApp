import React from 'react';
import { BoardCell } from '../data/puzzles';

interface PuzzleBoardProps {
  grid: BoardCell[][];
  category: string;
  revealedPositions: Set<string>;
  highlightedPositions: Set<string>;
  puzzleKey?: string | number;
  compact?: boolean;
  showCategoryBanner?: boolean;
  large?: boolean;
  darkMode?: boolean;
  darkTiles?: boolean;
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  grid,
  category,
  revealedPositions,
  highlightedPositions,
  puzzleKey,
  compact = false,
  showCategoryBanner,
  large = false,
  darkMode = true,
  darkTiles = false,
}) => {
  const renderCategory = showCategoryBanner ?? !compact;
  const tileAspect = compact
    ? 'aspect-[3/3.6]'
    : large
    ? 'aspect-[3/4.1]'
    : 'aspect-[3/4]';

  // Unique signature per puzzle/round so React mounts fresh unflipped tiles
  // instead of reusing rotated DOM nodes from the previous solved round.
  const gridSignature = grid
    .map((row) => row.map((c) => (c.isCorner ? '#' : c.char || '_')).join(''))
    .join('|');
  const boardKey =
    puzzleKey !== undefined ? `${puzzleKey}::${gridSignature}` : gridSignature;

  return (
    <div className="w-full flex flex-col items-center">
      {/* Main Missing Piece Studio Frame */}
      <div
        className={`w-full rounded-xl ${
          darkTiles
            ? 'p-[2px] bg-gradient-to-b from-[#5F2E8A]/80 via-[#3C175C]/80 to-[#5F2E8A]/70 shadow-[0_10px_30px_rgba(8,1,18,0.7)]'
            : `p-[2.5px] sm:p-[3px] gw-gold-bezel ${
                darkMode
                  ? 'shadow-[0_14px_40px_rgba(10,1,20,0.68)]'
                  : 'shadow-[0_12px_32px_rgba(43,9,56,0.22)]'
              }`
        }`}
      >
        <div
          className={`w-full rounded-[10px] bg-[#140322] border border-[#5B2C82]/60 board-inset-shadow ${
            compact
              ? 'p-1 sm:p-1.5'
              : large
              ? 'p-1.5 sm:p-2.5 lg:p-3'
              : 'p-2 sm:p-3 lg:p-3.5'
          }`}
        >
          <div
            key={boardKey}
            className={`grid grid-rows-4 ${
              compact ? 'gap-[2px] sm:gap-1' : 'gap-1 sm:gap-1.5'
            }`}
          >
            {grid.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className={`grid grid-cols-14 ${
                  compact ? 'gap-[2px] sm:gap-1' : 'gap-1 sm:gap-1.5'
                }`}
              >
                {row.map((cell, colIdx) => {
                  const key = `${rowIdx}-${colIdx}`;

                  if (cell.isCorner) {
                    return (
                      <div
                        key={key}
                        aria-hidden="true"
                        className={`${tileAspect} rounded-[3px] sm:rounded-[4px] ${
                          darkTiles
                            ? 'bg-[#1D0632] border border-[#46166F]/60'
                            : 'bg-[#1C0630] border border-[#3B0E63]/70'
                        } shadow-inner`}
                      />
                    );
                  }

                  // Unused royal amethyst studio board tile
                  if (!cell.char) {
                    return (
                      <div
                        key={key}
                        aria-hidden="true"
                        className={`${tileAspect} rounded-[3px] sm:rounded-[4px] ${
                          darkTiles
                            ? 'bg-gradient-to-b from-[#2A0A4A] to-[#1D0634] border border-[#51207D]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                            : 'bg-gradient-to-b from-[#451370] to-[#290845] border border-[#6E2FA3]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_-2px_4px_rgba(12,1,24,0.55)]'
                        }`}
                      />
                    );
                  }

                  const isRevealed =
                    cell.isAutoRevealed || revealedPositions.has(key);
                  const isHighlighted = highlightedPositions.has(key);

                  return (
                    <div
                      key={key}
                      className={`${tileAspect} tile-perspective`}
                    >
                      <div
                        className={`tile-inner ${isRevealed ? 'is-flipped' : ''}`}
                      >
                        {/* Front face: Tile awaiting reveal */}
                        <div
                          className={`tile-face rounded-[3px] sm:rounded-[4px] ${
                            darkTiles
                              ? isHighlighted
                                ? 'tile-highlight bg-[#F6C915] border border-[#FFE47A]'
                                : 'bg-gradient-to-b from-[#2A2633] to-[#1B1823] border border-[#4E475E]/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),inset_0_-2px_4px_rgba(0,0,0,0.55)]'
                              : `border border-[#D9C6EC] shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(29,8,48,0.18)] ${
                                  isHighlighted
                                    ? 'tile-highlight bg-[#F6C915]'
                                    : 'bg-gradient-to-b from-[#FFFDF7] to-[#EFE8F6]'
                                }`
                          }`}
                        />

                        {/* Back face: Revealed bold Missing Piece letter */}
                        <div
                          className={`tile-face tile-back rounded-[3px] sm:rounded-[4px] flex items-center justify-center select-none ${
                            darkTiles
                              ? 'bg-gradient-to-b from-[#231F2B] to-[#14111A] border border-[#F6C915]/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_0_8px_rgba(246,201,21,0.28)]'
                              : 'bg-gradient-to-b from-[#FFFFFF] to-[#F7F1FC] border border-[#F6C915]/85 shadow-[inset_0_1px_2px_rgba(255,255,255,1),0_0_8px_rgba(246,201,21,0.3)]'
                          }`}
                        >
                          <span
                            className={`font-gw-display font-bold leading-none ${
                              darkTiles ? 'text-white' : 'text-[#1D0830]'
                            } ${
                              compact
                                ? 'text-[13px] sm:text-base font-extrabold'
                                : large
                                ? 'text-base sm:text-2xl md:text-[1.85rem] lg:text-[2.2rem] font-extrabold'
                                : 'text-sm sm:text-xl md:text-2xl lg:text-[1.65rem]'
                            }`}
                          >
                            {isRevealed ? cell.char : ''}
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
      {renderCategory && (
        <div
          className={`relative -mt-1 z-10 ${
            compact ? 'w-[78%] max-w-xs' : 'w-[84%] sm:w-[70%] max-w-md'
          }`}
        >
          <div
            className={`rounded-b-lg p-[2px] pt-0 gw-gold-bezel ${
              darkMode
                ? 'shadow-[0_8px_22px_rgba(10,1,20,0.55)]'
                : 'shadow-[0_8px_20px_rgba(43,9,56,0.2)]'
            }`}
          >
            <div
              className={`rounded-b-[6px] bg-gradient-to-b from-[#340A54] to-[#1B052C] text-center border-t border-[#F6C915]/35 ${
                compact
                  ? 'px-3 py-0.5'
                  : large
                  ? 'px-5 py-1 sm:py-1.5'
                  : 'px-5 py-1.5 sm:py-2'
              }`}
            >
              <div
                className={`font-gw-display font-bold tracking-[0.14em] uppercase text-[#FFE47A] truncate ${
                  compact ? 'text-[11px] sm:text-xs' : 'text-sm sm:text-base lg:text-lg'
                }`}
              >
                {category}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
