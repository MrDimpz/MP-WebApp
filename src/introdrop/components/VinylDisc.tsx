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

export const VinylDisc: React.FC<VinylDiscProps> = ({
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
      ? 'w-[72px] h-[72px] sm:w-52 sm:h-52'
      : compact
        ? 'w-36 h-36 sm:w-40 sm:h-40'
        : 'w-44 h-44 sm:w-52 sm:h-52');

  if (isRevealed) {
    return (
      <div
        className={`relative ${sizeClasses} ${
          soloMobileCompact ? 'shrink-0 sm:mx-auto' : 'mx-auto'
        } introdrop-stage-reveal select-none`}
      >
        <div className="absolute -inset-1.5 sm:-inset-2 rounded-2xl bg-gradient-to-tr from-[#F6C915]/30 via-[#A855F7]/25 to-[#FFE47A]/30 blur-lg opacity-85" />
        <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#F6C915]/75 bg-[#1B052E] shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
          {artworkUrl && !imgFailed ? (
            <img
              src={artworkUrl}
              alt={`${trackTitle ?? 'Track'} cover`}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0948] to-[#11031D] text-[#F6C915]">
              <Music2 className={soloMobileCompact ? 'w-7 h-7 sm:w-12 sm:h-12 sm:mb-2 opacity-80' : 'w-12 h-12 mb-2 opacity-80'} />
              <span
                className={`${
                  soloMobileCompact ? 'hidden sm:inline' : ''
                } text-[11px] font-bold uppercase tracking-widest text-[#FFE47A]/80`}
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
      className={`relative ${sizeClasses} ${
        soloMobileCompact ? 'shrink-0 sm:mx-auto' : 'mx-auto'
      } select-none flex items-center justify-center`}
    >
      {/* Ambient gold/plum aura */}
      <div
        className={`absolute -inset-1.5 sm:-inset-2.5 rounded-full transition-opacity duration-500 blur-lg sm:blur-xl ${
          isPlaying
            ? 'opacity-90 bg-gradient-to-tr from-[#F6C915]/35 via-[#A855F7]/30 to-[#FFE47A]/35'
            : 'opacity-40 bg-gradient-to-tr from-[#D4A437]/20 via-[#5B1F8B]/20 to-transparent'
        }`}
      />

      {/* Spinning vinyl platter */}
      <div
        className={`relative w-full h-full rounded-full border-2 border-[#D4A437]/60 shadow-[0_10px_28px_rgba(0,0,0,0.65)] sm:shadow-[0_14px_36px_rgba(0,0,0,0.65)] introdrop-vinyl-spin ${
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
          className={`absolute ${
            soloMobileCompact ? 'inset-[22%] sm:inset-[27%]' : 'inset-[27%]'
          } rounded-full bg-gradient-to-br from-[#3A0E61] via-[#23063A] to-[#160524] border-2 border-[#F6C915]/80 flex flex-col items-center justify-center shadow-inner`}
        >
          <img
            src="/brand-logo.png"
            alt="Missing Piece"
            className={`${
              soloMobileCompact ? 'w-4 h-4 sm:w-7 sm:h-7' : 'w-7 h-7'
            } object-contain opacity-95 mb-0.5 drop-shadow-[0_0_6px_rgba(246,201,21,0.5)]`}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <span
            className={`${
              soloMobileCompact ? 'text-[9px] sm:text-[10px]' : 'text-[10px]'
            } font-black uppercase tracking-widest text-[#FFE47A] leading-none`}
          >
            {clipDuration}s
          </span>
          {/* Center spindle hole */}
          <span
            className={`${
              soloMobileCompact ? 'hidden sm:block' : 'block'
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
};
