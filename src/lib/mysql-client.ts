import { auth } from "@/firebase";
import {
  clearFirestoreQuotaPause,
  markFirestoreDisabledForHostinger,
} from "./firestore-quota";

export interface DatabaseBackendStatus {
  configured: boolean;
  connected: boolean;
  mode: "mysql" | "firestore-fallback";
  error: string | null;
  missingEnvVars?: string[];
  tables: {
    users: number;
    user_progress: number;
    registered_users: number;
    leaderboard: number;
    highscores: number;
  } | null;
}

const DEFAULT_STATUS: DatabaseBackendStatus = {
  configured: false,
  connected: false,
  mode: "firestore-fallback",
  error: null,
  tables: null,
};

let cachedStatus: DatabaseBackendStatus | null = null;
let statusCheckedAt = 0;
let inFlightCheck: Promise<DatabaseBackendStatus> | null = null;

export function isMysqlBackendActiveSync(): boolean {
  return Boolean(cachedStatus?.connected && cachedStatus.mode === "mysql");
}

export async function fetchDatabaseBackendStatus(options?: {
  force?: boolean;
  includeCounts?: boolean;
}): Promise<DatabaseBackendStatus> {
  if (typeof window === "undefined") return DEFAULT_STATUS;
  const force = Boolean(options?.force);
  const includeCounts = Boolean(options?.includeCounts);

  if (
    !force &&
    !includeCounts &&
    cachedStatus &&
    Date.now() - statusCheckedAt < 60_000
  ) {
    return cachedStatus;
  }

  if (!force && !includeCounts && inFlightCheck) {
    return inFlightCheck;
  }

  const reqPromise = (async (): Promise<DatabaseBackendStatus> => {
    try {
      const url = includeCounts ? "/api/db/status?counts=1" : "/api/db/status";
      const res = await fetch(url, { cache: "no-store" });
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.includes("application/json")) {
        return cachedStatus || DEFAULT_STATUS;
      }
      const data = await res.json();
      const next: DatabaseBackendStatus = {
        configured: Boolean(data?.configured),
        connected: Boolean(data?.connected),
        mode: data?.mode === "mysql" ? "mysql" : "firestore-fallback",
        error: typeof data?.error === "string" ? data.error : null,
        missingEnvVars: Array.isArray(data?.missingEnvVars)
          ? data.missingEnvVars.filter((v: unknown): v is string => typeof v === "string")
          : undefined,
        tables: data?.tables && typeof data.tables === "object" ? data.tables : null,
      };
      cachedStatus = next;
      statusCheckedAt = Date.now();
      if (next.connected && next.mode === "mysql") {
        clearFirestoreQuotaPause();
        markFirestoreDisabledForHostinger();
      } else if (next.configured) {
        markFirestoreDisabledForHostinger();
      }
      return next;
    } catch {
      return cachedStatus || DEFAULT_STATUS;
    } finally {
      if (!includeCounts) {
        inFlightCheck = null;
      }
    }
  })();

  if (!includeCounts) {
    inFlightCheck = reqPromise;
  }
  return reqPromise;
}

export async function shouldUseMysqlBackend(): Promise<boolean> {
  const status = await fetchDatabaseBackendStatus();
  return status.connected && status.mode === "mysql";
}

async function getFirebaseAuthHeaders(): Promise<Record<string, string> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    if (!token) return null;
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  } catch {
    return null;
  }
}

export async function mysqlGetProfile(): Promise<Record<string, unknown> | null> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/me/profile", {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.profile && typeof data.profile === "object" ? data.profile : null;
  } catch {
    return null;
  }
}

export async function mysqlUpsertProfile(payload: {
  displayName?: string;
  linkedTikTokHandle?: string;
  avatarUrl?: string;
  preferredLanguage?: string;
  darkMode?: boolean;
}): Promise<Record<string, unknown> | null> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/me/profile", {
      method: "PUT",
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.profile && typeof data.profile === "object" ? data.profile : null;
  } catch {
    return null;
  }
}

export async function mysqlGetAllProgress(): Promise<
  Record<string, Record<string, unknown>> | null
> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/me/progress", {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.buckets && typeof data.buckets === "object" ? data.buckets : {};
  } catch {
    return null;
  }
}

export async function mysqlGetProgressBucket(
  bucketId: string,
): Promise<{ found: boolean; payload: Record<string, unknown> | null } | null> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch(`/api/db/me/progress/${encodeURIComponent(bucketId)}`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    const payload =
      data.payload && typeof data.payload === "object" && !Array.isArray(data.payload)
        ? (data.payload as Record<string, unknown>)
        : null;
    return { found: payload !== null, payload };
  } catch {
    return null;
  }
}

export async function mysqlUpsertProgressBucket(
  bucketId: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return false;
  try {
    const res = await fetch(`/api/db/me/progress/${encodeURIComponent(bucketId)}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface MysqlLeaderboardRow {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl?: string;
  gameId: string;
  puzzleId: string;
  puzzleTitle: string;
  score: number;
  metricLabel: string;
  subMetricLabel: string;
  createdAt: number;
  updatedAt: number;
}

export async function mysqlGetLeaderboard(): Promise<MysqlLeaderboardRow[] | null> {
  try {
    const res = await fetch("/api/db/leaderboard", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.entries) ? data.entries : [];
  } catch {
    return null;
  }
}

export async function mysqlUpsertLeaderboard(payload: {
  entryId: string;
  gameId: string;
  puzzleId: string;
  puzzleTitle: string;
  score: number;
  metricLabel: string;
  subMetricLabel: string;
  displayName: string;
  avatarUrl?: string;
}): Promise<boolean> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return false;
  try {
    const res = await fetch("/api/db/leaderboard", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface MysqlHighScoreRow {
  id: string;
  userId: string;
  displayName: string;
  puzzleId: string;
  mode: string;
  score: number;
  wordsFound: number;
  totalWords: number;
  bonusWordsCount: number;
  foundFeatured: boolean;
  createdAt: number;
  updatedAt: number;
}

export async function mysqlGetHighScores(
  userId?: string,
): Promise<MysqlHighScoreRow[] | null> {
  try {
    const url = userId
      ? `/api/db/highscores?userId=${encodeURIComponent(userId)}`
      : "/api/db/highscores";
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.scores) ? data.scores : [];
  } catch {
    return null;
  }
}

export async function mysqlUpsertHighScore(payload: {
  puzzleId: string;
  mode: string;
  score: number;
  wordsFound: number;
  totalWords: number;
  bonusWordsCount: number;
  foundFeatured: boolean;
  displayName: string;
}): Promise<boolean> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return false;
  try {
    const res = await fetch("/api/db/highscores", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface MysqlShortFuseLoadout {
  hat: string;
  trail: string;
  elimEffect: string;
  tombstone?: string;
}

export interface MysqlRegisteredUserItem {
  uid: string;
  displayName: string;
  tiktokConnected: boolean;
  linkedTikTokHandle: string;
  avatarUrl?: string;
  authProvider: "email" | "google" | "site";
  shortFuseLoadout?: MysqlShortFuseLoadout;
  createdAt: number;
  updatedAt: number;
}

export async function mysqlGetRegisteredUsers(): Promise<
  MysqlRegisteredUserItem[] | null
> {
  try {
    const res = await fetch("/api/db/registered-users", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.users) ? data.users : [];
  } catch {
    return null;
  }
}

export async function mysqlUpsertRegisteredUser(payload: {
  displayName: string;
  linkedTikTokHandle: string;
  avatarUrl?: string;
  authProvider: "email" | "google" | "site";
  shortFuseLoadout?: MysqlShortFuseLoadout;
  explicitTikTokUpdate?: boolean;
}): Promise<boolean> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return false;
  try {
    const res = await fetch("/api/db/registered-users", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function mysqlUpdateShortFuseLoadout(payload: {
  loadout: MysqlShortFuseLoadout;
  displayName?: string;
  linkedTikTokHandle?: string;
  avatarUrl?: string;
}): Promise<boolean> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return false;
  try {
    const res = await fetch("/api/db/me/shortfuse-loadout", {
      method: "PUT",
      headers,
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function mysqlAdminImportSnapshot(snapshot: {
  users: unknown[];
  userProgress: unknown[];
  registeredUsers: unknown[];
  leaderboard: unknown[];
  highscores: unknown[];
  collabSeats?: unknown[];
  collabCells?: unknown[];
  collabChat?: unknown[];
}): Promise<{
  ok: boolean;
  imported?: {
    users: number;
    userProgress: number;
    registeredUsers: number;
    leaderboard: number;
    highscores: number;
    collabSeats?: number;
    collabCells?: number;
    collabChat?: number;
  };
  error?: string;
}> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) {
    return {
      ok: false,
      error: "Please sign in with your Firebase Admin account first.",
    };
  }
  try {
    const res = await fetch("/api/db/admin/import", {
      method: "POST",
      headers,
      body: JSON.stringify(snapshot),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: typeof data?.error === "string" ? data.error : `Import failed (HTTP ${res.status})`,
      };
    }
    return { ok: true, imported: data.imported };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error during MySQL import.",
    };
  }
}

export async function mysqlAdminGetUserCoins(): Promise<Record<string, number> | null> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/admin/user-coins", {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.ok || !data.balances || typeof data.balances !== "object") return null;
    return data.balances as Record<string, number>;
  } catch {
    return null;
  }
}

export interface MysqlAdminAwardCoinsResult {
  ok: boolean;
  mode?: "user_wallet" | "pending_tiktok_handle";
  targetUserId?: string | null;
  displayName?: string;
  tiktokHandle?: string;
  previousCoins?: number;
  newCoins?: number;
  awardedAmount?: number;
  updatedAt?: number;
  cosmetics?: Record<string, unknown> | null;
  error?: string;
}

export async function mysqlAdminAwardCoins(payload: {
  targetUserId?: string;
  tiktokHandle?: string;
  displayName?: string;
  amount: number;
  note?: string;
}): Promise<MysqlAdminAwardCoinsResult> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) {
    return {
      ok: false,
      error: "Please sign in with the verified Firebase Admin Google account (Phreakfrog@gmail.com) first.",
    };
  }
  try {
    const res = await fetch("/api/db/admin/award-coins", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          typeof data?.error === "string"
            ? data.error
            : `Could not award coins (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      mode: data.mode,
      targetUserId: typeof data.targetUserId === "string" ? data.targetUserId : null,
      displayName: typeof data.displayName === "string" ? data.displayName : undefined,
      tiktokHandle: typeof data.tiktokHandle === "string" ? data.tiktokHandle : undefined,
      previousCoins: typeof data.previousCoins === "number" ? data.previousCoins : undefined,
      newCoins: typeof data.newCoins === "number" ? data.newCoins : undefined,
      awardedAmount: typeof data.awardedAmount === "number" ? data.awardedAmount : payload.amount,
      updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : undefined,
      cosmetics:
        data.cosmetics && typeof data.cosmetics === "object" && !Array.isArray(data.cosmetics)
          ? (data.cosmetics as Record<string, unknown>)
          : null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error while awarding coins.",
    };
  }
}

export interface MysqlAdminUserCosmetics {
  coins: number;
  unlockedCosmetics: string[];
  loadout: MysqlShortFuseLoadout;
  updatedAt: number;
}

export async function mysqlAdminGetUserCosmetics(): Promise<
  Record<string, MysqlAdminUserCosmetics> | null
> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/admin/user-cosmetics", {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.ok || !data.cosmeticsByUid || typeof data.cosmeticsByUid !== "object") {
      return null;
    }
    return data.cosmeticsByUid as Record<string, MysqlAdminUserCosmetics>;
  } catch {
    return null;
  }
}

export interface MysqlAdminManageCosmeticsResult {
  ok: boolean;
  mode?: "user_account" | "tiktok_handle_profile";
  targetUserId?: string;
  displayName?: string;
  tiktokHandle?: string;
  loadout?: MysqlShortFuseLoadout;
  cosmetics?: MysqlAdminUserCosmetics | null;
  updatedAt?: number;
  error?: string;
}

export async function mysqlAdminManageCosmetics(payload: {
  targetUserId?: string;
  tiktokHandle?: string;
  displayName?: string;
  grantKeys?: string[];
  grantAll?: boolean;
  equipLoadout?: Partial<MysqlShortFuseLoadout>;
}): Promise<MysqlAdminManageCosmeticsResult> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) {
    return {
      ok: false,
      error: "Please sign in with the verified Firebase Admin Google account (Phreakfrog@gmail.com) first.",
    };
  }
  try {
    const res = await fetch("/api/db/admin/manage-cosmetics", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          typeof data?.error === "string"
            ? data.error
            : `Could not update avatar items (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      mode: data.mode,
      targetUserId: typeof data.targetUserId === "string" ? data.targetUserId : undefined,
      displayName: typeof data.displayName === "string" ? data.displayName : undefined,
      tiktokHandle: typeof data.tiktokHandle === "string" ? data.tiktokHandle : undefined,
      loadout: data.loadout && typeof data.loadout === "object" ? data.loadout : undefined,
      cosmetics:
        data.cosmetics && typeof data.cosmetics === "object"
          ? (data.cosmetics as MysqlAdminUserCosmetics)
          : null,
      updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error while updating avatar items.",
    };
  }
}

export interface MysqlInteractiveAllTimeRecord {
  key: string;
  name: string;
  avatarUrl?: string;
  wins: number;
  points: number;
  bestScore: number;
  roundsScored: number;
  lastActiveAt: number;
}

let allTimeFetchBackoffUntil = 0;
let allTimeFetchBackoffMs = 0;

export async function mysqlGetInteractiveAllTime(
  gameId?: string,
): Promise<Record<string, Record<string, MysqlInteractiveAllTimeRecord>> | null> {
  if (Date.now() < allTimeFetchBackoffUntil) return null;
  try {
    const url = gameId
      ? `/api/db/interactive-all-time?gameId=${encodeURIComponent(gameId)}`
      : "/api/db/interactive-all-time";
    const res = await fetch(url, { cache: "no-store" });
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("application/json")) {
      if (res.status === 403 || res.status === 429 || !ct.includes("application/json")) {
        allTimeFetchBackoffMs = allTimeFetchBackoffMs
          ? Math.min(300_000, allTimeFetchBackoffMs * 2)
          : 60_000;
        allTimeFetchBackoffUntil = Date.now() + allTimeFetchBackoffMs;
      }
      return null;
    }
    allTimeFetchBackoffMs = 0;
    allTimeFetchBackoffUntil = 0;
    const data = await res.json();
    return data?.games && typeof data.games === "object" ? data.games : {};
  } catch {
    return null;
  }
}

export async function mysqlRecordInteractiveAllTime(payload: {
  gameId: string;
  entries: Array<{
    playerName: string;
    pointsEarned?: number;
    winsEarned?: number;
    avatarUrl?: string;
  }>;
}): Promise<boolean> {
  try {
    const res = await fetch("/api/db/interactive-all-time/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function mysqlResetInteractiveAllTime(gameId: string): Promise<boolean> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return false;
  try {
    const res = await fetch("/api/db/interactive-all-time/reset", {
      method: "POST",
      headers,
      body: JSON.stringify({ gameId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function mysqlCreditInteractiveViewer(payload: {
  tiktokHandle: string;
  gameId: string;
  pointsEarned: number;
  fuseCoinsEarned?: number;
  displayName?: string;
  avatarUrl?: string;
  note?: string;
}): Promise<{
  ok: boolean;
  totalPoints?: number;
  earnedFuseCoins?: number;
  unclaimedFuseCoins?: number;
}> {
  try {
    const res = await fetch("/api/db/interactive/credit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false };
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(data?.ok),
      totalPoints: typeof data?.totalPoints === "number" ? data.totalPoints : undefined,
      earnedFuseCoins: typeof data?.earnedFuseCoins === "number" ? data.earnedFuseCoins : undefined,
      unclaimedFuseCoins:
        typeof data?.unclaimedFuseCoins === "number" ? data.unclaimedFuseCoins : undefined,
    };
  } catch {
    return { ok: false };
  }
}

export interface MysqlViewerWalletSnapshot {
  linkedTikTokHandle: string;
  totalPoints: number;
  earnedFuseCoins: number;
  claimedFuseCoins: number;
  unclaimedFuseCoins: number;
  claimedCoins?: number;
  games: Record<
    string,
    {
      gameId: string;
      points: number;
      roundsScored: number;
      bestSingleScore: number;
      lastPlayedAt: number;
    }
  >;
  recentEvents: Array<{
    gameId: string;
    points: number;
    coins?: number;
    timestamp: number;
    note?: string;
  }>;
  cosmetics?: Record<string, unknown> | null;
}

export async function mysqlGetMyWallet(): Promise<MysqlViewerWalletSnapshot | null> {
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/me/wallet", {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    return {
      linkedTikTokHandle: String(data.linkedTikTokHandle || ""),
      totalPoints: Number(data.totalPoints) || 0,
      earnedFuseCoins: Number(data.earnedFuseCoins) || 0,
      claimedFuseCoins: Number(data.claimedFuseCoins) || 0,
      unclaimedFuseCoins: Number(data.unclaimedFuseCoins) || 0,
      games: data.games && typeof data.games === "object" ? data.games : {},
      recentEvents: Array.isArray(data.recentEvents) ? data.recentEvents : [],
    };
  } catch {
    return null;
  }
}

let walletClaimBackoffUntil = 0;
let walletClaimBackoffMs = 0;

export async function mysqlClaimMyWallet(): Promise<MysqlViewerWalletSnapshot | null> {
  if (Date.now() < walletClaimBackoffUntil) return null;
  const headers = await getFirebaseAuthHeaders();
  if (!headers) return null;
  try {
    const res = await fetch("/api/db/me/wallet/claim", {
      method: "POST",
      headers,
      body: JSON.stringify({}),
    });
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.includes("application/json")) {
      if (
        res.status === 403 ||
        res.status === 429 ||
        res.status >= 500 ||
        !contentType.includes("application/json")
      ) {
        walletClaimBackoffMs =
          walletClaimBackoffMs > 0
            ? Math.min(600_000, walletClaimBackoffMs * 2)
            : 120_000;
        walletClaimBackoffUntil = Date.now() + walletClaimBackoffMs;
      }
      return null;
    }
    const data = await res.json();
    if (!data?.ok) return null;
    walletClaimBackoffMs = 0;
    walletClaimBackoffUntil = 0;
    return {
      linkedTikTokHandle: String(data.linkedTikTokHandle || ""),
      totalPoints: Number(data.totalPoints) || 0,
      earnedFuseCoins: Number(data.earnedFuseCoins) || 0,
      claimedFuseCoins: Number(data.earnedFuseCoins) || 0,
      unclaimedFuseCoins: 0,
      claimedCoins: Number(data.claimedCoins) || 0,
      games: data.games && typeof data.games === "object" ? data.games : {},
      recentEvents: Array.isArray(data.recentEvents) ? data.recentEvents : [],
      cosmetics:
        data.cosmetics && typeof data.cosmetics === "object" && !Array.isArray(data.cosmetics)
          ? (data.cosmetics as Record<string, unknown>)
          : null,
    };
  } catch {
    return null;
  }
}

// Kick off background DB mode check on client boot
if (typeof window !== "undefined") {
  void fetchDatabaseBackendStatus();
}
