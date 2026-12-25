import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { CollabCrosswordPuzzle } from '../utils/collabGenerator';
import type { Direction, PlacedWord } from '../../mpcolossal/utils/crosswordGenerator';
import type { CollabCellEntry } from '../lib/collabSync';
import type { LiveCollabPresence } from '../../../server/collabcrossword/mountCollabCrossword';

export interface CollabSolvedBurst {
  id: string;
  wordId: string;
  cells: Array<{ row: number; col: number }>;
  centerRow: number;
  centerCol: number;
  colorHex: string;
  createdAt: number;
}

interface CollabCrosswordBoardProps {
  puzzle: CollabCrosswordPuzzle;
  collabCells: Record<string, CollabCellEntry>;
  lockedCells: Set<string>;
  selectedCell: { row: number; col: number };
  direction: Direction;
  activeWord: PlacedWord | null;
  cellSize: number;
  defaultCellSize?: number;
  streamMode?: boolean;
  showErrors: boolean;
  darkMode?: boolean;
  currentUserId?: string | null;
  remotePlayers: LiveCollabPresence[];
  lockedClueOwners: Map<string, LiveCollabPresence>;
  solvedBursts?: CollabSolvedBurst[];
  panTarget: { row: number; col: number; timestamp: number } | null;
  onSelectCell: (row: number, col: number) => void;
  onZoomChange?: (nextCellSize: number) => void;
  onResetView?: () => void;
  onViewportChange?: (rect: {
    startRow: number;
    endRow: number;
    startCol: number;
    endCol: number;
  }) => void;
  onStreamWidthChange?: (widthPx: number) => void;
  overlayContent?: React.ReactNode;
}

const STREAM_CELLS = 12;
const MIN_CELL_SIZE = 24;
const MAX_CELL_SIZE = 76;

export const CollabCrosswordBoard: React.FC<CollabCrosswordBoardProps> = ({
  puzzle,
  collabCells,
  lockedCells,
  selectedCell,
  direction,
  activeWord,
  cellSize,
  defaultCellSize = 48,
  streamMode = false,
  showErrors,
  darkMode = false,
  currentUserId,
  remotePlayers,
  lockedClueOwners,
  solvedBursts = [],
  panTarget,
  onSelectCell,
  onZoomChange,
  onResetView,
  onViewportChange,
  onStreamWidthChange,
  overlayContent,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 900, height: 640 });
  const viewportSizeRef = useRef({ width: 900, height: 640 });
  const [scrollPos, setScrollPos] = useState({ left: 0, top: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    pointerType: string;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    pointerType: 'mouse',
    startX: 0,
    startY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
    moved: false,
  });

  const boardCols = puzzle.cols || puzzle.size;
  const boardRows = puzzle.rows || puzzle.size;

  const streamWindowPx = useMemo(() => {
    if (!streamMode) return 0;
    const minDim = Math.max(240, Math.min(viewportSize.width - 12, viewportSize.height - 12));
    return Math.floor(minDim / STREAM_CELLS) * STREAM_CELLS;
  }, [streamMode, viewportSize.width, viewportSize.height]);

  const effectiveCellSize = streamMode
    ? Math.max(20, Math.floor(streamWindowPx / STREAM_CELLS))
    : cellSize;

  const totalBoardWidth = boardCols * effectiveCellSize;
  const totalBoardHeight = boardRows * effectiveCellSize;

  useEffect(() => {
    if (!onStreamWidthChange) return;
    onStreamWidthChange(streamMode ? streamWindowPx : 0);
  }, [streamMode, streamWindowPx, onStreamWidthChange]);

  const [outerSize, setOuterSize] = useState({ width: 900, height: 640 });
  const outerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    let rafId = 0;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w > 0 && h > 0) {
        viewportSizeRef.current = { width: w, height: h };
        setOuterSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        setViewportSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    measure();
    const ro = new ResizeObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        measure();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const prevEffectiveSizeRef = useRef<number>(effectiveCellSize);
  const effectiveCellSizeRef = useRef<number>(effectiveCellSize);
  effectiveCellSizeRef.current = effectiveCellSize;
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;
  const isPinchingRef = useRef<boolean>(false);
  const suppressClickUntilRef = useRef<number>(0);
  const pendingPinchScrollRef = useRef<{ left: number; top: number } | null>(null);
  const lastHandledPanTsRef = useRef<number | null>(null);
  const selectedCellRef = useRef(selectedCell);
  selectedCellRef.current = selectedCell;
  const prevViewportHeightRef = useRef<number>(viewportSize.height);

  const centerOnCell = useCallback(
    (row: number, col: number, smooth = true) => {
      const el = containerRef.current;
      if (!el) return;
      const vw = el.clientWidth || viewportSizeRef.current.width;
      const vh = el.clientHeight || viewportSizeRef.current.height;
      const targetLeft = Math.max(0, (col + 0.5) * effectiveCellSize - vw / 2);
      const targetTop = Math.max(0, (row + 0.5) * effectiveCellSize - vh / 2);
      el.scrollTo({
        left: targetLeft,
        top: targetTop,
        behavior: smooth ? 'smooth' : 'auto',
      });
    },
    [effectiveCellSize]
  );

  // Preserve visual focus when cellSize or streamMode toggles (respecting pinch midpoint)
  useEffect(() => {
    if (prevEffectiveSizeRef.current !== effectiveCellSize) {
      prevEffectiveSizeRef.current = effectiveCellSize;
      const pending = pendingPinchScrollRef.current;
      if (pending && containerRef.current) {
        pendingPinchScrollRef.current = null;
        containerRef.current.scrollTo({
          left: pending.left,
          top: pending.top,
          behavior: 'auto',
        });
        return;
      }
      centerOnCell(selectedCellRef.current.row, selectedCellRef.current.col, false);
    }
  }, [effectiveCellSize, centerOnCell]);

  // Native two-finger mobile pinch-to-zoom anchored on finger midpoint
  useEffect(() => {
    const el = containerRef.current;
    if (!el || streamMode) return;

    let pinchActive = false;
    let startDist = 0;
    let startCellSize = effectiveCellSizeRef.current;
    let anchorCol = 0;
    let anchorRow = 0;

    const getMetrics = (t0: Touch, t1: Touch) => {
      const rect = el.getBoundingClientRect();
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
      const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
      return { dist, midX, midY };
    };

    const startPinch = (t0: Touch, t1: Touch) => {
      const { dist, midX, midY } = getMetrics(t0, t1);
      if (dist < 6) return;
      pinchActive = true;
      isPinchingRef.current = true;
      dragRef.current.active = false;
      dragRef.current.moved = true;
      startDist = dist;
      startCellSize = effectiveCellSizeRef.current;
      anchorCol = (el.scrollLeft + midX) / startCellSize;
      anchorRow = (el.scrollTop + midY) / startCellSize;
      suppressClickUntilRef.current = Date.now() + 350;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        startPinch(e.touches[0], e.touches[1]);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      if (!pinchActive) {
        startPinch(e.touches[0], e.touches[1]);
        return;
      }
      const { dist, midX, midY } = getMetrics(e.touches[0], e.touches[1]);
      if (startDist < 6) return;
      const nextSize = Math.round(
        Math.max(MIN_CELL_SIZE, Math.min(MAX_CELL_SIZE, startCellSize * (dist / startDist)))
      );
      const nextLeft = Math.max(0, anchorCol * nextSize - midX);
      const nextTop = Math.max(0, anchorRow * nextSize - midY);
      suppressClickUntilRef.current = Date.now() + 300;
      if (nextSize !== effectiveCellSizeRef.current && onZoomChangeRef.current) {
        pendingPinchScrollRef.current = { left: nextLeft, top: nextTop };
        onZoomChangeRef.current(nextSize);
      } else {
        el.scrollLeft = nextLeft;
        el.scrollTop = nextTop;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (pinchActive && e.touches.length < 2) {
        pinchActive = false;
        suppressClickUntilRef.current = Date.now() + 280;
        requestAnimationFrame(() => {
          isPinchingRef.current = false;
        });
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [streamMode]);

  // Respond once to each explicit pan target (MiniMap, Clue click, Chat clue jump, Center button)
  // Never re-run on viewport resize (e.g. mobile soft keyboard opening/closing)
  useEffect(() => {
    if (!panTarget) return;
    if (lastHandledPanTsRef.current === panTarget.timestamp) return;
    lastHandledPanTsRef.current = panTarget.timestamp;
    centerOnCell(panTarget.row, panTarget.col, true);
  }, [panTarget, centerOnCell]);

  // Auto-keep selected cell in view in Stream Mode or if it steps near viewport edges
  useEffect(() => {
    if (isPinchingRef.current) return;
    const el = containerRef.current;
    if (!el) return;
    if (streamMode) {
      centerOnCell(selectedCell.row, selectedCell.col, true);
      return;
    }
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    if (vw <= 0 || vh <= 0) return;
    const marginX = Math.min(effectiveCellSize * 1.5, Math.max(6, vw * 0.2));
    const marginY = Math.min(effectiveCellSize * 1.5, Math.max(6, vh * 0.2));
    const cellX = selectedCell.col * effectiveCellSize;
    const cellY = selectedCell.row * effectiveCellSize;
    if (
      cellX < el.scrollLeft + marginX ||
      cellX + effectiveCellSize > el.scrollLeft + vw - marginX ||
      cellY < el.scrollTop + marginY ||
      cellY + effectiveCellSize > el.scrollTop + vh - marginY
    ) {
      centerOnCell(selectedCell.row, selectedCell.col, true);
    }
  }, [selectedCell.row, selectedCell.col, streamMode, effectiveCellSize, centerOnCell]);

  // When mobile keyboard opens and shrinks viewport height, keep the CURRENT selected cell in view
  useEffect(() => {
    const prevH = prevViewportHeightRef.current;
    prevViewportHeightRef.current = viewportSize.height;
    if (viewportSize.height >= prevH) return;
    const el = containerRef.current;
    if (!el) return;
    const vh = el.clientHeight;
    if (vh <= 0) return;
    const { row, col } = selectedCellRef.current;
    const cellY = row * effectiveCellSize;
    const pad = Math.min(effectiveCellSize * 0.75, Math.max(4, vh * 0.12));
    if (cellY < el.scrollTop + pad || cellY + effectiveCellSize > el.scrollTop + vh - pad) {
      centerOnCell(row, col, false);
    }
  }, [viewportSize.height, effectiveCellSize, centerOnCell]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setScrollPos({ left: el.scrollLeft, top: el.scrollTop });
  }, []);

  const visibleBounds = useMemo(() => {
    const vw = streamMode ? streamWindowPx || outerSize.width : outerSize.width;
    const vh = streamMode ? streamWindowPx || outerSize.height : outerSize.height;
    const overscan = streamMode ? 3 : 4;
    const startCol = Math.max(0, Math.floor(scrollPos.left / effectiveCellSize) - overscan);
    const endCol = Math.min(
      boardCols - 1,
      Math.ceil((scrollPos.left + vw) / effectiveCellSize) + overscan
    );
    const startRow = Math.max(0, Math.floor(scrollPos.top / effectiveCellSize) - overscan);
    const endRow = Math.min(
      boardRows - 1,
      Math.ceil((scrollPos.top + vh) / effectiveCellSize) + overscan
    );
    return { startRow, endRow, startCol, endCol };
  }, [
    scrollPos.left,
    scrollPos.top,
    outerSize.width,
    outerSize.height,
    streamMode,
    streamWindowPx,
    effectiveCellSize,
    boardCols,
    boardRows,
  ]);

  useEffect(() => {
    if (!onViewportChange) return;
    onViewportChange(visibleBounds);
  }, [visibleBounds, onViewportChange]);

  // Active word highlight cell keys
  const activeWordKeys = useMemo(() => {
    const set = new Set<string>();
    if (!activeWord) return set;
    const dr = activeWord.direction === 'down' ? 1 : 0;
    const dc = activeWord.direction === 'across' ? 1 : 0;
    for (let i = 0; i < activeWord.length; i++) {
      set.add(`${activeWord.row + dr * i},${activeWord.col + dc * i}`);
    }
    return set;
  }, [activeWord]);

  // Index remote live player cursors by cell coordinate
  const remoteCursorMap = useMemo(() => {
    const map = new Map<string, LiveCollabPresence[]>();
    for (const p of remotePlayers) {
      if (currentUserId && p.userId === currentUserId) continue;
      const k = `${p.row},${p.col}`;
      const list = map.get(k);
      if (list) list.push(p);
      else map.set(k, [p]);
    }
    return map;
  }, [remotePlayers, currentUserId]);

  // Index all cells belonging to clues currently locked by other players
  const remoteActiveWordCells = useMemo(() => {
    const map = new Map<string, LiveCollabPresence>();
    for (const [wordId, owner] of lockedClueOwners.entries()) {
      const w = puzzle.wordMap[wordId];
      if (!w) continue;
      const dr = w.direction === 'down' ? 1 : 0;
      const dc = w.direction === 'across' ? 1 : 0;
      for (let i = 0; i < w.length; i++) {
        const key = `${w.row + dr * i},${w.col + dc * i}`;
        if (!map.has(key)) {
          map.set(key, owner);
        }
      }
    }
    return map;
  }, [lockedClueOwners, puzzle.wordMap]);

  // Index cells currently playing a solved-word burst animation
  const burstingCellKeys = useMemo(() => {
    const set = new Set<string>();
    for (const burst of solvedBursts) {
      for (const pt of burst.cells) {
        set.add(`${pt.row},${pt.col}`);
      }
    }
    return set;
  }, [solvedBursts]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = containerRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: el.scrollLeft,
      startScrollTop: el.scrollTop,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const threshold = drag.pointerType === 'mouse' ? 6 : 10;
    if (!drag.moved && Math.hypot(dx, dy) > threshold) {
      drag.moved = true;
      if (drag.pointerType === 'mouse') {
        setIsDragging(true);
      }
    }
    if (drag.pointerType === 'mouse' && drag.moved && containerRef.current) {
      containerRef.current.scrollLeft = drag.startScrollLeft - dx;
      containerRef.current.scrollTop = drag.startScrollTop - dy;
    }
  };

  const handlePointerUp = () => {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      setIsDragging(false);
    }
  };

  const numberFontSize = Math.max(8, Math.round(effectiveCellSize * 0.22));
  const letterFontSize = Math.max(14, Math.round(effectiveCellSize * 0.6));
  const sectorSpan = puzzle.size / puzzle.sectorsPerSide;

  const renderedCells: React.ReactNode[] = [];
  for (let r = visibleBounds.startRow; r <= visibleBounds.endRow; r++) {
    const rowArr = puzzle.cells[r];
    if (!rowArr) continue;
    for (let c = visibleBounds.startCol; c <= visibleBounds.endCol; c++) {
      const cell = rowArr[c];
      if (!cell || !cell.solution) continue;

      const key = `${r},${c}`;
      const entry = collabCells[key];
      const val = entry?.letter || '';
      const isSelected = selectedCell.row === r && selectedCell.col === c;
      const isInActiveWord = activeWordKeys.has(key);
      const isLocked = lockedCells.has(key);
      const isWrong = showErrors && val !== '' && val !== cell.solution;
      const remoteHere = remoteCursorMap.get(key);
      const remoteWordOwner = remoteActiveWordCells.get(key);
      const acrossOwner = cell.acrossWordId ? lockedClueOwners.get(cell.acrossWordId) : undefined;
      const downOwner = cell.downWordId ? lockedClueOwners.get(cell.downWordId) : undefined;
      const isCellFullyLockedByOther =
        (!cell.acrossWordId || Boolean(acrossOwner)) &&
        (!cell.downWordId || Boolean(downOwner)) &&
        Boolean(acrossOwner || downOwner);

      let bgClass = 'bg-[#FAF7F0]';
      if (isSelected) {
        bgClass = 'bg-[#F6C915]';
      } else if (isInActiveWord) {
        bgClass = 'bg-[#FEF08A]';
      } else if (isWrong) {
        bgClass = 'bg-rose-100';
      } else if (isLocked) {
        bgClass = 'bg-[#D1FAE5]';
      } else if (cell.isQuestCell) {
        bgClass = 'bg-[#FFF7DC]';
      }

      const borderRightThick = (c + 1) % sectorSpan === 0 && c < boardCols - 1;
      const borderBottomThick = (r + 1) % sectorSpan === 0 && r < boardRows - 1;

      const lockTooltipSuffix = isCellFullyLockedByOther
        ? ` · Clue in use by ${(acrossOwner || downOwner)!.displayName}`
        : remoteWordOwner
        ? ` · Crossing clue in use by ${remoteWordOwner.displayName}`
        : '';

      renderedCells.push(
        <div
          key={key}
          role="button"
          tabIndex={-1}
          title={
            (entry
              ? `${val} · Placed by ${entry.displayName}${isLocked ? ' (Solved)' : ''}`
              : `R${r + 1}:C${c + 1}`) + lockTooltipSuffix
          }
          onClick={() => {
            if (dragRef.current.moved || Date.now() < suppressClickUntilRef.current) return;
            onSelectCell(r, c);
          }}
          style={{
            position: 'absolute',
            transform: `translate3d(${c * effectiveCellSize}px, ${r * effectiveCellSize}px, 0)`,
            width: effectiveCellSize,
            height: effectiveCellSize,
            backgroundColor:
              !isSelected && !isInActiveWord && remoteWordOwner
                ? `${remoteWordOwner.colorHex}24`
                : undefined,
            boxShadow: remoteHere
              ? `inset 0 0 0 2.5px ${remoteHere[0].colorHex}`
              : isSelected
              ? 'inset 0 0 0 2.5px #2B0938'
              : remoteWordOwner && !isInActiveWord
              ? `inset 0 0 0 1.5px ${remoteWordOwner.colorHex}99`
              : undefined,
          }}
          className={`${bgClass} border border-[#2B0938]/25 ${
            borderRightThick ? 'border-r-2 border-r-[#D4A437]' : ''
          } ${
            borderBottomThick ? 'border-b-2 border-b-[#D4A437]' : ''
          } flex items-center justify-center ${
            isCellFullyLockedByOther ? 'cursor-not-allowed' : 'cursor-pointer'
          } select-none transition-colors duration-75 ${
            burstingCellKeys.has(key) ? 'collab-cell-burst z-10' : ''
          }`}
        >
          {cell.number !== undefined && (
            <span
              style={{ fontSize: numberFontSize, lineHeight: 1 }}
              className="absolute top-[2px] left-[3px] font-mono font-bold text-[#3b0d47]/80 pointer-events-none"
            >
              {cell.number}
            </span>
          )}

          {val && (
            <span
              style={{
                fontSize: letterFontSize,
                lineHeight: 1,
                color: isWrong ? '#BE123C' : entry?.colorHex || '#1F2937',
              }}
              className={`font-black tracking-tight pointer-events-none ${
                isWrong ? 'underline decoration-rose-600 decoration-2' : ''
              }`}
            >
              {val}
            </span>
          )}

          {/* Direction indicator dot on selected square */}
          {isSelected && (
            <span
              aria-hidden="true"
              className={`absolute pointer-events-none bg-[#2B0938] ${
                direction === 'across'
                  ? 'right-[2px] top-1/2 -translate-y-1/2 w-[3px] h-[10px] rounded-full'
                  : 'bottom-[2px] left-1/2 -translate-x-1/2 h-[3px] w-[10px] rounded-full'
              }`}
            />
          )}

          {/* Remote live player cursor label */}
          {remoteHere && remoteHere.length > 0 && (
            <span
              style={{ backgroundColor: remoteHere[0].colorHex }}
              className="pointer-events-none absolute -top-4 left-0 z-20 px-1.5 py-0.5 rounded text-[9px] font-extrabold text-white whitespace-nowrap shadow-sm max-w-[92px] truncate"
            >
              {remoteHere[0].displayName}
              {remoteHere.length > 1 ? ` +${remoteHere.length - 1}` : ''}
            </span>
          )}
        </div>
      );
    }
  }

  return (
    <div
      ref={outerRef}
      className={`relative w-full h-full flex items-center justify-center overflow-hidden ${
        darkMode ? 'bg-[#11031A]' : 'bg-[#EFE9DC]'
      }`}
    >
      <div
        style={
          streamMode
            ? {
                width: streamWindowPx > 0 ? `${streamWindowPx}px` : '100%',
                height: streamWindowPx > 0 ? `${streamWindowPx}px` : '100%',
              }
            : { width: '100%', height: '100%' }
        }
        className={`relative ${
          streamMode
            ? 'box-content rounded-xl border-2 border-[#D4A437] shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden'
            : ''
        }`}
      >
        <div
          ref={containerRef}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative w-full h-full overflow-auto custom-scrollbar ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div
            style={{
              width: totalBoardWidth,
              height: totalBoardHeight,
              backgroundColor: darkMode ? '#140420' : '#240836',
            }}
            className="relative shrink-0"
          >
            {renderedCells}

            {/* Celebratory solved-word starburst indicators */}
            {solvedBursts.map((burst) => {
              const cx = (burst.centerCol + 0.5) * effectiveCellSize;
              const cy = (burst.centerRow + 0.5) * effectiveCellSize;
              const ringSize = Math.max(44, effectiveCellSize * 1.45);
              const sparkDist = Math.max(28, effectiveCellSize * 1.2);
              const sparkAngles = [0, 45, 90, 135, 180, 225, 270, 315];
              return (
                <div
                  key={burst.id}
                  aria-hidden="true"
                  style={{ left: cx, top: cy }}
                  className="pointer-events-none absolute z-30"
                >
                  <span
                    style={{
                      width: ringSize,
                      height: ringSize,
                      borderColor: '#F6C915',
                      boxShadow: `0 0 18px ${burst.colorHex}, inset 0 0 12px rgba(246, 201, 21, 0.7)`,
                    }}
                    className="collab-burst-ring-el absolute left-0 top-0 rounded-full border-[3px]"
                  />
                  {sparkAngles.map((deg, idx) => (
                    <span
                      key={deg}
                      style={
                        {
                          '--burst-angle': `${deg}deg`,
                          '--burst-dist': `${sparkDist + (idx % 2 === 0 ? 8 : -2)}px`,
                          backgroundColor: idx % 2 === 0 ? '#F6C915' : burst.colorHex,
                          boxShadow: `0 0 8px ${idx % 2 === 0 ? '#F6C915' : burst.colorHex}`,
                        } as React.CSSProperties
                      }
                      className="collab-burst-spark-el absolute left-0 top-0 w-2 h-2 rounded-full"
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {!streamMode && (
          <div
            className={`absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5 ${
              cellSize !== defaultCellSize ? 'flex' : 'flex md:hidden'
            }`}
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {cellSize !== defaultCellSize && (
              <span className="px-2 py-1 rounded-lg bg-[#1d062b]/90 text-[#F6C915] border border-[#D4A437]/70 text-[11px] font-mono font-bold shadow-lg select-none">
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
                  centerOnCell(selectedCellRef.current.row, selectedCellRef.current.col, true);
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

        {overlayContent}
      </div>
    </div>
  );
};
