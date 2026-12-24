import React, { useEffect, useMemo, useState } from 'react';
import { Award, Crown, Sparkles, Trophy } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type { InteractiveGameSlug } from '@/lib/interactive-daily-limits';
import { useOverlayAllTimeModalReceiver } from '@/lib/live-overlay';
import {
  getInteractiveAllTimeLeaderboard,
  getInteractiveGameMeta,
  hydrateInteractiveAllTimeFromMysql,
  subscribeInteractiveAllTime,
  type InteractiveAllTimePlayerRecord,
} from '@/lib/interactive-all-time';

export interface OverlayAllTimeFallbackEntry {
  key?: string;
  name: string;
  wins: number;
  points?: number;
  avatarUrl?: string;
}

interface OverlayAllTimeScoreboardProps {
  gameId: InteractiveGameSlug;
  /**
   * 'dock' floats cleanly at the bottom edge of any interactive overlay viewport.
   * 'inline' fits natively inside a flex-column overlay stage (e.g. Feud Live).
   */
  variant?: 'dock' | 'inline';
  /** Optional host-synced fallback entries (e.g. Feud Live hofTop10) merged with MySQL/local records */
  fallbackEntries?: OverlayAllTimeFallbackEntry[];
}

function shouldHideOverlayAllTime(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const flag = (params.get('alltime') || '').trim().toLowerCase();
    return flag === '0' || flag === 'false' || flag === 'off' || flag === 'hide';
  } catch {
    return false;
  }
}

function safeNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

class OverlayScoreboardErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[OverlayAllTimeScoreboard] Recovered from render error:', error);
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const OverlayAllTimeScoreboardInner: React.FC<OverlayAllTimeScoreboardProps> = ({
  gameId,
  variant = 'dock',
  fallbackEntries,
}) => {
  const [tick, setTick] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const hiddenByParam = shouldHideOverlayAllTime();

  useEffect(() => {
    if (hiddenByParam) return;
    let active = true;

    const refresh = () => {
      void hydrateInteractiveAllTimeFromMysql(gameId)
        .then((changed) => {
          if (active && changed) {
            setTick((n) => n + 1);
          }
        })
        .catch(() => {});
    };

    refresh();
    const unsub = subscribeInteractiveAllTime(() => {
      if (active) setTick((n) => n + 1);
    });
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      refresh();
    }, 45_000);

    return () => {
      active = false;
      unsub();
      clearInterval(timer);
    };
  }, [gameId, hiddenByParam]);

  const meta = useMemo(() => getInteractiveGameMeta(gameId), [gameId]);

  const rankedEntries = useMemo<InteractiveAllTimePlayerRecord[]>(() => {
    void tick;
    const primarySort = meta.defaultSort;
    let base: InteractiveAllTimePlayerRecord[] = [];
    try {
      base = getInteractiveAllTimeLeaderboard(gameId, primarySort);
    } catch {
      base = [];
    }

    const byKey = new Map<string, InteractiveAllTimePlayerRecord>();
    for (const entry of base) {
      byKey.set(entry.key, entry);
    }

    if (fallbackEntries && fallbackEntries.length > 0) {
      for (const fb of fallbackEntries) {
        const cleanKey = (fb.key || fb.name || '')
          .trim()
          .replace(/^@+/, '')
          .toLowerCase();
        if (!cleanKey) continue;
        const existing = byKey.get(cleanKey);
        const wins = Math.max(existing?.wins || 0, Math.floor(Number(fb.wins) || 0));
        const points = Math.max(existing?.points || 0, Math.floor(Number(fb.points) || 0));
        byKey.set(cleanKey, {
          key: cleanKey,
          name: existing?.name || fb.name || cleanKey,
          avatarUrl: existing?.avatarUrl || fb.avatarUrl,
          wins,
          points,
          bestScore: existing?.bestScore || points,
          roundsScored: existing?.roundsScored || (wins > 0 || points > 0 ? 1 : 0),
          lastActiveAt: existing?.lastActiveAt || Date.now(),
        });
      }
    }

    const list = Array.from(byKey.values()).filter(
      (entry) => entry.points > 0 || entry.wins > 0
    );

    const hasAnyPoints = list.some((e) => e.points > 0);
    const effectiveSort = primarySort === 'points' && !hasAnyPoints ? 'wins' : primarySort;

    list.sort((a, b) => {
      if (effectiveSort === 'wins') {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.points !== a.points) return b.points - a.points;
      } else {
        if (b.points !== a.points) return b.points - a.points;
        if (b.wins !== a.wins) return b.wins - a.wins;
      }
      return b.lastActiveAt - a.lastActiveAt;
    });

    return list.slice(0, 6);
  }, [gameId, meta.defaultSort, fallbackEntries, tick]);

  const totalPages = rankedEntries.length > 3 ? 2 : 1;

  useEffect(() => {
    if (totalPages <= 1) {
      setPageIdx(0);
      return;
    }
    const id = setInterval(() => {
      setPageIdx((prev) => (prev + 1) % totalPages);
    }, 8_000);
    return () => clearInterval(id);
  }, [totalPages]);

  if (hiddenByParam) return null;

  const startOffset = pageIdx === 1 && rankedEntries.length > 3 ? 3 : 0;
  const visibleSlice = rankedEntries.slice(startOffset, startOffset + 3);
  const showPointsFirst =
    meta.defaultSort === 'points' && rankedEntries.some((entry) => entry.points > 0);

  const barContent = (
    <div className="relative overflow-hidden w-full rounded-xl bg-[#071D14]/94 border border-[#F6C915]/45 backdrop-blur-md px-2.5 py-1.5 flex items-center gap-2 shadow-[0_10px_28px_rgba(0,0,0,0.68)] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#B91C1C] via-[#F6C915] to-[#15803D]"
      />
      <div className="inline-flex items-center gap-1.5 shrink-0 pr-1.5 border-r border-[#F6C915]/25">
        <span className="w-5 h-5 rounded-md bg-gradient-to-b from-[#FFE47A] to-[#D4A437] text-[#071A12] flex items-center justify-center shadow shrink-0">
          {rankedEntries.length > 0 ? (
            <Crown className="w-3 h-3" />
          ) : (
            <Trophy className="w-3 h-3" />
          )}
        </span>
        <div className="leading-none">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-[#FFE47A]">
            All-Time ❄
          </div>
          <div className="text-[8.5px] font-bold text-[#BFD9C9] whitespace-nowrap">
            {totalPages > 1
              ? startOffset === 0
                ? 'Top 1–3'
                : 'Top 4–6'
              : meta.shortTitle}
          </div>
        </div>
      </div>

      {visibleSlice.length === 0 ? (
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2 text-[10.5px] font-semibold text-[#D6E8DD] truncate">
          <span className="truncate">
            Play rounds to claim #1 on the {meta.shortTitle} All-Time Leaderboard
          </span>
          <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#FFE47A]/80 shrink-0">
            Live Sync
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-0">
          {visibleSlice.map((entry, idx) => {
            const rank = startOffset + idx + 1;
            const rankColor =
              rank === 1
                ? 'text-[#F6C915]'
                : rank === 2
                  ? 'text-slate-200'
                  : rank === 3
                    ? 'text-amber-400'
                    : 'text-[#BFD9C9]';
            const cardBorder =
              rank === 1
                ? 'bg-[#123826]/92 border-[#F6C915]/55'
                : 'bg-[#0C291C]/88 border-[#F6C915]/24';

            return (
              <div
                key={`${entry.key}_${rank}`}
                className={`flex items-center justify-between gap-1.5 px-2 py-0.5 rounded-lg border min-w-0 ${cardBorder}`}
              >
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className={`text-[10px] font-black tabular-nums shrink-0 ${rankColor}`}
                  >
                    #{rank}
                  </span>
                  <DecoratedAvatar
                    handle={entry.key}
                    displayName={entry.name}
                    src={entry.avatarUrl}
                    alt={entry.name}
                    className="w-4 h-4 border border-[#F6C915]/50 bg-[#0D2E1F] shrink-0"
                    fallbackClassName="bg-[#991B1B] text-[8px] font-black text-[#FFE47A]"
                  />
                  <span className="text-[10.5px] font-bold text-white truncate">
                    {entry.name}
                  </span>
                </div>

                <div className="flex items-center gap-1 font-mono text-[10px] font-extrabold shrink-0 tabular-nums">
                  {showPointsFirst ? (
                    <>
                      <span className="text-[#FFE47A]">
                        {safeNum(entry.points).toLocaleString()}
                      </span>
                      {safeNum(entry.wins) > 0 && (
                        <span className="text-emerald-300 text-[9px]">
                          {safeNum(entry.wins)}W
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-emerald-300">{safeNum(entry.wins)}W</span>
                      {safeNum(entry.points) > 0 && (
                        <span className="text-[#FFE47A]/90 text-[9px]">
                          {safeNum(entry.points).toLocaleString()}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (variant === 'inline') {
    return <div className="shrink-0 w-full">{barContent}</div>;
  }

  return (
    <div
      className="fixed bottom-1.5 left-1/2 -translate-x-1/2 z-[9990] w-[calc(100%-16px)] max-w-[695px] pointer-events-none"
      aria-label={`${meta.title} All-Time Scoreboard`}
    >
      {barContent}
    </div>
  );
};

export const OverlayAllTimeScoreboard: React.FC<OverlayAllTimeScoreboardProps> = (props) => (
  <OverlayScoreboardErrorBoundary>
    <OverlayAllTimeScoreboardInner {...props} />
  </OverlayScoreboardErrorBoundary>
);

/**
 * Full-visibility broadcast showcase rendered on any LIVE Overlay whenever
 * the host clicks the "All-Time" button (with "Live on Overlay" enabled).
 */
const OverlayAllTimeModalShowcaseInner: React.FC<{
  gameId: InteractiveGameSlug;
}> = ({ gameId }) => {
  const modalState = useOverlayAllTimeModalReceiver(gameId);

  if (!modalState || !modalState.isOpen) return null;

  const entries = Array.isArray(modalState.entries) ? modalState.entries.filter(Boolean) : [];
  const champion = entries[0];
  const runnersUp = entries.slice(1, 3);
  const restEntries = entries.slice(3, 10);
  const showWinsPrimary = modalState.sortBy === 'wins';

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-2.5 sm:p-4 bg-[#04110B]/88 backdrop-blur-sm pointer-events-none"
      aria-label="Live All-Time Scoreboard Showcase"
    >
      <div className="w-full max-w-[660px] max-h-[94vh] rounded-2xl p-[2px] bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#7A5311] shadow-[0_24px_80px_rgba(0,0,0,0.9),0_0_50px_rgba(246,201,21,0.28)] flex flex-col">
        <div className="relative rounded-[14px] bg-gradient-to-b from-[#113826] via-[#092116] to-[#05140D] text-white overflow-hidden flex flex-col max-h-[calc(94vh-4px)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#B91C1C] via-[#F6C915] to-[#15803D]"
          />
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#F6C915]/30 bg-[#071A12]/92 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#071A12] flex items-center justify-center shadow-lg shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#FFE47A]">
                  <Sparkles className="w-3 h-3 text-[#F6C915]" />
                  <span>{modalState.subtitle || 'All-Time Hall of Fame · Christmas Edition'}</span>
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                  {modalState.title || 'All-Time Interactive Scoreboard'}
                </h2>
              </div>
            </div>

            <div className="text-right font-mono text-[11px] tabular-nums shrink-0 text-[#D1E5D9]">
              <div>
                <strong className="text-white">{safeNum(modalState.totalPlayers)}</strong> players
              </div>
              <div>
                <strong className="text-[#FFE47A]">
                  {safeNum(modalState.totalPoints).toLocaleString()}
                </strong>{' '}
                pts · <strong className="text-emerald-300">{safeNum(modalState.totalWins)}</strong>W
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-3.5 sm:p-4 space-y-3 overflow-hidden flex-1 flex flex-col justify-center">
            {entries.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl bg-black/25 border border-[#F6C915]/20">
                <Trophy className="w-10 h-10 text-[#F6C915]/75 mx-auto mb-2" />
                <div className="text-base font-extrabold text-white">
                  No All-Time Scores Recorded Yet
                </div>
                <div className="text-xs text-[#BFD9C9] mt-1">
                  Win rounds and score points to claim #1 on the Hall of Fame!
                </div>
              </div>
            ) : (
              <>
                {/* 1st Place Champion Spotlight */}
                {champion && (
                  <div className="relative rounded-2xl border-2 border-[#F6C915]/85 bg-gradient-to-b from-[#7F1D1D]/92 via-[#133D2A]/95 to-[#081F15]/95 px-4 py-3 text-center shadow-[0_0_32px_rgba(246,201,21,0.24)] overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full bg-[radial-gradient(circle,rgba(246,201,21,0.34)_0%,transparent_72%)] blur-xl"
                    />
                    <div className="relative flex items-center justify-center gap-4">
                      <div className="relative shrink-0">
                        <div
                          aria-hidden="true"
                          className="absolute -inset-1.5 rounded-full bg-[#F6C915]/45 blur-md animate-pulse"
                        />
                        <DecoratedAvatar
                          handle={champion.key}
                          displayName={champion.name}
                          src={champion.avatarUrl}
                          alt={champion.name}
                          hatScale={1.15}
                          className="relative w-16 h-16 border-[3px] border-[#F6C915] bg-[#0B291C] shadow-[0_0_20px_rgba(246,201,21,0.5)]"
                          fallbackClassName="bg-gradient-to-br from-[#B91C1C] to-[#7F1D1D] text-xl font-black text-[#FFE47A]"
                        />
                      </div>

                      <div className="text-left min-w-0 flex-1">
                        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FFE47A] to-[#D4A437] text-[#071A12] text-[10px] font-black uppercase tracking-widest shadow">
                          <Crown className="w-3 h-3" />
                          <span>All-Time #1 Champion</span>
                        </div>
                        <div className="mt-1 text-xl sm:text-2xl font-black text-white truncate">
                          {champion.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2.5 font-mono tabular-nums">
                          {showWinsPrimary ? (
                            <>
                              <span className="text-xl font-black text-emerald-300">
                                {safeNum(champion.wins)}{' '}
                                {safeNum(champion.wins) === 1 ? 'Win' : 'Wins'}
                              </span>
                              <span className="text-sm font-extrabold text-[#F6C915]">
                                {safeNum(champion.points).toLocaleString()} pts
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="text-2xl font-black bg-gradient-to-b from-[#FFF3B0] via-[#F6C915] to-[#D4A437] bg-clip-text text-transparent">
                                {safeNum(champion.points).toLocaleString()} pts
                              </span>
                              <span className="text-xs font-extrabold text-emerald-300">
                                {safeNum(champion.wins)}{' '}
                                {safeNum(champion.wins) === 1 ? 'Win' : 'Wins'}
                              </span>
                            </>
                          )}
                          {champion.subLabel && (
                            <span className="text-[11px] font-sans font-semibold text-[#D1E5D9]">
                              · {champion.subLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* #2 & #3 Podium Cards */}
                {runnersUp.length > 0 && (
                  <div
                    className={`grid gap-2 ${
                      runnersUp.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    {runnersUp.map((entry, idx) => {
                      const rank = idx + 2;
                      const isSecond = rank === 2;
                      return (
                        <div
                          key={`${entry.key}-${rank}`}
                          className={`rounded-xl border px-3 py-2 flex items-center gap-2.5 min-w-0 ${
                            isSecond
                              ? 'bg-gradient-to-b from-slate-200/12 to-[#0A261A]/90 border-slate-300/50'
                              : 'bg-gradient-to-b from-amber-500/12 to-[#0A261A]/90 border-amber-500/50'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <DecoratedAvatar
                              handle={entry.key}
                              displayName={entry.name}
                              src={entry.avatarUrl}
                              alt={entry.name}
                              className={`w-10 h-10 border-2 ${
                                isSecond ? 'border-slate-300' : 'border-amber-500'
                              } bg-[#0B291C]`}
                              fallbackClassName="bg-[#991B1B] text-xs font-black text-white"
                            />
                            <span
                              className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shadow ${
                                isSecond
                                  ? 'bg-slate-200 text-[#071A12]'
                                  : 'bg-amber-500 text-[#071A12]'
                              }`}
                            >
                              {rank}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-extrabold text-white truncate">
                              {entry.name}
                            </div>
                            <div className="flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
                              <span className="text-[#F6C915]">
                                {safeNum(entry.points).toLocaleString()} pts
                              </span>
                              <span className="text-emerald-300">{safeNum(entry.wins)}W</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* #4 – #10 Ranked Standings */}
                {restEntries.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {restEntries.map((entry, idx) => {
                      const rank = idx + 4;
                      return (
                        <div
                          key={`${entry.key}-${rank}`}
                          className="rounded-lg px-2.5 py-1.5 bg-[#0C2B1D]/88 border border-white/12 flex items-center justify-between gap-2 min-w-0"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 text-center font-mono text-xs font-black text-[#FFE47A] tabular-nums shrink-0">
                              #{rank}
                            </span>
                            <DecoratedAvatar
                              handle={entry.key}
                              displayName={entry.name}
                              src={entry.avatarUrl}
                              alt={entry.name}
                              className="w-6 h-6 border border-[#F6C915]/45 bg-[#0D2E1F] shrink-0"
                              fallbackClassName="bg-[#991B1B] text-[9px] font-black text-[#FFE47A]"
                            />
                            <span className="text-xs font-bold text-white truncate">
                              {entry.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums shrink-0">
                            <span className="inline-flex items-center gap-0.5 text-emerald-300">
                              <Award className="w-3 h-3" />
                              {safeNum(entry.wins)}
                            </span>
                            <span className="text-[#F6C915]">
                              {safeNum(entry.points).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const OverlayAllTimeModalShowcase: React.FC<{
  gameId: InteractiveGameSlug;
}> = (props) => (
  <OverlayScoreboardErrorBoundary>
    <OverlayAllTimeModalShowcaseInner {...props} />
  </OverlayScoreboardErrorBoundary>
);
