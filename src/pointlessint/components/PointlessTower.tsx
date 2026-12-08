import React, { useMemo } from 'react';
import { Award, CheckCircle2, Clock, Sparkles, Trophy, XCircle } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type { ColumnOverlayState, ColumnSweepEntry } from '../types/game';

interface PointlessTowerProps {
  columnOverlay: ColumnOverlayState | null;
  jackpot: number;
  contained?: boolean;
}

const TOTAL_SEGMENTS = 25; // Each segment represents 4 points (100 -> 0)

export const PointlessTower: React.FC<PointlessTowerProps> = ({
  columnOverlay,
  jackpot,
  contained = false,
}) => {
  const entries = columnOverlay?.entries ?? [];

  const revealedEntries = useMemo(
    () =>
      entries
        .filter((e) => e.revealed)
        .sort((a, b) => a.score - b.score || a.contestantName.localeCompare(b.contestantName)),
    [entries]
  );

  // Group revealed entries by score (0..100) so we can pin avatars cleanly at each score height on the tower
  const scorePins = useMemo(() => {
    const map = new Map<number, ColumnSweepEntry[]>();
    for (const entry of revealedEntries) {
      const bucket = map.get(entry.score) || [];
      bucket.push(entry);
      map.set(entry.score, bucket);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [revealedEntries]);

  if (!columnOverlay || !columnOverlay.active) return null;

  const {
    title,
    subtitle,
    currentDisplayScore,
    status,
    holdSecondsLeft,
    latestRevealedName,
    latestRevealedAnswer,
    latestRevealedScore,
    latestFact,
  } = columnOverlay;

  const isWrong = status === 'wrong';
  const isPointless = status === 'pointless';
  const isHolding = status === 'holding';
  const isCounting = status === 'counting';

  const segments = contained ? 25 : 30;
  const litSegments = isWrong
    ? segments
    : currentDisplayScore === 0
      ? 0
      : Math.ceil(
          (Math.max(0, Math.min(100, currentDisplayScore)) / 100) * segments
        );

  const statusHeadline = isPointless
    ? 'POINTLESS! +£250 JACKPOT'
    : isWrong
      ? '100 POINTS · NO CORRECT ANSWERS'
      : isHolding
        ? 'FINAL COLUMN RESULT'
        : 'COUNTING DOWN 100 → 0';

  const wrapperClass = contained
    ? 'absolute inset-0 z-40 p-2 bg-[#0D0216]/96 backdrop-blur-sm flex flex-col'
    : 'fixed inset-0 z-40 p-3 sm:p-6 bg-[#0B0115]/94 backdrop-blur-md flex items-center justify-center';

  const innerFrameClass = contained
    ? 'pl-tower-bezel rounded-xl p-[2.5px] w-full h-full flex flex-col'
    : 'pl-tower-bezel rounded-3xl p-[3px] w-full max-w-6xl h-full max-h-[92vh] flex flex-col shadow-[0_30px_90px_rgba(0,0,0,0.9)]';

  return (
    <div className={wrapperClass}>
      <div className={innerFrameClass}>
        <div
          className={`relative flex-1 min-h-0 ${
            contained ? 'rounded-[10px] p-3 gap-2.5' : 'rounded-[21px] p-5 sm:p-7 gap-4'
          } bg-gradient-to-b from-[#25073F] via-[#170428] to-[#0C0215] text-white flex flex-col overflow-hidden`}
        >
          {/* Ambient Studio Watermark */}
          <img
            src="/assets/aistudio/3d_logo_944e5372.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute -right-12 -bottom-12 w-64 h-64 object-contain opacity-[0.06]"
          />

          {/* Top Header Bar */}
          <div className="relative z-10 shrink-0 flex items-center justify-between gap-3 pb-2.5 border-b border-[#F6C915]/30">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className={`${
                  contained ? 'w-7 h-7' : 'w-10 h-10'
                } rounded-xl object-contain bg-[#2B0944] p-1 border border-[#F6C915]/55 shrink-0`}
              />
              <div className="min-w-0 leading-tight">
                <div
                  className={`font-pl-display font-bold uppercase tracking-wider truncate ${
                    contained ? 'text-sm' : 'text-xl sm:text-2xl'
                  } ${
                    isPointless
                      ? 'text-[#FFE47A]'
                      : isWrong
                        ? 'text-red-400'
                        : 'text-white'
                  }`}
                >
                  {statusHeadline}
                </div>
                <div
                  className={`text-[#D5BEEB] truncate font-medium ${
                    contained ? 'text-[10px]' : 'text-xs sm:text-sm'
                  }`}
                >
                  {title} {subtitle ? `· ${subtitle}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {holdSecondsLeft !== null && holdSecondsLeft > 0 && (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-lg bg-[#360E57] border border-[#F6C915]/60 text-[#FFE47A] font-pl-mono font-extrabold tabular-nums ${
                    contained ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs sm:text-sm'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 text-[#F6C915]" />
                  <span>Board in {holdSecondsLeft}s</span>
                </div>
              )}

              <div
                className={`inline-flex items-center gap-1.5 rounded-lg bg-[#2B0944] border border-[#F6C915]/50 font-pl-mono font-extrabold text-[#F6C915] tabular-nums ${
                  contained ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-base sm:text-lg'
                }`}
              >
                <Trophy className={contained ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                <span>£{jackpot.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Center Enlarged Column + Passed Players Roster */}
          <div className="relative z-10 flex-1 min-h-0 grid grid-cols-12 gap-3 sm:gap-5 items-stretch">
            {/* Left / Center: Giant Vertical 100 -> 0 Column with Live Score-Height Avatar Pins */}
            <div
              className={`${
                contained ? 'col-span-6' : 'col-span-12 lg:col-span-7'
              } min-h-0 flex flex-col items-center justify-between gap-2 py-1`}
            >
              {/* Column + Scale + Floating Player Avatar Pins */}
              <div className="relative flex-1 w-full min-h-0 flex items-stretch justify-center gap-2.5 sm:gap-4 px-2">
                {/* Scale Numbers 100..0 */}
                <div
                  className={`flex flex-col justify-between py-2 font-pl-mono font-extrabold text-[#C8B2DE] text-right select-none shrink-0 ${
                    contained ? 'text-[10px] w-6' : 'text-xs sm:text-sm w-8'
                  }`}
                >
                  <span>100</span>
                  <span>75</span>
                  <span>50</span>
                  <span>25</span>
                  <span className="text-[#F6C915]">0</span>
                </div>

                {/* Vertical Segmented Column Housing */}
                <div className="relative flex flex-col items-center shrink-0">
                  <div
                    className={`relative flex-1 ${
                      contained
                        ? 'w-24 p-1.5 gap-[2.5px]'
                        : 'w-36 sm:w-44 p-2.5 gap-[3.5px]'
                    } rounded-2xl bg-[#080110] border-2 flex flex-col-reverse justify-between transition-colors duration-200 ${
                      isWrong
                        ? 'border-red-500 shadow-[0_0_32px_rgba(239,68,68,0.55)]'
                        : isPointless
                          ? 'border-[#F6C915] shadow-[0_0_46px_rgba(246,201,21,0.75)]'
                          : 'border-[#F6C915]/50 shadow-[inset_0_0_24px_rgba(0,0,0,0.9)]'
                    }`}
                  >
                    {Array.from({ length: segments }, (_, i) => {
                      const isLit = i < litSegments;
                      const isTopCap = i === litSegments - 1 && isLit && !isWrong;

                      let barColor = 'bg-[#1D0733]/65';
                      if (isWrong) {
                        barColor = 'bg-gradient-to-r from-red-700 via-red-500 to-red-700';
                      } else if (isLit) {
                        if (isTopCap) {
                          barColor =
                            'bg-gradient-to-r from-[#FFF0A6] via-[#F6C915] to-[#FFF0A6] shadow-[0_0_12px_rgba(246,201,21,0.95)]';
                        } else if (i < Math.ceil(segments * 0.25)) {
                          barColor =
                            'bg-gradient-to-r from-emerald-600 via-emerald-400 to-emerald-600';
                        } else if (i < Math.ceil(segments * 0.6)) {
                          barColor =
                            'bg-gradient-to-r from-[#6D28D9] via-[#A855F7] to-[#6D28D9]';
                        } else {
                          barColor =
                            'bg-gradient-to-r from-[#581C87] via-[#9333EA] to-[#581C87]';
                        }
                      }

                      return (
                        <div
                          key={i}
                          className={`w-full flex-1 rounded-[2px] transition-colors duration-100 ${barColor}`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Live Avatar Pin Rail positioned at each player's exact score height (0% -> 100%) */}
                <div className="relative flex-1 min-w-[96px] sm:min-w-[160px] my-2">
                  {/* Subtle horizontal guide lines */}
                  {[0, 25, 50, 75, 100].map((mark) => (
                    <div
                      key={mark}
                      className="absolute left-0 right-0 border-t border-dashed border-[#F6C915]/15 pointer-events-none"
                      style={{ bottom: `${mark}%` }}
                    />
                  ))}

                  {/* Moving Sweep Line Indicator */}
                  {isCounting && (
                    <div
                      className="absolute left-0 right-0 border-t-2 border-[#F6C915] shadow-[0_0_12px_#F6C915] transition-all duration-75 pointer-events-none"
                      style={{
                        bottom: `${Math.max(0, Math.min(100, currentDisplayScore))}%`,
                      }}
                    />
                  )}

                  {/* Player Profile Picture Pins popping in as the column passes their score */}
                  {scorePins.map(([score, group]) => {
                    const clampedPct = Math.max(2, Math.min(96, score));
                    const isZeroPin = score === 0;
                    const isWrongPin = score >= 100;
                    const maxAvatars = contained ? 3 : 5;
                    const visibleGroup = group.slice(0, maxAvatars);
                    const overflowCount = group.length - visibleGroup.length;

                    return (
                      <div
                        key={`pin-${score}`}
                        className="pl-pop-in absolute left-0 flex items-center gap-1.5 -translate-y-1/2 z-10 max-w-full"
                        style={{ bottom: `${clampedPct}%` }}
                      >
                        <span
                          className={`h-0.5 shrink-0 ${
                            contained ? 'w-2.5' : 'w-4'
                          } ${
                            isZeroPin
                              ? 'bg-[#F6C915]'
                              : isWrongPin
                                ? 'bg-red-500'
                                : 'bg-emerald-400'
                          }`}
                        />
                        <div
                          className={`flex items-center gap-1 rounded-full border shadow-lg ${
                            contained ? 'px-1.5 py-0.5' : 'px-2 py-1'
                          } ${
                            isZeroPin
                              ? 'bg-[#78350F]/95 border-[#F6C915] pl-pointless-glow'
                              : isWrongPin
                                ? 'bg-red-950/95 border-red-400/80'
                                : 'bg-[#2B0944]/95 border-emerald-400/70'
                          }`}
                        >
                          <div className="flex items-center -space-x-1.5">
                            {visibleGroup.map((p) => (
                              <DecoratedAvatar
                                key={p.contestantId}
                                handle={p.username || p.contestantName}
                                displayName={p.contestantName}
                                src={p.avatarUrl}
                                alt={p.contestantName}
                                className={`${
                                  contained ? 'w-5 h-5' : 'w-7 h-7'
                                } border-2 border-[#F6C915]/80`}
                                fallbackClassName="text-[9px] font-black text-white"
                                fallbackStyle={{ backgroundColor: p.avatarColor }}
                              />
                            ))}
                          </div>
                          {overflowCount > 0 && (
                            <span className="text-[10px] font-extrabold text-[#FFE47A] pl-0.5">
                              +{overflowCount}
                            </span>
                          )}
                          <span
                            className={`font-pl-mono font-extrabold tabular-nums ${
                              contained ? 'text-[10px]' : 'text-xs'
                            } ${
                              isZeroPin
                                ? 'text-[#FFE47A]'
                                : isWrongPin
                                  ? 'text-red-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {isZeroPin ? '0!' : score}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Big Digital Readout Box at Foot of Column */}
              <div className="shrink-0 flex items-center gap-3">
                <div
                  className={`${
                    contained
                      ? 'px-5 py-1.5 min-w-[110px]'
                      : 'px-8 py-2.5 min-w-[155px]'
                  } rounded-2xl border-2 text-center shadow-2xl ${
                    isWrong
                      ? 'bg-red-700 border-red-300 text-white'
                      : isPointless
                        ? 'bg-gradient-to-b from-[#FFE47A] to-[#D4A437] border-[#FFF5C0] text-[#220636] pl-pointless-glow'
                        : 'bg-[#19052B] border-[#F6C915] text-white'
                  }`}
                >
                  <div
                    className={`font-pl-mono font-extrabold leading-none tabular-nums ${
                      contained ? 'text-4xl' : 'text-5xl sm:text-6xl'
                    }`}
                  >
                    {currentDisplayScore}
                  </div>
                </div>

                {latestRevealedName && (
                  <div
                    className={`rounded-xl border px-3 py-1.5 min-w-0 max-w-[260px] ${
                      latestRevealedScore === 0
                        ? 'bg-[#78350F]/55 border-[#F6C915]'
                        : latestRevealedScore === 100
                          ? 'bg-red-950/55 border-red-400/60'
                          : 'bg-[#2B0944]/85 border-emerald-400/50'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#FFE47A] truncate">
                      {latestRevealedName}
                    </div>
                    <div className="font-pl-display text-sm sm:text-base font-bold uppercase truncate text-white">
                      {latestRevealedAnswer} · {latestRevealedScore}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Panel: Live Passed Players Profile Picture Feed */}
            <div
              className={`${
                contained ? 'col-span-6' : 'col-span-12 lg:col-span-5'
              } min-h-0 rounded-2xl bg-[#12031E]/90 border border-[#F6C915]/30 p-3 flex flex-col gap-2 overflow-hidden`}
            >
              <div className="shrink-0 flex items-center justify-between gap-2 pb-1.5 border-b border-[#F6C915]/20">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFE47A]">
                  Players Passed ({revealedEntries.length}/{entries.length})
                </span>
                <span className="text-[10px] font-semibold text-[#C8B2DE]">
                  Lowest Score Wins
                </span>
              </div>

              {revealedEntries.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-3 text-[#C8B2DE]">
                  <Sparkles className="w-7 h-7 text-[#F6C915] mb-2 animate-pulse" />
                  <div className="font-pl-display text-base font-bold uppercase text-white">
                    Column Dropping…
                  </div>
                  <p className="text-xs mt-1">
                    Players appear here with their profile picture the instant the column
                    passes their score!
                  </p>
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto pl-scroll space-y-1.5 pr-1">
                  {revealedEntries.map((entry) => (
                    <div
                      key={entry.contestantId}
                      className={`pl-pop-in rounded-xl border flex items-center justify-between gap-2 ${
                        contained ? 'px-2 py-1.5' : 'px-3 py-2'
                      } ${
                        entry.isPointless
                          ? 'bg-[#78350F]/55 border-[#F6C915]'
                          : entry.isCorrect
                            ? 'bg-[#2B0944]/85 border-emerald-400/45'
                            : 'bg-red-950/45 border-red-500/45'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <DecoratedAvatar
                          handle={entry.username || entry.contestantName}
                          displayName={entry.contestantName}
                          src={entry.avatarUrl}
                          alt={entry.contestantName}
                          className={`${
                            contained ? 'w-7 h-7' : 'w-9 h-9'
                          } border-2 border-[#F6C915]/70`}
                          fallbackClassName="text-xs font-black text-white"
                          fallbackStyle={{ backgroundColor: entry.avatarColor }}
                        />
                        <div className="min-w-0">
                          <div
                            className={`font-bold text-white truncate ${
                              contained ? 'text-xs' : 'text-sm'
                            }`}
                          >
                            {entry.contestantName}
                          </div>
                          <div
                            className={`truncate ${
                              contained ? 'text-[10px]' : 'text-xs'
                            } ${
                              entry.isPointless
                                ? 'text-[#FFE47A] font-semibold'
                                : entry.isCorrect
                                  ? 'text-[#D5BEEB]'
                                  : 'text-red-300'
                            }`}
                          >
                            {entry.matchedAnswerText || entry.guess}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {entry.isPointless ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F6C915] text-[#220636] font-pl-mono text-xs font-extrabold">
                            <Sparkles className="w-3 h-3" /> 0!
                          </span>
                        ) : entry.isCorrect ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/30 border border-emerald-400/55 text-emerald-200 font-pl-mono text-xs font-extrabold tabular-nums">
                            <CheckCircle2 className="w-3 h-3" /> {entry.score}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600/85 text-white font-pl-mono text-xs font-extrabold">
                            <XCircle className="w-3 h-3" /> 100
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Co-host trivia note */}
              {!contained && latestFact && (
                <div className="shrink-0 pt-2 border-t border-[#F6C915]/20 flex items-center gap-2 text-xs text-[#FFE47A]">
                  <Award className="w-4 h-4 text-[#F6C915] shrink-0" />
                  <span className="line-clamp-2">{latestFact}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
