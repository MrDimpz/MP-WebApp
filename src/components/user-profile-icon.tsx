import React, { useEffect, useState } from 'react';
import { User as UserIcon } from 'lucide-react';
import { usePlayerAvatarLoadout } from '@/lib/shortfuse-cosmetics';
import {
  getUserProfileAvatarUrl,
  useUnifiedAuth,
  type UnifiedPlayerUser,
  type User,
} from '@/lib/unified-game-auth';
import {
  AvatarHatOverlay,
  getTrailRingAccent,
} from '@/wbr/components/CosmeticPreview';

interface UserProfileIconProps {
  user?:
    | UnifiedPlayerUser
    | User
    | {
        uid?: string;
        photoURL?: string | null;
        linkedTikTokHandle?: string | null;
        displayName?: string | null;
      }
    | null;
  className?: string;
  imgClassName?: string;
  size?: number;
  fallback?: React.ReactNode;
  hideCosmetics?: boolean;
}

export function UserProfileIcon({
  user: propUser,
  className = 'w-4 h-4 shrink-0',
  imgClassName,
  size,
  fallback,
  hideCosmetics = false,
}: UserProfileIconProps) {
  const { user: authUser } = useUnifiedAuth();
  const effectiveUser = propUser !== undefined ? propUser : authUser;
  const effectiveUid = (effectiveUser as { uid?: string } | null)?.uid || null;
  const effectiveHandle =
    (effectiveUser as { linkedTikTokHandle?: string | null } | null)?.linkedTikTokHandle || null;
  const effectiveName =
    (effectiveUser as { displayName?: string | null } | null)?.displayName || null;

  const [avatarUrl, setAvatarUrl] = useState<string>(() => getUserProfileAvatarUrl(effectiveUser));
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const loadout = usePlayerAvatarLoadout({
    uid: effectiveUid,
    handle: effectiveHandle,
    displayName: effectiveName,
    currentAuthUser: authUser,
    hideCosmetics: hideCosmetics || !effectiveUser,
  });

  useEffect(() => {
    const sync = () => {
      const next = getUserProfileAvatarUrl(effectiveUser);
      setAvatarUrl(next);
      setFailedUrl(null);
    };
    sync();
    window.addEventListener('mp-tiktok-avatar-updated', sync);
    window.addEventListener('mp-tiktok-link-updated', sync);
    window.addEventListener('mp-registered-users-updated', sync);
    window.addEventListener('mp-site-auth-updated', sync);
    return () => {
      window.removeEventListener('mp-tiktok-avatar-updated', sync);
      window.removeEventListener('mp-tiktok-link-updated', sync);
      window.removeEventListener('mp-registered-users-updated', sync);
      window.removeEventListener('mp-site-auth-updated', sync);
    };
  }, [
    effectiveUser,
    effectiveUid,
    effectiveHandle,
    effectiveName,
    (effectiveUser as { photoURL?: string | null })?.photoURL,
  ]);

  const hasHat = Boolean(!hideCosmetics && loadout && loadout.hat !== 'none');
  const trailAccent = !hideCosmetics && loadout ? getTrailRingAccent(loadout.trail) : null;

  if (avatarUrl && avatarUrl !== failedUrl) {
    const wrapperClass = imgClassName
      ? `relative inline-flex items-center justify-center rounded-full shrink-0 ${imgClassName}`
      : `relative inline-flex items-center justify-center rounded-full shrink-0 ${className} ring-1 ring-[#F6C915]/60`;

    return (
      <span
        style={{
          ...(size ? { width: size, height: size } : {}),
          ...(trailAccent
            ? {
                borderColor: trailAccent.ringColor,
                boxShadow: `0 0 8px ${trailAccent.glowColor}`,
              }
            : {}),
        }}
        className={wrapperClass}
      >
        <img
          src={avatarUrl}
          alt=""
          className="w-full h-full rounded-full object-cover block"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(avatarUrl)}
        />
        {hasHat && loadout && <AvatarHatOverlay hat={loadout.hat} />}
      </span>
    );
  }

  if (fallback !== undefined) {
    if (hasHat || trailAccent) {
      return (
        <span
          style={{
            ...(size ? { width: size, height: size } : {}),
            ...(trailAccent
              ? {
                  borderColor: trailAccent.ringColor,
                  boxShadow: `0 0 8px ${trailAccent.glowColor}`,
                }
              : {}),
          }}
          className="relative inline-flex items-center justify-center rounded-full shrink-0"
        >
          {fallback}
          {hasHat && loadout && <AvatarHatOverlay hat={loadout.hat} />}
        </span>
      );
    }
    return <>{fallback}</>;
  }

  if ((hasHat && loadout) || trailAccent) {
    return (
      <span
        style={{
          ...(size ? { width: size, height: size } : {}),
          ...(trailAccent
            ? {
                borderColor: trailAccent.ringColor,
                boxShadow: `0 0 8px ${trailAccent.glowColor}`,
              }
            : {}),
        }}
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${className}`}
      >
        <UserIcon size={size} className="w-full h-full" />
        {hasHat && loadout && <AvatarHatOverlay hat={loadout.hat} />}
      </span>
    );
  }

  return <UserIcon size={size} className={className} />;
}
