import React, { useMemo } from 'react';
import { Award, CheckCircle2, Clock, Sparkles, Trophy, XCircle } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type { ColumnOverlayState, ColumnSweepEntry } from '../types/game';

interface PointlessTowerProps {
  columnOverlay: ColumnOverlayState | null;
  jackpot: number;
  contained?: boolean;
}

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

  // Compute collision-free pill positions while keeping every column-edge tick & pointer at EXACT score%
  const positionedPins = useMemo(() => {
    const minGapPct = contained ? 9.5 : 7.5;
    const raw = scorePins.map(([score, group]) => {
      const exactPct = Math.max(0, Math.min(100, score));
      return { score, group, exactPct, pillPct: exactPct };
    });

    // Forward pass (bottom -> top) to separate overlapping badges
    for (let i = 1; i < raw.length; i++) {
      if (raw[i].pillPct - raw[i - 1].pillPct < minGapPct) {
        raw[i].pillPct = raw[i - 1].pillPct + minGapPct;
      }
    }
    // Clamp top to 100 and run backward pass (top -> bottom)
    if (raw.length > 0 && raw[raw.length - 1].pillPct > 100) {
      raw[raw.length - 1].pillPct = 100;
      for (let i = raw.length - 2; i >= 0; i--) {
        if (raw[i + 1].pillPct - raw[i].pillPct < minGapPct) {
          raw[i].pillPct = raw[i + 1].pillPct - minGapPct;
        }
      }
    }
    // Clamp bottom floor cleanly to 0
    for (const item of raw) {
      item.pillPct = Math.max(0, Math.min(100, item.pillPct));
    }
    return raw;
  }, [contained, scorePins]);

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

  const clampedDisplayScore = Math.max(0, Math.min(100, currentDisplayScore));
  const fillPct = isWrong ? 100 : clampedDisplayScore;

  const majorTicks = contained
    ? [0, 20, 40, 60, 80, 100]
    : [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const minorTicks = Array.from({ length: 21 }, (_, idx) => idx * 5);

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
            {/* Left / Center: Giant Precision 0..100 Vertical Column with Exact Score-Height Avatar Pins */}
            <div
              className={`${
                contained ? 'col-span-6' : 'col-span-12 lg:col-span-7'
              } min-h-0 flex flex-col items-center justify-between gap-2 py-1`}
            >
              {/* Shared Vertical Coordinate Frame: Scale, Column Inner Track & Pin Rail share exact 0%..100% height */}
              <div
                className={`relative flex-1 w-full min-h-0 flex items-stretch justify-center px-2 ${
                  contained ? 'py-3.5 gap-1.5' : 'py-5 gap-2'
                }`}
              >
                {/* Left Precision Scale Ruler (Exact bottom: mark% centered with translateY(50%)) */}
                <div
                  className={`relative select-none shrink-0 font-pl-mono font-extrabold text-[#C8B2DE] ${
                    contained ? 'w-8 text-[9px]' : 'w-11 text-[11px] sm:text-xs'
                  }`}
                >
                  {!isWrong && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-[2px] z-20 transition-[bottom] duration-75 ease-linear"
                      style={{
                        bottom: `${clampedDisplayScore}%`,
                        transform: 'translateY(50%)',
                      }}
                    >
                      <span className="block w-0 h-0 border-y-[4px] border-y-transparent border-l-[6px] border-l-[#F6C915] drop-shadow-[0_0_6px_rgba(246,201,21,0.95)]" />
                    </div>
                  )}
                  {minorTicks.map((mark) => {
                    const isMajor = majorTicks.includes(mark);
                    return (
                      <div
                        key={`scale-tick-${mark}`}
                        className="absolute right-0 flex items-center justify-end gap-1"
                        style={{
                          bottom: `${mark}%`,
                          transform: 'translateY(50%)',
                        }}
                      >
                        {isMajor && (
                          <span
                            className={`leading-none tabular-nums ${
                              mark === 0
                                ? 'text-[#F6C915]'
                                : mark === 100
                                  ? 'text-red-300'
                                  : 'text-[#D5BEEB]'
                            }`}
                          >
                            {mark}
                          </span>
                        )}
                        <span
                          className={`block shrink-0 ${
                            isMajor
                              ? mark === 0
                                ? 'w-2 h-[2px] bg-[#F6C915]'
                                : 'w-2 h-[1.5px] bg-[#F6C915]/60'
                              : 'w-1 h-[1px] bg-[#C8B2DE]/35'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Vertical Precision 100 -> 0 Column Housing (outer bezel overhangs via negative inset so inner track is exact 0..100%) */}
                <div
                  className={`relative shrink-0 ${
                    contained ? 'w-24' : 'w-36 sm:w-44'
                  }`}
                >
                  {/* Outer Bezel Frame */}
                  <div
                    className={`pointer-events-none absolute ${
                      contained ? '-inset-1.5 rounded-xl' : '-inset-2 rounded-2xl'
                    } bg-[#080110] border-2 transition-colors duration-200 ${
                      isWrong
                        ? 'border-red-500 shadow-[0_0_32px_rgba(239,68,68,0.55)]'
                        : isPointless
                          ? 'border-[#F6C915] shadow-[0_0_46px_rgba(246,201,21,0.75)]'
                          : 'border-[#F6C915]/55 shadow-[inset_0_0_24px_rgba(0,0,0,0.9)]'
                    }`}
                  />

                  {/* Exact 0%..100% Inner Column Track */}
                  <div className="relative w-full h-full">
                    {/* Clipped Fill & Broadcast Striation Layer */}
                    <div className="absolute inset-0 rounded-lg bg-[#140424] overflow-hidden">
                      {/* Exact 1-Point Precision Fill Bar */}
                      <div
                        className="absolute left-0 right-0 bottom-0 transition-[height] duration-75 ease-linear"
                        style={{
                          height: `${fillPct}%`,
                          background: isWrong
                            ? 'linear-gradient(90deg, #991B1B 0%, #EF4444 50%, #991B1B 100%)'
                            : 'linear-gradient(0deg, #10B981 0%, #34D399 16%, #9333EA 45%, #7E22CE 75%, #581C87 100%)',
                        }}
                      />

                      {/* Subtle Engraved 50-Bar Broadcast Striation Overlay (keeps iconic Pointless look without quantizing height!) */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(to top, rgba(8,1,16,0.58) 0px, rgba(8,1,16,0.58) 1.5px, transparent 1.5px, transparent 2%)',
                        }}
                      />

                      {/* Crisp 10-Point Calibration Lines inside Column */}
                      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((mark) => (
                        <div
                          key={`col-mark-${mark}`}
                          className="pointer-events-none absolute left-0 right-0 h-px bg-white/12"
                          style={{
                            bottom: `${mark}%`,
                            transform: 'translateY(50%)',
                          }}
                        />
                      ))}
                    </div>

                    {/* Unclipped Exact Revealed Player Score Hairlines Across the Column (never clipped at 0% or 100%) */}
                    {positionedPins.map((pin) => (
                      <div
                        key={`col-pin-line-${pin.score}`}
                        className={`pointer-events-none absolute left-0 right-0 z-10 ${
                          pin.score === 0
                            ? 'h-[2.5px] bg-[#F6C915] shadow-[0_0_10px_#F6C915]'
                            : pin.score >= 100
                              ? 'h-[2px] bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.9)]'
                              : 'h-[2px] bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                        }`}
                        style={{
                          bottom: `${pin.exactPct}%`,
                          transform: 'translateY(50%)',
                        }}
                      />
                    ))}

                    {/* Unclipped Live Glowing Golden Level Cap at EXACT currentDisplayScore% */}
                    {!isWrong && (
                      <div
                        className="pointer-events-none absolute left-0 right-0 z-20 h-[3px] bg-gradient-to-r from-[#FFF7C2] via-[#F6C915] to-[#FFF7C2] shadow-[0_0_14px_rgba(246,201,21,0.98)] transition-[bottom] duration-75 ease-linear"
                        style={{
                          bottom: `${clampedDisplayScore}%`,
                          transform: 'translateY(50%)',
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* Right Precision Avatar Pin Rail (EXACT same 0%..100% coordinate frame as Column Inner Track) */}
                <div className="relative flex-1 min-w-[110px] sm:min-w-[175px]">
                  {/* Subtle horizontal calibration guide lines aligned to exact major ticks */}
                  {majorTicks.map((mark) => (
                    <div
                      key={`rail-guide-${mark}`}
                      className={`pointer-events-none absolute left-0 right-0 border-t border-dashed ${
                        mark === 0
                          ? 'border-[#F6C915]/35'
                          : 'border-[#F6C915]/12'
                      }`}
                      style={{
                        bottom: `${mark}%`,
                        transform: 'translateY(50%)',
                      }}
                    />
                  ))}

                  {/* Moving Live Sweep Laser at EXACT currentDisplayScore% */}
                  {isCounting && (
                    <div
                      className="pointer-events-none absolute left-0 right-0 z-20 flex items-center transition-[bottom] duration-75 ease-linear"
                      style={{
                        bottom: `${clampedDisplayScore}%`,
                        transform: 'translateY(50%)',
                      }}
                    >
                      <span className="w-2 h-2 rotate-45 bg-[#F6C915] shadow-[0_0_10px_#F6C915] -ml-1 shrink-0" />
                      <span className="flex-1 h-[2px] bg-gradient-to-r from-[#F6C915] via-[#FFE47A]/80 to-transparent shadow-[0_0_10px_#F6C915]" />
                    </div>
                  )}

                  {/* SVG Precision Leader Lines from EXACT score% on Column Edge to each Player Score Pill */}
                  <svg
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 h-full overflow-visible z-10 ${
                      contained ? 'w-5' : 'w-7'
                    }`}
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {positionedPins.map((pin) => {
                      const yExact = 100 - pin.exactPct;
                      const yPill = 100 - pin.pillPct;
                      const strokeColor =
                        pin.score === 0
                          ? '#F6C915'
                          : pin.score >= 100
                            ? '#F87171'
                            : '#34D399';
                      return (
                        <path
                          key={`leader-${pin.score}`}
                          d={`M 0 ${yExact} C 45 ${yExact}, 55 ${yPill}, 100 ${yPill}`}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="2"
                          vectorEffect="non-scaling-stroke"
                        />
                      );
                    })}
                  </svg>

                  {/* Exact Column-Edge Anchor Dots at EXACT score% */}
                  {positionedPins.map((pin) => {
                    const isZeroPin = pin.score === 0;
                    const isWrongPin = pin.score >= 100;
                    return (
                      <div
                        key={`anchor-${pin.score}`}
                        className="pointer-events-none absolute left-0 z-20"
                        style={{
                          bottom: `${pin.exactPct}%`,
                          transform: 'translate(-50%, 50%)',
                        }}
                      >
                        <span
                          className={`block rounded-full border border-[#0B0115] ${
                            contained ? 'w-2 h-2' : 'w-2.5 h-2.5'
                          } ${
                            isZeroPin
                              ? 'bg-[#F6C915] shadow-[0_0_10px_#F6C915]'
                              : isWrongPin
                                ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.9)]'
                                : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                          }`}
                        />
                      </div>
                    );
                  })}

                  {/* Player Profile Picture Badges centered accurately with translateY(50%) on outer anchor */}
                  {positionedPins.map((pin) => {
                    const isZeroPin = pin.score === 0;
                    const isWrongPin = pin.score >= 100;
                    const maxAvatars = contained ? 3 : 5;
                    const visibleGroup = pin.group.slice(0, maxAvatars);
                    const overflowCount = pin.group.length - visibleGroup.length;

                    return (
                      <div
                        key={`pin-${pin.score}`}
                        className={`absolute right-0 z-10 flex items-center ${
                          contained ? 'left-5' : 'left-7'
                        }`}
                        style={{
                          bottom: `${pin.pillPct}%`,
                          transform: 'translateY(50%)',
                        }}
                      >
                        <div
                          className={`pl-pop-in inline-flex items-center gap-1 rounded-full border shadow-lg max-w-full ${
                            contained ? 'px-1.5 py-0.5' : 'px-2 py-0.5'
                          } ${
                            isZeroPin
                              ? 'bg-[#78350F]/95 border-[#F6C915] pl-pointless-glow'
                              : isWrongPin
                                ? 'bg-red-950/95 border-red-400/80'
                                : 'bg-[#2B0944]/95 border-emerald-400/75'
                          }`}
                        >
                          <div className="flex items-center -space-x-1.5 shrink-0">
                            {visibleGroup.map((p) => (
                              <DecoratedAvatar
                                key={p.contestantId}
                                handle={p.username || p.contestantName}
                                displayName={p.contestantName}
                                src={p.avatarUrl}
                                alt={p.contestantName}
                                className={`${
                                  contained ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'
                                } border-2 border-[#F6C915]/80`}
                                fallbackClassName="text-[9px] font-black text-white"
                                fallbackStyle={{ backgroundColor: p.avatarColor }}
                              />
                            ))}
                          </div>
                          {overflowCount > 0 && (
                            <span className="text-[10px] font-extrabold text-[#FFE47A] pl-0.5 shrink-0">
                              +{overflowCount}
                            </span>
                          )}
                          <span
                            className={`font-pl-mono font-extrabold tabular-nums shrink-0 ${
                              contained ? 'text-[10px]' : 'text-xs'
                            } ${
                              isZeroPin
                                ? 'text-[#FFE47A]'
                                : isWrongPin
                                  ? 'text-red-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {isZeroPin ? '0!' : pin.score}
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
