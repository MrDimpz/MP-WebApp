import React from 'react';

interface AudioWaveformProps {
  isPlaying: boolean;
  progress: number;
  elapsed: number;
  duration: number;
  compact?: boolean;
  soloMobileCompact?: boolean;
}

const BAR_HEIGHTS = [34, 62, 48, 86, 56, 94, 42, 78, 66, 98, 52, 82, 46, 74, 58, 90, 40, 68, 50, 76];

export const AudioWaveform: React.FC<AudioWaveformProps> = React.memo(({
  isPlaying,
  progress,
  elapsed,
  duration,
  compact = false,
  soloMobileCompact = false,
}) => {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const activeBarCount = Math.round(clampedProgress * BAR_HEIGHTS.length);
  const pulseStep = Math.floor(elapsed * 5);

  return (
    <div className={`w-full ${soloMobileCompact ? 'space-y-1.5 sm:space-y-2' : 'space-y-2'}`}>
      {/* Progress-driven EQ bars (zero infinite 60fps CSS keyframe layers for OBS/CEF GPU safety) */}
      <div
        className={`flex items-end justify-center gap-1 sm:gap-1.5 ${
          soloMobileCompact ? 'h-7 min-[390px]:h-9 sm:h-12' : compact ? 'h-9' : 'h-12'
        } px-2`}
        aria-hidden="true"
      >
        {BAR_HEIGHTS.map((h, idx) => {
          const isPassed = idx < activeBarCount;
          const isLead = isPlaying && Math.abs(idx - activeBarCount) <= 1;
          const dynamicHeight = isPlaying
            ? Math.max(
                22,
                Math.min(
                  100,
                  Math.round(h * (0.68 + 0.32 * Math.abs(Math.sin((pulseStep + idx) * 0.85))))
                )
              )
            : Math.round(h * 0.55);

          return (
            <span
              key={idx}
              style={{
                height: `${dynamicHeight}%`,
              }}
              className={`${soloMobileCompact ? 'w-1.5 sm:w-2' : 'w-1.5'} rounded-full transition-[height,background-color] duration-150 ${
                isPassed || isLead
                  ? 'bg-gradient-to-t from-[#D4A437] via-[#F6C915] to-[#FFE47A]'
                  : isPlaying
                    ? 'bg-[#A855F7]/70'
                    : 'bg-[#4E2375]/60'
              }`}
            />
          );
        })}
      </div>

      {/* Precision clip progress bar */}
      <div className="space-y-1">
        <div className="h-2 w-full rounded-full bg-[#11031D] border border-[#D4A437]/25 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-[#FFE47A] transition-[width] duration-100"
            style={{ width: `${Math.round(clampedProgress * 100)}%` }}
          />
        </div>
        <div
          className={`flex items-center justify-between ${
            soloMobileCompact ? 'text-xs sm:text-xs' : 'text-[11px]'
          } font-mono tabular-nums text-[#C8B2DE]`}
        >
          <span className="font-semibold">{elapsed.toFixed(1)}s</span>
          <span className="text-[#FFE47A] font-bold">Clip {duration.toFixed(0)}s</span>
        </div>
      </div>
    </div>
  );
});
