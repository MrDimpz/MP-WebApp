import * as tiktokLiveConnector from "tiktok-live-connector";
import type { TikTokLiveConnection as TikTokLiveConnectionInstance } from "tiktok-live-connector";

const tlc = tiktokLiveConnector as unknown as Record<string, any>;
const TikTokLiveConnectionCtor = (tlc.TikTokLiveConnection ??
  tlc.WebcastPushConnection) as typeof import("tiktok-live-connector").TikTokLiveConnection;
const WebcastEvent = (tlc.WebcastEvent ?? {
  CHAT: "chat",
  LIKE: "like",
  GIFT: "gift",
  ROOM_USER: "roomUser",
  STREAM_END: "streamEnd",
}) as typeof import("tiktok-live-connector").WebcastEvent;
const ControlEvent = (tlc.ControlEvent ?? {
  DISCONNECTED: "disconnected",
  ERROR: "error",
}) as typeof import("tiktok-live-connector").ControlEvent;
const SignConfig = tlc.SignConfig as Record<string, any> | undefined;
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

export interface UpstreamStatusSnapshot {
  username: string;
  directConnected: boolean;
  reconnecting: boolean;
  roomId: string;
  viewerCount: number;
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
  onStreamEnd?: () => void;
}

interface UpstreamRoom {
  key: string; // lowercase username
  displayUsername: string;
  conn: TikTokLiveConnectionInstance | null;
  connectingPromise: Promise<UpstreamStatusSnapshot> | null;
  retryTimer: ReturnType<typeof setTimeout> | null;
  lingerTimer: ReturnType<typeof setTimeout> | null;
  retryCount: number;
  lastAttemptAt: number;
  directConnected: boolean;
  reconnecting: boolean;
  roomId: string;
  viewerCount: number;
  errorKind: TikTokErrorKind;
  rateLimited: boolean;
  rateLimitResetAt: number;
  notice: string;
  subscribers: Map<string, UpstreamRoomSubscriber>;
}

const PASSIVE_LINGER_MS = 20_000;
const FORCE_RECONNECT_MIN_INTERVAL_MS = 4_000;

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
  }
  if (SignConfig && signServerUrl && SignConfig.basePath !== signServerUrl) {
    SignConfig.basePath = signServerUrl;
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
    options.session = {
      cookie: {
        sessionId: String(process.env.TIKTOK_SESSION_ID).trim(),
        ttTargetIdc: String(process.env.TIKTOK_TT_TARGET_IDC).trim(),
      },
    };
  }
  return new TikTokLiveConnectionCtor(cleanUsername, options as any);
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
  const lower = rawMessage.toLowerCase();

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
    lower.includes("room_id") && lower.includes("not live");

  if (isOffline) {
    return {
      kind: "offline",
      rateLimited: false,
      retryAfterMs: 45_000,
      friendlyMessage: `@${cleanUsername} is not currently live on TikTok — listening in relay mode and checking again automatically.`,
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
      errorKind: room.errorKind,
      rateLimited: room.rateLimited,
      rateLimitResetAt: room.rateLimitResetAt || undefined,
      notice: room.notice || undefined,
    };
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
  }

  private closeRoomConnection(room: UpstreamRoom) {
    if (room.retryTimer) {
      clearTimeout(room.retryTimer);
      room.retryTimer = null;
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
        data?.user?.uniqueId || data?.uniqueId || "viewer",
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
        data?.user?.uniqueId || data?.uniqueId || "viewer",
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

      for (const sub of room.subscribers.values()) {
        try {
          sub.onGift(giftPayload);
        } catch {
          // ignore
        }
      }
    });

    activeConn.on(WebcastEvent.ROOM_USER, (data: any) => {
      if (room.conn !== activeConn) return;
      if (typeof data?.viewerCount === "number") {
        room.viewerCount = data.viewerCount;
        for (const sub of room.subscribers.values()) {
          try {
            sub.onViewerCount?.(room.viewerCount);
          } catch {
            // ignore
          }
        }
      }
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
        const conn = createConfiguredTikTokConnection(room.displayUsername);
        room.conn = conn;

        const state = await conn.connect();
        if (room.conn !== conn || room.subscribers.size === 0) {
          try {
            conn.disconnect();
          } catch {
            // ignore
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
        const initialViewers = Number(
          (state as { roomInfo?: { user_count?: number } } | null)?.roomInfo
            ?.user_count,
        );
        if (Number.isFinite(initialViewers) && initialViewers > 0) {
          room.viewerCount = initialViewers;
        }

        this.attachListeners(room, conn);
        console.log(
          `[TikTokPool] Connected directly to @${room.displayUsername} (roomId=${room.roomId}, subscribers=${room.subscribers.size})`,
        );
        this.notifySubscribers(room);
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
          console.warn(
            `[TikTokPool] Rate-limited connecting to @${room.displayUsername} (cooldown ${Math.round(classified.retryAfterMs / 1000)}s, signKeyConfigured=${resolveTikTokSignConfig().apiKeyConfigured})`,
          );
        } else {
          room.rateLimitResetAt = 0;
          console.warn(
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
        retryCount: 0,
        lastAttemptAt: 0,
        directConnected: false,
        reconnecting: false,
        roomId: `LIVE_${cleanUsername}`,
        viewerCount: 0,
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
    return this.attemptDirectConnect(room, Boolean(options.forceReconnect));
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
