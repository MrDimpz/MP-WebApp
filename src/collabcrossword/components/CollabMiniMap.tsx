import React, { useEffect, useRef, useState } from 'react';
import { Compass, Maximize2, Minimize2, X } from 'lucide-react';
import type { CollabCrosswordPuzzle } from '../utils/collabGenerator';
import type { PlacedWord } from '../../mpcolossal/utils/crosswordGenerator';
import type { CollabCellEntry } from '../lib/collabSync';
import type { LiveCollabPresence } from '../../../server/collabcrossword/mountCollabCrossword';

interface CollabMiniMapProps {
  puzzle: CollabCrosswordPuzzle;
  collabCells: Record<string, CollabCellEntry>;
  remotePlayers: LiveCollabPresence[];
  activeWord: PlacedWord | null;
  viewportRect: {
    startRow: number;
    endRow: number;
    startCol: number;
    endCol: number;
  };
  onCenterCell: (row: number, col: number) => void;
  onClose?: () => void;
  compactStream?: boolean;
}

export const CollabMiniMap: React.FC<CollabMiniMapProps> = ({
  puzzle,
  collabCells,
  remotePlayers,
  activeWord,
  viewportRect,
  onCenterCell,
  onClose,
  compactStream = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const boardCols = puzzle.cols;
  const boardRows = puzzle.rows;
  const canvasSize = compactStream ? (expanded ? 220 : 132) : expanded ? 300 : 210;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scaleX = canvasSize / boardCols;
    const scaleY = canvasSize / boardRows;

    ctx.fillStyle = '#11031A';
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    // 6x6 sector hairlines
    const sectorSpan = boardCols / puzzle.sectorsPerSide;
    ctx.strokeStyle = 'rgba(212, 164, 55, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i < puzzle.sectorsPerSide; i++) {
      const p = Math.floor(i * sectorSpan * scaleX) + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, canvasSize);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(canvasSize, p);
      ctx.stroke();
    }

    const cellW = Math.max(1.2, scaleX);
    const cellH = Math.max(1.2, scaleY);

    for (let r = 0; r < boardRows; r++) {
      const rowCells = puzzle.cells[r];
      if (!rowCells) continue;
      for (let c = 0; c < boardCols; c++) {
        const cell = rowCells[c];
        if (!cell || !cell.solution) continue;
        const entry = collabCells[`${r},${c}`];
        if (entry) {
          ctx.fillStyle = entry.colorHex || '#10B981';
        } else {
          ctx.fillStyle = '#5B3E70';
        }
        ctx.fillRect(c * scaleX, r * scaleY, cellW, cellH);
      }
    }

    // Active word highlight
    if (activeWord) {
      ctx.fillStyle = '#F6C915';
      const dr = activeWord.direction === 'down' ? 1 : 0;
      const dc = activeWord.direction === 'across' ? 1 : 0;
      for (let i = 0; i < activeWord.length; i++) {
        ctx.fillRect(
          (activeWord.col + dc * i) * scaleX - 0.5,
          (activeWord.row + dr * i) * scaleY - 0.5,
          Math.max(2.5, cellW + 1),
          Math.max(2.5, cellH + 1)
        );
      }
    }

    // Plot live teammate beacons
    for (const p of remotePlayers) {
      const px = p.col * scaleX;
      const py = p.row * scaleY;
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = p.darkHex || p.colorHex;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Viewport reticle
    const vx = Math.max(0, viewportRect.startCol * scaleX);
    const vy = Math.max(0, viewportRect.startRow * scaleY);
    const vw = Math.min(canvasSize - vx, (viewportRect.endCol - viewportRect.startCol) * scaleX);
    const vh = Math.min(canvasSize - vy, (viewportRect.endRow - viewportRect.startRow) * scaleY);

    ctx.strokeStyle = '#F6C915';
    ctx.lineWidth = 2;
    ctx.strokeRect(vx, vy, Math.max(8, vw), Math.max(8, vh));
    ctx.fillStyle = 'rgba(246, 201, 21, 0.14)';
    ctx.fillRect(vx, vy, Math.max(8, vw), Math.max(8, vh));
  }, [puzzle, collabCells, remotePlayers, activeWord, viewportRect, canvasSize, boardCols, boardRows]);

  const handlePointerToGrid = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(canvasSize, e.clientX - rect.left));
    const y = Math.max(0, Math.min(canvasSize, e.clientY - rect.top));
    onCenterCell(Math.floor((y / canvasSize) * boardRows), Math.floor((x / canvasSize) * boardCols));
  };

  return (
    <div
      className={`${
        compactStream
          ? 'bg-white/90 dark:bg-[#1a0624]/88 backdrop-blur-sm p-2'
          : 'bg-white/95 dark:bg-[#1a0624]/95 p-3'
      } border-2 border-purple-300 dark:border-[#D4A437]/70 rounded-xl shadow-2xl select-none text-[#2B0938] dark:text-[#F5F3F7]`}
    >
      <div className={`flex items-center justify-between gap-2 ${compactStream ? 'mb-1.5' : 'mb-2'}`}>
        <div
          className={`flex items-center gap-1 font-bold text-[#3b0d47] dark:text-white ${
            compactStream && !expanded ? 'text-[11px]' : 'text-xs'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915] shrink-0" />
          <span className="whitespace-nowrap">
            {compactStream && !expanded ? 'Atlas Radar' : `Atlas Radar (${boardRows}×${boardCols})`}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            title={expanded ? 'Compact Radar' : 'Expand Radar'}
            className="p-1 text-slate-600 dark:text-purple-300 hover:text-[#3b0d47] dark:hover:text-white rounded cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Radar"
              className="p-1 text-slate-600 dark:text-purple-300 hover:text-[#3b0d47] dark:hover:text-white rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden border border-purple-300 dark:border-purple-800 bg-[#11031A]">
        <canvas
          ref={canvasRef}
          width={canvasSize}
          height={canvasSize}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsDragging(true);
            handlePointerToGrid(e);
          }}
          onPointerMove={(e) => {
            if (!isDragging) return;
            handlePointerToGrid(e);
          }}
          onPointerUp={(e) => {
            e.currentTarget.releasePointerCapture(e.pointerId);
            setIsDragging(false);
          }}
          className="block cursor-crosshair touch-none"
        />
      </div>

      <div
        className={`${
          compactStream && !expanded ? 'mt-1.5 text-[10px]' : 'mt-2 text-[11px]'
        } flex items-center justify-between text-slate-600 dark:text-purple-300 font-mono`}
      >
        <span>
          R{Math.max(1, viewportRect.startRow + 1)}·C{Math.max(1, viewportRect.startCol + 1)}
        </span>
        <span className="text-amber-600 dark:text-[#F6C915] font-semibold">
          {compactStream && !expanded ? 'Tap/Drag' : 'Click/Drag to Jump'}
        </span>
      </div>
    </div>
  );
};
