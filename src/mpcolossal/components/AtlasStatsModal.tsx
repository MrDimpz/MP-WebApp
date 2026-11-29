import React, { useEffect, useMemo, useState } from 'react';
import {
  CrosswordPuzzle,
  PlacedWord,
  SCALE_CONFIG,
} from '../utils/crosswordGenerator';
import {
  ArrowRight,
  BarChart3,
  Clock,
  Compass,
  X,
} from 'lucide-react';

interface AtlasStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  puzzle: CrosswordPuzzle;
  userGrid: Record<string, string>;
  revealedCells: Record<string, boolean>;
  solvedWordIds: Set<string>;
  completedQuestsCount: number;
  hintsUsed: number;
  elapsedSeconds: number;
  atlasScore: number;
  dailyStreak: number;
  solvedToday: boolean;
  onJumpToWord?: (word: PlacedWord) => void;
}

type StatsTab = 'overview' | 'categories' | 'sectors';
type CategorySort = 'most-complete' | 'most-remaining' | 'alphabetical';

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function formatEtaDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return '< 1m';
  const totalMinutes = Math.round(safe / 60);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days >= 1) {
    return hours > 0 ? `~${days}d ${hours}h` : `~${days}d`;
  }
  if (hours >= 1) {
    return mins > 0 ? `~${hours}h ${mins}m` : `~${hours}h`;
  }
  return `~${mins}m`;
}

function formatEtaClockDateTime(
  totalSeconds: number,
  nowMs: number
): { primary: string; timeInSubline?: string } {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const maxSeconds = 100 * 365.25 * 24 * 3600;
  if (!Number.isFinite(safeSeconds) || safeSeconds > maxSeconds) {
    return { primary: '> 100 years' };
  }

  const now = new Date(nowMs);
  const target = new Date(nowMs + safeSeconds * 1000);
  if (Number.isNaN(target.getTime())) {
    return { primary: '—' };
  }

  const timeStr = target.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const isSameDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();

  if (isSameDay) {
    return { primary: `Today, ${timeStr}` };
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    target.getFullYear() === tomorrow.getFullYear() &&
    target.getMonth() === tomorrow.getMonth() &&
    target.getDate() === tomorrow.getDate();

  if (isTomorrow) {
    return { primary: `Tomorrow, ${timeStr}` };
  }

  if (target.getFullYear() === now.getFullYear()) {
    const dateStr = target.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
    });
    return { primary: `${dateStr}, ${timeStr}` };
  }

  const fullDateStr = target.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return { primary: fullDateStr, timeInSubline: timeStr };
}

function formatShortPaceTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins < 60) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

function formatPct(value: number, total: number): string {
  if (total <= 0) return '0%';
  const raw = (value / total) * 100;
  if (raw === 0) return '0%';
  if (raw >= 100) return '100%';
  if (raw < 10) return `${raw.toFixed(1)}%`;
  return `${Math.round(raw)}%`;
}

export const AtlasStatsModal: React.FC<AtlasStatsModalProps> = ({
  isOpen,
  onClose,
  puzzle,
  userGrid,
  revealedCells,
  solvedWordIds,
  completedQuestsCount,
  hintsUsed,
  elapsedSeconds,
  atlasScore,
  dailyStreak,
  solvedToday,
  onJumpToWord,
}) => {
  const [activeTab, setActiveTab] = useState<StatsTab>('overview');
  const [categorySort, setCategorySort] = useState<CategorySort>('most-complete');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const clockTimer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearInterval(clockTimer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen, onClose]);

  const stats = useMemo(() => {
    const totalWords = puzzle.words.length;
    const solvedWords = solvedWordIds.size;
    const remainingWords = Math.max(0, totalWords - solvedWords);
    const wordRatio = totalWords > 0 ? solvedWords / totalWords : 0;

    // Cell accuracy & filled counts
    let filledCells = 0;
    let correctCells = 0;
    let incorrectCells = 0;
    for (const [key, val] of Object.entries(userGrid)) {
      if (!val) continue;
      const parts = key.split(',');
      if (parts.length !== 2) continue;
      const r = Number(parts[0]);
      const c = Number(parts[1]);
      const sol = puzzle.cells[r]?.[c]?.solution;
      if (!sol) continue;
      filledCells++;
      if (val.toUpperCase() === sol.toUpperCase()) {
        correctCells++;
      } else {
        incorrectCells++;
      }
    }

    const revealedSquaresCount = Object.values(revealedCells).filter(Boolean).length;

    // Breakdowns: direction, cryptic/standard, pure solves, categories, sectors
    let acrossTotal = 0;
    let acrossSolved = 0;
    let downTotal = 0;
    let downSolved = 0;
    let crypticTotal = 0;
    let crypticSolved = 0;
    let standardTotal = 0;
    let standardSolved = 0;
    let pureSolvedWords = 0;

    const categoryMap = new Map<string, { solved: number; total: number }>();
    const sectorWordMap = new Map<
      number,
      { solved: number; total: number; nextUnsolvedWord: PlacedWord | null }
    >();

    for (const w of puzzle.words) {
      const isSolved = solvedWordIds.has(w.id);

      if (w.direction === 'across') {
        acrossTotal++;
        if (isSolved) acrossSolved++;
      } else {
        downTotal++;
        if (isSolved) downSolved++;
      }

      if (w.isCryptic) {
        crypticTotal++;
        if (isSolved) crypticSolved++;
      } else {
        standardTotal++;
        if (isSolved) standardSolved++;
      }

      if (isSolved) {
        let usedHint = false;
        const dr = w.direction === 'down' ? 1 : 0;
        const dc = w.direction === 'across' ? 1 : 0;
        for (let i = 0; i < w.length; i++) {
          if (revealedCells[`${w.row + dr * i},${w.col + dc * i}`]) {
            usedHint = true;
            break;
          }
        }
        if (!usedHint) pureSolvedWords++;
      }

      const catKey = w.category || 'General';
      const catEntry = categoryMap.get(catKey) || { solved: 0, total: 0 };
      catEntry.total++;
      if (isSolved) catEntry.solved++;
      categoryMap.set(catKey, catEntry);

      const secEntry = sectorWordMap.get(w.sectorId) || {
        solved: 0,
        total: 0,
        nextUnsolvedWord: null,
      };
      secEntry.total++;
      if (isSolved) {
        secEntry.solved++;
      } else if (!secEntry.nextUnsolvedWord) {
        secEntry.nextUnsolvedWord = w;
      }
      sectorWordMap.set(w.sectorId, secEntry);
    }

    const categories = Array.from(categoryMap.entries()).map(([name, data]) => ({
      name,
      solved: data.solved,
      total: data.total,
      remaining: Math.max(0, data.total - data.solved),
      pct: data.total > 0 ? (data.solved / data.total) * 100 : 0,
    }));

    const questBySector = new Map(puzzle.quests.map((q) => [q.sectorId, q]));
    const sectorIds = Array.from(sectorWordMap.keys()).sort((a, b) => a - b);
    const sectors = sectorIds.map((sectorId) => {
      const info = puzzle.sectors[sectorId];
      const quest = questBySector.get(sectorId);
      const data = sectorWordMap.get(sectorId)!;
      let questSolved = 0;
      const questTotal = quest ? quest.wordIds.length : 0;
      if (quest) {
        for (const id of quest.wordIds) {
          if (solvedWordIds.has(id)) questSolved++;
        }
      }
      return {
        sectorId,
        name: info?.name || `Sector ${sectorId + 1}`,
        questTitle: quest?.title || null,
        questSolved,
        questTotal,
        questComplete: questTotal > 0 && questSolved === questTotal,
        solved: data.solved,
        total: data.total,
        pct: data.total > 0 ? (data.solved / data.total) * 100 : 0,
        nextUnsolvedWord: data.nextUnsolvedWord,
      };
    });

    // Pace & ETA calculations (require >= 15s elapsed to avoid misleading instant-rate spikes)
    const hasReliableTime = elapsedSeconds >= 15;
    const hoursPlayed = elapsedSeconds / 3600;
    const minutesPlayed = elapsedSeconds / 60;

    const cluesPerHour =
      hasReliableTime && solvedWords > 0 ? solvedWords / hoursPlayed : null;
    const lettersPerMin =
      hasReliableTime && filledCells > 0 ? filledCells / minutesPlayed : null;
    const avgSecondsPerClue =
      hasReliableTime && solvedWords > 0 ? elapsedSeconds / solvedWords : null;

    // ETA: prefer clues/hour when at least 1 clue is solved; fallback to letters/hour if user only filled partial squares
    let etaSeconds: number | null = null;
    let etaBasis: 'clues' | 'letters' | 'complete' | 'insufficient' = 'insufficient';
    if (totalWords > 0 && remainingWords === 0) {
      etaSeconds = 0;
      etaBasis = 'complete';
    } else if (cluesPerHour && cluesPerHour > 0) {
      etaSeconds = (remainingWords / cluesPerHour) * 3600;
      etaBasis = 'clues';
    } else if (lettersPerMin && lettersPerMin > 0 && puzzle.totalWhiteCells > filledCells) {
      const remainingCells = puzzle.totalWhiteCells - filledCells;
      etaSeconds = (remainingCells / lettersPerMin) * 60;
      etaBasis = 'letters';
    }

    const accuracyPct = filledCells > 0 ? (correctCells / filledCells) * 100 : null;
    const hintsPerWord = solvedWords > 0 ? hintsUsed / solvedWords : null;
    const pureSolvePct = solvedWords > 0 ? (pureSolvedWords / solvedWords) * 100 : null;

    return {
      totalWords,
      solvedWords,
      remainingWords,
      wordRatio,
      filledCells,
      remainingCells: Math.max(0, puzzle.totalWhiteCells - filledCells),
      correctCells,
      incorrectCells,
      accuracyPct,
      revealedSquaresCount,
      pureSolvedWords,
      pureSolvePct,
      hintsPerWord,
      acrossTotal,
      acrossSolved,
      downTotal,
      downSolved,
      crypticTotal,
      crypticSolved,
      standardTotal,
      standardSolved,
      cluesPerHour,
      lettersPerMin,
      avgSecondsPerClue,
      etaSeconds,
      etaBasis,
      categories,
      sectors,
    };
  }, [puzzle, userGrid, revealedCells, solvedWordIds, hintsUsed, elapsedSeconds]);

  const sortedCategories = useMemo(() => {
    const list = [...stats.categories];
    if (categorySort === 'most-complete') {
      list.sort((a, b) => b.pct - a.pct || b.solved - a.solved || a.name.localeCompare(b.name));
    } else if (categorySort === 'most-remaining') {
      list.sort((a, b) => b.remaining - a.remaining || a.pct - b.pct || a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [stats.categories, categorySort]);

  if (!isOpen) return null;

  const scaleInfo = SCALE_CONFIG[puzzle.scale];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="atlas-stats-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white dark:bg-[#1a0624] border border-purple-200 dark:border-[#D4A437]/60 rounded-2xl shadow-2xl overflow-hidden text-[#2B0938] dark:text-[#F5F3F7] max-h-[92vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-purple-200/80 dark:border-purple-800/70 bg-purple-50/70 dark:bg-[#240938] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-amber-600 dark:text-[#F6C915] shrink-0" />
              <h2
                id="atlas-stats-title"
                className="text-lg sm:text-xl font-extrabold tracking-tight text-[#3b0d47] dark:text-white truncate"
              >
                Atlas Statistics
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-purple-200/85 font-mono-tabular tabular-nums">
              <span>{scaleInfo.label}</span>
              <span aria-hidden="true">·</span>
              <span>
                {puzzle.rows}×{puzzle.cols} Grid
              </span>
              <span aria-hidden="true">·</span>
              <span>Auto-pauses after 2m idle</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Atlas Statistics"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-600 dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white hover:bg-purple-200/60 dark:hover:bg-purple-800/50 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Overall Progress Bar + Hero KPI Row */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-purple-200/70 dark:border-purple-800/60 shrink-0 space-y-4">
          {/* Master Progress Meter */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
              <span className="font-bold text-[#3b0d47] dark:text-white">
                Overall Atlas Completion
              </span>
              <span className="font-mono-tabular tabular-nums font-bold text-amber-700 dark:text-[#F6C915]">
                {stats.solvedWords.toLocaleString()} / {stats.totalWords.toLocaleString()} clues ·{' '}
                {formatPct(stats.solvedWords, stats.totalWords)}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-purple-100 dark:bg-[#11031A] overflow-hidden border border-purple-200/80 dark:border-purple-800/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-emerald-400 transition-transform duration-300 origin-left"
                style={{
                  transform: `scaleX(${Math.max(stats.wordRatio, stats.solvedWords > 0 ? 0.006 : 0)})`,
                }}
              />
            </div>
          </div>

          {/* 4-Column Primary KPI Strip (flat hairline dividers, no nested cards) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300">
                Time Played
              </div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono-tabular tabular-nums text-[#3b0d47] dark:text-white">
                {formatDuration(elapsedSeconds)}
              </div>
              <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums">
                {stats.lettersPerMin !== null
                  ? `${stats.lettersPerMin.toFixed(1)} letters / min`
                  : 'Active play time'}
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300">
                Solving Pace
              </div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono-tabular tabular-nums text-[#3b0d47] dark:text-white">
                {stats.cluesPerHour !== null
                  ? `${stats.cluesPerHour >= 100 ? Math.round(stats.cluesPerHour) : stats.cluesPerHour.toFixed(1)} / hr`
                  : '—'}
              </div>
              <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums">
                {stats.avgSecondsPerClue !== null
                  ? `${formatShortPaceTime(stats.avgSecondsPerClue)} avg / clue`
                  : stats.solvedWords === 0
                    ? 'Solve 1 clue to measure'
                    : 'Play 15s+ to measure'}
              </div>
            </div>

            {(() => {
              const etaClock =
                stats.etaBasis !== 'complete' && stats.etaSeconds !== null
                  ? formatEtaClockDateTime(stats.etaSeconds, nowMs)
                  : null;
              return (
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-slate-500 dark:text-purple-300">
                    Est. Completion
                  </div>
                  <div className="text-base sm:text-lg font-extrabold font-mono-tabular tabular-nums leading-snug text-emerald-700 dark:text-emerald-400">
                    {stats.etaBasis === 'complete'
                      ? 'Completed'
                      : etaClock
                        ? etaClock.primary
                        : '—'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums">
                    {stats.etaBasis === 'complete'
                      ? 'Every clue solved'
                      : etaClock && stats.etaSeconds !== null
                        ? `${etaClock.timeInSubline ? `${etaClock.timeInSubline} · ` : ''}${formatEtaDuration(stats.etaSeconds)} · ${stats.remainingWords.toLocaleString()} left`
                        : `${stats.remainingWords.toLocaleString()} clues remaining`}
                  </div>
                </div>
              );
            })()}

            <div className="space-y-0.5">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300">
                Atlas Score
              </div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono-tabular tabular-nums text-amber-600 dark:text-[#F6C915]">
                {atlasScore.toLocaleString()} pts
              </div>
              <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums">
                {dailyStreak > 0
                  ? `${dailyStreak}-day streak${solvedToday ? ' · Active today' : ''}`
                  : solvedToday
                    ? 'Active today'
                    : `${completedQuestsCount}/${puzzle.quests.length} quests`}
              </div>
            </div>
          </div>

          {/* Interactive Section Tabs */}
          <div
            role="tablist"
            aria-label="Atlas statistics sections"
            className="flex items-center gap-1 p-1 bg-purple-100/80 dark:bg-[#11031A] rounded-xl border border-purple-200/80 dark:border-purple-800/70 w-full sm:w-fit"
          >
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'categories', label: `Categories (${stats.categories.length})` },
                { id: 'sectors', label: `Sectors (${stats.sectors.length})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 sm:flex-initial px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2B0938] text-[#F6C915] dark:bg-[#F6C915] dark:text-[#1D0830] shadow-xs'
                      : 'text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 custom-scrollbar">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Accuracy & Solving Quality */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-[#3b0d47] dark:text-white">
                  Accuracy &amp; Solving Style
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4 py-3 border-y border-purple-200/70 dark:border-purple-800/60">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-purple-300">
                      Letter Accuracy
                    </div>
                    <div className="text-lg font-extrabold font-mono-tabular tabular-nums text-[#3b0d47] dark:text-white mt-0.5">
                      {stats.accuracyPct !== null ? `${stats.accuracyPct.toFixed(1)}%` : '—'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums mt-0.5">
                      {stats.correctCells.toLocaleString()} correct ·{' '}
                      {stats.incorrectCells.toLocaleString()} to fix
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500 dark:text-purple-300">
                      Pure Solves (No Hints)
                    </div>
                    <div className="text-lg font-extrabold font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {stats.pureSolvedWords.toLocaleString()}
                      {stats.pureSolvePct !== null && (
                        <span className="text-xs font-semibold ml-1.5 text-slate-500 dark:text-purple-300">
                          ({Math.round(stats.pureSolvePct)}%)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums mt-0.5">
                      of {stats.solvedWords.toLocaleString()} completed clues
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500 dark:text-purple-300">
                      Hints Used
                    </div>
                    <div className="text-lg font-extrabold font-mono-tabular tabular-nums text-amber-600 dark:text-[#F6C915] mt-0.5">
                      {hintsUsed.toLocaleString()}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-purple-300/80 font-mono-tabular tabular-nums mt-0.5">
                      {stats.revealedSquaresCount.toLocaleString()} revealed squares
                      {stats.hintsPerWord !== null
                        ? ` · ${stats.hintsPerWord.toFixed(2)} / clue`
                        : ''}
                    </div>
                  </div>
                </div>
              </section>

              {/* Grid & Clue Type Breakdowns */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-[#3b0d47] dark:text-white">
                  Grid &amp; Clue Breakdown
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                  {[
                    {
                      label: 'Squares Filled',
                      solved: stats.filledCells,
                      total: puzzle.totalWhiteCells,
                      sub: `${stats.remainingCells.toLocaleString()} empty squares remaining`,
                    },
                    {
                      label: 'Themed Quests',
                      solved: completedQuestsCount,
                      total: puzzle.quests.length,
                      sub: `${Math.max(0, puzzle.quests.length - completedQuestsCount)} quests remaining`,
                    },
                    {
                      label: 'Across Clues',
                      solved: stats.acrossSolved,
                      total: stats.acrossTotal,
                      sub: `${(stats.acrossTotal - stats.acrossSolved).toLocaleString()} remaining`,
                    },
                    {
                      label: 'Down Clues',
                      solved: stats.downSolved,
                      total: stats.downTotal,
                      sub: `${(stats.downTotal - stats.downSolved).toLocaleString()} remaining`,
                    },
                    {
                      label: 'Standard Clues',
                      solved: stats.standardSolved,
                      total: stats.standardTotal,
                      sub: `${(stats.standardTotal - stats.standardSolved).toLocaleString()} remaining`,
                    },
                    {
                      label: 'Cryptic Clues',
                      solved: stats.crypticSolved,
                      total: stats.crypticTotal,
                      sub: `${(stats.crypticTotal - stats.crypticSolved).toLocaleString()} remaining`,
                    },
                  ].map((row) => {
                    const ratio = row.total > 0 ? row.solved / row.total : 0;
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#3b0d47] dark:text-purple-100">
                            {row.label}
                          </span>
                          <span className="font-mono-tabular tabular-nums text-slate-600 dark:text-purple-200">
                            <strong className="text-[#2B0938] dark:text-white">
                              {row.solved.toLocaleString()}
                            </strong>
                            /{row.total.toLocaleString()} · {formatPct(row.solved, row.total)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-purple-100 dark:bg-[#11031A] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#D4A437] dark:bg-[#F6C915] origin-left"
                            style={{
                              transform: `scaleX(${Math.max(ratio, row.solved > 0 ? 0.01 : 0)})`,
                            }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-purple-300/75 font-mono-tabular tabular-nums">
                          {row.sub}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Idle Auto-Pause Note */}
              <div className="flex items-start gap-2.5 pt-3 border-t border-purple-200/70 dark:border-purple-800/60 text-xs text-slate-600 dark:text-purple-200/80">
                <Clock className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Your play timer automatically pauses when you switch tabs, open menus, or stay
                  inactive for 2 minutes, keeping your clues/hour pace and completion estimate
                  accurate across sessions.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-purple-200/80">
                  Progress across every clue topic in this atlas.
                </p>
                <div className="flex items-center gap-1 p-0.5 bg-purple-100/80 dark:bg-[#11031A] rounded-lg border border-purple-200/80 dark:border-purple-800/70">
                  {(
                    [
                      { id: 'most-complete', label: 'Highest %' },
                      { id: 'most-remaining', label: 'Most Left' },
                      { id: 'alphabetical', label: 'A–Z' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCategorySort(opt.id)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        categorySort === opt.id
                          ? 'bg-[#2B0938] text-[#F6C915] dark:bg-[#F6C915] dark:text-[#1D0830]'
                          : 'text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-purple-200/70 dark:divide-purple-800/50 border-t border-purple-200/70 dark:border-purple-800/50">
                {sortedCategories.map((cat) => (
                  <div key={cat.name} className="py-3 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                      <span className="font-bold text-[#3b0d47] dark:text-white truncate">
                        {cat.name}
                      </span>
                      <span className="font-mono-tabular tabular-nums text-xs text-slate-600 dark:text-purple-200 whitespace-nowrap shrink-0">
                        <strong className="text-[#2B0938] dark:text-white">
                          {cat.solved.toLocaleString()}
                        </strong>
                        /{cat.total.toLocaleString()} · {formatPct(cat.solved, cat.total)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-purple-100 dark:bg-[#11031A] overflow-hidden">
                      <div
                        className={`h-full rounded-full origin-left ${
                          cat.pct >= 100
                            ? 'bg-emerald-500'
                            : 'bg-[#D4A437] dark:bg-[#F6C915]'
                        }`}
                        style={{
                          transform: `scaleX(${Math.max(cat.pct / 100, cat.solved > 0 ? 0.01 : 0)})`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'sectors' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-purple-200/80">
                Explore progress sector by sector. Select Jump to warp directly to the next
                unsolved clue in any sector.
              </p>

              <div className="divide-y divide-purple-200/70 dark:divide-purple-800/50 border-t border-purple-200/70 dark:border-purple-800/50">
                {stats.sectors.map((sec) => (
                  <div
                    key={sec.sectorId}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0 truncate">
                          <span className="text-xs sm:text-sm font-bold text-[#3b0d47] dark:text-white">
                            {sec.name}
                          </span>
                          {sec.questTitle && (
                            <span className="text-xs text-slate-500 dark:text-purple-300/80 ml-2">
                              · {sec.questTitle}
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tabular tabular-nums text-xs text-slate-600 dark:text-purple-200 whitespace-nowrap shrink-0">
                          <strong className="text-[#2B0938] dark:text-white">
                            {sec.solved.toLocaleString()}
                          </strong>
                          /{sec.total.toLocaleString()} · {formatPct(sec.solved, sec.total)}
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-purple-100 dark:bg-[#11031A] overflow-hidden">
                        <div
                          className={`h-full rounded-full origin-left ${
                            sec.pct >= 100
                              ? 'bg-emerald-500'
                              : 'bg-[#D4A437] dark:bg-[#F6C915]'
                          }`}
                          style={{
                            transform: `scaleX(${Math.max(sec.pct / 100, sec.solved > 0 ? 0.01 : 0)})`,
                          }}
                        />
                      </div>

                      {sec.questTotal > 0 && (
                        <div className="text-[11px] font-mono-tabular tabular-nums text-slate-500 dark:text-purple-300/75">
                          Quest: {sec.questSolved}/{sec.questTotal} words
                          {sec.questComplete ? ' · Completed' : ''}
                        </div>
                      )}
                    </div>

                    {onJumpToWord && sec.nextUnsolvedWord && (
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToWord(sec.nextUnsolvedWord!);
                          onClose();
                        }}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-bold text-[#4a1259] dark:text-[#F6C915] bg-purple-100/80 dark:bg-[#240938] hover:bg-purple-200/80 dark:hover:bg-purple-900/70 border border-purple-200 dark:border-purple-700/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
                      >
                        <span>Jump</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-purple-200/80 dark:border-purple-800/70 bg-purple-50/50 dark:bg-[#240938]/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-purple-300 font-mono-tabular tabular-nums">
            <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915] shrink-0" />
            <span>
              {stats.filledCells.toLocaleString()} / {puzzle.totalWhiteCells.toLocaleString()}{' '}
              squares filled
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-extrabold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
