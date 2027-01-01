import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import {
  TEST_BYPASS_UID,
  isTestAuthBypassActive,
} from "./test-auth-bypass";
import { triggerNewHighScoreConfetti } from "./confetti";
import {
  CLOUD_HYDRATED_EVENT,
  hydrateAllUserProgressFromCloud,
  saveUserProfilePreferences,
  scheduleCloudProgressSync,
} from "./cloud-progress";
import { recordInteractiveAllTimePoints } from "./interactive-all-time";
import {
  OperationType,
  handleFirestoreError,
  type FirestoreErrorInfo,
} from "./firestore-errors";
import {
  isFirestoreQuotaError,
  isFirestoreWritePaused,
  markFirestoreQuotaExhausted,
} from "./firestore-quota";
import {
  isMysqlBackendActiveSync,
  mysqlClaimMyWallet,
  mysqlCreditInteractiveViewer,
  mysqlGetLeaderboard,
  mysqlGetRegisteredUsers,
  mysqlUpsertLeaderboard,
  mysqlUpsertRegisteredUser,
  shouldUseMysqlBackend,
} from "./mysql-client";

export { auth, db, onAuthStateChanged };
export type { User };

export type SoloGameId =
  | "rebus"
  | "squared"
  | "thematix"
  | "destack"
  | "unolingo"
  | "wikirec"
  | "wikicon"
  | "mpsearch"
  | "mpdifference"
  | "mpcolossal"
  | "tekscodle"
  | "wordhunt"
  | "goingdeep"
  | "wordlock"
  | "crossjig"
  | "grandwheel"
  | "lexicube"
  | "grandtier"
  | "strata"
  | "feud"
  | "pointless"
  | "flipgrid"
  | "introdrop"
  | "cruciverbalist"
  | "crossword";

export type InteractiveGameId =
  | "wikirec"
  | "wikicon"
  | "squaredint"
  | "lexi"
  | "destackint"
  | "crowdle"
  | "mpsearchint"
  | "inkstream"
  | "mpwh"
  | "wbr"
  | "tow"
  | "grandwheelint"
  | "feudint"
  | "pointlessint"
  | "flipgridint"
  | "introdrop"
  | "multiworm"
  | "quizcity";

export { OperationType, handleFirestoreError };
export type { FirestoreErrorInfo };

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MAX_ID_LENGTH = 128;
export const MAX_PUZZLE_ID_LENGTH = 60;
export const MAX_DISPLAY_NAME_LENGTH = 40;

export interface UnifiedLeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  photoURL: string;
  gameId: SoloGameId;
  gameTitle: string;
  score: number;
  metricLabel: string;
  updatedAt: number;
}

export interface InteractiveCreditedScoreEvent {
  id: string;
  uid: string;
  displayName: string;
  tiktokHandle: string;
  gameId: InteractiveGameId;
  gameTitle: string;
  pointsEarned: number;
  totalGameScore: number;
  reason: string;
  timestamp: number;
}

export interface InteractiveUserScoreSummary {
  uid: string;
  tiktokHandle: string;
  totalPoints: number;
  gamesPlayed: Record<InteractiveGameId, number>;
  recentEvents: InteractiveCreditedScoreEvent[];
  updatedAt: number;
}

export const SOLO_GAME_LABELS: Record<
  SoloGameId,
  { title: string; metric: string }
> = {
  rebus: { title: "Missing Rebus", metric: "Solved & Streak Score" },
  squared: { title: "Squared", metric: "Words & Level Score" },
  thematix: { title: "Thematix", metric: "Total Campaign Score" },
  destack: { title: "DeStack", metric: "Daily Stack Score" },
  unolingo: { title: "Unolingo", metric: "26-Letter Crossword Score" },
  wikirec: { title: "WiKirecTangled", metric: "Solo Article & Grid Score" },
  wikicon: { title: "WikiContexto", metric: "Solo Discovery Score" },
  mpsearch: { title: "MP Search", metric: "Daily 10×10 Word Search Score" },
  mpdifference: {
    title: "MP Difference",
    metric: "Daily Spot-the-Difference Score",
  },
  mpcolossal: {
    title: "MP Colossal",
    metric: "Colossal Atlas Score",
  },
  tekscodle: {
    title: "TEKSCOdle",
    metric: "Supermarket Basket Score",
  },
  wordhunt: {
    title: "Word Hunt",
    metric: "Alphabetical Ladder Score",
  },
  goingdeep: {
    title: "Going Deep",
    metric: "4-in-1 Layered Puzzle Score",
  },
  wordlock: {
    title: "WORDLOCK",
    metric: "3D Mechanical Vault Score",
  },
  crossjig: {
    title: "CrossJig",
    metric: "Tactile Crossword Jigsaw Score",
  },
  grandwheel: {
    title: "Grand Wheel",
    metric: "Studio Prize Bank (£)",
  },
  lexicube: {
    title: "LexiCube",
    metric: "3D Word Cube Score",
  },
  grandtier: {
    title: "Grand Tier",
    metric: "Radial Word Cake Score",
  },
  strata: {
    title: "Strata",
    metric: "3D Physics Anagram Score",
  },
  feud: {
    title: "Feud Solo",
    metric: "Solo Survey Points",
  },
  pointless: {
    title: "Pointless Solo",
    metric: "Solo Pointless Score",
  },
  flipgrid: {
    title: "FlipGrid Solo",
    metric: "Memory Match Score",
  },
  introdrop: {
    title: "IntroDrop Solo",
    metric: "Music Intro Quiz Score",
  },
  cruciverbalist: {
    title: "Cruciverbalist Crossword",
    metric: "Crossword Rating",
  },
  crossword: {
    title: "Cruciverbalist Crossword",
    metric: "Crossword Rating",
  },
};

export const INTERACTIVE_GAME_LABELS: Record<InteractiveGameId, string> = {
  wikirec: "WiKirecTangled",
  wikicon: "WikiContexto",
  squaredint: "Squared Interactive",
  lexi: "Lexi Tiles",
  destackint: "DeStack Interactive",
  crowdle: "Crowdle",
  mpsearchint: "MP Search Interactive",
  inkstream: "InkStream",
  mpwh: "Word Hunt Extreme",
  wbr: "Short Fuse",
  tow: "Tug of Words",
  grandwheelint: "Grand Wheel Live",
  feudint: "Feud Live",
  pointlessint: "Pointless Live",
  flipgridint: "FlipGrid Live",
  introdrop: "IntroDrop Live",
  multiworm: "MultiWorm Live",
  quizcity: "Quiz City",
};

const LOCAL_LEADERBOARD_STORAGE_KEY = "mp_unified_solo_leaderboards_v1";
const LOCAL_ACCOUNTS_STORAGE_KEY = "mp_unified_site_accounts_v1";
const LOCAL_ACTIVE_SESSION_KEY = "mp_unified_active_session_v1";
const TIKTOK_LINKS_STORAGE_KEY = "mp_tiktok_handle_links_v1";
const TIKTOK_AVATARS_CACHE_KEY = "mp_tiktok_avatars_cache_v1";
const REGISTERED_USERS_DIRECTORY_KEY = "mp_registered_users_directory_v1";
const INTERACTIVE_SCORES_STORAGE_KEY = "mp_interactive_account_scores_v1";
const BROWSER_INSTANCE_ID_KEY = "mp_browser_instance_id_v1";

export interface RegisteredUserRecord {
  uid: string;
  displayName: string;
  tiktokConnected: boolean;
  linkedTikTokHandle: string;
  avatarUrl?: string;
  authProvider: "email" | "google" | "site";
  shortFuseLoadout?: {
    hat: string;
    trail: string;
    elimEffect: string;
    tombstone?: string;
  };
  createdAt: number;
  updatedAt: number;
}

export const HIDDEN_GMAIL_ADDRESS = "phreakfrog@gmail.com";

export interface StoredSiteAccount {
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
  photoURL: string;
  linkedTikTokHandle?: string;
  createdAt: number;
}

export interface UnifiedPlayerUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  linkedTikTokHandle?: string | null;
}

export function normalizeTikTokHandle(raw: string | null | undefined): string {
  const cleaned = (raw || "").trim().replace(/^@+/, "").toLowerCase();
  return cleaned ? `@${cleaned}` : "";
}

export function sanitizeCanonicalAvatarUrl(
  raw: unknown,
  linkedTikTokHandle?: string | null,
): string {
  const cleanHandle = normalizeTikTokHandle(linkedTikTokHandle).replace(/^@+/, "");
  if (cleanHandle && /^[a-z0-9_.-]+$/.test(cleanHandle) && cleanHandle.length <= 40) {
    return `/api/tiktok/avatar/${cleanHandle}`;
  }
  const str = typeof raw === "string" ? raw.trim() : "";
  if (!str || str.length > 512) return "";
  if (
    /^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/.test(str) ||
    /^https:\/\/[^\s]+$/.test(str)
  ) {
    return str;
  }
  return "";
}

export function isPlaceholderAvatarUrl(url: string | null | undefined): boolean {
  const s = (url || "").trim().toLowerCase();
  if (!s) return true;
  return (
    s.includes("pravatar.cc") ||
    s.includes("dicebear.com") ||
    s.includes("ui-avatars.com") ||
    s.includes("gravatar.com/avatar/")
  );
}

const clientAvatarFetchInFlight = new Map<string, Promise<string>>();
const liveAvatarCaptureCooldown = new Map<string, number>();
let registeredDirectoryHydratedOnce = false;

function ensureRegisteredDirectoryHydratedOnce(): void {
  if (typeof window === "undefined" || registeredDirectoryHydratedOnce) return;
  registeredDirectoryHydratedOnce = true;
  void fetchRegisteredUsersDirectory().catch(() => {});
}

const MAX_CACHED_AVATARS = 60;
let avatarCacheMemo: Record<string, string> | null = null;
let tikTokLinksMemo: Record<string, TikTokAccountLinkRecord> | null = null;
let directoryMapMemo: Map<string, RegisteredUserRecord> | null = null;

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === TIKTOK_AVATARS_CACHE_KEY) avatarCacheMemo = null;
    if (!e.key || e.key === TIKTOK_LINKS_STORAGE_KEY) tikTokLinksMemo = null;
    if (!e.key || e.key === REGISTERED_USERS_DIRECTORY_KEY) directoryMapMemo = null;
  });
}

function readTikTokAvatarCache(): Record<string, string> {
  if (typeof window === "undefined") return {};
  if (avatarCacheMemo) return avatarCacheMemo;
  try {
    const raw = window.localStorage.getItem(TIKTOK_AVATARS_CACHE_KEY);
    if (!raw) {
      const empty: Record<string, string> = {};
      avatarCacheMemo = empty;
      return empty;
    }
    const parsed = JSON.parse(raw);
    const result: Record<string, string> = parsed && typeof parsed === "object" ? parsed : {};
    avatarCacheMemo = result;
    return result;
  } catch {
    const empty: Record<string, string> = {};
    avatarCacheMemo = empty;
    return empty;
  }
}

let avatarCachePersistTimer: ReturnType<typeof setTimeout> | null = null;
let activeLiveAvatarCaptures = 0;
const MAX_CONCURRENT_AVATAR_CAPTURES = 2;

function flushAvatarCacheToStorage(): void {
  if (avatarCachePersistTimer !== null) {
    clearTimeout(avatarCachePersistTimer);
    avatarCachePersistTimer = null;
  }
  if (typeof window === "undefined" || !avatarCacheMemo) return;
  try {
    window.localStorage.setItem(TIKTOK_AVATARS_CACHE_KEY, JSON.stringify(avatarCacheMemo));
  } catch {
    // Ignore quota errors
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushAvatarCacheToStorage);
}

function writeTikTokAvatarCache(cache: Record<string, string>) {
  if (typeof window === "undefined") return;
  const keys = Object.keys(cache);
  if (keys.length > MAX_CACHED_AVATARS) {
    const excess = keys.length - MAX_CACHED_AVATARS;
    for (let i = 0; i < excess; i++) {
      delete cache[keys[i]];
    }
  }
  avatarCacheMemo = cache;
  if (avatarCachePersistTimer === null) {
    avatarCachePersistTimer = setTimeout(flushAvatarCacheToStorage, 600);
  }
}

export function getCachedTikTokAvatar(rawHandle: string | null | undefined): string {
  const normalized = normalizeTikTokHandle(rawHandle);
  if (!normalized) return "";
  const cache = readTikTokAvatarCache();
  return cache[normalized] || "";
}

function applyDownloadedAvatarLocally(normalized: string, downloadedUrl: string): void {
  if (typeof window === "undefined" || !normalized || !downloadedUrl) return;
  const cleanUsername = normalized.replace(/^@+/, "");
  const canonicalEndpoint = `/api/tiktok/avatar/${cleanUsername}`;

  const cache = readTikTokAvatarCache();
  cache[normalized] = downloadedUrl;
  writeTikTokAvatarCache(cache);

  // Update stored site accounts that have this TikTok handle
  const accounts = getStoredAccounts();
  let accountsChanged = false;
  const updatedAccounts = accounts.map((acc) => {
    if (normalizeTikTokHandle(acc.linkedTikTokHandle) === normalized) {
      accountsChanged = true;
      return { ...acc, photoURL: downloadedUrl };
    }
    return acc;
  });
  if (accountsChanged) {
    saveStoredAccounts(updatedAccounts);
  }

  // Update stored registered users directory entries matching this handle
  try {
    const dirMap = readStoredDirectoryMap();
    let dirChanged = false;
    for (const [uid, rec] of dirMap.entries()) {
      if (
        normalizeTikTokHandle(rec.linkedTikTokHandle) === normalized &&
        rec.avatarUrl !== canonicalEndpoint
      ) {
        dirMap.set(uid, { ...rec, avatarUrl: canonicalEndpoint });
        dirChanged = true;
      }
    }
    if (dirChanged) {
      saveStoredDirectoryList(
        Array.from(dirMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
      );
    }
  } catch {
    // ignore
  }

  // Update active session if it belongs to this TikTok handle
  let sessionChanged = false;
  try {
    const rawSession = window.localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as UnifiedPlayerUser;
      const sessionHandle =
        getLinkedTikTokHandle(parsed?.uid) ||
        normalizeTikTokHandle(parsed?.linkedTikTokHandle);
      if (sessionHandle === normalized && parsed.photoURL !== downloadedUrl) {
        parsed.photoURL = downloadedUrl;
        window.localStorage.setItem(
          LOCAL_ACTIVE_SESSION_KEY,
          JSON.stringify(parsed),
        );
        sessionChanged = true;
      }
    }
  } catch {
    // ignore
  }

  window.dispatchEvent(new Event("mp-tiktok-avatar-updated"));
  if (accountsChanged || sessionChanged) {
    window.dispatchEvent(new Event("mp-site-auth-updated"));
  }
}

/**
 * Called whenever a viewer/player participates in ANY interactive game (via direct TikTok LIVE,
 * webhook relay, InkStream, Word Hunt Extreme, or local TikFinity WebSocket).
 * Downloads and permanently stores their real TikTok profile picture on the server and associates
 * it with any matching registered website account.
 */
export function captureLiveTikTokPlayerAvatar(
  rawHandle: string | null | undefined,
  liveProfilePictureUrl?: string | null,
): void {
  if (typeof window === "undefined") return;
  if (activeLiveAvatarCaptures >= MAX_CONCURRENT_AVATAR_CAPTURES) return;
  const normalized = normalizeTikTokHandle(rawHandle);
  if (!normalized || normalized === "@viewer") return;
  const cleanUsername = normalized.replace(/^@+/, "");
  if (!/^[a-z0-9_.-]+$/.test(cleanUsername) || cleanUsername.length > 40) return;

  ensureRegisteredDirectoryHydratedOnce();

  const rawLive = (liveProfilePictureUrl || "").trim();
  const normalizedLiveUrl = rawLive.startsWith("//") ? `https:${rawLive}` : rawLive;
  const hasRealLiveUrl =
    /^https:\/\/[^\s]+$/i.test(normalizedLiveUrl) &&
    !isPlaceholderAvatarUrl(normalizedLiveUrl);

  const matchedAccount = findAccountByTikTokHandle(normalized);
  if (!hasRealLiveUrl && !matchedAccount) {
    return;
  }

  const now = Date.now();
  const existingCached = getCachedTikTokAvatar(normalized);
  const lastCapture = liveAvatarCaptureCooldown.get(normalized) || 0;
  const cooldownMs = existingCached.startsWith("data:image/") ? 10 * 60 * 1000 : 60 * 1000;
  if (now - lastCapture < cooldownMs) {
    return;
  }
  if (liveAvatarCaptureCooldown.size > 300) {
    liveAvatarCaptureCooldown.clear();
  }
  liveAvatarCaptureCooldown.set(normalized, now);
  activeLiveAvatarCaptures += 1;

  void fetch("/api/tiktok/profile-avatar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: cleanUsername,
      ...(hasRealLiveUrl ? { sourceUrl: normalizedLiveUrl } : {}),
    }),
  })
    .then(async (res) => {
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      const downloadedUrl =
        typeof data?.avatarUrl === "string" && data.avatarUrl.startsWith("data:image/")
          ? data.avatarUrl
          : typeof data?.endpointUrl === "string"
            ? data.endpointUrl
            : "";
      if (downloadedUrl) {
        applyDownloadedAvatarLocally(normalized, downloadedUrl);
      }
    })
    .catch(() => {
      // ignore background capture failure
    })
    .finally(() => {
      activeLiveAvatarCaptures = Math.max(0, activeLiveAvatarCaptures - 1);
    });
}

export async function downloadAndCacheTikTokAvatar(
  rawHandle: string | null | undefined,
  forceRefresh = false,
): Promise<string> {
  if (typeof window === "undefined") return "";
  const normalized = normalizeTikTokHandle(rawHandle);
  if (!normalized) return "";
  const cleanUsername = normalized.replace(/^@+/, "");

  if (!forceRefresh) {
    const existing = getCachedTikTokAvatar(normalized);
    if (existing && existing.startsWith("data:image/")) {
      return existing;
    }
  }

  const inflight = clientAvatarFetchInFlight.get(normalized);
  if (inflight) return inflight;

  const task = (async (): Promise<string> => {
    try {
      const res = await fetch(
        `/api/tiktok/profile-avatar?username=${encodeURIComponent(cleanUsername)}${forceRefresh ? "&force=1" : ""}`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const data = await res.json();
        const downloadedUrl =
          typeof data?.avatarUrl === "string" && data.avatarUrl.startsWith("data:image/")
            ? data.avatarUrl
            : typeof data?.endpointUrl === "string"
              ? data.endpointUrl
              : "";
        if (downloadedUrl) {
          applyDownloadedAvatarLocally(normalized, downloadedUrl);
          return downloadedUrl;
        }
      }
    } catch {
      // ignore network error
    } finally {
      clientAvatarFetchInFlight.delete(normalized);
    }
    return `/api/tiktok/avatar/${encodeURIComponent(cleanUsername)}`;
  })();

  clientAvatarFetchInFlight.set(normalized, task);
  return task;
}

/**
 * Resolves the profile icon to display across solo games, interactive games, leaderboards,
 * and admin views for a user. If the user has registered/linked a TikTok @ handle, their
 * downloaded TikTok profile picture is always prioritized over the default icon.
 */
export function getUserProfileAvatarUrl(
  user?:
    | UnifiedPlayerUser
    | User
    | { uid?: string; photoURL?: string | null; linkedTikTokHandle?: string | null }
    | null,
): string {
  let targetUser = user;
  if (!targetUser && typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
      if (raw) {
        targetUser = JSON.parse(raw) as UnifiedPlayerUser;
      }
    } catch {
      // ignore
    }
  }
  if (!targetUser && typeof auth !== "undefined" && auth?.currentUser) {
    targetUser = auth.currentUser;
  }
  if (!targetUser) return "";
  const uid = (targetUser as { uid?: string }).uid || "";
  const dirRecord = uid ? readStoredDirectoryMap().get(uid) : undefined;
  const explicitHandle = (targetUser as { linkedTikTokHandle?: string | null }).linkedTikTokHandle;
  const linkedHandle = normalizeTikTokHandle(
    explicitHandle ||
      (uid ? getLinkedTikTokHandle(uid) : "") ||
      dirRecord?.linkedTikTokHandle ||
      "",
  );

  if (linkedHandle) {
    const cached = getCachedTikTokAvatar(linkedHandle);
    if (cached) return cached;
    void downloadAndCacheTikTokAvatar(linkedHandle);
    const clean = linkedHandle.replace(/^@+/, "");
    return `/api/tiktok/avatar/${encodeURIComponent(clean)}`;
  }

  return (targetUser as { photoURL?: string | null }).photoURL || dirRecord?.avatarUrl || "";
}

export function sanitizePublicIdentity(
  raw: string | UnifiedPlayerUser | User | null | undefined,
  fallback = "Player",
): string {
  if (!raw) return fallback;
  const candidate =
    typeof raw === "string"
      ? raw
      : raw.displayName || raw.email || fallback;
  const trimmed = (candidate || "").trim();
  if (!trimmed) return fallback;
  if (trimmed.toLowerCase() === HIDDEN_GMAIL_ADDRESS) {
    return "Missing Piece Host";
  }
  if (trimmed.toLowerCase().includes("phreakfrog")) {
    return "Missing Piece Host";
  }
  if (trimmed.includes("@")) {
    return trimmed.split("@")[0] || fallback;
  }
  return trimmed.slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export const getCleanDisplayName = sanitizePublicIdentity;

export function sanitizeLeaderboardDisplayName(
  raw: string | UnifiedPlayerUser | User | null | undefined,
): string {
  return sanitizePublicIdentity(raw, "Puzzle Seeker");
}

export function getCleanUserEmail(
  raw: string | UnifiedPlayerUser | User | null | undefined,
): string {
  if (!raw) return "";
  const email = typeof raw === "string" ? raw : raw.email || "";
  const trimmed = email.trim();
  if (!trimmed) return "";
  if (
    trimmed.toLowerCase() === HIDDEN_GMAIL_ADDRESS ||
    trimmed.toLowerCase().includes("phreakfrog")
  ) {
    return "";
  }
  return trimmed;
}

const PERSISTENT_GUEST_ID_KEY = "mp_persistent_guest_id_v1";

const KNOWN_GAME_SAVE_PREFIXES = [
  "tmp_daily_streaks_v1_",
  "tmp_crossword_progress_v1_",
  "pad_rebus_edition_v3_",
  "missing_piece_solo_save_",
  "missing_piece_save_",
  "thematik_game_stats_",
  "thematik_progress_",
  "destack_game_stats_v1_",
  "tmp_unolingo_progress_v1_",
  "mp_search_progress_v1_",
  "mp_difference_completions_v1_",
  "mpcolossal_save_v2_",
  "tekscodle_stats_v1_",
  "wordhunt_solo_stats_v1_",
  "goingdeep_progress_v1_",
  "goingdeep_stats_v1_",
  "wordlock_progress_v1_",
  "wordlock_stats_v1_",
  "crossjig_stats_v1_",
  "grandwheel_stats_v1_",
  "lexicube_stats_v1_",
  "grandtier_stats_v1_",
  "grandtier_board_v1_",
  "strata_progression_v1_",
];

function getOrRecoverPersistentGuestId(): string {
  const existing = window.localStorage.getItem(PERSISTENT_GUEST_ID_KEY);
  if (existing && existing.trim()) {
    return existing.trim();
  }

  // 1. Migrate active tab's legacy sessionStorage prefix if present
  try {
    const activeTabInst = window.sessionStorage.getItem(BROWSER_INSTANCE_ID_KEY);
    if (activeTabInst && activeTabInst.trim()) {
      window.localStorage.setItem(PERSISTENT_GUEST_ID_KEY, activeTabInst.trim());
      return activeTabInst.trim();
    }
  } catch {}

  // 2. Recover the most populated prior inst_* or guest_* prefix already saved in localStorage
  try {
    const counts = new Map<string, number>();
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      for (const prefix of KNOWN_GAME_SAVE_PREFIXES) {
        if (key.startsWith(prefix)) {
          const rest = key.slice(prefix.length);
          const match = rest.match(/^((?:inst|guest)_[a-z0-9]+_[a-z0-9]+)/i);
          if (match?.[1]) {
            const candidate = match[1];
            counts.set(candidate, (counts.get(candidate) || 0) + 1);
          }
          break;
        }
      }
    }
    let bestPrefix = "";
    let bestCount = 0;
    for (const [candidate, count] of counts.entries()) {
      if (count > bestCount) {
        bestPrefix = candidate;
        bestCount = count;
      }
    }
    if (bestPrefix) {
      window.localStorage.setItem(PERSISTENT_GUEST_ID_KEY, bestPrefix);
      return bestPrefix;
    }
  } catch {}

  // 3. First-time guest on this browser: create a permanent localStorage guest ID
  const newGuestId = `guest_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
  try {
    window.localStorage.setItem(PERSISTENT_GUEST_ID_KEY, newGuestId);
  } catch {}
  return newGuestId;
}

/**
 * Returns a persistent per-user / per-browser save identifier so each player's
 * progress survives tab restarts, page reloads, and new website deployments.
 */
export function getCurrentUserSessionPrefix(): string {
  if (typeof window === "undefined") return "server";
  try {
    const streamerRaw =
      window.sessionStorage.getItem("mp_active_interactive_streamer_v1") ||
      window.localStorage.getItem("mp_active_interactive_streamer_v1");
    if (streamerRaw) {
      try {
        const parsed = JSON.parse(streamerRaw);
        if (parsed?.username) {
          const clean = String(parsed.username).trim().replace(/^@+/, "").toLowerCase();
          if (clean) return `streamer_${clean}`;
        }
      } catch {}
    }
    const activeSessionRaw = window.localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
    if (activeSessionRaw) {
      const parsed = JSON.parse(activeSessionRaw) as UnifiedPlayerUser;
      if (parsed?.uid) {
        return `u_${parsed.uid}`;
      }
    }
    return getOrRecoverPersistentGuestId();
  } catch {
    return "guest_default";
  }
}

let memoryTabInstanceId = "";

/**
 * Returns a stable per-browser-tab unique identifier (persisted in sessionStorage so
 * reloads in the same tab reconnect seamlessly while separate tabs/windows remain isolated).
 */
export function getBrowserTabInstanceId(): string {
  if (typeof window === "undefined") return "server_tab";
  try {
    let tabInstance = window.sessionStorage.getItem(BROWSER_INSTANCE_ID_KEY);
    if (!tabInstance) {
      tabInstance = `inst_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      window.sessionStorage.setItem(BROWSER_INSTANCE_ID_KEY, tabInstance);
    }
    memoryTabInstanceId = tabInstance;
    return tabInstance;
  } catch {
    if (!memoryTabInstanceId) {
      memoryTabInstanceId = `inst_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    }
    return memoryTabInstanceId;
  }
}

/**
 * Returns a globally unique live connection session ID scoped to BOTH the current
 * user/streamer identity AND the current browser tab/window instance.
 * Two streamers, or the same streamer open in two tabs/computers, will never collide.
 */
export function getLiveConnectionSessionId(gameId?: string): string {
  if (typeof window === "undefined") return gameId ? `server__${gameId}` : "server";
  const basePrefix = getCurrentUserSessionPrefix();
  const tabId = getBrowserTabInstanceId();
  const baseWithTab =
    basePrefix === tabId ? tabId : `${basePrefix}__${tabId}`;
  const cleanGame = String(gameId || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return cleanGame ? `${baseWithTab}__${cleanGame}` : baseWithTab;
}

function getStoredAccounts(): StoredSiteAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredAccounts(accounts: StoredSiteAccount[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(accounts),
    );
  } catch {
    // Ignore storage errors
  }
}

interface TikTokAccountLinkRecord {
  tiktokHandle: string; // normalized `@handle`
  uid: string;
  displayName: string;
  updatedAt: number;
}

function getTikTokHandleLinks(): Record<string, TikTokAccountLinkRecord> {
  if (typeof window === "undefined") return {};
  if (tikTokLinksMemo) return tikTokLinksMemo;
  try {
    const raw = window.localStorage.getItem(TIKTOK_LINKS_STORAGE_KEY);
    if (!raw) {
      const empty: Record<string, TikTokAccountLinkRecord> = {};
      tikTokLinksMemo = empty;
      return empty;
    }
    const parsed = JSON.parse(raw);
    const result: Record<string, TikTokAccountLinkRecord> =
      parsed && typeof parsed === "object" ? parsed : {};
    tikTokLinksMemo = result;
    return result;
  } catch {
    const empty: Record<string, TikTokAccountLinkRecord> = {};
    tikTokLinksMemo = empty;
    return empty;
  }
}

function saveTikTokHandleLinks(links: Record<string, TikTokAccountLinkRecord>) {
  if (typeof window === "undefined") return;
  tikTokLinksMemo = links;
  try {
    window.localStorage.setItem(TIKTOK_LINKS_STORAGE_KEY, JSON.stringify(links));
  } catch {
    // Ignore
  }
}

function readStoredDirectoryMap(): Map<string, RegisteredUserRecord> {
  if (typeof window === "undefined") return new Map();
  if (directoryMapMemo) return new Map(directoryMapMemo);
  const map = new Map<string, RegisteredUserRecord>();
  try {
    const raw = window.localStorage.getItem(REGISTERED_USERS_DIRECTORY_KEY);
    if (!raw) {
      directoryMapMemo = map;
      return new Map();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      directoryMapMemo = map;
      return new Map();
    }
    for (const item of parsed) {
      if (!item || !item.uid) continue;
      const uid = String(item.uid).trim();
      if (!uid) continue;
      const handle = normalizeTikTokHandle(item.linkedTikTokHandle);
      const avatarUrl = sanitizeCanonicalAvatarUrl(item.avatarUrl, handle);
      const now = Date.now();
      map.set(uid, {
        uid,
        displayName: sanitizePublicIdentity(item.displayName, "Player"),
        tiktokConnected: Boolean(handle),
        linkedTikTokHandle: handle,
        ...(avatarUrl ? { avatarUrl } : {}),
        authProvider:
          item.authProvider === "google" || item.authProvider === "email"
            ? item.authProvider
            : "site",
        createdAt: Number(item.createdAt) > 0 ? Number(item.createdAt) : now,
        updatedAt: Number(item.updatedAt) > 0 ? Number(item.updatedAt) : now,
      });
    }
  } catch {
    // Ignore storage read errors
  }
  directoryMapMemo = map;
  return new Map(map);
}

function saveStoredDirectoryList(list: RegisteredUserRecord[]) {
  if (typeof window === "undefined") return;
  const nextMap = new Map<string, RegisteredUserRecord>();
  for (const item of list) {
    if (item?.uid) nextMap.set(item.uid, item);
  }
  directoryMapMemo = nextMap;
  try {
    window.localStorage.setItem(
      REGISTERED_USERS_DIRECTORY_KEY,
      JSON.stringify(list),
    );
    window.dispatchEvent(new Event("mp-registered-users-updated"));
  } catch {
    // Ignore storage write errors
  }
}

function toMillisSafe(val: unknown, fallback = Date.now()): number {
  if (typeof val === "number" && Number.isFinite(val) && val > 0) return val;
  if (val && typeof val === "object") {
    const maybe = val as {
      toMillis?: () => number;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof maybe.toMillis === "function") {
      try {
        const ms = maybe.toMillis();
        if (Number.isFinite(ms) && ms > 0) return ms;
      } catch {
        // ignore
      }
    }
    if (typeof maybe.seconds === "number") {
      return maybe.seconds * 1000;
    }
  }
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallback;
}

const firebaseSyncQueue = new Map<string, Promise<void>>();
const syncedRegisteredUserSignatures = new Set<string>();
let didInitialLocalDirectorySync = false;
let pendingRegistrationMeta: {
  email: string;
  displayName: string;
  linkedTikTokHandle: string;
} | null = null;

export async function syncFirebaseRegisteredUser(
  record: RegisteredUserRecord,
  explicitTikTokUpdate = false,
): Promise<void> {
  if (typeof window === "undefined") return;
  const uid = String(record.uid || "").trim();
  if (!uid || uid === "local-guest") return;
  if (!ID_REGEX.test(uid) || uid.length > MAX_ID_LENGTH) return;

  const safeNamePreview = sanitizePublicIdentity(record.displayName, "Player").slice(
    0,
    60,
  );
  const safeHandlePreview = normalizeTikTokHandle(record.linkedTikTokHandle).slice(
    0,
    40,
  );
  const safeAvatarPreview = sanitizeCanonicalAvatarUrl(
    record.avatarUrl,
    safeHandlePreview,
  );
  const safeProviderPreview =
    record.authProvider === "google" ||
    record.authProvider === "email" ||
    record.authProvider === "site"
      ? record.authProvider
      : uid.startsWith("google_")
        ? "google"
        : "email";
  const syncSignature = `${uid}|${safeNamePreview}|${safeHandlePreview}|${safeAvatarPreview}|${safeProviderPreview}`;
  if (!explicitTikTokUpdate && syncedRegisteredUserSignatures.has(syncSignature)) {
    return;
  }

  const previousTask = firebaseSyncQueue.get(uid) || Promise.resolve();
  const nextTask = previousTask
    .catch(() => {})
    .then(async () => {
      const fbUser = auth.currentUser;
      if (!fbUser || fbUser.uid !== uid) return;
      const safeName = sanitizePublicIdentity(record.displayName, "Player").slice(
        0,
        60,
      );
      const safeHandle = normalizeTikTokHandle(record.linkedTikTokHandle).slice(
        0,
        40,
      );
      const safeAvatar = sanitizeCanonicalAvatarUrl(
        record.avatarUrl || fbUser.photoURL,
        safeHandle,
      );
      const safeProvider: "email" | "google" | "site" =
        record.authProvider === "google" ||
        record.authProvider === "email" ||
        record.authProvider === "site"
          ? record.authProvider
          : fbUser.providerData?.some((p) => p?.providerId === "google.com")
            ? "google"
            : "email";

      if (await shouldUseMysqlBackend()) {
        const ok = await mysqlUpsertRegisteredUser({
          displayName: safeName,
          linkedTikTokHandle: safeHandle,
          avatarUrl: safeAvatar,
          authProvider: safeProvider,
          explicitTikTokUpdate,
        });
        if (ok) syncedRegisteredUserSignatures.add(syncSignature);
        return;
      }

      if (isFirestoreWritePaused()) return;
      const docPath = `registeredUsers/${uid}`;
      const docRef = doc(db, "registeredUsers", uid);

      try {
        const snap = await getDoc(docRef);
        if (!snap.exists()) {
          if (isFirestoreWritePaused()) return;
          await setDoc(docRef, {
            userId: uid,
            displayName: safeName,
            tiktokConnected: Boolean(safeHandle),
            linkedTikTokHandle: safeHandle,
            avatarUrl: safeAvatar,
            authProvider: safeProvider,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          syncedRegisteredUserSignatures.add(syncSignature);
        } else {
          const existing = snap.data();
          const prevHandle = normalizeTikTokHandle(existing?.linkedTikTokHandle);
          const finalHandle = explicitTikTokUpdate
            ? safeHandle
            : safeHandle || prevHandle;
          const finalAvatar = sanitizeCanonicalAvatarUrl(
            safeAvatar || existing?.avatarUrl || fbUser.photoURL,
            finalHandle,
          );
          const prevName = sanitizePublicIdentity(existing?.displayName, "Player");
          const isGenericIncoming =
            safeName === "Player" || safeName === "Puzzle Seeker";
          const finalName =
            isGenericIncoming && prevName !== "Player" ? prevName : safeName;
          const finalProvider: "email" | "google" | "site" =
            safeProvider !== "site"
              ? safeProvider
              : existing?.authProvider === "google" ||
                  existing?.authProvider === "email"
                ? existing.authProvider
                : "site";

          const shouldUpdate =
            existing?.displayName !== finalName ||
            existing?.linkedTikTokHandle !== finalHandle ||
            existing?.tiktokConnected !== Boolean(finalHandle) ||
            (existing?.avatarUrl || "") !== finalAvatar ||
            existing?.authProvider !== finalProvider;

          if (shouldUpdate) {
            if (isFirestoreWritePaused()) return;
            await updateDoc(docRef, {
              userId: uid,
              displayName: finalName,
              tiktokConnected: Boolean(finalHandle),
              linkedTikTokHandle: finalHandle,
              avatarUrl: finalAvatar,
              authProvider: finalProvider,
              updatedAt: serverTimestamp(),
            });
          }
          syncedRegisteredUserSignatures.add(syncSignature);
          syncedRegisteredUserSignatures.add(
            `${uid}|${finalName}|${finalHandle}|${finalAvatar}|${finalProvider}`,
          );
        }
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          markFirestoreQuotaExhausted(err);
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    });

  firebaseSyncQueue.set(uid, nextTask);
  return nextTask;
}

export function recordRegisteredUser(params: {
  uid: string;
  displayName?: string | null;
  linkedTikTokHandle?: string | null;
  avatarUrl?: string | null;
  authProvider?: "email" | "google" | "site";
  createdAt?: number;
  explicitTikTokUpdate?: boolean;
  syncRemote?: boolean;
}): RegisteredUserRecord | null {
  const uid = String(params.uid || "").trim();
  if (!uid || uid === "local-guest") return null;

  const map = readStoredDirectoryMap();
  const prev = map.get(uid);
  const now = Date.now();

  const resolvedHandle = params.explicitTikTokUpdate
    ? normalizeTikTokHandle(params.linkedTikTokHandle)
    : normalizeTikTokHandle(
        params.linkedTikTokHandle ||
          getLinkedTikTokHandle(uid) ||
          prev?.linkedTikTokHandle,
      );

  const resolvedAvatar = sanitizeCanonicalAvatarUrl(
    params.avatarUrl || prev?.avatarUrl || (auth.currentUser?.uid === uid ? auth.currentUser.photoURL : ""),
    resolvedHandle,
  );

  const incomingCleanName = sanitizePublicIdentity(params.displayName, "Player");
  const prevCleanName = prev?.displayName
    ? sanitizePublicIdentity(prev.displayName, "Player")
    : "";
  const isIncomingGeneric =
    !params.displayName ||
    incomingCleanName === "Player" ||
    incomingCleanName === "Puzzle Seeker";
  const resolvedName =
    isIncomingGeneric && prevCleanName && prevCleanName !== "Player"
      ? prevCleanName
      : incomingCleanName || prevCleanName || "Player";

  const record: RegisteredUserRecord = {
    uid,
    displayName: resolvedName,
    linkedTikTokHandle: resolvedHandle,
    tiktokConnected: Boolean(resolvedHandle),
    ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
    authProvider:
      params.authProvider && params.authProvider !== "site"
        ? params.authProvider
        : prev?.authProvider ||
          (uid.startsWith("google_") ? "google" : "site"),
    createdAt:
      prev?.createdAt ||
      (params.createdAt && params.createdAt > 0 ? params.createdAt : now),
    updatedAt: now,
  };

  map.set(uid, record);
  const sorted = Array.from(map.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );
  saveStoredDirectoryList(sorted);

  if (typeof window !== "undefined" && params.syncRemote !== false) {
    fetch("/api/registered-users/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user: record,
        explicitTikTokUpdate: Boolean(params.explicitTikTokUpdate),
      }),
    }).catch(() => {});
    void syncFirebaseRegisteredUser(record, Boolean(params.explicitTikTokUpdate));
  }

  return record;
}

export function getRegisteredUsersDirectory(): RegisteredUserRecord[] {
  if (typeof window === "undefined") return [];

  const map = readStoredDirectoryMap();
  const links = getTikTokHandleLinks();
  const linksByUid = new Map<string, TikTokAccountLinkRecord>();
  for (const link of Object.values(links)) {
    if (link?.uid) {
      const existing = linksByUid.get(link.uid);
      if (!existing || (link.updatedAt || 0) >= (existing.updatedAt || 0)) {
        linksByUid.set(link.uid, link);
      }
    }
  }

  // Backfill any accounts registered via local accounts store
  for (const acc of getStoredAccounts()) {
    if (!acc?.uid) continue;
    const prev = map.get(acc.uid);
    const linkRec = linksByUid.get(acc.uid);
    const handle = normalizeTikTokHandle(
      linkRec?.tiktokHandle ||
        acc.linkedTikTokHandle ||
        prev?.linkedTikTokHandle,
    );
    const createdAt = acc.createdAt || prev?.createdAt || Date.now();
    const updatedAt = Math.max(
      prev?.updatedAt || 0,
      linkRec?.updatedAt || 0,
      createdAt,
    );
    map.set(acc.uid, {
      uid: acc.uid,
      displayName: sanitizePublicIdentity(
        prev?.displayName || acc.displayName,
        "Player",
      ),
      linkedTikTokHandle: handle,
      tiktokConnected: Boolean(handle),
      authProvider:
        prev?.authProvider && prev.authProvider !== "site"
          ? prev.authProvider
          : "email",
      createdAt,
      updatedAt,
    });
  }

  // Ensure any TikTok link record has a corresponding user row
  for (const link of linksByUid.values()) {
    if (!link?.uid) continue;
    const prev = map.get(link.uid);
    const handle = normalizeTikTokHandle(link.tiktokHandle);
    if (!prev) {
      map.set(link.uid, {
        uid: link.uid,
        displayName: sanitizePublicIdentity(link.displayName, "Player"),
        linkedTikTokHandle: handle,
        tiktokConnected: Boolean(handle),
        authProvider: "site",
        createdAt: link.updatedAt || Date.now(),
        updatedAt: link.updatedAt || Date.now(),
      });
    } else if (handle && !prev.linkedTikTokHandle) {
      map.set(link.uid, {
        ...prev,
        linkedTikTokHandle: handle,
        tiktokConnected: true,
        updatedAt: Math.max(prev.updatedAt, link.updatedAt || 0),
      });
    }
  }

  // Ensure active session user appears if not yet recorded
  try {
    const rawSession = window.localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as UnifiedPlayerUser;
      if (parsed?.uid) {
        const prev = map.get(parsed.uid);
        const linkRec = linksByUid.get(parsed.uid);
        const handle = normalizeTikTokHandle(
          linkRec?.tiktokHandle ||
            parsed.linkedTikTokHandle ||
            prev?.linkedTikTokHandle,
        );
        const now = Date.now();
        map.set(parsed.uid, {
          uid: parsed.uid,
          displayName: sanitizePublicIdentity(
            parsed.displayName || prev?.displayName,
            "Player",
          ),
          linkedTikTokHandle: handle,
          tiktokConnected: Boolean(handle),
          authProvider:
            prev?.authProvider ||
            (parsed.uid.startsWith("google_") ? "google" : "site"),
          createdAt: prev?.createdAt || now,
          updatedAt: prev?.updatedAt || now,
        });
      }
    }
  } catch {
    // ignore
  }

  // Backfill any previously signed-in users recorded in local solo leaderboards or Squared high scores
  try {
    for (const lbEntry of readLocalLeaderboards()) {
      const uid = String(lbEntry.uid || "").trim();
      if (!uid || uid === "local-guest") continue;
      if (!map.has(uid)) {
        const linkRec = linksByUid.get(uid);
        const handle = normalizeTikTokHandle(linkRec?.tiktokHandle);
        const ts = Number(lbEntry.updatedAt) || Date.now();
        map.set(uid, {
          uid,
          displayName: sanitizePublicIdentity(lbEntry.displayName, "Player"),
          linkedTikTokHandle: handle,
          tiktokConnected: Boolean(handle),
          authProvider: uid.startsWith("google_") ? "google" : "site",
          createdAt: ts,
          updatedAt: Math.max(ts, linkRec?.updatedAt || 0),
        });
      }
    }

    const rawSquared = window.localStorage.getItem("mp_squared_highscores_local_v1");
    if (rawSquared) {
      const parsedSquared = JSON.parse(rawSquared);
      if (Array.isArray(parsedSquared)) {
        for (const item of parsedSquared) {
          const uid = String(item?.userId || "").trim();
          if (!uid || uid === "local-guest") continue;
          if (!map.has(uid)) {
            const linkRec = linksByUid.get(uid);
            const handle = normalizeTikTokHandle(linkRec?.tiktokHandle);
            const now = Date.now();
            map.set(uid, {
              uid,
              displayName: sanitizePublicIdentity(item.displayName, "Player"),
              linkedTikTokHandle: handle,
              tiktokConnected: Boolean(handle),
              authProvider: uid.startsWith("google_") ? "google" : "site",
              createdAt: now,
              updatedAt: now,
            });
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function fetchRegisteredUsersFromFirestore(): Promise<
  RegisteredUserRecord[]
> {
  if (typeof window === "undefined") return [];

  if (await shouldUseMysqlBackend()) {
    const rows = await mysqlGetRegisteredUsers();
    if (!rows) return [];
    return rows
      .map((r) => ({
        uid: r.uid,
        displayName: sanitizePublicIdentity(r.displayName, "Player"),
        linkedTikTokHandle: normalizeTikTokHandle(r.linkedTikTokHandle),
        tiktokConnected: Boolean(normalizeTikTokHandle(r.linkedTikTokHandle)),
        ...(r.avatarUrl ? { avatarUrl: r.avatarUrl } : {}),
        ...(r.shortFuseLoadout ? { shortFuseLoadout: r.shortFuseLoadout } : {}),
        authProvider: r.authProvider,
        createdAt: Number(r.createdAt) || Date.now(),
        updatedAt: Number(r.updatedAt) || Date.now(),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  if (isFirestoreWritePaused()) return [];

  const byUid = new Map<string, RegisteredUserRecord>();
  const links = getTikTokHandleLinks();
  const linksByUid = new Map<string, TikTokAccountLinkRecord>();
  for (const link of Object.values(links)) {
    if (link?.uid) {
      linksByUid.set(link.uid, link);
    }
  }

  const mergeDocUser = (raw: {
    uid: string;
    displayName: unknown;
    linkedTikTokHandle?: unknown;
    avatarUrl?: unknown;
    authProvider?: unknown;
    createdAt?: unknown;
    updatedAt?: unknown;
    fromProfileCollection?: boolean;
  }) => {
    const uid = String(raw.uid || "").trim();
    if (!uid || uid === "local-guest") return;

    const prev = byUid.get(uid);
    const localLink = linksByUid.get(uid);
    const rawHandleStr =
      typeof raw.linkedTikTokHandle === "string" ? raw.linkedTikTokHandle : "";
    const rawNameStr =
      typeof raw.displayName === "string" ? raw.displayName : "";
    const docHandle = normalizeTikTokHandle(rawHandleStr);
    const resolvedHandle =
      docHandle ||
      (prev?.linkedTikTokHandle ?? "") ||
      normalizeTikTokHandle(localLink?.tiktokHandle);
    const resolvedAvatar = sanitizeCanonicalAvatarUrl(
      raw.avatarUrl || prev?.avatarUrl,
      resolvedHandle,
    );
    const createdAt = Math.min(
      prev?.createdAt || Number.MAX_SAFE_INTEGER,
      toMillisSafe(raw.createdAt, Date.now()),
    );
    const updatedAt = Math.max(
      prev?.updatedAt || 0,
      toMillisSafe(raw.updatedAt, Date.now()),
    );
    const provider: "email" | "google" | "site" =
      raw.authProvider === "google" || raw.authProvider === "email"
        ? raw.authProvider
        : prev?.authProvider || "site";

    byUid.set(uid, {
      uid,
      displayName: sanitizePublicIdentity(
        raw.fromProfileCollection
          ? rawNameStr || prev?.displayName
          : prev?.displayName || rawNameStr,
        "Player",
      ),
      linkedTikTokHandle: resolvedHandle,
      tiktokConnected: Boolean(resolvedHandle),
      ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
      authProvider: provider,
      createdAt:
        createdAt === Number.MAX_SAFE_INTEGER ? Date.now() : createdAt,
      updatedAt,
    });
  };

  const [profilesRes, highscoresRes, leaderboardRes] = await Promise.allSettled([
    getDocs(query(collection(db, "registeredUsers"), limit(500))),
    getDocs(query(collection(db, "highscores"), limit(500))),
    getDocs(query(collection(db, "leaderboard"), limit(500))),
  ]);

  if (profilesRes.status === "fulfilled") {
    profilesRes.value.forEach((docSnap) => {
      const d = docSnap.data();
      mergeDocUser({
        uid: String(d?.userId || docSnap.id || ""),
        displayName: d?.displayName,
        linkedTikTokHandle: d?.linkedTikTokHandle,
        avatarUrl: d?.avatarUrl,
        authProvider: d?.authProvider,
        createdAt: d?.createdAt,
        updatedAt: d?.updatedAt,
        fromProfileCollection: true,
      });
    });
  } else {
    handleFirestoreError(
      profilesRes.reason,
      OperationType.LIST,
      "registeredUsers",
    );
  }

  if (highscoresRes.status === "fulfilled") {
    highscoresRes.value.forEach((docSnap) => {
      const d = docSnap.data();
      if (d?.userId) {
        mergeDocUser({
          uid: String(d.userId),
          displayName: d.displayName,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      }
    });
  } else {
    handleFirestoreError(
      highscoresRes.reason,
      OperationType.LIST,
      "highscores",
    );
  }

  if (leaderboardRes.status === "fulfilled") {
    leaderboardRes.value.forEach((docSnap) => {
      const d = docSnap.data();
      const uid = String(d?.userId || d?.uid || "");
      if (uid) {
        mergeDocUser({
          uid,
          displayName: d.displayName,
          avatarUrl: d.avatarUrl,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      }
    });
  } else {
    handleFirestoreError(
      leaderboardRes.reason,
      OperationType.LIST,
      "leaderboard",
    );
  }

  // Also ensure the currently active Firebase Auth user is represented immediately
  if (auth.currentUser?.uid) {
    const fb = auth.currentUser;
    const isGoogle = fb.providerData?.some(
      (p) => p?.providerId === "google.com",
    );
    mergeDocUser({
      uid: fb.uid,
      displayName: sanitizePublicIdentity(
        fb.displayName || fb.email?.split("@")[0],
        "Player",
      ),
      linkedTikTokHandle: getLinkedTikTokHandle(fb.uid),
      avatarUrl: fb.photoURL,
      authProvider: isGoogle ? "google" : "email",
      createdAt: fb.metadata?.creationTime || Date.now(),
      updatedAt: fb.metadata?.lastSignInTime || Date.now(),
    });
  }

  return Array.from(byUid.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function fetchRegisteredUsersDirectory(): Promise<
  RegisteredUserRecord[]
> {
  const localList = getRegisteredUsersDirectory();
  if (typeof window === "undefined") return localList;

  try {
    const useMysql = await shouldUseMysqlBackend();
    const [serverRes, cloudUsers] = await Promise.all([
      fetch("/api/admin/registered-users", { cache: "no-store" })
        .then(async (res) => {
          const ct = res.headers.get("content-type") || "";
          if (!res.ok || !ct.includes("application/json")) return [];
          const data = await res.json();
          return Array.isArray(data?.users) ? data.users : [];
        })
        .catch(() => []),
      useMysql
        ? mysqlGetRegisteredUsers().then((list) => list || []).catch(() => [])
        : fetchRegisteredUsersFromFirestore().catch(() => []),
    ]);
    const firestoreUsers = cloudUsers;

    const merged = new Map<string, RegisteredUserRecord>();
    for (const item of localList) {
      merged.set(item.uid, item);
    }

    const upsertCandidate = (rawItem: any) => {
      if (!rawItem || !rawItem.uid) return;
      const uid = String(rawItem.uid).trim();
      if (!uid || uid === "local-guest") return;
      const prev = merged.get(uid);
      const handle =
        normalizeTikTokHandle(rawItem.linkedTikTokHandle) ||
        prev?.linkedTikTokHandle ||
        "";
      const createdAt = Math.min(
        prev?.createdAt || Number.MAX_SAFE_INTEGER,
        Number(rawItem.createdAt) || Date.now(),
      );
      const updatedAt = Math.max(
        prev?.updatedAt || 0,
        Number(rawItem.updatedAt) || Date.now(),
      );
      const incomingName = sanitizePublicIdentity(rawItem.displayName, "Player");
      const prevName = prev?.displayName
        ? sanitizePublicIdentity(prev.displayName, "Player")
        : "";
      const isIncomingGeneric =
        incomingName === "Player" || incomingName === "Puzzle Seeker";
      const chosenName =
        isIncomingGeneric && prevName && prevName !== "Player"
          ? prevName
          : (Number(rawItem.updatedAt) || 0) >= (prev?.updatedAt || 0)
            ? incomingName || prevName || "Player"
            : prevName || incomingName || "Player";

      const resolvedAvatar = sanitizeCanonicalAvatarUrl(
        rawItem.avatarUrl || rawItem.tiktokAvatarUrl || prev?.avatarUrl,
        handle,
      );
      const resolvedLoadout =
        rawItem.shortFuseLoadout && typeof rawItem.shortFuseLoadout === "object"
          ? {
              hat: String(rawItem.shortFuseLoadout.hat || "none"),
              trail: String(rawItem.shortFuseLoadout.trail || "none"),
              elimEffect: String(rawItem.shortFuseLoadout.elimEffect || "classic_sparks"),
              tombstone: String(rawItem.shortFuseLoadout.tombstone || "classic_stone"),
            }
          : prev?.shortFuseLoadout;
      const candidate: RegisteredUserRecord = {
        uid,
        displayName: chosenName,
        linkedTikTokHandle: handle,
        tiktokConnected: Boolean(handle),
        ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
        ...(resolvedLoadout ? { shortFuseLoadout: resolvedLoadout } : {}),
        authProvider:
          rawItem.authProvider === "google" || rawItem.authProvider === "email"
            ? rawItem.authProvider
            : prev?.authProvider ||
              (uid.startsWith("google_") ? "google" : "site"),
        createdAt:
          createdAt === Number.MAX_SAFE_INTEGER ? Date.now() : createdAt,
        updatedAt,
      };
      merged.set(uid, candidate);
    };

    for (const rawItem of serverRes) {
      upsertCandidate(rawItem);
    }
    for (const fbItem of firestoreUsers) {
      upsertCandidate(fbItem);
    }

    const sorted = Array.from(merged.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt,
    );

    if (sorted.length > 0) {
      window.localStorage.setItem(
        REGISTERED_USERS_DIRECTORY_KEY,
        JSON.stringify(sorted),
      );
      // Sync newly discovered local/Firestore records back to server directory and missing Firestore entries
      fetch("/api/registered-users/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ users: sorted }),
      }).catch(() => {});

      if ((useMysql || !isFirestoreWritePaused()) && auth.currentUser?.uid) {
        const myUid = auth.currentUser.uid;
        const myLocal = localList.find((u) => u.uid === myUid);
        const existingRemote = firestoreUsers.find((fb) => fb?.uid === myUid);
        if (myLocal) {
          const needsRemoteSync =
            !existingRemote ||
            (myLocal.linkedTikTokHandle &&
              normalizeTikTokHandle(existingRemote.linkedTikTokHandle) !==
                normalizeTikTokHandle(myLocal.linkedTikTokHandle)) ||
            (myLocal.displayName &&
              myLocal.displayName !== "Player" &&
              existingRemote.displayName !== myLocal.displayName);
          if (needsRemoteSync) {
            void syncFirebaseRegisteredUser(myLocal, false);
          }
        }
      }
    }

    return sorted;
  } catch {
    return localList;
  }
}

export function useRegisteredUsersDirectory(enabled = true) {
  const [users, setUsers] = useState<RegisteredUserRecord[]>(() =>
    getRegisteredUsersDirectory(),
  );
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setUsers(getRegisteredUsersDirectory());
    setLoading(true);
    try {
      const merged = await fetchRegisteredUsersDirectory();
      setUsers(merged);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const handleSync = () => {
      if (active) {
        setUsers(getRegisteredUsersDirectory());
      }
    };

    refresh();
    window.addEventListener("mp-registered-users-updated", handleSync);
    window.addEventListener("mp-tiktok-link-updated", handleSync);
    window.addEventListener("mp-site-auth-updated", handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      active = false;
      window.removeEventListener("mp-registered-users-updated", handleSync);
      window.removeEventListener("mp-tiktok-link-updated", handleSync);
      window.removeEventListener("mp-site-auth-updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [enabled]);

  return { users, loading, refresh };
}

export function getLinkedTikTokHandle(uid: string | null | undefined): string {
  if (!uid) return "";
  const accounts = getStoredAccounts();
  const match = accounts.find((a) => a.uid === uid);
  if (match?.linkedTikTokHandle) {
    return normalizeTikTokHandle(match.linkedTikTokHandle);
  }
  const links = getTikTokHandleLinks();
  for (const record of Object.values(links)) {
    if (record.uid === uid) {
      return normalizeTikTokHandle(record.tiktokHandle);
    }
  }
  const dirRecord = readStoredDirectoryMap().get(uid);
  if (dirRecord?.linkedTikTokHandle) {
    return normalizeTikTokHandle(dirRecord.linkedTikTokHandle);
  }
  return "";
}

export function setLinkedTikTokHandle(
  uid: string,
  displayName: string,
  rawHandle: string,
): string {
  const normalized = normalizeTikTokHandle(rawHandle);
  const accounts = getStoredAccounts();
  const clearedUids: string[] = [];
  const updatedAccounts = accounts.map((acc) => {
    if (acc.uid === uid) {
      return { ...acc, linkedTikTokHandle: normalized || undefined };
    }
    if (
      normalized &&
      normalizeTikTokHandle(acc.linkedTikTokHandle) === normalized
    ) {
      clearedUids.push(acc.uid);
      return { ...acc, linkedTikTokHandle: undefined };
    }
    return acc;
  });
  saveStoredAccounts(updatedAccounts);

  const links = getTikTokHandleLinks();
  for (const [key, val] of Object.entries(links)) {
    if (val.uid === uid || key === normalized) {
      if (val.uid !== uid && !clearedUids.includes(val.uid)) {
        clearedUids.push(val.uid);
      }
      delete links[key];
    }
  }
  if (normalized) {
    links[normalized] = {
      tiktokHandle: normalized,
      uid,
      displayName: sanitizePublicIdentity(displayName, "Player"),
      updatedAt: Date.now(),
    };
  }
  saveTikTokHandleLinks(links);

  for (const clearedUid of clearedUids) {
    recordRegisteredUser({
      uid: clearedUid,
      linkedTikTokHandle: "",
      explicitTikTokUpdate: true,
    });
  }

  recordRegisteredUser({
    uid,
    displayName: sanitizePublicIdentity(displayName, "Player"),
    linkedTikTokHandle: normalized,
    explicitTikTokUpdate: true,
  });

  if (auth.currentUser?.uid === uid) {
    void saveUserProfilePreferences({
      displayName: sanitizePublicIdentity(displayName, "Player"),
      linkedTikTokHandle: normalized,
    });
  }

  const session = getActiveSiteSession();
  if (session && session.uid === uid) {
    const nextPhoto = normalized
      ? getCachedTikTokAvatar(normalized) ||
        `/api/tiktok/avatar/${encodeURIComponent(normalized.replace(/^@+/, ""))}`
      : session.photoURL;
    setActiveSiteSession({
      ...session,
      photoURL: nextPhoto,
      linkedTikTokHandle: normalized || null,
    });
  }

  if (normalized) {
    void downloadAndCacheTikTokAvatar(normalized, true);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("mp-tiktok-link-updated"));
  }
  return normalized;
}

export function findAccountByTikTokHandle(
  rawHandle: string,
): { uid: string; displayName: string; tiktokHandle: string } | null {
  const normalized = normalizeTikTokHandle(rawHandle);
  if (!normalized) return null;

  const links = getTikTokHandleLinks();
  if (links[normalized]) {
    return {
      uid: links[normalized].uid,
      displayName: links[normalized].displayName,
      tiktokHandle: normalized,
    };
  }

  const accounts = getStoredAccounts();
  const found = accounts.find(
    (acc) => normalizeTikTokHandle(acc.linkedTikTokHandle) === normalized,
  );
  if (found) {
    return {
      uid: found.uid,
      displayName: sanitizePublicIdentity(found.displayName, "Player"),
      tiktokHandle: normalized,
    };
  }

  const activeSession = getActiveSiteSession();
  if (
    activeSession &&
    normalizeTikTokHandle(activeSession.linkedTikTokHandle) === normalized
  ) {
    return {
      uid: activeSession.uid,
      displayName: sanitizePublicIdentity(activeSession.displayName, "Player"),
      tiktokHandle: normalized,
    };
  }

  const directoryMap = readStoredDirectoryMap();
  for (const rec of directoryMap.values()) {
    if (normalizeTikTokHandle(rec.linkedTikTokHandle) === normalized) {
      return {
        uid: rec.uid,
        displayName: sanitizePublicIdentity(rec.displayName, "Player"),
        tiktokHandle: normalized,
      };
    }
  }

  return null;
}

function getAllInteractiveScoreSummaries(): Record<
  string,
  InteractiveUserScoreSummary
> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(INTERACTIVE_SCORES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAllInteractiveScoreSummaries(
  records: Record<string, InteractiveUserScoreSummary>,
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      INTERACTIVE_SCORES_STORAGE_KEY,
      JSON.stringify(records),
    );
  } catch {
    // Ignore
  }
}

export function getInteractiveScoreSummaryForUser(
  uid: string | null | undefined,
): InteractiveUserScoreSummary | null {
  if (!uid) return null;
  const all = getAllInteractiveScoreSummaries();
  return all[uid] || null;
}

const LOCAL_PENDING_CREDITS_KEY = "mp_local_viewer_credits_v1";

interface LocalPendingViewerCredit {
  tiktokHandle: string;
  totalPoints: number;
  earnedFuseCoins: number;
  claimedFuseCoins: number;
  gamesPlayed: Partial<Record<InteractiveGameId, number>>;
  updatedAt: number;
}

function readLocalPendingCredits(): Record<string, LocalPendingViewerCredit> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_PENDING_CREDITS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalPendingCredits(map: Record<string, LocalPendingViewerCredit>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_PENDING_CREDITS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function creditInteractiveScoreByTikTokHandle(params: {
  tiktokUsername: string;
  gameId: InteractiveGameId;
  pointsEarned: number;
  fuseCoinsEarned?: number;
  reason?: string;
  avatarUrl?: string;
}): InteractiveCreditedScoreEvent | null {
  const {
    tiktokUsername,
    gameId,
    pointsEarned,
    fuseCoinsEarned,
    reason = "Interactive score",
    avatarUrl,
  } = params;
  const normalized = normalizeTikTokHandle(tiktokUsername);
  if (!normalized) return null;

  captureLiveTikTokPlayerAvatar(normalized, avatarUrl);

  const safePoints = Math.max(0, Math.floor(Number(pointsEarned) || 0));
  const safeCoins = Math.max(
    0,
    Math.floor(
      fuseCoinsEarned !== undefined
        ? Number(fuseCoinsEarned) || 0
        : gameId === "wbr"
          ? safePoints
          : 0,
    ),
  );

  if (safePoints <= 0 && safeCoins <= 0) return null;

  // Always record points onto the game's All-Time Scoreboard for every viewer/player
  if (safePoints > 0) {
    recordInteractiveAllTimePoints(gameId, tiktokUsername, safePoints, avatarUrl);
  }

  // Persist to Hostinger MySQL viewer wallet so remote TikTok viewers receive
  // their earned points & Short Fuse coins in their own website account!
  const cleanDisplay = tiktokUsername.trim().replace(/^@+/, "") || normalized.slice(1);
  if (isMysqlBackendActiveSync()) {
    void mysqlCreditInteractiveViewer({
      tiktokHandle: normalized,
      gameId,
      pointsEarned: safePoints,
      fuseCoinsEarned: safeCoins,
      displayName: cleanDisplay,
      avatarUrl,
      note: reason,
    });
  } else {
    void shouldUseMysqlBackend().then((useMysql) => {
      if (useMysql) {
        void mysqlCreditInteractiveViewer({
          tiktokHandle: normalized,
          gameId,
          pointsEarned: safePoints,
          fuseCoinsEarned: safeCoins,
          displayName: cleanDisplay,
          avatarUrl,
          note: reason,
        });
      }
    });
  }

  // Also keep a local pending wallet entry for offline/same-browser claiming
  const pendingMap = readLocalPendingCredits();
  const prevPending = pendingMap[normalized] || {
    tiktokHandle: normalized,
    totalPoints: 0,
    earnedFuseCoins: 0,
    claimedFuseCoins: 0,
    gamesPlayed: {},
    updatedAt: Date.now(),
  };
  pendingMap[normalized] = {
    ...prevPending,
    totalPoints: prevPending.totalPoints + safePoints,
    earnedFuseCoins: prevPending.earnedFuseCoins + safeCoins,
    gamesPlayed: {
      ...prevPending.gamesPlayed,
      [gameId]: (prevPending.gamesPlayed[gameId] || 0) + safePoints,
    },
    updatedAt: Date.now(),
  };
  writeLocalPendingCredits(pendingMap);

  const linkedAccount = findAccountByTikTokHandle(normalized);
  if (!linkedAccount) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("mp-interactive-score-updated"));
    }
    return null;
  }

  const all = getAllInteractiveScoreSummaries();
  const existing: InteractiveUserScoreSummary = all[linkedAccount.uid] || {
    uid: linkedAccount.uid,
    tiktokHandle: normalized,
    totalPoints: 0,
    gamesPlayed: {
      wikirec: 0,
      wikicon: 0,
      squaredint: 0,
      lexi: 0,
      destackint: 0,
      crowdle: 0,
      mpsearchint: 0,
      inkstream: 0,
      mpwh: 0,
      wbr: 0,
      tow: 0,
      grandwheelint: 0,
      feudint: 0,
      pointlessint: 0,
      flipgridint: 0,
      introdrop: 0,
      multiworm: 0,
      quizcity: 0,
    },
    recentEvents: [],
    updatedAt: Date.now(),
  };

  const nextGameScore = (existing.gamesPlayed[gameId] || 0) + safePoints;
  const nextTotal = existing.totalPoints + safePoints;

  const event: InteractiveCreditedScoreEvent = {
    id: `${linkedAccount.uid}_${gameId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    uid: linkedAccount.uid,
    displayName: linkedAccount.displayName,
    tiktokHandle: normalized,
    gameId,
    gameTitle: INTERACTIVE_GAME_LABELS[gameId],
    pointsEarned: safePoints,
    totalGameScore: nextGameScore,
    reason,
    timestamp: Date.now(),
  };

  const updated: InteractiveUserScoreSummary = {
    ...existing,
    tiktokHandle: normalized,
    totalPoints: nextTotal,
    gamesPlayed: {
      ...existing.gamesPlayed,
      [gameId]: nextGameScore,
    },
    recentEvents: [event, ...(existing.recentEvents || [])].slice(0, 25),
    updatedAt: Date.now(),
  };

  all[linkedAccount.uid] = updated;
  saveAllInteractiveScoreSummaries(all);

  if (auth.currentUser?.uid === linkedAccount.uid) {
    scheduleCloudProgressSync(
      "interactive_scores",
      updated as unknown as Record<string, unknown>,
    );
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("mp-interactive-score-updated"));
  }

  return event;
}

const WALLET_CLAIM_COOLDOWN_MS = 120_000;
let walletClaimInFlight: Promise<{
  claimedCoins: number;
  localOnlyClaimedCoins: number;
  totalPoints: number;
  linkedTikTokHandle: string;
  serverCosmetics: Record<string, unknown> | null;
}> | null = null;
let walletClaimLastUid = "";
let walletClaimLastHandle = "";
let walletClaimLastAt = 0;

/**
 * Claims any unclaimed Short Fuse coins & interactive stream points earned under
 * the signed-in user's linked TikTok @handle from Hostinger MySQL (and local pending ledger).
 * Globally deduplicated and throttled so multiple mounted UI hooks never flood Hostinger WAF.
 */
export async function syncAndClaimViewerWalletForCurrentUser(options?: {
  force?: boolean;
}): Promise<{
  claimedCoins: number;
  localOnlyClaimedCoins: number;
  totalPoints: number;
  linkedTikTokHandle: string;
  serverCosmetics: Record<string, unknown> | null;
}> {
  if (typeof window === "undefined") {
    return {
      claimedCoins: 0,
      localOnlyClaimedCoins: 0,
      totalPoints: 0,
      linkedTikTokHandle: "",
      serverCosmetics: null,
    };
  }
  const fbUser = auth.currentUser;
  const uid = fbUser?.uid || "";
  const linked = uid ? getLinkedTikTokHandle(uid) : "";
  const normalizedHandle = normalizeTikTokHandle(linked);
  const force = Boolean(options?.force);

  if (!uid) {
    return {
      claimedCoins: 0,
      localOnlyClaimedCoins: 0,
      totalPoints: 0,
      linkedTikTokHandle: "",
      serverCosmetics: null,
    };
  }

  // Deduplicate concurrent calls across mounted hooks/modals
  if (walletClaimInFlight) {
    return walletClaimInFlight;
  }

  // Enforce per-user cooldown unless explicitly forced (e.g. manual sync button or handle link)
  const now = Date.now();
  const sameScope =
    walletClaimLastUid === uid && walletClaimLastHandle === normalizedHandle;
  if (!force && sameScope && now - walletClaimLastAt < WALLET_CLAIM_COOLDOWN_MS) {
    return {
      claimedCoins: 0,
      localOnlyClaimedCoins: 0,
      totalPoints: 0,
      linkedTikTokHandle: normalizedHandle,
      serverCosmetics: null,
    };
  }

  const run = (async () => {
    let claimedCoins = 0;
    let localOnlyClaimedCoins = 0;
    let totalPoints = 0;
    let resolvedHandle = normalizedHandle;
    let serverCosmetics: Record<string, unknown> | null = null;

    walletClaimLastUid = uid;
    walletClaimLastHandle = normalizedHandle;
    walletClaimLastAt = Date.now();

    // 1) Claim from Hostinger MySQL when connected and authenticated
    // Skip remote POST if tab is hidden unless forced
    const tabVisible =
      typeof document === "undefined" || !document.hidden || force;
    if (
      tabVisible &&
      fbUser &&
      !fbUser.isAnonymous &&
      (await shouldUseMysqlBackend())
    ) {
      const claimed = await mysqlClaimMyWallet();
      if (claimed) {
        const mysqlDelta = Math.max(0, Number(claimed.claimedCoins) || 0);
        claimedCoins += mysqlDelta;
        if (claimed.cosmetics && typeof claimed.cosmetics === "object") {
          serverCosmetics = claimed.cosmetics;
        } else if (mysqlDelta > 0) {
          // Legacy server fallback if cosmetics wasn't returned
          localOnlyClaimedCoins += mysqlDelta;
        }
        totalPoints = Math.max(totalPoints, Number(claimed.totalPoints) || 0);
        if (claimed.linkedTikTokHandle) {
          resolvedHandle =
            normalizeTikTokHandle(claimed.linkedTikTokHandle) || resolvedHandle;
          walletClaimLastHandle = resolvedHandle;
        }

        // Merge remote earned interactive game points into the user's interactive_scores summary
        if (uid && claimed.totalPoints > 0) {
          const all = getAllInteractiveScoreSummaries();
          const existing: InteractiveUserScoreSummary = all[uid] || {
            uid,
            tiktokHandle: resolvedHandle,
            totalPoints: 0,
            gamesPlayed: {
              wikirec: 0,
              wikicon: 0,
              squaredint: 0,
              lexi: 0,
              destackint: 0,
              crowdle: 0,
              mpsearchint: 0,
              inkstream: 0,
              mpwh: 0,
              wbr: 0,
              tow: 0,
              grandwheelint: 0,
              feudint: 0,
              pointlessint: 0,
              flipgridint: 0,
              introdrop: 0,
              multiworm: 0,
              quizcity: 0,
            },
            recentEvents: [],
            updatedAt: Date.now(),
          };
          const mergedGames = { ...existing.gamesPlayed };
          for (const [gid, gRec] of Object.entries(claimed.games || {})) {
            if (gid in mergedGames) {
              const key = gid as InteractiveGameId;
              mergedGames[key] = Math.max(
                mergedGames[key] || 0,
                Number(gRec?.points) || 0,
              );
            }
          }
          const computedSum = Object.values(mergedGames).reduce(
            (acc, v) => acc + (Number(v) || 0),
            0,
          );
          const mergedTotal = Math.max(
            existing.totalPoints,
            claimed.totalPoints,
            computedSum,
          );
          const updatedSummary: InteractiveUserScoreSummary = {
            ...existing,
            tiktokHandle: resolvedHandle || existing.tiktokHandle,
            totalPoints: mergedTotal,
            gamesPlayed: mergedGames,
            updatedAt: Date.now(),
          };
          all[uid] = updatedSummary;
          saveAllInteractiveScoreSummaries(all);
          window.dispatchEvent(new Event("mp-interactive-score-updated"));
        }
      }
    }

    // 2) Also claim any local pending coins for this user's linked TikTok handle (when offline/fallback)
    if (resolvedHandle) {
      const pendingMap = readLocalPendingCredits();
      const pending = pendingMap[resolvedHandle];
      if (pending) {
        const localUnclaimed = Math.max(
          0,
          pending.earnedFuseCoins - pending.claimedFuseCoins,
        );
        if (localUnclaimed > 0) {
          // Avoid double-claiming if MySQL already gave us the coins for the same handle
          if (claimedCoins === 0) {
            claimedCoins += localUnclaimed;
            localOnlyClaimedCoins += localUnclaimed;
          }
          pending.claimedFuseCoins = pending.earnedFuseCoins;
          pending.updatedAt = Date.now();
          pendingMap[resolvedHandle] = pending;
          writeLocalPendingCredits(pendingMap);
        }
        totalPoints = Math.max(totalPoints, pending.totalPoints);
      }
    }

    return {
      claimedCoins,
      localOnlyClaimedCoins,
      totalPoints,
      linkedTikTokHandle: resolvedHandle,
      serverCosmetics,
    };
  })();

  walletClaimInFlight = run;
  try {
    return await run;
  } finally {
    if (walletClaimInFlight === run) {
      walletClaimInFlight = null;
    }
  }
}

export function useInteractiveProfileScores(uid: string | null | undefined) {
  const [summary, setSummary] = useState<InteractiveUserScoreSummary | null>(
    () => getInteractiveScoreSummaryForUser(uid),
  );

  useEffect(() => {
    const sync = () => {
      setSummary(getInteractiveScoreSummaryForUser(uid));
    };
    sync();
    window.addEventListener("mp-interactive-score-updated", sync);
    window.addEventListener("mp-tiktok-link-updated", sync);
    window.addEventListener(CLOUD_HYDRATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("mp-interactive-score-updated", sync);
      window.removeEventListener("mp-tiktok-link-updated", sync);
      window.removeEventListener(CLOUD_HYDRATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [uid]);

  return summary;
}

function getActiveSiteSession(): UnifiedPlayerUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnifiedPlayerUser;
    if (!parsed || !parsed.uid) return null;
    const linkedHandle =
      getLinkedTikTokHandle(parsed.uid) ||
      normalizeTikTokHandle(parsed.linkedTikTokHandle) ||
      null;
    const tiktokAvatar = linkedHandle
      ? getCachedTikTokAvatar(linkedHandle) ||
        `/api/tiktok/avatar/${encodeURIComponent(linkedHandle.replace(/^@+/, ""))}`
      : "";
    if (linkedHandle && !getCachedTikTokAvatar(linkedHandle)) {
      void downloadAndCacheTikTokAvatar(linkedHandle);
    }
    return {
      ...parsed,
      displayName: sanitizePublicIdentity(parsed.displayName, "Player"),
      photoURL: tiktokAvatar || parsed.photoURL || null,
      linkedTikTokHandle: linkedHandle,
    };
  } catch {
    return null;
  }
}

function setActiveSiteSession(session: UnifiedPlayerUser | null) {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(LOCAL_ACTIVE_SESSION_KEY);
    } else {
      const linkedHandle =
        getLinkedTikTokHandle(session.uid) ||
        normalizeTikTokHandle(session.linkedTikTokHandle) ||
        null;
      const tiktokAvatar = linkedHandle
        ? getCachedTikTokAvatar(linkedHandle) ||
          `/api/tiktok/avatar/${encodeURIComponent(linkedHandle.replace(/^@+/, ""))}`
        : "";
      window.localStorage.setItem(
        LOCAL_ACTIVE_SESSION_KEY,
        JSON.stringify({
          ...session,
          displayName: sanitizePublicIdentity(session.displayName, "Player"),
          photoURL: tiktokAvatar || session.photoURL || null,
          linkedTikTokHandle: linkedHandle,
        }),
      );
    }
    window.dispatchEvent(new Event("mp-site-auth-updated"));
    window.dispatchEvent(new Event("unified-auth-updated"));
  } catch {
    // Ignore storage errors
  }
}

function toUnifiedUserFromFirebase(fbUser: User): UnifiedPlayerUser {
  const emailLower = (fbUser.email || "").trim().toLowerCase();
  const pendingMatch =
    pendingRegistrationMeta &&
    emailLower &&
    pendingRegistrationMeta.email === emailLower
      ? pendingRegistrationMeta
      : null;
  const safeName = sanitizePublicIdentity(
    fbUser.displayName ||
      pendingMatch?.displayName ||
      fbUser.email?.split("@")[0],
    "Player",
  );
  const linkedTikTok =
    getLinkedTikTokHandle(fbUser.uid) ||
    pendingMatch?.linkedTikTokHandle ||
    "";
  const tiktokAvatar = linkedTikTok
    ? getCachedTikTokAvatar(linkedTikTok) ||
      `/api/tiktok/avatar/${encodeURIComponent(linkedTikTok.replace(/^@+/, ""))}`
    : "";
  if (linkedTikTok && !getCachedTikTokAvatar(linkedTikTok)) {
    void downloadAndCacheTikTokAvatar(linkedTikTok);
  }
  return {
    uid: fbUser.uid,
    displayName: safeName,
    email:
      fbUser.email?.toLowerCase() === HIDDEN_GMAIL_ADDRESS
        ? null
        : fbUser.email,
    photoURL: tiktokAvatar || fbUser.photoURL,
    linkedTikTokHandle: linkedTikTok || null,
  };
}

function readLocalLeaderboards(): UnifiedLeaderboardEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_LEADERBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as UnifiedLeaderboardEntry[]).map((entry) => ({
      ...entry,
      displayName: sanitizePublicIdentity(entry.displayName, "Player"),
    }));
  } catch {
    return [];
  }
}

export interface LeaderboardSaveResult {
  isNewHighScore: boolean;
  isFirstScore: boolean;
  previousBest: number;
}

function writeLocalLeaderboardEntry(
  entry: UnifiedLeaderboardEntry,
): LeaderboardSaveResult {
  if (typeof window === "undefined") {
    return { isNewHighScore: false, isFirstScore: false, previousBest: 0 };
  }
  try {
    const safeEntry: UnifiedLeaderboardEntry = {
      ...entry,
      displayName: sanitizePublicIdentity(entry.displayName, "Player"),
    };
    const all = readLocalLeaderboards();
    const idx = all.findIndex((item) => item.id === safeEntry.id);
    const previousBest = idx >= 0 ? all[idx].score : 0;
    const isFirstScore = idx === -1 && safeEntry.score > 0;
    const isNewHighScore = idx >= 0 && safeEntry.score > previousBest;

    if (idx >= 0) {
      if (safeEntry.score >= all[idx].score) {
        all[idx] = safeEntry;
      }
    } else {
      all.push(safeEntry);
    }
    window.localStorage.setItem(
      LOCAL_LEADERBOARD_STORAGE_KEY,
      JSON.stringify(all),
    );
    window.dispatchEvent(new Event("mp-unified-leaderboard-updated"));
    return { isNewHighScore, isFirstScore, previousBest };
  } catch {
    return { isNewHighScore: false, isFirstScore: false, previousBest: 0 };
  }
}

function mapFirebaseAuthError(err: unknown, context: "google" | "email" | "reset"): Error {
  const code = (err as { code?: string })?.code || "";
  if (code === "auth/popup-closed-by-user") {
    const wrapped = new Error("Google sign-in popup was closed before completing.");
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (code === "auth/cancelled-popup-request") {
    const wrapped = new Error("Sign-in request was cancelled. Please try again.");
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (code === "auth/popup-blocked") {
    const wrapped = new Error(
      "Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.",
    );
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (code === "auth/unauthorized-domain") {
    const wrapped = new Error(
      "This domain is not authorized for Google Sign-In in Firebase Console yet. Add this domain under Authentication > Settings > Authorized domains.",
    );
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (code === "auth/operation-not-allowed") {
    const wrapped = new Error(
      context === "email"
        ? "Email/Password sign-in is not enabled in Firebase Authentication yet. Please use Continue with Google to save progress across sessions."
        : "This sign-in provider is not enabled in Firebase Authentication.",
    );
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    const wrapped = new Error(
      "Invalid email or password. Please check your credentials or use Forgot Password.",
    );
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (code === "auth/email-already-in-use") {
    const wrapped = new Error(
      "An account with this email already exists. Please sign in instead.",
    );
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (code === "auth/weak-password") {
    const wrapped = new Error("Password must be at least 6 characters long.");
    (wrapped as { code?: string }).code = code;
    return wrapped;
  }
  if (err instanceof Error) return err;
  return new Error("Authentication failed. Please try again.");
}

export async function signInToUnifiedGames(): Promise<UnifiedPlayerUser | null> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(auth, provider);
    const unified = toUnifiedUserFromFirebase(result.user);
    setActiveSiteSession(unified);
    recordRegisteredUser({
      uid: unified.uid,
      displayName: unified.displayName,
      linkedTikTokHandle: unified.linkedTikTokHandle,
      authProvider: "google",
    });
    void hydrateAllUserProgressFromCloud(result.user);
    return unified;
  } catch (err) {
    throw mapFirebaseAuthError(err, "google");
  }
}

export async function signInWithGooglePopup(
  hintEmail?: string,
): Promise<UnifiedPlayerUser | null> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters(
      hintEmail
        ? { login_hint: hintEmail, prompt: "select_account" }
        : { prompt: "select_account" },
    );
    const result = await signInWithPopup(auth, provider);
    const unified = toUnifiedUserFromFirebase(result.user);
    setActiveSiteSession(unified);
    recordRegisteredUser({
      uid: unified.uid,
      displayName: unified.displayName,
      linkedTikTokHandle: unified.linkedTikTokHandle,
      authProvider: "google",
    });
    void hydrateAllUserProgressFromCloud(result.user);
    return unified;
  } catch (err) {
    throw mapFirebaseAuthError(err, "google");
  }
}

export async function signInWithGoogleEmailFallback(
  _email: string,
  _displayName?: string,
): Promise<UnifiedPlayerUser> {
  throw new Error(
    "Please sign in using the Continue with Google button so your Firebase session and cross-device progress can sync.",
  );
}

export async function registerWithEmailPassword(
  paramsOrEmail:
    | {
        displayName: string;
        email: string;
        password: string;
        tiktokHandle?: string;
      }
    | string,
  maybePassword?: string,
  maybeDisplayName?: string,
): Promise<UnifiedPlayerUser> {
  const params =
    typeof paramsOrEmail === "string"
      ? {
          email: paramsOrEmail,
          password: maybePassword || "",
          displayName: maybeDisplayName || "Puzzle Seeker",
        }
      : paramsOrEmail;

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = sanitizePublicIdentity(
    params.displayName.trim() || cleanEmail.split("@")[0],
    "Player",
  );
  const cleanTikTok = normalizeTikTokHandle(params.tiktokHandle);

  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  if (params.password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  try {
    pendingRegistrationMeta = {
      email: cleanEmail,
      displayName: cleanName,
      linkedTikTokHandle: cleanTikTok,
    };
    const cred = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      params.password,
    );
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    if (cleanTikTok) {
      setLinkedTikTokHandle(cred.user.uid, cleanName, cleanTikTok);
    }
    const unified: UnifiedPlayerUser = {
      uid: cred.user.uid,
      displayName: cleanName,
      email: cleanEmail === HIDDEN_GMAIL_ADDRESS ? null : cleanEmail,
      photoURL: cred.user.photoURL,
      linkedTikTokHandle: cleanTikTok || null,
    };
    setActiveSiteSession(unified);
    recordRegisteredUser({
      uid: unified.uid,
      displayName: unified.displayName,
      linkedTikTokHandle: unified.linkedTikTokHandle,
      authProvider: "email",
    });
    await hydrateAllUserProgressFromCloud(cred.user);
    pendingRegistrationMeta = null;
    return unified;
  } catch (err: unknown) {
    pendingRegistrationMeta = null;
    throw mapFirebaseAuthError(err, "email");
  }
}

export async function signInWithEmailPassword(
  paramsOrEmail: { email: string; password: string } | string,
  maybePassword?: string,
): Promise<UnifiedPlayerUser> {
  const params =
    typeof paramsOrEmail === "string"
      ? { email: paramsOrEmail, password: maybePassword || "" }
      : paramsOrEmail;

  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !params.password) {
    throw new Error("Please enter both your email and password.");
  }

  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      cleanEmail,
      params.password,
    );
    const unified = toUnifiedUserFromFirebase(cred.user);
    setActiveSiteSession(unified);
    recordRegisteredUser({
      uid: unified.uid,
      displayName: unified.displayName,
      linkedTikTokHandle: unified.linkedTikTokHandle,
      authProvider: "email",
    });
    await hydrateAllUserProgressFromCloud(cred.user);
    return unified;
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err, "email");
  }
}

export const loginWithEmailPassword = signInWithEmailPassword;

export async function updateMemberDisplayName(newName: string): Promise<string> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error("Please sign in first to update your display name.");
  }
  const cleanName = sanitizePublicIdentity(newName, "Player");
  await updateProfile(fbUser, { displayName: cleanName });
  const unified = toUnifiedUserFromFirebase(fbUser);
  unified.displayName = cleanName;
  setActiveSiteSession(unified);
  const isGoogle = fbUser.providerData?.some((p) => p?.providerId === "google.com");
  recordRegisteredUser({
    uid: fbUser.uid,
    displayName: cleanName,
    linkedTikTokHandle: unified.linkedTikTokHandle,
    authProvider: isGoogle ? "google" : "email",
  });
  await saveUserProfilePreferences({ displayName: cleanName });
  return cleanName;
}

export async function resetAccountPassword(
  email: string,
): Promise<{ message: string }> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return {
      message: `Password reset email sent to ${cleanEmail}. Check your inbox (and spam folder) for the Firebase reset link.`,
    };
  } catch (err) {
    throw mapFirebaseAuthError(err, "reset");
  }
}

export async function checkResetLinkParams(): Promise<{
  hasResetLink: boolean;
  error?: string;
  oobCode: string | null;
  resetToken: string | null;
  email: string | null;
}> {
  if (typeof window === "undefined") {
    return { hasResetLink: false, oobCode: null, resetToken: null, email: null };
  }
  const params = new URLSearchParams(window.location.search);
  const oobCode = params.get("oobCode");
  const mode = params.get("mode");
  if (!oobCode || (mode && mode !== "resetPassword")) {
    return { hasResetLink: false, oobCode: null, resetToken: null, email: null };
  }
  try {
    const email = await verifyPasswordResetCode(auth, oobCode);
    return { hasResetLink: true, oobCode, resetToken: null, email };
  } catch {
    return {
      hasResetLink: true,
      error: "This password reset link has expired or already been used.",
      oobCode: null,
      resetToken: null,
      email: null,
    };
  }
}

export async function completePasswordResetWithLink(params: {
  oobCode: string | null;
  resetToken: string | null;
  newPassword: string;
}): Promise<{ message: string }> {
  if (!params.oobCode) {
    throw new Error("Missing or expired password reset code.");
  }
  await confirmPasswordReset(auth, params.oobCode, params.newPassword);
  return {
    message: "Your password has been updated. You can now sign in with your new password.",
  };
}

export async function signOutFromUnifiedGames(): Promise<void> {
  setActiveSiteSession(null);
  try {
    await signOut(auth);
  } catch {
    // Ignore Firebase sign-out errors
  }
}

export const logoutUser = signOutFromUnifiedGames;

let authSingletonInitialized = false;
let authInitialResolved = false;

function ensureFirebaseAuthBridge() {
  if (typeof window === "undefined" || authSingletonInitialized) return;
  authSingletonInitialized = true;

  onAuthStateChanged(auth, (fbUser) => {
    authInitialResolved = true;
    if (fbUser) {
      const unified = toUnifiedUserFromFirebase(fbUser);
      setActiveSiteSession(unified);
      const isGoogle = fbUser.providerData?.some(
        (p) => p?.providerId === "google.com",
      );
      recordRegisteredUser({
        uid: unified.uid,
        displayName: unified.displayName,
        linkedTikTokHandle: unified.linkedTikTokHandle,
        authProvider: isGoogle ? "google" : "email",
      });
      void hydrateAllUserProgressFromCloud(fbUser);
    } else {
      setActiveSiteSession(null);
    }
  });
}

if (typeof window !== "undefined") {
  ensureFirebaseAuthBridge();
}

const TEST_BYPASS_USER: UnifiedPlayerUser = {
  uid: TEST_BYPASS_UID,
  displayName: "Test Bypass",
  email: null,
  photoURL: null,
  linkedTikTokHandle: "@teststreamer",
};

type UnifiedAuthStoreSnapshot = {
  user: UnifiedPlayerUser | null;
  loading: boolean;
};

let unifiedAuthStoreStarted = false;
let unifiedAuthSnapshot: UnifiedAuthStoreSnapshot = {
  user: null,
  loading: true,
};
const unifiedAuthSubscribers = new Set<(snap: UnifiedAuthStoreSnapshot) => void>();

function readCurrentUnifiedUserSync(): UnifiedPlayerUser | null {
  if (auth.currentUser && !auth.currentUser.isAnonymous) {
    const session = getActiveSiteSession();
    if (session && session.uid === auth.currentUser.uid) {
      return session;
    }
    return toUnifiedUserFromFirebase(auth.currentUser);
  }
  if (isTestAuthBypassActive()) {
    return TEST_BYPASS_USER;
  }
  const cached = getActiveSiteSession();
  if (
    cached &&
    !cached.uid.startsWith("google_") &&
    !cached.uid.startsWith("site_")
  ) {
    return cached;
  }
  return null;
}

function isSameUnifiedUser(
  a: UnifiedPlayerUser | null,
  b: UnifiedPlayerUser | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.uid === b.uid &&
    a.displayName === b.displayName &&
    a.email === b.email &&
    a.photoURL === b.photoURL &&
    a.linkedTikTokHandle === b.linkedTikTokHandle
  );
}

function publishUnifiedAuthSnapshot(
  nextUser: UnifiedPlayerUser | null,
  nextLoading: boolean,
): void {
  if (
    unifiedAuthSnapshot.loading === nextLoading &&
    isSameUnifiedUser(unifiedAuthSnapshot.user, nextUser)
  ) {
    return;
  }
  unifiedAuthSnapshot = { user: nextUser, loading: nextLoading };
  unifiedAuthSubscribers.forEach((cb) => cb(unifiedAuthSnapshot));
}

function ensureUnifiedAuthStoreStarted(): void {
  if (unifiedAuthStoreStarted || typeof window === "undefined") return;
  unifiedAuthStoreStarted = true;

  unifiedAuthSnapshot = {
    user: readCurrentUnifiedUserSync(),
    loading: !(authInitialResolved || isTestAuthBypassActive()),
  };

  ensureFirebaseAuthBridge();

  if (!didInitialLocalDirectorySync) {
    didInitialLocalDirectorySync = true;
    if (auth.currentUser && !auth.currentUser.isAnonymous) {
      const unified = toUnifiedUserFromFirebase(auth.currentUser);
      const isGoogle = auth.currentUser.providerData?.some(
        (p) => p?.providerId === "google.com",
      );
      recordRegisteredUser({
        uid: unified.uid,
        displayName: unified.displayName,
        linkedTikTokHandle: unified.linkedTikTokHandle,
        authProvider: isGoogle ? "google" : "email",
      });
    }
  }

  const syncLocalSession = () => {
    if (auth.currentUser && !auth.currentUser.isAnonymous) {
      const session = getActiveSiteSession();
      const nextUser =
        session && session.uid === auth.currentUser.uid
          ? session
          : toUnifiedUserFromFirebase(auth.currentUser);
      publishUnifiedAuthSnapshot(nextUser, unifiedAuthSnapshot.loading);
    } else if (isTestAuthBypassActive()) {
      publishUnifiedAuthSnapshot(TEST_BYPASS_USER, false);
    } else {
      publishUnifiedAuthSnapshot(null, unifiedAuthSnapshot.loading);
    }
  };

  onAuthStateChanged(auth, (fbUser) => {
    if (fbUser && !fbUser.isAnonymous) {
      const unified = toUnifiedUserFromFirebase(fbUser);
      publishUnifiedAuthSnapshot(unified, false);
    } else if (isTestAuthBypassActive()) {
      publishUnifiedAuthSnapshot(TEST_BYPASS_USER, false);
    } else {
      publishUnifiedAuthSnapshot(null, false);
    }
  });

  window.addEventListener("mp-site-auth-updated", syncLocalSession);
  window.addEventListener("mp-tiktok-link-updated", syncLocalSession);
  window.addEventListener("mp-tiktok-avatar-updated", syncLocalSession);
  window.addEventListener(CLOUD_HYDRATED_EVENT, syncLocalSession);
  window.addEventListener("storage", syncLocalSession);
}

export function useUnifiedAuth() {
  ensureUnifiedAuthStoreStarted();

  const [snap, setSnap] = useState<UnifiedAuthStoreSnapshot>(() => ({
    user: unifiedAuthSnapshot.user ?? readCurrentUnifiedUserSync(),
    loading: unifiedAuthSnapshot.loading,
  }));

  useEffect(() => {
    ensureUnifiedAuthStoreStarted();
    setSnap((prev) =>
      prev.loading === unifiedAuthSnapshot.loading &&
      isSameUnifiedUser(prev.user, unifiedAuthSnapshot.user)
        ? prev
        : unifiedAuthSnapshot,
    );
    const onUpdate = (next: UnifiedAuthStoreSnapshot) => {
      setSnap(next);
    };
    unifiedAuthSubscribers.add(onUpdate);
    return () => {
      unifiedAuthSubscribers.delete(onUpdate);
    };
  }, []);

  return { user: snap.user, loading: snap.loading, authReady: !snap.loading };
}

export function isVerifiedRegisteredUser(
  user: UnifiedPlayerUser | User | null | undefined,
): user is UnifiedPlayerUser {
  if (!user || !user.uid) return false;
  if (isTestAuthBypassActive() && user.uid === TEST_BYPASS_UID) {
    return true;
  }
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.isAnonymous) return false;
  return fbUser.uid === user.uid;
}

export async function saveUnifiedLeaderboardScore(params: {
  user?: UnifiedPlayerUser | User | null;
  gameId: SoloGameId;
  puzzleId?: string;
  puzzleTitle?: string;
  score: number;
  metricLabel?: string;
  subMetricLabel?: string;
}): Promise<LeaderboardSaveResult> {
  const { gameId, score, metricLabel, user: passedUser } = params;
  if (!Number.isFinite(score) || score <= 0) {
    return { isNewHighScore: false, isFirstScore: false, previousBest: 0 };
  }

  const normalizedGameId: SoloGameId =
    gameId === "crossword" ? "cruciverbalist" : gameId;

  const activeUser =
    passedUser ||
    getActiveSiteSession() ||
    (auth.currentUser ? toUnifiedUserFromFirebase(auth.currentUser) : null);

  const meta = SOLO_GAME_LABELS[normalizedGameId];
  const uid = activeUser?.uid ?? "local-guest";
  const displayName = sanitizePublicIdentity(
    activeUser?.displayName,
    "Guest Solver",
  );
  const photoURL = getUserProfileAvatarUrl(activeUser);
  const entryId = `${normalizedGameId}_${uid}`;

  const entry: UnifiedLeaderboardEntry = {
    id: entryId,
    uid,
    displayName,
    photoURL,
    gameId: normalizedGameId,
    gameTitle: meta.title,
    score: Math.round(score),
    metricLabel: metricLabel || meta.metric,
    updatedAt: Date.now(),
  };

  const result = writeLocalLeaderboardEntry(entry);

  if (result.isNewHighScore) {
    triggerNewHighScoreConfetti();
  }

  if (!auth.currentUser) return result;

  const safeUid = auth.currentUser.uid
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  const safePuzzleId = String(params.puzzleId || normalizedGameId)
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  const safeDocId = `${normalizedGameId}_${safeUid}`.slice(0, MAX_ID_LENGTH);

  const safeTitle = String(params.puzzleTitle || meta.title).slice(0, 100);
  const safeMetric = String(metricLabel || meta.metric).slice(0, 60);
  const safeSubMetric = String(params.subMetricLabel || meta.metric).slice(0, 80);
  const safeScore = Math.max(0, Math.min(1000000, Math.round(score)));
  const safeDisplayName = displayName.slice(0, 60) || "Player";
  const safeCanonicalAvatar = sanitizeCanonicalAvatarUrl(
    auth.currentUser.photoURL,
    getLinkedTikTokHandle(auth.currentUser.uid) ||
      (activeUser as UnifiedPlayerUser | null)?.linkedTikTokHandle,
  );
  const firestoreGameId =
    normalizedGameId === "cruciverbalist" ? "crossword" : normalizedGameId;

  if (
    ID_REGEX.test(safeUid) &&
    ID_REGEX.test(safePuzzleId) &&
    ID_REGEX.test(safeDocId) &&
    (await shouldUseMysqlBackend())
  ) {
    await mysqlUpsertLeaderboard({
      entryId: safeDocId,
      gameId: firestoreGameId,
      puzzleId: safePuzzleId,
      puzzleTitle: safeTitle,
      score: safeScore,
      metricLabel: safeMetric,
      subMetricLabel: safeSubMetric,
      displayName: safeDisplayName,
      avatarUrl: safeCanonicalAvatar,
    });
    return result;
  }

  if (
    !isFirestoreWritePaused() &&
    ID_REGEX.test(safeUid) &&
    ID_REGEX.test(safePuzzleId) &&
    ID_REGEX.test(safeDocId)
  ) {
    const docPath = `leaderboard/${safeDocId}`;
    const docRef = doc(db, "leaderboard", safeDocId);
    try {
      const snap = await getDoc(docRef);

      if (!snap.exists()) {
        await setDoc(docRef, {
          userId: auth.currentUser.uid,
          displayName: safeDisplayName,
          avatarUrl: safeCanonicalAvatar,
          gameId: firestoreGameId,
          puzzleId: safePuzzleId,
          puzzleTitle: safeTitle,
          score: safeScore,
          metricLabel: safeMetric,
          subMetricLabel: safeSubMetric,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingData = snap.data();
        const prevScore =
          typeof existingData?.score === "number" ? existingData.score : 0;
        if (safeScore >= prevScore) {
          await updateDoc(docRef, {
            userId: existingData.userId,
            displayName: safeDisplayName,
            avatarUrl: safeCanonicalAvatar,
            gameId: existingData.gameId,
            puzzleId: existingData.puzzleId,
            puzzleTitle: safeTitle,
            score: safeScore,
            metricLabel: safeMetric,
            subMetricLabel: safeSubMetric,
            createdAt: existingData.createdAt,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        markFirestoreQuotaExhausted(err);
      } else {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    }
  }

  return result;
}

export function subscribeToAllLeaderboards(
  callback: (
    entriesByGame: Record<SoloGameId, UnifiedLeaderboardEntry[]>,
  ) => void,
): () => void {
  const groupEntries = (
    list: UnifiedLeaderboardEntry[],
  ): Record<SoloGameId, UnifiedLeaderboardEntry[]> => {
    const grouped: Record<SoloGameId, UnifiedLeaderboardEntry[]> = {
      rebus: [],
      squared: [],
      thematix: [],
      destack: [],
      unolingo: [],
      wikirec: [],
      wikicon: [],
      mpsearch: [],
      mpdifference: [],
      mpcolossal: [],
      tekscodle: [],
      wordhunt: [],
      goingdeep: [],
      wordlock: [],
      crossjig: [],
      grandwheel: [],
      lexicube: [],
      grandtier: [],
      strata: [],
      feud: [],
      pointless: [],
      flipgrid: [],
      introdrop: [],
      cruciverbalist: [],
      crossword: [],
    };
    const mergedMap = new Map<string, UnifiedLeaderboardEntry>();
    for (const item of readLocalLeaderboards()) {
      mergedMap.set(item.id, {
        ...item,
        photoURL: getUserProfileAvatarUrl({ uid: item.uid, photoURL: item.photoURL }),
      });
    }
    for (const item of list) {
      const normalizedId: SoloGameId =
        item.gameId === "crossword" ? "cruciverbalist" : item.gameId;
      const prev = mergedMap.get(item.id);
      const safeItem: UnifiedLeaderboardEntry = {
        ...item,
        gameId: normalizedId,
        displayName: sanitizePublicIdentity(item.displayName, "Player"),
        photoURL: getUserProfileAvatarUrl({
          uid: item.uid,
          photoURL: item.photoURL || prev?.photoURL || "",
        }),
      };
      if (!prev || safeItem.score >= prev.score) {
        mergedMap.set(safeItem.id, safeItem);
      }
    }
    for (const item of mergedMap.values()) {
      if (grouped[item.gameId]) {
        grouped[item.gameId].push(item);
      }
      if (item.gameId === "cruciverbalist") {
        grouped.crossword.push(item);
      }
    }
    (Object.keys(grouped) as SoloGameId[]).forEach((k) => {
      grouped[k].sort((a, b) => b.score - a.score);
      grouped[k] = grouped[k].slice(0, 10);
    });
    return grouped;
  };

  let latestRemote: UnifiedLeaderboardEntry[] = [];
  callback(groupEntries([]));

  const onLocalUpdate = () => {
    callback(groupEntries(latestRemote));
  };
  window.addEventListener("mp-unified-leaderboard-updated", onLocalUpdate);
  window.addEventListener("mp-tiktok-avatar-updated", onLocalUpdate);
  window.addEventListener("mp-tiktok-link-updated", onLocalUpdate);

  let unsubFirestore = () => {};
  let disposed = false;
  let mysqlPollTimer: ReturnType<typeof setInterval> | null = null;

  const loadMysqlLeaderboard = async () => {
    const rows = await mysqlGetLeaderboard();
    if (disposed || !rows) return;
    const remote: UnifiedLeaderboardEntry[] = rows.map((data) => {
      const gid =
        data.gameId === "crossword"
          ? "cruciverbalist"
          : (data.gameId as SoloGameId);
      const entryUid = String(data.userId || "");
      return {
        id: data.id,
        uid: entryUid,
        displayName: sanitizePublicIdentity(data.displayName, "Player"),
        photoURL: getUserProfileAvatarUrl({
          uid: entryUid,
          photoURL: typeof data.avatarUrl === "string" ? data.avatarUrl : undefined,
        }),
        gameId: gid,
        gameTitle: SOLO_GAME_LABELS[gid]?.title || String(data.puzzleTitle || ""),
        score: data.score,
        metricLabel: String(data.metricLabel || `${data.score} pts`),
        updatedAt: Number(data.updatedAt) || Date.now(),
      };
    });
    latestRemote = remote;
    callback(groupEntries(remote));
  };

  void shouldUseMysqlBackend().then((useMysql) => {
    if (disposed) return;
    if (useMysql) {
      void loadMysqlLeaderboard();
      mysqlPollTimer = setInterval(() => {
        if (!document.hidden) void loadMysqlLeaderboard();
      }, 30_000);
      return;
    }

    if (!isFirestoreWritePaused()) {
      try {
        const q = query(
          collection(db, "leaderboard"),
          orderBy("score", "desc"),
          limit(60),
        );
        unsubFirestore = onSnapshot(
          q,
          (snap) => {
            const remote: UnifiedLeaderboardEntry[] = [];
            snap.forEach((docSnap) => {
              const data = docSnap.data();
              if (data && data.gameId && typeof data.score === "number") {
                const gid =
                  data.gameId === "crossword"
                    ? "cruciverbalist"
                    : (data.gameId as SoloGameId);
                const entryUid = String(data.userId || data.uid || "");
                remote.push({
                  id: docSnap.id,
                  uid: entryUid,
                  displayName: sanitizePublicIdentity(data.displayName, "Player"),
                  photoURL: getUserProfileAvatarUrl({
                    uid: entryUid,
                    photoURL:
                      typeof data.avatarUrl === "string" ? data.avatarUrl : undefined,
                  }),
                  gameId: gid,
                  gameTitle:
                    SOLO_GAME_LABELS[gid]?.title || String(data.puzzleTitle || ""),
                  score: data.score,
                  metricLabel: String(data.metricLabel || `${data.score} pts`),
                  updatedAt: toMillisSafe(data.updatedAt),
                });
              }
            });
            latestRemote = remote;
            callback(groupEntries(remote));
          },
          (error) => {
            if (isFirestoreQuotaError(error)) {
              markFirestoreQuotaExhausted(error);
              callback(groupEntries(latestRemote));
              return;
            }
            handleFirestoreError(error, OperationType.LIST, "leaderboard");
            callback(groupEntries(latestRemote));
          },
        );
      } catch {
        callback(groupEntries(latestRemote));
      }
    }
  });

  return () => {
    disposed = true;
    if (mysqlPollTimer) clearInterval(mysqlPollTimer);
    window.removeEventListener("mp-unified-leaderboard-updated", onLocalUpdate);
    window.removeEventListener("mp-tiktok-avatar-updated", onLocalUpdate);
    window.removeEventListener("mp-tiktok-link-updated", onLocalUpdate);
    unsubFirestore();
  };
}
