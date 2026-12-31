import React from 'react';
import { GamePhase, PlayerPlot } from '../types/game';

interface TopHudBarProps {
  phase: GamePhase;
  questionNumber: number;
  totalQuestions: number;
  totalPiecesPlaced: number;
  targetCityPieces: number;
  topPlayers: PlayerPlot[];
  isVertical: boolean;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  phase,
  questionNumber,
  totalQuestions,
  totalPiecesPlaced,
  targetCityPieces,
  topPlayers,
  isVertical,
}) => {
  const completionPct = Math.min(
    100,
    Math.round((totalPiecesPlaced / Math.max(targetCityPieces, 1)) * 100),
  );

  return (
    <header className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex justify-center">
      <div
        className={`pointer-events-auto flex items-center justify-between gap-4 px-4 py-2.5 rounded-2xl bg-white/94 border border-slate-200/90 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.18)] ${
          isVertical ? 'w-full flex-wrap gap-y-2' : 'max-w-[960px] w-full'
        }`}
      >
        {/* Zone 1: Brand + Question Counter */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            Missing Piece
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-mono text-xs sm:text-[13px] font-bold tabular-nums text-indigo-700 whitespace-nowrap">
            {phase === 'LOBBY'
              ? 'Lobby'
              : phase === 'CITY_COMPLETE'
                ? 'City Complete'
                : `Question ${questionNumber} / ${totalQuestions}`}
          </span>
        </div>

        {/* Zone 2: City Completion Bar */}
        <div
          className={`flex items-center gap-2.5 ${
            isVertical ? 'w-full order-3' : 'flex-1 max-w-[260px]'
          }`}
        >
          <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 whitespace-nowrap shrink-0">
            🧩 {totalPiecesPlaced} / {targetCityPieces}
          </span>
          <div className="flex-1 h-2 rounded-full bg-slate-200/90 overflow-hidden min-w-[72px]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 via-indigo-500 to-amber-500 transition-[width] duration-500 ease-out"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <span className="text-[11px] font-mono font-bold tabular-nums text-slate-500 whitespace-nowrap shrink-0">
            {completionPct}%
          </span>
        </div>

        {/* Zone 3: Top 3 Mini-Leaderboard */}
        {!isVertical && (
          <div className="hidden md:flex items-center gap-3 shrink-0">
            {topPlayers.length === 0 ? (
              <span className="text-xs text-slate-500 whitespace-nowrap">
                No builders yet
              </span>
            ) : (
              topPlayers.slice(0, 3).map((p, idx) => (
                <div
                  key={p.plotIndex}
                  className="flex items-center gap-1.5 text-xs whitespace-nowrap"
                >
                  <span className="font-mono font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: p.colorHex }}
                  />
                  <span className="font-semibold text-slate-800 max-w-[76px] truncate">
                    {p.username}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-600">
                    {p.pieces}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </header>
  );
};
