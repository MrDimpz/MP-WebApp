import * as tiktokLiveConnector from "tiktok-live-connector";
import type { TikTokLiveConnection as TikTokLiveConnectionInstance } from "tiktok-live-connector";

const tlc = tiktokLiveConnector as unknown as Record<string, any>;
const TikTokLiveConnectionCtor = (tlc.TikTokLiveConnection ??
  tlc.WebcastPushConnection) as typeof import("tiktok-live-connector").TikTokLiveConnection;
const WebcastEvent = (tlc.WebcastEvent ?? {
  CHAT: "chat",
  LIKE: "like",
  GIFT: "gift",
  MEMBER: "member",
  SOCIAL: "social",
  UNAUTHORIZED_MEMBER: "unauthorizedMember",
  ROOM_USER: "roomUser",
  STREAM_END: "streamEnd",
}) as typeof import("tiktok-live-connector").WebcastEvent;
const ControlEvent = (tlc.ControlEvent ?? {
  DISCONNECTED: "disconnected",
  ERROR: "error",
}) as typeof import("tiktok-live-connector").ControlEvent;
const SignConfig = tlc.SignConfig as Record<string, any> | undefined;
const CookieSessionBundleCtor =
  typeof tlc.CookieSessionBundle === "function" ? tlc.CookieSessionBundle : null;
const SignatureRateLimitErrorCtor =
  typeof tlc.SignatureRateLimitError === "function" ? tlc.SignatureRateLimitError : null;
const UserOfflineErrorCtor =
  typeof tlc.UserOfflineError === "function" ? tlc.UserOfflineError : null;

export type TikTokErrorKind =
  | "none"
  | "rate_limited"
  | "offline"
  | "sign_error"
  | "connect_error";

export interface TikTokSignConfigInfo {
  apiKey: string | undefined;
  apiKeyConfigured: boolean;
  signServerUrl: string;
  sessionConfigured: boolean;
}

export interface NormalizedTikTokChat {
  id: string;
  userId: string;
  uniqueId: string;
  username: string;
  nickname: string;
  comment: string;
  text: string;
  avatar: string;
  profilePictureUrl: string;
  timestamp: number;
}

export interface NormalizedTikTokLike {
  userId: string;
  uniqueId: string;
  username: string;
  nickname: string;
  profilePictureUrl: string;
  avatar: string;
  likeCount: number;
  totalLikeCount: number;
  timestamp: number;
}

export interface NormalizedTikTokGift {
  userId: string;
  uniqueId: string;
  username: string;
  nickname: string;
  giftName: string;
  giftId: number;
  repeatCount: number;
  diamondCount: number;
  repeatEnd: boolean;
  profilePictureUrl: string;
  avatar: string;
  timestamp: number;
}

export interface NormalizedTikTokMember {
  id: string;
  userId: string;
  uniqueId: string;
  nickname: string;
  avatar: string;
  isPrivate: boolean;
  isAnonymous?: boolean;
  isModerator?: boolean;
  isSubscriber?: boolean;
  isFollower?: boolean;
  rank?: number;
  score?: number;
  source: "ranked" | "joined" | "chat" | "gift" | "like" | "social" | "private";
  joinedAt: number;
  lastSeenAt: number;
  messageCount: number;
}

export interface NormalizedRoomPresence {
  viewerCount: number;
  anonymousCount: number;
  totalViewerCount: number;
  members: NormalizedTikTokMember[];
  updatedAt: number;
}

export interface UpstreamStatusSnapshot {
  username: string;
  directConnected: boolean;
  reconnecting: boolean;
  roomId: string;
  viewerCount: number;
  anonymousCount: number;
  errorKind: TikTokErrorKind;
  rateLimited: boolean;
  rateLimitResetAt?: number;
  notice?: string;
}

export interface UpstreamRoomSubscriber {
  id: string;
  hasActiveListeners: () => boolean;
  onChat: (payload: NormalizedTikTokChat) => void;
  onLike: (payload: NormalizedTikTokLike) => void;
  onGift: (payload: NormalizedTikTokGift) => void;
  onStatus: (snapshot: UpstreamStatusSnapshot) => void;
  onViewerCount?: (viewerCount: number) => void;
  onRoomPresence?: (presence: NormalizedRoomPresence) => void;
  onStreamEnd?: () => void;
}

interface UpstreamRoom {
  key: string; // lowercase username
  displayUsername: string;
  conn: TikTokLiveConnectionInstance | null;
  connectingPromise: Promise<UpstreamStatusSnapshot> | null;
  retryTimer: ReturnType<typeof setTimeout> | null;
  lingerTimer: ReturnType<typeof setTimeout> | null;
  presenceTimer: ReturnType<typeof setTimeout> | null;
  retryCount: number;
  lastAttemptAt: number;
  directConnected: boolean;
  reconnecting: boolean;
  roomId: string;
  viewerCount: number;
  anonymousCount: number;
  totalViewerCount: number;
  adminUserIds: Set<string>;
  members: Map<string, NormalizedTikTokMember>;
  errorKind: TikTokErrorKind;
  rateLimited: boolean;
  rateLimitResetAt: number;
  notice: string;
  subscribers: Map<string, UpstreamRoomSubscriber>;
}

const PASSIVE_LINGER_MS = 20_000;
const FORCE_RECONNECT_MIN_INTERVAL_MS = 4_000;
const MAX_TRACKED_MEMBERS = 400;

function cleanUrl(val: unknown): string {
  if (!val || typeof val !== "string") return "";
  const s = val.trim();
  if (!s || s === "undefined" || s === "null") return "";
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return "";
}

export function extractTikTokProfilePicture(data: any): string {
  if (!data || typeof data !== "object") return "";
  const directPfp = cleanUrl(
    data.profilePictureUrl || data.avatarUrl || data.avatar || data.pfp,
  );
  if (directPfp) return directPfp;

  const user =
    data.user || data.userDetails || data.author || data.sender || data;
  const userPfp = cleanUrl(
    user?.profilePictureUrl || user?.avatarUrl || user?.avatar || user?.pfp,
  );
  if (userPfp) return userPfp;

  const candidates = [
    user?.profilePicture?.urls?.[0],
    user?.profilePicture?.urlList?.[0],
    user?.profilePicture?.mUrls?.[0],
    user?.profile_picture?.urls?.[0],
    user?.profile_picture?.url_list?.[0],
    user?.avatarThumb?.urls?.[0],
    user?.avatarThumb?.urlList?.[0],
    user?.avatarThumb?.mUrls?.[0],
    user?.avatarMedium?.urls?.[0],
    user?.avatarMedium?.urlList?.[0],
    user?.avatarLarge?.urls?.[0],
    user?.avatarLarge?.urlList?.[0],
    user?.profilePictureUrlList?.[0],
  ];
  for (const url of candidates) {
    const cleaned = cleanUrl(url);
    if (cleaned) return cleaned;
  }
  return "";
}

export function resolveTikTokSignConfig(): TikTokSignConfigInfo {
  const apiKey =
    (
      process.env.SIGN_API_KEY ||
      process.env.EULER_API_KEY ||
      process.env.EULERSTREAM_API_KEY ||
      process.env.TIKTOK_SIGN_API_KEY ||
      ""
    ).trim() || undefined;

  const signServerUrl =
    (
      process.env.SIGN_API_URL ||
      process.env.EULER_API_URL ||
      process.env.TIKTOK_SIGN_SERVER_URL ||
      SignConfig?.basePath ||
      "https://api.eulerstream.com"
    ).trim();

  if (SignConfig && apiKey && SignConfig.apiKey !== apiKey) {
    SignConfig.apiKey = apiKey;
    SignConfig.cachedInstance = undefined;
  }
  if (SignConfig && signServerUrl && SignConfig.basePath !== signServerUrl) {
    SignConfig.basePath = signServerUrl;
    SignConfig.cachedInstance = undefined;
  }

  const sessionConfigured = Boolean(
    process.env.TIKTOK_SESSION_ID && process.env.TIKTOK_TT_TARGET_IDC,
  );

  return {
    apiKey,
    apiKeyConfigured: Boolean(apiKey),
    signServerUrl,
    sessionConfigured,
  };
}

export function createConfiguredTikTokConnection(
  cleanUsername: string,
): TikTokLiveConnectionInstance {
  const cfg = resolveTikTokSignConfig();
  const options: Record<string, unknown> = {
    processInitialData: false,
    enableExtendedGiftInfo: false,
    fetchRoomInfoOnConnect: true,
  };
  if (cfg.apiKey) {
    options.signApiKey = cfg.apiKey;
  }
  if (cfg.sessionConfigured) {
    const sessionId = String(process.env.TIKTOK_SESSION_ID).trim();
    const ttTargetIdc = String(process.env.TIKTOK_TT_TARGET_IDC).trim();
    const cookieBundle = CookieSessionBundleCtor
      ? new CookieSessionBundleCtor({ sessionId, ttTargetIdc })
      : { value: { sessionId, ttTargetIdc } };
    options.session = { cookie: cookieBundle };
  }
  return new TikTokLiveConnectionCtor(cleanUsername, options as any);
}

const FALLBACK_USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
];

function extractRoomIdFromHtml(html: string): { roomId: string | null; confirmedOffline: boolean } {
  if (!html) return { roomId: null, confirmedOffline: false };

  // 1. Classic SIGI_STATE script block
  const sigiMatch = html.match(/<script id="SIGI_STATE" type="application\/json">(.*?)<\/script>/);
  if (sigiMatch?.[1]) {
    try {
      const parsed = JSON.parse(sigiMatch[1]);
      const liveRoom = parsed?.LiveRoom?.liveRoomUserInfo;
      const status = liveRoom?.liveRoom?.status;
      const roomId = liveRoom?.user?.roomId ? String(liveRoom.user.roomId).trim() : "";
      if (status === 4) {
        return { roomId: null, confirmedOffline: true };
      }
      if (/^\d{10,}$/.test(roomId)) {
        return { roomId, confirmedOffline: false };
      }
    } catch {
      // fall through to regex extraction
    }
  }

  // 2. __UNIVERSAL_DATA_FOR_REHYDRATION__ or inline JSON roomId pattern
  const roomIdMatch =
    html.match(/"roomId"\s*:\s*"(\d{10,})"/) ||
    html.match(/"room_id"\s*:\s*"(\d{10,})"/) ||
    html.match(/room_id=(\d{10,})/);
  if (roomIdMatch?.[1]) {
    return { roomId: roomIdMatch[1], confirmedOffline: false };
  }

  return { roomId: null, confirmedOffline: false };
}

async function fetchTikTokRoomIdFallback(
  cleanUsername: string,
): Promise<{ roomId: string | null; confirmedOffline: boolean }> {
  const ua =
    FALLBACK_USER_AGENTS[Math.floor(Math.random() * FALLBACK_USER_AGENTS.length)];
  const baseHeaders: Record<string, string> = {
    "User-Agent": ua,
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    Referer: `https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}/live`,
  };

  // Source A: TikTok Web API live room endpoint
  try {
    const apiUrl = `https://www.tiktok.com/api-live/user/room/?aid=1988&sourceType=54&uniqueId=${encodeURIComponent(cleanUsername)}`;
    const res = await fetch(apiUrl, {
      headers: baseHeaders,
      signal: AbortSignal.timeout(7_000),
    });
    if (res.ok) {
      const json = (await res.json()) as any;
      const status = json?.data?.liveRoom?.status;
      const roomId = json?.data?.user?.roomId ? String(json.data.user.roomId).trim() : "";
      if (status === 4) {
        return { roomId: null, confirmedOffline: true };
      }
      if (/^\d{10,}$/.test(roomId)) {
        return { roomId, confirmedOffline: false };
      }
      if (json?.statusCode === 0 && json?.data?.user && !roomId) {
        return { roomId: null, confirmedOffline: true };
      }
    }
  } catch {
    // Fall through to HTML scrape
  }

  // Source B: TikTok Live page HTML
  try {
    const htmlUrl = `https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}/live`;
    const res = await fetch(htmlUrl, {
      headers: {
        ...baseHeaders,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const html = await res.text();
      return extractRoomIdFromHtml(html);
    }
  } catch {
    // Ignore fallback errors
  }

  return { roomId: null, confirmedOffline: false };
}

function collectAllErrorMessages(err: unknown): string {
  const parts: string[] = [];
  const visited = new Set<unknown>();
  const visit = (node: any, depth: number) => {
    if (!node || depth > 4 || visited.has(node)) return;
    visited.add(node);
    if (typeof node === "string") {
      parts.push(node);
      return;
    }
    if (typeof node.message === "string" && node.message) {
      parts.push(node.message);
    }
    if (typeof node.info === "string" && node.info) {
      parts.push(node.info);
    }
    if (node.cause) visit(node.cause, depth + 1);
    if (node.exception) visit(node.exception, depth + 1);
    if (Array.isArray(node.requestErrs)) {
      for (const inner of node.requestErrs) visit(inner, depth + 1);
    }
  };
  visit(err, 0);
  return parts.join(" | ");
}

function isTransientRoomIdFailure(err: unknown): boolean {
  const combined = collectAllErrorMessages(err).toLowerCase();
  return (
    combined.includes("failed to retrieve room id") ||
    combined.includes("failed to extract the sigi_state") ||
    combined.includes("failed to extract room id") ||
    combined.includes("failed to parse sigi_state")
  );
}

export function classifyTikTokConnectError(
  err: unknown,
  cleanUsername: string,
): {
  kind: TikTokErrorKind;
  rateLimited: boolean;
  retryAfterMs: number;
  friendlyMessage: string;
  rawMessage: string;
} {
  const cfg = resolveTikTokSignConfig();
  const rawMessage =
    err instanceof Error ? err.message : String(err || "Unknown error");
  const combined = collectAllErrorMessages(err) || rawMessage;
  const lower = combined.toLowerCase();

  const isRateLimited =
    (SignatureRateLimitErrorCtor && err instanceof SignatureRateLimitErrorCtor) ||
    lower.includes("rate limit") ||
    lower.includes("rate_limit") ||
    lower.includes("too many connections") ||
    lower.includes("status 429") ||
    lower.includes("429");

  if (isRateLimited) {
    let retryAfterMs = cfg.apiKeyConfigured ? 120_000 : 10 * 60 * 1000;
    const anyErr = err as any;
    const resetSec = Number(anyErr?.retryAfter);
    if (Number.isFinite(resetSec) && resetSec > 0) {
      // Clamp between 60s and 15m so recovery happens cleanly without hammering
      retryAfterMs = Math.min(15 * 60 * 1000, Math.max(60_000, resetSec * 1000));
    }

    const friendlyMessage = cfg.apiKeyConfigured
      ? "TikTok sign server rate limit reached — retrying automatically after cooldown. TikFinity / BetterTok webhooks remain active."
      : "Direct TikTok LIVE is rate-limited on this server IP (EulerStream free quota). Add a free SIGN_API_KEY from eulerstream.com to your server environment variables, or use TikFinity / BetterTok webhooks.";

    return {
      kind: "rate_limited",
      rateLimited: true,
      retryAfterMs,
      friendlyMessage,
      rawMessage,
    };
  }

  const isOffline =
    (UserOfflineErrorCtor && err instanceof UserOfflineErrorCtor) ||
    lower.includes("isn't online") ||
    lower.includes("is not online") ||
    lower.includes("user offline") ||
    lower.includes("offline") ||
    lower.includes("failed to extract room id from api") ||
    (lower.includes("room_id") && lower.includes("not live"));

  if (isOffline) {
    return {
      kind: "offline",
      rateLimited: false,
      retryAfterMs: 45_000,
      friendlyMessage: `@${cleanUsername} is not currently live on TikTok — listening in relay mode and checking again automatically.`,
      rawMessage,
    };
  }

  const isRoomIdLookupError = isTransientRoomIdFailure(err);
  if (isRoomIdLookupError) {
    return {
      kind: "connect_error",
      rateLimited: false,
      retryAfterMs: 15_000,
      friendlyMessage: `Could not resolve live room for @${cleanUsername} (user may be offline or TikTok temporarily blocked the lookup) — retrying automatically.`,
      rawMessage,
    };
  }

  const isSignError =
    lower.includes("sign") ||
    lower.includes("euler") ||
    lower.includes("permission") ||
    lower.includes("401") ||
    lower.includes("402") ||
    lower.includes("403");

  if (isSignError) {
    const friendlyMessage = cfg.apiKeyConfigured
      ? "TikTok sign server rejected the request — verify your SIGN_API_KEY or use TikFinity / BetterTok webhooks."
      : "TikTok sign server blocked this server IP — add a free SIGN_API_KEY from eulerstream.com in your server environment variables, or use TikFinity / BetterTok webhooks.";
    return {
      kind: "sign_error",
      rateLimited: false,
      retryAfterMs: 120_000,
      friendlyMessage,
      rawMessage,
    };
  }

  return {
    kind: "connect_error",
    rateLimited: false,
    retryAfterMs: 30_000,
    friendlyMessage: `Direct TikTok connection unavailable for @${cleanUsername} — webhook relay active (${rawMessage.split("\n")[0].slice(0, 140)}).`,
    rawMessage,
  };
}

class SharedTikTokLivePool {
  private readonly rooms = new Map<string, UpstreamRoom>();
  private globalRateLimitUntil = 0;
  private globalLastRateLimitMessage = "";
  private totalDirectConnects = 0;
  private totalRateLimitHits = 0;
  private avatarObserver: ((uniqueId: string, profilePictureUrl: string) => void) | null = null;

  constructor() {
    resolveTikTokSignConfig();
  }

  public setAvatarObserver(
    observer: ((uniqueId: string, profilePictureUrl: string) => void) | null,
  ): void {
    this.avatarObserver = observer;
  }

  private getSnapshot(room: UpstreamRoom): UpstreamStatusSnapshot {
    return {
      username: room.displayUsername,
      directConnected: room.directConnected,
      reconnecting: room.reconnecting,
      roomId: room.roomId,
      viewerCount: room.viewerCount,
      anonymousCount: room.anonymousCount,
      errorKind: room.errorKind,
      rateLimited: room.rateLimited,
      rateLimitResetAt: room.rateLimitResetAt || undefined,
      notice: room.notice || undefined,
    };
  }

  private buildPresenceSnapshot(room: UpstreamRoom): NormalizedRoomPresence {
    const sorted = Array.from(room.members.values()).sort((a, b) => {
      const aRanked = typeof a.rank === "number" && a.rank > 0;
      const bRanked = typeof b.rank === "number" && b.rank > 0;
      if (aRanked && bRanked) return (a.rank as number) - (b.rank as number);
      if (aRanked) return -1;
      if (bRanked) return 1;
      return b.lastSeenAt - a.lastSeenAt;
    });
    return {
      viewerCount: room.viewerCount,
      anonymousCount: room.anonymousCount,
      totalViewerCount: room.totalViewerCount,
      members: sorted.slice(0, 250),
      updatedAt: Date.now(),
    };
  }

  private emitRoomPresenceNow(room: UpstreamRoom) {
    if (room.presenceTimer) {
      clearTimeout(room.presenceTimer);
      room.presenceTimer = null;
    }
    const presence = this.buildPresenceSnapshot(room);
    for (const sub of room.subscribers.values()) {
      try {
        sub.onRoomPresence?.(presence);
      } catch {
        // ignore subscriber errors
      }
    }
  }

  private scheduleRoomPresenceEmit(room: UpstreamRoom) {
    if (room.presenceTimer) return;
    room.presenceTimer = setTimeout(() => {
      room.presenceTimer = null;
      this.emitRoomPresenceNow(room);
    }, 350);
    room.presenceTimer.unref?.();
  }

  private upsertRoomMember(
    room: UpstreamRoom,
    rawUser: any,
    opts: {
      source: NormalizedTikTokMember["source"];
      rank?: number;
      score?: number;
      incrementMessageCount?: boolean;
      isPrivate?: boolean;
      isAnonymous?: boolean;
      fallbackNickname?: string;
      fallbackUniqueId?: string;
      fallbackAvatar?: string;
    },
  ): void {
    const user = rawUser && typeof rawUser === "object" ? rawUser : {};
    const userIdRaw = String(
      user?.idStr || user?.id_str || user?.id || user?.userId || user?.user_id || "",
    ).trim();
    const userId = userIdRaw && userIdRaw !== "0" ? userIdRaw : "";
    const handleRaw = String(
      user?.displayId ||
        user?.display_id ||
        user?.uniqueId ||
        user?.unique_id ||
        user?.username ||
        opts.fallbackUniqueId ||
        "",
    )
      .trim()
      .replace(/^@+/, "");
    const nicknameRaw = String(
      user?.nickname || user?.displayName || user?.display_name || opts.fallbackNickname || handleRaw || "",
    )
      .trim()
      .replace(/^@+/, "");

    if (!userId && !handleRaw && !nicknameRaw) return;

    const key = userId
      ? `uid:${userId}`
      : handleRaw
        ? `handle:${handleRaw.toLowerCase()}`
        : `anon:${nicknameRaw.toLowerCase()}`;

    const now = Date.now();
    const existing = room.members.get(key);
    const snakeThumb = Array.isArray(user?.avatar_thumb?.url_list)
      ? user.avatar_thumb.url_list[0]
      : "";
    const extractedPfp =
      extractTikTokProfilePicture(user) ||
      cleanUrl(snakeThumb) ||
      cleanUrl(opts.fallbackAvatar);

    const isSecret = Number(user?.secret) > 0 || Boolean(user?.secret === true);
    const isEnigma = Boolean(
      user?.enigmaInfo?.isEnigmaMaskOn || user?.enigma_info?.is_enigma_mask_on,
    );
    const isPrivate = Boolean(
      opts.isPrivate ||
        opts.isAnonymous ||
        isSecret ||
        isEnigma ||
        existing?.isPrivate,
    );

    const isModerator = Boolean(
      user?.userAttr?.isAdmin ||
        user?.userAttr?.isSuperAdmin ||
        user?.user_attr?.is_admin ||
        user?.user_attr?.is_super_admin ||
        (userId && room.adminUserIds.has(userId)) ||
        existing?.isModerator,
    );
    const isSubscriber = Boolean(
      user?.isSubscribe ||
        user?.is_subscribe ||
        user?.subscribeInfo?.isSubscribed ||
        user?.subscribe_info?.is_subscribed ||
        existing?.isSubscriber,
    );
    const isFollower = Boolean(
      user?.isFollower ||
        user?.is_follower ||
        Number(user?.followInfo?.followStatus) > 0 ||
        Number(user?.follow_info?.follow_status) > 0 ||
        existing?.isFollower,
    );

    const nextUniqueId =
      (handleRaw && handleRaw.toLowerCase() !== "viewer" ? handleRaw : "") ||
      existing?.uniqueId ||
      handleRaw ||
      (opts.isAnonymous ? "private" : nicknameRaw || "viewer");
    const nextNickname = nicknameRaw || existing?.nickname || nextUniqueId || "Viewer";

    const merged: NormalizedTikTokMember = {
      id: key,
      userId: userId || existing?.userId || nextUniqueId,
      uniqueId: nextUniqueId,
      nickname: nextNickname,
      avatar: extractedPfp || existing?.avatar || "",
      isPrivate,
      isAnonymous: Boolean(opts.isAnonymous || existing?.isAnonymous),
      isModerator,
      isSubscriber,
      isFollower,
      rank: typeof opts.rank === "number" ? opts.rank : existing?.rank,
      score: typeof opts.score === "number" ? opts.score : existing?.score,
      source: opts.source === "ranked" ? "ranked" : opts.source || existing?.source || "joined",
      joinedAt: existing?.joinedAt || now,
      lastSeenAt: now,
      messageCount: (existing?.messageCount || 0) + (opts.incrementMessageCount ? 1 : 0),
    };

    room.members.set(key, merged);

    // Keep bounded roster size by pruning oldest non-ranked members
    if (room.members.size > MAX_TRACKED_MEMBERS) {
      const candidates = Array.from(room.members.entries())
        .filter(([, m]) => !(typeof m.rank === "number" && m.rank > 0))
        .sort((a, b) => a[1].lastSeenAt - b[1].lastSeenAt);
      const excess = room.members.size - MAX_TRACKED_MEMBERS;
      for (let i = 0; i < Math.min(excess, candidates.length); i += 1) {
        room.members.delete(candidates[i][0]);
      }
    }
  }

  private notifySubscribers(room: UpstreamRoom) {
    const snap = this.getSnapshot(room);
    for (const sub of room.subscribers.values()) {
      try {
        sub.onStatus(snap);
      } catch {
        // ignore subscriber errors
      }
    }
  }

  private hasAnyActiveListener(room: UpstreamRoom): boolean {
    if (room.subscribers.size === 0) return false;
    for (const sub of room.subscribers.values()) {
      try {
        if (sub.hasActiveListeners()) return true;
      } catch {
        // ignore
      }
    }
    return false;
  }

  private clearRoomTimers(room: UpstreamRoom) {
    if (room.retryTimer) {
      clearTimeout(room.retryTimer);
      room.retryTimer = null;
    }
    if (room.lingerTimer) {
      clearTimeout(room.lingerTimer);
      room.lingerTimer = null;
    }
    if (room.presenceTimer) {
      clearTimeout(room.presenceTimer);
      room.presenceTimer = null;
    }
  }

  private closeRoomConnection(room: UpstreamRoom) {
    if (room.retryTimer) {
      clearTimeout(room.retryTimer);
      room.retryTimer = null;
    }
    if (room.presenceTimer) {
      clearTimeout(room.presenceTimer);
      room.presenceTimer = null;
    }
    if (room.conn) {
      const old = room.conn;
      room.conn = null;
      try {
        old.removeAllListeners?.();
      } catch {
        // ignore listener cleanup errors
      }
      try {
        old.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }
    room.directConnected = false;
  }

  private attachListeners(room: UpstreamRoom, activeConn: TikTokLiveConnectionInstance) {
    activeConn.on(WebcastEvent.CHAT, (data: any) => {
      if (room.conn !== activeConn) return;
      const userObj =
        data?.user || data?.userDetails || data?.author || data?.sender || {};
      const nicknameRaw = String(
        userObj?.nickname || data?.nickname || data?.displayName || "",
      )
        .trim()
        .replace(/^@+/, "");
      const idRaw = String(
        userObj?.uniqueId ||
          userObj?.displayId ||
          userObj?.username ||
          userObj?.userId ||
          userObj?.id ||
          data?.uniqueId ||
          data?.username ||
          data?.userId ||
          "",
      )
        .trim()
        .replace(/^@+/, "");
      const uniqueId =
        idRaw && idRaw.toLowerCase() !== "viewer"
          ? idRaw
          : nicknameRaw && nicknameRaw.toLowerCase() !== "viewer"
            ? nicknameRaw
            : idRaw || "viewer";
      const nickname = nicknameRaw || uniqueId || "Viewer";
      const comment = String(data?.comment || data?.content || "").trim();
      if (!comment) return;

      const extractedPfp = extractTikTokProfilePicture(data);
      if (extractedPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
        try {
          this.avatarObserver?.(uniqueId, extractedPfp);
        } catch {
          // ignore observer errors
        }
      }
      const profilePictureUrl =
        extractedPfp ||
        `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;

      const chatPayload: NormalizedTikTokChat = {
        id:
          data?.msgId ||
          `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        comment,
        text: comment,
        avatar: profilePictureUrl,
        profilePictureUrl,
        timestamp: Date.now(),
      };

      this.upsertRoomMember(room, userObj, {
        source: "chat",
        incrementMessageCount: true,
        fallbackUniqueId: uniqueId,
        fallbackNickname: nickname,
        fallbackAvatar: extractedPfp,
      });
      this.scheduleRoomPresenceEmit(room);

      for (const sub of room.subscribers.values()) {
        try {
          sub.onChat(chatPayload);
        } catch {
          // ignore
        }
      }
    });

    activeConn.on(WebcastEvent.LIKE, (data: any) => {
      if (room.conn !== activeConn) return;
      const uniqueId = String(
        data?.user?.displayId || data?.user?.uniqueId || data?.uniqueId || "viewer",
      )
        .trim()
        .replace(/^@+/, "");
      const nickname = String(
        data?.user?.nickname || data?.nickname || uniqueId || "Viewer",
      )
        .trim()
        .replace(/^@+/, "");
      const extractedPfp = extractTikTokProfilePicture(data);
      if (extractedPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
        try {
          this.avatarObserver?.(uniqueId, extractedPfp);
        } catch {
          // ignore observer errors
        }
      }
      const profilePictureUrl =
        extractedPfp ||
        `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
      const likeCount = Number(data?.likeCount) || 1;
      const totalLikeCount = Number(data?.totalLikeCount) || likeCount;

      const likePayload: NormalizedTikTokLike = {
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        profilePictureUrl,
        avatar: profilePictureUrl,
        likeCount,
        totalLikeCount,
        timestamp: Date.now(),
      };

      this.upsertRoomMember(room, data?.user || data, {
        source: "like",
        fallbackUniqueId: uniqueId,
        fallbackNickname: nickname,
        fallbackAvatar: extractedPfp,
      });
      this.scheduleRoomPresenceEmit(room);

      for (const sub of room.subscribers.values()) {
        try {
          sub.onLike(likePayload);
        } catch {
          // ignore
        }
      }
    });

    activeConn.on(WebcastEvent.GIFT, (data: any) => {
      if (room.conn !== activeConn) return;
      if (data?.giftType === 1 && !data?.repeatEnd) return;
      const uniqueId = String(
        data?.user?.displayId || data?.user?.uniqueId || data?.uniqueId || "viewer",
      )
        .trim()
        .replace(/^@+/, "");
      const nickname = String(
        data?.user?.nickname || data?.nickname || uniqueId || "Viewer",
      )
        .trim()
        .replace(/^@+/, "");
      const extractedPfp = extractTikTokProfilePicture(data);
      if (extractedPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
        try {
          this.avatarObserver?.(uniqueId, extractedPfp);
        } catch {
          // ignore observer errors
        }
      }
      const profilePictureUrl =
        extractedPfp ||
        `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
      const repeatCount = Number(data?.repeatCount) || 1;
      const diamondCount = Number(data?.diamondCount) || 1;

      const giftPayload: NormalizedTikTokGift = {
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        giftName: String(data?.giftName || data?.gift?.name || "Gift"),
        giftId: data?.giftId || 0,
        repeatCount,
        diamondCount: diamondCount * repeatCount,
        repeatEnd: true,
        profilePictureUrl,
        avatar: profilePictureUrl,
        timestamp: Date.now(),
      };

      this.upsertRoomMember(room, data?.user || data, {
        source: "gift",
        fallbackUniqueId: uniqueId,
        fallbackNickname: nickname,
        fallbackAvatar: extractedPfp,
      });
      this.scheduleRoomPresenceEmit(room);

      for (const sub of room.subscribers.values()) {
        try {
          sub.onGift(giftPayload);
        } catch {
          // ignore
        }
      }
    });

    activeConn.on(WebcastEvent.MEMBER, (data: any) => {
      if (room.conn !== activeConn) return;
      const memberCount = Number(data?.memberCount);
      if (Number.isFinite(memberCount) && memberCount > 0) {
        room.viewerCount = memberCount;
      }
      if (data?.user) {
        this.upsertRoomMember(room, data.user, {
          source: "joined",
        });
      }
      this.scheduleRoomPresenceEmit(room);
    });

    if (WebcastEvent.UNAUTHORIZED_MEMBER) {
      activeConn.on(WebcastEvent.UNAUTHORIZED_MEMBER, (data: any) => {
        if (room.conn !== activeConn) return;
        const nick = String(data?.nickName || "").trim() || "Private Viewer";
        this.upsertRoomMember(room, {}, {
          source: "private",
          isPrivate: true,
          isAnonymous: true,
          fallbackUniqueId: `private_${nick.toLowerCase().replace(/[^a-z0-9_]+/g, "") || "guest"}`,
          fallbackNickname: nick,
        });
        this.scheduleRoomPresenceEmit(room);
      });
    }

    if (WebcastEvent.SOCIAL) {
      activeConn.on(WebcastEvent.SOCIAL, (data: any) => {
        if (room.conn !== activeConn) return;
        if (data?.user) {
          this.upsertRoomMember(room, data.user, {
            source: "social",
          });
          this.scheduleRoomPresenceEmit(room);
        }
      });
    }

    activeConn.on(WebcastEvent.ROOM_USER, (data: any) => {
      if (room.conn !== activeConn) return;
      const parsedViewers = Number(data?.viewerCount ?? data?.total);
      if (Number.isFinite(parsedViewers) && parsedViewers >= 0) {
        room.viewerCount = parsedViewers;
        for (const sub of room.subscribers.values()) {
          try {
            sub.onViewerCount?.(room.viewerCount);
          } catch {
            // ignore
          }
        }
      }
      const parsedAnon = Number(data?.anonymous);
      if (Number.isFinite(parsedAnon) && parsedAnon >= 0) {
        room.anonymousCount = parsedAnon;
      }
      const parsedTotalUser = Number(data?.totalUser);
      if (Number.isFinite(parsedTotalUser) && parsedTotalUser >= 0) {
        room.totalViewerCount = parsedTotalUser;
      }

      const rawRanks = Array.isArray(data?.ranks)
        ? data.ranks
        : Array.isArray(data?.ranksList)
          ? data.ranksList
          : [];
      const rawSeats = Array.isArray(data?.seats) ? data.seats : [];

      if (rawRanks.length > 0 || rawSeats.length > 0) {
        for (const m of room.members.values()) {
          if (m.rank !== undefined) {
            m.rank = undefined;
          }
        }
        for (let idx = 0; idx < rawRanks.length; idx += 1) {
          const entry = rawRanks[idx];
          if (!entry?.user) continue;
          const rankNum = Number(entry?.rank) || idx + 1;
          const scoreNum = Number(entry?.score) || 0;
          this.upsertRoomMember(room, entry.user, {
            source: "ranked",
            rank: rankNum,
            score: scoreNum,
          });
        }
        for (const seat of rawSeats) {
          if (!seat?.user) continue;
          this.upsertRoomMember(room, seat.user, {
            source: "ranked",
            score: Number(seat?.score) || undefined,
          });
        }
      }

      this.emitRoomPresenceNow(room);
    });

    activeConn.on(WebcastEvent.STREAM_END, () => {
      if (room.conn !== activeConn) return;
      this.closeRoomConnection(room);
      room.reconnecting = false;
      room.roomId = "LIVE_RELAY";
      room.errorKind = "offline";
      room.notice = `@${room.displayUsername}'s TikTok LIVE stream ended.`;
      for (const sub of room.subscribers.values()) {
        try {
          sub.onStreamEnd?.();
        } catch {
          // ignore
        }
      }
      this.notifySubscribers(room);
    });

    activeConn.on(ControlEvent.DISCONNECTED, () => {
      if (room.conn !== activeConn) return;
      room.conn = null;
      room.directConnected = false;
      room.roomId = "LIVE_RELAY";

      if (room.subscribers.size === 0 || !this.hasAnyActiveListener(room)) {
        room.reconnecting = false;
        this.clearRoomTimers(room);
        if (room.subscribers.size === 0) {
          this.rooms.delete(room.key);
        }
        return;
      }

      room.reconnecting = true;
      room.notice = "TikTok stream hiccup — auto-reconnecting…";
      this.notifySubscribers(room);
      this.scheduleRetry(room, "connect_error", 10_000);
    });

    activeConn.on(ControlEvent.ERROR, (err: any) => {
      console.warn(
        `[TikTokPool] @${room.displayUsername} stream notice:`,
        err?.info || err?.message || err,
      );
    });
  }

  private scheduleLingerCleanup(room: UpstreamRoom) {
    if (room.lingerTimer) {
      clearTimeout(room.lingerTimer);
      room.lingerTimer = null;
    }
    room.lingerTimer = setTimeout(() => {
      room.lingerTimer = null;
      if (room.subscribers.size === 0) {
        this.clearRoomTimers(room);
        this.closeRoomConnection(room);
        this.rooms.delete(room.key);
        console.log(
          `[TikTokPool] Closed idle upstream stream @${room.displayUsername} after grace window`,
        );
      }
    }, PASSIVE_LINGER_MS);
    room.lingerTimer.unref?.();
  }

  private scheduleRetry(
    room: UpstreamRoom,
    kind: TikTokErrorKind,
    baseDelayMs: number,
  ) {
    if (room.retryTimer) {
      clearTimeout(room.retryTimer);
      room.retryTimer = null;
    }
    if (room.subscribers.size === 0 || !this.hasAnyActiveListener(room)) {
      room.reconnecting = false;
      return;
    }

    // Strict retry caps so offline/rate-limited rooms never burn EulerStream daily quota
    const maxRetries =
      kind === "rate_limited" ? 2 : kind === "offline" ? 6 : 5;
    if (room.retryCount >= maxRetries) {
      room.reconnecting = false;
      this.notifySubscribers(room);
      return;
    }

    const backoffMultiplier =
      kind === "rate_limited"
        ? 1
        : Math.min(4, Math.pow(1.8, room.retryCount));
    const delayMs = Math.round(baseDelayMs * backoffMultiplier);
    room.retryCount += 1;

    room.retryTimer = setTimeout(() => {
      room.retryTimer = null;
      if (
        room.subscribers.size === 0 ||
        !this.hasAnyActiveListener(room) ||
        room.directConnected ||
        room.connectingPromise
      ) {
        return;
      }
      void this.attemptDirectConnect(room, false);
    }, delayMs);
    room.retryTimer.unref?.();
  }

  private async attemptDirectConnect(
    room: UpstreamRoom,
    forceReconnect: boolean,
  ): Promise<UpstreamStatusSnapshot> {
    const now = Date.now();

    // Respect global EulerStream rate-limit cooldown unless caller explicitly forced reconnect
    if (!forceReconnect && this.globalRateLimitUntil > now) {
      room.directConnected = false;
      room.reconnecting = false;
      room.roomId = "LIVE_RELAY";
      room.errorKind = "rate_limited";
      room.rateLimited = true;
      room.rateLimitResetAt = this.globalRateLimitUntil;
      room.notice =
        this.globalLastRateLimitMessage ||
        "Direct TikTok LIVE is temporarily rate-limited on this server IP. Add a free SIGN_API_KEY from eulerstream.com, or use TikFinity / BetterTok webhooks.";
      this.notifySubscribers(room);
      return this.getSnapshot(room);
    }

    // Reuse healthy live upstream connection unless forced after cooldown
    const isConnHealthy = Boolean(
      room.conn &&
        (typeof room.conn.isConnected !== "boolean" ||
          room.conn.isConnected === true),
    );
    if (
      isConnHealthy &&
      room.directConnected &&
      (!forceReconnect ||
        now - room.lastAttemptAt < FORCE_RECONNECT_MIN_INTERVAL_MS)
    ) {
      return this.getSnapshot(room);
    }

    // Join in-flight connect attempt instead of spawning duplicate EulerStream requests
    if (
      room.connectingPromise &&
      (!forceReconnect ||
        now - room.lastAttemptAt < FORCE_RECONNECT_MIN_INTERVAL_MS)
    ) {
      return room.connectingPromise;
    }

    if (forceReconnect) {
      this.closeRoomConnection(room);
    }

    room.lastAttemptAt = now;
    room.reconnecting = true;

    const connectTask = (async (): Promise<UpstreamStatusSnapshot> => {
      try {
        let activeConn: TikTokLiveConnectionInstance | null = null;
        let state: any = null;
        let lastErr: unknown = null;
        let fallbackRoomId: string | undefined = undefined;

        // Up to 3 rapid attempts when TikTok intermittently drops Room ID HTML/API lookups
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          if (room.subscribers.size === 0) break;
          const conn = createConfiguredTikTokConnection(room.displayUsername);
          room.conn = conn;
          activeConn = conn;
          try {
            state = fallbackRoomId ? await conn.connect(fallbackRoomId) : await conn.connect();
            lastErr = null;
            break;
          } catch (attemptErr) {
            lastErr = attemptErr;
            try {
              conn.disconnect();
            } catch {
              // ignore
            }
            if (room.conn === conn) {
              room.conn = null;
            }
            activeConn = null;

            const shouldRetryRoomId =
              attempt < 3 &&
              room.subscribers.size > 0 &&
              isTransientRoomIdFailure(attemptErr) &&
              !collectAllErrorMessages(attemptErr).toLowerCase().includes("429");

            if (!shouldRetryRoomId) {
              throw attemptErr;
            }

            // Try direct fallback Room ID resolution before next retry
            const fallback = await fetchTikTokRoomIdFallback(room.displayUsername);
            if (fallback.confirmedOffline) {
              const offlineErr = UserOfflineErrorCtor
                ? new UserOfflineErrorCtor(`@${room.displayUsername} is not online`)
                : new Error(`@${room.displayUsername} is not online`);
              throw offlineErr;
            }
            if (fallback.roomId) {
              fallbackRoomId = fallback.roomId;
            } else {
              await new Promise((resolve) => setTimeout(resolve, attempt * 400));
            }
          }
        }

        if (lastErr) {
          throw lastErr;
        }

        const conn = activeConn;
        if (!conn || room.conn !== conn || room.subscribers.size === 0) {
          if (conn) {
            try {
              conn.disconnect();
            } catch {
              // ignore
            }
          }
          if (room.conn === conn) {
            room.conn = null;
          }
          room.directConnected = false;
          room.reconnecting = false;
          if (room.subscribers.size === 0) {
            this.clearRoomTimers(room);
            this.rooms.delete(room.key);
          }
          return this.getSnapshot(room);
        }

        // Direct connection succeeded — clear any global rate-limit cooldown
        this.globalRateLimitUntil = 0;
        this.totalDirectConnects += 1;

        room.retryCount = 0;
        room.directConnected = true;
        room.reconnecting = false;
        room.errorKind = "none";
        room.rateLimited = false;
        room.rateLimitResetAt = 0;
        room.notice = "";
        room.roomId = state?.roomId
          ? String(state.roomId)
          : `LIVE_${room.displayUsername}`;
        const roomInfoData = (state as any)?.roomInfo?.data || (state as any)?.roomInfo || {};
        const initialViewers = Number(roomInfoData?.user_count);
        if (Number.isFinite(initialViewers) && initialViewers >= 0) {
          room.viewerCount = initialViewers;
        }
        const initialTotalViewers = Number(roomInfoData?.stats?.total_user);
        if (Number.isFinite(initialTotalViewers) && initialTotalViewers > 0) {
          room.totalViewerCount = initialTotalViewers;
        }
        if (Array.isArray(roomInfoData?.admin_user_ids)) {
          room.adminUserIds.clear();
          for (const id of roomInfoData.admin_user_ids) {
            if (id) room.adminUserIds.add(String(id));
          }
        }
        if (Array.isArray(roomInfoData?.top_fans)) {
          for (let idx = 0; idx < roomInfoData.top_fans.length; idx += 1) {
            const fan = roomInfoData.top_fans[idx];
            if (!fan?.user) continue;
            this.upsertRoomMember(room, fan.user, {
              source: "ranked",
              rank: idx + 1,
              score: Number(fan?.fan_ticket) || undefined,
            });
          }
        }

        this.attachListeners(room, conn);
        console.log(
          `[TikTokPool] Connected directly to @${room.displayUsername} (roomId=${room.roomId}, viewers=${room.viewerCount}, subscribers=${room.subscribers.size})`,
        );
        this.notifySubscribers(room);
        this.emitRoomPresenceNow(room);
        return this.getSnapshot(room);
      } catch (err) {
        if (room.conn) {
          try {
            room.conn.disconnect();
          } catch {
            // ignore
          }
          room.conn = null;
        }

        const classified = classifyTikTokConnectError(
          err,
          room.displayUsername,
        );
        room.directConnected = false;
        room.reconnecting = false;
        room.roomId = "LIVE_RELAY";
        room.errorKind = classified.kind;
        room.rateLimited = classified.rateLimited;
        room.notice = classified.friendlyMessage;

        if (classified.rateLimited) {
          this.totalRateLimitHits += 1;
          const resetAt = Date.now() + classified.retryAfterMs;
          room.rateLimitResetAt = resetAt;
          this.globalRateLimitUntil = Math.max(
            this.globalRateLimitUntil,
            resetAt,
          );
          this.globalLastRateLimitMessage = classified.friendlyMessage;
          console.log(
            `[TikTokPool] Rate-limited connecting to @${room.displayUsername} (cooldown ${Math.round(classified.retryAfterMs / 1000)}s, signKeyConfigured=${resolveTikTokSignConfig().apiKeyConfigured})`,
          );
        } else {
          room.rateLimitResetAt = 0;
          console.log(
            `[TikTokPool] Direct connect fallback (${classified.kind}) for @${room.displayUsername}: ${classified.rawMessage.split("\n")[0]}`,
          );
        }

        this.notifySubscribers(room);
        this.scheduleRetry(room, classified.kind, classified.retryAfterMs);
        return this.getSnapshot(room);
      } finally {
        room.connectingPromise = null;
      }
    })();

    room.connectingPromise = connectTask;
    return connectTask;
  }

  public async subscribe(
    rawUsername: string,
    subscriber: UpstreamRoomSubscriber,
    options: { forceReconnect?: boolean } = {},
  ): Promise<UpstreamStatusSnapshot> {
    const cleanUsername = String(rawUsername || "")
      .trim()
      .replace(/^@+/, "");
    const key = cleanUsername.toLowerCase();

    // Unsubscribe from any other room first (immediate teardown if no other subscribers need the old streamer)
    for (const [existingKey, existingRoom] of this.rooms.entries()) {
      if (existingKey !== key && existingRoom.subscribers.has(subscriber.id)) {
        this.unsubscribe(existingKey, subscriber.id, { immediate: true });
      }
    }

    let room = this.rooms.get(key);
    if (!room) {
      room = {
        key,
        displayUsername: cleanUsername,
        conn: null,
        connectingPromise: null,
        retryTimer: null,
        lingerTimer: null,
        presenceTimer: null,
        retryCount: 0,
        lastAttemptAt: 0,
        directConnected: false,
        reconnecting: false,
        roomId: `LIVE_${cleanUsername}`,
        viewerCount: 0,
        anonymousCount: 0,
        totalViewerCount: 0,
        adminUserIds: new Set(),
        members: new Map(),
        errorKind: "none",
        rateLimited: false,
        rateLimitResetAt: 0,
        notice: "",
        subscribers: new Map(),
      };
      this.rooms.set(key, room);
    } else if (room.lingerTimer) {
      clearTimeout(room.lingerTimer);
      room.lingerTimer = null;
    }

    room.subscribers.set(subscriber.id, subscriber);
    const snap = await this.attemptDirectConnect(room, Boolean(options.forceReconnect));
    if (room.directConnected) {
      try {
        subscriber.onRoomPresence?.(this.buildPresenceSnapshot(room));
      } catch {
        // ignore
      }
    }
    return snap;
  }

  public getRoomPresence(rawUsername: string): NormalizedRoomPresence | null {
    const key = String(rawUsername || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const room = this.rooms.get(key);
    if (!room) return null;
    return this.buildPresenceSnapshot(room);
  }

  public unsubscribe(
    rawUsername: string,
    subscriberId: string,
    options: { immediate?: boolean } = {},
  ): void {
    const key = String(rawUsername || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const room = this.rooms.get(key);
    if (!room) return;
    room.subscribers.delete(subscriberId);
    if (room.subscribers.size === 0) {
      if (room.retryTimer) {
        clearTimeout(room.retryTimer);
        room.retryTimer = null;
      }
      if (!options.immediate && room.directConnected && room.conn) {
        // Passive disconnect/refresh: keep healthy WebSocket warm briefly so reloads reuse it with 0 quota cost
        this.scheduleLingerCleanup(room);
      } else {
        // Explicit disconnect or non-connected room: tear down upstream TikTok socket immediately (0ms linger)
        const wasDirect = Boolean(room.directConnected || room.conn);
        this.clearRoomTimers(room);
        this.closeRoomConnection(room);
        this.rooms.delete(key);
        if (wasDirect) {
          console.log(
            `[TikTokPool] Immediately disconnected @${room.displayUsername} (0 subscribers)`,
          );
        }
      }
    }
  }

  public unsubscribeEverywhere(
    subscriberId: string,
    options: { immediate?: boolean } = {},
  ): void {
    for (const [key, room] of this.rooms.entries()) {
      if (room.subscribers.has(subscriberId)) {
        this.unsubscribe(key, subscriberId, options);
      }
    }
  }

  public disconnectAll(): void {
    for (const [key, room] of this.rooms.entries()) {
      this.clearRoomTimers(room);
      this.closeRoomConnection(room);
      room.subscribers.clear();
      this.rooms.delete(key);
    }
  }

  public getDiagnostics() {
    const cfg = resolveTikTokSignConfig();
    const now = Date.now();
    const roomsSummary = Array.from(this.rooms.values()).map((r) => ({
      username: r.displayUsername,
      directConnected: r.directConnected,
      roomId: r.roomId,
      subscribers: r.subscribers.size,
      errorKind: r.errorKind,
      rateLimited: r.rateLimited,
      notice: r.notice || undefined,
    }));
    return {
      signApiKeyConfigured: cfg.apiKeyConfigured,
      signServerUrl: cfg.signServerUrl,
      sessionConfigured: cfg.sessionConfigured,
      activeUpstreamRooms: this.rooms.size,
      directConnectedRooms: roomsSummary.filter((r) => r.directConnected).length,
      globalRateLimited: this.globalRateLimitUntil > now,
      globalRateLimitResetAt:
        this.globalRateLimitUntil > now ? this.globalRateLimitUntil : null,
      totalDirectConnects: this.totalDirectConnects,
      totalRateLimitHits: this.totalRateLimitHits,
      rooms: roomsSummary,
    };
  }
}

export const tiktokLivePool = new SharedTikTokLivePool();
