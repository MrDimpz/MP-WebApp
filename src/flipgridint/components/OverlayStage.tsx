import { Check, Crown, Eye, Flame, Sparkles, Trophy } from 'lucide-react';
import type { FlipGridOverlaySnapshot } from '@/flipgrid/shared/types';
import {
  formatPairNumber,
  getColumnLabels,
  getGridDimension,
  getRowLabels,
} from '@/flipgrid/shared/tiles';
import { TileSymbol } from '@/flipgrid/shared/TileSymbol';
import type { OverlayBackgroundMode } from '@/lib/live-overlay';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { OverlayAllTimeScoreboard } from '@/components/interactive-games/overlay-all-time-scoreboard';

interface OverlayStageProps {
  snapshot: FlipGridOverlaySnapshot | null;
  bgMode: OverlayBackgroundMode;
}

export function OverlayStage({ snapshot, bgMode }: OverlayStageProps) {
  const bgStyle =
    bgMode === 'transparent' ? 'bg-transparent' : 'bg-[#12031F]';

  if (!snapshot) {
    return (
      <div
        className={`min-h-screen w-full flex items-center justify-center p-4 ${bgStyle}`}
      >
        <div className="w-full max-w-[680px] rounded-2xl border-2 border-[#D4A437] bg-[#1D0533]/95 p-8 text-center shadow-2xl">
          <img
            src="/brand-logo.png"
            alt="The Missing Piece"
            className="w-12 h-12 rounded-full mx-auto mb-3 object-contain"
          />
          <h1 className="text-2xl font-extrabold text-[#F6C915]">
            FlipGrid Live Overlay
          </h1>
          <p className="mt-2 text-sm text-[#D6CBE2]">
            Waiting for live host board sync... Open FlipGrid Live in your host tab to
            broadcast automatically.
          </p>
        </div>
      </div>
    );
  }

  const dim = getGridDimension(snapshot.boardSize);
  const cols = getColumnLabels(snapshot.boardSize);
  const rows = getRowLabels(snapshot.boardSize);
  const isCompact = snapshot.boardSize === 36;
  const tileByCoord = new Map(snapshot.tiles.map((t) => [t.coord, t]));
  const sampleB = snapshot.boardSize === 16 ? 'B3' : 'E5';
  const progressPct =
    snapshot.totalPairs > 0
      ? Math.round((snapshot.matchedPairs / snapshot.totalPairs) * 100)
      : 0;

  const champion = snapshot.roundLeaderboard[0];
  const runnersUp = snapshot.roundLeaderboard.slice(1, 3);
  const championName = champion ? champion.displayName || champion.username : '';

  return (
    <div
      className={`min-h-screen w-full flex items-center justify-center p-2 sm:p-3 overflow-hidden ${bgStyle}`}
    >
      <div className="relative w-full max-w-[700px] rounded-2xl border-2 border-[#D4A437] bg-[#082015]/96 text-white shadow-2xl overflow-hidden flex flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 z-20 h-[3px] bg-gradient-to-r from-[#B91C1C] via-[#F6C915] to-[#15803D]"
        />
        {/* Compact Branded Overlay Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 bg-gradient-to-r from-[#0F3524] via-[#7F1D1D]/85 to-[#0F3524] border-b border-[#D4A437]/45">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-8 h-8 rounded-full object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-base font-extrabold tracking-tight text-[#F6C915] leading-none truncate">
                FLIPGRID LIVE ❄
              </div>
              <div className="text-[11px] font-bold text-[#CBE3D4] mt-0.5 truncate">
                Round {snapshot.roundNumber} · {dim}×{dim}{' '}
                {snapshot.tileMode === 'symbols' ? 'Symbols' : 'Numbers'}
              </div>
            </div>
          </div>

          <div className="text-right font-mono tabular-nums shrink-0">
            <div className="text-sm font-extrabold text-[#F6C915]">
              {snapshot.matchedPairs}/{snapshot.totalPairs} PAIRS
            </div>
            <div className="text-[10px] font-bold text-emerald-300">
              TYPE e.g. A1 {sampleB}
            </div>
          </div>
        </div>

        {/* Turn Status Banner */}
        <div className="px-4 py-2 bg-[#140323] border-b border-white/10 flex items-center justify-between gap-3 text-xs sm:text-sm min-h-[40px]">
          {snapshot.peeking ? (
            <span className="inline-flex items-center gap-1.5 font-extrabold text-[#F6C915]">
              <Eye className="w-4 h-4" />
              BOARD PEEK ACTIVE — MEMORIZE!
            </span>
          ) : snapshot.activeTurn ? (
            <div className="flex items-center gap-2 min-w-0">
              <DecoratedAvatar
                handle={snapshot.activeTurn.username}
                displayName={snapshot.activeTurn.displayName || snapshot.activeTurn.username}
                src={snapshot.activeTurn.avatar}
                alt={snapshot.activeTurn.displayName || snapshot.activeTurn.username}
                className="w-6 h-6 border border-[#F6C915]/60 bg-[#2B0944] shrink-0"
                fallbackClassName="bg-gradient-to-br from-[#6D28D9] to-[#3B0764] text-[9px] font-black text-[#FFE47A]"
              />
              <span className="font-extrabold text-white truncate">
                {snapshot.activeTurn.displayName || snapshot.activeTurn.username}
              </span>
              <span className="font-mono font-extrabold text-[#F6C915] shrink-0">
                {snapshot.activeTurn.coordA} + {snapshot.activeTurn.coordB}
              </span>
              {snapshot.activeTurn.outcome === 'match' ? (
                <span className="inline-flex items-center gap-1 font-extrabold text-emerald-400 shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />+{snapshot.activeTurn.pointsAwarded}
                  {snapshot.activeTurn.streak && snapshot.activeTurn.streak >= 2
                    ? ` (${snapshot.activeTurn.streak}×)`
                    : ''}
                </span>
              ) : snapshot.activeTurn.outcome === 'mismatch' ? (
                <span className="font-bold text-rose-400 shrink-0">No match</span>
              ) : null}
            </div>
          ) : (
            <span className="text-[#D6CBE2] font-semibold truncate">
              Type two coordinates in chat (e.g. A1 {sampleB}) to flip &amp; score!
            </span>
          )}

          {snapshot.queueCount > 0 && (
            <span className="font-mono text-xs font-bold text-emerald-300 shrink-0 tabular-nums">
              {snapshot.queueCount} queued
            </span>
          )}
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full bg-[#10021C]">
          <div
            className="h-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-emerald-400 transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Board Grid */}
        <div className="relative p-3 bg-[radial-gradient(circle_at_50%_30%,#14452E_0%,#092217_75%,#05140D_100%)]">
          <div className="w-full max-w-[500px] mx-auto">
            <div
              className={`grid items-center mb-1.5 ${isCompact ? 'gap-1.5' : 'gap-2'}`}
              style={{
                gridTemplateColumns: `20px repeat(${dim}, minmax(0, 1fr))`,
              }}
            >
              <div aria-hidden="true" />
              {cols.map((col) => (
                <div
                  key={col}
                  className="text-center font-mono text-xs font-extrabold text-[#F6C915]"
                >
                  {col}
                </div>
              ))}
            </div>

            <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
              {rows.map((rowNum) => (
                <div
                  key={rowNum}
                  className={`grid items-center ${isCompact ? 'gap-1.5' : 'gap-2'}`}
                  style={{
                    gridTemplateColumns: `20px repeat(${dim}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="text-center font-mono text-xs font-extrabold text-[#F6C915] tabular-nums">
                    {rowNum}
                  </div>
                  {cols.map((col) => {
                    const coord = `${col}${rowNum}`;
                    const tile = tileByCoord.get(coord);
                    if (!tile) return null;
                    const isMatched = tile.status === 'matched';
                    const isFlipped = tile.status === 'flipped' || isMatched || snapshot.peeking;
                    const isActive =
                      snapshot.activeTurn !== null &&
                      (snapshot.activeTurn.coordA === coord ||
                        snapshot.activeTurn.coordB === coord);

                    const frontBorder = isMatched
                      ? 'border-emerald-400 bg-emerald-50'
                      : isActive && snapshot.activeTurn?.outcome === 'match'
                        ? 'border-emerald-400 bg-emerald-50'
                        : isActive && snapshot.activeTurn?.outcome === 'mismatch'
                          ? 'border-rose-400 bg-rose-50'
                          : 'border-[#F6C915] bg-[#FFFDF7]';

                    return (
                      <div key={coord} className="fg-tile-perspective aspect-square w-full">
                        <div className={`fg-tile-inner ${isFlipped ? 'fg-is-flipped' : ''}`}>
                          <div className="fg-tile-face flex items-center justify-center rounded-xl border border-[#D4A437]/55 bg-gradient-to-b from-[#991B1B] to-[#5F1010] shadow-md">
                            <span
                              className={`font-mono font-extrabold text-[#F6C915] tabular-nums ${
                                isCompact ? 'text-sm' : 'text-xl'
                              }`}
                            >
                              {coord}
                            </span>
                          </div>
                          <div
                            className={`fg-tile-face fg-tile-face-front flex flex-col items-center justify-center rounded-xl border-2 shadow-md ${frontBorder}`}
                          >
                            <span
                              className={`absolute top-1 left-1.5 font-mono font-bold leading-none ${
                                isCompact ? 'text-[9px]' : 'text-[10px]'
                              } ${isMatched ? 'text-emerald-700' : 'text-[#991B1B]/80'}`}
                            >
                              {coord}
                            </span>
                            {isMatched && (
                              <span className="absolute top-1 right-1 text-emerald-600">
                                <Check className="w-3 h-3" strokeWidth={3} />
                              </span>
                            )}
                            {snapshot.tileMode === 'symbols' ? (
                              <TileSymbol
                                pairId={tile.pairId}
                                compact={isCompact}
                                hideLabel={isCompact}
                              />
                            ) : (
                              <span
                                className={`font-mono font-extrabold tabular-nums ${
                                  isCompact ? 'text-2xl' : 'text-4xl'
                                } ${isMatched ? 'text-emerald-900' : 'text-[#23063A]'}`}
                              >
                                {formatPairNumber(tile.pairId)}
                              </span>
                            )}
                            {isMatched && tile.matchedBy && (
                              <span className="absolute bottom-0.5 inset-x-1 text-center truncate text-[9px] font-bold text-emerald-800">
                                {tile.matchedBy}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Jazzed-Up Round Complete Victory Podium inside Overlay */}
          {snapshot.phase === 'ROUND_COMPLETE' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0C0216]/88 backdrop-blur-sm p-3">
              <div className="w-full max-w-md rounded-2xl p-[2px] bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#7A5311] shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_45px_rgba(246,201,21,0.3)]">
                <div className="relative rounded-[14px] bg-gradient-to-b from-[#340C59] via-[#21063A] to-[#130321] p-4 text-center overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full bg-[radial-gradient(circle,rgba(246,201,21,0.36)_0%,transparent_72%)] blur-xl"
                  />

                  <div className="relative text-[11px] font-extrabold text-emerald-300 uppercase tracking-widest">
                    Round {snapshot.roundNumber} Cleared!
                  </div>

                  {champion ? (
                    <div className="relative mt-2.5 rounded-xl border-2 border-[#F6C915]/80 bg-gradient-to-b from-[#4A1478]/95 to-[#22063B]/95 p-3.5 shadow-[0_0_30px_rgba(246,201,21,0.24)]">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FFE47A] to-[#D4A437] text-[#1D0830] text-[10px] font-black uppercase tracking-widest shadow">
                        <Crown className="w-3 h-3" />
                        <span>1st Place Champion</span>
                      </div>
                      <div className="mt-2.5 flex flex-col items-center">
                        <div className="relative">
                          <div
                            aria-hidden="true"
                            className="absolute -inset-2 rounded-full bg-[#F6C915]/40 blur-md animate-pulse"
                          />
                          <DecoratedAvatar
                            handle={champion.username}
                            displayName={championName}
                            src={champion.avatar}
                            alt={championName}
                            hatScale={1.15}
                            className="relative w-16 h-16 border-[3px] border-[#F6C915] bg-[#24073D] shadow-[0_0_22px_rgba(246,201,21,0.55)]"
                            fallbackClassName="bg-gradient-to-br from-[#9333EA] to-[#4C1D95] text-xl font-black text-[#FFE47A]"
                          />
                        </div>
                        <div className="mt-2 text-xl font-black text-white truncate max-w-full">
                          {championName}
                        </div>
                        <div className="mt-0.5 flex items-baseline justify-center gap-1">
                          <span className="font-mono text-3xl font-black tabular-nums bg-gradient-to-b from-[#FFF3B0] via-[#F6C915] to-[#D4A437] bg-clip-text text-transparent">
                            {champion.score.toLocaleString()}
                          </span>
                          <span className="text-[11px] font-extrabold uppercase text-[#FFE47A]">
                            pts
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px] font-mono tabular-nums text-[#E9DDF5]">
                          <span className="text-emerald-300 font-bold">
                            {champion.matches} pairs
                          </span>
                          {champion.bestStreak && champion.bestStreak >= 2 && (
                            <span className="inline-flex items-center gap-0.5 text-[#FFE47A] font-bold">
                              <Flame className="w-3 h-3 text-amber-400" />
                              {champion.bestStreak}×
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="relative mt-2">
                      <Trophy className="w-8 h-8 text-[#F6C915] mx-auto mb-1" />
                      <div className="text-xl font-extrabold text-white">Board Complete!</div>
                    </div>
                  )}

                  {runnersUp.length > 0 && (
                    <div
                      className={`relative mt-2.5 grid gap-2 text-left ${
                        runnersUp.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      {runnersUp.map((p, idx) => {
                        const rank = idx + 2;
                        const name = p.displayName || p.username;
                        return (
                          <div
                            key={p.username}
                            className={`rounded-lg border px-2.5 py-2 flex items-center gap-2 min-w-0 ${
                              rank === 2
                                ? 'bg-slate-200/10 border-slate-300/45'
                                : 'bg-amber-500/10 border-amber-500/45'
                            }`}
                          >
                            <DecoratedAvatar
                              handle={p.username}
                              displayName={name}
                              src={p.avatar}
                              alt={name}
                              className={`w-8 h-8 shrink-0 border-2 ${
                                rank === 2 ? 'border-slate-300' : 'border-amber-500'
                              }`}
                              fallbackClassName="bg-[#3D1260] text-[10px] font-black text-white"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[10px] font-extrabold uppercase text-[#C8B2DE]">
                                #{rank}
                              </div>
                              <div className="text-xs font-bold text-white truncate">
                                {name}
                              </div>
                              <div className="font-mono text-xs font-extrabold text-[#FFE47A] tabular-nums">
                                {p.score.toLocaleString()}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Compact Top-3 Round Standings Footer */}
        <div className="px-3.5 py-2 bg-[#150424] border-t border-[#D4A437]/30 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-extrabold text-[#F6C915] shrink-0">
            <Trophy className="w-3.5 h-3.5" />
            <span>ROUND TOP 3</span>
          </div>
          {snapshot.roundLeaderboard.length === 0 ? (
            <span className="text-[#C4B5D6] truncate">
              Be the first to match a pair for +100 pts!
            </span>
          ) : (
            <div className="flex items-center gap-2.5 overflow-hidden font-mono tabular-nums">
              {snapshot.roundLeaderboard.slice(0, 3).map((p, idx) => {
                const name = p.displayName || p.username;
                return (
                  <div key={p.username} className="inline-flex items-center gap-1.5 min-w-0">
                    <span
                      className={`font-extrabold shrink-0 ${
                        idx === 0
                          ? 'text-[#F6C915]'
                          : idx === 1
                            ? 'text-slate-200'
                            : 'text-amber-400'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <DecoratedAvatar
                      handle={p.username}
                      displayName={name}
                      src={p.avatar}
                      alt={name}
                      className="w-5 h-5 border border-[#F6C915]/50 bg-[#2B0944] shrink-0"
                      fallbackClassName="bg-[#3D1260] text-[8px] font-black text-[#FFE47A]"
                    />
                    <span className="font-sans font-bold text-white truncate max-w-[88px]">
                      {name}
                    </span>
                    <span className="text-emerald-300 font-bold shrink-0">{p.score}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Persistent Inline All-Time Strip */}
        <div className="px-2.5 pb-2 bg-[#150424]">
          <OverlayAllTimeScoreboard gameId="flipgridint" variant="inline" />
        </div>
      </div>
    </div>
  );
}
