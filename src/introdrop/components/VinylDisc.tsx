import React, { useEffect, useState } from 'react';
import { Disc3, Music2 } from 'lucide-react';

interface VinylDiscProps {
  isPlaying: boolean;
  isRevealed: boolean;
  artworkUrl?: string;
  trackTitle?: string;
  artistName?: string;
  clipDuration: number;
  compact?: boolean;
  soloMobileCompact?: boolean;
  sizeClass?: string;
}

export const VinylDisc: React.FC<VinylDiscProps> = React.memo(({
  isPlaying,
  isRevealed,
  artworkUrl,
  trackTitle,
  artistName,
  clipDuration,
  compact = false,
  soloMobileCompact = false,
  sizeClass,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [artworkUrl]);

  const sizeClasses =
    sizeClass ||
    (soloMobileCompact
      ? 'w-28 h-28 min-[390px]:w-36 min-[390px]:h-36 sm:w-52 sm:h-52'
      : compact
        ? 'w-36 h-36 sm:w-40 sm:h-40'
        : 'w-44 h-44 sm:w-52 sm:h-52');

  if (isRevealed) {
    return (
      <div
        className={`relative ${sizeClasses} mx-auto shrink-0 introdrop-stage-reveal select-none`}
      >
        <div className="absolute -inset-1.5 sm:-inset-2 rounded-2xl bg-gradient-to-tr from-[#F6C915]/25 via-[#A855F7]/20 to-[#FFE47A]/25 opacity-85" />
        <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-[#F6C915]/75 bg-[#1B052E] shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
          {artworkUrl && !imgFailed ? (
            <img
              src={artworkUrl}
              alt={`${trackTitle ?? 'Track'} cover`}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0948] to-[#11031D] text-[#F6C915]">
              <Music2 className={soloMobileCompact ? 'w-10 h-10 sm:w-12 sm:h-12 mb-1 sm:mb-2 opacity-80' : 'w-12 h-12 mb-2 opacity-80'} />
              <span
                className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#FFE47A]/80"
              >
                Revealed
              </span>
            </div>
          )}
          <div
            className={`${
              soloMobileCompact ? 'hidden sm:block' : ''
            } absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#160524]/85 border border-[#F6C915]/50 text-[10px] font-bold uppercase tracking-wider text-[#FFE47A]`}
          >
            {artistName ? 'Unlocked' : 'Revealed'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative ${sizeClasses} mx-auto shrink-0 select-none flex items-center justify-center`}
    >
      {/* Ambient gold/plum aura (zero CSS filter blur for smooth OBS/TikTok LIVE Studio compositing) */}
      <div
        className={`absolute -inset-3 rounded-full transition-opacity duration-500 pointer-events-none ${
          isPlaying ? 'opacity-90' : 'opacity-45'
        }`}
        style={{
          background: isPlaying
            ? 'radial-gradient(circle, rgba(246,201,21,0.28) 0%, rgba(168,85,247,0.16) 52%, transparent 72%)'
            : 'radial-gradient(circle, rgba(212,164,55,0.16) 0%, rgba(91,31,139,0.12) 52%, transparent 72%)',
        }}
      />

      {/* Spinning vinyl platter */}
      <div
        className={`relative w-full h-full rounded-full border-2 border-[#D4A437]/65 shadow-[0_12px_32px_rgba(0,0,0,0.65)] sm:shadow-[0_14px_36px_rgba(0,0,0,0.65)] introdrop-vinyl-spin ${
          isPlaying ? '' : 'introdrop-vinyl-paused'
        }`}
        style={{
          background:
            'repeating-radial-gradient(circle at center, #140421 0px, #140421 3px, #210738 4px, #140421 6px)',
        }}
      >
        {/* Subtle metallic sheen arc */}
        <div
          className="absolute inset-0 rounded-full opacity-35 pointer-events-none"
          style={{
            background:
              'conic-gradient(from 40deg, transparent 0deg, rgba(255,228,122,0.45) 32deg, transparent 70deg, transparent 210deg, rgba(212,164,55,0.35) 245deg, transparent 290deg)',
          }}
        />

        {/* Inner royal plum & gold record label */}
        <div
          className="absolute inset-[26%] sm:inset-[27%] rounded-full bg-gradient-to-br from-[#3A0E61] via-[#23063A] to-[#160524] border-2 border-[#F6C915]/80 flex flex-col items-center justify-center shadow-inner"
        >
          <img
            src="/brand-logo.png"
            alt="Missing Piece"
            className={`${
              soloMobileCompact ? 'w-5 h-5 min-[390px]:w-6 min-[390px]:h-6 sm:w-8 sm:h-8' : 'w-7 h-7'
            } object-contain opacity-95 mb-0.5 drop-shadow-[0_0_6px_rgba(246,201,21,0.5)]`}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <span
            className={`${
              soloMobileCompact ? 'text-[10px] min-[390px]:text-xs sm:text-xs' : 'text-[10px]'
            } font-black uppercase tracking-widest text-[#FFE47A] leading-none`}
          >
            {clipDuration}s
          </span>
          {/* Center spindle hole */}
          <span
            className={`${
              soloMobileCompact ? 'hidden min-[390px]:block' : 'block'
            } mt-1 w-2 h-2 rounded-full bg-[#11031D] border border-[#F6C915]/60`}
          />
        </div>
      </div>

      {/* Live status corner badge */}
      <div
        className={`${
          soloMobileCompact ? 'hidden sm:flex' : 'flex'
        } absolute -bottom-2 px-2.5 py-0.5 rounded-full bg-[#1B052E] border border-[#D4A437]/50 text-[10px] font-bold uppercase tracking-wider text-[#FFE47A] shadow-md items-center gap-1.5`}
      >
        <Disc3 className={`w-3 h-3 text-[#F6C915] ${isPlaying ? 'animate-spin' : ''}`} />
        <span>{isPlaying ? 'Spinning Intro' : 'Mystery Track'}</span>
      </div>
    </div>
  );
});
