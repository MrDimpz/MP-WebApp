import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  /** Removes unused blank squares/rows and dynamically expands letter tiles to fill the board */
  expandTiles?: boolean;
  /** Lets the board container stretch vertically (flex-1 h-full) to fill all available stage space */
  fillHeight?: boolean;
}

interface ActiveTrimmedRow {
  cells: Array<BoardCell | null>; // BoardCell = active letter/punct, null = word space
}

/**
 * Extracts all words in reading order from the puzzle grid while preserving
 * each BoardCell's original (row, col) coordinates so reveal/highlight keys match.
 */
function extractOrderedWords(grid: BoardCell[][]): BoardCell[][] {
  const words: BoardCell[][] = [];
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    let current: BoardCell[] = [];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (cell.char) {
        current.push(cell);
      } else if (current.length > 0) {
        words.push(current);
        current = [];
      }
    }
    if (current.length > 0) {
      words.push(current);
    }
  }
  return words;
}

/**
 * Splits `words` across exactly `lineCount` lines using dynamic programming
 * to minimize the widest line length (and secondarily balance line lengths).
 */
function splitWordsIntoLines(
  words: BoardCell[][],
  lineCount: number
): BoardCell[][][] | null {
  const n = words.length;
  if (lineCount < 1 || lineCount > n) return null;

  const lengths = words.map((w) => w.length);
  const lineWidth = (start: number, endExclusive: number): number => {
    let total = 0;
    for (let i = start; i < endExclusive; i++) {
      total += lengths[i];
      if (i > start) total += 1; // single space tile between words
    }
    return total;
  };

  // dpMax[k][i] = minimum possible max-line-width for putting first i words on k lines
  // dpTie[k][i] = tie-breaker (sum of squared widths + small penalty for 1-2 char orphan lines)
  const INF = 1e9;
  const dpMax: number[][] = Array.from({ length: lineCount + 1 }, () =>
    Array(n + 1).fill(INF)
  );
  const dpTie: number[][] = Array.from({ length: lineCount + 1 }, () =>
    Array(n + 1).fill(INF)
  );
  const prevSplit: number[][] = Array.from({ length: lineCount + 1 }, () =>
    Array(n + 1).fill(-1)
  );

  dpMax[0][0] = 0;
  dpTie[0][0] = 0;

  for (let k = 1; k <= lineCount; k++) {
    for (let i = k; i <= n; i++) {
      for (let j = k - 1; j < i; j++) {
        if (dpMax[k - 1][j] >= INF) continue;
        const w = lineWidth(j, i);
        const candMax = Math.max(dpMax[k - 1][j], w);
        const orphanPenalty = i - j === 1 && w <= 2 ? 12 : 0;
        const candTie = dpTie[k - 1][j] + w * w + orphanPenalty;

        if (
          candMax < dpMax[k][i] ||
          (candMax === dpMax[k][i] && candTie < dpTie[k][i])
        ) {
          dpMax[k][i] = candMax;
          dpTie[k][i] = candTie;
          prevSplit[k][i] = j;
        }
      }
    }
  }

  if (dpMax[lineCount][n] >= INF) return null;

  const lines: BoardCell[][][] = Array(lineCount);
  let cur = n;
  for (let k = lineCount; k >= 1; k--) {
    const start = prevSplit[k][cur];
    lines[k - 1] = words.slice(start, cur);
    cur = start;
  }
  return lines;
}

function linesToTrimmedRows(lines: BoardCell[][][]): ActiveTrimmedRow[] {
  return lines.map((lineWords) => {
    const cells: Array<BoardCell | null> = [];
    lineWords.forEach((word, wIdx) => {
      if (wIdx > 0) cells.push(null); // single unused tile as word separator
      for (const cell of word) {
        cells.push(cell);
      }
    });
    return { cells };
  });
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
  expandTiles = false,
  fillHeight = false,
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

  const orderedWords = useMemo(
    () => (expandTiles ? extractOrderedWords(grid) : []),
    [expandTiles, grid]
  );

  // Measure the interior studio frame so expanded tiles fill 100% of available space cleanly
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    if (!expandTiles) return;
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      setStageSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };

    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expandTiles]);

  const expandedBoard = useMemo(() => {
    if (!expandTiles || orderedWords.length === 0) return null;

    const padX = compact ? 16 : 24;
    const padY = compact ? 16 : 24;
    const availW = Math.max(120, (stageSize.width || (compact ? 340 : 760)) - padX);
    const hasMeasuredH = stageSize.height > 60;
    const availH = hasMeasuredH
      ? Math.max(80, stageSize.height - padY)
      : compact
      ? 240
      : 360;

    const gapRatio = 0.085;
    const maxCandidateLines = Math.min(orderedWords.length, 6);

    const evaluateLayout = (rows: ActiveTrimmedRow[]) => {
      const activeRowCount = rows.length;
      const maxActiveCols = Math.max(...rows.map((r) => r.cells.length), 1);

      const estWUnits = maxActiveCols + Math.max(0, maxActiveCols - 1) * gapRatio;
      const estHUnits = activeRowCount + Math.max(0, activeRowCount - 1) * gapRatio;

      const tileWByWidth = availW / estWUnits;
      const tileHByHeight = availH / estHUnits;

      // Keep tiles well-proportioned (between ~1:1.05 and ~1:1.34) while maximizing size
      let tileW = Math.max(16, Math.floor(Math.min(tileWByWidth, tileHByHeight / 1.05)));
      let tileH = Math.max(20, Math.floor(Math.min(tileHByHeight, tileW * 1.34)));

      const gap = Math.max(2, Math.min(7, Math.round(tileW * gapRatio)));

      // Guarantee zero horizontal/vertical overflow for the active letters
      if (maxActiveCols * tileW + Math.max(0, maxActiveCols - 1) * gap > availW) {
        tileW = Math.max(
          15,
          Math.floor((availW - Math.max(0, maxActiveCols - 1) * gap) / maxActiveCols)
        );
        tileH = Math.max(19, Math.min(tileH, Math.floor(tileW * 1.34)));
      }
      if (activeRowCount * tileH + Math.max(0, activeRowCount - 1) * gap > availH) {
        tileH = Math.max(
          19,
          Math.floor((availH - Math.max(0, activeRowCount - 1) * gap) / activeRowCount)
        );
        tileW = Math.max(15, Math.min(tileW, Math.floor(tileH / 0.96)));
      }

      // Slight penalty if a line contains only a tiny 1-2 letter standalone word when unnecessary
      const orphanLines = rows.filter((r) => r.cells.length <= 2).length;
      const score = tileW * tileH * (1 - orphanLines * 0.06);

      return { rows, activeRowCount, maxActiveCols, tileW, tileH, gap, score };
    };

    // Test spreading words across 1..maxCandidateLines lines and pick the largest, best-fitting board
    let best: ReturnType<typeof evaluateLayout> | null = null;
    for (let k = 1; k <= maxCandidateLines; k++) {
      const split = splitWordsIntoLines(orderedWords, k);
      if (!split) continue;
      const rows = linesToTrimmedRows(split);
      const cand = evaluateLayout(rows);
      if (!best || cand.score > best.score * 1.02) {
        best = cand;
      }
    }

    if (!best) return null;

    const { rows: activeRows, activeRowCount, maxActiveCols, tileW, tileH, gap } = best;

    // Fill ALL remaining horizontal & vertical game space with uniform unused Wheel-of-Fortune tiles
    const fitCols = Math.floor((availW + gap) / (tileW + gap));
    const fitRows = Math.floor((availH + gap) / (tileH + gap));
    const totalCols = Math.max(maxActiveCols, fitCols);
    const totalRows = Math.max(activeRowCount, fitRows);

    const topPadRows = Math.floor((totalRows - activeRowCount) / 2);

    type MatrixItem =
      | { kind: 'cell'; cell: BoardCell }
      | { kind: 'unused'; key: string }
      | { kind: 'corner'; key: string };

    const matrix: MatrixItem[][] = [];

    for (let r = 0; r < totalRows; r++) {
      const activeIdx = r - topPadRows;
      const activeRow =
        activeIdx >= 0 && activeIdx < activeRowCount ? activeRows[activeIdx] : null;
      const leftPadCols = activeRow
        ? Math.floor((totalCols - activeRow.cells.length) / 2)
        : 0;

      const rowItems: MatrixItem[] = [];

      for (let c = 0; c < totalCols; c++) {
        const localCol = c - leftPadCols;
        const cell =
          activeRow && localCol >= 0 && localCol < activeRow.cells.length
            ? activeRow.cells[localCol]
            : null;

        if (cell) {
          rowItems.push({ kind: 'cell', cell });
        } else {
          const isOuterCorner =
            totalRows >= 3 &&
            totalCols >= 5 &&
            (r === 0 || r === totalRows - 1) &&
            (c === 0 || c === totalCols - 1);
          rowItems.push(
            isOuterCorner
              ? { kind: 'corner', key: `bg-${r}-${c}` }
              : { kind: 'unused', key: `bg-${r}-${c}` }
          );
        }
      }
      matrix.push(rowItems);
    }

    const fontSize = Math.max(
      14,
      Math.floor(Math.min(tileW * 0.82, tileH * 0.72))
    );
    const radius = Math.max(3, Math.min(9, Math.round(tileW * 0.13)));

    return { matrix, tileW, tileH, gap, fontSize, radius };
  }, [expandTiles, orderedWords, stageSize.width, stageSize.height, compact]);

  const renderActiveTile = (
    cell: BoardCell,
    sizeStyle?: React.CSSProperties,
    fontPx?: number,
    radiusPx?: number
  ) => {
    const key = `${cell.row}-${cell.col}`;
    const isRevealed = cell.isAutoRevealed || revealedPositions.has(key);
    const isHighlighted = highlightedPositions.has(key);
    const radiusStyle = radiusPx ? { borderRadius: `${radiusPx}px` } : undefined;

    return (
      <div
        key={key}
        style={sizeStyle}
        className={`${sizeStyle ? 'shrink-0' : tileAspect} tile-perspective relative z-[1]`}
      >
        <div className={`tile-inner ${isRevealed ? 'is-flipped' : ''}`}>
          {/* Front face: Luminous glowing tile awaiting reveal */}
          <div
            style={radiusStyle}
            className={`tile-face ${radiusPx ? '' : 'rounded-[3px] sm:rounded-[4px]'} ${
              darkTiles
                ? isHighlighted
                  ? 'tile-highlight bg-[#F6C915] border border-[#FFF4C2] gw-tile-glow-dark-revealed'
                  : 'bg-gradient-to-b from-[#4B386B] via-[#34244F] to-[#231738] border border-[#FFE899] gw-tile-glow-dark'
                : `border border-[#FFE899] gw-tile-glow-light ${
                    isHighlighted
                      ? 'tile-highlight bg-[#F6C915]'
                      : 'bg-gradient-to-b from-[#FFFFFF] to-[#F1E8FA]'
                  }`
            }`}
          />

          {/* Back face: Revealed bold Missing Piece letter with radiant glow */}
          <div
            style={radiusStyle}
            className={`tile-face tile-back ${
              radiusPx ? '' : 'rounded-[3px] sm:rounded-[4px]'
            } flex items-center justify-center select-none ${
              darkTiles
                ? 'bg-gradient-to-b from-[#362054] to-[#1E1033] border border-[#FFE47A] gw-tile-glow-dark-revealed'
                : 'bg-gradient-to-b from-[#FFFFFF] to-[#F7F1FC] border border-[#F6C915] gw-tile-glow-light-revealed'
            }`}
          >
            <span
              style={fontPx ? { fontSize: `${fontPx}px` } : undefined}
              className={`font-gw-display font-extrabold leading-none ${
                darkTiles
                  ? 'text-white drop-shadow-[0_0_5px_rgba(255,244,194,0.6)]'
                  : 'text-[#1D0830]'
              } ${
                fontPx
                  ? ''
                  : compact
                  ? 'text-[clamp(11px,3.2vw,16px)] sm:text-base'
                  : large
                  ? 'text-base sm:text-2xl md:text-[1.85rem] lg:text-[2.2rem]'
                  : 'text-sm sm:text-xl md:text-2xl lg:text-[1.65rem]'
              }`}
            >
              {isRevealed ? cell.char : ''}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`w-full flex flex-col items-center ${
        fillHeight ? 'flex-1 min-h-0 h-full' : ''
      }`}
    >
      {/* Main Missing Piece Studio Frame */}
      <div
        className={`w-full rounded-xl ${
          fillHeight ? 'flex-1 min-h-0 flex flex-col' : ''
        } ${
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
          ref={stageRef}
          className={`w-full rounded-[10px] bg-[#0F021B] border border-[#5B2C82]/60 board-inset-shadow ${
            fillHeight ? 'flex-1 min-h-0 flex flex-col justify-center' : ''
          } ${
            compact
              ? 'p-1.5 sm:p-2'
              : large
              ? 'p-1.5 sm:p-2.5 lg:p-3'
              : 'p-2 sm:p-3 lg:p-3.5'
          }`}
        >
          {expandTiles && expandedBoard ? (
            <div
              key={boardKey}
              className="w-full flex flex-col items-center justify-center"
              style={{ rowGap: `${expandedBoard.gap}px` }}
            >
              {expandedBoard.matrix.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex items-center justify-center flex-nowrap"
                  style={{ columnGap: `${expandedBoard.gap}px` }}
                >
                  {row.map((item) => {
                    const tileStyle: React.CSSProperties = {
                      width: `${expandedBoard.tileW}px`,
                      height: `${expandedBoard.tileH}px`,
                      borderRadius: `${expandedBoard.radius}px`,
                    };

                    if (item.kind === 'corner') {
                      return (
                        <div
                          key={item.key}
                          aria-hidden="true"
                          style={tileStyle}
                          className={`shrink-0 ${
                            darkTiles
                              ? 'bg-[#120320] border border-[#32104F]/55'
                              : 'bg-[#160426] border border-[#3B0E63]/65'
                          } shadow-inner`}
                        />
                      );
                    }

                    if (item.kind === 'unused') {
                      return (
                        <div
                          key={item.key}
                          aria-hidden="true"
                          style={tileStyle}
                          className={`shrink-0 ${
                            darkTiles
                              ? 'bg-gradient-to-b from-[#21083A] to-[#140424] border border-[#451B6E]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                              : 'bg-gradient-to-b from-[#330D56] to-[#1E0535] border border-[#5B248A]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),inset_0_-2px_4px_rgba(10,1,20,0.6)]'
                          }`}
                        />
                      );
                    }

                    return renderActiveTile(
                      item.cell,
                      {
                        width: `${expandedBoard.tileW}px`,
                        height: `${expandedBoard.tileH}px`,
                      },
                      expandedBoard.fontSize,
                      expandedBoard.radius
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div
              key={boardKey}
              className={`grid grid-rows-4 ${
                compact ? 'gap-[3px] sm:gap-1' : 'gap-1 sm:gap-1.5'
              }`}
            >
              {grid.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className={`grid grid-cols-14 ${
                    compact ? 'gap-[2.5px] sm:gap-1' : 'gap-1 sm:gap-1.5'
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
                              ? 'bg-[#120320] border border-[#32104F]/55'
                              : 'bg-[#160426] border border-[#3B0E63]/65'
                          } shadow-inner`}
                        />
                      );
                    }

                    // Unused royal amethyst studio board tile (subdued so active glowing letter boxes pop)
                    if (!cell.char) {
                      return (
                        <div
                          key={key}
                          aria-hidden="true"
                          className={`${tileAspect} rounded-[3px] sm:rounded-[4px] ${
                            darkTiles
                              ? 'bg-gradient-to-b from-[#1E0735] to-[#130322] border border-[#3D1761]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                              : 'bg-gradient-to-b from-[#330D56] to-[#1E0535] border border-[#5B248A]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),inset_0_-2px_4px_rgba(10,1,20,0.6)]'
                          }`}
                        />
                      );
                    }

                    return renderActiveTile(cell);
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Banner directly below board */}
      {renderCategory && (
        <div
          className={`relative -mt-1 z-10 shrink-0 ${
            compact ? 'w-[84%] max-w-sm' : 'w-[88%] sm:w-[76%] max-w-lg'
          }`}
        >
          <div
            className={`rounded-b-xl p-[2px] pt-0 gw-gold-bezel ${
              darkMode
                ? 'shadow-[0_10px_24px_rgba(0,0,0,0.68)]'
                : 'shadow-[0_8px_20px_rgba(43,9,56,0.28)]'
            }`}
          >
            <div
              className={`rounded-b-[10px] bg-gradient-to-b from-[#3B0D60] via-[#220538] to-[#120220] text-center border-t border-[#FFE47A]/55 ${
                compact
                  ? 'px-3.5 py-1'
                  : large
                  ? 'px-6 py-1.5 sm:py-2'
                  : 'px-5 py-1.5 sm:py-2'
              }`}
            >
              <div
                className={`font-gw-display font-extrabold tracking-[0.15em] uppercase gw-category-title truncate ${
                  compact
                    ? 'text-xs sm:text-sm'
                    : 'text-base sm:text-lg lg:text-xl'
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
