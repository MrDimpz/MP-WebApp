import React, { useEffect, useState } from 'react';
import { User as UserIcon } from 'lucide-react';
import { CLOUD_HYDRATED_EVENT } from '@/lib/cloud-progress';
import {
  WBR_COSMETICS_UPDATED_EVENT,
  loadShortFuseCosmetics,
  resolvePlayerLoadoutForUid,
  resolvePlayerLoadoutForViewer,
} from '@/lib/shortfuse-cosmetics';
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
import type { PlayerLoadout } from '@/wbr/types/game';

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
  const isCurrentAuthUser = Boolean(
    effectiveUid && authUser?.uid && effectiveUid === authUser.uid,
  );

  const resolveLoadout = (): PlayerLoadout | null => {
    if (hideCosmetics || !effectiveUser) return null;
    if (isCurrentAuthUser) {
      return loadShortFuseCosmetics(authUser?.uid).loadout;
    }
    return (
      resolvePlayerLoadoutForUid(effectiveUid) ||
      resolvePlayerLoadoutForViewer(effectiveHandle, effectiveName)
    );
  };

  const [avatarUrl, setAvatarUrl] = useState<string>(() => getUserProfileAvatarUrl(effectiveUser));
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadout, setLoadout] = useState<PlayerLoadout | null>(() => resolveLoadout());

  useEffect(() => {
    const sync = () => {
      const next = getUserProfileAvatarUrl(effectiveUser);
      setAvatarUrl(next);
      setFailedUrl(null);
      setLoadout(resolveLoadout());
    };
    sync();
    window.addEventListener('mp-tiktok-avatar-updated', sync);
    window.addEventListener('mp-tiktok-link-updated', sync);
    window.addEventListener('mp-registered-users-updated', sync);
    window.addEventListener('mp-site-auth-updated', sync);
    window.addEventListener(WBR_COSMETICS_UPDATED_EVENT, sync);
    window.addEventListener(CLOUD_HYDRATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('mp-tiktok-avatar-updated', sync);
      window.removeEventListener('mp-tiktok-link-updated', sync);
      window.removeEventListener('mp-registered-users-updated', sync);
      window.removeEventListener('mp-site-auth-updated', sync);
      window.removeEventListener(WBR_COSMETICS_UPDATED_EVENT, sync);
      window.removeEventListener(CLOUD_HYDRATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    effectiveUser,
    effectiveUid,
    effectiveHandle,
    effectiveName,
    isCurrentAuthUser,
    hideCosmetics,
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
    return <>{fallback}</>;
  }

  if (hasHat && loadout) {
    return (
      <span
        style={size ? { width: size, height: size } : undefined}
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${className}`}
      >
        <UserIcon size={size} className="w-full h-full" />
        <AvatarHatOverlay hat={loadout.hat} />
      </span>
    );
  }

  return <UserIcon size={size} className={className} />;
}
