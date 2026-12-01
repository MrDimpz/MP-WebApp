import React from 'react';
import { Crown, Users, X } from 'lucide-react';
import type { TileState } from '../types/game';

interface FeudBoardProps {
  tiles: TileState[];
  isFinalRound: boolean;
  strikesCount: number;
  finalistsRoundScore: number;
  chatRoundScore: number;
  compact?: boolean;
  onHostRevealTile?: (answerId: string) => void;
}

export const FeudBoard: React.FC<FeudBoardProps> = ({
  tiles,
  isFinalRound,
  strikesCount,
  finalistsRoundScore,
  chatRoundScore,
  compact = false,
  onHostRevealTile,
}) => {
  // Classic Family Feud 2-column vertical ordering:
  // Column 1 gets ranks 1..half, Column 2 gets ranks half+1..N
  const rowCount = isFinalRound ? 5 : Math.ceil(tiles.length / 2);
  const leftCol = tiles.slice(0, rowCount);
  const rightCol = tiles.slice(rowCount);

  const slots: Array<TileState | null> = [];
  for (let r = 0; r < rowCount; r++) {
    slots.push(leftCol[r] ?? null);
    slots.push(rightCol[r] ?? null);
  }

  const revealedPoints = tiles
    .filter((t) => t.revealed && !t.missed)
    .reduce((sum, t) => sum + t.answer.points, 0);
  const revealedCount = tiles.filter((t) => t.revealed && !t.missed).length;

  const bulbCount = compact ? 14 : 18;
  const bulbIndices = Array.from({ length: bulbCount }, (_, i) => i);

  return (
    <div className="w-full">
      {/* Missing Piece Brushed Gold Studio Bezel */}
      <div className="feud-gold-bezel rounded-2xl p-[3px] sm:p-1">
        <div
          className={`bg-gradient-to-b from-[#23073B] via-[#170428] to-[#11021D] rounded-[14px] relative overflow-hidden ${
            compact ? 'px-2.5 py-2.5' : 'px-3.5 py-3.5 sm:px-5 sm:py-4'
          }`}
        >
          {/* Subtle Missing Piece Emblem Watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.07]"
          >
            <img
              src="/assets/aistudio/3d_logo_944e5372.png"
              alt=""
              className="w-56 h-56 object-contain"
            />
          </div>

          {/* Top marquee chase bulbs */}
          <div
            className={`relative z-10 flex items-center justify-between px-2 ${
              compact ? 'mb-2' : 'mb-3'
            }`}
            aria-hidden="true"
          >
            {bulbIndices.map((idx) => (
              <span
                key={`top-bulb-${idx}`}
                className={`w-1.5 h-1.5 rounded-full bg-[#FFE47A] shadow-[0_0_8px_#F6C915] ${
                  idx % 2 === 0 ? 'feud-studio-bulb' : 'feud-studio-bulb-alt'
                }`}
              />
            ))}
          </div>

          {/* Board Sub-header: Survey Pot + Strikes (Main) OR Finalists vs Chat Duel (Final) */}
          <div
            className={`relative z-10 flex flex-wrap items-center justify-between gap-2 ${
              compact ? 'mb-2.5' : 'mb-3.5'
            }`}
          >
            {!isFinalRound ? (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="px-3 py-1 rounded-lg bg-[#12031E]/90 border border-[#F6C915]/45 flex items-baseline gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#D8C5EC]">
                      Board Pot
                    </span>
                    <span className="font-feud-mono text-base sm:text-lg font-bold text-[#FFE47A] tabular-nums">
                      {revealedPoints}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#C8B2DE] tabular-nums">
                    {revealedCount}/{tiles.length} revealed
                  </span>
                </div>

                {/* Strike indicators */}
                <div
                  className="flex items-center gap-1.5"
                  aria-label={`${strikesCount} of 3 strikes`}
                >
                  <span className="text-xs font-semibold text-[#C8B2DE] mr-0.5">
                    Strikes
                  </span>
                  {[1, 2, 3].map((strikeNum) => {
                    const active = strikesCount >= strikeNum;
                    return (
                      <div
                        key={strikeNum}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all duration-200 ${
                          active
                            ? 'bg-[#DC2626] border-[#FCA5A5] text-white shadow-[0_0_14px_rgba(220,38,38,0.75)]'
                            : 'bg-[#260740] border-[#F6C915]/25 text-[#6E4D8E]'
                        }`}
                      >
                        <X className="w-4 h-4 stroke-[3]" />
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="w-full grid grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#340A54]/95 border border-[#F6C915]/55">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Crown className="w-4 h-4 text-[#F6C915] shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-white truncate">
                      Finalists
                    </span>
                  </div>
                  <span className="font-feud-mono text-sm sm:text-lg font-bold text-[#FFE47A] tabular-nums shrink-0">
                    {finalistsRoundScore} pts
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-950/75 border border-emerald-400/45">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Users className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-white truncate">
                      The Chat
                    </span>
                  </div>
                  <span className="font-feud-mono text-sm sm:text-lg font-bold text-emerald-300 tabular-nums shrink-0">
                    {chatRoundScore} pts
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 2-Column Survey Tile Grid */}
          <div
            className={`relative z-10 grid ${
              compact
                ? 'grid-cols-2 gap-1.5'
                : 'grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3'
            }`}
          >
            {slots.map((tile, slotIdx) => {
              if (!tile) {
                return (
                  <div
                    key={`empty-${slotIdx}`}
                    className={`${
                      compact ? 'h-[52px]' : 'hidden sm:block h-[66px] sm:h-[72px]'
                    } rounded-xl bg-[#12031E]/75 border border-white/5`}
                    aria-hidden="true"
                  />
                );
              }

              const { answer, revealed, missed, hitByNames, claimedBySide } = tile;
              const canHostClick = Boolean(onHostRevealTile && !revealed);

              return (
                <div
                  key={answer.id}
                  onClick={canHostClick ? () => onHostRevealTile?.(answer.id) : undefined}
                  title={
                    canHostClick
                      ? `Host click to manually reveal #${answer.rank}`
                      : answer.text
                  }
                  className={`feud-tile-perspective ${
                    compact ? 'h-[52px]' : 'h-[66px] sm:h-[72px]'
                  } ${canHostClick ? 'cursor-pointer group' : ''}`}
                >
                  <div className={`feud-tile-inner ${revealed ? 'is-flipped' : ''}`}>
                    {/* FRONT FACE: Numbered Unrevealed Royal Plum Tile */}
                    <div className="feud-tile-face feud-tile-front-surface rounded-xl border-2 border-[#9333EA]/60 group-hover:border-[#F6C915]/85 transition-colors flex items-center justify-center">
                      <div
                        className={`${
                          compact ? 'w-9 h-7' : 'w-12 h-9 sm:w-14 sm:h-10'
                        } rounded-full bg-gradient-to-b from-[#6D28D9] to-[#2B0944] border-2 border-[#F6C915]/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.28)] flex items-center justify-center`}
                      >
                        <span
                          className={`font-feud-display font-bold text-[#FFE47A] tabular-nums leading-none ${
                            compact ? 'text-base' : 'text-xl sm:text-2xl'
                          }`}
                        >
                          {answer.rank}
                        </span>
                      </div>
                    </div>

                    {/* BACK FACE: Revealed Survey Answer */}
                    <div
                      className={`feud-tile-face feud-tile-back rounded-xl border-2 overflow-hidden flex items-stretch ${
                        missed
                          ? 'feud-tile-missed-surface border-[#6B4A8A]/55'
                          : claimedBySide === 'chat'
                          ? 'feud-tile-chat-surface border-emerald-400'
                          : 'feud-tile-revealed-surface border-[#F6C915]'
                      }`}
                    >
                      {/* Answer text + attribution */}
                      <div
                        className={`flex-1 min-w-0 flex flex-col justify-center ${
                          compact ? 'px-2 py-1' : 'px-3.5 py-2'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-feud-mono text-[11px] text-[#D8C5EC]/80 tabular-nums shrink-0">
                            {answer.rank}.
                          </span>
                          <span
                            className={`font-feud-display font-bold uppercase tracking-wide truncate leading-tight ${
                              compact ? 'text-sm' : 'text-lg sm:text-xl'
                            } ${missed ? 'text-[#C8B2DE]' : 'text-white'}`}
                            title={answer.text}
                          >
                            {answer.text}
                          </span>
                        </div>
                        {!compact && (
                          <div className="text-[11px] truncate mt-0.5 pl-4">
                            {missed ? (
                              <span className="text-[#9E85B8]">
                                Unclaimed · 0 pts awarded
                              </span>
                            ) : hitByNames.length > 0 ? (
                              <span
                                className={
                                  claimedBySide === 'chat'
                                    ? 'text-emerald-200 font-semibold'
                                    : 'text-[#FFE47A] font-semibold'
                                }
                              >
                                {claimedBySide === 'finalists'
                                  ? `Finalists · ${hitByNames[0]}`
                                  : claimedBySide === 'chat'
                                  ? `The Chat · ${hitByNames[0]}`
                                  : hitByNames.length === 1
                                  ? `Hit by ${hitByNames[0]}`
                                  : `Hit by ${hitByNames[0]} +${hitByNames.length - 1}`}
                              </span>
                            ) : (
                              <span className="text-[#D8C5EC]">Survey answer</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Iconic Right-Hand Brushed Gold Point Block */}
                      <div
                        className={`${
                          compact ? 'w-11' : 'w-16 sm:w-[70px]'
                        } shrink-0 flex flex-col items-center justify-center border-l-2 ${
                          missed
                            ? 'bg-[#160524] border-[#6B4A8A]/55 text-[#9E85B8]'
                            : claimedBySide === 'chat'
                            ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 border-emerald-200 text-[#052E16]'
                            : 'bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] border-[#FFF3B0] text-[#1D0830]'
                        }`}
                      >
                        <span
                          className={`font-feud-display font-bold tabular-nums leading-none ${
                            compact ? 'text-lg' : 'text-2xl sm:text-[26px]'
                          }`}
                        >
                          {answer.points}
                        </span>
                        {missed && !compact && (
                          <span className="text-[9px] uppercase tracking-wider font-bold text-[#9E85B8] mt-0.5">
                            0 pts
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom marquee bulbs */}
          <div
            className={`relative z-10 flex items-center justify-between px-2 ${
              compact ? 'mt-2' : 'mt-3'
            }`}
            aria-hidden="true"
          >
            {bulbIndices.map((idx) => (
              <span
                key={`bot-bulb-${idx}`}
                className={`w-1.5 h-1.5 rounded-full bg-[#FFE47A] shadow-[0_0_8px_#F6C915] ${
                  idx % 2 === 1 ? 'feud-studio-bulb' : 'feud-studio-bulb-alt'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
