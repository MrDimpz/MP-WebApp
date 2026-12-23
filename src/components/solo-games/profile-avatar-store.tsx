import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Link2,
  Lock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { COSMETIC_CATALOG } from '@/wbr/data/cosmetics';
import { CosmeticIcon, LoadoutPreviewHeader } from '@/wbr/components/CosmeticPreview';
import type { CosmeticCategory, CosmeticItem } from '@/wbr/types/game';
import { useShortFuseCosmetics } from '@/lib/shortfuse-cosmetics';
import {
  getCleanDisplayName,
  normalizeTikTokHandle,
  type UnifiedPlayerUser,
  type User,
} from '@/lib/unified-game-auth';

interface ProfileAvatarStoreProps {
  user: UnifiedPlayerUser | User | null;
  onRequestSignIn: () => void;
  onOpenAccount: () => void;
}

const CATEGORY_TABS: ReadonlyArray<{ id: CosmeticCategory; label: string }> = [
  { id: 'hat', label: 'Hats' },
  { id: 'trail', label: 'Trails' },
  { id: 'elimEffect', label: 'KO Effects' },
  { id: 'tombstone', label: 'Tombstones' },
];

function resolveMemberAvatarUrl(user: UnifiedPlayerUser | User | null): string | null {
  if (!user) return null;
  if ('linkedTikTokHandle' in user && user.linkedTikTokHandle) {
    const clean = normalizeTikTokHandle(user.linkedTikTokHandle).replace(/^@+/, '').toLowerCase();
    if (clean && /^[a-z0-9_.-]+$/.test(clean)) {
      return `/api/tiktok/avatar/${clean}`;
    }
  }
  if ('photoURL' in user && typeof user.photoURL === 'string' && user.photoURL.trim()) {
    return user.photoURL.trim();
  }
  return null;
}

export function ProfileAvatarStore({
  user,
  onRequestSignIn,
  onOpenAccount,
}: ProfileAvatarStoreProps) {
  const {
    coins,
    loadout,
    buyOrEquip,
    isOwned,
    isEquipped,
    syncEarnedCoins,
    syncingCoins,
    lastClaimedCoins,
  } = useShortFuseCosmetics(user);
  const [activeCategory, setActiveCategory] = useState<CosmeticCategory>('hat');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'warn' } | null>(null);

  useEffect(() => {
    if (lastClaimedCoins > 0) {
      setFeedback({
        text: `Synced +${lastClaimedCoins.toLocaleString()} Fuse Coins earned from Short Fuse LIVE!`,
        tone: 'success',
      });
    }
  }, [lastClaimedCoins]);

  useEffect(() => {
    if (!feedback) return;
    const tid = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(tid);
  }, [feedback]);

  const filteredItems = useMemo(
    () => COSMETIC_CATALOG.filter((item) => item.category === activeCategory),
    [activeCategory],
  );

  const ownedCounts = useMemo(() => {
    const counts: Record<CosmeticCategory, { owned: number; total: number }> = {
      hat: { owned: 0, total: 0 },
      trail: { owned: 0, total: 0 },
      elimEffect: { owned: 0, total: 0 },
      tombstone: { owned: 0, total: 0 },
    };
    for (const item of COSMETIC_CATALOG) {
      counts[item.category].total += 1;
      if (isOwned(item)) counts[item.category].owned += 1;
    }
    return counts;
  }, [isOwned]);

  const linkedHandle =
    user && 'linkedTikTokHandle' in user && user.linkedTikTokHandle
      ? normalizeTikTokHandle(user.linkedTikTokHandle)
      : '';
  const previewName = user ? linkedHandle || getCleanDisplayName(user) : 'Your Avatar';
  const avatarUrl = resolveMemberAvatarUrl(user);

  const handleAction = (item: CosmeticItem) => {
    const owned = isOwned(item);
    if (!user && !owned) {
      onRequestSignIn();
      return;
    }
    const res = buyOrEquip(item);
    if (res.action === 'purchased') {
      setFeedback({
        text: `Unlocked & equipped ${item.name} for Short Fuse!`,
        tone: 'success',
      });
    } else if (res.action === 'equipped') {
      setFeedback({
        text: `Equipped ${item.name} — ready for Short Fuse!`,
        tone: 'success',
      });
    } else {
      setFeedback({
        text: `You need ${item.price - coins} more Fuse Coins to unlock ${item.name}.`,
        tone: 'warn',
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Coin Balance */}
      <div className="p-4 rounded-xl bg-[#1E0533] border border-[#E6BE5A]/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
              <ShoppingBag className="w-4 h-4 text-[#F6C915]" />
              <span>Short Fuse Avatar Store</span>
            </div>
            <p className="text-xs text-[#D6CBE2] mt-0.5">
              Unlock hats, trails, KO effects, and MultiWorm tombstones to wear live on stream.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-black/45 border border-[#F6C915]/45 flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#F6C915]" />
              <div className="leading-none">
                <div className="font-mono font-extrabold text-sm text-[#F6C915] tabular-nums">
                  {coins.toLocaleString()}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D6CBE2] mt-0.5">
                  Fuse Coins
                </div>
              </div>
            </div>
            {user && (
              <button
                type="button"
                disabled={syncingCoins}
                onClick={async () => {
                  const claimed = await syncEarnedCoins(true);
                  if (claimed > 0) {
                    setFeedback({
                      text: `Synced +${claimed.toLocaleString()} Fuse Coins earned from Short Fuse LIVE!`,
                      tone: 'success',
                    });
                  } else {
                    setFeedback({
                      text: 'Your Fuse Coins & avatar decorations are synced.',
                      tone: 'success',
                    });
                  }
                }}
                className="px-2.5 py-2 rounded-xl bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-400/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Check & claim Fuse Coins earned in Short Fuse LIVE"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingCoins ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Equipped Preview */}
        <LoadoutPreviewHeader
          username={previewName}
          loadout={loadout}
          avatarUrl={avatarUrl}
        />

        {/* Account / TikTok Link Status */}
        {!user ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/35 border border-[#F6C915]/30">
            <div className="flex items-center gap-2 text-xs text-[#D6CBE2]">
              <Lock className="w-4 h-4 text-[#F6C915] shrink-0" />
              <span>Sign in to save purchases to your profile and wear them in Short Fuse.</span>
            </div>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-3 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-bold text-xs cursor-pointer shrink-0"
            >
              Sign In
            </button>
          </div>
        ) : linkedHandle ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300 pt-1">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                Equipped gear &amp; earned coins sync with <span className="font-mono font-bold text-[#F6C915]">{linkedHandle}</span> in Short Fuse LIVE.
              </span>
            </div>
            <span className="text-[11px] text-[#B9A8CC]">Earn +25 coins per safe word &amp; +150 per win</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/35 border border-[#F6C915]/30">
            <div className="flex items-center gap-2 text-xs text-[#D6CBE2]">
              <Link2 className="w-4 h-4 text-[#F6C915] shrink-0" />
              <span>Link your TikTok @ handle so your equipped gear appears on your LIVE avatar.</span>
            </div>
            <button
              type="button"
              onClick={onOpenAccount}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F6C915] font-bold text-xs cursor-pointer shrink-0"
            >
              Link TikTok @
            </button>
          </div>
        )}
      </div>

      {/* Purchase / Equip Feedback */}
      {feedback && (
        <div
          className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 font-semibold ${
            feedback.tone === 'success'
              ? 'bg-emerald-950/70 border-emerald-400/40 text-emerald-200'
              : 'bg-amber-950/70 border-amber-400/40 text-amber-200'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Category Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-black/40 rounded-xl border border-white/10">
        {CATEGORY_TABS.map((tab) => {
          const stats = ownedCounts[tab.id];
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                isActive
                  ? 'bg-[#F6C915] text-[#1D0830]'
                  : 'text-[#D6CBE2] hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono ${
                  isActive ? 'text-[#1D0830]/80' : 'text-[#9E8BB5]'
                }`}
              >
                {stats.owned}/{stats.total}
              </span>
            </button>
          );
        })}
      </div>

      {/* Cosmetic Item Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {filteredItems.map((item) => {
          const key = `${item.category}:${item.id}`;
          const owned = isOwned(item);
          const equipped = isEquipped(item);
          const canAfford = coins >= item.price;
          const lockedOut = Boolean(user) && !owned && !canAfford;

          return (
            <div
              key={key}
              className={`rounded-xl p-3 border flex flex-col justify-between gap-2.5 transition-colors ${
                equipped
                  ? 'bg-[#260D42] border-[#F6C915] shadow-[0_0_20px_rgba(246,201,21,0.14)]'
                  : 'bg-black/35 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <CosmeticIcon item={item} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-extrabold text-white truncate">
                      {item.name}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {item.animated && (
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-cyan-300">
                          ✦ Animated
                        </span>
                      )}
                      <span
                        className="text-[9.5px] font-extrabold uppercase tracking-wider"
                        style={{ color: item.accentColor }}
                      >
                        {item.rarity}
                      </span>
                    </span>
                  </div>
                  <p className="text-[11px] text-[#B9A8CC] leading-snug mt-1">
                    {item.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={lockedOut}
                onClick={() => handleAction(item)}
                className={`w-full py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                  equipped
                    ? 'bg-[#F6C915] text-[#1D0830] cursor-pointer'
                    : owned
                      ? 'bg-white/12 hover:bg-white/20 text-white cursor-pointer'
                      : !user
                        ? 'bg-[#F6C915]/20 hover:bg-[#F6C915]/30 text-[#F6C915] border border-[#F6C915]/40 cursor-pointer'
                        : canAfford
                          ? 'bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] cursor-pointer'
                          : 'bg-white/5 text-[#7F6B96] border border-white/5 cursor-not-allowed'
                }`}
              >
                {equipped ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Equipped</span>
                  </>
                ) : owned ? (
                  <span>Equip</span>
                ) : !user ? (
                  <>
                    <Lock className="w-3 h-3" />
                    <span>Sign In · {item.price} Coins</span>
                  </>
                ) : canAfford ? (
                  <>
                    <Coins className="w-3.5 h-3.5" />
                    <span>Buy · {item.price} Coins</span>
                  </>
                ) : (
                  <>
                    <Coins className="w-3.5 h-3.5 opacity-60" />
                    <span>Need {item.price - coins} more</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
