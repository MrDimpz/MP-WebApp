import React, { useEffect, useState } from 'react';
import { Crown, Lock, Users, X } from 'lucide-react';
import type { TileGuesser, TileState } from '../types/game';

interface FeudBoardProps {
  tiles: TileState[];
  isFinalRound: boolean;
  hideFinalScores?: boolean;
  strikesCount: number;
  finalistsRoundScore: number;
  chatRoundScore: number;
  compact?: boolean;
  onHostRevealTile?: (answerId: string) => void;
}

const GuesserAvatarCircle: React.FC<{
  guesser: TileGuesser;
  isFinalRound: boolean;
  compact?: boolean;
}> = ({ guesser, isFinalRound, compact = false }) => {
  const cleanHandle = (guesser.username || '').trim().replace(/^@+/, '').toLowerCase();
  const isLikelyRealHandle =
    Boolean(cleanHandle) &&
    !guesser.id.startsWith('bot-') &&
    !guesser.id.startsWith('local-');
  const proxyUrl = isLikelyRealHandle
    ? `/api/tiktok/avatar/${encodeURIComponent(cleanHandle)}`
    : '';
  const initialSrc = guesser.avatarUrl || proxyUrl;
  const [src, setSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(!initialSrc);

  useEffect(() => {
    const next = guesser.avatarUrl || proxyUrl;
    setSrc(next);
    setFailed(!next);
  }, [guesser.avatarUrl, proxyUrl]);

  const handleError = () => {
    if (proxyUrl && src !== proxyUrl) {
      setSrc(proxyUrl);
      return;
    }
    setFailed(true);
  };

  const sizeClass = compact ? 'w-5 h-5 text-[9px]' : 'w-7 h-7 sm:w-8 sm:h-8 text-[11px]';
  const ringClass = isFinalRound
    ? guesser.isFinalist
      ? 'ring-2 ring-[#F6C915] shadow-[0_0_8px_rgba(246,201,21,0.75)]'
      : 'ring-2 ring-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
    : 'ring-2 ring-[#FFE47A]/90 shadow-[0_2px_6px_rgba(0,0,0,0.55)]';

  if (!failed && src) {
    return (
      <img
        src={src}
        alt={guesser.name}
        title={guesser.name}
        referrerPolicy="no-referrer"
        onError={handleError}
        className={`${sizeClass} rounded-full object-cover ${ringClass} bg-[#2B0944] shrink-0 transition-transform duration-200 hover:scale-110`}
      />
    );
  }

  return (
    <div
      title={guesser.name}
      style={{ backgroundColor: guesser.avatarColor || '#6D28D9' }}
      className={`${sizeClass} rounded-full ${ringClass} flex items-center justify-center font-feud-display font-extrabold text-white uppercase shrink-0 select-none`}
    >
      {(guesser.name || '?').slice(0, 1)}
    </div>
  );
};

export const FeudBoard: React.FC<FeudBoardProps> = ({
  tiles,
  isFinalRound,
  hideFinalScores = false,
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

  const tileHeightClass = compact ? 'h-[60px]' : 'h-[78px] sm:h-[86px]';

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
              <div className="w-full space-y-1.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#440E6E]/90 border border-[#F6C915]/60">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Crown className="w-4 h-4 text-[#F6C915] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        Finalists
                      </span>
                    </div>
                    <span className="font-feud-mono text-sm sm:text-lg font-bold text-[#FFE47A] tabular-nums shrink-0 inline-flex items-center gap-1">
                      {hideFinalScores ? (
                        <>
                          <Lock className="w-3.5 h-3.5 opacity-80" />
                          <span className="text-xs uppercase">Hidden</span>
                        </>
                      ) : (
                        `${finalistsRoundScore} pts`
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-900/80 border border-emerald-400/55">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Users className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        The Chat
                      </span>
                    </div>
                    <span className="font-feud-mono text-sm sm:text-lg font-bold text-emerald-300 tabular-nums shrink-0 inline-flex items-center gap-1">
                      {hideFinalScores ? (
                        <>
                          <Lock className="w-3.5 h-3.5 opacity-80" />
                          <span className="text-xs uppercase">Hidden</span>
                        </>
                      ) : (
                        `${chatRoundScore} pts`
                      )}
                    </span>
                  </div>
                </div>
                {!compact && (
                  <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] font-bold uppercase tracking-wider text-[#D8C5EC]">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#6A1B9A] border border-[#F6C915]" />
                      Finalists Only
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 border border-emerald-300" />
                      Chat Only
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-3.5 h-2.5 rounded-sm border border-[#FFE47A]"
                        style={{
                          background: 'linear-gradient(90deg, #5B1990 50%, #059669 50%)',
                        }}
                      />
                      Both (50/50 Split)
                    </span>
                  </div>
                )}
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
                      compact ? tileHeightClass : `hidden sm:block ${tileHeightClass}`
                    } rounded-xl bg-[#12031E]/75 border border-white/5`}
                    aria-hidden="true"
                  />
                );
              }

              const {
                answer,
                revealed,
                missed,
                hitByNames,
                hitByPlayers = [],
                showGuesserAvatars = false,
                claimedBySide,
              } = tile;
              const canHostClick = Boolean(onHostRevealTile && !revealed && !hideFinalScores);
              const showCompactAvatarsView =
                revealed && !missed && showGuesserAvatars && hitByPlayers.length > 0;

              const isBothSides = isFinalRound && claimedBySide === 'both';
              const isChatOnly = isFinalRound && claimedBySide === 'chat';
              const isFinalistsOnly = isFinalRound && claimedBySide === 'finalists';

              const surfaceClass = missed
                ? 'feud-tile-missed-surface border-[#6B4A8A]/55'
                : isBothSides
                ? 'feud-tile-split-surface border-[#FFE47A]'
                : isChatOnly
                ? 'feud-tile-chat-surface border-emerald-400'
                : isFinalistsOnly
                ? 'feud-tile-finalists-surface border-[#F6C915]'
                : 'feud-tile-revealed-surface border-[#F6C915]';

              const pointsBlockClass = missed
                ? 'bg-[#160524] border-[#6B4A8A]/55 text-[#9E85B8]'
                : isBothSides
                ? 'bg-gradient-to-br from-[#FFE47A] via-[#F6C915] to-emerald-400 border-[#FFF3B0] text-[#110820]'
                : isChatOnly
                ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 border-emerald-200 text-[#052E16]'
                : 'bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] border-[#FFF3B0] text-[#1D0830]';

              const maxAvatars = compact ? 5 : 7;
              const finalistGuessers = isBothSides
                ? hitByPlayers.filter((g) => g.isFinalist)
                : [];
              const chatGuessers = isBothSides
                ? hitByPlayers.filter((g) => !g.isFinalist)
                : [];
              const maxPerSplitSide = compact ? 2 : 3;

              return (
                <div
                  key={answer.id}
                  onClick={canHostClick ? () => onHostRevealTile?.(answer.id) : undefined}
                  title={
                    canHostClick
                      ? `Host click to manually reveal #${answer.rank}`
                      : revealed
                      ? answer.text
                      : `Answer #${answer.rank}`
                  }
                  className={`feud-tile-perspective ${tileHeightClass} ${
                    canHostClick ? 'cursor-pointer group' : ''
                  }`}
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
                      className={`feud-tile-face feud-tile-back rounded-xl border-2 overflow-hidden flex items-stretch ${surfaceClass}`}
                    >
                      {/* Answer text + 5s-delayed profile picture showcase */}
                      <div
                        className={`flex-1 min-w-0 flex flex-col transition-all duration-500 ${
                          showCompactAvatarsView
                            ? compact
                              ? 'justify-between px-2 py-1'
                              : 'justify-between px-3 py-1.5'
                            : compact
                            ? 'justify-center px-2 py-1'
                            : 'justify-center px-3.5 py-2'
                        }`}
                      >
                        {/* Top row: Answer word (starts large & centered, shrinks cleanly into top-left after 5s) */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`font-feud-mono tabular-nums shrink-0 transition-all duration-500 ${
                              showCompactAvatarsView
                                ? 'text-[10px] text-[#FFE47A]/90 font-bold'
                                : 'text-[11px] text-[#D8C5EC]/85'
                            }`}
                          >
                            {answer.rank}.
                          </span>
                          <span
                            className={`font-feud-display font-bold uppercase tracking-wide truncate leading-tight transition-all duration-500 origin-left ${
                              showCompactAvatarsView
                                ? compact
                                  ? 'text-[11px]'
                                  : 'text-xs sm:text-[13px]'
                                : compact
                                ? 'text-sm'
                                : 'text-lg sm:text-xl'
                            } ${missed ? 'text-[#C8B2DE]' : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'}`}
                            title={answer.text}
                          >
                            {answer.text}
                          </span>
                        </div>

                        {/* Remaining space: either initial subtitle (first 5s) OR guesser profile pictures (after 5s) */}
                        {showCompactAvatarsView ? (
                          isBothSides ? (
                            <div className="grid grid-cols-2 gap-1.5 items-center pt-0.5">
                              {/* Left Half: Finalist Player Avatars */}
                              <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                                {finalistGuessers.slice(0, maxPerSplitSide).map((g) => (
                                  <GuesserAvatarCircle
                                    key={g.id}
                                    guesser={g}
                                    isFinalRound={isFinalRound}
                                    compact={compact}
                                  />
                                ))}
                                {finalistGuessers.length > maxPerSplitSide && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#1D0830]/90 border border-[#F6C915]/70 text-[10px] font-extrabold text-[#FFE47A] tabular-nums shrink-0">
                                    +{finalistGuessers.length - maxPerSplitSide}
                                  </span>
                                )}
                              </div>
                              {/* Right Half: Chat Player Avatars */}
                              <div className="flex items-center justify-end gap-1 min-w-0 overflow-hidden">
                                {chatGuessers.slice(0, maxPerSplitSide).map((g) => (
                                  <GuesserAvatarCircle
                                    key={g.id}
                                    guesser={g}
                                    isFinalRound={isFinalRound}
                                    compact={compact}
                                  />
                                ))}
                                {chatGuessers.length > maxPerSplitSide && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#022C22]/90 border border-emerald-300/70 text-[10px] font-extrabold text-emerald-200 tabular-nums shrink-0">
                                    +{chatGuessers.length - maxPerSplitSide}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 pt-0.5 overflow-hidden">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {hitByPlayers.slice(0, maxAvatars).map((g) => (
                                  <GuesserAvatarCircle
                                    key={g.id}
                                    guesser={g}
                                    isFinalRound={isFinalRound}
                                    compact={compact}
                                  />
                                ))}
                              </div>
                              {hitByPlayers.length > maxAvatars && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[#12031E]/85 border border-[#F6C915]/60 text-[10px] font-extrabold text-[#FFE47A] tabular-nums shrink-0">
                                  +{hitByPlayers.length - maxAvatars}
                                </span>
                              )}
                            </div>
                          )
                        ) : (
                          !compact && (
                            <div className="text-[11px] truncate mt-0.5 pl-4">
                              {missed ? (
                                <span className="text-[#9E85B8]">
                                  Unclaimed · 0 pts awarded
                                </span>
                              ) : isBothSides ? (
                                <span className="font-bold text-[#FFF3B0] drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                                  Finalists &amp; Chat · {hitByPlayers.length || hitByNames.length}{' '}
                                  {(hitByPlayers.length || hitByNames.length) === 1
                                    ? 'player'
                                    : 'players'}
                                </span>
                              ) : hitByNames.length > 0 ? (
                                <span
                                  className={
                                    isChatOnly
                                      ? 'text-emerald-200 font-semibold'
                                      : 'text-[#FFE47A] font-semibold'
                                  }
                                >
                                  {isFinalistsOnly
                                    ? hitByNames.length === 1
                                      ? `Finalists · ${hitByNames[0]}`
                                      : `Finalists · ${hitByNames[0]} +${hitByNames.length - 1}`
                                    : isChatOnly
                                    ? hitByNames.length === 1
                                      ? `The Chat · ${hitByNames[0]}`
                                      : `The Chat · ${hitByNames[0]} +${hitByNames.length - 1}`
                                    : hitByNames.length === 1
                                    ? `Guessed by ${hitByNames[0]}`
                                    : `Guessed by ${hitByNames[0]} +${hitByNames.length - 1}`}
                                </span>
                              ) : (
                                <span className="text-[#D8C5EC]">Survey answer</span>
                              )}
                            </div>
                          )
                        )}
                      </div>

                      {/* Iconic Right-Hand Point Block */}
                      <div
                        className={`${
                          compact ? 'w-11' : 'w-16 sm:w-[70px]'
                        } shrink-0 flex flex-col items-center justify-center border-l-2 ${pointsBlockClass}`}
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
