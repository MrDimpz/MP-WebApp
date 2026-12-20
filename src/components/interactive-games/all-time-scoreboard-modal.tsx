import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Crown,
  Flame,
  Gamepad2,
  Monitor,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type { InteractiveGameSlug } from '@/lib/interactive-daily-limits';
import {
  publishOverlayAllTimeModal,
  type OverlayAllTimeModalEntry,
} from '@/lib/live-overlay';
import {
  INTERACTIVE_GAMES_META,
  getCombinedInteractiveAllTimeLeaderboard,
  getInteractiveAllTimeGameCounts,
  getInteractiveAllTimeLeaderboard,
  getInteractiveGameMeta,
  hydrateInteractiveAllTimeFromMysql,
  resetAllInteractiveAllTime,
  resetInteractiveAllTimeGame,
  subscribeInteractiveAllTime,
  type CombinedAllTimePlayerEntry,
  type InteractiveAllTimePlayerRecord,
} from '@/lib/interactive-all-time';

interface InteractiveAllTimeModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Default game to focus; pass 'all' when opening from the Interactive Games hub */
  initialScope?: InteractiveGameSlug | 'all';
  /** When set (inside an interactive game host view), mirrors this scoreboard onto the LIVE Overlay */
  broadcastToOverlay?: {
    gameId: InteractiveGameSlug;
    streamer?: string | null;
  };
}

type ScoreboardScope = InteractiveGameSlug | 'all';
type SortMode = 'points' | 'wins';

function formatRelativeTime(ts: number): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

const RankBadge: React.FC<{ rank: number }> = ({ rank }) => {
  if (rank === 1) {
    return (
      <span className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#FFE47A] to-[#D4A437] text-[#1D0830] font-black text-xs flex items-center justify-center shadow shrink-0">
        <Crown className="w-4 h-4" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="w-7 h-7 rounded-lg bg-gradient-to-b from-slate-200 to-slate-400 text-[#1D0830] font-black text-xs flex items-center justify-center shadow shrink-0">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="w-7 h-7 rounded-lg bg-gradient-to-b from-amber-400 to-amber-600 text-[#1D0830] font-black text-xs flex items-center justify-center shadow shrink-0">
        #3
      </span>
    );
  }
  return (
    <span className="w-7 h-7 rounded-lg bg-[#340A54] border border-[#F6C915]/30 text-[#FFE47A] font-black text-xs flex items-center justify-center shrink-0 tabular-nums">
      #{rank}
    </span>
  );
};

export const InteractiveAllTimeModal: React.FC<InteractiveAllTimeModalProps> = ({
  isOpen,
  onClose,
  initialScope = 'all',
  broadcastToOverlay,
}) => {
  const [scope, setScope] = useState<ScoreboardScope>(initialScope);
  const [sortBy, setSortBy] = useState<SortMode>(() =>
    initialScope === 'all' ? 'points' : getInteractiveGameMeta(initialScope).defaultSort
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [showOnOverlay, setShowOnOverlay] = useState(true);
  const [tick, setTick] = useState(0);
  const broadcastRef = useRef(broadcastToOverlay);
  broadcastRef.current = broadcastToOverlay;

  useEffect(() => {
    if (!isOpen) return;
    setScope(initialScope);
    setSortBy(
      initialScope === 'all' ? 'points' : getInteractiveGameMeta(initialScope).defaultSort
    );
    setSearchQuery('');
    setConfirmReset(false);
    setShowOnOverlay(true);
    setTick((n) => n + 1);
    void hydrateInteractiveAllTimeFromMysql(
      initialScope === 'all' ? undefined : initialScope
    ).then((changed) => {
      if (changed) setTick((n) => n + 1);
    });
  }, [isOpen, initialScope]);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeInteractiveAllTime(() => {
      setTick((n) => n + 1);
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const gameCounts = useMemo(() => {
    void tick;
    return getInteractiveAllTimeGameCounts();
  }, [tick]);

  const singleGameEntries = useMemo<InteractiveAllTimePlayerRecord[]>(() => {
    void tick;
    if (scope === 'all') return [];
    return getInteractiveAllTimeLeaderboard(scope, sortBy);
  }, [scope, sortBy, tick]);

  const combinedEntries = useMemo<CombinedAllTimePlayerEntry[]>(() => {
    void tick;
    if (scope !== 'all') return [];
    return getCombinedInteractiveAllTimeLeaderboard(sortBy);
  }, [scope, sortBy, tick]);

  const normalizedQuery = searchQuery.trim().replace(/^@+/, '').toLowerCase();

  const filteredSingle = useMemo(() => {
    if (!normalizedQuery) return singleGameEntries;
    return singleGameEntries.filter(
      (e) =>
        e.name.toLowerCase().includes(normalizedQuery) ||
        e.key.includes(normalizedQuery)
    );
  }, [singleGameEntries, normalizedQuery]);

  const filteredCombined = useMemo(() => {
    if (!normalizedQuery) return combinedEntries;
    return combinedEntries.filter(
      (e) =>
        e.name.toLowerCase().includes(normalizedQuery) ||
        e.key.includes(normalizedQuery)
    );
  }, [combinedEntries, normalizedQuery]);

  const activeMeta = scope === 'all' ? null : getInteractiveGameMeta(scope);
  const totalPlayersInScope =
    scope === 'all' ? combinedEntries.length : singleGameEntries.length;
  const totalPointsInScope =
    scope === 'all'
      ? combinedEntries.reduce((s, e) => s + e.totalPoints, 0)
      : singleGameEntries.reduce((s, e) => s + e.points, 0);
  const totalWinsInScope =
    scope === 'all'
      ? combinedEntries.reduce((s, e) => s + e.totalWins, 0)
      : singleGameEntries.reduce((s, e) => s + e.wins, 0);

  // Live broadcast current All-Time modal view to any paired LIVE Overlay
  useEffect(() => {
    const target = broadcastToOverlay;
    if (!target?.gameId) return;

    const shouldShow = isOpen && showOnOverlay;
    const topEntries: OverlayAllTimeModalEntry[] =
      scope === 'all'
        ? combinedEntries.slice(0, 10).map((e) => ({
            key: e.key,
            name: e.name,
            avatarUrl: e.avatarUrl,
            points: e.totalPoints,
            wins: e.totalWins,
            subLabel: `${e.gamesPlayedCount} ${e.gamesPlayedCount === 1 ? 'game' : 'games'}`,
          }))
        : singleGameEntries.slice(0, 10).map((e) => ({
            key: e.key,
            name: e.name,
            avatarUrl: e.avatarUrl,
            points: e.points,
            wins: e.wins,
            subLabel:
              e.bestScore > 0 ? `Best ${e.bestScore.toLocaleString()}` : undefined,
          }));

    publishOverlayAllTimeModal({
      gameId: target.gameId,
      streamer: target.streamer,
      modalState: {
        isOpen: shouldShow,
        gameId: target.gameId,
        scope,
        sortBy,
        title: activeMeta
          ? `${activeMeta.title} · Hall of Fame`
          : 'All Interactive Games · Hall of Fame',
        subtitle:
          sortBy === 'wins'
            ? 'All-Time Champions · Ranked by Wins'
            : 'All-Time Champions · Ranked by Points',
        totalPlayers: totalPlayersInScope,
        totalPoints: totalPointsInScope,
        totalWins: totalWinsInScope,
        entries: topEntries,
        updatedAt: Date.now(),
      },
    });
  }, [
    isOpen,
    showOnOverlay,
    broadcastToOverlay?.gameId,
    broadcastToOverlay?.streamer,
    scope,
    sortBy,
    activeMeta,
    combinedEntries,
    singleGameEntries,
    totalPlayersInScope,
    totalPointsInScope,
    totalWinsInScope,
  ]);

  // Guarantee overlay hides the All-Time showcase when this modal unmounts
  useEffect(() => {
    return () => {
      const target = broadcastRef.current;
      if (!target?.gameId) return;
      publishOverlayAllTimeModal({
        gameId: target.gameId,
        streamer: target.streamer,
        modalState: {
          isOpen: false,
          gameId: target.gameId,
          scope: target.gameId,
          sortBy: 'points',
          title: '',
          subtitle: '',
          totalPlayers: 0,
          totalPoints: 0,
          totalWins: 0,
          entries: [],
          updatedAt: Date.now(),
        },
      });
    };
  }, []);

  if (!isOpen) return null;

  const handleScopeChange = (nextScope: ScoreboardScope) => {
    setScope(nextScope);
    setConfirmReset(false);
    if (nextScope === 'all') {
      setSortBy('points');
      void hydrateInteractiveAllTimeFromMysql().then((changed) => {
        if (changed) setTick((n) => n + 1);
      });
    } else {
      const nextEntries = getInteractiveAllTimeLeaderboard(nextScope, 'points');
      const hasAnyPoints = nextEntries.some((e) => e.points > 0);
      setSortBy(hasAnyPoints ? getInteractiveGameMeta(nextScope).defaultSort : 'wins');
      void hydrateInteractiveAllTimeFromMysql(nextScope).then((changed) => {
        if (changed) setTick((n) => n + 1);
      });
    }
  };

  const handleConfirmReset = () => {
    if (scope === 'all') {
      resetAllInteractiveAllTime();
    } else {
      resetInteractiveAllTimeGame(scope);
    }
    setConfirmReset(false);
    setTick((n) => n + 1);
  };

  const podiumItems =
    !normalizedQuery && totalPlayersInScope > 0
      ? scope === 'all'
        ? filteredCombined.slice(0, 3).map((e) => ({
            key: e.key,
            name: e.name,
            avatarUrl: e.avatarUrl,
            wins: e.totalWins,
            points: e.totalPoints,
            subLabel: `${e.gamesPlayedCount} ${e.gamesPlayedCount === 1 ? 'game' : 'games'}`,
          }))
        : filteredSingle.slice(0, 3).map((e) => ({
            key: e.key,
            name: e.name,
            avatarUrl: e.avatarUrl,
            wins: e.wins,
            points: e.points,
            subLabel: e.bestScore > 0 ? `Best ${e.bestScore.toLocaleString()}` : formatRelativeTime(e.lastActiveAt),
          }))
      : [];

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-5 bg-[#0A0214]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="All-Time Interactive Scoreboard"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl p-[2px] bg-gradient-to-b from-[#FFE47A] via-[#D4A437] to-[#7A5311] shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col max-h-[calc(90vh-4px)] rounded-[14px] bg-gradient-to-b from-[#2A0946] via-[#1A052D] to-[#11031D] text-white overflow-hidden">
          {/* Header */}
          <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-[#F6C915]/25 flex items-start justify-between gap-3 shrink-0 bg-[#180429]/85">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] flex items-center justify-center shadow-lg shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#FFE47A]">
                  <Sparkles className="w-3 h-3 text-[#F6C915]" />
                  <span>All-Time Interactive Scoreboard</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black tracking-tight text-white truncate">
                  {activeMeta ? `${activeMeta.title} · Hall of Fame` : 'All Interactive Games · Combined'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {broadcastToOverlay?.gameId && (
                <button
                  type="button"
                  onClick={() => setShowOnOverlay((v) => !v)}
                  title={
                    showOnOverlay
                      ? 'Currently showing on your LIVE Overlay — click to hide on overlay'
                      : 'Hidden on your LIVE Overlay — click to show on overlay'
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${
                    showOnOverlay
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-white/10 border-white/15 text-[#C8B2DE] hover:bg-white/15'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{showOnOverlay ? 'Live on Overlay' : 'Host Only'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close All-Time Scoreboard"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5D8F5] flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Controls: Scope Tabs + Game Picker + Sort Toggle + Search */}
          <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#140323]/75 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {initialScope !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleScopeChange(initialScope)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                      scope === initialScope
                        ? 'bg-[#F6C915] text-[#1D0830] shadow'
                        : 'bg-white/10 hover:bg-white/15 text-[#E5D8F5]'
                    }`}
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>{getInteractiveGameMeta(initialScope).shortTitle}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleScopeChange('all')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                    scope === 'all'
                      ? 'bg-[#F6C915] text-[#1D0830] shadow'
                      : 'bg-white/10 hover:bg-white/15 text-[#E5D8F5]'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>All Games Combined</span>
                </button>

                <select
                  aria-label="Choose interactive game scoreboard"
                  value={scope}
                  onChange={(e) => handleScopeChange(e.target.value as ScoreboardScope)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#24083D] border border-[#F6C915]/35 text-xs font-bold text-[#FFE47A] focus:outline-none focus:border-[#F6C915] cursor-pointer"
                >
                  <option value="all">All {INTERACTIVE_GAMES_META.length} Interactive Games</option>
                  {INTERACTIVE_GAMES_META.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                      {gameCounts[g.id] > 0 ? ` (${gameCounts[g.id]})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center rounded-lg bg-black/35 border border-white/15 p-0.5">
                <button
                  type="button"
                  onClick={() => setSortBy('points')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                    sortBy === 'points'
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : 'text-[#C8B2DE] hover:text-white'
                  }`}
                >
                  Points
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('wins')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                    sortBy === 'wins'
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : 'text-[#C8B2DE] hover:text-white'
                  }`}
                >
                  Wins
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#A88BC4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player or @handle..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/35 border border-white/15 text-xs text-white placeholder-[#9B7FB8] focus:outline-none focus:border-[#F6C915]"
                />
              </div>

              <div className="flex items-center gap-3 text-[11px] font-mono text-[#D6CBE2]">
                <span>
                  <strong className="text-white tabular-nums">{totalPlayersInScope}</strong>{' '}
                  {totalPlayersInScope === 1 ? 'player' : 'players'}
                </span>
                <span>·</span>
                <span>
                  <strong className="text-emerald-300 tabular-nums">{totalWinsInScope}</strong> wins
                </span>
                <span>·</span>
                <span>
                  <strong className="text-[#FFE47A] tabular-nums">
                    {(Number(totalPointsInScope) || 0).toLocaleString()}
                  </strong>{' '}
                  pts
                </span>
              </div>
            </div>
          </div>

          {/* Body: Podium + Full Standings */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
            {totalPlayersInScope === 0 ? (
              <div className="py-12 px-4 text-center rounded-xl bg-black/25 border border-[#F6C915]/20 space-y-2.5">
                <Trophy className="w-10 h-10 text-[#F6C915]/75 mx-auto" />
                <h3 className="text-base font-extrabold text-white">
                  No All-Time Scores Recorded Yet
                </h3>
                <p className="text-xs sm:text-sm text-[#C8B2DE] max-w-md mx-auto leading-relaxed">
                  {activeMeta
                    ? `Play rounds of ${activeMeta.title} with TikTok LIVE chat or solo practice. Every point scored and round won automatically saves to this All-Time Scoreboard.`
                    : `Play any interactive game and every viewer point and victory will automatically accumulate here across all ${INTERACTIVE_GAMES_META.length} games.`}
                </p>
              </div>
            ) : (
              <>
                {/* Top 3 Studio Podium */}
                {podiumItems.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {podiumItems.map((item, idx) => {
                      const rank = idx + 1;
                      const cardStyle =
                        rank === 1
                          ? 'bg-gradient-to-b from-[#45146B] to-[#26083E] border-[#F6C915]/75 shadow-[0_0_24px_rgba(246,201,21,0.18)]'
                          : rank === 2
                            ? 'bg-gradient-to-b from-[#331052] to-[#1E0633] border-slate-300/45'
                            : 'bg-gradient-to-b from-[#331052] to-[#1E0633] border-amber-500/45';
                      return (
                        <div
                          key={item.key}
                          className={`rounded-xl border p-3 flex flex-col items-center text-center gap-1.5 ${cardStyle}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <RankBadge rank={rank} />
                            <span className="text-[10px] font-black uppercase tracking-widest text-[#FFE47A]">
                              {rank === 1 ? 'All-Time #1' : rank === 2 ? 'Runner-Up' : '3rd Place'}
                            </span>
                          </div>
                          <DecoratedAvatar
                            handle={item.key}
                            displayName={item.name}
                            src={item.avatarUrl}
                            alt={item.name}
                            className={`w-11 h-11 mt-0.5 ${
                              rank === 1
                                ? 'border-2 border-[#F6C915]'
                                : rank === 2
                                  ? 'border-2 border-slate-300'
                                  : 'border-2 border-amber-500'
                            } bg-[#22063A]`}
                            fallbackClassName="bg-gradient-to-br from-[#6D28D9] to-[#3B0764] text-sm font-black text-[#FFE47A]"
                          />
                          <div className="text-sm font-extrabold text-white truncate max-w-full">
                            {item.name}
                          </div>
                          <div className="flex items-center justify-center gap-2 text-xs font-mono font-extrabold tabular-nums">
                            <span className="text-[#F6C915]">
                              {item.points.toLocaleString()} pts
                            </span>
                            <span className="text-white/30">·</span>
                            <span className="text-emerald-300">
                              {item.wins} {item.wins === 1 ? 'Win' : 'Wins'}
                            </span>
                          </div>
                          {item.subLabel && (
                            <div className="text-[10px] font-semibold text-[#C8B2DE]">
                              {item.subLabel}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Full Ranked List */}
                <div className="space-y-1.5">
                  <div className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/10 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#C8B2DE]">
                    <span>Rank &amp; Player</span>
                    <div className="flex items-center gap-4 shrink-0 font-mono">
                      <span className="w-16 text-right text-emerald-300">Wins</span>
                      <span className="w-24 text-right text-[#FFE47A]">All-Time Pts</span>
                    </div>
                  </div>

                  {scope === 'all' ? (
                    filteredCombined.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#C8B2DE]">
                        No players match &ldquo;{searchQuery}&rdquo;.
                      </div>
                    ) : (
                      filteredCombined.map((entry, idx) => {
                        const rank = combinedEntries.findIndex((e) => e.key === entry.key) + 1;
                        return (
                          <div
                            key={`${entry.key}-${idx}`}
                            className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2.5 ${
                              rank === 1
                                ? 'bg-[#360E57]/90 border-[#F6C915]/55'
                                : 'bg-[#22073A]/75 border-white/10 hover:border-[#F6C915]/30'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <RankBadge rank={rank} />
                              <DecoratedAvatar
                                handle={entry.key}
                                displayName={entry.name}
                                src={entry.avatarUrl}
                                alt={entry.name}
                                className="w-8 h-8 border border-[#F6C915]/45 bg-[#2B0944] shrink-0"
                                fallbackClassName="bg-[#3D1260] text-xs font-black text-[#FFE47A]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-bold text-white truncate">
                                  {entry.name}
                                </div>
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  {entry.perGame.slice(0, 3).map((g) => (
                                    <span
                                      key={g.gameId}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-[#E5D8F5]"
                                    >
                                      {g.shortTitle}
                                      {g.wins > 0 ? ` · ${g.wins}W` : ''}
                                    </span>
                                  ))}
                                  {entry.perGame.length > 3 && (
                                    <span className="text-[10px] text-[#B89AD4]">
                                      +{entry.perGame.length - 3} more
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                              <div className="w-16 text-right">
                                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-300">
                                  <Award className="w-3 h-3" />
                                  {entry.totalWins}
                                </span>
                              </div>
                              <div className="w-24 text-right text-sm font-black text-[#F6C915]">
                                {entry.totalPoints.toLocaleString()}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )
                  ) : filteredSingle.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#C8B2DE]">
                      No players match &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    filteredSingle.map((entry, idx) => {
                      const rank = singleGameEntries.findIndex((e) => e.key === entry.key) + 1;
                      return (
                        <div
                          key={`${entry.key}-${idx}`}
                          className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2.5 ${
                            rank === 1
                              ? 'bg-[#360E57]/90 border-[#F6C915]/55'
                              : 'bg-[#22073A]/75 border-white/10 hover:border-[#F6C915]/30'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <RankBadge rank={rank} />
                            <DecoratedAvatar
                              handle={entry.key}
                              displayName={entry.name}
                              src={entry.avatarUrl}
                              alt={entry.name}
                              className="w-8 h-8 border border-[#F6C915]/45 bg-[#2B0944] shrink-0"
                              fallbackClassName="bg-[#3D1260] text-xs font-black text-[#FFE47A]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-bold text-white truncate">
                                {entry.name}
                              </div>
                              <div className="flex items-center gap-2 text-[10.5px] text-[#C8B2DE]">
                                {entry.bestScore > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[#FFE47A]/90 font-semibold">
                                    <Flame className="w-3 h-3 text-amber-400" />
                                    Best {entry.bestScore.toLocaleString()}
                                  </span>
                                )}
                                {entry.roundsScored > 0 && (
                                  <span>
                                    {entry.roundsScored}{' '}
                                    {entry.roundsScored === 1 ? 'score' : 'scores'}
                                  </span>
                                )}
                                {entry.lastActiveAt > 0 && (
                                  <span className="text-[#9E82BD]">
                                    · {formatRelativeTime(entry.lastActiveAt)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                            <div className="w-16 text-right">
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-300">
                                <Award className="w-3 h-3" />
                                {entry.wins}
                              </span>
                            </div>
                            <div className="w-24 text-right text-sm font-black text-[#F6C915]">
                              {entry.points.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-[#140323]/90 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <span className="text-[11px] text-[#C8B2DE]">
              Saved automatically across sessions &amp; synced to your account cloud storage.
            </span>

            <div className="flex items-center gap-2">
              {totalPlayersInScope > 0 && (
                confirmReset ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      Confirm Clear {activeMeta ? activeMeta.shortTitle : 'All'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-rose-500/25 border border-white/15 hover:border-rose-400/40 text-[#D6CBE2] hover:text-rose-200 font-bold text-[11px] cursor-pointer transition-colors"
                    title="Reset this All-Time Scoreboard to start a new season"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Season</span>
                  </button>
                )
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] font-extrabold text-xs cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
