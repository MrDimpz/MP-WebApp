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

export const AudioWaveform: React.FC<AudioWaveformProps> = ({
  isPlaying,
  progress,
  elapsed,
  duration,
  compact = false,
  soloMobileCompact = false,
}) => {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const activeBarCount = Math.round(clampedProgress * BAR_HEIGHTS.length);

  return (
    <div className={`w-full ${soloMobileCompact ? 'space-y-1 sm:space-y-2' : 'space-y-2'}`}>
      <div
        className={`flex items-end justify-center gap-1 ${
          soloMobileCompact ? 'h-5 sm:h-12' : compact ? 'h-9' : 'h-12'
        } px-2`}
        aria-hidden="true"
      >
        {BAR_HEIGHTS.map((h, idx) => {
          const isPassed = idx < activeBarCount;
          const delayMs = (idx % 6) * 110;
          return (
            <span
              key={idx}
              style={{
                height: `${h}%`,
                animationDelay: `${delayMs}ms`,
              }}
              className={`w-1.5 rounded-full transition-colors duration-200 ${
                isPlaying ? 'introdrop-eq-active' : ''
              } ${
                isPassed
                  ? 'bg-gradient-to-t from-[#D4A437] via-[#F6C915] to-[#FFE47A] shadow-[0_0_8px_rgba(246,201,21,0.45)]'
                  : isPlaying
                    ? 'bg-[#A855F7]/75'
                    : 'bg-[#4E2375]/65'
              }`}
            />
          );
        })}
      </div>

      {/* Precision clip progress bar */}
      <div className={soloMobileCompact ? 'space-y-0.5 sm:space-y-1' : 'space-y-1'}>
        <div
          className={`${
            soloMobileCompact ? 'h-1.5 sm:h-2' : 'h-2'
          } w-full rounded-full bg-[#11031D] border border-[#D4A437]/20 overflow-hidden`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-[#FFE47A] transition-[width] duration-75"
            style={{ width: `${Math.round(clampedProgress * 100)}%` }}
          />
        </div>
        <div
          className={`flex items-center justify-between ${
            soloMobileCompact ? 'text-[10px] sm:text-[11px]' : 'text-[11px]'
          } font-mono tabular-nums text-[#C8B2DE]`}
        >
          <span>{elapsed.toFixed(1)}s</span>
          <span className="text-[#FFE47A] font-semibold">Clip {duration.toFixed(0)}s</span>
        </div>
      </div>
    </div>
  );
};
