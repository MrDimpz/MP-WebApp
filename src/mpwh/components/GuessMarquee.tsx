import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { SmoothMarquee } from '@/components/smooth-marquee';
import type { GuessFeedItem } from '../shared/types';

interface GuessMarqueeProps {
  items: GuessFeedItem[];
  /** Render seamlessly inside the main game panel without an outer card frame */
  embedded?: boolean;
}

const LANE_CONFIGS = [
  { speedPxPerSec: 54, initialOffsetPx: 0 },
  { speedPxPerSec: 47, initialOffsetPx: 44 },
  { speedPxPerSec: 60, initialOffsetPx: 20 },
] as const;

function getPlayerInitials(name: string): string {
  const clean = name.replace(/^@+/, '').trim();
  if (!clean) return '?';
  const parts = clean.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function PlayerAvatar({ item }: { item: GuessFeedItem }) {
  const [imgFailed, setImgFailed] = useState(false);

  const fallbackHandle = item.tiktokHandle?.replace(/^@+/, '').trim();
  const resolvedSrc =
    item.avatarUrl && item.avatarUrl.trim()
      ? item.avatarUrl.trim()
      : fallbackHandle
      ? `/api/tiktok/avatar/${encodeURIComponent(fallbackHandle)}`
      : '';

  if (!resolvedSrc || imgFailed) {
    return (
      <div
        aria-hidden="true"
        className="h-5 w-5 rounded-full bg-gradient-to-br from-[#F6C915] to-[#B57B10] border border-[#FFE46B]/70 text-[#1D0830] flex items-center justify-center text-[8px] font-black leading-none shrink-0 select-none"
      >
        {getPlayerInitials(item.playerName)}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={item.playerName}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="h-5 w-5 rounded-full object-cover border border-[#F6C915]/55 bg-[#140321] shrink-0"
    />
  );
}

function GuessChipContent({ item }: { item: GuessFeedItem }) {
  const isDuplicate = item.alreadyGuessed || item.status === 'duplicate';
  const isSolved = item.status === 'solved' || item.status === 'buffer';

  return (
    <div
      className={`h-7 px-2.5 rounded-lg border inline-flex items-center gap-1.5 shrink-0 select-none ${
        isDuplicate
          ? 'border-amber-400/60 bg-amber-50 dark:bg-amber-950/40'
          : isSolved
          ? 'border-emerald-400/60 bg-emerald-50 dark:bg-emerald-950/50'
          : 'border-[#D7C4EC] dark:border-[#D4A437]/25 bg-white dark:bg-[#150424]'
      }`}
    >
      <PlayerAvatar item={item} />

      <span className="text-[11px] font-bold text-[#2B0938] dark:text-white max-w-[110px] truncate leading-none">
        {item.playerName}
      </span>

      <span
        className={`font-mono text-[11px] font-black tracking-[0.08em] uppercase px-1.5 py-[1px] rounded border leading-tight whitespace-nowrap shrink-0 ${
          isDuplicate
            ? 'border-amber-400/50 bg-amber-100/80 dark:bg-[#12031E] text-amber-800 dark:text-amber-200/90 line-through decoration-amber-600 dark:decoration-amber-400/75'
            : isSolved
            ? 'border-emerald-400/50 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-100'
            : 'border-[#D7C4EC] dark:border-[#D4A437]/30 bg-[#F3ECFB] dark:bg-[#24083C] text-[#5B21B6] dark:text-[#FFE46B]'
        }`}
      >
        {item.word}
      </span>

      {isDuplicate && (
        <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/60 bg-amber-100 dark:bg-amber-500/20 px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-200 leading-none whitespace-nowrap shrink-0">
          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
          Already guessed
        </span>
      )}
      {isSolved && (
        <span className="inline-flex items-center gap-0.5 rounded border border-emerald-400/60 bg-emerald-100 dark:bg-emerald-500/20 px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 leading-none whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
          Found
        </span>
      )}
    </div>
  );
}

/**
 * Triple-lane constant-speed 60fps pixel-offset marquee with append-only chip
 * ordering: new guesses smoothly append onto the right end of their assigned
 * lane without shifting existing chips or resetting scroll position.
 */
export function GuessMarquee({ items, embedded = false }: GuessMarqueeProps) {
  const laneAssignmentRef = useRef<Map<string, number>>(new Map());
  const nextLaneSlotRef = useRef<number>(0);

  const lanes = useMemo(() => {
    if (items.length === 0) {
      laneAssignmentRef.current.clear();
      nextLaneSlotRef.current = 0;
      return [[], [], []] as [GuessFeedItem[], GuessFeedItem[], GuessFeedItem[]];
    }

    const activeIds = new Set<string>();
    const result: [GuessFeedItem[], GuessFeedItem[], GuessFeedItem[]] = [[], [], []];

    // Walk oldest -> newest so lane assignment and chip order are strictly append-only
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      activeIds.add(item.id);
      let lane = laneAssignmentRef.current.get(item.id);
      if (lane === undefined) {
        lane = nextLaneSlotRef.current % LANE_CONFIGS.length;
        nextLaneSlotRef.current += 1;
        laneAssignmentRef.current.set(item.id, lane);
      }
      result[lane].push(item);
    }

    // Prune stale IDs if the feed was cleared or rotated
    for (const id of Array.from(laneAssignmentRef.current.keys())) {
      if (!activeIds.has(id)) {
        laneAssignmentRef.current.delete(id);
      }
    }

    return result;
  }, [items]);

  return (
    <div
      aria-label="Recent player guesses marquee"
      className={
        embedded
          ? 'border-t border-[#E6D9F5] dark:border-white/10 bg-[#F8F3FD]/90 dark:bg-[#180528]/85 px-3.5 sm:px-4 py-2 shrink-0'
          : 'rounded-2xl border border-[#D7C4EC] dark:border-[#D4A437]/35 bg-white/95 dark:bg-[#210736]/95 px-3 py-2 shadow-xl shrink-0'
      }
    >
      <div className="relative h-32 w-full overflow-hidden flex flex-col justify-between py-1">
        {items.length === 0 ? (
          <div className="h-full w-full flex items-center justify-center text-center px-3 rounded-lg border border-dashed border-[#D7C4EC] dark:border-[#D4A437]/25 bg-white/80 dark:bg-[#12031E]/70">
            <p className="text-[11px] font-medium text-[#6B4A8A] dark:text-[#B8A0D6] truncate">
              Player pictures, names, guesses &amp; duplicate alerts scroll here live.
            </p>
          </div>
        ) : (
          LANE_CONFIGS.map((cfg, laneIdx) => (
            <div key={laneIdx} className="h-9 w-full flex items-center">
              {lanes[laneIdx].length > 0 && (
                <SmoothMarquee
                  items={lanes[laneIdx]}
                  getItemKey={(entry) => entry.id}
                  speedPxPerSec={cfg.speedPxPerSec}
                  initialOffsetPx={cfg.initialOffsetPx}
                  gapPx={12}
                  heightClassName="h-9"
                  order="oldest-first"
                  ariaLabel={`Recent player guesses row ${laneIdx + 1}`}
                  renderItem={(entry) => <GuessChipContent item={entry} />}
                />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
