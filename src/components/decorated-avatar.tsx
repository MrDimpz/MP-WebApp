import React, { useEffect, useState } from 'react';
import { usePlayerAvatarLoadout } from '@/lib/shortfuse-cosmetics';
import { useUnifiedAuth } from '@/lib/unified-game-auth';
import {
  AvatarHatOverlay,
  getTrailRingAccent,
} from '@/wbr/components/CosmeticPreview';

export interface AvatarDecorationFrameProps {
  uid?: string | null;
  handle?: string | null;
  displayName?: string | null;
  hideCosmetics?: boolean;
  hatScale?: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Wraps any circular player avatar element with the player's equipped
 * Short Fuse hat overlay and trail ring glow without clipping hats.
 */
export function AvatarDecorationFrame({
  uid,
  handle,
  displayName,
  hideCosmetics = false,
  hatScale = 1,
  className = '',
  style,
  children,
}: AvatarDecorationFrameProps) {
  const { user: authUser } = useUnifiedAuth();
  const loadout = usePlayerAvatarLoadout({
    uid,
    handle,
    displayName,
    currentAuthUser: authUser,
    hideCosmetics,
  });

  const hasHat = Boolean(!hideCosmetics && loadout && loadout.hat !== 'none');
  const trailAccent = !hideCosmetics && loadout ? getTrailRingAccent(loadout.trail) : null;

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${className}`}
      style={{
        ...style,
        ...(trailAccent
          ? {
              borderColor: trailAccent.ringColor,
              boxShadow: `0 0 9px ${trailAccent.glowColor}`,
            }
          : {}),
      }}
    >
      {children}
      {hasHat && loadout && (
        hatScale !== 1 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ transform: `scale(${hatScale})`, transformOrigin: '50% 0%' }}
          >
            <AvatarHatOverlay hat={loadout.hat} />
          </span>
        ) : (
          <AvatarHatOverlay hat={loadout.hat} />
        )
      )}
    </span>
  );
}

export interface DecoratedAvatarProps {
  uid?: string | null;
  handle?: string | null;
  displayName?: string | null;
  src?: string | null;
  fallbackSrc?: string | null;
  fallbackInitial?: string;
  fallbackClassName?: string;
  fallbackClass?: string;
  fallbackStyle?: React.CSSProperties;
  alt?: string;
  sizeClass?: string;
  borderClass?: string;
  className?: string;
  imgClassName?: string;
  hatScale?: number;
  style?: React.CSSProperties;
  hideCosmetics?: boolean;
  title?: string;
}

/**
 * Universal circular player avatar that automatically renders the player's
 * purchased/equipped avatar decorations (hat + trail ring glow) wherever
 * they appear across the site, leaderboards, chat feeds, and games.
 */
export const DecoratedAvatar = React.memo(function DecoratedAvatar({
  uid,
  handle,
  displayName,
  src,
  fallbackSrc,
  fallbackInitial,
  fallbackClassName,
  fallbackClass,
  fallbackStyle,
  alt,
  sizeClass,
  borderClass,
  className,
  imgClassName = '',
  hatScale = 1,
  style,
  hideCosmetics = false,
  title,
}: DecoratedAvatarProps) {
  const { user: authUser } = useUnifiedAuth();
  const loadout = usePlayerAvatarLoadout({
    uid,
    handle,
    displayName,
    currentAuthUser: authUser,
    hideCosmetics,
  });

  const cleanHandle = String(handle || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const proxyUrl = cleanHandle ? `/api/tiktok/avatar/${encodeURIComponent(cleanHandle)}` : '';
  const initialSrc = (src && src.trim()) || proxyUrl || (fallbackSrc && fallbackSrc.trim()) || '';

  const [activeSrc, setActiveSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(!initialSrc);

  useEffect(() => {
    const next = (src && src.trim()) || proxyUrl || (fallbackSrc && fallbackSrc.trim()) || '';
    setActiveSrc(next);
    setFailed(!next);
  }, [src, proxyUrl, fallbackSrc]);

  const handleImgError = () => {
    if (proxyUrl && activeSrc !== proxyUrl) {
      setActiveSrc(proxyUrl);
      return;
    }
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      return;
    }
    setFailed(true);
  };

  const hasHat = Boolean(!hideCosmetics && loadout && loadout.hat !== 'none');
  const trailAccent = !hideCosmetics && loadout ? getTrailRingAccent(loadout.trail) : null;
  const label = alt ?? displayName ?? handle ?? '';
  const initialChar = (
    fallbackInitial ||
    displayName ||
    handle ||
    '?'
  )
    .replace(/^@+/, '')
    .trim()
    .slice(0, 1)
    .toUpperCase() || '?';

  const resolvedOuterClass = [
    sizeClass || (!className ? 'w-6 h-6' : ''),
    borderClass || (!className && !sizeClass ? 'border border-[#F6C915]/50' : ''),
    className || '',
  ]
    .filter(Boolean)
    .join(' ');

  const resolvedFallbackClass =
    fallbackClass ||
    fallbackClassName ||
    'bg-[#3D1260] text-[#FFE47A] font-black text-[10px]';

  return (
    <span
      title={title}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${resolvedOuterClass}`}
      style={{
        ...style,
        ...(trailAccent
          ? {
              borderColor: trailAccent.ringColor,
              boxShadow: `0 0 9px ${trailAccent.glowColor}`,
            }
          : {}),
      }}
    >
      {!failed && activeSrc ? (
        <img
          src={activeSrc}
          alt={label}
          referrerPolicy="no-referrer"
          onError={handleImgError}
          className={`w-full h-full rounded-full object-cover block ${imgClassName}`}
        />
      ) : (
        <span
          style={fallbackStyle}
          className={`w-full h-full rounded-full flex items-center justify-center leading-none select-none ${resolvedFallbackClass}`}
        >
          {initialChar}
        </span>
      )}
      {hasHat && loadout && (
        hatScale !== 1 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ transform: `scale(${hatScale})`, transformOrigin: '50% 0%' }}
          >
            <AvatarHatOverlay hat={loadout.hat} />
          </span>
        ) : (
          <AvatarHatOverlay hat={loadout.hat} />
        )
      )}
    </span>
  );
});
