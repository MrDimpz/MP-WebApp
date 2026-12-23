import { useMemo, useState } from 'react';
import {
  Check,
  Gift,
  Loader2,
  LogIn,
  Search,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { COSMETIC_CATALOG, DEFAULT_LOADOUT } from '@/wbr/data/cosmetics';
import { CosmeticIcon, LoadoutPreviewHeader } from '@/wbr/components/CosmeticPreview';
import type { CosmeticCategory, CosmeticItem, PlayerLoadout } from '@/wbr/types/game';
import {
  mysqlAdminManageCosmetics,
  type MysqlAdminManageCosmeticsResult,
  type MysqlAdminUserCosmetics,
} from '@/lib/mysql-client';
import {
  getCosmeticNameById,
  refreshRegisteredUserLoadouts,
  sanitizePlayerLoadout,
} from '@/lib/shortfuse-cosmetics';
import { recordServerWbrCosmeticsSnapshot } from '@/lib/cloud-progress';
import { normalizeTikTokHandle } from '@/lib/unified-game-auth';
import { auth } from '@/firebase';

const CATEGORY_TABS: ReadonlyArray<{ id: CosmeticCategory; label: string }> = [
  { id: 'hat', label: 'Hats' },
  { id: 'trail', label: 'Trails' },
  { id: 'elimEffect', label: 'KO Effects' },
  { id: 'tombstone', label: 'Tombstones' },
];

export interface AdminAvatarGearTarget {
  targetUserId?: string;
  displayName: string;
  tiktokHandle?: string;
  avatarUrl?: string;
}

interface AdminAvatarGearPanelProps {
  target: AdminAvatarGearTarget;
  currentCosmetics?: MysqlAdminUserCosmetics | null;
  fallbackLoadout?: { hat?: string; trail?: string; elimEffect?: string; tombstone?: string } | null;
  isFbAdmin: boolean;
  fbSigningIn: boolean;
  onRequestAdminGoogleSignIn: () => Promise<void>;
  onUpdated: (result: MysqlAdminManageCosmeticsResult) => void;
  onFeedback: (feedback: { tone: 'success' | 'error'; message: string }) => void;
}

export function AdminAvatarGearPanel({
  target,
  currentCosmetics,
  fallbackLoadout,
  isFbAdmin,
  fbSigningIn,
  onRequestAdminGoogleSignIn,
  onUpdated,
  onFeedback,
}: AdminAvatarGearPanelProps) {
  const [activeCategory, setActiveCategory] = useState<CosmeticCategory>('hat');
  const [itemSearch, setItemSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const currentLoadout: PlayerLoadout = useMemo(
    () =>
      sanitizePlayerLoadout(
        currentCosmetics?.loadout || fallbackLoadout || DEFAULT_LOADOUT,
      ),
    [currentCosmetics?.loadout, fallbackLoadout],
  );

  const unlockedSet = useMemo(() => {
    const set = new Set<string>([
      'hat:none',
      'trail:none',
      'elimEffect:classic_sparks',
      'tombstone:classic_stone',
      `hat:${currentLoadout.hat}`,
      `trail:${currentLoadout.trail}`,
      `elimEffect:${currentLoadout.elimEffect}`,
      `tombstone:${currentLoadout.tombstone || 'classic_stone'}`,
      ...(currentCosmetics?.unlockedCosmetics || []),
    ]);
    return set;
  }, [currentCosmetics?.unlockedCosmetics, currentLoadout]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return COSMETIC_CATALOG.filter((item) => {
      if (item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.rarity.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, itemSearch]);

  const ownedCounts = useMemo(() => {
    const counts: Record<CosmeticCategory, { owned: number; total: number }> = {
      hat: { owned: 0, total: 0 },
      trail: { owned: 0, total: 0 },
      elimEffect: { owned: 0, total: 0 },
      tombstone: { owned: 0, total: 0 },
    };
    for (const item of COSMETIC_CATALOG) {
      counts[item.category].total += 1;
      if (item.price === 0 || unlockedSet.has(`${item.category}:${item.id}`)) {
        counts[item.category].owned += 1;
      }
    }
    return counts;
  }, [unlockedSet]);

  const previewAvatarUrl = useMemo(() => {
    if (target.avatarUrl) return target.avatarUrl;
    const clean = normalizeTikTokHandle(target.tiktokHandle)
      .replace(/^@+/, '')
      .toLowerCase();
    if (clean && /^[a-z0-9_.-]+$/.test(clean)) {
      return `/api/tiktok/avatar/${clean}`;
    }
    return null;
  }, [target.avatarUrl, target.tiktokHandle]);

  const runAction = async (
    actionKey: string,
    payload: {
      grantKeys?: string[];
      grantAll?: boolean;
      equipLoadout?: Partial<PlayerLoadout>;
    },
    successMessage: string,
  ) => {
    setBusyKey(actionKey);
    try {
      const res = await mysqlAdminManageCosmetics({
        targetUserId: target.targetUserId,
        tiktokHandle: target.tiktokHandle || undefined,
        displayName: target.displayName,
        ...payload,
      });

      if (!res.ok) {
        onFeedback({
          tone: 'error',
          message: res.error || 'Could not update player avatar items.',
        });
        return;
      }

      if (
        res.targetUserId &&
        res.cosmetics &&
        auth.currentUser?.uid === res.targetUserId
      ) {
        recordServerWbrCosmeticsSnapshot(
          res.targetUserId,
          res.cosmetics as unknown as Record<string, unknown>,
        );
      }

      onUpdated(res);
      void refreshRegisteredUserLoadouts(true);
      onFeedback({ tone: 'success', message: successMessage });
    } finally {
      setBusyKey(null);
    }
  };

  const handleGiveOnly = (item: CosmeticItem) => {
    const key = `${item.category}:${item.id}`;
    void runAction(
      `give:${key}`,
      { grantKeys: [key] },
      `Gave ${item.name} to ${target.displayName} (unlocked in their Avatar Store).`,
    );
  };

  const handleEquip = (item: CosmeticItem, wasOwned: boolean) => {
    const key = `${item.category}:${item.id}`;
    const equipLoadout: Partial<PlayerLoadout> = {
      [item.category]: item.id,
    };
    const actionLabel =
      item.id === 'none' || item.id === 'classic_sparks' || item.id === 'classic_stone'
        ? `Reset ${
            item.category === 'hat'
              ? 'hat'
              : item.category === 'trail'
                ? 'trail'
                : item.category === 'elimEffect'
                  ? 'KO effect'
                  : 'tombstone'
          } for ${target.displayName}.`
        : wasOwned
          ? `Equipped ${item.name} on ${target.displayName}.`
          : `Gave & equipped ${item.name} on ${target.displayName}.`;

    void runAction(
      `equip:${key}`,
      {
        grantKeys: [key],
        equipLoadout,
      },
      actionLabel,
    );
  };

  const handleUnlockAll = () => {
    void runAction(
      'grant_all',
      { grantAll: true },
      `Unlocked all Avatar Store hats, trails, KO effects, and tombstones for ${target.displayName}.`,
    );
  };

  const equippedHatName = getCosmeticNameById('hat', currentLoadout.hat);
  const equippedTrailName = getCosmeticNameById('trail', currentLoadout.trail);
  const equippedElimName = getCosmeticNameById('elimEffect', currentLoadout.elimEffect);
  const equippedTombstoneName = getCosmeticNameById(
    'tombstone',
    currentLoadout.tombstone || 'classic_stone',
  );

  return (
    <div className="p-3.5 rounded-xl border border-cyan-400/35 bg-[#12131c]/95 space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
          <div className="text-xs font-extrabold text-cyan-100 truncate">
            Avatar Gear for <span className="text-white">{target.displayName}</span>
            {target.tiktokHandle && (
              <span className="text-emerald-300 font-semibold ml-1.5">
                {target.tiktokHandle}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isFbAdmin && (
            <button
              type="button"
              onClick={() => void onRequestAdminGoogleSignIn()}
              disabled={fbSigningIn}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-400/50 bg-amber-400/15 text-amber-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
            >
              {fbSigningIn ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <LogIn className="w-3 h-3" />
              )}
              Verify Admin Google
            </button>
          )}

          <button
            type="button"
            disabled={busyKey !== null}
            onClick={handleUnlockAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
          >
            {busyKey === 'grant_all' ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Unlock className="w-3 h-3" />
            )}
            Unlock All Items
          </button>
        </div>
      </div>

      {/* Live Loadout Preview */}
      <LoadoutPreviewHeader
        username={target.tiktokHandle || target.displayName}
        loadout={currentLoadout}
        avatarUrl={previewAvatarUrl}
      />

      {/* Active Loadout Summary */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
        <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
          Hat: <strong className="text-white">{equippedHatName}</strong>
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
          Trail: <strong className="text-white">{equippedTrailName}</strong>
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
          KO: <strong className="text-white">{equippedElimName}</strong>
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
          Grave: <strong className="text-white">{equippedTombstoneName}</strong>
        </span>
      </div>

      {/* Category Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            const c = ownedCounts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                  active
                    ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/60'
                    : 'bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                {tab.label}{' '}
                <span className="text-[10px] opacity-75">
                  ({c.owned}/{c.total})
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 min-w-[140px] max-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
            placeholder="Filter items..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0a0b10] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400/50"
          />
        </div>
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
        {filteredItems.map((item) => {
          const itemKey = `${item.category}:${item.id}`;
          const owned = item.price === 0 || unlockedSet.has(itemKey);
          const equipped =
            (item.category === 'hat' && currentLoadout.hat === item.id) ||
            (item.category === 'trail' && currentLoadout.trail === item.id) ||
            (item.category === 'elimEffect' && currentLoadout.elimEffect === item.id) ||
            (item.category === 'tombstone' && (currentLoadout.tombstone || 'classic_stone') === item.id);
          const isGiving = busyKey === `give:${itemKey}`;
          const isEquipping = busyKey === `equip:${itemKey}`;
          const isDefaultReset =
            item.id === 'none' || item.id === 'classic_sparks' || item.id === 'classic_stone';

          return (
            <div
              key={itemKey}
              className={`p-2.5 rounded-lg border flex flex-col justify-between gap-2 ${
                equipped
                  ? 'border-emerald-400/55 bg-emerald-500/10'
                  : owned
                    ? 'border-cyan-400/25 bg-white/[0.03]'
                    : 'border-white/10 bg-[#0b0c12]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                  <CosmeticIcon item={item} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-white truncate">
                      {item.name}
                    </span>
                    {item.animated && (
                      <span className="text-[9px] font-extrabold uppercase px-1 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/30 shrink-0">
                        Anim
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">
                    {item.rarity} ·{' '}
                    {equipped ? (
                      <span className="text-emerald-300 font-bold">Equipped</span>
                    ) : owned ? (
                      <span className="text-cyan-300 font-bold">Owned</span>
                    ) : (
                      <span>{item.price} coins</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {equipped ? (
                  <div className="w-full py-1 px-2 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold inline-flex items-center justify-center gap-1">
                    <Check className="w-3 h-3" />
                    Equipped
                  </div>
                ) : owned ? (
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => handleEquip(item, true)}
                    className="w-full py-1 px-2 rounded-md bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/45 text-cyan-100 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {isEquipping ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    {isDefaultReset ? 'Unequip / Default' : 'Equip'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleGiveOnly(item)}
                      className="flex-1 py-1 px-2 rounded-md bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isGiving ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Gift className="w-3 h-3" />
                      )}
                      Give
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleEquip(item, false)}
                      className="flex-[1.35] py-1 px-2 rounded-md bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isEquipping ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      Give &amp; Equip
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
