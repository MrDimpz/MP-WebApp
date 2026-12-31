import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  CLOUD_HYDRATED_EVENT,
  isUserCloudHydrated,
  recordServerWbrCosmeticsSnapshot,
  refreshWbrCosmeticsBucketFromCloud,
  scheduleCloudProgressSync,
  waitForUserCloudHydration,
} from './cloud-progress';
import { handleFirestoreError, OperationType } from './firestore-errors';
import {
  isFirestoreQuotaError,
  isFirestoreWritePaused,
  markFirestoreQuotaExhausted,
} from './firestore-quota';
import {
  mysqlGetRegisteredUsers,
  mysqlUpdateShortFuseLoadout,
  shouldUseMysqlBackend,
} from './mysql-client';
import {
  getCleanDisplayName,
  isPlaceholderAvatarUrl,
  normalizeTikTokHandle,
  syncAndClaimViewerWalletForCurrentUser,
  type UnifiedPlayerUser,
  type User,
} from './unified-game-auth';
import { COSMETIC_CATALOG, DEFAULT_LOADOUT } from '@/wbr/data/cosmetics';
import type {
  CosmeticItem,
  ElimEffectId,
  HatCosmeticId,
  PlayerLoadout,
  TombstoneCosmeticId,
  TrailCosmeticId,
} from '@/wbr/types/game';

export const WBR_COSMETICS_UPDATED_EVENT = 'mp-wbr-cosmetics-updated';

export const DEFAULT_STARTING_FUSE_COINS = 450;

export const DEFAULT_UNLOCKED_COSMETICS: readonly string[] = [
  'hat:none',
  'trail:none',
  'elimEffect:classic_sparks',
  'tombstone:classic_stone',
];

export const VALID_HAT_IDS: ReadonlySet<HatCosmeticId> = new Set([
  'none',
  'neon_crown',
  'cyber_horns',
  'wizard_hat',
  'arcade_cap',
  'plasma_halo',
  'streamer_headset',
  'pixel_visor',
  'party_hat',
  'cat_ears',
  'beanie',
  'chef_toque',
  'pirate_hat',
  'top_hat',
  'viking_helm',
  'cowboy_hat',
  'astro_helmet',
  'samurai_kabuto',
  'propeller_cap',
  'frog_hat',
  'santa_hat',
  'bucket_hat',
  'grad_cap',
  'jester_hat',
  'sombrero',
  'detective_hat',
  'flower_crown',
  'pharaoh_nemes',
  'unicorn_horn',
  'devil_set',
  'flaming_crown',
  'angel_wings',
  'ufo_beam',
  'orbiting_stars',
  'thunder_cloud',
  'halo_horns',
  'fairy_wings',
  'bikini',
  'cyber_cat_ears',
  'dragon_horns',
  'cosmic_ring',
  'phoenix_crest',
]);

export const VALID_TRAIL_IDS: ReadonlySet<TrailCosmeticId> = new Set([
  'none',
  'neon_comet',
  'blaze_fire',
  'prism_ribbon',
  'glitch_pixels',
  'royal_stardust',
  'bubble_pop',
  'cherry_petals',
  'frost_crystals',
  'toxic_slime',
  'fart_cloud',
  'electric_arcs',
  'galaxy_nebula',
  'double_helix',
  'unicorn_rainbow',
  'devil_flames',
  'butterfly_swarm',
  'orbit_rings',
  'music_waves',
  'heart_ribbon',
  'phoenix_feathers',
  'meteor_shower',
  'portal_sparks',
]);

export const VALID_ELIM_EFFECT_IDS: ReadonlySet<ElimEffectId> = new Set([
  'classic_sparks',
  'pixel_shatter',
  'void_implosion',
  'party_confetti',
  'lightning_bolt',
  'plasma_supernova',
  'heart_burst',
  'frost_shatter',
  'sakura_storm',
  'matrix_rain',
  'cosmic_firework',
  'ghost_ascend',
  'rainbow_prism',
  'dragon_breath',
  'black_hole',
]);

export const VALID_TOMBSTONE_IDS: ReadonlySet<TombstoneCosmeticId> = new Set([
  'classic_stone',
  'mossy_slab',
  'wooden_cross',
  'celtic_cross',
  'pixel_grave',
  'pirate_anchor',
  'viking_runestone',
  'cherry_shrine',
  'sword_in_stone',
  'skull_shrine',
  'pharaoh_obelisk',
  'crystal_spire',
  'neon_holo',
  'cyber_terminal',
  'lava_obsidian',
  'angel_statue',
  'gold_monument',
  'royal_throne',
  'ufo_beam_grave',
  'dragon_totem',
  'diamond_trophy',
]);

const VALID_COSMETIC_KEYS: ReadonlySet<string> = new Set(
  COSMETIC_CATALOG.map((item) => `${item.category}:${item.id}`),
);

const LEGACY_STORAGE_KEYS = {
  COINS: 'wbr_coins_v1',
  UNLOCKED: 'wbr_unlocked_v1',
  LOADOUT: 'wbr_loadout_v1',
};

const PUBLIC_LOADOUTS_CACHE_KEY = 'mp_wbr_public_loadouts_v1';

export interface ShortFuseCosmeticsState {
  coins: number;
  unlockedCosmetics: string[];
  loadout: PlayerLoadout;
  updatedAt: number;
}

export function getShortFuseCosmeticsStorageKey(uid?: string | null): string {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  return cleanUid ? `mp_wbr_cosmetics_v1_u_${cleanUid}` : 'mp_wbr_cosmetics_v1_guest';
}

export function sanitizePlayerLoadout(raw: unknown): PlayerLoadout {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const hat =
    typeof obj.hat === 'string' && VALID_HAT_IDS.has(obj.hat as HatCosmeticId)
      ? (obj.hat as HatCosmeticId)
      : DEFAULT_LOADOUT.hat;
  const trail =
    typeof obj.trail === 'string' && VALID_TRAIL_IDS.has(obj.trail as TrailCosmeticId)
      ? (obj.trail as TrailCosmeticId)
      : DEFAULT_LOADOUT.trail;
  const elimEffect =
    typeof obj.elimEffect === 'string' &&
    VALID_ELIM_EFFECT_IDS.has(obj.elimEffect as ElimEffectId)
      ? (obj.elimEffect as ElimEffectId)
      : DEFAULT_LOADOUT.elimEffect;
  const tombstone =
    typeof obj.tombstone === 'string' &&
    VALID_TOMBSTONE_IDS.has(obj.tombstone as TombstoneCosmeticId)
      ? (obj.tombstone as TombstoneCosmeticId)
      : (DEFAULT_LOADOUT.tombstone || 'classic_stone');
  return { hat, trail, elimEffect, tombstone };
}

export function sanitizeCosmeticsState(raw: unknown): ShortFuseCosmeticsState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawCoins = Number(obj.coins);
  const coins =
    Number.isFinite(rawCoins) && rawCoins >= 0
      ? Math.min(Math.floor(rawCoins), 10_000_000)
      : DEFAULT_STARTING_FUSE_COINS;

  const unlockedSet = new Set<string>(DEFAULT_UNLOCKED_COSMETICS);
  if (Array.isArray(obj.unlockedCosmetics)) {
    for (const entry of obj.unlockedCosmetics) {
      if (typeof entry === 'string' && VALID_COSMETIC_KEYS.has(entry)) {
        unlockedSet.add(entry);
      }
    }
  }

  const loadout = sanitizePlayerLoadout(obj.loadout);
  // Ensure equipped items are always represented in unlockedCosmetics
  unlockedSet.add(`hat:${loadout.hat}`);
  unlockedSet.add(`trail:${loadout.trail}`);
  unlockedSet.add(`elimEffect:${loadout.elimEffect}`);
  unlockedSet.add(`tombstone:${loadout.tombstone || 'classic_stone'}`);

  const rawUpdated = Number(obj.updatedAt);
  const updatedAt =
    Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.floor(rawUpdated) : 0;

  return {
    coins,
    unlockedCosmetics: Array.from(unlockedSet),
    loadout,
    updatedAt,
  };
}

function readLegacyWbrCosmetics(): ShortFuseCosmeticsState | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawCoins = window.localStorage.getItem(LEGACY_STORAGE_KEYS.COINS);
    const rawUnlocked = window.localStorage.getItem(LEGACY_STORAGE_KEYS.UNLOCKED);
    const rawLoadout = window.localStorage.getItem(LEGACY_STORAGE_KEYS.LOADOUT);
    if (!rawCoins && !rawUnlocked && !rawLoadout) return null;

    const coins = rawCoins !== null ? Number(rawCoins) : DEFAULT_STARTING_FUSE_COINS;
    const unlockedCosmetics = rawUnlocked ? JSON.parse(rawUnlocked) : [...DEFAULT_UNLOCKED_COSMETICS];
    const loadout = rawLoadout ? JSON.parse(rawLoadout) : DEFAULT_LOADOUT;
    return sanitizeCosmeticsState({
      coins,
      unlockedCosmetics,
      loadout,
      updatedAt: 1,
    });
  } catch {
    return null;
  }
}

export function loadShortFuseCosmetics(uid?: string | null): ShortFuseCosmeticsState {
  if (typeof window === 'undefined') {
    return sanitizeCosmeticsState({
      coins: DEFAULT_STARTING_FUSE_COINS,
      unlockedCosmetics: [...DEFAULT_UNLOCKED_COSMETICS],
      loadout: { ...DEFAULT_LOADOUT },
      updatedAt: 0,
    });
  }

  const key = getShortFuseCosmeticsStorageKey(uid);
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      return sanitizeCosmeticsState(JSON.parse(raw));
    }
  } catch {
    // Fall through to legacy/guest migration
  }

  // Migrate guest or legacy Short Fuse wallet on first load for this profile
  if (uid) {
    try {
      const guestRaw = window.localStorage.getItem('mp_wbr_cosmetics_v1_guest');
      if (guestRaw) {
        return sanitizeCosmeticsState(JSON.parse(guestRaw));
      }
    } catch {
      // ignore
    }
  }

  const legacy = readLegacyWbrCosmetics();
  if (legacy) return legacy;

  return sanitizeCosmeticsState({
    coins: DEFAULT_STARTING_FUSE_COINS,
    unlockedCosmetics: [...DEFAULT_UNLOCKED_COSMETICS],
    loadout: { ...DEFAULT_LOADOUT },
    updatedAt: 0,
  });
}

// ============================================================================
// Public Equipped Loadout Registry (for Short Fuse LIVE viewers & host sync)
// ============================================================================

const publicLoadoutByHandle = new Map<string, PlayerLoadout>();
const publicLoadoutByName = new Map<string, PlayerLoadout>();
const publicLoadoutByUid = new Map<string, PlayerLoadout>();
const publicAvatarByHandle = new Map<string, string>();
const publicAvatarByName = new Map<string, string>();
const publicAvatarByUid = new Map<string, string>();
let publicCacheHydrated = false;
let lastPublicRefreshAt = 0;
let inFlightPublicRefresh: Promise<void> | null = null;

function dispatchCosmeticsUpdated(uid?: string | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(WBR_COSMETICS_UPDATED_EVENT, { detail: { uid: uid ?? null } }),
  );
}

function normalizeLookupKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

function sanitizePublicAvatarUrl(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || isPlaceholderAvatarUrl(trimmed)) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return null;
}

function hydratePublicLoadoutsFromStorage(): void {
  if (publicCacheHydrated || typeof window === 'undefined') return;
  publicCacheHydrated = true;
  try {
    const raw = window.localStorage.getItem(PUBLIC_LOADOUTS_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      byHandle?: Record<string, PlayerLoadout>;
      byName?: Record<string, PlayerLoadout>;
      byUid?: Record<string, PlayerLoadout>;
      avatarByHandle?: Record<string, string>;
      avatarByName?: Record<string, string>;
      avatarByUid?: Record<string, string>;
    };
    if (parsed.byHandle && typeof parsed.byHandle === 'object') {
      for (const [k, v] of Object.entries(parsed.byHandle)) {
        const nk = normalizeLookupKey(k);
        if (nk) publicLoadoutByHandle.set(nk, sanitizePlayerLoadout(v));
      }
    }
    if (parsed.byName && typeof parsed.byName === 'object') {
      for (const [k, v] of Object.entries(parsed.byName)) {
        const nk = normalizeLookupKey(k);
        if (nk) publicLoadoutByName.set(nk, sanitizePlayerLoadout(v));
      }
    }
    if (parsed.byUid && typeof parsed.byUid === 'object') {
      for (const [k, v] of Object.entries(parsed.byUid)) {
        if (k) publicLoadoutByUid.set(k, sanitizePlayerLoadout(v));
      }
    }
    if (parsed.avatarByHandle && typeof parsed.avatarByHandle === 'object') {
      for (const [k, v] of Object.entries(parsed.avatarByHandle)) {
        const nk = normalizeLookupKey(k);
        const cleanUrl = sanitizePublicAvatarUrl(v);
        if (nk && cleanUrl) publicAvatarByHandle.set(nk, cleanUrl);
      }
    }
    if (parsed.avatarByName && typeof parsed.avatarByName === 'object') {
      for (const [k, v] of Object.entries(parsed.avatarByName)) {
        const nk = normalizeLookupKey(k);
        const cleanUrl = sanitizePublicAvatarUrl(v);
        if (nk && cleanUrl) publicAvatarByName.set(nk, cleanUrl);
      }
    }
    if (parsed.avatarByUid && typeof parsed.avatarByUid === 'object') {
      for (const [k, v] of Object.entries(parsed.avatarByUid)) {
        const cleanUrl = sanitizePublicAvatarUrl(v);
        if (k && cleanUrl) publicAvatarByUid.set(k, cleanUrl);
      }
    }
  } catch {
    // Ignore corrupted cache
  }
}

function persistPublicLoadoutsToStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const byHandle: Record<string, PlayerLoadout> = {};
    const byName: Record<string, PlayerLoadout> = {};
    const byUid: Record<string, PlayerLoadout> = {};
    const avatarByHandle: Record<string, string> = {};
    const avatarByName: Record<string, string> = {};
    const avatarByUid: Record<string, string> = {};
    publicLoadoutByHandle.forEach((v, k) => {
      byHandle[k] = v;
    });
    publicLoadoutByName.forEach((v, k) => {
      byName[k] = v;
    });
    publicLoadoutByUid.forEach((v, k) => {
      byUid[k] = v;
    });
    publicAvatarByHandle.forEach((v, k) => {
      avatarByHandle[k] = v;
    });
    publicAvatarByName.forEach((v, k) => {
      avatarByName[k] = v;
    });
    publicAvatarByUid.forEach((v, k) => {
      avatarByUid[k] = v;
    });
    window.localStorage.setItem(
      PUBLIC_LOADOUTS_CACHE_KEY,
      JSON.stringify({
        byHandle,
        byName,
        byUid,
        avatarByHandle,
        avatarByName,
        avatarByUid,
      }),
    );
  } catch {
    // Ignore quota errors
  }
}

export function recordLocalPublicLoadout(params: {
  uid?: string | null;
  linkedTikTokHandle?: string | null;
  displayName?: string | null;
  loadout: PlayerLoadout;
}): void {
  hydratePublicLoadoutsFromStorage();
  const cleanLoadout = sanitizePlayerLoadout(params.loadout);
  if (params.uid) {
    publicLoadoutByUid.set(params.uid, cleanLoadout);
  }
  const handleKey = normalizeLookupKey(params.linkedTikTokHandle);
  if (handleKey) {
    publicLoadoutByHandle.set(handleKey, cleanLoadout);
  }
  const nameKey = normalizeLookupKey(params.displayName);
  if (nameKey && nameKey !== 'player' && nameKey !== 'guest solver') {
    publicLoadoutByName.set(nameKey, cleanLoadout);
  }
  persistPublicLoadoutsToStorage();
}

let lastSyncedMysqlLoadoutSig = '';

export async function syncPublicShortFuseLoadoutToCloud(
  user: UnifiedPlayerUser | User | null | undefined,
  loadout: PlayerLoadout,
): Promise<void> {
  if (!user?.uid) return;
  const cleanLoadout = sanitizePlayerLoadout(loadout);
  const displayName = getCleanDisplayName(user);
  const linkedHandle =
    'linkedTikTokHandle' in user ? normalizeTikTokHandle(user.linkedTikTokHandle) : '';

  recordLocalPublicLoadout({
    uid: user.uid,
    linkedTikTokHandle: linkedHandle,
    displayName,
    loadout: cleanLoadout,
  });

  if (typeof window === 'undefined') return;
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.uid !== user.uid) return;

  // Hostinger MySQL primary path when connected
  if (await shouldUseMysqlBackend()) {
    const cleanTombstone = cleanLoadout.tombstone || 'classic_stone';
    const sig = `${user.uid}|${linkedHandle}|${displayName}|${cleanLoadout.hat}|${cleanLoadout.trail}|${cleanLoadout.elimEffect}|${cleanTombstone}`;
    if (lastSyncedMysqlLoadoutSig === sig) return;
    const avatarUrl =
      'avatarUrl' in user && typeof user.avatarUrl === 'string'
        ? user.avatarUrl
        : fbUser.photoURL || undefined;
    const ok = await mysqlUpdateShortFuseLoadout({
      loadout: {
        hat: cleanLoadout.hat,
        trail: cleanLoadout.trail,
        elimEffect: cleanLoadout.elimEffect,
        tombstone: cleanTombstone,
      },
      displayName,
      linkedTikTokHandle: linkedHandle,
      avatarUrl,
    });
    if (ok) {
      lastSyncedMysqlLoadoutSig = sig;
    }
    return;
  }

  if (isFirestoreWritePaused()) return;

  const docPath = `registeredUsers/${user.uid}`;
  const docRef = doc(db, 'registeredUsers', user.uid);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return;
    const existing = snap.data();
    const prev = sanitizePlayerLoadout(existing?.shortFuseLoadout);
    const cleanTombstone = cleanLoadout.tombstone || 'classic_stone';
    if (
      existing?.shortFuseLoadout &&
      prev.hat === cleanLoadout.hat &&
      prev.trail === cleanLoadout.trail &&
      prev.elimEffect === cleanLoadout.elimEffect &&
      (prev.tombstone || 'classic_stone') === cleanTombstone
    ) {
      return;
    }
    await updateDoc(docRef, {
      shortFuseLoadout: {
        hat: cleanLoadout.hat,
        trail: cleanLoadout.trail,
        elimEffect: cleanLoadout.elimEffect,
        tombstone: cleanTombstone,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted(err);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

function hasCustomShortFuseLoadout(loadout: PlayerLoadout | null | undefined): boolean {
  if (!loadout) return false;
  return (
    loadout.hat !== DEFAULT_LOADOUT.hat ||
    loadout.trail !== DEFAULT_LOADOUT.trail ||
    loadout.elimEffect !== DEFAULT_LOADOUT.elimEffect ||
    (loadout.tombstone || 'classic_stone') !== (DEFAULT_LOADOUT.tombstone || 'classic_stone')
  );
}

function setPublicLoadoutPreservingCustom(
  map: Map<string, PlayerLoadout>,
  key: string,
  loadout: PlayerLoadout,
): void {
  if (!key) return;
  const existing = map.get(key);
  if (!existing) {
    map.set(key, loadout);
    return;
  }
  // Never let a later (older) or all-default row overwrite an already-equipped custom loadout
  if (!hasCustomShortFuseLoadout(existing) && hasCustomShortFuseLoadout(loadout)) {
    map.set(key, loadout);
  }
}

export async function refreshRegisteredUserLoadouts(force = false): Promise<void> {
  if (typeof window === 'undefined') return;
  hydratePublicLoadoutsFromStorage();

  const now = Date.now();
  if (!force && now - lastPublicRefreshAt < 25_000) {
    return;
  }
  if (inFlightPublicRefresh) {
    return inFlightPublicRefresh;
  }

  lastPublicRefreshAt = now;

  const run = async () => {
    // Hostinger MySQL primary path when connected
    if (await shouldUseMysqlBackend()) {
      const mysqlUsers = await mysqlGetRegisteredUsers();
      if (mysqlUsers) {
        // Rebuild public maps cleanly from the authoritative server list (newest-first)
        // without letting older/default duplicate rows clobber equipped loadouts.
        publicLoadoutByUid.clear();
        publicLoadoutByHandle.clear();
        publicLoadoutByName.clear();
        publicAvatarByUid.clear();
        publicAvatarByHandle.clear();
        publicAvatarByName.clear();

        for (const u of mysqlUsers) {
          const uid = String(u.uid || '').trim();
          const handleKey = normalizeLookupKey(u.linkedTikTokHandle);
          const nameKey = normalizeLookupKey(u.displayName);
          const validNameKey =
            nameKey && nameKey !== 'player' && nameKey !== 'guest solver' ? nameKey : '';

          if (u.shortFuseLoadout) {
            const cleanLoadout = sanitizePlayerLoadout(u.shortFuseLoadout);
            if (uid) publicLoadoutByUid.set(uid, cleanLoadout);
            if (handleKey) setPublicLoadoutPreservingCustom(publicLoadoutByHandle, handleKey, cleanLoadout);
            if (validNameKey) setPublicLoadoutPreservingCustom(publicLoadoutByName, validNameKey, cleanLoadout);
          }

          const cleanAvatar = sanitizePublicAvatarUrl(u.avatarUrl);
          if (cleanAvatar) {
            if (uid && !publicAvatarByUid.has(uid)) publicAvatarByUid.set(uid, cleanAvatar);
            if (handleKey && !publicAvatarByHandle.has(handleKey)) publicAvatarByHandle.set(handleKey, cleanAvatar);
            if (validNameKey && !publicAvatarByName.has(validNameKey)) publicAvatarByName.set(validNameKey, cleanAvatar);
          }
        }
        persistPublicLoadoutsToStorage();
        dispatchCosmeticsUpdated();
        return;
      }
    }

    if (isFirestoreWritePaused()) return;

    try {
      const snap = await getDocs(collection(db, 'registeredUsers'));
      publicLoadoutByUid.clear();
      publicLoadoutByHandle.clear();
      publicLoadoutByName.clear();
      publicAvatarByUid.clear();
      publicAvatarByHandle.clear();
      publicAvatarByName.clear();

      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (!data) return;
        const uid = String(data.userId || docSnap.id || '').trim();
        const handleKey = normalizeLookupKey(data.linkedTikTokHandle);
        const nameKey = normalizeLookupKey(data.displayName);
        const validNameKey =
          nameKey && nameKey !== 'player' && nameKey !== 'guest solver' ? nameKey : '';

        if (data.shortFuseLoadout) {
          const cleanLoadout = sanitizePlayerLoadout(data.shortFuseLoadout);
          if (uid) publicLoadoutByUid.set(uid, cleanLoadout);
          if (handleKey) setPublicLoadoutPreservingCustom(publicLoadoutByHandle, handleKey, cleanLoadout);
          if (validNameKey) setPublicLoadoutPreservingCustom(publicLoadoutByName, validNameKey, cleanLoadout);
        }

        const cleanAvatar = sanitizePublicAvatarUrl(data.avatarUrl || data.photoURL);
        if (cleanAvatar) {
          if (uid && !publicAvatarByUid.has(uid)) publicAvatarByUid.set(uid, cleanAvatar);
          if (handleKey && !publicAvatarByHandle.has(handleKey)) publicAvatarByHandle.set(handleKey, cleanAvatar);
          if (validNameKey && !publicAvatarByName.has(validNameKey)) publicAvatarByName.set(validNameKey, cleanAvatar);
        }
      });
      persistPublicLoadoutsToStorage();
      dispatchCosmeticsUpdated();
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        markFirestoreQuotaExhausted(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, 'registeredUsers');
      }
    }
  };

  inFlightPublicRefresh = run().finally(() => {
    inFlightPublicRefresh = null;
  });
  return inFlightPublicRefresh;
}

export function ensurePublicLoadoutsLoaded(): void {
  if (typeof window === 'undefined') return;
  hydratePublicLoadoutsFromStorage();
  if (Date.now() - lastPublicRefreshAt >= 25_000 && !inFlightPublicRefresh) {
    void refreshRegisteredUserLoadouts(false);
  }
}

export function resolvePlayerLoadoutForViewer(
  handle?: string | null,
  displayName?: string | null,
): PlayerLoadout | null {
  hydratePublicLoadoutsFromStorage();
  const handleKey = normalizeLookupKey(handle);
  if (handleKey) {
    const byHandle = publicLoadoutByHandle.get(handleKey);
    if (byHandle) return { ...byHandle };
  }
  const nameKey = normalizeLookupKey(displayName);
  if (nameKey) {
    const byName = publicLoadoutByName.get(nameKey);
    if (byName) return { ...byName };
    const byNameAsHandle = publicLoadoutByHandle.get(nameKey);
    if (byNameAsHandle) return { ...byNameAsHandle };
  }
  return null;
}

export function resolvePlayerAvatarUrlForViewer(
  handle?: string | null,
  displayName?: string | null,
): string | null {
  hydratePublicLoadoutsFromStorage();
  const handleKey = normalizeLookupKey(handle);
  if (handleKey) {
    const byHandle = publicAvatarByHandle.get(handleKey);
    if (byHandle) return byHandle;
  }
  const nameKey = normalizeLookupKey(displayName);
  if (nameKey) {
    const byName = publicAvatarByName.get(nameKey);
    if (byName) return byName;
    const byNameAsHandle = publicAvatarByHandle.get(nameKey);
    if (byNameAsHandle) return byNameAsHandle;
  }
  return null;
}

export function resolvePlayerLoadoutForUid(uid?: string | null): PlayerLoadout | null {
  hydratePublicLoadoutsFromStorage();
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return null;
  const byUid = publicLoadoutByUid.get(cleanUid);
  return byUid ? { ...byUid } : null;
}

export function resolvePlayerAvatarLoadout(params: {
  uid?: string | null;
  handle?: string | null;
  displayName?: string | null;
  currentAuthUser?: UnifiedPlayerUser | User | null;
}): PlayerLoadout | null {
  hydratePublicLoadoutsFromStorage();
  const { uid, handle, displayName, currentAuthUser } = params;

  if (currentAuthUser?.uid) {
    const authUid = currentAuthUser.uid;
    const authHandle = normalizeLookupKey(
      'linkedTikTokHandle' in currentAuthUser ? currentAuthUser.linkedTikTokHandle : '',
    );
    const authName = normalizeLookupKey(getCleanDisplayName(currentAuthUser));
    const targetHandle = normalizeLookupKey(handle);
    const targetName = normalizeLookupKey(displayName);

    const matchesCurrentUser =
      (uid && uid === authUid) ||
      (authHandle && (targetHandle === authHandle || targetName === authHandle)) ||
      (authName &&
        authName !== 'player' &&
        authName !== 'guest solver' &&
        (targetName === authName || targetHandle === authName));

    if (matchesCurrentUser) {
      return loadShortFuseCosmetics(authUid).loadout;
    }
  }

  return (
    resolvePlayerLoadoutForUid(uid) ||
    resolvePlayerLoadoutForViewer(handle, displayName)
  );
}

let avatarLoadoutBusStarted = false;
const avatarLoadoutBusSubscribers = new Set<() => void>();
let lastVisibilityRefreshAt = 0;

function isSamePlayerLoadout(
  a: PlayerLoadout | null,
  b: PlayerLoadout | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.hat === b.hat &&
    a.trail === b.trail &&
    a.elimEffect === b.elimEffect &&
    (a.tombstone || 'classic_stone') === (b.tombstone || 'classic_stone')
  );
}

function ensureAvatarLoadoutBusStarted(): void {
  if (avatarLoadoutBusStarted || typeof window === 'undefined') return;
  avatarLoadoutBusStarted = true;

  let scheduled = false;
  const broadcast = () => {
    if (scheduled) return;
    scheduled = true;
    window.setTimeout(() => {
      scheduled = false;
      avatarLoadoutBusSubscribers.forEach((cb) => cb());
    }, 0);
  };

  const onVisibility = () => {
    if (document.hidden) return;
    const now = Date.now();
    const uid = auth.currentUser?.uid;
    if (uid && isUserCloudHydrated(uid) && now - lastVisibilityRefreshAt >= 15_000) {
      lastVisibilityRefreshAt = now;
      void refreshWbrCosmeticsBucketFromCloud({ force: false });
    }
    broadcast();
  };

  window.addEventListener(WBR_COSMETICS_UPDATED_EVENT, broadcast);
  window.addEventListener(CLOUD_HYDRATED_EVENT, broadcast);
  window.addEventListener('mp-registered-users-updated', broadcast);
  window.addEventListener('mp-tiktok-link-updated', broadcast);
  window.addEventListener('mp-site-auth-updated', broadcast);
  window.addEventListener('storage', broadcast);
  document.addEventListener('visibilitychange', onVisibility);
}

export function usePlayerAvatarLoadout(params: {
  uid?: string | null;
  handle?: string | null;
  displayName?: string | null;
  currentAuthUser?: UnifiedPlayerUser | User | null;
  hideCosmetics?: boolean;
}): PlayerLoadout | null {
  const { uid, handle, displayName, currentAuthUser, hideCosmetics = false } = params;

  const compute = useCallback((): PlayerLoadout | null => {
    if (hideCosmetics) return null;
    return resolvePlayerAvatarLoadout({ uid, handle, displayName, currentAuthUser });
  }, [uid, handle, displayName, currentAuthUser, hideCosmetics]);

  const [loadout, setLoadout] = useState<PlayerLoadout | null>(() => compute());

  useEffect(() => {
    if (hideCosmetics) {
      setLoadout((prev) => (prev === null ? prev : null));
      return;
    }
    ensurePublicLoadoutsLoaded();
    ensureAvatarLoadoutBusStarted();
    const sync = () => {
      const next = compute();
      setLoadout((prev) => (isSamePlayerLoadout(prev, next) ? prev : next));
    };
    sync();
    avatarLoadoutBusSubscribers.add(sync);
    return () => {
      avatarLoadoutBusSubscribers.delete(sync);
    };
  }, [compute, hideCosmetics]);

  return loadout;
}

// ============================================================================
// Save & Broadcast State
// ============================================================================

export function saveShortFuseCosmetics(
  user: UnifiedPlayerUser | User | null | undefined,
  nextRaw: ShortFuseCosmeticsState,
  options?: { syncLoadoutToPublic?: boolean; immediateCloud?: boolean },
): ShortFuseCosmeticsState {
  const uid = user?.uid || null;
  const key = getShortFuseCosmeticsStorageKey(uid);
  let prevUpdatedAt = 0;
  if (typeof window !== 'undefined') {
    try {
      const existingRaw = window.localStorage.getItem(key);
      if (existingRaw) {
        const parsed = JSON.parse(existingRaw);
        const n = Number(parsed?.updatedAt || 0);
        if (Number.isFinite(n) && n > 0) prevUpdatedAt = Math.floor(n);
      }
    } catch {
      // ignore
    }
  }
  const nextUpdatedAt = Math.max(
    Date.now(),
    prevUpdatedAt + 1,
    Number(nextRaw.updatedAt || 0),
  );
  const clean = sanitizeCosmeticsState({
    ...nextRaw,
    updatedAt: nextUpdatedAt,
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(key, JSON.stringify(clean));
      window.localStorage.setItem(LEGACY_STORAGE_KEYS.COINS, String(clean.coins));
      window.localStorage.setItem(
        LEGACY_STORAGE_KEYS.UNLOCKED,
        JSON.stringify(clean.unlockedCosmetics),
      );
      window.localStorage.setItem(
        LEGACY_STORAGE_KEYS.LOADOUT,
        JSON.stringify(clean.loadout),
      );
    } catch {
      // Ignore storage quota errors
    }

    if (uid) {
      scheduleCloudProgressSync(
        'wbr_cosmetics',
        {
          coins: clean.coins,
          unlockedCosmetics: clean.unlockedCosmetics,
          loadout: clean.loadout,
          updatedAt: clean.updatedAt,
        },
        Boolean(options?.immediateCloud),
      );
    }

    if (options?.syncLoadoutToPublic && user?.uid) {
      void syncPublicShortFuseLoadoutToCloud(user, clean.loadout);
    }

    window.dispatchEvent(
      new CustomEvent(WBR_COSMETICS_UPDATED_EVENT, { detail: { uid } }),
    );
  }

  return clean;
}

export function getCosmeticNameById(
  category: CosmeticItem['category'],
  id: string,
): string {
  const found = COSMETIC_CATALOG.find(
    (item) => item.category === category && item.id === id,
  );
  return found ? found.name : id.replace(/_/g, ' ');
}

// ============================================================================
// React Hook — Single Source of Truth across Profile Modal & Short Fuse
// ============================================================================

export interface BuyOrEquipResult {
  ok: boolean;
  action: 'purchased' | 'equipped' | 'insufficient_coins';
}

export function useShortFuseCosmetics(user: UnifiedPlayerUser | User | null | undefined) {
  const uid = user?.uid || null;
  const linkedHandle =
    user && 'linkedTikTokHandle' in user ? user.linkedTikTokHandle || '' : '';
  const displayName = user ? getCleanDisplayName(user) : '';

  const [state, setState] = useState<ShortFuseCosmeticsState>(() =>
    loadShortFuseCosmetics(uid),
  );
  const [hydratedTick, setHydratedTick] = useState(0);
  const [syncingCoins, setSyncingCoins] = useState(false);
  const [lastClaimedCoins, setLastClaimedCoins] = useState(0);

  // Reload whenever user switches or cloud hydration / another component updates store
  useEffect(() => {
    const refresh = () => {
      setState(loadShortFuseCosmetics(uid));
    };
    const onHydrated = () => {
      refresh();
      setHydratedTick((t) => t + 1);
    };
    refresh();

    if (typeof window === 'undefined') return;
    window.addEventListener(WBR_COSMETICS_UPDATED_EVENT, refresh);
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(WBR_COSMETICS_UPDATED_EVENT, refresh);
      window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
      window.removeEventListener('storage', refresh);
    };
  }, [uid]);

  const userRef = useRef(user);
  userRef.current = user;

  const syncEarnedCoins = useCallback(async (force = false): Promise<number> => {
    const currentUser = userRef.current;
    if (!currentUser?.uid) return 0;
    setSyncingCoins(true);
    try {
      // Ensure initial cloud hydration finishes before claiming or merging coins
      await waitForUserCloudHydration();

      const res = await syncAndClaimViewerWalletForCurrentUser({ force });
      if (res.serverCosmetics) {
        // MySQL atomically credited any claimed LIVE coins into user_progress.wbr_cosmetics
        recordServerWbrCosmeticsSnapshot(currentUser.uid, res.serverCosmetics);
        setState(loadShortFuseCosmetics(uid));
      } else if (force) {
        // Manual sync pulls latest cosmetics/coins from cloud even if no LIVE coins were pending
        await refreshWbrCosmeticsBucketFromCloud({ force: true });
        setState(loadShortFuseCosmetics(uid));
      }

      if (res.localOnlyClaimedCoins > 0) {
        // Offline / Firestore-fallback path where server did not already credit user_progress
        const current = loadShortFuseCosmetics(uid);
        const nextCoins = Math.max(0, Math.floor(current.coins + res.localOnlyClaimedCoins));
        const next = saveShortFuseCosmetics(
          currentUser,
          {
            ...current,
            coins: nextCoins,
            updatedAt: Date.now(),
          },
          { immediateCloud: true },
        );
        setState(next);
      }

      if (res.claimedCoins > 0) {
        setLastClaimedCoins(res.claimedCoins);
        return res.claimedCoins;
      }
      return 0;
    } catch {
      return 0;
    } finally {
      setSyncingCoins(false);
    }
  }, [uid]);

  // Automatically claim any Short Fuse LIVE coins earned under this user's linked @handle
  // (globally throttled per-user; only force-runs when a user links/changes their @handle)
  useEffect(() => {
    if (!uid) return;
    let active = true;
    const runSync = (force = false) => {
      if (!active) return;
      void syncEarnedCoins(force);
    };
    runSync(false);
    if (typeof window === 'undefined') return;
    const onLinkUpdated = () => runSync(true);
    window.addEventListener('mp-tiktok-link-updated', onLinkUpdated);
    return () => {
      active = false;
      window.removeEventListener('mp-tiktok-link-updated', onLinkUpdated);
    };
  }, [uid, linkedHandle, syncEarnedCoins]);

  // Keep coins & equipped avatar decorations in sync across PC and mobile when
  // opening the store or returning to an already-open tab (throttled to 12s).
  useEffect(() => {
    if (!uid || typeof window === 'undefined') return;
    let active = true;

    const pullLatest = () => {
      if (!active || document.hidden) return;
      if (!isUserCloudHydrated(uid)) return;
      void refreshWbrCosmeticsBucketFromCloud({ force: false }).then(() => {
        if (active) setState(loadShortFuseCosmetics(uid));
      });
    };

    pullLatest();

    const onVisibilityChange = () => {
      if (!document.hidden) pullLatest();
    };
    window.addEventListener('focus', pullLatest);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener('focus', pullLatest);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [uid, hydratedTick]);

  // Keep public loadout registry synced ONLY after initial cloud hydration finishes
  // so a stale device never overwrites the server's public outfit on boot.
  useEffect(() => {
    if (!user?.uid) return;
    recordLocalPublicLoadout({
      uid: user.uid,
      linkedTikTokHandle: linkedHandle,
      displayName,
      loadout: state.loadout,
    });
    if (!isUserCloudHydrated(user.uid)) return;
    const hasCustomLoadout =
      state.loadout.hat !== DEFAULT_LOADOUT.hat ||
      state.loadout.trail !== DEFAULT_LOADOUT.trail ||
      state.loadout.elimEffect !== DEFAULT_LOADOUT.elimEffect ||
      (state.loadout.tombstone || 'classic_stone') !==
        (DEFAULT_LOADOUT.tombstone || 'classic_stone');
    if (hasCustomLoadout) {
      void syncPublicShortFuseLoadoutToCloud(user, state.loadout);
    }
  }, [user, linkedHandle, displayName, state.loadout, hydratedTick]);

  const unlockedSet = new Set(state.unlockedCosmetics);

  const isOwned = useCallback(
    (item: CosmeticItem): boolean => {
      if (item.price === 0) return true;
      return state.unlockedCosmetics.includes(`${item.category}:${item.id}`);
    },
    [state.unlockedCosmetics],
  );

  const isEquipped = useCallback(
    (item: CosmeticItem): boolean => {
      if (item.category === 'hat') return state.loadout.hat === item.id;
      if (item.category === 'trail') return state.loadout.trail === item.id;
      if (item.category === 'elimEffect') return state.loadout.elimEffect === item.id;
      return (state.loadout.tombstone || 'classic_stone') === item.id;
    },
    [state.loadout],
  );

  const buyOrEquip = useCallback(
    (item: CosmeticItem): BuyOrEquipResult => {
      const current = loadShortFuseCosmetics(uid);
      const key = `${item.category}:${item.id}`;
      const alreadyOwned =
        item.price === 0 || current.unlockedCosmetics.includes(key);

      if (!alreadyOwned) {
        if (current.coins < item.price) {
          return { ok: false, action: 'insufficient_coins' };
        }
        const next = saveShortFuseCosmetics(
          user,
          {
            coins: current.coins - item.price,
            unlockedCosmetics: Array.from(new Set([...current.unlockedCosmetics, key])),
            loadout: {
              ...current.loadout,
              [item.category]: item.id,
            } as PlayerLoadout,
            updatedAt: Date.now(),
          },
          { syncLoadoutToPublic: true, immediateCloud: true },
        );
        setState(next);
        return { ok: true, action: 'purchased' };
      }

      const next = saveShortFuseCosmetics(
        user,
        {
          ...current,
          loadout: {
            ...current.loadout,
            [item.category]: item.id,
          } as PlayerLoadout,
          updatedAt: Date.now(),
        },
        { syncLoadoutToPublic: true, immediateCloud: true },
      );
      setState(next);
      return { ok: true, action: 'equipped' };
    },
    [uid, user],
  );

  const addCoins = useCallback(
    (amount: number) => {
      if (!Number.isFinite(amount) || amount === 0) return;
      const current = loadShortFuseCosmetics(uid);
      const nextCoins = Math.max(0, Math.floor(current.coins + amount));
      const next = saveShortFuseCosmetics(
        user,
        {
          ...current,
          coins: nextCoins,
          updatedAt: Date.now(),
        },
        { immediateCloud: true },
      );
      setState(next);
    },
    [uid, user],
  );

  return {
    coins: state.coins,
    unlockedCosmetics: unlockedSet,
    loadout: state.loadout,
    buyOrEquip,
    addCoins,
    syncEarnedCoins,
    syncingCoins,
    lastClaimedCoins,
    isOwned,
    isEquipped,
  };
}
