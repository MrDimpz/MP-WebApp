import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { CellData, CrosswordPuzzle, Direction, PlacedWord, SCALE_CONFIG } from '../utils/crosswordGenerator';

const MIN_CELL_SIZE = 24;
const MAX_CELL_SIZE = 76;

interface CrosswordBoardProps {
  puzzle: CrosswordPuzzle;
  userGrid: Record<string, string>;
  revealedCells: Record<string, boolean>;
  lockedCells?: Set<string>;
  selectedCell: { row: number; col: number };
  direction: Direction;
  activeWord: PlacedWord | null;
  cellSize: number;
  defaultCellSize?: number;
  streamMode?: boolean;
  showErrors: boolean;
  darkMode: boolean;
  panTarget: { row: number; col: number; timestamp: number } | null;
  onSelectCell: (row: number, col: number, toggleDirectionIfSame?: boolean) => void;
  onZoomChange?: (nextCellSize: number) => void;
  onResetView?: () => void;
  onViewportChange: (rect: { startRow: number; endRow: number; startCol: number; endCol: number }) => void;
  onStreamWidthChange?: (widthPx: number) => void;
  overlayContent?: React.ReactNode;
}

export const CrosswordBoard: React.FC<CrosswordBoardProps> = ({
  puzzle,
  userGrid,
  revealedCells,
  lockedCells,
  selectedCell,
  activeWord,
  cellSize,
  defaultCellSize = 48,
  streamMode = false,
  showErrors,
  darkMode,
  panTarget,
  onSelectCell,
  onZoomChange,
  onResetView,
  onViewportChange,
  onStreamWidthChange,
  overlayContent,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stageDims, setStageDims] = useState<{ width: number; height: number }>({
    width: 1000,
    height: 700,
  });
  const [containerDims, setContainerDims] = useState<{ width: number; height: number }>({
    width: 1000,
    height: 700,
  });

  // Dragging state for smooth pan across the giant grid
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    initialPanX: number;
    initialPanY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    initialPanX: 0,
    initialPanY: 0,
    moved: false,
  });

  const streamCellSize = useMemo(() => {
    const avail = Math.min(stageDims.width - 16, stageDims.height - 16);
    return Math.max(22, Math.min(64, Math.floor(avail / 12)));
  }, [stageDims.width, stageDims.height]);

  const activeCellSize = streamMode ? streamCellSize : cellSize;
  const streamBoardPx = streamCellSize * 12;
  const boardCols = puzzle.cols || puzzle.size;
  const boardRows = puzzle.rows || puzzle.size;
  const totalBoardWidthPx = boardCols * activeCellSize;
  const totalBoardHeightPx = boardRows * activeCellSize;

  useEffect(() => {
    if (streamMode && onStreamWidthChange) {
      onStreamWidthChange(streamBoardPx + 4);
    }
  }, [streamMode, streamBoardPx, onStreamWidthChange]);

  const panRef = useRef(pan);
  panRef.current = pan;
  const activeCellSizeRef = useRef(activeCellSize);
  activeCellSizeRef.current = activeCellSize;
  const containerDimsRef = useRef(containerDims);
  containerDimsRef.current = containerDims;
  const lastHandledPanTsRef = useRef<number | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startCellSize: number;
    anchorCol: number;
    anchorRow: number;
    suppressClickUntil: number;
  }>({
    active: false,
    startDist: 0,
    startCellSize: 48,
    anchorCol: 0,
    anchorRow: 0,
    suppressClickUntil: 0,
  });

  const clampPanForSize = useCallback(
    (x: number, y: number, sizePx: number, viewW: number, viewH: number) => {
      const boardW = boardCols * sizePx;
      const boardH = boardRows * sizePx;
      const minX = boardW <= viewW ? (viewW - boardW) / 2 : viewW - boardW;
      const maxX = boardW <= viewW ? (viewW - boardW) / 2 : 0;
      const minY = boardH <= viewH ? (viewH - boardH) / 2 : viewH - boardH;
      const maxY = boardH <= viewH ? (viewH - boardH) / 2 : 0;
      return {
        x: Math.max(minX, Math.min(maxX, x)),
        y: Math.max(minY, Math.min(maxY, y)),
      };
    },
    [boardCols, boardRows]
  );

  const clampPan = useCallback(
    (x: number, y: number, viewW: number, viewH: number) =>
      clampPanForSize(x, y, activeCellSize, viewW, viewH),
    [clampPanForSize, activeCellSize]
  );

  // Measure outer stage for Stream Mode 12x12 sizing
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let rafId = 0;
    const updateStage = () => {
      const width = el.clientWidth || 1000;
      const height = el.clientHeight || 700;
      setStageDims((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    };
    updateStage();
    const ro = new ResizeObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updateStage();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Measure viewport container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    const updateSize = () => {
      const width = el.clientWidth || 1000;
      const height = el.clientHeight || 700;
      setContainerDims((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    };
    updateSize();
    const ro = new ResizeObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updateSize();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [streamMode, streamBoardPx]);

  // Re-clamp pan whenever viewport dimensions or zoom level change so edges stay flush with the screen
  useEffect(() => {
    setPan((prev) => {
      const clamped = clampPan(prev.x, prev.y, containerDims.width, containerDims.height);
      if (clamped.x === prev.x && clamped.y === prev.y) return prev;
      return clamped;
    });
  }, [containerDims.width, containerDims.height, clampPan]);

  // Center a specific cell when panTarget changes (handle each explicit timestamp once)
  useEffect(() => {
    if (!panTarget) return;
    if (lastHandledPanTsRef.current === panTarget.timestamp) return;
    lastHandledPanTsRef.current = panTarget.timestamp;
    const targetX = containerDims.width / 2 - (panTarget.col + 0.5) * activeCellSize;
    const targetY = containerDims.height / 2 - (panTarget.row + 0.5) * activeCellSize;
    setPan(clampPan(targetX, targetY, containerDims.width, containerDims.height));
  }, [panTarget, activeCellSize, containerDims.width, containerDims.height, clampPan]);

  // Keep selected cell comfortably inside viewport when typing/moving with arrows
  useEffect(() => {
    if (pinchRef.current.active) return;
    setPan((prev) => {
      const cellLeft = selectedCell.col * activeCellSize + prev.x;
      const cellRight = cellLeft + activeCellSize;
      const cellTop = selectedCell.row * activeCellSize + prev.y;
      const cellBottom = cellTop + activeCellSize;

      const padX = streamMode ? activeCellSize * 1.5 : Math.min(140, containerDims.width * 0.22);
      const padY = streamMode ? activeCellSize * 1.5 : Math.min(120, containerDims.height * 0.22);

      let nextX = prev.x;
      let nextY = prev.y;

      if (cellLeft < padX) {
        nextX += padX - cellLeft;
      } else if (cellRight > containerDims.width - padX) {
        nextX -= cellRight - (containerDims.width - padX);
      }

      if (cellTop < padY) {
        nextY += padY - cellTop;
      } else if (cellBottom > containerDims.height - padY) {
        nextY -= cellBottom - (containerDims.height - padY);
      }

      const clamped = clampPan(nextX, nextY, containerDims.width, containerDims.height);
      if (clamped.x === prev.x && clamped.y === prev.y) return prev;
      return clamped;
    });
  }, [
    selectedCell.row,
    selectedCell.col,
    activeCellSize,
    streamMode,
    containerDims.width,
    containerDims.height,
    clampPan,
  ]);

  // Compute visible window of rows and columns (virtualized rendering for 60fps performance)
  const visibleBounds = useMemo(() => {
    const buffer = streamMode ? 1 : 3;
    const startCol = Math.max(0, Math.floor(-pan.x / activeCellSize) - buffer);
    const endCol = Math.min(
      boardCols - 1,
      Math.ceil((containerDims.width - pan.x) / activeCellSize) + buffer
    );
    const startRow = Math.max(0, Math.floor(-pan.y / activeCellSize) - buffer);
    const endRow = Math.min(
      boardRows - 1,
      Math.ceil((containerDims.height - pan.y) / activeCellSize) + buffer
    );
    return { startRow, endRow, startCol, endCol };
  }, [pan.x, pan.y, activeCellSize, streamMode, containerDims.width, containerDims.height, boardCols, boardRows]);

  useEffect(() => {
    onViewportChange(visibleBounds);
  }, [visibleBounds, onViewportChange]);

  // Set of coordinates belonging to the active word for instant O(1) lookup
  const activeWordCoords = useMemo(() => {
    const set = new Set<string>();
    if (!activeWord) return set;
    const dr = activeWord.direction === 'down' ? 1 : 0;
    const dc = activeWord.direction === 'across' ? 1 : 0;
    for (let i = 0; i < activeWord.length; i++) {
      set.add(`${activeWord.row + dr * i},${activeWord.col + dc * i}`);
    }
    return set;
  }, [activeWord]);

  // Render only visible cells in DOM
  const visibleCells: CellData[] = useMemo(() => {
    const list: CellData[] = [];
    for (let r = visibleBounds.startRow; r <= visibleBounds.endRow; r++) {
      const rowArr = puzzle.cells[r];
      if (!rowArr) continue;
      for (let c = visibleBounds.startCol; c <= visibleBounds.endCol; c++) {
        if (rowArr[c]) list.push(rowArr[c]);
      }
    }
    return list;
  }, [puzzle.cells, visibleBounds]);

  // Sector boundary lines for visual cartographic orientation
  const sectorsPerSide = SCALE_CONFIG[puzzle.scale].sectorsPerSide;
  const mainSectorCount = sectorsPerSide * sectorsPerSide;
  const sectorSpan = boardCols / sectorsPerSide;

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setPan((prev) =>
      clampPan(prev.x - e.deltaX, prev.y - e.deltaY, containerDims.width, containerDims.height)
    );
  };

  return (
    <div
      ref={stageRef}
      className={`relative w-full h-full overflow-hidden bg-[#ECE3F2] dark:bg-[#11031A] transition-colors ${
        streamMode ? 'flex items-center justify-center p-1.5' : ''
      }`}
    >
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

          if (!streamMode && activePointersRef.current.size === 2 && containerRef.current) {
            const pts = Array.from(activePointersRef.current.values());
            const rect = containerRef.current.getBoundingClientRect();
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            if (dist >= 6) {
              const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
              const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
              const currSize = activeCellSizeRef.current;
              dragRef.current.active = false;
              dragRef.current.moved = true;
              pinchRef.current = {
                active: true,
                startDist: dist,
                startCellSize: currSize,
                anchorCol: (midX - panRef.current.x) / currSize,
                anchorRow: (midY - panRef.current.y) / currSize,
                suppressClickUntil: Date.now() + 350,
              };
            }
            return;
          }

          if (activePointersRef.current.size === 1) {
            dragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              initialPanX: panRef.current.x,
              initialPanY: panRef.current.y,
              moved: false,
            };
          }
        }}
        onPointerMove={(e) => {
          if (activePointersRef.current.has(e.pointerId)) {
            activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }

          if (!streamMode && pinchRef.current.active && activePointersRef.current.size >= 2 && containerRef.current) {
            const pts = Array.from(activePointersRef.current.values());
            const rect = containerRef.current.getBoundingClientRect();
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            if (pinchRef.current.startDist >= 6 && dist >= 6) {
              const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
              const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
              const nextSize = Math.round(
                Math.max(
                  MIN_CELL_SIZE,
                  Math.min(
                    MAX_CELL_SIZE,
                    pinchRef.current.startCellSize * (dist / pinchRef.current.startDist)
                  )
                )
              );
              const rawPanX = midX - pinchRef.current.anchorCol * nextSize;
              const rawPanY = midY - pinchRef.current.anchorRow * nextSize;
              const clamped = clampPanForSize(
                rawPanX,
                rawPanY,
                nextSize,
                containerDimsRef.current.width,
                containerDimsRef.current.height
              );
              pinchRef.current.suppressClickUntil = Date.now() + 300;
              setPan(clamped);
              if (nextSize !== activeCellSizeRef.current && onZoomChange) {
                onZoomChange(nextSize);
              }
            }
            return;
          }

          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            dragRef.current.moved = true;
          }
          if (dragRef.current.moved) {
            setPan(
              clampPan(
                dragRef.current.initialPanX + dx,
                dragRef.current.initialPanY + dy,
                containerDims.width,
                containerDims.height
              )
            );
          }
        }}
        onPointerUp={(e) => {
          activePointersRef.current.delete(e.pointerId);
          if (pinchRef.current.active && activePointersRef.current.size < 2) {
            pinchRef.current.active = false;
            pinchRef.current.suppressClickUntil = Date.now() + 280;
          }
          if (activePointersRef.current.size === 0) {
            dragRef.current.active = false;
          }
        }}
        onPointerCancel={(e) => {
          activePointersRef.current.delete(e.pointerId);
          if (pinchRef.current.active && activePointersRef.current.size < 2) {
            pinchRef.current.active = false;
            pinchRef.current.suppressClickUntil = Date.now() + 280;
          }
          if (activePointersRef.current.size === 0) {
            dragRef.current.active = false;
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            activePointersRef.current.delete(e.pointerId);
            dragRef.current.active = false;
          }
        }}
        style={
          streamMode
            ? { width: `${streamBoardPx}px`, height: `${streamBoardPx}px`, touchAction: 'none' }
            : { touchAction: 'none' }
        }
        className={`relative overflow-hidden bg-[#ECE3F2] dark:bg-[#11031A] cursor-grab active:cursor-grabbing select-none ${
          streamMode
            ? 'border-2 border-[#D4A437] rounded-sm shadow-2xl shrink-0'
            : 'w-full h-full'
        }`}
      >
        {/* Subtle radial royal desk lamp ambiance */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: darkMode
              ? 'radial-gradient(circle at 50% 45%, rgba(74, 18, 89, 0.34) 0%, rgba(17, 3, 26, 0.94) 100%)'
              : 'radial-gradient(circle at 50% 45%, rgba(255, 252, 244, 0.7) 0%, rgba(226, 212, 236, 0.92) 100%)',
          }}
        />

        {/* Transformed Virtual Board Layer */}
        <div
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: `${totalBoardWidthPx}px`,
            height: `${totalBoardHeightPx}px`,
            transform: `translate3d(${Math.round(pan.x)}px, ${Math.round(pan.y)}px, 0)`,
          }}
        >
          {/* Cartographic outer metallic gold border */}
          <div className="pointer-events-none absolute -inset-2 border-2 border-[#D4A437]/75 dark:border-[#D4A437]/60 rounded-sm bg-[#23063A] dark:bg-[#0D0216] shadow-2xl" />

          {/* Sector Watermark Banners at top-left of each sector */}
          {puzzle.sectors.map((sec, idx) => {
            const isSecretSector =
              puzzle.secretStartRow !== undefined && idx >= mainSectorCount;
            const sRow = isSecretSector ? sectorsPerSide : Math.floor(idx / sectorsPerSide);
            const sCol = isSecretSector
              ? (idx - mainSectorCount) % sectorsPerSide
              : idx % sectorsPerSide;
            const topPx = isSecretSector
              ? (puzzle.secretStartRow as number) * activeCellSize
              : sRow * sectorSpan * activeCellSize;
            const leftPx = sCol * sectorSpan * activeCellSize;
            const widthPx = sectorSpan * activeCellSize;
            const heightPx = isSecretSector
              ? (boardRows - (puzzle.secretStartRow as number)) * activeCellSize
              : sectorSpan * activeCellSize;

            return (
              <div
                key={sec.id}
                className={`pointer-events-none absolute border ${
                  isSecretSector ? 'border-[#F6C915]/60' : 'border-[#D4A437]/30'
                }`}
                style={{
                  top: `${topPx}px`,
                  left: `${leftPx}px`,
                  width: `${widthPx}px`,
                  height: `${heightPx}px`,
                }}
              >
                <div
                  className={`inline-flex items-center gap-2 px-2.5 py-1 border-b border-r text-[11px] font-mono-tabular tracking-wide ${
                    isSecretSector
                      ? 'bg-[#3b0d47]/95 border-[#F6C915]/75 text-[#FFE047] font-bold'
                      : 'bg-[#2B0938]/92 dark:bg-[#160524]/92 border-[#D4A437]/45 text-[#F6C915]'
                  }`}
                >
                  <span>{sec.name}</span>
                </div>
              </div>
            );
          })}

          {/* Golden vault seam divider when extended */}
          {puzzle.secretStartRow !== undefined && (
            <div
              aria-hidden="true"
              style={{
                top: `${puzzle.secretStartRow * activeCellSize - 2}px`,
                left: 0,
                width: `${totalBoardWidthPx}px`,
              }}
              className="pointer-events-none absolute h-1 bg-[#F6C915] shadow-[0_0_12px_rgba(246,201,21,0.8)] z-30"
            />
          )}

          {/* Virtualized Interactive Grid Cells */}
          {visibleCells.map((cell) => {
            const key = `${cell.row},${cell.col}`;
            const top = cell.row * activeCellSize;
            const left = cell.col * activeCellSize;

            // Black / deep royal purple block cell
            if (!cell.solution) {
              return (
                <div
                  key={key}
                  style={{
                    top: `${top}px`,
                    left: `${left}px`,
                    width: `${activeCellSize}px`,
                    height: `${activeCellSize}px`,
                  }}
                  className="absolute bg-[#27093B] dark:bg-[#190528] border border-[#3C125A]/70 dark:border-[#2C0B44]/80"
                />
              );
            }

            const isSelected =
              selectedCell.row === cell.row && selectedCell.col === cell.col;
            const isInActiveWord = activeWordCoords.has(key);
            const userVal = userGrid[key] || '';
            const isRevealed = !!revealedCells[key];
            const isLocked = Boolean(lockedCells?.has(key));
            const isCorrect = userVal !== '' && userVal === cell.solution;
            const isWrong = showErrors && userVal !== '' && userVal !== cell.solution && !isLocked;

            let bgClass = 'bg-[#FAF7F0] text-[#2B0938] hover:bg-[#F3EBE0]';
            if (isSelected) {
              bgClass = isLocked
                ? 'bg-emerald-300 text-emerald-950 ring-2 ring-[#4A1259] z-20'
                : 'bg-[#F6C915] text-[#1D0830] ring-2 ring-[#4A1259] z-20';
            } else if (isLocked && isInActiveWord) {
              bgClass = 'bg-emerald-200/90 text-emerald-950 z-10';
            } else if (isLocked) {
              bgClass = 'bg-emerald-100 text-emerald-950';
            } else if (isInActiveWord) {
              bgClass = 'bg-[#FEF08A] text-[#1D0830] z-10';
            } else if (isCorrect && showErrors) {
              bgClass = 'bg-emerald-50 text-emerald-950';
            } else if (cell.isQuestCell) {
              bgClass = 'bg-[#F6EEDC] text-[#2B0938]';
            }

            const numberFontSize = Math.max(10, Math.round(activeCellSize * 0.252));
            const letterFontSize = Math.max(17, Math.round(activeCellSize * 0.624));
            const letterMarginTop = Math.max(3, Math.round(activeCellSize * 0.11));

            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (dragRef.current.moved || Date.now() < pinchRef.current.suppressClickUntil) {
                    return;
                  }
                  onSelectCell(cell.row, cell.col, true);
                }}
                aria-label={`Row ${cell.row + 1}, Column ${cell.col + 1}${cell.number ? `, Clue number ${cell.number}` : ''}${userVal ? `, Letter ${userVal}` : ', Empty'}${isLocked ? ', Locked' : ''}`}
                style={{
                  top: `${top}px`,
                  left: `${left}px`,
                  width: `${activeCellSize}px`,
                  height: `${activeCellSize}px`,
                }}
                className={`absolute flex items-center justify-center border border-[#4A1259]/45 transition-transform duration-100 focus:outline-none cursor-pointer ${bgClass}`}
              >
                {/* Clue Number */}
                {cell.number !== undefined && (
                  <span
                    style={{ fontSize: `${numberFontSize}px` }}
                    className="pointer-events-none absolute top-0.5 left-1 leading-none font-grid font-bold text-[#4A1259]/80"
                  >
                    {cell.number}
                  </span>
                )}

                {/* Quest Marker Corner Triangle */}
                {cell.isQuestCell && !isSelected && (
                  <span
                    title="Quest Word Square"
                    className="pointer-events-none absolute top-0.5 right-0.5 w-2 h-2 border-t-4 border-r-4 border-amber-600/90"
                  />
                )}

                {/* Revealed / Hint Corner Indicator */}
                {isRevealed && (
                  <span
                    title="Revealed via Hint"
                    className="pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-mono-tabular font-bold text-emerald-700"
                  >
                    ★
                  </span>
                )}

                {/* Entered Letter */}
                <span
                  style={{ fontSize: `${letterFontSize}px`, marginTop: `${letterMarginTop}px` }}
                  className={`pointer-events-none font-grid font-bold leading-none ${
                    isWrong
                      ? 'text-red-600 line-through decoration-2'
                      : isLocked || isRevealed
                      ? 'text-emerald-900'
                      : 'text-[#1D0830]'
                  }`}
                >
                  {userVal}
                </span>
              </button>
            );
          })}
        </div>

        {!streamMode && (
          <div
            className={`absolute top-2.5 right-2.5 z-30 items-center gap-1.5 ${
              cellSize !== defaultCellSize ? 'flex' : 'flex sm:hidden'
            }`}
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {cellSize !== defaultCellSize && (
              <span className="px-2 py-1 rounded-lg bg-[#1d062b]/90 text-[#F6C915] border border-[#D4A437]/70 text-[11px] font-mono-tabular font-bold shadow-lg select-none">
                {Math.round((cellSize / defaultCellSize) * 100)}%
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onResetView) {
                  onResetView();
                } else {
                  const targetX =
                    containerDims.width / 2 - (selectedCell.col + 0.5) * activeCellSize;
                  const targetY =
                    containerDims.height / 2 - (selectedCell.row + 0.5) * activeCellSize;
                  setPan(clampPan(targetX, targetY, containerDims.width, containerDims.height));
                }
              }}
              aria-label="Reset zoom and center view"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] border border-[#D4A437] text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap touch-manipulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset View</span>
            </button>
          </div>
        )}

        {/* Grid-anchored overlays (such as the Pop-up Atlas Radar in Stream View) */}
        {overlayContent}
      </div>
    </div>
  );
};
