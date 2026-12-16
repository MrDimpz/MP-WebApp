import { useEffect, useState } from 'react';
import { Check, Crown, Eye, Flame, Pause, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type {
  ActiveTurn,
  BoardSize,
  GamePhase,
  PlayerScore,
  QueuedGuess,
  TileMode,
  TileState,
} from '@/flipgrid/shared/types';
import {
  formatPairNumber,
  getColumnLabels,
  getGridDimension,
  getRowLabels,
} from '@/flipgrid/shared/tiles';
import { TileSymbol } from '@/flipgrid/shared/TileSymbol';
import { DecoratedAvatar } from '@/components/decorated-avatar';

interface MemoryBoardProps {
  roundNumber: number;
  phase: GamePhase;
  boardSize: BoardSize;
  tileMode: TileMode;
  tiles: TileState[];
  totalPairs: number;
  matchedPairs: number;
  activeTurn: ActiveTurn | null;
  peeking: boolean;
  queue: QueuedGuess[];
  roundLeaderboard: PlayerScore[];
  nextRoundAt: number | null;
  onSubmitCoords: (coordA: string, coordB: string) => void;
  onTogglePause: () => void;
  onNewRound: () => void;
  isDark?: boolean;
}

export function MemoryBoard({
  roundNumber,
  phase,
  boardSize,
  tileMode,
  tiles,
  totalPairs,
  matchedPairs,
  activeTurn,
  peeking,
  queue,
  roundLeaderboard,
  nextRoundAt,
  onSubmitCoords,
  onTogglePause,
  onNewRound,
  isDark = true,
}: MemoryBoardProps) {
  const [selectedFirst, setSelectedFirst] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const dim = getGridDimension(boardSize);
  const cols = getColumnLabels(boardSize);
  const rows = getRowLabels(boardSize);
  const isCompact = boardSize === 36;

  useEffect(() => {
    setSelectedFirst(null);
  }, [roundNumber, boardSize, phase]);

  useEffect(() => {
    if (!nextRoundAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [nextRoundAt]);

  const tileByCoord = new Map<string, TileState>();
  for (const t of tiles) {
    tileByCoord.set(t.coord, t);
  }

  const handleTileClick = (tile: TileState) => {
    if (phase !== 'PLAYING' || tile.status !== 'hidden') return;
    if (!selectedFirst) {
      setSelectedFirst(tile.coord);
      return;
    }
    if (selectedFirst === tile.coord) {
      setSelectedFirst(null);
      return;
    }
    const first = selectedFirst;
    setSelectedFirst(null);
    onSubmitCoords(first, tile.coord);
  };

  const progressPct = totalPairs > 0 ? Math.round((matchedPairs / totalPairs) * 100) : 0;
  const nextRoundCountdown =
    nextRoundAt && phase === 'ROUND_COMPLETE'
      ? Math.max(0, Math.ceil((nextRoundAt - now) / 1000))
      : null;

  const sampleB = boardSize === 16 ? 'B3' : 'E5';

  return (
    <section
      aria-label="FlipGrid Memory Board"
      className={`relative flex flex-col rounded-2xl border overflow-hidden shadow-xl ${
        isDark
          ? 'bg-[#210738] border-[#D4A437]/45'
          : 'bg-white border-[#D4A437]/60'
      }`}
    >
      {/* Active Turn / Status Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 sm:py-3 border-b ${
          isDark
            ? 'bg-[#19052B]/90 border-[#D4A437]/25'
            : 'bg-[#FAF5FF] border-purple-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {peeking ? (
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#F6C915] truncate">
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Board Peek Active — memorize the pairs!</span>
            </div>
          ) : activeTurn ? (
            <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm">
              <DecoratedAvatar
                handle={activeTurn.username}
                displayName={activeTurn.displayName || activeTurn.username}
                src={activeTurn.avatar}
                alt={activeTurn.displayName || activeTurn.username}
                className="w-6 h-6 border border-[#F6C915]/60 bg-[#2B0944] shrink-0"
                fallbackClassName="bg-gradient-to-br from-[#6D28D9] to-[#3B0764] text-[9px] font-black text-[#FFE47A]"
              />
              <span
                className={`font-bold truncate ${
                  isDark ? 'text-white' : 'text-[#23063A]'
                }`}
              >
                {activeTurn.displayName || activeTurn.username}
              </span>
              <span
                className={`font-mono font-bold tabular-nums shrink-0 ${
                  isDark ? 'text-[#F6C915]' : 'text-purple-700'
                }`}
              >
                {activeTurn.coordA} + {activeTurn.coordB}
              </span>
              {activeTurn.outcome === 'match' ? (
                <span className="inline-flex items-center gap-1 font-extrabold text-emerald-400 shrink-0 tabular-nums">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  +{activeTurn.pointsAwarded}
                  {activeTurn.streak && activeTurn.streak >= 2
                    ? ` (${activeTurn.streak}×)`
                    : ''}
                </span>
              ) : activeTurn.outcome === 'mismatch' ? (
                <span className="font-semibold text-rose-400 shrink-0">No match</span>
              ) : null}
            </div>
          ) : selectedFirst ? (
            <div
              className={`text-xs sm:text-sm truncate ${
                isDark ? 'text-[#E9DDF5]' : 'text-[#23063A]'
              }`}
            >
              Picked{' '}
              <span className="font-mono font-extrabold text-[#F6C915]">
                {selectedFirst}
              </span>{' '}
              — tap a second tile to flip
            </div>
          ) : (
            <div
              className={`text-xs sm:text-sm truncate ${
                isDark ? 'text-[#D6CBE2]' : 'text-purple-900/80'
              }`}
            >
              Type{' '}
              <span
                className={`font-mono font-bold ${
                  isDark ? 'text-[#F6C915]' : 'text-purple-800'
                }`}
              >
                A1 {sampleB}
              </span>{' '}
              in chat or tap 2 tiles
            </div>
          )}
        </div>

        {/* Pairs Progress + Queue */}
        <div
          className={`flex items-center gap-2.5 text-xs font-mono tabular-nums shrink-0 ${
            isDark ? 'text-[#D6CBE2]' : 'text-purple-900/80'
          }`}
        >
          <span>
            <strong className={isDark ? 'text-[#F6C915]' : 'text-purple-900'}>
              {matchedPairs}
            </strong>
            /{totalPairs} pairs
          </span>
          {queue.length > 0 && (
            <>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span className="text-emerald-400 font-semibold">
                {queue.length} queued
              </span>
            </>
          )}
        </div>
      </div>

      {/* Slim Gold Progress Track */}
      <div
        className={`h-1 w-full ${isDark ? 'bg-[#120320]' : 'bg-purple-100'}`}
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Board completion progress"
      >
        <div
          className="h-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-emerald-400 transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Board Surface */}
      <div
        className={`relative p-2.5 sm:p-5 flex-1 flex items-center justify-center ${
          isDark
            ? 'bg-[radial-gradient(circle_at_50%_30%,#340D57_0%,#1A052C_70%,#12031F_100%)]'
            : 'bg-gradient-to-b from-purple-50 to-amber-50/40'
        }`}
      >
        <div className={`w-full mx-auto ${isCompact ? 'max-w-[580px]' : 'max-w-[520px]'}`}>
          {/* Column Header Row */}
          <div
            className={`grid items-center mb-1.5 sm:mb-2 ${
              isCompact ? 'gap-1 sm:gap-2' : 'gap-1.5 sm:gap-2.5'
            }`}
            style={{
              gridTemplateColumns: `${isCompact ? '18px' : '22px'} repeat(${dim}, minmax(0, 1fr))`,
            }}
          >
            <div aria-hidden="true" />
            {cols.map((colLabel) => (
              <div
                key={colLabel}
                className={`text-center font-mono font-extrabold tracking-wider select-none ${
                  isCompact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                } ${isDark ? 'text-[#F6C915]' : 'text-purple-900'}`}
              >
                {colLabel}
              </div>
            ))}
          </div>

          {/* Grid Rows */}
          <div className={isCompact ? 'space-y-1 sm:space-y-2' : 'space-y-1.5 sm:space-y-2.5'}>
            {rows.map((rowNum) => (
              <div
                key={rowNum}
                className={`grid items-center ${
                  isCompact ? 'gap-1 sm:gap-2' : 'gap-1.5 sm:gap-2.5'
                }`}
                style={{
                  gridTemplateColumns: `${isCompact ? '18px' : '22px'} repeat(${dim}, minmax(0, 1fr))`,
                }}
              >
                {/* Row Coordinate Label */}
                <div
                  className={`text-center font-mono font-extrabold select-none tabular-nums ${
                    isCompact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                  } ${isDark ? 'text-[#F6C915]' : 'text-purple-900'}`}
                >
                  {rowNum}
                </div>

                {/* Tiles */}
                {cols.map((colLabel) => {
                  const coord = `${colLabel}${rowNum}`;
                  const tile = tileByCoord.get(coord);
                  if (!tile) return null;

                  const isMatched = tile.status === 'matched';
                  const isFlipped = tile.status === 'flipped' || isMatched || peeking;
                  const isSelectedFirst = selectedFirst === coord && tile.status === 'hidden';
                  const isActiveCoord =
                    activeTurn !== null &&
                    (activeTurn.coordA === coord || activeTurn.coordB === coord);
                  const isActiveMatch = isActiveCoord && activeTurn?.outcome === 'match';
                  const isActiveMismatch = isActiveCoord && activeTurn?.outcome === 'mismatch';

                  const frontBorderClass = isMatched
                    ? 'border-emerald-400 bg-emerald-50 ring-1 ring-emerald-400/35'
                    : isActiveMatch
                      ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-400/50'
                      : isActiveMismatch
                        ? 'border-rose-400 bg-rose-50 ring-2 ring-rose-400/40'
                        : 'border-[#F6C915] bg-[#FFFDF7]';

                  return (
                    <button
                      key={coord}
                      type="button"
                      disabled={phase !== 'PLAYING' || tile.status !== 'hidden'}
                      onClick={() => handleTileClick(tile)}
                      aria-label={
                        isMatched
                          ? `Tile ${coord}, matched${tile.matchedBy ? ` by ${tile.matchedBy}` : ''}`
                          : isFlipped
                            ? `Tile ${coord}, revealed`
                            : `Tile ${coord}, hidden`
                      }
                      className={`fg-tile-perspective aspect-square w-full min-h-[42px] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F6C915] ${
                        tile.status === 'hidden' && phase === 'PLAYING'
                          ? 'cursor-pointer'
                          : 'cursor-default'
                      }`}
                    >
                      <div className={`fg-tile-inner ${isFlipped ? 'fg-is-flipped' : ''}`}>
                        {/* Face-Down Card Back (Royal Plum & Gold) */}
                        <div
                          className={`fg-tile-face flex flex-col items-center justify-center rounded-lg sm:rounded-xl border transition-all duration-150 ${
                            isSelectedFirst
                              ? 'border-[#F6C915] bg-gradient-to-b from-[#6B21A8] to-[#3B0764] ring-2 ring-[#F6C915] shadow-[0_0_16px_rgba(246,201,21,0.4)]'
                              : isDark
                                ? 'border-[#D4A437]/50 bg-gradient-to-b from-[#461370] to-[#280844] hover:border-[#F6C915] hover:from-[#581C87] hover:to-[#340A59] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_10px_rgba(0,0,0,0.35)]'
                                : 'border-[#D4A437]/80 bg-gradient-to-b from-[#3E0F64] to-[#23063A] hover:border-[#F6C915] shadow-md'
                          }`}
                        >
                          <span
                            className={`font-mono font-extrabold tracking-tight select-none tabular-nums ${
                              isCompact
                                ? 'text-xs sm:text-base'
                                : 'text-lg sm:text-2xl'
                            } ${isSelectedFirst ? 'text-white' : 'text-[#F6C915]'}`}
                          >
                            {coord}
                          </span>
                          {!isCompact && (
                            <span
                              className={`hidden sm:block mt-0.5 text-[9px] font-bold uppercase tracking-widest ${
                                isSelectedFirst ? 'text-[#FFE47A]' : 'text-[#D6CBE2]/60'
                              }`}
                            >
                              {isSelectedFirst ? 'Picked' : 'Flip'}
                            </span>
                          )}
                        </div>

                        {/* Face-Up Revealed Card */}
                        <div
                          className={`fg-tile-face fg-tile-face-front flex flex-col items-center justify-center rounded-lg sm:rounded-xl border-2 shadow-md ${frontBorderClass}`}
                        >
                          <span
                            className={`absolute top-1 left-1.5 font-mono font-bold leading-none tabular-nums ${
                              isCompact ? 'text-[8px] sm:text-[10px]' : 'text-[10px] sm:text-[11px]'
                            } ${isMatched ? 'text-emerald-700' : 'text-purple-700/70'}`}
                          >
                            {coord}
                          </span>

                          {isMatched && (
                            <span
                              className="absolute top-1 right-1 text-emerald-600"
                              aria-hidden="true"
                            >
                              <Check
                                className={isCompact ? 'w-2.5 h-2.5 sm:w-3 sm:h-3' : 'w-3.5 h-3.5'}
                                strokeWidth={3}
                              />
                            </span>
                          )}

                          {tileMode === 'symbols' ? (
                            <TileSymbol
                              pairId={tile.pairId}
                              compact={isCompact}
                              hideLabel={isCompact && isMatched && Boolean(tile.matchedBy)}
                            />
                          ) : (
                            <span
                              className={`font-extrabold font-mono tabular-nums tracking-tight leading-none select-none ${
                                isCompact
                                  ? 'text-lg sm:text-3xl'
                                  : 'text-2xl sm:text-5xl'
                              } ${isMatched ? 'text-emerald-900' : 'text-[#23063A]'}`}
                            >
                              {formatPairNumber(tile.pairId)}
                            </span>
                          )}

                          {isMatched && tile.matchedBy && (
                            <span
                              className={`absolute bottom-0.5 sm:bottom-1 inset-x-1 text-center truncate font-bold leading-tight text-emerald-800 ${
                                isCompact ? 'text-[8px] sm:text-[9px]' : 'text-[9px] sm:text-[11px]'
                              }`}
                            >
                              {tile.matchedBy}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Paused Overlay */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#12031F]/80 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-sm rounded-2xl border-2 border-[#D4A437] bg-[#23063A] p-6 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F6C915]/15 text-[#F6C915]">
                <Pause className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-extrabold text-white">
                Round {roundNumber} Paused
              </h2>
              <p className="mt-1.5 text-sm text-[#D6CBE2]">
                Chat guesses are paused until the host resumes play.
              </p>
              <button
                type="button"
                onClick={onTogglePause}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] px-5 py-2.5 text-sm font-extrabold text-[#1D0830] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Resume Round
              </button>
            </div>
          </div>
        )}

        {/* Jazzed-Up Round Complete Victory Podium Overlay */}
        {phase === 'ROUND_COMPLETE' && (() => {
          const champion = roundLeaderboard[0];
          const runnersUp = roundLeaderboard.slice(1, 3);
          const honorable = roundLeaderboard.slice(3, 5);
          const championName = champion ? champion.displayName || champion.username : '';
          const championAcc =
            champion && champion.attempts > 0
              ? Math.round((champion.matches / champion.attempts) * 100)
              : 0;

          return (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0C0216]/88 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
              <div className="relative w-full max-w-lg rounded-2xl p-[2px] bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#7A5311] shadow-[0_24px_70px_rgba(0,0,0,0.85),0_0_50px_rgba(246,201,21,0.28)]">
                <div className="relative rounded-[14px] bg-gradient-to-b from-[#340C59] via-[#21063A] to-[#130321] p-4 sm:p-6 overflow-hidden">
                  {/* Subtle Gold Spotlight Aura behind 1st Place */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-56 rounded-full bg-[radial-gradient(circle,rgba(246,201,21,0.34)_0%,rgba(246,201,21,0.08)_45%,transparent_72%)] blur-xl"
                  />

                  {/* Top Eyebrow */}
                  <div className="relative flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-widest text-emerald-300">
                      <Sparkles className="w-3.5 h-3.5 text-[#F6C915]" />
                      Round {roundNumber} Cleared
                    </span>
                    <span className="font-mono font-bold text-[#D6CBE2] tabular-nums">
                      {totalPairs}/{totalPairs} Pairs
                    </span>
                  </div>

                  {/* 1st Place Champion Hero Spotlight */}
                  {champion ? (
                    <div className="relative mt-3.5 rounded-2xl border-2 border-[#F6C915]/80 bg-gradient-to-b from-[#4B1478]/95 via-[#320B53]/95 to-[#21063A]/95 p-4 sm:p-5 text-center shadow-[0_0_36px_rgba(246,201,21,0.25),inset_0_1px_0_rgba(255,228,122,0.45)]">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] text-[11px] font-black uppercase tracking-widest shadow-lg">
                        <Crown className="w-3.5 h-3.5" />
                        <span>1st Place · Round Champion</span>
                      </div>

                      <div className="mt-3 flex flex-col items-center">
                        <div className="relative">
                          <div
                            aria-hidden="true"
                            className="absolute -inset-2 rounded-full bg-gradient-to-tr from-[#F6C915] via-[#FFE47A] to-amber-500 opacity-50 blur-md animate-pulse"
                          />
                          <DecoratedAvatar
                            handle={champion.username}
                            displayName={championName}
                            src={champion.avatar}
                            alt={championName}
                            hatScale={1.15}
                            className="relative w-16 h-16 sm:w-20 sm:h-20 border-[3px] border-[#F6C915] bg-[#24073D] shadow-[0_0_24px_rgba(246,201,21,0.55)]"
                            fallbackClassName="bg-gradient-to-br from-[#9333EA] to-[#4C1D95] text-2xl font-black text-[#FFE47A]"
                          />
                        </div>

                        <h2 className="mt-2.5 text-xl sm:text-2xl font-black tracking-tight text-white truncate max-w-full drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
                          {championName}
                        </h2>

                        <div className="mt-1.5 flex items-baseline justify-center gap-1.5">
                          <span className="font-mono text-3xl sm:text-4xl font-black tabular-nums bg-gradient-to-b from-[#FFF3B0] via-[#F6C915] to-[#D4A437] bg-clip-text text-transparent">
                            {champion.score.toLocaleString()}
                          </span>
                          <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                            pts
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-mono tabular-nums">
                          <span className="px-2.5 py-1 rounded-lg bg-black/35 border border-[#F6C915]/30 text-emerald-300 font-bold">
                            {champion.matches} {champion.matches === 1 ? 'Pair' : 'Pairs'}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-black/35 border border-white/15 text-[#E9DDF5] font-bold">
                            {championAcc}% Acc
                          </span>
                          {champion.bestStreak >= 2 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-[#FFE47A] font-bold">
                              <Flame className="w-3.5 h-3.5 text-amber-400" />
                              {champion.bestStreak}× Streak
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="relative mt-4 text-center py-4">
                      <Trophy className="w-10 h-10 text-[#F6C915] mx-auto mb-2" />
                      <h2 className="text-2xl font-black text-white">Board Complete!</h2>
                    </div>
                  )}

                  {/* #2 & #3 Podium Runner-Up Cards */}
                  {runnersUp.length > 0 && (
                    <div
                      className={`relative mt-3 grid gap-2 ${
                        runnersUp.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      {runnersUp.map((player, idx) => {
                        const rank = idx + 2;
                        const name = player.displayName || player.username;
                        const isSecond = rank === 2;
                        return (
                          <div
                            key={player.username}
                            className={`rounded-xl border p-2.5 sm:p-3 flex items-center gap-2.5 min-w-0 ${
                              isSecond
                                ? 'bg-gradient-to-b from-slate-200/12 to-[#1D0632]/90 border-slate-300/45'
                                : 'bg-gradient-to-b from-amber-500/12 to-[#1D0632]/90 border-amber-500/45'
                            }`}
                          >
                            <div className="relative shrink-0">
                              <DecoratedAvatar
                                handle={player.username}
                                displayName={name}
                                src={player.avatar}
                                alt={name}
                                className={`w-10 h-10 border-2 ${
                                  isSecond ? 'border-slate-300' : 'border-amber-500'
                                } bg-[#24073D]`}
                                fallbackClassName="bg-[#3D1260] text-xs font-black text-white"
                              />
                              <span
                                className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shadow ${
                                  isSecond
                                    ? 'bg-slate-200 text-[#1D0830]'
                                    : 'bg-amber-500 text-[#1D0830]'
                                }`}
                              >
                                {rank}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C8B2DE]">
                                {isSecond ? '2nd Place' : '3rd Place'}
                              </div>
                              <div className="text-sm font-extrabold text-white truncate">
                                {name}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums">
                                <span className="font-extrabold text-[#FFE47A]">
                                  {player.score.toLocaleString()}
                                </span>
                                <span className="text-[#B5A1CC] text-[11px]">
                                  · {player.matches}p
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Compact #4 & #5 Mentions */}
                  {honorable.length > 0 && (
                    <div className="relative mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs">
                      {honorable.map((player, idx) => {
                        const name = player.displayName || player.username;
                        return (
                          <div
                            key={player.username}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/30 border border-white/10"
                          >
                            <span className="font-mono font-bold text-[#B5A1CC]">#{idx + 4}</span>
                            <DecoratedAvatar
                              handle={player.username}
                              displayName={name}
                              src={player.avatar}
                              alt={name}
                              className="w-4 h-4 border border-white/25"
                              fallbackClassName="bg-[#3D1260] text-[8px] font-bold text-white"
                            />
                            <span className="font-bold text-white max-w-[100px] truncate">
                              {name}
                            </span>
                            <span className="font-mono font-bold text-[#FFE47A] tabular-nums">
                              {player.score.toLocaleString()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Footer CTA */}
                  <div className="relative mt-4 pt-3 border-t border-white/15 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#D6CBE2] font-mono tabular-nums">
                      {nextRoundCountdown !== null
                        ? `Next round in ${nextRoundCountdown}s`
                        : 'Ready for next round'}
                    </span>
                    <button
                      type="button"
                      onClick={onNewRound}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] px-4 py-2 text-sm font-extrabold text-[#1D0830] shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" />
                      New Round
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </section>
  );
}
