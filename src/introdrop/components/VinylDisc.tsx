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
        <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-[#F6C915]/75 bg-[#1B052E] shadow-xl">
          {artworkUrl && !imgFailed ? (
            <img
              src={artworkUrl}
              alt={`${trackTitle ?? 'Track'} cover`}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0948] to-[#11031D] text-[#F6C915]">
              <Music2
                className={
                  soloMobileCompact
                    ? 'w-10 h-10 sm:w-12 sm:h-12 mb-1 sm:mb-2 opacity-80'
                    : 'w-12 h-12 mb-2 opacity-80'
                }
              />
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#FFE47A]/80">
                Revealed
              </span>
            </div>
          )}
          <div
            className={`${
              soloMobileCompact ? 'hidden sm:block' : ''
            } absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#160524]/90 border border-[#F6C915]/50 text-[10px] font-bold uppercase tracking-wider text-[#FFE47A]`}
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
      style={{ contain: 'layout paint' }}
    >
      {/* Non-rotating outer ring & drop shadow (keeps GPU compositor static while only inner label rotates) */}
      <div
        className={`relative w-full h-full rounded-full border-2 shadow-xl overflow-hidden transition-colors duration-300 ${
          isPlaying
            ? 'border-[#F6C915]/85 bg-[#150423]'
            : 'border-[#D4A437]/60 bg-[#140421]'
        }`}
      >
        {/* Static vector vinyl grooves (zero per-frame gradient shader re-rasterization) */}
        <svg
          viewBox="0 0 200 200"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle cx="100" cy="100" r="92" fill="none" stroke="#280944" strokeWidth="1.2" />
          <circle cx="100" cy="100" r="82" fill="none" stroke="#23073B" strokeWidth="1" />
          <circle cx="100" cy="100" r="72" fill="none" stroke="#2A0A47" strokeWidth="1.2" />
          <circle cx="100" cy="100" r="62" fill="none" stroke="#23073B" strokeWidth="1" />
          <circle cx="100" cy="100" r="53" fill="none" stroke="#2E0C4F" strokeWidth="1.2" />
          {/* Static studio light sheen arc */}
          <path
            d="M 100 100 L 165 32 A 96 96 0 0 1 190 74 Z"
            fill="#FFE47A"
            fillOpacity={isPlaying ? '0.13' : '0.07'}
          />
          <path
            d="M 100 100 L 35 168 A 96 96 0 0 1 10 126 Z"
            fill="#D4A437"
            fillOpacity={isPlaying ? '0.1' : '0.05'}
          />
        </svg>

        {/* Lightweight rotating inner record label (only spins when actively playing) */}
        <div
          className={`absolute inset-[26%] sm:inset-[27%] rounded-full bg-gradient-to-br from-[#3A0E61] via-[#23063A] to-[#160524] border-2 border-[#F6C915]/80 flex flex-col items-center justify-center ${
            isPlaying ? 'introdrop-vinyl-spin' : ''
          }`}
        >
          <img
            src="/brand-logo.png"
            alt="Missing Piece"
            className={`${
              soloMobileCompact
                ? 'w-5 h-5 min-[390px]:w-6 min-[390px]:h-6 sm:w-8 sm:h-8'
                : 'w-7 h-7'
            } object-contain opacity-95 mb-0.5`}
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
        <Disc3 className="w-3 h-3 text-[#F6C915]" />
        <span>{isPlaying ? 'Spinning Intro' : 'Mystery Track'}</span>
      </div>
    </div>
  );
});
