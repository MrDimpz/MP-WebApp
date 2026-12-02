import React, { useEffect, useMemo, useRef } from 'react';
import { Check, Sparkles, Vote } from 'lucide-react';
import {
  BannerTone,
  GwIntLastActionViewer,
  GwIntPhase,
  GwIntVoteEntry,
  GwIntVoteResultPopup,
  GwIntVoteTally,
} from '../types';

interface VoteTickerPillProps {
  phase: GwIntPhase;
  recentVotes: GwIntVoteEntry[];
  totalVotes: number;
  leadingVote: GwIntVoteTally | null;
  voteResultPopup: GwIntVoteResultPopup | null;
  bannerText: string;
  bannerTone: BannerTone;
  lastActionViewer: GwIntLastActionViewer | null;
  darkMode?: boolean;
  compact?: boolean;
}

function getToneClasses(tone: BannerTone, darkMode: boolean): string {
  switch (tone) {
    case 'gold':
      return darkMode
        ? 'bg-gradient-to-r from-[#3D145F]/95 via-[#4E1B75]/95 to-[#3D145F]/95 border-[#F6C915]/75 text-[#FFE47A]'
        : 'bg-gradient-to-r from-[#FEF3C7] via-[#FDE68A] to-[#FEF3C7] border-[#D97706]/60 text-[#78350F]';
    case 'emerald':
      return darkMode
        ? 'bg-gradient-to-r from-[#064E3B]/95 via-[#047857]/95 to-[#064E3B]/95 border-emerald-400/80 text-emerald-100'
        : 'bg-gradient-to-r from-emerald-50 via-emerald-100 to-emerald-50 border-emerald-500/65 text-emerald-950';
    case 'danger':
      return darkMode
        ? 'bg-gradient-to-r from-[#4C0519]/95 via-[#881337]/95 to-[#4C0519]/95 border-rose-400/80 text-rose-100'
        : 'bg-gradient-to-r from-rose-50 via-rose-100 to-rose-50 border-rose-500/65 text-rose-950';
    case 'plum':
      return darkMode
        ? 'bg-gradient-to-r from-[#2B0944]/95 via-[#3F1261]/95 to-[#2B0944]/95 border-[#C084FC]/65 text-[#F3E8FF]'
        : 'bg-gradient-to-r from-[#F3E8FF] via-[#E9D5FF] to-[#F3E8FF] border-[#9333EA]/50 text-[#3B0764]';
    default:
      return darkMode
        ? 'bg-[#1D0630]/95 border-[#F6C915]/35 text-[#FAF7FF]'
        : 'bg-white border-[#D7C4EC] text-[#220636]';
  }
}

export const VoteTickerPill: React.FC<VoteTickerPillProps> = ({
  phase,
  recentVotes,
  totalVotes,
  leadingVote,
  voteResultPopup,
  bannerText,
  bannerTone,
  lastActionViewer,
  darkMode = true,
  compact = false,
}) => {
  const showResultPopup = Boolean(voteResultPopup && phase === 'PLAYING');
  const showScrollingVotes =
    !showResultPopup && phase === 'PLAYING' && recentVotes.length > 0;

  const activeTone: BannerTone = showResultPopup
    ? voteResultPopup!.tone
    : showScrollingVotes
    ? 'gold'
    : bannerTone;

  // Keep a stable append-only order per voting cycle so incoming votes never shift existing chips
  const orderMapRef = useRef<Map<string, number>>(new Map());
  const nextOrderRef = useRef<number>(0);

  const orderedVotes = useMemo(() => {
    if (recentVotes.length === 0) {
      orderMapRef.current.clear();
      nextOrderRef.current = 0;
      return [];
    }

    // Sort incoming chronologically first so newly arrived votes get strictly increasing slot numbers
    const byTime = [...recentVotes].sort((a, b) => a.votedAt - b.votedAt);
    const activeKeys = new Set<string>();
    for (const v of byTime) {
      const key = v.username.toLowerCase();
      activeKeys.add(key);
      if (!orderMapRef.current.has(key)) {
        orderMapRef.current.set(key, nextOrderRef.current++);
      }
    }
    // Prune stale keys when a fresh voting window starts
    for (const k of Array.from(orderMapRef.current.keys())) {
      if (!activeKeys.has(k)) {
        orderMapRef.current.delete(k);
      }
    }

    return [...recentVotes].sort(
      (a, b) =>
        (orderMapRef.current.get(a.username.toLowerCase()) ?? 0) -
        (orderMapRef.current.get(b.username.toLowerCase()) ?? 0)
    );
  }, [recentVotes]);

  // 60fps requestAnimationFrame pixel-offset marquee (immune to dynamic item additions & width changes)
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstCopyRef = useRef<HTMLDivElement | null>(null);
  const offsetPxRef = useRef<number>(0);

  useEffect(() => {
    if (!showScrollingVotes) {
      offsetPxRef.current = 0;
      if (trackRef.current) {
        trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const speedPxPerSec = compact ? 52 : 62;
    let rafId = 0;
    let lastTs: number | null = null;
    let cachedCopyWidth = firstCopyRef.current?.offsetWidth ?? 0;

    const ro =
      typeof ResizeObserver !== 'undefined' && firstCopyRef.current
        ? new ResizeObserver(() => {
            if (firstCopyRef.current) cachedCopyWidth = firstCopyRef.current.offsetWidth;
          })
        : null;
    if (ro && firstCopyRef.current) {
      ro.observe(firstCopyRef.current);
    }

    const startLoop = () => {
      if (rafId || document.hidden) return;
      lastTs = null;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = null;
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const tick = (ts: number) => {
      rafId = 0;
      if (document.hidden) return;
      if (lastTs === null) {
        lastTs = ts;
      }
      // Clamp dt to avoid jumps after tab-switch
      const dtSec = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const copyEl = firstCopyRef.current;
      const trackEl = trackRef.current;
      if (copyEl && trackEl) {
        if (cachedCopyWidth <= 1) cachedCopyWidth = copyEl.offsetWidth;
        if (cachedCopyWidth > 1) {
          offsetPxRef.current += speedPxPerSec * dtSec;
          if (offsetPxRef.current >= cachedCopyWidth) {
            offsetPxRef.current -= cachedCopyWidth;
          }
          trackEl.style.transform = `translate3d(${-offsetPxRef.current}px, 0, 0)`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    startLoop();
    return () => {
      stopLoop();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [showScrollingVotes, compact]);

  const renderVoteChip = (v: GwIntVoteEntry, key: string) => (
    <div
      key={key}
      className={`inline-flex items-center gap-1.5 rounded-full border shrink-0 shadow-sm ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${
        darkMode
          ? 'bg-[#1A052C]/90 border-[#F6C915]/45 text-white'
          : 'bg-white/90 border-[#D97706]/40 text-[#220636]'
      }`}
    >
      {v.avatarUrl ? (
        <img
          src={v.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          className={`${
            compact ? 'w-4 h-4' : 'w-5 h-5'
          } rounded-full object-cover border border-[#F6C915] shrink-0`}
        />
      ) : (
        <span
          className={`${
            compact ? 'w-4 h-4 text-[9px]' : 'w-5 h-5 text-[10px]'
          } rounded-full bg-gradient-to-br from-[#6D28D9] to-[#3B0764] text-[#FFE47A] font-extrabold flex items-center justify-center border border-[#F6C915]/60 shrink-0`}
        >
          {(v.nickname || v.username || '?').slice(0, 1).toUpperCase()}
        </span>
      )}
      <span
        className={`font-bold truncate ${
          compact ? 'max-w-[78px]' : 'max-w-[110px]'
        }`}
      >
        {v.nickname}
      </span>
      <span
        className={`inline-flex items-center justify-center rounded font-gw-display font-extrabold leading-none ${
          compact ? 'w-4 h-4 text-[11px]' : 'w-5 h-5 text-xs'
        } bg-[#F6C915] text-[#1D0830] shadow-xs`}
      >
        {v.letter}
      </span>
    </div>
  );

  return (
    <div
      className={`rounded-xl border shadow-md flex items-center justify-between gap-2.5 transition-colors overflow-hidden ${
        compact ? 'px-2.5 py-1.5 min-h-[44px]' : 'px-3.5 py-2 min-h-[54px]'
      } ${getToneClasses(activeTone, darkMode)}`}
    >
      {/* LEFT / CENTER: Pop-Up Result OR Smooth 60fps Scrolling Player Votes OR Stage Banner */}
      <div className="flex-1 min-w-0 overflow-hidden">
        {showResultPopup && voteResultPopup ? (
          <div
            key={voteResultPopup.id}
            className="gw-vote-pop flex items-center gap-2 min-w-0"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-lg bg-[#F6C915] text-[#1D0830] font-gw-display font-extrabold tracking-wider uppercase shrink-0 shadow ${
                compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm sm:text-base'
              }`}
            >
              <Sparkles className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
              CHAT VOTED &ldquo;{voteResultPopup.letter}&rdquo;
            </span>
            <span
              className={`font-extrabold truncate ${
                compact ? 'text-[11px]' : 'text-xs sm:text-sm'
              }`}
            >
              {voteResultPopup.detail}
            </span>
          </div>
        ) : showScrollingVotes ? (
          <div className="gw-vote-marquee-mask w-full overflow-hidden [container-type:inline-size]">
            <div
              ref={trackRef}
              className="flex items-center w-max will-change-transform"
            >
              <div
                ref={firstCopyRef}
                className="flex items-center gap-2 pr-4 shrink-0 min-w-[100cqw]"
              >
                {orderedVotes.map((v) =>
                  renderVoteChip(v, `a_${v.username}`)
                )}
              </div>
              <div
                className="flex items-center gap-2 pr-4 shrink-0 min-w-[100cqw]"
                aria-hidden="true"
              >
                {orderedVotes.map((v) =>
                  renderVoteChip(v, `b_${v.username}`)
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            {lastActionViewer?.avatarUrl && (
              <img
                src={lastActionViewer.avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className={`${
                  compact ? 'w-6 h-6' : 'w-8 h-8'
                } rounded-full object-cover border-2 border-[#F6C915] shrink-0`}
              />
            )}
            <div className="min-w-0">
              <div
                className={`font-extrabold leading-tight truncate ${
                  compact ? 'text-xs' : 'text-xs sm:text-sm'
                }`}
              >
                {bannerText}
              </div>
              {lastActionViewer && (
                <div
                  className={`font-semibold opacity-85 truncate ${
                    compact ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  {lastActionViewer.nickname} · {lastActionViewer.detail}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT-HAND PILL: Most Voted Letter (or Locked Result during Pop-Up) */}
      {showResultPopup && voteResultPopup ? (
        <div
          key={`pill_${voteResultPopup.id}`}
          className={`gw-vote-pop inline-flex items-center gap-1.5 rounded-lg bg-[#1D0830] border-2 border-[#F6C915] text-[#FFE47A] shrink-0 shadow-md ${
            compact ? 'px-2 py-0.5' : 'px-2.5 py-1'
          }`}
        >
          <span
            className={`inline-flex items-center justify-center rounded bg-[#F6C915] text-[#1D0830] font-gw-display font-black leading-none ${
              compact ? 'w-5 h-5 text-sm' : 'w-7 h-7 text-lg'
            }`}
          >
            {voteResultPopup.letter}
          </span>
          <div className="leading-none text-left">
            <div
              className={`font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-0.5 ${
                compact ? 'text-[9px]' : 'text-[10px]'
              }`}
            >
              <Check className="w-2.5 h-2.5" /> VOTED
            </div>
            <div
              className={`font-gw-display font-bold tabular-nums text-[#FFE47A] ${
                compact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              {voteResultPopup.votes}{' '}
              {voteResultPopup.votes === 1 ? 'VOTE' : 'VOTES'}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg bg-[#2B0944] border border-[#F6C915]/65 text-[#FFE47A] shrink-0 shadow ${
            compact ? 'px-2 py-0.5' : 'px-2.5 py-1'
          }`}
          title={
            leadingVote
              ? `Most voted letter: "${leadingVote.letter}" (${leadingVote.count} of ${totalVotes} votes)`
              : 'Waiting for chat letter votes'
          }
        >
          <span
            className={`inline-flex items-center justify-center rounded font-gw-display font-black leading-none ${
              compact ? 'w-5 h-5 text-sm' : 'w-7 h-7 text-lg'
            } ${
              leadingVote
                ? 'bg-[#F6C915] text-[#1D0830] shadow-[0_0_10px_rgba(246,201,21,0.5)]'
                : 'bg-white/10 text-[#C8B2DE]'
            }`}
          >
            {leadingVote ? leadingVote.letter : '—'}
          </span>
          <div className="leading-none text-left">
            <div
              className={`font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-0.5 ${
                compact ? 'text-[9px]' : 'text-[10px]'
              }`}
            >
              <Vote className="w-2.5 h-2.5 shrink-0" />
              {leadingVote ? 'TOP VOTE' : 'VOTES'}
            </div>
            <div
              className={`font-gw-display font-bold tabular-nums text-[#FFE47A] ${
                compact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              {leadingVote
                ? `${leadingVote.count}/${totalVotes}`
                : `${totalVotes} LIVE`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
