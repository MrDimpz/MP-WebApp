// server.ts
import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import fs6 from "fs";
import path6 from "path";
import { fileURLToPath as fileURLToPath3 } from "url";
import {
  TikTokLiveConnection as TikTokLiveConnection2
} from "tiktok-live-connector";

// server/tiktok-live-pool.ts
import {
  ControlEvent,
  SignConfig,
  SignatureRateLimitError,
  TikTokLiveConnection,
  UserOfflineError,
  WebcastEvent
} from "tiktok-live-connector";
var PASSIVE_LINGER_MS = 2e4;
var FORCE_RECONNECT_MIN_INTERVAL_MS = 4e3;
function cleanUrl(val) {
  if (!val || typeof val !== "string") return "";
  const s = val.trim();
  if (!s || s === "undefined" || s === "null") return "";
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return "";
}
function extractTikTokProfilePicture(data) {
  if (!data || typeof data !== "object") return "";
  const directPfp = cleanUrl(
    data.profilePictureUrl || data.avatarUrl || data.avatar || data.pfp
  );
  if (directPfp) return directPfp;
  const user = data.user || data.userDetails || data.author || data.sender || data;
  const userPfp = cleanUrl(
    user?.profilePictureUrl || user?.avatarUrl || user?.avatar || user?.pfp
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
    user?.profilePictureUrlList?.[0]
  ];
  for (const url of candidates) {
    const cleaned = cleanUrl(url);
    if (cleaned) return cleaned;
  }
  return "";
}
function resolveTikTokSignConfig() {
  const apiKey = (process.env.SIGN_API_KEY || process.env.EULER_API_KEY || process.env.EULERSTREAM_API_KEY || process.env.TIKTOK_SIGN_API_KEY || "").trim() || void 0;
  const signServerUrl = (process.env.SIGN_API_URL || process.env.EULER_API_URL || process.env.TIKTOK_SIGN_SERVER_URL || SignConfig.basePath || "https://api.eulerstream.com").trim();
  if (apiKey && SignConfig.apiKey !== apiKey) {
    SignConfig.apiKey = apiKey;
  }
  if (signServerUrl && SignConfig.basePath !== signServerUrl) {
    SignConfig.basePath = signServerUrl;
  }
  const sessionConfigured = Boolean(
    process.env.TIKTOK_SESSION_ID && process.env.TIKTOK_TT_TARGET_IDC
  );
  return {
    apiKey,
    apiKeyConfigured: Boolean(apiKey),
    signServerUrl,
    sessionConfigured
  };
}
function createConfiguredTikTokConnection(cleanUsername) {
  const cfg = resolveTikTokSignConfig();
  const options = {
    processInitialData: false,
    enableExtendedGiftInfo: false,
    fetchRoomInfoOnConnect: true
  };
  if (cfg.apiKey) {
    options.signApiKey = cfg.apiKey;
  }
  if (cfg.sessionConfigured) {
    options.session = {
      cookie: {
        sessionId: String(process.env.TIKTOK_SESSION_ID).trim(),
        ttTargetIdc: String(process.env.TIKTOK_TT_TARGET_IDC).trim()
      }
    };
  }
  return new TikTokLiveConnection(cleanUsername, options);
}
function classifyTikTokConnectError(err, cleanUsername) {
  const cfg = resolveTikTokSignConfig();
  const rawMessage = err instanceof Error ? err.message : String(err || "Unknown error");
  const lower = rawMessage.toLowerCase();
  const isRateLimited = err instanceof SignatureRateLimitError || lower.includes("rate limit") || lower.includes("rate_limit") || lower.includes("too many connections") || lower.includes("status 429") || lower.includes("429");
  if (isRateLimited) {
    let retryAfterMs = cfg.apiKeyConfigured ? 12e4 : 10 * 60 * 1e3;
    const anyErr = err;
    const resetSec = Number(anyErr?.retryAfter);
    if (Number.isFinite(resetSec) && resetSec > 0) {
      retryAfterMs = Math.min(15 * 60 * 1e3, Math.max(6e4, resetSec * 1e3));
    }
    const friendlyMessage = cfg.apiKeyConfigured ? "TikTok sign server rate limit reached \u2014 retrying automatically after cooldown. TikFinity / BetterTok webhooks remain active." : "Direct TikTok LIVE is rate-limited on this server IP (EulerStream free quota). Add a free SIGN_API_KEY from eulerstream.com to your server environment variables, or use TikFinity / BetterTok webhooks.";
    return {
      kind: "rate_limited",
      rateLimited: true,
      retryAfterMs,
      friendlyMessage,
      rawMessage
    };
  }
  const isOffline = err instanceof UserOfflineError || lower.includes("isn't online") || lower.includes("is not online") || lower.includes("user offline") || lower.includes("offline") || lower.includes("room_id") && lower.includes("not live");
  if (isOffline) {
    return {
      kind: "offline",
      rateLimited: false,
      retryAfterMs: 45e3,
      friendlyMessage: `@${cleanUsername} is not currently live on TikTok \u2014 listening in relay mode and checking again automatically.`,
      rawMessage
    };
  }
  const isSignError = lower.includes("sign") || lower.includes("euler") || lower.includes("permission") || lower.includes("401") || lower.includes("402") || lower.includes("403");
  if (isSignError) {
    const friendlyMessage = cfg.apiKeyConfigured ? "TikTok sign server rejected the request \u2014 verify your SIGN_API_KEY or use TikFinity / BetterTok webhooks." : "TikTok sign server blocked this server IP \u2014 add a free SIGN_API_KEY from eulerstream.com in your server environment variables, or use TikFinity / BetterTok webhooks.";
    return {
      kind: "sign_error",
      rateLimited: false,
      retryAfterMs: 12e4,
      friendlyMessage,
      rawMessage
    };
  }
  return {
    kind: "connect_error",
    rateLimited: false,
    retryAfterMs: 3e4,
    friendlyMessage: `Direct TikTok connection unavailable for @${cleanUsername} \u2014 webhook relay active (${rawMessage.split("\n")[0].slice(0, 140)}).`,
    rawMessage
  };
}
var SharedTikTokLivePool = class {
  constructor() {
    this.rooms = /* @__PURE__ */ new Map();
    this.globalRateLimitUntil = 0;
    this.globalLastRateLimitMessage = "";
    this.totalDirectConnects = 0;
    this.totalRateLimitHits = 0;
    this.avatarObserver = null;
    resolveTikTokSignConfig();
  }
  setAvatarObserver(observer) {
    this.avatarObserver = observer;
  }
  getSnapshot(room) {
    return {
      username: room.displayUsername,
      directConnected: room.directConnected,
      reconnecting: room.reconnecting,
      roomId: room.roomId,
      viewerCount: room.viewerCount,
      errorKind: room.errorKind,
      rateLimited: room.rateLimited,
      rateLimitResetAt: room.rateLimitResetAt || void 0,
      notice: room.notice || void 0
    };
  }
  notifySubscribers(room) {
    const snap = this.getSnapshot(room);
    for (const sub of room.subscribers.values()) {
      try {
        sub.onStatus(snap);
      } catch {
      }
    }
  }
  hasAnyActiveListener(room) {
    if (room.subscribers.size === 0) return false;
    for (const sub of room.subscribers.values()) {
      try {
        if (sub.hasActiveListeners()) return true;
      } catch {
      }
    }
    return false;
  }
  clearRoomTimers(room) {
    if (room.retryTimer) {
      clearTimeout(room.retryTimer);
      room.retryTimer = null;
    }
    if (room.lingerTimer) {
      clearTimeout(room.lingerTimer);
      room.lingerTimer = null;
    }
  }
  closeRoomConnection(room) {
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
      }
      try {
        old.disconnect();
      } catch {
      }
    }
    room.directConnected = false;
  }
  attachListeners(room, activeConn) {
    activeConn.on(WebcastEvent.CHAT, (data) => {
      if (room.conn !== activeConn) return;
      const userObj = data?.user || data?.userDetails || data?.author || data?.sender || {};
      const nicknameRaw = String(
        userObj?.nickname || data?.nickname || data?.displayName || ""
      ).trim().replace(/^@+/, "");
      const idRaw = String(
        userObj?.uniqueId || userObj?.displayId || userObj?.username || userObj?.userId || userObj?.id || data?.uniqueId || data?.username || data?.userId || ""
      ).trim().replace(/^@+/, "");
      const uniqueId = idRaw && idRaw.toLowerCase() !== "viewer" ? idRaw : nicknameRaw && nicknameRaw.toLowerCase() !== "viewer" ? nicknameRaw : idRaw || "viewer";
      const nickname = nicknameRaw || uniqueId || "Viewer";
      const comment = String(data?.comment || data?.content || "").trim();
      if (!comment) return;
      const extractedPfp = extractTikTokProfilePicture(data);
      if (extractedPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
        try {
          this.avatarObserver?.(uniqueId, extractedPfp);
        } catch {
        }
      }
      const profilePictureUrl = extractedPfp || `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
      const chatPayload = {
        id: data?.msgId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        comment,
        text: comment,
        avatar: profilePictureUrl,
        profilePictureUrl,
        timestamp: Date.now()
      };
      for (const sub of room.subscribers.values()) {
        try {
          sub.onChat(chatPayload);
        } catch {
        }
      }
    });
    activeConn.on(WebcastEvent.LIKE, (data) => {
      if (room.conn !== activeConn) return;
      const uniqueId = String(
        data?.user?.uniqueId || data?.uniqueId || "viewer"
      ).trim().replace(/^@+/, "");
      const nickname = String(
        data?.user?.nickname || data?.nickname || uniqueId || "Viewer"
      ).trim().replace(/^@+/, "");
      const extractedPfp = extractTikTokProfilePicture(data);
      if (extractedPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
        try {
          this.avatarObserver?.(uniqueId, extractedPfp);
        } catch {
        }
      }
      const profilePictureUrl = extractedPfp || `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
      const likeCount = Number(data?.likeCount) || 1;
      const totalLikeCount = Number(data?.totalLikeCount) || likeCount;
      const likePayload = {
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        profilePictureUrl,
        avatar: profilePictureUrl,
        likeCount,
        totalLikeCount,
        timestamp: Date.now()
      };
      for (const sub of room.subscribers.values()) {
        try {
          sub.onLike(likePayload);
        } catch {
        }
      }
    });
    activeConn.on(WebcastEvent.GIFT, (data) => {
      if (room.conn !== activeConn) return;
      if (data?.giftType === 1 && !data?.repeatEnd) return;
      const uniqueId = String(
        data?.user?.uniqueId || data?.uniqueId || "viewer"
      ).trim().replace(/^@+/, "");
      const nickname = String(
        data?.user?.nickname || data?.nickname || uniqueId || "Viewer"
      ).trim().replace(/^@+/, "");
      const extractedPfp = extractTikTokProfilePicture(data);
      if (extractedPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
        try {
          this.avatarObserver?.(uniqueId, extractedPfp);
        } catch {
        }
      }
      const profilePictureUrl = extractedPfp || `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
      const repeatCount = Number(data?.repeatCount) || 1;
      const diamondCount = Number(data?.diamondCount) || 1;
      const giftPayload = {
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
        timestamp: Date.now()
      };
      for (const sub of room.subscribers.values()) {
        try {
          sub.onGift(giftPayload);
        } catch {
        }
      }
    });
    activeConn.on(WebcastEvent.ROOM_USER, (data) => {
      if (room.conn !== activeConn) return;
      if (typeof data?.viewerCount === "number") {
        room.viewerCount = data.viewerCount;
        for (const sub of room.subscribers.values()) {
          try {
            sub.onViewerCount?.(room.viewerCount);
          } catch {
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
      room.notice = "TikTok stream hiccup \u2014 auto-reconnecting\u2026";
      this.notifySubscribers(room);
      this.scheduleRetry(room, "connect_error", 1e4);
    });
    activeConn.on(ControlEvent.ERROR, (err) => {
      console.warn(
        `[TikTokPool] @${room.displayUsername} stream notice:`,
        err?.info || err?.message || err
      );
    });
  }
  scheduleLingerCleanup(room) {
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
          `[TikTokPool] Closed idle upstream stream @${room.displayUsername} after grace window`
        );
      }
    }, PASSIVE_LINGER_MS);
    room.lingerTimer.unref?.();
  }
  scheduleRetry(room, kind, baseDelayMs) {
    if (room.retryTimer) {
      clearTimeout(room.retryTimer);
      room.retryTimer = null;
    }
    if (room.subscribers.size === 0 || !this.hasAnyActiveListener(room)) {
      room.reconnecting = false;
      return;
    }
    const maxRetries = kind === "rate_limited" ? 2 : kind === "offline" ? 6 : 5;
    if (room.retryCount >= maxRetries) {
      room.reconnecting = false;
      this.notifySubscribers(room);
      return;
    }
    const backoffMultiplier = kind === "rate_limited" ? 1 : Math.min(4, Math.pow(1.8, room.retryCount));
    const delayMs = Math.round(baseDelayMs * backoffMultiplier);
    room.retryCount += 1;
    room.retryTimer = setTimeout(() => {
      room.retryTimer = null;
      if (room.subscribers.size === 0 || !this.hasAnyActiveListener(room) || room.directConnected || room.connectingPromise) {
        return;
      }
      void this.attemptDirectConnect(room, false);
    }, delayMs);
    room.retryTimer.unref?.();
  }
  async attemptDirectConnect(room, forceReconnect) {
    const now = Date.now();
    if (!forceReconnect && this.globalRateLimitUntil > now) {
      room.directConnected = false;
      room.reconnecting = false;
      room.roomId = "LIVE_RELAY";
      room.errorKind = "rate_limited";
      room.rateLimited = true;
      room.rateLimitResetAt = this.globalRateLimitUntil;
      room.notice = this.globalLastRateLimitMessage || "Direct TikTok LIVE is temporarily rate-limited on this server IP. Add a free SIGN_API_KEY from eulerstream.com, or use TikFinity / BetterTok webhooks.";
      this.notifySubscribers(room);
      return this.getSnapshot(room);
    }
    const isConnHealthy = Boolean(
      room.conn && (typeof room.conn.isConnected !== "boolean" || room.conn.isConnected === true)
    );
    if (isConnHealthy && room.directConnected && (!forceReconnect || now - room.lastAttemptAt < FORCE_RECONNECT_MIN_INTERVAL_MS)) {
      return this.getSnapshot(room);
    }
    if (room.connectingPromise && (!forceReconnect || now - room.lastAttemptAt < FORCE_RECONNECT_MIN_INTERVAL_MS)) {
      return room.connectingPromise;
    }
    if (forceReconnect) {
      this.closeRoomConnection(room);
    }
    room.lastAttemptAt = now;
    room.reconnecting = true;
    const connectTask = (async () => {
      try {
        const conn = createConfiguredTikTokConnection(room.displayUsername);
        room.conn = conn;
        const state = await conn.connect();
        if (room.conn !== conn || room.subscribers.size === 0) {
          try {
            conn.disconnect();
          } catch {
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
        this.globalRateLimitUntil = 0;
        this.totalDirectConnects += 1;
        room.retryCount = 0;
        room.directConnected = true;
        room.reconnecting = false;
        room.errorKind = "none";
        room.rateLimited = false;
        room.rateLimitResetAt = 0;
        room.notice = "";
        room.roomId = state?.roomId ? String(state.roomId) : `LIVE_${room.displayUsername}`;
        const initialViewers = Number(
          state?.roomInfo?.user_count
        );
        if (Number.isFinite(initialViewers) && initialViewers > 0) {
          room.viewerCount = initialViewers;
        }
        this.attachListeners(room, conn);
        console.log(
          `[TikTokPool] Connected directly to @${room.displayUsername} (roomId=${room.roomId}, subscribers=${room.subscribers.size})`
        );
        this.notifySubscribers(room);
        return this.getSnapshot(room);
      } catch (err) {
        if (room.conn) {
          try {
            room.conn.disconnect();
          } catch {
          }
          room.conn = null;
        }
        const classified = classifyTikTokConnectError(
          err,
          room.displayUsername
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
            resetAt
          );
          this.globalLastRateLimitMessage = classified.friendlyMessage;
          console.warn(
            `[TikTokPool] Rate-limited connecting to @${room.displayUsername} (cooldown ${Math.round(classified.retryAfterMs / 1e3)}s, signKeyConfigured=${resolveTikTokSignConfig().apiKeyConfigured})`
          );
        } else {
          room.rateLimitResetAt = 0;
          console.warn(
            `[TikTokPool] Direct connect fallback (${classified.kind}) for @${room.displayUsername}: ${classified.rawMessage.split("\n")[0]}`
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
  async subscribe(rawUsername, subscriber, options = {}) {
    const cleanUsername = String(rawUsername || "").trim().replace(/^@+/, "");
    const key = cleanUsername.toLowerCase();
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
        subscribers: /* @__PURE__ */ new Map()
      };
      this.rooms.set(key, room);
    } else if (room.lingerTimer) {
      clearTimeout(room.lingerTimer);
      room.lingerTimer = null;
    }
    room.subscribers.set(subscriber.id, subscriber);
    return this.attemptDirectConnect(room, Boolean(options.forceReconnect));
  }
  unsubscribe(rawUsername, subscriberId, options = {}) {
    const key = String(rawUsername || "").trim().replace(/^@+/, "").toLowerCase();
    const room = this.rooms.get(key);
    if (!room) return;
    room.subscribers.delete(subscriberId);
    if (room.subscribers.size === 0) {
      if (room.retryTimer) {
        clearTimeout(room.retryTimer);
        room.retryTimer = null;
      }
      if (!options.immediate && room.directConnected && room.conn) {
        this.scheduleLingerCleanup(room);
      } else {
        const wasDirect = Boolean(room.directConnected || room.conn);
        this.clearRoomTimers(room);
        this.closeRoomConnection(room);
        this.rooms.delete(key);
        if (wasDirect) {
          console.log(
            `[TikTokPool] Immediately disconnected @${room.displayUsername} (0 subscribers)`
          );
        }
      }
    }
  }
  unsubscribeEverywhere(subscriberId, options = {}) {
    for (const [key, room] of this.rooms.entries()) {
      if (room.subscribers.has(subscriberId)) {
        this.unsubscribe(key, subscriberId, options);
      }
    }
  }
  disconnectAll() {
    for (const [key, room] of this.rooms.entries()) {
      this.clearRoomTimers(room);
      this.closeRoomConnection(room);
      room.subscribers.clear();
      this.rooms.delete(key);
    }
  }
  getDiagnostics() {
    const cfg = resolveTikTokSignConfig();
    const now = Date.now();
    const roomsSummary = Array.from(this.rooms.values()).map((r) => ({
      username: r.displayUsername,
      directConnected: r.directConnected,
      roomId: r.roomId,
      subscribers: r.subscribers.size,
      errorKind: r.errorKind,
      rateLimited: r.rateLimited,
      notice: r.notice || void 0
    }));
    return {
      signApiKeyConfigured: cfg.apiKeyConfigured,
      signServerUrl: cfg.signServerUrl,
      sessionConfigured: cfg.sessionConfigured,
      activeUpstreamRooms: this.rooms.size,
      directConnectedRooms: roomsSummary.filter((r) => r.directConnected).length,
      globalRateLimited: this.globalRateLimitUntil > now,
      globalRateLimitResetAt: this.globalRateLimitUntil > now ? this.globalRateLimitUntil : null,
      totalDirectConnects: this.totalDirectConnects,
      totalRateLimitHits: this.totalRateLimitHits,
      rooms: roomsSummary
    };
  }
};
var tiktokLivePool = new SharedTikTokLivePool();

// server/inkstream/mountInkStream.ts
import crypto3 from "node:crypto";

// server/inkstream/auth.ts
import crypto from "node:crypto";

// src/lib/dictionary-language-core.ts
var DICTIONARY_LANGUAGES = [
  { code: "en", shortCode: "EN", label: "English", nativeLabel: "English", flag: "\u{1F1EC}\u{1F1E7}" },
  { code: "es", shortCode: "ES", label: "Spanish", nativeLabel: "Espa\xF1ol", flag: "\u{1F1EA}\u{1F1F8}" },
  { code: "fr", shortCode: "FR", label: "French", nativeLabel: "Fran\xE7ais", flag: "\u{1F1EB}\u{1F1F7}" },
  { code: "de", shortCode: "DE", label: "German", nativeLabel: "Deutsch", flag: "\u{1F1E9}\u{1F1EA}" },
  { code: "it", shortCode: "IT", label: "Italian", nativeLabel: "Italiano", flag: "\u{1F1EE}\u{1F1F9}" },
  { code: "pt", shortCode: "PT", label: "Portuguese", nativeLabel: "Portugu\xEAs", flag: "\u{1F1F5}\u{1F1F9}" },
  { code: "tl", shortCode: "TL", label: "Filipino / Tagalog", nativeLabel: "Filipino / Tagalog", flag: "\u{1F1F5}\u{1F1ED}" }
];
var VALID_CODES = new Set(DICTIONARY_LANGUAGES.map((l) => l.code));
function normalizeDictionaryLanguage(value) {
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "fil" || lower === "filipino" || lower === "tagalog") {
      return "tl";
    }
    if (VALID_CODES.has(lower)) {
      return lower;
    }
  }
  return "en";
}
function stripDiacritics(input) {
  if (!input) return "";
  return input.replace(/ß/g, "ss").replace(/ẞ/g, "SS").replace(/œ/g, "oe").replace(/Œ/g, "OE").replace(/æ/g, "ae").replace(/Æ/g, "AE").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// src/data/dictionaries/tl-word-pack.ts
var TL_RAW_DRAWING_PROMPTS = [
  // Pagkain at Inumin (Food & Drink)
  "adobo",
  "sinigang",
  "lumpia",
  "lechon",
  "pancit",
  "bibingka",
  "puto",
  "kutsinta",
  "turon",
  "balut",
  "tinola",
  "bulalo",
  "sisig",
  "tahong",
  "halo halo",
  "ube halaya",
  "palabok",
  "kare kare",
  "tapsilog",
  "longganisa",
  "tocino",
  "chicharon",
  "empanada",
  "ensaymada",
  "pandesal",
  "champorado",
  "lugaw",
  "sopas",
  "arroz caldo",
  "biko",
  "suman",
  "sapin sapin",
  "palitaw",
  "leche flan",
  "buko pandan",
  "taho",
  "fishball",
  "isaw",
  "kwek kwek",
  "banana cue",
  "kamote cue",
  "saging",
  "mangga",
  "niyog",
  "pinya",
  "pakwan",
  "papaya",
  "bayabas",
  "rambutan",
  "lansones",
  "durian",
  "kalamansi",
  "santol",
  "atis",
  "guyabano",
  "langka",
  "sampalok",
  "suha",
  "duhat",
  "sineguelas",
  "chico",
  "kamatis",
  "sibuyas",
  "bawang",
  "patatas",
  "talong",
  "kalabasa",
  "sitaw",
  "ampalaya",
  "okra",
  "upo",
  "patola",
  "singkamas",
  "labanos",
  "mustasa",
  "repolyo",
  "pechay",
  "malunggay",
  "kangkong",
  "luya",
  "sili",
  "mais",
  "palay",
  "bigas",
  "kanin",
  "tinapay",
  "itlog",
  "keso",
  "gatas",
  "kape",
  "tsokolate",
  "sorbetes",
  "tsaa",
  "tubig",
  "buko juice",
  "gulaman",
  "sago",
  "keyk",
  "biskwit",
  "kendi",
  "mantikilya",
  "asukal",
  "asin",
  "paminta",
  "toyo",
  "suka",
  "patis",
  "bagong ani",
  // Hayop (Animals)
  "kalabaw",
  "tarsier",
  "agila",
  "aso",
  "pusa",
  "ibon",
  "isda",
  "pagong",
  "palaka",
  "paruparo",
  "bubuyog",
  "langgam",
  "gagamba",
  "ahas",
  "buwaya",
  "leon",
  "tigre",
  "elepante",
  "unggoy",
  "kabayo",
  "baka",
  "baboy",
  "manok",
  "bibe",
  "kambing",
  "tupa",
  "kuneho",
  "daga",
  "pating",
  "balyena",
  "pugita",
  "alimango",
  "alimasag",
  "hipon",
  "pusit",
  "talaba",
  "paniki",
  "kuwago",
  "maya",
  "kalapati",
  "pabo",
  "pawikan",
  "lumba lumba",
  "tamaraw",
  "usa",
  "baboy ramo",
  "lawin",
  "uwak",
  "loro",
  "tagak",
  "tutubi",
  "tipaklong",
  "salagubang",
  "alitaptap",
  "lamok",
  "langaw",
  "ipis",
  "suso",
  "uod",
  "bulati",
  "butiki",
  "tuko",
  "bayawak",
  "pusang itim",
  "batang aso",
  "isdang ginto",
  "kabayong dagat",
  "bituing dagat",
  "dikya",
  "butanding",
  "bangus",
  "tilapia",
  "galunggong",
  "hito",
  "dalag",
  // Kalikasan at Panahon (Nature & Weather)
  "araw",
  "buwan",
  "bituin",
  "tala",
  "ulap",
  "ulan",
  "kidlat",
  "kulog",
  "bahaghari",
  "hangin",
  "bagyo",
  "alon",
  "dagat",
  "karagatan",
  "ilog",
  "lawa",
  "talon",
  "batis",
  "sapa",
  "bukal",
  "bundok",
  "bulkan",
  "burol",
  "lambak",
  "kapatagan",
  "gubat",
  "pulo",
  "kuweba",
  "dalampasigan",
  "baybayin",
  "palayan",
  "niyugan",
  "hardin",
  "puno",
  "kawayan",
  "narra",
  "dahon",
  "ugat",
  "sanga",
  "bulaklak",
  "sampaguita",
  "rosas",
  "gumamela",
  "orchids",
  "mirasol",
  "bato",
  "buhangin",
  "lupa",
  "putik",
  "apoy",
  "usok",
  "abo",
  "yelo",
  "hamog",
  "anino",
  "liwayway",
  "takipsilim",
  "hatinggabi",
  "bahura",
  "buhawi",
  // Sasakyan at Lugar (Transport & Places)
  "jeepney",
  "bangka",
  "barko",
  "kalesa",
  "tricycle",
  "bisikleta",
  "motorsiklo",
  "kotse",
  "bus",
  "tren",
  "trak",
  "eroplano",
  "helikopter",
  "raketa",
  "submarino",
  "balsa",
  "paraw",
  "tulay",
  "kalsada",
  "parola",
  "angkla",
  "bahay kubo",
  "simbahan",
  "paaralan",
  "palengke",
  "ospital",
  "tindahan",
  "panaderya",
  "karinderya",
  "paliparan",
  "daungan",
  "parke",
  "palaruan",
  "bayan",
  "lungsod",
  "barangay",
  "bukid",
  "plasa",
  "museo",
  "aklatan",
  "sinehan",
  "kastilyo",
  "palasyo",
  "tore",
  "kubo",
  "kamalig",
  "bodega",
  "tulay na kawayan",
  // Bagay sa Bahay at Paaralan (Objects, Tools & Home)
  "parol",
  "saranggola",
  "gitara",
  "tambol",
  "piyano",
  "biyolin",
  "trumpeta",
  "plawta",
  "kampana",
  "bandurya",
  "mikropono",
  "radyo",
  "telebisyon",
  "telepono",
  "kamera",
  "kompyuter",
  "relo",
  "orasan",
  "salamin",
  "aklat",
  "libro",
  "kwaderno",
  "lapis",
  "bolpen",
  "papel",
  "gunting",
  "pambura",
  "pisara",
  "bag",
  "tisa",
  "sapatos",
  "tsinelas",
  "bakya",
  "sombrero",
  "salakot",
  "barong",
  "baro at saya",
  "payong",
  "panyo",
  "abaniko",
  "singsing",
  "kuwintas",
  "hikaw",
  "pulseras",
  "korona",
  "espada",
  "kalasag",
  "pana",
  "sibat",
  "kayamanan",
  "mapa",
  "kompas",
  "teleskopyo",
  "tolda",
  "siga",
  "sulo",
  "kandila",
  "lampara",
  "bombilya",
  "bentilador",
  "susi",
  "kandado",
  "martilyo",
  "lagari",
  "pako",
  "pala",
  "walis",
  "walis tingting",
  "balde",
  "tabo",
  "plato",
  "kutsara",
  "tinidor",
  "kutsilyo",
  "baso",
  "tasa",
  "kaldero",
  "kawali",
  "palayok",
  "sandok",
  "sangkalan",
  "bilao",
  "bayong",
  "banig",
  "mesa",
  "silya",
  "kama",
  "unan",
  "kumot",
  "kulambo",
  "pintuan",
  "bintana",
  "hagdan",
  "bubong",
  "bakod",
  "duyan",
  "timba",
  "posporo",
  "batya",
  "plantsa",
  // Laro, Pista at Kultura (Games, Fiesta & Culture)
  "bola",
  "sungka",
  "trumpo",
  "sipa",
  "patintero",
  "tumbang preso",
  "luksong tinik",
  "piko",
  "taguan",
  "holen",
  "yoyo",
  "regalo",
  "lobo",
  "paputok",
  "banderitas",
  "bandila",
  "tropeo",
  "medalya",
  "barya",
  "pitaka",
  "alkansya",
  "pista sa bayan",
  "simbang gabi",
  "araw ng pasko",
  "bagong taon",
  "harana",
  "tinikling",
  "bayanihan",
  "santacruzan",
  "flores de mayo",
  "ati atihan",
  "sinulog",
  "pahiyas",
  "maskara",
  // Tauhan, Trabaho at Alamat (Characters, Jobs & Folklore)
  "hari",
  "reyna",
  "prinsipe",
  "prinsesa",
  "bayani",
  "diwata",
  "sirena",
  "kapre",
  "duwende",
  "tikbalang",
  "aswang",
  "bakunawa",
  "sarimanok",
  "ibong adarna",
  "dragon",
  "multo",
  "robot",
  "higante",
  "pirata",
  "piloto",
  "doktor",
  "nars",
  "guro",
  "pulis",
  "bumbero",
  "sundalo",
  "magsasaka",
  "mangingisda",
  "kusinero",
  "panadero",
  "pintor",
  "musikero",
  "mananayaw",
  "boksingero",
  "payaso",
  "salamangkero",
  "karpintero",
  "barbero",
  "sastre",
  "astronaut",
  "siyentipiko",
  "arkitekto",
  "abogado",
  "manggagamot",
  // Katawan at Kilos (Body & Actions)
  "kamay",
  "paa",
  "mata",
  "ilong",
  "bibig",
  "tainga",
  "ngipin",
  "dila",
  "puso",
  "utak",
  "buto",
  "buhok",
  "bigote",
  "balbas",
  "daliri",
  "kuko",
  "tuhod",
  "balikat",
  "ngiti",
  "luha",
  "sayaw",
  "kanta",
  "bangkang papel",
  "eroplanong papel",
  "pugad ng ibon",
  "sapot ng gagamba",
  "bahay pukyutan",
  "bakas ng paa",
  "salamin sa mata",
  "orasan sa dingding",
  "trak ng bumbero",
  "bulaklak ng araw",
  "bahay na bato",
  "bukang liwayway",
  "araw at buwan",
  "ulan ng bulalakaw",
  "buhanging kastilyo",
  "tulay sa ilog",
  "bundok ng apoy",
  "puno ng niyog",
  "lawa sa gubat",
  "bangka sa dagat"
];
var TL_RAW_GRID_WORDS = `
  ABA AGA AKO ALA AMA ANG ANO APA ASA ASO ATA AWA AYA BAG BAO BAR BAT BAY BUS
  DIN DOK DON DOS EKO ERA GAS GAT GOL HOY IBA IGA IKA INA IPA IRA ISA ITO IWA IYO
  KAY LAB LAK LAW LAY MAG MAN MAR MAS MAY NAG NAY NIL OPO ORA ORO OSO PAA PAG PAK
  PAL PAN PAO PAR PAS PAT PAW PAY PIN PIS PUG PUS RAG RAM RAN RAW RIB RIN ROB ROS
  SAB SAG SAK SAL SAM SAN SAP SAR SAT SAW SAY SIB SIK SIL SIN SIP SIS SUB SUG SUK
  SUL SUM SUN SUP TAB TAG TAK TAL TAM TAN TAO TAP TAR TAS TAW TAY TIB TIG TIK TIL
  TIM TIN TIP TIS TUB TUG TUK TUL TUM TUN TUP UBE UBO UGA UKA ULO UMA UNA UNO UPA
  UPO USA USO WAK WAL YAN YAT YAW

  ABOT AGAD AGAP AGOS AHAS AHON AKAY AKDA AKIN AKIT AKMA ALAB ALAG ALAK ALAM ALAS ALAT ALAY
  ALIN ALIS ALIW ALOG ALOK ALON ALSA AMBA AMIN AMOK AMOR AMOY ANAK ANAY ANIB ANIM ANIS ANIT
  ANOD ANTA ANYO APAT APDO APIR APOY ARAL ARAW ARKO ARMA ARTE ASAL ASAM ASAR ASIM ASIN ASUL
  ATAS ATAY ATIN ATIS AWAS AWAT AWAY AWIT AYAW AYON AYOS BABA BAGA BAGO BAHA BAHO BAKA BALA
  BALE BALO BANA BANG BANO BARA BARO BASA BASO BATA BATE BATO BAWI BAYA BAYO BEBE BIBE BIDA
  BIGA BIKO BILA BILO BIRA BISA BOLA BOLO BOTA BOTE BOTO BUGA BUKA BUKO BULA BULO BUNO BURA
  BURO BUSA BUTA BUTO DAGA DALA DALE DALI DALO DAMA DAMI DAMO DAPA DARA DATA DATI DATO DAWA
  DAYA DAYO DEDE DIBA DIGA DILA DILI DINA DING DIPA DITO DIWA DONA DOTE DUDA DUGA DUGO DUKA
  DULA DULO DUMA DUMI DUPA DURA DURO DUSA EDSA EKIS EWAN GABA GABI GAGA GALA GALE GALI GAMA
  GANA GANG GAPA GARA GASA GATA GAWA GAWI GAYA GIBA GILA GINA GIYA GOLA GOMA GORA GOTA GUBA
  GULA GULO GUMA GUNA GURA GURO HABA HABI HALA HALI HALO HAMA HANA HAPA HARA HARI HASA HATA
  HATI HAWA HAYA HIBA HIGA HILA HILO HINA HIPA HIRA HITA HITO HIWA HIYA HORA HUBA HUKA HULA
  HULI HULO HUMA HUPA HURA HUSA IBIG IBON IDOL IGAT IGIB IHAW IHIT IKAW IKID IKOT ILAG ILAN
  ILAW ILIG ILOG IMOK INAM INAT INDA INIP INIS INIT INOG INOM IPIL IPIS IPIT IPON IRAL IRAP
  IROG ISAW ISDA ISIP ISKO ISLA ITAK ITIK ITIM IWAN IWAS IYAK IYAN IYON KABA KADA KAHA KAKA
  KALA KALI KAMA KAMI KAMO KANA KANG KANO KAPA KAPE KARA KASA KASI KASO KATA KATE KATI KAWA
  KAYA KAYO KESO KIBA KILA KILI KILO KINA KING KIRA KITA KODA KOLA KOMA KONA KONG KOPA KORA
  KOTA KUBA KUHA KUKA KUKO KULA KULO KUMA KUNA KUNG KUPA KURA KURO KUSA KUTA KUTO KUYA LABA
  LABI LABO LAGA LAGO LAKA LAKI LAKO LALA LALO LAMA LANA LANG LAPA LARA LASA LATA LAWA LAYA
  LAYO LEMA LIGA LIHA LIKA LIKO LILA LIMA LINA LING LIPA LIRA LISA LISO LITA LITO LOBA LOLA
  LOLO LOMA LONA LONG LORA LOSA LOTA LOTE LUBA LUGA LUGO LUHA LUKA LULA LUMA LUNA LUPA LURA
  LUSA LUTA LUTO LUWA LUYA MAGA MAHA MAKA MAKI MALA MALE MALI MALO MAMA MANA MANG MANO MAPA
  MARA MASA MATA MATE MAYA MEGA MESA META MIGA MIKA MILA MINA MIRA MISA MITA MODA MOLA MONA
  MORA MOTA MULA MULI MURA MUSA NAGA NAKA NAKI NALA NAMA NANA NANG NAPA NARA NASA NATA NAWA
  NAYA NEGA NENA NENG NIPA NIRA NISA NITA NONA NOTA OBRA ODIO OKRA ONSA ONSE OPAL OPIS ORAS
  ORNO OTAP OTEL OTOK OTOT OTSO PABA PADA PAGA PAGO PAHA PAKA PAKI PAKO PALA PALE PALI PALO
  PAMA PANA PANG PANO PAPA PARA PASA PASO PATA PATE PATI PATO PAWA PAYA PAYO PEGA PELA PELO
  PENA PERA PERO PESA PESO PETA PIGA PIHA PIKA PIKO PILA PILI PINA PING PIPA PIRA PISA PISO
  PITA PITO POLA POMA PONA PONG PORA POSA POTA POTE PUGA PUKA PULA PULI PULO PUMA PUNA PUNG
  PUNO PUPA PURA PURO PUSA PUSO PUTO PUYA RADA RAGA RAKA RALA RAMA RANA RANG RAPA RARA RASA
  RATA RAWA RAYA RAYO RELA REMA RENA REPA RERA RESA RETA RIBA RIGA RIKA RILA RIMA RINA RING
  RIPA RIRA RISA RITA RODA ROLA ROMA RONA ROPA ROSA ROTA RUBA RUGA RULA RUMA RUNA RUPA RUSA
  RUTA SABA SABI SAGA SAGO SAHA SAKA SAKI SAKO SALA SALE SALI SALO SAMA SAMI SANA SANG SANO
  SAPA SARA SASA SATA SATE SAWA SAYA SAYO SEBO SEDA SEGA SELA SELO SEMA SENA SERA SETA SIBA
  SIDA SIGA SIGE SIKA SIKO SILA SILI SILO SIMA SINA SING SIPA SIRA SISA SITA SIYA SODA SOGA
  SOLA SOLO SOMA SONA SONG SOPA SORA SOSA SOTA SUBA SUGA SUGO SUHA SUKA SUKO SULA SULI SULO
  SUMA SUMO SUNA SUNG SUPA SURA SURO SUSA SUSO SUTA SUYA TABA TABI TABO TADA TAGA TAGO TAHA
  TAKA TAKI TAKO TALA TALE TALI TALO TAMA TANA TANG TANO TAPA TARA TASA TATA TATE TATO TAWA
  TAYA TAYO TELA TEMA TENA TERA TESA TETA TIBA TIGA TIKA TIKO TILA TILI TILO TIMA TINA TING
  TIPA TIRA TISA TISO TITA TITO TOGA TOLA TOLO TOMA TONA TONG TOPA TORA TOSA TOTA TOTE TUBA
  TUGA TUKA TULA TULI TULO TUMA TUNA TUNG TUPA TURA TURO TUSA TUSO TUTA TUTO TUWA TUYA UBAN
  UBAS UBAW UBOD UBOK UBOS UGAT UGMA UGOY UHAW UKIT UKOL ULAN ULAP ULAT ULAY ULIG ULIT ULOK
  ULOL UMAN UMAT UMAY UMIG UMIS UMIT UMOG UMPA UNAN UNAT UNAW UNDA UNDO UNGA UNGO UNIG UNIT
  UNOD UNOS UNSA UNTA UNTI UPAK UPAS UPAT UPAW UPIS UPOD UPOK URAN URAT URAY UROG URONG USAD
  USAP USAR USIG USOK UTAK UTAL UTAN UTOK UTOL UTOS UTOT UTOY UWAK UWAN UWAS UWAT UWAY UYAG
  UYAM UYAT UYOG UYON WAGI WALA WALE WALI WALO WANG WARA WASA WATA WAWA WAYA WIKA WILI WINO
  YAGA YAKA YALA YAMA YANA YANG YAPA YARA YASA YATA YAWA YAYA YELO YEMA YERO YOGA YOLA YOMA
  YONA YOTA YUKA YULA YUMA YUNA YUPA

  ABISO ABRIL ABUSO ADLAW ADOBO AGHAM AGILA AGONG AGWAT AKLAT AKTOR ALAGA ALBUM ALILA
  ALMAS ALPAS ALTAR AMBAG AMBON AMIGO AMPON ANDAR ANGAS ANGAT ANGIL ANGKA ANIMO ANINO
  ANITO ANKLA ANTAS ANTAY ANTOK APURA ARADO ARARO ARENA ARMAS AROMA ASADO ASAWA ASERO
  ASIDO ASTIG ASTRO ATAKE ATANG ATING ATRAS AWANG AYUDA AYUNO BABAD BABAE BABAG BABAW
  BABOY BADUY BAGAL BAGAY BAGOL BAGOT BAGYO BAHAG BAHAL BAHAY BAHID BAKAL BAKAS BAKAT
  BAKID BAKIT BAKLA BAKOD BALAD BALAG BALAK BALAS BALAT BALDE BALIK BALON BALOT BALSA
  BALUT BANAG BANAL BANAS BANAT BANDA BANGA BANGO BANIG BANSA BANTA BANYO BAONG BAPOR
  BARAK BAREL BARIL BARIO BARYA BARYO BASAG BASAL BASIL BASTA BASTO BASYO BATAK BATAL
  BATAS BATAY BATEK BATID BATIK BATIS BATOK BATON BAWAL BAWAS BAWAT BAWID BAYAD BAYAN
  BAYAW BAYOG BELEN BENDA BENTA BENTE BERDE BESES BETIS BIBIG BIDYO BIGAS BIGAT BIGAY
  BIGLA BIGOT BIGTI BIHAG BIHIS BIHON BIKAS BIKIG BIKOL BILAD BILAO BILAS BILIN BILIS
  BILOG BINGO BINHI BIOLA BIRAL BISIG BISKO BISTA BISYO BITAG BITAK BITAW BITAY BITIN
  BITUK BIYAK BIYEN BLUSA BOHOL BOKAL BOMBA BONGA BONGO BONUS BORDA BOTES BRASO BRAVO
  BROAS BRUTO BUANG BUAYA BUBOG BUBON BUBOY BUGNA BUGOK BUGSO BUGTO BUHAT BUHAW BUHAY
  BUHOK BUHOL BUHOS BUKAL BUKAS BUKID BUKOD BUKOL BULAG BULAK BULAN BULOK BULSA BUNGA
  BUNGO BUNOT BUNSO BUONG BURDA BUROL BUSLO BUSOG BUTAS BUTIL BUWAG BUWAN BUWIS
  DABOG DAGAN DAGAT DAGIL DAGIT DAGOK DAGSA DAGTA DAHAN DAHAS DAHIL DAHON DAHOP DAING
  DAKIP DAKMA DAKOT DALAG DALAN DALAS DALAW DALID DALIS DALIT DALOY DAMAG DAMAK DAMAY
  DAMBA DAMGO DAMIT DAMOT DAMPA DAMPI DANAS DANAW DANGA DANSA DANUM DAONG DAPAT DAPIT
  DAPOG DARAK DASAL DASIG DATAL DATIG DAWAG DAYON DIBAL DIDAL DIGMA DIKIT DILAG DILAT
  DILAW DILIG DILIM DINGA DINIG DISKO DOBLE DOGMA DOLAR DOLOR DONOR DRAMA DROGA DUBLA
  DUBLE DUGSO DUGTO DULAS DULOG DULOT DUMAL DUMOG DUROG DUWAG DUYAN
  GABAY GABOK GABON GAGAD GAHOL GALAK GALAW GALIT GALON GALOS GAMIT GAMOT GANAP GANDA
  GANIT GAPAS GAPOS GARBO GATAS GATOS GAWAD GAWIN GAYON GIBAK GILAS GILID GINAW GINTO
  GIPIT GITNA GUBAT GULAT GULAY GULOD GULOK GUNIT GUPIT GUSOT GUTOM
  HABAG HABOL HAGAD HAGIS HAGOD HAKOT HALAG HALAL HALIK HALOS HAMAK HAMOG HAMON HANAP
  HANDA HANGA HANGO HANIP HAPAG HAPIS HAPON HARAP HARIN HASIK HATAK HATID HATOL HAWAK
  HAWIG HAYAG HAYOP HIGAD HIGIT HIGOP HIKAB HIKAW HIKBI HILAT HILAW HILIG HILOM HILOT
  HIMAG HIMAS HIMAY HIMIG HINAG HINGA HINGI HINOG HINTO HIPAG HIPON HIRAM HIRAP HIWAG
  HIYAS HIYAW HUBAD HUBOG HUGAS HUGIS HUGOT HUKAY HUKBO HUKOM HULAS HULAT HULMA HULOG
  HUMAL HUNOS HUSAY HUSGA HUTOK HUWAD HUWAG
  IBABA IBABO IBANG IBAYO IBONG IDEAL IDOLO IGLAP ILANG ILING ILONG IMBAK IMBOT IMPOK
  INANG INDAY INGAT INGAY INTAY IPONG ISANG ISLAW ISLOT ISNAB ITAGO ITALA ITLOG IYONG
  KABAG KABAL KABAN KABIG KABIT KABOG KAGAT KAGAW KAHIG KAHIT KAHOL KAHON KAHOY KAING
  KAKAO KALAT KALBO KALIS KALMA KALOG KAMAY KAMIT KAMOT KAMPO KANAL KANAN KANIN KANTA
  KANTO KAPAG KAPAL KAPIT KAPOS KAPRE KAPWA KARGA KARNE KARTA KASAL KASOY KATAS KATIG
  KATOK KATOL KATRE KAWAD KAWAL KAWIL KAWIT KAYAK KAYOD KIBOT KILAT KILAW KILIG KILOS
  KINIG KINIS KIPOT KIROT KISAP KISIG KITID KLASE KLIMA KOBRA KODAK KOKAK KOLAR KOLOR
  KOMIK KONDE KOPON KOPRA KORAL KORTE KOSTA KOTON KOTSE KREMA KRUDO KUBLI KUBOL KUGON
  KULAM KULAY KULIT KULOB KULOG KULOT KUMOT KUNAT KUNDI KUNOT KUPAD KUPAS KUPIT KUPON
  KURAL KURAP KUROT KURSO KUSOT KUTIS KUTOB KUTOS KUWAN KUYOG
  LABAG LABAN LABAS LABIS LABOG LABOY LAGAK LAGAS LAGIM LAGOK LAGOM LAGOT LAHAD LAHID
  LAHOK LAING LAKAD LAKAS LAKIP LALIM LAMAN LAMAT LAMIG LAMOK LAMON LAMPA LANDI LANGA
  LANIT LANSA LANTA LAONG LAPAD LAPAG LAPIS LAPIT LAPOT LARGA LASAP LASON LATAG LATIK
  LAWAY LAWIG LAWIN LAYAG LAYAS LAYAW LAYOG LAYON LEGAL LEGIT LENTE LEONA LETRA LIBAG
  LIBAK LIBAN LIBOT LIBRE LIBRO LIDER LIGAW LIGID LIHAM LIHIS LIKAS LIKHA LIKMO LIKOD
  LIKOT LIMAS LIMBO LIMON LIMOS LIMOT LINAW LINGA LINIS LINOG LINTA LIPAD LIPAS LIPAT
  LIPON LISAN LISTA LISTO LITAW LITID LITRO LIWAG LIWAS LIYAB LIYAD LOKAL LOTUS LUBAG
  LUBAK LUBAY LUBHA LUBID LUBOG LUBOS LUGAW LUGAY LUGMO LUGOD LUHOD LUKOB LUKOT LUKSA
  LUKSO LUMAD LUMAY LUMBA LUMOT LUMPO LUNAS LUNES LUNGA LUNOD LUNOK LUPIG LUPIT LUPON
  LUSAW LUSOB LUSOG LUSOT LUTAS LUWAG LUWAS
  MADLA MAGIK MAHAL MAHON MAKIT MALAY MALIK MANOK MANSA MANSO MANTA MANTO MARKA MARSO
  MARTE MASID MASON MAYON MAYOR MEDYA MEDYO MELON MENOR MENOS METRO MIKRO MINAS MINTA
  MISAL MISMO MITHI MITSA MODEL MOLDE MONGO MONJA MONTE MORAL MOTEL MOTOR MUGTO MUKHA
  MULAT MULTA MULTO MUNDO MUNTI MURAL MUTYA
  NANAY NEGRA NEGRO NIKEL NILAD NINYA NINYO NIYOG NOBEL NOBLE NOBYA NOBYO NOCHE NORMA
  NORTE NOVEL NUEVA NUEVE NUEVO NUNAL NUNCA
  OBRAS OLIVA OLIVO OMEGA ORBIT ORDEN ORGAN OROSA OSTRA OTELO OYAYI
  PAGOD PAKSA PAKYO PALAD PALAK PALAY PALDA PALDO PALIG PALIT PALMA PALOS PALTO PAMPA
  PANAG PANAW PANDA PANGA PANIG PANIS PANIT PANYO PAPEL PARES PAROL PARTE PASIG PASMA
  PASOK PASTA PATAK PATAS PATAY PATID PATIS PATOK PATOL PAWID PAWIS PAYAG PAYAT PEDAL
  PEKAS PENAL PENOY PERAS PERLA PESTA PIANO PIGIL PIGSA PIKON PIKOT PILAK PILAY PILIT
  PILOT PINOY PINTA PINTO PINYA PISTA PLAKA PLANA PLANO PLASA PLATA PLATO PLAYA PLAZA
  PLUMA PODER POEMA POETA POKER POLAR POLBO POLEN POLIO POLIS POLKA POMPA PONDO PORMA
  POSTE PRIMA PRIMO PRISA PROSA PRUTA PUGAD PUGOT PUKAW PUKOL PULIS PULOT PULSA PULSO
  PUNAS PUNLA PUNTA PUNTO PURGA PUSOD PUSTA PUTIK PUTOK PUTOL PUYAT
  RADAR RADIO RADYO RAKET RAMOS RAMPA RASON RAYOS REBEL REHAS REINA RELOS RENTA REYNA
  RIFLE RIGOR RITMO RIVAL ROBLE ROBOT RODEO ROMBO RONDA ROSAS ROTOR RUGBY RUMBA RUMOR
  RURAL
  SABAD SABAK SABAW SABAY SABIK SABOG SABON SAGAD SAGIP SAGOT SAKAL SAKAY SAKIT SAKOP
  SALAD SALAG SALAK SALAM SALAT SALIG SALIK SALIN SALMO SALOK SALON SALOT SALSA SALTO
  SAMBA SAMBO SANAY SANIB SANTA SANTO SAPAK SAPAT SAPIT SAPOK SAPOT SARAP SARSA SELLO
  SENOR SERUM SERYE SIBAK SIBAT SIBOL SIGAW SIGLA SIGLO SIGWA SIKAP SIKAT SIKLO SIKOP
  SILAB SILAW SILBI SILID SILIP SILYA SIMBA SINAG SINOK SINTA SIPAG SIPAT SIPOL SIPON
  SIPOT SOBRA SOBRE SOLAR SUBOK SUGAL SUGAT SUGOD SUKAD SUKAT SUKLI SUKOB SULAT SULOK
  SULOP SULOY SUMBA SUMPA SUNOD SUNOG SUPIL SUPOT SUTLA SUYOD
  TABIG TABLA TABLE TABON TAGAL TAGOS TAGPI TAGPO TAHAN TAHIM TAHOL TAKAS TAKBO TAKDA
  TAKIP TAKOT TALAS TALIM TALON TALOS TAMAD TAMBA TAMBO TAMIS TAMPI TAMPO TANAW TANDA
  TANIM TANOD TAPAK TAPAL TAPAT TAPIK TAPIS TAPON TAPOS TATAG TATAK TATAY TAWAD TAWAG
  TAWAS TAWID TEKLA TEKNO TELON TEMPO TENGA TENIS TENOR TERMO TERNO TERRA TESLA TESIS
  TIBAG TIBAY TIBOK TIGAS TIGIB TIGIL TIGRE TIKAS TIKIM TIKOM TILAD TIMBA TIMOG TINAG
  TINDA TINGA TINIG TIPAK TIPID TIPIS TIPON TITIG TITIK TOLDA TORNO TORPE TORRE TORTA
  TOTAL TRAHE TRAPO TRATO TRECE TRIPA TROPA TROSO TUBIG TUBOS TUGMA TUGON TUHOD TUKOD
  TUKSO TULAD TULAK TULAY TULIN TULIS TULOG TULOY TUMBA TUMOK TUNAW TUNAY TUNOG TUPAD
  TURBO TURKO TURNO TURON TUTOP TUTOR
  UGALI UGNAY ULING UNANO WAGAS WAKAS WALIS WASAK YABAG YAKAP YUKOD

  ABAKADA ABANIKO ABANTE ABENIDA ABOKADO ABOGADO ABULOY ADARNA AGAHAN AGIMAT AGINALDO
  AHENTE AKASYA AKLATAN AKSAYA AKSYON AKTRES ALABOK ALAGAD ALAKDAN ALAMAT ALAMBRE ALAMPAY
  ALARMA ALCALDE ALERTO ALIBATA ALIGAGA ALIKABOK ALIMANGO ALIMASAG ALINDOG ALIPIN ALITAPTAP
  ALIWALAS ALKANSYA ALKOHOL ALMIRANTE ALMUSAL AMBAGAN AMIHAN AMPALAYA ANGHEL ANGKAN ANGHANG
  ANINAG ANINAW ANKLAHE ANTENA ANTIGO ANTIPARA ANUNSYO APARADOR APARATO APELYIDO APOSTOL
  ARALIN ARATILIS ARKITEKTO ARMADA ARMADO ARTISTA ASIKASO ASINAN ASINTADO ASISTENTE ASPALTO
  ASTEROID ASTRONAUT ASUKAL ASUNTO ASWANG ATENSYON ATLETA ATMOSPERA AWITIN AWTORIDAD
  BABALA BABAYLAN BADYET BAGABAG BAGANG BAGSAK BAGTAS BAHAGI BAHAGHARI BAHALA BAHAYKUBO
  BAHURA BAKASYON BAKUNA BAKURAN BALABAL BALAKID BALANG BALANGAY BALANGKAS BALANSE BALATONG
  BALBAS BALDOSA BALERINA BALETE BALIGTAD BALIKAT BALIKWAS BALIMBING BALING BALISA BALITA
  BALKONAHE BALSAMO BALUARTE BALUKTOT BALYENA BANABA BANDANA BANDEHA BANDERA BANDIDO BANDILA
  BANDURYA BANGGA BANGIN BANGIS BANGKA BANGKAY BANGKO BANGKETA BANGON BANGUNGOT BANKERO
  BANLAW BANSAG BANSOT BANTAY BANTAYOG BANTUGAN BANYAGA BANYERA BARAHA BARAKO BARANDA
  BARANGAY BARATA BARBERO BARETA BARILES BARISTA BARKADA BARKILYOS BARKO BARNIS BARONG
  BAROTO BARRIO BASAHAN BASBAS BASKET BASURA BASURERO BATALYA BATALYON BATERYA BATHALA
  BATIKAN BATIKOS BATOBALANI BATUGAN BATUTA BAWANG BAYABAS BAYANI BAYANIHAN BAYBAY BAYBAYIN
  BAYONG BAYONETA BENDISYON BENEPISYO BENTILADOR BERANDA BERDUGO BERSYON BESTIDA BETERANO
  BIBINGKA BIBLIYA BIGKIS BIGLAAN BIGOTE BIGWAS BIHASA BIHIRA BIKTIMA BILANG BILANGGO
  BILINGGWAL BILYON BINATA BINATOG BINGWIT BINTANA BINTANG BIRADA BIRHEN BIRTUD BISAGRA
  BISAYA BISIKLETA BISITA BISKOTSO BISKWIT BISPERAS BISTEK BITAMINA BITBIT BITUIN BITUKA
  BIYAHE BIYAHERO BIYAYA BIYERNES BIYOLIN BIYOLOGO BIYUDA BIYUDO BLANGKO BODEGA BOKALISTA
  BOKASYON BOKSING BOKSINGERO BOLERO BOLIBOL BOLPEN BOLTAHE BOLUNTARYO BOMBERO BOMBILYA
  BONETE BORACAY BORDADO BOSING BOTANIKA BOTANTE BOTASYON BOTIKA BOTONES BRIGADA BRILYANTE
  BROKOLI BRONSE BRUHA BRUHO BRUSKO BRUTAL BUBONG BUBUYOG BUDISTA BUENAS BUGBOG BUGKOS
  BUGNOT BUGTONG BUHANGIN BUHAWI BUKADKAD BUKANA BUKAYO BUKBOK BUKIRAN BUKLURAN BUKSAN
  BUKTOT BULABOG BULAKBOL BULAKLAK BULALO BULANG BULATE BULAWAN BULILIT BULKAN BULONG
  BULSAHAN BULUSOK BULWAGAN BUMABA BUMAGSAK BUMALIK BUMANGON BUMARIL BUMASA BUMATI BUMBERO
  BUMIGAY BUMILI BUMISITA BUMOTO BUMUO BUNDAT BUNDOK BUNGAD BUNGANGA BUNGGO BUNGKAL
  BUNGKOS BUNTAL BUNTIS BUNTOT BUNYAG BURADOR BURGER BUSABOS BUSINA BUSISI BUSTOS BUTANDING
  BUTETE BUTIKI BUTONES BUWAYA BUWELO BUWENAS BUWETRE BUWISIT
  DAGDAG DAHILAN DALAGA DALAGITA DALANGIN DALAWANG DALHIN DALISAY DALUYONG DAMDAMIN DANGAL
  DARATING DATING DAUNGAN DAYUHAN DEKADA DEKLARA DEKORASYON DELIKADO DEMOKRASYA DENTISTA
  DEPOSITO DERECHO DESAYUNO DESENYO DESISYON DESTINO DETALYE DIAGRAMA DIALOGO DIAMANTE
  DIARYO DIGNIDAD DIKSYONARYO DILAWAN DINNER DIPLOMA DIREKSYON DIREKTOR DISIPLINA DISKO
  DISKURSO DISYEMBRE DISYERTO DIWATA DIYARYO DIYOS DIYOSA DOBLADO DOKTOR DOKUMENTO DOLYAR
  DOMINGO DONASYON DRAGONA DRAMATIKO DRAYBER DUGUAN DUKHA DULANG DUMALO DUMAMI DUMATING
  DUMAAN DUMUGO DUNGIS DUNONG DUWENDE
  EDAD EDISYON EDUKASYON EPEKTO EHEKUTIBO EKONOMIYA EKSPERTO EKSPERIMENTO EKSPLORASYON
  EKWADOR ELASTIKO ELEKSYON ELEKTRIKO ELEMENTO ELEPANTE ELEVATOR EMOSYON EMPANADA EMPERADOR
  EMPLEYADO ENERHIYA ENERO ENSAYMADA ENSALADA ENTERO ENTRADA EPIDEMYA EPIKO EPISODYO ERMITANYO
  EROPLANO ESKALA ESKWELA ESKWELAHAN ESKULTURA ESMERALDA ESPADA ESPASYO ESPESYAL ESPIRITU
  ESPONHA ESTADYO ESTANTE ESTASYON ESTATWA ESTILO ESTRELYA ESTUDYANTE ETIKA EUROPA EBIDENSYA
  GABAYAN GAGAMBA GALAKIN GALAWIN GALING GAMITIN GAMUTIN GANAPIN GANDAHAN GARANTISADO
  GARAHE GARAPON GARGANTILYA GASOLINA GASTOS GAWADIN GAWAIN GEOGRAFIYA GIGIL GILAS
  GINANG GINGHAM GINOONG GINTUAN GITARA GOBERNADOR GOBYERNO GOLPE GRADO GRADWADO GRAMATIKA
  GRANADA GRASA GRASYA GRIPO GRUPO GUERRERO GULAMAN GULATIN GULAYIN GULUHIN GUMAMELA
  GUMISING GUMAWA GUNITAIN GUNTING GUPITIN GUSALI GUSTO GUTUMIN GUWARDIYA GUYABANO
  HABAGAT HABAMBUHAY HABILIN HABULIN HAGDAN HAGDANAN HAGISAN HAGULGOL HAKBANG HAKUTIN
  HALAGA HALALAN HALAMAN HALAMANAN HALANG HALATA HALAY HALIGI HALIKA HALIKAN HALIMAW
  HALIMBAWA HALINA HALOBILO HALOHALO HALUIN HAMBING HAMBOG HAMONIN HANAPIN HANAPBUHAY
  HANDAAN HANDOG HANGAD HANGARIN HANGGANAN HANGIN HANGOS HANGUIN HANTUNGAN HAPAGKAINAN
  HAPDI HAPUNAN HARANA HARANG HARAPAN HARDIN HARDINERO HARING HASAIN HATAKIN HATIDAN
  HATULAN HAWAKAN HAWLA HAYAGAN HAYOPAN HEKO HELIKOPTER HENERAL HENERASYON HENYO HEPE
  HERMANA HERMANO HEROE HIGAD HIGANTE HIGITAN HIGPIT HIGUPIN HIKABAN HIKAYAT HIKBI
  HILAGA HILAHIN HILAWIN HILERA HILIG HILOM HILOT HIMAGSIK HIMAGSIKAN HIMALA HIMAS HIMAY
  HIMIG HIMLAY HIMNO HIMPILAN HINAGPIS HINAHON HINALANG HINALA HINANG HINAING HINAY
  HINDI HINGA HINGAL HINGI HINGUTO HINIRANG HINOG HINTAY HINTAYIN HINTO HINUHA HIPAG
  HIPON HIRAM HIRAMIN HIRANG HIRAP HIRAPAN HISPANO HISTORIA HITIK HIWAGA HIWALAY HIYAS
  HIYAW HOBBY HOLEN HOSPITAL HUBAD HUBOG HUGAS HUGASAN HUGIS HUGOT HUGUTIN HUKAY HUKAYIN
  HUKBO HUKLUBAN HUKOM HUKUMAN HULAS HULAT HULI HULIHIN HULMA HULMAHAN HULOG HULUGAN
  HULYO HUMAL HUMANDA HUMANGA HUMARAP HUMATI HUMAWAK HUMIGA HUMINGA HUMINGI HUMINTO
  HUMIRAM HUMIRIT HUMIYAW HUMOR HUNOS HUNYO HUPAK HURADO HUSAY HUSAYAN HUSGA HUSGAHAN
  HUSTISYA HUSTO HUWAD HUWAG HUWEBES
  IBABA IBABAW IBAGAY IBALIK IBALITA IBALOT IBANGON IBIGAY IBILANG IBINTA IBITAW IBUHOS
  IBUKAS IBUNGA IDAGDAG IDALOY IDAMAY IDAMPOT IDANAS IDEALISMO IDEYA IDIKIT IDIOMA IDOLO
  IDULOT IGALANG IGALAW IGAWAD IGIBIN IGLESYA IGNORANTE IHAGIS IHANDA IHANDOG IHARAP
  IHATID IHAWAK IHIGA IHINGA IHINTO IHUGIS IHULOG IKABIT IKALAT IKALIMA IKAMAY IKANTA
  IKAPAT IKAPIT IKARGA IKASAL IKATLO IKAWAL IKILOS IKOTIN IKUBLI IKULAY IKUMOT IKUWENTO
  ILABAG ILABAS ILAGAK ILAGAY ILAHAD ILAHOK ILAKAD ILAKIP ILALIM ILAMAN ILAPAG ILAPAT
  ILAPIT ILARGA ILATAG ILAYAG ILAYO ILEGAL ILIBOT ILIGAW ILIGID ILIGTAS ILIHAM ILIHIS
  ILIKHA ILIKOD ILIMAS ILIMOT ILINAW ILINIS ILIPAD ILIPAT ILISAN ILISTA ILITAW ILIWAS
  ILOKANO ILONGGO ILUBOG ILUGAW ILUHOD ILUKOB ILUKOT ILUKSO ILUNOD ILUNOK ILUSAW ILUSOB
  ILUSOT ILUSYON ILUTAS ILUWA ILUWAS IMAHE IMAHEN IMBAKAN IMBENTO IMBENTOR IMBITA IMBITADO
  IMBITASYON IMPERYO IMPLUWENSYA IMPOKAN IMPORTANTE IMPOSIBLE INAKAY INALIS INAMIN INANAK
  INARAL INASAL INAWAY INAWIT INAYOS INDAYOG INDUSTRIYA INGLES INHENYERO INILAW INILOG
  ININUM INIPIN INISIN INITAN INIYAK INOSENTE INSEKTO INSTITUTO INSULTO INTENSYON INTERES
  INTERESADO INTERNET INTINDI INUBOS INUGAT INULAN INULIT INUMIN INUNAN INUSAP INUTOS
  IPAGOD IPALIT IPANAW IPANIG IPAPEL IPARES IPARTE IPASOK IPATAK IPATAS IPATAY IPATID
  IPATOK IPAYAG IPIGIL IPILIT IPINTA IPIKIT IPONIN IPUKAW IPUKOL IPUNAS IPUNLA IPUNTA
  IPUNTO IPUSTA IPUTIK IPUTOK IPUTOL IRALIN ISABAK ISABAY ISABOG ISABON ISAGAD ISAGIP
  ISAGOT ISAKAL ISAKAY ISAKIT ISAKOP ISALAG ISALAK ISALAT ISALIG ISALIN ISALOK ISALTO
  ISAMA ISAMBA ISANAY ISANIB ISAPAK ISAPAT ISAPIT ISAPOK ISARAP ISDAAN ISIBAK ISIBAT
  ISIBOL ISIGAW ISIGLA ISIKAP ISIKAT ISIKOP ISILAB ISILAW ISILBI ISILID ISILIP ISIMBA
  ISINAG ISINTA ISIPAG ISIPAT ISIPIN ISIPOL ISIPOT ISKOLAR ISKULTOR ISLAHAN ISOBRA ISPORT
  ISUBOK ISUGAL ISUGAT ISUGOD ISUKAD ISUKAT ISUKLI ISUKOB ISULAT ISULOK ISULOY ISUMPA
  ISUNOD ISUNOG ISUPIL ISUPOT ITABIG ITABLA ITABON ITAGAL ITAGO ITAGOS ITAGPI ITAGPO
  ITAHAN ITAHOL ITAKAS ITAKBO ITAKDA ITAKIP ITAKOT ITALAS ITALIM ITALA ITALON ITAMAD
  ITAMBA ITAMIS ITAMPI ITAMPO ITANAW ITANDA ITANIM ITANOD ITAPAK ITAPAL ITAPAT ITAPIK
  ITAPIS ITAPON ITAPOS ITATAG ITATAK ITAWAD ITAWAG ITAWID ITIBAG ITIBAY ITIBOK ITIGAS
  ITIGIL ITIKAS ITIKIM ITIKOM ITILAD ITIMBA ITINAG ITINDA ITINIG ITIPAK ITIPID ITIPIS
  ITIPON ITITIG ITITIK ITUBIG ITUBOS ITUGMA ITUGON ITUKOD ITUKSO ITULAD ITULAK ITULAY
  ITULIN ITULIS ITULOG ITULOY ITUMBA ITUNAW ITUNAY ITUNOG ITUPAD ITURNO ITUTOP IUGALI
  IUGNAY IWAGAS IWAKAS IWALIS IWASAK IYAKAP IYUKOD
  KAAGAD KAAGAPAY KAALAMAN KAANIB KAAWAY KABABAYAN KABAHAGI KABALYERO KABANATA KABATAAN
  KABAYO KABESADO KABIGUAN KABIHASNAN KABINETE KABISERA KABUHAYAN KABUKIRAN KABULUHAN
  KABUTE KABUTIHAN KABUUAN KADALASAN KADENA KADILIMAN KADUGO KAGALAKAN KAGALANGAN KAGALINGAN
  KAGAMITAN KAGANDAHAN KAGANAPAN KAGATIN KAGAWAD KAGAWARAN KAGAWIAN KAGIMBAL KAGITINGAN
  KAGUBATAN KAGULUHAN KAGUSTUHAN KAGUTUMAN KAHABAAN KAHANGA KAHAPON KAHARIAN KAHEL KAHILIG
  KAHINAAN KAHIRAPAN KAHIWAGAAN KAHON KAHONAN KAHOYAN KAHULUGAN KAHUSAYAN KAIBAHAN KAIBIGAN
  KAILAN KAILANGAN KAILANMAN KAINAN KAININ KAINITAN KAISAHAN KAISIPAN KAKAIBA KAKAIN
  KAKALAS KAKAMPI KAKAYAHAN KAKILALA KAKLASE KAKULANGAN KAKULITAN KALABAN KALABASA KALABAW
  KALABIT KALABOSO KALACHUCHI KALAGAYAN KALAHATI KALAHOK KALAKAL KALAKALAN KALAKASAN
  KALAKHAN KALAKIP KALALIMAN KALAMANSI KALAMAY KALAMIDAD KALAMNAN KALAMPAG KALANG KALANGITAN
  KALANSAY KALAPATI KALAPITAN KALASAG KALATAS KALATIN KALAWAKAN KALAWANG KALAYAAN KALAYO
  KALBUHIN KALDERETA KALDERO KALENDARYO KALESA KALIBRE KALIDAD KALIGIRAN KALIGTASAN KALIHIM
  KALIKASAN KALIKOT KALIMUTAN KALINAWAN KALINGA KALINISAN KALISOD KALITOHAN KALMAHAN
  KALOGIN KALOKOHAN KALSADA KALSYUM KALTAS KALULUWA KALUPITAN KALUSUGAN KALUWAGAN KALYE
  KAMAGANAK KAMAHALAN KAMALAYAN KAMALIG KAMANDAG KAMAO KAMARA KAMATAYAN KAMATIS KAMAYAN
  KAMBAL KAMBING KAMBIYO KAMERA KAMIAS KAMISA KAMISETA KAMITIN KAMOTE KAMOTIN KAMPA
  KAMPANA KAMPANARYO KAMPANTE KAMPANYA KAMPEON KAMPIHAN KAMPO KAMUKHA KAMUNING KAMUSTA
  KANAL KANALAN KANANAN KANARYO KANDADO KANDILA KANDONG KANDULI KANGKONG KANINA KANINAN
  KANINO KANLUGAN KANLURAN KANSER KANTAHAN KANTINA KANTOR KANTUHAN KANUGNOG KANYON KAPAGOD
  KAPALARAN KAPAMILYA KAPANAHON KAPANSANAN KAPARANGAN KAPASIDAD KAPATAGAN KAPATID KAPATIRAN
  KAPAYAPAAN KAPEHAN KAPENG KAPETERYA KAPIHAN KAPILYA KAPINTASAN KAPISANAN KAPITAL KAPITAN
  KAPITBAHAY KAPITOLYO KAPITULO KAPOSIN KAPSLOK KAPSULA KAPULUAN KAPUWA KARAGATAN KARAHASAN
  KARAKTER KARAMDAMAN KARAMIHAN KARANASAN KARANGALAN KARANIWAN KARAPATAN KARATULA KARBON
  KARERA KARGAHAN KARGAMENTO KARIBAL KARIKTAN KARINDERYA KARINYOSA KARITELA KARITON
  KARNABAL KARNEHAN KARNERO KAROSA KARPINTERO KARTEL KARTILYA KARTON KARUNUNGAN KARWAHE
  KASABAY KASABIHAN KASABWAT KASAGANAAN KASAGUTAN KASAKIMAN KASALAN KASALANAN KASALI
  KASAMA KASAMAHAN KASAMAAN KASANGGA KASANGKOT KASAPI KASARIAN KASARINLAN KASAWIAN KASAYSAYAN
  KASERA KASERO KASIGLAHAN KASIHAN KASIKATAN KASILAWAN KASINTAHAN KASIPAGAN KASIRAAN
  KASIYAHAN KASKASERO KASTANYAS KASTIGO KASTILA KASTILYO KASUKDULAN KASUKLAMAN KASULATAN
  KASUNDUAN KASUNOD KASUOTAN KASWAL KATABAAN KATAGALAN KATALOGO KATAMARAN KATAMISAN
  KATANUNGAN KATANGAHAN KATANGIAN KATAPANGAN KATAPATAN KATAPUSAN KATARUNGAN KATASAN KATAUHAN
  KATAWA KATAWAN KATEDRAL KATEGORYA KATHA KATHANG KATIBAYAN KATIGASAN KATIGILAN KATIMUGAN
  KATINUAN KATIPIDAN KATIPUNAN KATITIKAN KATIWALA KATIWALIAN KATIYAKAN KATOLIKO KATOKIN
  KATULONG KATULAD KATUTUBO KATUTURAN KATUWAAN KATUWANG KATUWIRAN KAUKULAN KAULULAN KAUNLARAN
  KAUNTI KAUSAP KAUSAPIN KAUTUSAN KAWALAN KAWALI KAWANI KAWATAN KAWAYAN KAWILAN KAWILI
  KAWING KAYABANGAN KAYAKAP KAYAMANAN KAYANG KAYODIN KAYUMANGGI KENDI KERUBIN KESONG
  KIDLAT KIKIAM KILALA KILALANIN KILATIS KILATIN KILAWIN KILIGIN KILIKILI KILOMETRO KILOSAN
  KILUSAN KIMIKA KIMONO KINAGISNAN KINAIN KINAKAIN KINANG KINATAWAN KINISAN KINTA KINTAB
  KINUHA KISAME KISIGAN KISLAP KITAIN KLARINETE KLARO KLASIKO KLINIKA KLIYENTE KLORINA
  KOBRAHAN KOLEHIYO KOLEKSYON KOLEKTOR KOLERA KOLONYA KOLORAN KOLORETE KOLUMNA KOMANDANTE
  KOMANDO KOMEDYA KOMEDYANTE KOMENTO KOMERSYO KOMERSYAL KOMETA KOMIKERO KOMIKS KOMISYON
  KOMISYUNER KOMITE KOMPANYA KOMPAS KOMPLETO KOMPLIKADO KOMPOSITOR KOMPROMISO KOMPYUTER
  KOMUNIDAD KOMUNISMO KOMUNISTA KONDEHAN KONDESA KONDISYON KONDUKTOR KONGRESO KONKRETO
  KONEKSYON KONEKTADO KONSEHAL KONSEHO KONSEPTO KONSERT KONSERTO KONSISTENTE KONSULTA
  KONSUMO KONSUMIDOR KONSUL KONSYENSYA KONTADOR KONTAK KONTENTO KONTINENTE KONTRA KONTRATA
  KONTROL KONTROLADO KOPONAN KOPRAHAN KOPYA KOPYAHIN KORALAN KORALES KORASON KORDON KORONA
  KORONAHAN KORONEL KORTEHAN KORTINA KORUPSYON KOSECHA KOSMETIKO KOSMOS KOSTUMBRE KRAYOLA
  KREASYON KREDITO KRIMEN KRIMINAL KRISIS KRISTAL KRISTIYANO KRISTO KRITIKA KRITIKAL
  KRITIKO KROKIS KRONIKA KRUS KRUSADA KUWADRO KUWAGO KUWARTA KUWARTO KUWEBA KUWELYO
  KUWENTA KUWENTO KUWERDAS KUWINTAS KUWIT KUBLIHAN KUBOLAN KUBYERTOS KUDETA KUDLIT KUDYAPI
  KULAMAN KULAMBO KULANG KULANGAN KULANGOT KULANI KULAPOL KULAYAN KULIGLIG KULIMLIM KULISAP
  KULITAN KULTO KULTURA KULTURAL KULUNGAN KUMABIG KUMAGAT KUMAGAW KUMAHOL KUMAIN KUMALAT
  KUMALMA KUMAMAY KUMANTA KUMAPIT KUMATOK KUMIKILOS KUMINANG KUMINIS KUMINTAB KUMITA
  KUMPADRE KUMPANYA KUMPARE KUMPAS KUMPIL KUMPIRMA KUMPISAL KUMPLEANYO KUMPLETO KUMPLIKADO
  KUMPUNI KUMUNOY KUMUSTA KUNAN KUNDIMAN KUNDOL KUNEHO KUNIN KUNWARI KUPKOP KURALAN KURAPAN
  KURBA KURBADA KURBATA KURIDOR KURIYOSO KURNISA KUROTAN KURTINA KURYENTE KUSINA KUSINERO
  KUSKOS KUSTODYA KUTON KUTSARA KUTSARITA KUTSILYO KUTSINTA KUTSON KUTYA KUTYAIN KUWAKO
  KUWARENTA KUWATRO KUYOGAN KWADERNO KWADRO KWALIDAD KWARTA KWARTO KWATRO KWENTA KWENTO
  LABABO LABADA LABADERA LABAGIN LABAHAN LABANAN LABANDERA LABANOS LABASAN LABATIBA LABING
  LABIRINTO LABISAN LABUYO LAGALAG LAGARI LAGDA LAGDAAN LAGKIT LAGLAG LAGNAT LAGPAK LAGPAS
  LAGUNA LAGUNDI LAGUSAN LAGUTOK LAGYAN LAKAMBINI LAKANDULA LAKARAN LAKASAN LAKBAY LAKBAYIN
  LAKLAK LAKOM LAKSA LAKSANG LAKTAW LAKWATSA LALAKI LALAGYAN LALAMUNAN LALAWIGAN LALIMAN
  LAMAN LAMANG LAMBANA LAMBAT LAMBING LAMBOT LAMIGAN LAMOK LAMPARA LAMPAS LAMPIN LAMUKOS
  LAMUNIN LAMUTAK LAMYA LANAW LANDAS LANDIAN LANGGAM LANGGAS LANGIB LANGIS LANGIT LANGKA
  LANGKAP LANGKAW LANGOY LANGUYIN LANSONES LANTAD LANTAKA LANTAY LANTERNA LANTING LANTONG
  LAPADAN LAPAGAN LAPIAN LAPIDA LAPISAN LAPITAN LAPNOS LAPULAPU LARAWAN LARUAN LASAPIN
  LASPAG LASTIKO LATAGAN LATIAN LATIGO LATINO LAUREL LAWAK LAWAYAN LAWIG LAWIN LAWIT LAYAG
  LAYAGAN LAYASAN LAYAW LAYLAY LAYUNIN LECHON LEGASYON LEGENDA LEHITIMO LEKSYON LEKTURA
  LENGUWAHE LEOPARDO LETSUGAS LIBANGAN LIBERAL LIBERASYON LIBERTAD LIBING LIBINGAN LIBIS
  LIBLIB LIBO LIBONG LIBOTAN LIBRERYA LIDERATO LIGALIG LIGAWAN LIGAYA LIGIS LIGPIT LIGTAS
  LIGTASAN LIGWAK LIHAMAN LIHIM LIHISAN LIKASAN LIKHAIN LIKIDO LIKODAN LIKOTAN LIKSI
  LIKUAN LIKURAN LILIM LILIPAD LILOK LIMAMPUNG LIMBAG LIMBAGAN LIMBANG LIMONADA LIMOS
  LIMOTIN LIMPING LIMUTIN LINANG LINANGIN LINAWAN LINDA LINDOL LINGAP LINGAW LINGGO
  LINGGUHAN LINGID LINGKIS LINGKOD LINGKURAN LINGON LINGUNIN LINGWAHE LINISAN LINISIN
  LINLANG LINLANGIN LINTIK LINYA LIPADAN LIPANA LIPASAN LIPATAN LIPATIN LIPOS LIPUNAN
  LIRIKO LIRYO LISANAN LISENSYA LISIK LISTAHAN LISTON LISYA LITAWAN LITERAL LITERATURA
  LITOHIN LITRATO LITSON LITURHIYA LIWANAG LIWASAN LIWAYWAY LIYABAN LIYAMADO LIYEMPO
  LOBBY LOHIKA LOKALIDAD LOKASYON LOKOHIN LOKOMOTIBA LONGGANISA LONGITUD LONGSOD LOTERYA
  LOYAL LUBAKAN LUBIDAN LUBOGAN LUGAWAN LUGI LUGMOK LUGODAN LUGSO LUHAAN LUHODAN LUKBAN
  LUKLOK LUKLUKAN LUKSAAN LUKSONG LUKTONG LULAN LULOD LULON LULUGSO LULUHOD LULUKSO
  LULUNOD LULUTO LUMABAG LUMABAN LUMABAS LUMAGAK LUMAGAS LUMAGIM LUMAGOK LUMAGOM LUMAGOT
  LUMAHAD LUMAHOK LUMAKAD LUMAKAS LUMAKI LUMAKIP LUMALABAS LUMALAKI LUMALAPIT LUMALIM
  LUMAMIG LUMAMON LUMANDI LUMANSAG LUMANTA LUMAPAD LUMAPAG LUMAPIT LUMAPOT LUMARGA LUMASAP
  LUMATAG LUMAWIG LUMAYAG LUMAYAS LUMAYAW LUMAYOG LUMAYO LUMBANG LUMBAY LUMBERO LUMIBAN
  LUMIBOT LUMIGAW LUMIGAYA LUMIGID LUMIGPIT LUMIGTAS LUMIHIS LUMIKAS LUMIKHA LUMIKMO LUMIKO
  LUMIKOT LUMILIPAD LUMIMAS LUMIMOT LUMINAW LUMINIS LUMINGON LUMIPAD LUMIPAS LUMIPAT LUMISAN
  LUMITAW LUMIWAG LUMIWAS LUMIYAB LUMIYAD LUMOBO LUMOTAN LUMPIA LUMPUR LUMUBAG LUMUBHA
  LUMUBOG LUMUGOD LUMUHOD LUMUKOB LUMUKOT LUMUKSA LUMUKSO LUMUMOT LUMUNAS LUMUNDAG LUMUNGA
  LUMUNOD LUMUNOK LUMUPIG LUMUPIT LUMUSAW LUMUSOB LUMUSOG LUMUSOT LUMUTANG LUMUTAS LUMUWAG
  LUMUWAS LUNAN LUNASAN LUNASIN LUNDAY LUNDAG LUNGSOD LUNGGA LUNGKOT LUNGKUTIN LUNGON
  LUNGOS LUNINGNING LUNODAN LUNOKAN LUNOS LUNTIAN LUPAIN LUPALOP LUPAYPAY LUPIGAN LUPITAN
  LUPOS LURA LUSAK LUSAWAN LUSOBAN LUSONG LUSOTAN LUSTAY LUSYAW LUTANG LUTASAN LUTASIN
  LUTAY LUTONG LUTUIN LUTUAN LUWAGAN LUWALHATI LUWANG LUWASAN LUWAT LUYOS
  MABABA MABABAW MABAGAL MABAGSIK MABAIT MABALASIK MABANGO MABASA MABATA MABILIS MABILOG
  MABINI MABISA MABUHAY MABUTI MADALAS MADALI MADILIM MADULAS MAGALANG MAGALING MAGALIT
  MAGANDA MAGANAP MAGARBO MAGBIGAY MAGBASA MAGBUKAS MAGDALA MAGDASAL MAGDIWANG MAGDUSA
  MAGGAWA MAGHALO MAGHANAP MAGHANDA MAGHINTAY MAGHUGAS MAGING MAGISING MAGKAISA MAGKITA
  MAGLAKAD MAGLARO MAGLAYAG MAGLINIS MAGLUTO MAGMAHAL MAGMULA MAGPASA MAGPINTA MAGSALITA
  MAGSAMA MAGSAYAW MAGSIMULA MAGSULAT MAGTAGO MAGTALO MAGTANIM MAGTANONG MAGTAPOS MAGTAWA
  MAGTIPID MAGTULOG MAGTURO MAGULANG MAGULO MAGUTOM MAHABA MAHALAGA MAHALIN MAHANGIN
  MAHAPDI MAHIGPIT MAHILIG MAHINA MAHINAHON MAHIRAP MAHIWAGA MAHIYAIN MAINIT MAINGAT
  MAINGAY MAISIP MAKABAGO MAKABAYAN MAKABUO MAKADALA MAKAGAWA MAKAGISING MAKAHINGA MAKAHULI
  MAKAIN MAKAKITA MAKALAKAD MAKALAYA MAKALIGTAS MAKALIMOT MAKALIPAD MAKAMIT MAKANAN
  MAKAPAL MAKAPASOK MAKAPILI MAKAPUNTA MAKARINIG MAKASAMA MAKASULAT MAKATAPOS MAKATULONG
  MAKAUSAP MAKAYANAN MAKIBAKA MAKIKITA MAKILALA MAKINIG MAKINIS MAKISIG MAKITID MAKUHA
  MAKULAY MAKULIT MAKUPAD MALABAS MALABO MALAGIM MALAGKIT MALAGOT MALAKAS MALAKI MALALIM
  MALAMAN MALAMBOT MALAMIG MALANGIS MALAPAD MALAPIT MALAPOT MALASAP MALASIN MALAWAK MALAYA
  MALAYO MALIBAN MALIGAYA MALIGTAS MALIKHAIN MALIKOT MALIKSI MALIMOT MALINAW MALINIS
  MALIPAD MALIPAT MALITAW MALIWANAG MALUHO MALUKO MALUMANAY MALUNAS MALUNGKOT MALUNOD
  MALUPIT MALUSOG MALUTONG MALUWAG MAMAHALIN MAMAMAYAN MAMATAY MAMAYA MAMBASA MAMBIGAY
  MAMBUHAY MAMIGAY MAMILI MAMUHAY MAMUNGA MAMUNO MANAHIMIK MANALANGIN MANALIG MANALO
  MANANAKOP MANANAYAW MANATILI MANDARAGAT MANDIRIGMA MANGAHAS MANGAKO MANGALAGA MANGARAP
  MANGGA MANGGAGAWA MANGINGISDA MANGISDA MANGULO MANGUNA MANGYARI MANIBELA MANIGURO
  MANILA MANILAW MANINGNING MANIPIS MANIRAHAN MANIWALA MANLALARO MANOKAN MANOOD MANSANAS
  MANTIKA MANTIL MANUGANG MANUNULAT MAPAGBIGAY MAPAGMAHAL MAPAIT MAPALAD MAPANGANIB
  MAPANURI MAPAYAPA MAPERA MAPIGIL MAPILI MAPILIT MAPINO MAPINTA MAPISA MAPISAN MAPITAGAN
  MAPULA MAPUNO MAPUSOK MAPUTI MAPUTIK MAPUTLA MARAGSA MARAHAS MARAHIL MARALITA MARAMI
  MARAMOT MARANGAL MARANGYA MARAPAT MARIKIT MARILAG MARINIG MARUPOK MARUNONG MASAGANA
  MASAKIT MASAKLAP MASAMA MASAMYO MASANGSANG MASARAP MASAYA MASDAN MASIGLA MASIKIP
  MASILAW MASINOP MASIPAG MASIRA MASITAS MASKARA MASUGID MASUWERTE MASUNURIN MATABA
  MATAGAL MATAGUMPAY MATAHIMIK MATAKAW MATAKOT MATALAS MATALIM MATALINO MATAMAD MATAMIS
  MATANDA MATANGKAD MATANGOS MATAPANG MATAPAT MATAPOS MATARIK MATATAG MATAWA MATAWAG
  MATAWID MATAYOG MATIBAY MATIGAS MATIIS MATIMPI MATIMYAS MATINDI MATINGKAD MATINO MATIPID
  MATIPUNO MATIYAGA MATUBIG MATUGON MATULAD MATULIN MATULIS MATULOG MATULUNGIN MATUMBA
  MATUNAW MATUNOG MATUPAD MATUTO MATUWA MATUWID MAUHAW MAULAN MAULAP MAUNA MAUNAWAAN
  MAUNLAD MAUSISA MAUSOK MAUTAK MAWALA MAWILI MAYABANG MAYABONG MAYAMAN MAYAPOS MAYROON
  MAYUMI MEDALYA MEDISINA MENSAHE MERIENDA MIKROPONO MILAGRO MILITAR MILYON MINAHIN
  MINAMAHAL MINISTRO MINUTO MIRASOL MISYON MODERNO MONARKIYA MONUMENTO MORALIDAD MOTIBASYON
  MUKHANG MULING MUNISIPYO MUSIKA MUSIKAL MUSIKERO MUSLIM MUSTASA MUTYANG
  NABABASA NABAGO NABALIK NABANGGIT NABASA NABAWI NABIGLA NABIGYAN NABILANG NABILI
  NABUBUHAY NABUHAY NABUKSAN NABUO NADALA NADAMA NADAPA NADULAS NAGALAK NAGALAW NAGALIT
  NAGAMIT NAGANAP NAGARAL NAGASAWA NAGAWAN NAGBAGO NAGBALIK NAGBASA NAGBIGAY NAGBINTA
  NAGBUKAS NAGDALA NAGDASAL NAGDIWANG NAGDUSA NAGGAWA NAGHALO NAGHANAP NAGHANDA NAGHINTAY
  NAGHUGAS NAGING NAGISING NAGKAISA NAGKITA NAGLAKAD NAGLARO NAGLAYAG NAGLINIS NAGLUTO
  NAGMAHAL NAGMULA NAGPASA NAGPINTA NAGSALITA NAGSAMA NAGSAYAW NAGSIMULA NAGSULAT NAGTAGO
  NAGTALO NAGTANIM NAGTANONG NAGTAPOS NAGTAWA NAGTIPID NAGTULOG NAGTURO NAGULAT NAGUTOM
  NAHANAP NAHATID NAHAWAKAN NAHIGA NAHILO NAHIRAPAN NAHULI NAHULOG NAIBIGAY NAIBIGAN
  NAIIPON NAILIGTAS NAISIP NAISULAT NAITAGO NAITALA NAITAPON NAITAYO NAIWAN NAKAALAM
  NAKAALIS NAKAANGAT NAKAASA NAKABALIK NAKABASA NAKABIGAY NAKABILI NAKABUKAS NAKADALA
  NAKADAMA NAKAGAWA NAKAGISING NAKAHANAP NAKAHANDA NAKAHARAP NAKAHIGA NAKAHINGA NAKAHULI
  NAKAIN NAKAKAIN NAKAKITA NAKALAKAD NAKALAYA NAKALIGTAS NAKALIMOT NAKALIPAD NAKAMIT
  NAKANGITI NAKAPASOK NAKAPILI NAKAPUNTA NAKARAMDAM NAKARATING NAKARINIG NAKASAKAY NAKASAMA
  NAKASULAT NAKATAGO NAKATAPOS NAKATAYO NAKATIRA NAKATULOG NAKATULONG NAKAUPO NAKAUSAP
  NAKAWAN NAKAYAKAP NAKIKINIG NAKIKITA NAKILALA NAKINIG NAKITA NAKUHA NALABAS NALAGLAG
  NALAMAN NALAMIG NALAPIT NALIGAW NALIGO NALIGTAS NALIMUTAN NALIPAD NALIPAT NALUGI NALUNOD
  NALUTO NAMAHAL NAMALENGKE NAMAN NAMANGHA NAMASYAL NAMATAY NAMBILI NAMILI NAMIN NAMUHAY
  NAMULAT NAMUNGA NAMUNO NANAGINIP NANAHIMIK NANALANGIN NANALIG NANALO NANATILI NANGAKO
  NANGALAGA NANGARAP NANGGALING NANGGULO NANGHINGI NANGHIRAM NANGIBABAW NANGIGIL NANGISDA
  NANGULILA NANGUNA NANGYARI NANIGURO NANIRAHAN NANIWALA NANLALAMIG NANOOD NAPAGOD NAPAIYAK
  NAPAKABAIT NAPALAD NAPANSIN NAPATAY NAPAUNGOL NAPIGIL NAPILI NAPILITAN NAPINSALA NAPUNTA
  NAPUNO NARAMDAMAN NARATING NARINIG NARIRITO NARITO NAROROON NASABI NASAKTAN NASALUBONG
  NASAMBIT NASANAY NASARAPAN NASAWI NASAYANG NASILAYAN NASIRA NASUGATAN NASULAT NASUNOG
  NASUNOD NATAGPUAN NATAKOT NATALO NATAMASA NATANGGAP NATAPOS NATATAKOT NATAWA NATAWAG
  NATAWID NATIGIL NATIIS NATIKMAN NATIRA NATIYAK NATUBOS NATULALA NATULOG NATULOY NATUMBA
  NATUNAW NATUPAD NATUTO NATUWA NAUBOS NAUHAW NAUNA NAUNAWAAN NAUNLAD NAUPO NAUSAP NAWALA
  NAWALAN NAWILI NAYON NEGOSYO NEGOSYANTE NERBIYOS NGAYON NGIPIN NGITI NGITIAN NGIWI
  NGONGO NGUMITI NGUMUYA NGUNIT NGUYAIN NILAGA NILALANG NILALAMAN NILAMAN NILANG NILAPAG
  NILAPIT NILARO NILAYON NILIGTAS NILIKHA NILINIS NILIPAD NILIPAT NILUTO NINGAS NINGNING
  NINUNO NIPISAN NIRESPETO NITONG NIYAKAP NIYAYA NIYUGAN NOBELA NOBYEMBRE NOONG NORMAL
  NOTISYA NUBENTA NUMERO NUNGKA
  OBISPO OBLIGASYON OBRERO OKASYON OKTUBRE OKUPADO OKUPASYON OLYMPIADA OPENSIBA OPERASYON
  OPINYON OPISINA OPISYAL OPOSISYON OPTIMAL ORASAN ORASYON ORBITA ORDINARYO ORGANIKO
  ORGANISMO ORIHINAL ORKESTRA ORKIDYAS OSPITAL OTONOMIYA
  PAARALAN PABABA PABALAT PABALIK PABANGO PABAYA PABIGAT PABIGLA PABILIS PABILOG PABORITO
  PABRIKA PABUKSAN PABUYA PADALA PADALOY PADAMA PADAPAT PADATING PAGALAW PAGALIT PAGASA
  PAGAWIT PAGBABAGO PAGBALIK PAGBASA PAGBATI PAGBAYAD PAGBIGAY PAGBILI PAGBUKAS PAGBUO
  PAGDALA PAGDALAW PAGDAMI PAGDASAL PAGDATING PAGDIWANG PAGDUSA PAGGAWA PAGGISING PAGHALO
  PAGHANAP PAGHANDA PAGHANGA PAGHARAP PAGHATID PAGHAWAK PAGHILOM PAGHINGA PAGHINTAY PAGHIRAP
  PAGHUGAS PAGHUKOM PAGHULI PAGHULOG PAGIBIG PAGIGING PAGIIPON PAGIISIP PAGIKOT PAGILAG
  PAGINOM PAGISING PAGISIP PAGIYAK PAGKAIN PAGKAISA PAGKALAT PAGKALAYA PAGKAMIT PAGKANTA
  PAGKAPIT PAGKASAL PAGKASIRA PAGKATAO PAGKATAKOT PAGKATALO PAGKATAPOS PAGKATUTO PAGKATUWA
  PAGKAUBOS PAGKAWALA PAGKILALA PAGKILOS PAGKITA PAGKUHA PAGKULANG PAGLABAG PAGLABAN
  PAGLABAS PAGLAGAY PAGLAGDA PAGLAGO PAGLAHO PAGLAKAD PAGLAKAS PAGLAKI PAGLAMIG PAGLAPIT
  PAGLARO PAGLAYA PAGLAYAG PAGLAYO PAGLIBAN PAGLIBOT PAGLIGAW PAGLIGTAS PAGLIKHA PAGLIKOD
  PAGLIMOT PAGLINAW PAGLINIS PAGLINGKOD PAGLIPAD PAGLIPAS PAGLIPAT PAGLISAN PAGLUBOG
  PAGLUHA PAGLUHOD PAGLUKSA PAGLUKSO PAGLUNAS PAGLUNOD PAGLUSOB PAGLUTAS PAGLUTO PAGMAHAL
  PAGMASDAN PAGMULA PAGMULAT PAGNANAIS PAGNINILAY PAGNOOD PAGONG PAGPALA PAGPALIT PAGPANA
  PAGPANAW PAGPASA PAGPASOK PAGPATAWAD PAGPATAY PAGPATULOY PAGPAYAG PAGPIGIL PAGPILI
  PAGPILIT PAGPINTA PAGPUGAY PAGPUNA PAGPUNAS PAGPUNTA PAGPURI PAGPUTOK PAGPUTOL PAGSABI
  PAGSABOG PAGSAGIP PAGSAGOT PAGSAKAY PAGSAKIT PAGSAKOP PAGSALAMAT PAGSALIN PAGSALITA
  PAGSALO PAGSALUDO PAGSAMA PAGSAMBA PAGSANAY PAGSANIB PAGSASAKA PAGSASAMA PAGSAWI PAGSAYAW
  PAGSIBOL PAGSIGAW PAGSIKAP PAGSIKAT PAGSILANG PAGSILBI PAGSILIP PAGSIMBA PAGSIMULA
  PAGSINTA PAGSIPAG PAGSIRA PAGSISI PAGSUBOK PAGSUGOD PAGSUKAT PAGSUKO PAGSULAT PAGSULONG
  PAGSULPOT PAGSUMPA PAGSUNOD PAGSUNOG PAGSUPORTA PAGSURI PAGTABON PAGTAGAL PAGTAGO PAGTAGPO
  PAGTAHAN PAGTAHIMIK PAGTAKAS PAGTAKBO PAGTAKIP PAGTAKOT PAGTALO PAGTALON PAGTANGGAP
  PAGTANGGI PAGTANGGOL PAGTANGIS PAGTANIM PAGTANONG PAGTAPAT PAGTAPON PAGTAPOS PAGTAWA
  PAGTAWAD PAGTAWAG PAGTAWID PAGTAYO PAGTIBAY PAGTIGIL PAGTIIS PAGTIKIM PAGTINDA PAGTINDIG
  PAGTIPID PAGTIPON PAGTIRA PAGTITIG PAGTIWALA PAGTUBIG PAGTUBO PAGTUBOS PAGTUGMA PAGTUGON
  PAGTUGTOG PAGTULAD PAGTULAK PAGTULAY PAGTULOG PAGTULONG PAGTULOY PAGTUMBA PAGTUNAW
  PAGTUNGO PAGTUPAD PAGTURO PAGTUTOL PAGTUWA PAGUBOS PAGUHAW PAGULAN PAGULIT PAGUNAWA
  PAGUNLAD PAGUPO PAGUSAD PAGUSAP PAGUSIG PAGUWI PAGWAGI PAGWAKAS PAGWALA PAGWASAK PAGYABONG
  PAGYAKAP PAGYAMAN PAGYUKO PAHABA PAHALAGA PAHAMAK PAHANAP PAHANDA PAHARAP PAHAYAG
  PAHAYAGAN PAHIGIT PAHILAGA PAHILOM PAHINGA PAHINTULOT PAHIRAM PAHIRAP PAHIWATIG PAHIYA
  PAHULI PAHULOG PAIBABA PAIBIG PAIKOT PAILALIM PAILAW PAINOM PAINIT PAIPON PAISIP PAIWAN
  PAIWAS PAIYAK PAKABIT PAKAIN PAKALAT PAKALMA PAKAMAY PAKANTA PAKAPAL PAKAPIT PAKASAL
  PAKAWAL PAKAWALAN PAKIALAM PAKIBAKA PAKIKINIG PAKIKISAMA PAKIKITA PAKILALA PAKILIG
  PAKILOS PAKINABANG PAKINIG PAKINIS PAKIPOT PAKIRAMDAM PAKISAMA PAKITA PAKIUSAP PAKWAN
  PALABAN PALABAS PALABOK PALABOY PALAGAY PALAKAD PALAKAS PALAKA PALAKOL PALAKPAK PALALIM
  PALAMAN PALAMIG PALAMUTI PALAPAD PALAPAG PALAPIT PALARO PALARUAN PALASAP PALATAG PALAYAN
  PALAYAW PALAYO PALAYOK PALENGKE PALIBOT PALIBRE PALIGAW PALIGID PALIGSAHAN PALIGUAN
  PALIHAM PALIHIM PALIKAS PALIKHA PALIKOD PALIMOS PALINAW PALINIS PALIPAD PALIPARAN PALIPAS
  PALIPAT PALISTA PALITAW PALITAN PALIWANAG PALUBAG PALUBOG PALUGAW PALUGOD PALUHOD PALUKSO
  PALUNAS PALUSOT PALUTAS PALUTO PALUWAG PAMAHALAAN PAMALIT PAMANA PAMANTASAN PAMANTAYAN
  PAMARIL PAMATAY PAMAYPAY PAMBAHAY PAMBALANA PAMBANSA PAMBATAS PAMBATA PAMBAYAD PAMBIGAY
  PAMBILI PAMBIHIRA PAMBOLA PAMBUKAS PAMBURA PAMILYA PAMILYAR PAMIMILI PAMINSAN PAMINTA
  PAMITAGAN PAMPALASA PAMPALIGO PAMPANGA PAMPANG PAMPASAYA PAMPATIBAY PAMPUBLIKO PAMUKAW
  PAMULA PAMUNAS PAMUNLA PAMUNO PAMUNTA PAMUNUAN PAMUTOL PANABING PANABON PANADERYA PANAGINIP
  PANAGOT PANAHON PANAKAW PANAKIP PANAKOT PANALANGIN PANALIG PANALO PANAMA PANAMIT PANANALIG
  PANANALITA PANANAW PANANDA PANANIM PANAO PANAPAT PANAPOS PANATA PANATAG PANATIKO PANAUHIN
  PANAWAGAN PANAWID PANCIT PANDAIGDIG PANDAK PANDAMA PANDARAYA PANDAY PANDAYAN PANDEMYA
  PANDESAL PANDIWA PANGAKO PANGALAGA PANGALAN PANGALAWA PANGAMBA PANGARAL PANGARAP PANGASIWA
  PANGATLO PANGATNIG PANGAWIT PANGGULO PANGHALIP PANGHARAP PANGHULI PANGHULOG PANGIBABAW
  PANGIGIL PANGIL PANGILAG PANGILIN PANGINOON PANGISDAAN PANGIT PANGITAIN PANGKAT PANGKATAN
  PANGKULAY PANGKUSINA PANGLABAN PANGLABAS PANGLAKAS PANGLALAKI PANGLAW PANGLIGTAS PANGLINIS
  PANGLIPAD PANGLOKAL PANGLUBOG PANGLUNAS PANGLUTO PANGMASA PANGMUKHA PANGMUNDO PANGNGALAN
  PANGPANG PANGSABON PANGSARILI PANGSULAT PANGTAO PANGTULONG PANGTURO PANGULO PANGUNA
  PANGUNAHIN PANGUNITA PANGURI PANGWAKAS PANGYARI PANGYAYARI PANIBAGO PANIBUGHO PANIGURO
  PANIHAPON PANIKI PANILAW PANIMULA PANINDA PANINDIGAN PANINGIN PANINIRA PANINIWALA PANIPIS
  PANIRA PANIRAHAN PANIWALA PANLALAKI PANLALAMIG PANLASA PANLIBANGAN PANLINIS PANLIPUNAN
  PANLOKAL PANLUTO PANONOOD PANORAMA PANRADYO PANREHIYON PANSAKIT PANSARILI PANSIN PANSININ
  PANSIT PANSULAT PANTAHANAN PANTALAN PANTALON PANTAO PANTAS PANTASYA PANTAWID PANTAY
  PANTIG PANTING PANTULONG PANTURO PANUBIG PANUKALA PANULAT PANULUYAN PANUMPA PANUNUOD
  PANUNULAT PANUNUMPA PANUNUYO PANURI PANURO PANUTSA PAPAANO PAPABABA PAPABALIK PAPADATING
  PAPAGOD PAPALABAS PAPALAPIT PAPALAYO PAPALIT PAPANAW PAPASOK PAPATAY PAPATUNGO PAPAYA
  PAPAYAG PAPAYAPA PAPET PAPIGIL PAPILIT PAPINTA PAPUGAY PAPURI PAPUTOK PARAAN PARABULA
  PARADA PARADISO PARAISO PARALELO PARALISIS PARALUMAN PARANG PARANGAL PARATI PARATANG
  PARAYA PAREHA PAREHO PAREHAS PARIENTE PARIRALA PAROKYA PAROLA PARUPARO PARTIDO PARTIKULAR
  PARUSA PARUSAHAN PASABOG PASADA PASADO PASADOR PASAHE PASAHERO PASAKIT PASAKOP PASALAMAT
  PASALUBONG PASAMA PASAMANO PASAN PASANIN PASARAP PASARING PASAS PASAWAY PASAYA PASAYAW
  PASEO PASIBO PASIGAW PASIGLA PASIKAT PASIKLAB PASIKOT PASILAB PASILAW PASILIDAD PASILIP
  PASIMBA PASIMPLE PASIMUNO PASINAYA PASINGIT PASINTABI PASIPAG PASIRA PASISIMULA PASKO
  PASKUHAN PASLANG PASPAS PASPASAN PASTEL PASTOL PASTOR PASUBALI PASUBO PASUGALAN PASUGOD
  PASUKAN PASUKAT PASUKLI PASUKO PASULAT PASULONG PASULPOT PASUMPA PASUNDO PASUNOD PASUNOG
  PASUOT PASUPORTA PASURI PASUWAY PASYAL PASYALAN PASYENTE PATABA PATABING PATABON PATAG
  PATAGAL PATAGILID PATAGIN PATAGO PATAGOS PATAGPI PATAGPO PATAHAN PATAHIMIK PATAHOL PATAK
  PATAKAS PATAKBO PATAKDA PATAKIP PATAKOT PATALAS PATALASTAS PATALIM PATALO PATALON PATAMA
  PATAMAD PATAMBA PATAMIS PATAMPI PATAMPO PATANAW PATANDA PATANGGAP PATANGGI PATANGGOL
  PATANGIS PATANIM PATANOD PATANONG PATAPAK PATAPAL PATAPAT PATAPIK PATAPIS PATAPON PATAPOS
  PATARIK PATAS PATATAG PATATAK PATATAS PATAWA PATAWAD PATAWAG PATAWAS PATAWID PATAY
  PATAYAN PATAYIN PATAYO PATIBAG PATIBAY PATIBONG PATIBOK PATIGAS PATIGIL PATIIS PATIKIM
  PATIKOM PATILAD PATIMBA PATIMPALAK PATINAG PATINDA PATINDIG PATING PATINGIN PATINIG
  PATINTERO PATIPAK PATIPID PATIPIS PATIPON PATIRA PATITIG PATITIK PATIWARIK PATNUBAY
  PATOLA PATONG PATOTOO PATRON PATRULYA PATUBIG PATUBO PATUBOS PATUGMA PATUGON PATUGTOG
  PATUKOD PATUKSO PATULAD PATULAK PATULAY PATULIN PATULIS PATULOG PATULONG PATULOY PATUMBA
  PATUNAW PATUNAY PATUNGO PATUNOG PATUPAD PATURO PATUTOO PAUBAYA PAUBOS PAUHAW PAULAN
  PAULIT PAUNA PAUNAHAN PAUNAWA PAUNLAD PAUNLAKAN PAUPO PAUSAD PAUSAP PAUSIG PAUSOK
  PAUTANG PAUWI PAWAGAS PAWAKAS PAWALA PAWALAN PAWALIS PAWASAK PAWIKAN PAWISAN PAWISIN
  PAYABANG PAYABONG PAYAGAN PAYAKAP PAYAMAN PAYAPA PAYAPAIN PAYASO PAYATIN PAYONG PAYUHAN
  PAYUKO PEDERAL PEKLAT PELIGRO PELIKULA PENALTI PENDULO PENINSULA PENITENSYA PENSYON
  PENTAGON PEPINO PERLAS PERMANENTE PERMISO PERPEKTO PERSONA PERSONAL PERSONAHE PERWISYO
  PESETA PESIMISTA PESTE PESTISIDYO PETALYO PETISYON PETROLYO PIGHATI PIGILAN PIGING
  PIGLAS PIGMENTO PIGURA PIHIT PIHITIN PIITAN PIKIT PIKITIN PIKNIK PIKONIN PIKOTIN PIKSYON
  PIKTURA PILAKIN PILANTIK PILAS PILASIN PILAT PILAYIN PILDORAS PILIIN PILIKMATA PILING
  PILIPINO PILIPINAS PILIPIT PILITIN PILOSOPIYA PILOSOPO PILOTO PILYO PINGGAN PINGKIAN
  PINGKOT PINID PINIGIL PINILAK PINILAS PINILAY PINILI PINILIPIT PINILIT PININGAS PININO
  PININTA PININTURA PINIPIG PINIRITO PINISA PINISIL PINISAN PINITA PINITAS PINITO PINSALA
  PINSAN PINTADO PINTAS PINTASAN PINTIG PINTOR PINTUAN PINTURA PINUGAY PINUGOT PINUKAW
  PINUKOL PINUKPOK PINULA PINULAS PINULBOS PINULIDO PINULOT PINULPOL PINUNA PINUNAS PINUNDA
  PINUNLA PINUNO PINUNTA PINUNTO PINUPURI PINURGA PINURI PINUSOD PINUSTA PINUTIK PINUTOK
  PINUTOL PINUYAT PIONERO PIPETA PIPINO PIPIT PIRAMIDE PIRASO PIRATA PIRING PIRITO PIRMA
  PIRMADO PIRMAHAN PIRME PIRMIHAN PIRUETA PISARA PISAW PISIK PISIKAL PISIL PISILIN PISNGI
  PISON PISTA PISTAHAN PISTOLA PISTON PITADA PITAKA PITIK PITIKIN PITLAG PITONG PITOS
  PITSA PITSEL PITSO PITUHAN PIYANO PIYANISTA PIYAT PIYESTA PIYOK PIYON PLAKA PLAKADO
  PLAKARD PLANA PLANADO PLANETA PLANO PLANOHIN PLANTA PLANTADO PLANTASYON PLANTSA PLANTSADO
  PLANTSAHIN PLASA PLASMA PLASTADO PLASTIK PLATA PLATAPORMA PLATERO PLATINO PLATITO PLATO
  PLATON PLAWTA PLAYA PLAZA PLEBISITO PLEMA PLENO PLOMERO PLUMA PLUMAHE PLURAL PLUTO
  POBLASYON POBRE PODER PODEROSO POEMA POESYA POETA POKER POKUS POLAR POLARIDAD POLBO
  POLBORON POLEA POLEMIKA POLEN POLIGONO POLIO POLIS POLISA POLISYA POLITIKA POLITIKO
  POLKA POLONYA POLUSYON POMADA POMPA POMPONG POMPOSO PONDO PONDOHAN PONEMA PONETIKA
  POOK POON POOT POOTIN POPULASYON POPULAR PORCELANA PORMA PORMADO PORMAHAN PORMAL
  PORMALIDAD PORMULA PORMULARYO PORSYENTO PORTA PORTADA PORTAL PORTERO PORTIKO PORTUGAL
  POSAS POSASAN POSIBLE POSISYON POSITIBO POSPORO POSTA POSTAL POSTE POSTER POSTISO POSTRE
  POSTURA POTASIO POTENSYAL PRADERA PRAGMATIKO PRAKTIKA PRAKTIKAL PRAKTIS PRAKTISIN
  PRANGKA PRANGKISA PRANSES PRANSYA PRASKO PREDIKSYON PREFASYO PREHUWISYO PRELADO PRELUDYO
  PREMATURO PREMIYO PREMYADO PREMYO PRENDA PRENDADO PRENO PRENSA PRENSADO PREPARADO PRESA
  PRESENSYA PRESENTA PRESENTE PRESERBA PRESIDENTE PRESINTO PRESISYON PRESKO PRESO PRESYO
  PRESYOHAN PRESYON PRETENSYON PRIBADO PRIBILEHIYO PRIMA PRIMABERA PRIMADO PRIMAL PRIMARIA
  PRIMARIO PRIMERA PRIMERO PRIMITIBO PRIMO PRINSESA PRINSIPAL PRINSIPE PRINSIPYO PRINTA
  PRINTER PRIORIDAD PRISA PRISMA PRISYON PRISYONERO PRITO PRITUHIN PROBABLE PROBADO
  PROBAHAN PROBERBIYO PROBINSYA PROBLEMA PRODUKSYON PRODUKTO PRODYUSER PROPESOR PROPESORA
  PROPESYON PROPETA PROPESIYA PROGRAMA PROGRESIBO PROGRESO PROHIBIDO PROKLAMA PROLOGO
  PROMESA PROMINENTE PROMOSYON PROMOTOR PRONOSTIKO PRONTO PROPAGANDA PROPORSYON PROPOSISYON
  PROSA PROSESO PROSESYON PROSPEKTO PROSPERO PROTEKSYON PROTEKTADO PROTEKTOR PROTINA
  PROTESTA PROTOKOL PROTON PROTOTIPO PROVERBIO PROVISYON PROYEKTO PRUDENSYA PRUDENTE
  PRUEBA PRUTA PRUTAS PRUTASAN PRUWEBA PSALMO PSIKOLOHIYA PSIKOLOGO PUBLIKO PUBLISIDAD
  PUEBLO PUEDE PUERA PUERSA PUERTA PUERTO PUESTO PUGAD PUGADAN PUGAK PUGANTE PUGAY PUGAYAN
  PUGITA PUGON PUGOS PUGOT PUGOTIN PUGTO PUHUNAN PUKAW PUKAWIN PUKOL PUKOLIN PUKPOK
  PUKPOKIN PUKSA PUKSAIN PUKYUTAN PULAAN PULAHAN PULANG PULAS PULBOS PULGADA PULGAS PULIDO
  PULILAN PULING PULIS PULISYA PULITIKA PULITIKO PULMON PULMONYA PULONG PULOT PULOTIN
  PULPITO PULPOL PULSA PULSADO PULSERAS PULSO PULUBI PULUTAN PULUTIN PULUTONG PUMABABA
  PUMAGITNA PUMALAG PUMALAKPAK PUMALIGID PUMALIT PUMALPAK PUMANA PUMANAW PUMANIG PUMANIK
  PUMANTAY PUMASOK PUMATAK PUMATAS PUMATAY PUMATID PUMATOK PUMATOL PUMATONG PUMAYAG
  PUMAYAPA PUMAYAT PUMIGIL PUMIGLAS PUMIKIT PUMILA PUMILAS PUMILI PUMILIT PUMINDOT PUMINTA
  PUMINTIG PUMIPILI PUMIRMA PUMISA PUMISIL PUMITAS PUMITO PUMIYOK PUMUGAY PUMUGOT PUMUKAW
  PUMUKOL PUMUKPOK PUMULA PUMULAS PUMULOT PUMUNA PUMUNAS PUMUNDA PUMUNO PUMUNTA PUMUPUNTA
  PUMURI PUMUSTA PUMUTIK PUMUTOK PUMUTOL PUNAN PUNAS PUNASAN PUNDA PUNDAR PUNDASYON
  PUNDIDO PUNERARYA PUNGAY PUNGGO PUNGKOL PUNGOS PUNLA PUNLAAN PUNSO PUNTA PUNTAHAN PUNTAS
  PUNTERYA PUNTIRYA PUNTO PUNTOD PUNTOS PUNTUASYON PUNYAL PUPIL PUPITRE PUPUGAY PUPUNTA
  PUPURI PUPUTOK PUPUTOL PURGA PURGAHAN PURGATORYO PURIHIN PURISTA PUROK PURPURA PURSIGIDO
  PUSAKAL PUSALIT PUSAN PUSIT PUSLIT PUSOAN PUSOD PUSOK PUSON PUSONG PUSPOS PUSTA PUSTAHAN
  PUSTISO PUSTURA PUTAHE PUTAK PUTAKTI PUTAL PUTAT PUTIAN PUTIK PUTIKAN PUTING PUTLA
  PUTLAAN PUTOK PUTOKAN PUTOL PUTOLIN PUTOT PUTRI PUWANG PUWEDE PUWERA PUWERSA PUWERTA
  PUWERTO PUWESTO PUWING PUYAT PUYATAN PUYATIN PUYO PUYOD PUYOS
  RADIKAL RADYOHAN RAGASA RAHUYO RAKETA RAKETERO RAMADAN RAMBULAN RAMBUTAN RAMDAM RAMIHAN
  RAMPAHAN RANCHERO RANCHO RANGGO RANGYA RANSO RAPEL RAPIDO RARO RASISMO RASONABLE RASYON
  RASYONAL RATON RAYAHAN RAYOS RAYUMA REAKSYON REALIDAD REALISMO REALISTA REBALSA REBANADA
  REBATE REBELASYON REBELDE REBELYON REBERENDO REBERENSYA REBISA REBISADO REBISAHIN REBISYON
  REBOKASYON REBOLTO REBOLUSYON REBOTE REBULTO RECIBO RECITAL RECLAMO RECOMENDA RECORRIDO
  RECREASYON RECRUTA RECTA RECTANGULO RECTO RECUPERA RECURSO REDAKSYON REDEMPTOR REDENSYON
  REDONDO REDUKSYON REELEKSYON REFERENDO REFERENSYA REFINADO REFINERYA REFLEKSYON REFLEKTOR
  REFORMA REFORMADO REFORMADOR REFORMASYON REFORMISTA REFRAKSYON REFRAN REFRESKO REFUGIO
  REFUTA REGALA REGALO REGALOHAN REGATA REGENTE REGIMEN REGIYON REGIYONAL REGLA REGLAMENTO
  REGODON REGRESO REGULA REGULADO REGULADOR REGULAR REGULASYON REHASAN REHENTE REHIMEN
  REHISTRO REHISTRADO REHIYON REHIYONAL REINADO REINO REKADO REKISA REKISITO REKLAMADOR
  REKLAMO REKLUTA REKOMENDA REKOMPENSA REKORD REKORDER REKREASYON REKTA REKTANGGULO REKTITUD
  REKTOR REKUPERA REKURSO RELAKS RELAKSASYON RELASYON RELATIBO RELATO RELEBO RELEBANTE
  RELIHIYON RELIHIYOSO RELIKYA RELOHERO RELOSAN RELYEBO RELYENO REMATA REMATADO REMATE
  REMEDYO REMESA REMISYON REMODELA REMOLINO REMOLKE REMOTA REMOTO RENAL RENDA RENDIDO
  RENDISYON RENEGADO RENOBADO RENOBASYON RENTA RENTABLE RENTADO RENTAHAN RENTAS RENTERO
  RENUNSYA REORGANISA REPARA REPARADO REPARASYON REPARO REPARTO REPASO REPASOHIN REPELENTE
  REPENTE REPENTINO REPERTORYO REPETISYON REPIKE REPINADO REPINERYA REPLIKA REPOBLASYON
  REPOLYO REPORT REPORTAHE REPORTE REPORTER REPOSISYON REPOSO REPRENSYON REPRESENTA REPRESIBO
  REPRESKO REPRIMENDA REPRISA REPROBASYON REPROCHE REPTIL REPTILYA REPUBLIKA REPUBLIKANO
  REPULSA REPULSYON REPUTASYON REQUISA REQUISITO RESAKA RESCATE RESENYA RESERBA RESERBADO
  RESETA RESETAHAN RESIBIDO RESIBO RESIDENSYA RESIDENTE RESIDUO RESIGNA RESIGNADO RESIKLA
  RESIKLO RESINA RESIPROKO RESISTA RESISTOR RESITA RESITAL RESKATA RESKATE RESKYU RESOLBA
  RESOLUSYON RESONANSYA RESONANTE RESORT RESPALDO RESPETA RESPETABLE RESPETADO RESPETO
  RESPETOHIN RESPIRA RESPIRASYON RESPIRO RESPONDE RESPONDENTE RESPONSO RESPUESTA RESTA
  RESTANTE RESTAURA RESTAURANTE RESTO RESULTA RESULTADO RESUME RESUMEN RESUSITA RETABLO
  RETASO RETEN RETENSYON RETINA RETIRA RETIRADO RETIRASYON RETIRO RETOKA RETOKE RETORIKA
  RETORIKO RETORNO RETRAKSYON RETRASO RETRATISTA RETRATO RETRO RETSASO REUNION REUSA
  REVELA REVELASYON REVERENDO REVERENSYA REVERSA REVERSO REVISA REVISADO REVISION REVISOR
  REVISTA REVIVA REVIVAL REVOCASYON REVOLTA REVOLTOSO REVOLUSYON REVOLVER REYNADO REYNO
  RIBAL RIBALIDAD RIBERA RIBETE RIBON RIBOSOMA RIDICULO RIENDA RIESGO RIFA RIGIDO RIGODON
  RIGOROSO RINKON RIQUESA RITMIKO RITUAL RITWAL RIVALIDAD RIZAL RIZALINO ROBLE ROBOTIKA
  ROBUSTO ROCIO RODADA RODAJE RODEO RODILLA ROGASYON ROLLO ROMANCE ROMANSA ROMANSE ROMANTIKO
  ROMANO ROMBO ROMERO RONDAHAN RONDALLA RONDEAU RONDO RONKA RONKO ROPAJE ROPERO ROSADO
  ROSAL ROSARIO ROSARYO ROSCA ROSENDO ROSETAS ROSKA ROSKILYO ROSMARINO ROSTRO ROTARYO
  ROTASYON ROTONDA ROTULA ROTURA ROYALTI RUBI RUBLO RUBRIKA RUDIMENTO RUEDA RUEDO RUEGO
  RUFIAN RUGBY RUGIDO RUGOSO RUINA RUINADO RUINOSO RUISENOR RULETA RUMBA RUMBO RUMOR
  RUNA RUPTURA RURAL RUSO RUSYA RUTINA RUTINARYO
  SABADO SABAYAN SABIHIN SABIKIN SABIT SABITAN SABLAY SABLE SABOGAN SABONAN SABONG SABONGAN
  SABOR SABOTAHE SABOY SABROSO SABUGAN SABUKOT SABUNOT SABUNUTAN SABWATAN SACRAMENTO
  SADISTA SADYA SADYAIN SAFARI SAGABAL SAGADIN SAGALA SAGANA SAGANAIN SAGAPIN SAGASA
  SAGASAAN SAGAY SAGIGIL SAGILID SAGIPIN SAGISAG SAGITARIO SAGITSIT SAGKA SAGKAD SAGKO
  SAGLIT SAGMAW SAGOTAN SAGOY SAGPAW SAGRADO SAGUNSON SAGUPA SAGUPAAN SAGUTAN SAGUTIN
  SAGWA SAGWAD SAGWAN SAGWANAN SAHIG SAHIGAN SAHOD SAHOG SAHOGAN SAHURAN SAING SAINGAN
  SAIS SAKADA SAKAG SAKALIN SAKALI SAKALYE SAKAMAY SAKANG SAKATE SAKAYAN SAKBAT SAKBIBI
  SAKDAL SAKDALAN SAKIM SAKIMAN SAKITAN SAKITIN SAKLA SAKLANG SAKLAP SAKLAW SAKLAY SAKLOLO
  SAKMAL SAKMIT SAKOB SAKOL SAKONG SAKOPIN SAKOTE SAKRAMENTO SAKRIPISYO SAKRISTAN SAKRISTIYA
  SAKSI SAKSIHAN SAKTO SAKUNA SALAAB SALAAN SALAB SALABAT SALABID SALABIN SALABOK SALADA
  SALAGINTO SALAGUBANG SALAHIN SALAKAB SALAKAY SALAKAYIN SALAKOT SALAMANGKA SALAMANGKERO
  SALAMAT SALAMATAN SALAMBAW SALAMIG SALAMIN SALAMINAN SALAMUHA SALANG SALANGIN SALANGSANG
  SALANSAN SALANTA SALAPANG SALAPI SALAPIAN SALAPID SALAPING SALAPONG SALAWAHAN SALAWAL
  SALAWIKAIN SALAY SALAYSAY SALBA SALBAHE SALBAR SALBASYON SALBATANA SALBIDA SALDO SALERO
  SALIDA SALIGAN SALIGANG SALIGUTGOT SALIKOP SALIKSIK SALIKSIKIN SALILONG SALINAN SALING
  SALINGIT SALINLAHI SALINSING SALIPAWPAW SALISIHAN SALITA SALITAAN SALITAIN SALITANG
  SALITIN SALIW SALIWA SALIWAN SALMON SALMONELLA SALOKIN SALOMON SALONGA SALONGAN SALOOBIN
  SALPA SALPAK SALPOK SALTA SALTAN SALTIK SALUBONG SALUBUNGIN SALUDO SALUDOHAN SALUGAN
  SALUGPO SALUHAN SALUKBONG SALUKOY SALUKSOK SALUKYOT SALUMPUWIT SALUNGAT SALUNGATAN
  SALUNGO SALUNO SALUNSON SALUPO SALUPOT SALUSALO SALUTASYON SALUYO SALUYOT SALUYSOY
  SALVADOR SALVAJE SALVAR SALVASYON SAMAAN SAMAHAN SAMAHIN SAMAKATUWID SAMANTALA SAMAR
  SAMBAHAN SAMBAHIN SAMBAL SAMBALILO SAMBANG SAMBAT SAMBAYANAN SAMBIT SAMBITIN SAMBITLA
  SAMBOT SAMPAGA SAMPAGUITA SAMPAL SAMPALIN SAMPALOK SAMPAY SAMPAYAN SAMPOL SAMPUNG
  SAMPURADO SAMUT SAMUTSAMOT SAMYO SANATORIUM SANAYAN SANAYIN SANDAAN SANDAANG SANDAKOT
  SANDAL SANDALAN SANDALYAS SANDATA SANDATAHAN SANDIG SANDIGAN SANDOK SANDUGUAN SANGA
  SANGAAN SANGAHAN SANGALAN SANGAT SANGAY SANGAYON SANGGALANG SANGGANG SANGGOL SANGGUNI
  SANGGUNIAN SANGKA SANGKAL SANGKALAN SANGKAP SANGKATAN SANGKOT SANGKUTSA SANGLA SANGLAAN
  SANGLAY SANGOD SANGOL SANGOT SANGRE SANGSANG SANGYA SANHI SANIBAN SANIDAD SANITARYO
  SANITASYON SANLAHI SANLIBUTAN SANSALA SANSANG SANSKRITO SANTAN SANTELMO SANTIAGO
  SANTIGWAR SANTING SANTOL SANTUARIO SANTUARYO SAPAD SAPAGKAT SAPAKAN SAPAKAT SAPAKIN
  SAPAL SAPALA SAPALARAN SAPAN SAPANTAHAN SAPATA SAPATILYA SAPATOS SAPATIN SAPAW SAPAWAN
  SAPAY SAPILIT SAPILITAN SAPIN SAPINAN SAPIRO SAPITIN SAPLAD SAPLAK SAPLID SAPLOK SAPLOT
  SAPOKIN SAPOL SAPONG SAPOTE SAPOTIN SAPSAP SAPUHIN SAPUKIN SAPUL SAPULIN SAPUNIN SAPUPO
  SAPUTIN SARADO SARAGATE SARAHAN SARANG SARANGGOLA SARAPAN SARAPIN SARAY SARDA SARDINAS
  SARHENTO SARI SARILI SARILINAN SARILININ SARIMANOK SARING SARINGIT SARISARI SAROK SAROL
  SARONG SARSUWELA SARTEN SASABIHIN SASABOG SASAGIP SASAGOT SASAKAY SASAKYAN SASAMA SASAMBA
  SASANAY SASAPIT SASAYAW SASERDOTE SASTRE SATANAS SATELITE SATIN SATIRA SATIRIKO SATSAT
  SATSATAN SATURNO SATUWA SAUDI SAULAN SAULI SAULO SAULUHIN SAUNA SAWAAN SAWAY SAWAYIN
  SAWING SAWIT SAYAAN SAYAD SAYADAN SAYANG SAYANGIN SAYAP SAYAT SAYAW SAYAWAN SAYAWIN
  SAYOD SAYONARA SAYOTE SAYSAY SAYSAYAN SEBUANO SEDATIBO SEDIMENTO SEDISYON SEDUKSYON
  SEGRETO SEGUNDA SEGUNDO SEGUN SEGURA SEGURADO SEGURIDAD SEGURO SEIS SEKRETA SEKRETARYA
  SEKRETARYO SEKRETO SEKSYON SEKTA SEKTOR SEKULAR SEKUNDARYA SEKWENSYA SEKWESTRO SELADA
  SELAN SELANDA SELANG SELDA SELEBRA SELEBRANTE SELEBRASYON SELEBRIDAD SELEKSYON SELEKTIBO
  SELENIO SELERYO SELESTYAL SELIBATO SELOFAN SELOS SELOSA SELOSO SELOTEYP SELULA SELULAR
  SELULOSA SELULOID SEMANA SEMANAL SEMANARYO SEMANTIKA SEMAPORO SEMBLANTE SEMBRADO SEMENTADO
  SEMENTERYO SEMENTO SEMESTRE SEMESTRAL SEMIFINAL SEMINAR SEMINARIO SEMINARISTA SEMINARYO
  SEMITA SEMOLINA SENADO SENADOR SENAKULO SENAL SENALES SENARYO SENDA SENDERO SENIL
  SENILIDAD SENORA SENORITA SENORITO SENSASYON SENSIBLE SENSITIBO SENSO SENSOR SENSORY
  SENSUAL SENSURA SENSURADO SENTENARYO SENTENSYA SENTENSYADO SENTIDO SENTIMETRO SENTIMIENTO
  SENTIMYENTO SENTINELA SENTIR SENTRAL SENTRI SENTRO SENYA SENYAL SENYALES SENYAS SENYASAN
  SENYOR SENYORA SENYORITA SENYORITO SEPARADO SEPARASYON SEPIYA SEPTIKO SEPTYEMBRE SEPULKRO
  SEPULTURA SEQUELA SERAFIN SERAMIKA SERBESA SERBESERYA SERBIDOR SERBIDORA SERBILYETA
  SERBISYO SEREMONIA SEREMONYA SEREMONYAL SERENATA SERENIDAD SERENO SERGENTE SERIAL SERIE
  SERINGA SERIO SERIOSO SERMON SERMONAN SEROTONINA SERPENTINA SERPIYENTE SERRADURA SERRANIA
  SERRANO SERTIPIKA SERTIPIKADO SERTIPIKO SERVIDOR SERVICIO SERVIL SERVILLETA SERYOSO
  SESENTA SESION SESYON SETENTA SETRO SETYEMBRE SEVERA SEVERIDAD SEVERO SEVILLA SEXTA
  SEXTO SHAMPOO SHAWARMA SHERIFF SIAPAO SIBAKIN SIBATIN SIBIKA SIBIKO SIBIL SIBILISADO
  SIBILYAN SIBOG SIBOLAN SIBUG SIBUGAY SIBUYAS SIDHI SIDING SIDLAN SIDLANGAN SIDRA SIESTA
  SIETE SIGAAN SIGABO SIGALOT SIGANG SIGARILYO SIGASIG SIGAT SIGAWAN SIGAY SIGBO SIGEBAN
  SIGID SIGING SIGLAAN SIGLAHAN SIGLANG SIGLAP SIGMA SIGNAL SIGNATARYO SIGNATURA SIGNIFIKA
  SIGNO SIGPO SIGRA SIGSA SIGUE SIGURA SIGURADO SIGURADUHIN SIGURIDAD SIGURISTA SIGURO
  SIGWA SIGWADA SIHAG SIKAD SIKAL SIKAPAN SIKAPIN SIKATAN SIKDO SIKHAY SIKIL SIKILIN SIKIP
  SIKIPAN SIKIT SIKLAB SIKLABAN SIKLAT SIKLOT SIKMAT SIKMURA SIKOAN SIKOHIN SIKOLOHIYA
  SIKOLOHIKO SIKOLOGO SIKOPIN SIKOT SIKRETO SIKSIK SIKSIKAN SIKSIKIN SIKUHAN SIKWAT SIKWATIN
  SILABAN SILABARYO SILABI SILABO SILAG SILAHIS SILAKBO SILAM SILANG SILANGAN SILANGANIN
  SILAP SILAT SILAWAN SILAWIN SILAY SILAYAN SILBATO SILBIHAN SILENSYO SILIDAN SILIHAN
  SILIKON SILINDRO SILING SILIPIN SILIT SILOG SILOHISMO SILONG SILONGAN SILOS SILUETA
  SILYAR SILYON SILYONES SIMANGOT SIMBAHAN SIMBAHIN SIMBANG SIMBOLO SIMBOLIKO SIMBOLISMO
  SIMEN SIMENTO SIMETRI SIMETRIKA SIMETRIKO SIMETRIYA SIMILAR SIMILARIDAD SIMILITUD SIMING
  SIMOT SIMOTIN SIMPAN SIMPATIYA SIMPATIKO SIMPATIKA SIMPLE SIMPLENG SIMPLISIDAD SIMPLIFIKA
  SIMPOSYUM SIMPTOMA SIMULA SIMULACRO SIMULAIN SIMULAN SIMULAT SIMULASYON SIMULTANEO SIMUNO
  SIMUY SIMYENTO SINABAWAN SINABI SINABOG SINABON SINABOY SINAGAN SINAGIP SINAGOGA SINAGOT
  SINAKAL SINAKAY SINAKIT SINAKMAL SINAKOP SINAKTAN SINALAG SINALAKAY SINALANG SINALANTA
  SINALAT SINALI SINALIG SINALIN SINALITA SINALO SINALOK SINALUBONG SINAMA SINAMAHAN
  SINAMBA SINAMBIT SINAMPAL SINAMPAY SINANAY SINANDAL SINANGLA SINANGAG SINANIB SINAPAK
  SINAPAT SINAPIT SINAPOK SINAPOT SINARADO SINARAP SINARIWA SINASABI SINASAKYAN SINASAMA
  SINASAMBA SINASAYAW SINAT SINAW SINAYA SINAYANG SINAYAW SINDI SINDIHAN SINDIKATO SINDIL
  SINDOL SINEGUELAS SINEHAN SINEMA SINERO SINGA SINGAHAN SINGAW SINGAWAN SINGGALONG SINGGIT
  SINGHAL SINGHOT SINGHUTIN SINGIL SINGILIN SINGIT SINGITAN SINGKAD SINGKAMAS SINGKAW
  SINGKI SINGKIL SINGKIT SINGKO SINGKOT SINGLALIM SINGLAKI SINGLAPIT SINGLAYO SINGNING
  SINGOT SINGSING SINGTUNOG SINGULAT SINGULAR SINIBAK SINIBAT SINIBOL SINIGANG SINIGAW
  SINIGLA SINIKAP SINIKAT SINIKOP SINILAB SINILAW SINILBI SINILID SINILIP SINILONG SINIMBA
  SINIMULAN SINING SININGIL SININTA SINIPAG SINIPAT SINIPOL SINIPON SINIPOT SINIRA SINIRAAN
  SINISANTE SINISI SINISIGAW SINISIKAP SINISILIP SINISIRA SINISISI SINISITA SINITA SINOK
  SINOMAN SINONIMO SINOPSIS SINOSINO SINTAHAN SINTAKSIS SINTAS SINTESIS SINTETIKO SINTIDO
  SINTOMAS SINTUNADO SINTURON SINTURONAN SINUBOK SINUBUKAN SINUGA SINUGAL SINUGAT SINUGATAN
  SINUGBA SINUGOD SINUKAD SINUKAT SINUKLAY SINUKLI SINUKLIAN SINUKO SINUKOB SINUKUAN
  SINULAT SINULATAN SINULID SINULONG SINULOK SINULOT SINULOY SINUMAN SINUMBA SINUMPA
  SINUNDO SINUNOD SINUNOG SINUOT SINUPIL SINUPORTA SINUPOT SINURI SINUSUBOK SINUSULAT
  SINUSUNOD SINUSUNOG SINUSURI SINUTLA SINUWAY SINUYOD SINUYO SIOPAO SIPAAN SIPAGAN SIPAIN
  SIPAK SIPATIN SIPING SIPIT SIPITIN SIPLA SIPLAD SIPOK SIPOLAN SIPONIN SIPOTIN SIPRES
  SIRAAN SIRAIN SIRAM SIRANG SIRENA SIRENATA SIRING SIRINGA SIRKO SIRKULASYON SIRKULO
  SIRKUS SIROK SIROKO SIRUHANO SIRUHIYA SISANTE SISID SISIDIN SISIDLAN SISIG SISIHAN
  SISIHIN SISIK SISIKAP SISILIP SISIMULAN SISIP SISIRAIN SISIRIT SISIW SISMA SISMOGRAFO
  SISNE SISTA SISTEMA SISTEMATIKO SISTER SISTERNA SITAHIN SITASYON SITAW SITIO SITRO
  SITRUS SITUWASYON SITYO SIWALA SIWANG SIYAM SIYAMAN SIYANG SIYAP SIYASAT SIYASATIN
  SIYENTO SIYEP SIYESTA SIYETE SIYOKOY SIYOKTONG SIYOPAO SIYUDAD SIYUDADANO SOBRADO
  SOBRANG SOBRAHAN SOBRINO SOBRINA SODIO SOFA SOFTBALL SOKORRO SOKRATES SOLANA SOLAS
  SOLDADO SOLDADOR SOLDADURA SOLDAHAN SOLEDAD SOLEMNE SOLEMNIDAD SOLERA SOLIDARIDAD SOLIDO
  SOLILOKYO SOLISITA SOLISITUD SOLISTA SOLITARYO SOLOHIN SOLOMON SOLONG SOLSTISYO SOLTA
  SOLTERO SOLTERA SOLUSYON SOLUSYONAN SOLUTO SOLVENTE SOMATIKO SOMBRA SOMBRERO SONATA
  SONDA SONDEO SONETO SONIDO SONORA SONORIDAD SONORO SONRISA SOPAS SOPERA SOPLADO SOPLADOR
  SOPLO SOPOR SOPORTA SOPRANO SORBETERO SORBETES SORDINA SORDO SORIA SORPRESA SORPRESAHIN
  SORTEO SORTIHA SOSIALISMO SOSIALISTA SOSIEDAD SOSIOLOHIYA SOSIOLOGO SOSPECHA SOSPECHOSO
  SOSPEK SOSPEKTO SOSTENER SOSTENIDO SOSTENTO SOSYAL SOSYALISMO SOSYALISTA SOSYEDAD
  SOSYOLOHIYA SOSYOLOGO SOTANA SOTANGHON SOTEA SOTIL SOTTO SOVIET SPAGHETTI SPANISH
  SUBALIT SUBASTA SUBAYBAY SUBAYBAYAN SUBDIVISYON SUBHETIBO SUBHETO SUBIC SUBIDO SUBIT
  SUBITO SUBJETIBO SUBJETO SUBLI SUBLIMASYON SUBLIME SUBMARINO SUBMISYON SUBOKAN SUBORDINADO
  SUBPOENA SUBSIDYO SUBSOIL SUBSTANSYA SUBSTITUTO SUBSTRATO SUBTERRANEO SUBTIL SUBTOTAL
  SUBTRAKSYON SUBUKAN SUBUKIN SUBURBIO SUBVERSIBO SUBVERSYON SUDAN SUDLAY SUDLONG SUDOKU
  SUDOR SUDOROSO SUDSOD SUECO SUEGRA SUEGRO SUELA SUELAS SUELDO SUELO SUENO SUERO SUERTE
  SUETER SUFICIENTE SUFIJO SUFRAGIO SUFRE SUGAAN SUGAK SUGALAN SUGALERO SUGAPA SUGATAN
  SUGATIN SUGBA SUGBO SUGBOANON SUGI SUGID SUGIGIL SUGILANON SUGILIN SUGING SUGLA SUGLAY
  SUGLO SUGNAY SUGODIN SUGOK SUGOT SUGPA SUGPO SUGPUIN SUGSOG SUGTONG SUGUIN SUGURAN
  SUHAY SUHETIBO SUHETO SUHOL SUHOLAN SUHULAN SUKAAN SUKAB SUKAL SUKALAN SUKAM SUKATAN
  SUKATIN SUKBIT SUKDULAN SUKIAN SUKLAM SUKLIAN SUKLOB SUKLUBAN SUKOL SUKOT SUKOAN SUKSOK
  SUKSUKIN SUKUBAN SUKULAN SULAD SULAK SULAM SULAMBI SULANG SULAP SULAPI SULATAN SULATIN
  SULAW SULAY SULAYAN SULAYMAN SULBAD SULDA SULDO SULEMAN SULFA SULFATO SULFURO SULIB
  SULID SULIG SULIHAN SULIN SULING SULIP SULIRAD SULIRANIN SULIT SULITIN SULOAN SULOD
  SULOG SULONG SULOT SULPA SULPAT SULPOT SULPUKIN SULSI SULSIHAN SULSOL SULSULAN SULTAN
  SULTANATO SULUAN SULUG SULUK SULUP SULUSYON SUMABAK SUMABAY SUMABIT SUMABLAY SUMABOG
  SUMAGAD SUMAGAP SUMAGASA SUMAGIP SUMAGOT SUMAGUPA SUMAGWAN SUMAKAY SUMAKIM SUMAKLAW
  SUMAKLO SUMAKLOLO SUMAKOP SUMAKSI SUMALA SUMALAKAY SUMALAMAT SUMALANG SUMALAT SUMALI
  SUMALIG SUMALIN SUMALITA SUMALO SUMALOK SUMALUBONG SUMALUNGAT SUMAMA SUMAMBA SUMAMBIT
  SUMAMPAL SUMAN SUMANAY SUMANDAL SUMANGA SUMANGAYON SUMANGGUNI SUMANGLA SUMANIB SUMAPAK
  SUMAPAT SUMAPIT SUMAPOK SUMAPOT SUMARA SUMARAP SUMARILI SUMARIWA SUMARYO SUMASABI
  SUMASAKAY SUMASAMA SUMASAMBA SUMASAYAW SUMATRA SUMAWA SUMAWAY SUMAWI SUMAYAD SUMAYANG
  SUMAYAW SUMBANG SUMBAT SUMBATAN SUMBI SUMBING SUMBO SUMBONG SUMBUNGAN SUMERIO SUMIBAK
  SUMIBAT SUMIBOL SUMIGAW SUMIGLA SUMIKAD SUMIKAP SUMIKAT SUMIKLAB SUMIKOP SUMIKSIK
  SUMILAB SUMILANG SUMILAW SUMILAY SUMILBI SUMILID SUMILIP SUMILONG SUMIMANGOT SUMIMBA
  SUMIMOT SUMIMULA SUMINAG SUMINDI SUMINGA SUMINGAW SUMINGHOT SUMINGIL SUMINGIT SUMINOK
  SUMINTA SUMIPA SUMIPAG SUMIPAT SUMIPING SUMIPOL SUMIPOT SUMIRA SUMIRIT SUMISI SUMISID
  SUMISIGAW SUMISIKAT SUMISILIP SUMISIRA SUMISISI SUMISITA SUMITA SUMIYAP SUMOBRA SUMPAAN
  SUMPAIN SUMPAK SUMPAL SUMPANG SUMPAT SUMPING SUMPIT SUMPO SUMPONG SUMPOT SUMSOG SUMUBOK
  SUMUGA SUMUGAL SUMUGAT SUMUGBA SUMUGOD SUMUKAD SUMUKAT SUMUKBIT SUMUKLAM SUMUKLI SUMUKO
  SUMUKOB SUMUKOL SUMUKSOK SUMULAT SUMULIT SUMULONG SUMULOT SUMULOY SUMULPOT SUMULSI
  SUMULSOL SUMUMPA SUMUNDO SUMUNGAB SUMUNGAW SUMUNGIT SUMUNGKIT SUMUNGKO SUMUNOD SUMUNOG
  SUMUNTOK SUMUOB SUMUONG SUMUOT SUMUPIL SUMUPLONG SUMUPORTA SUMUPOT SUMURI SUMUROG
  SUMURONG SUMUSOG SUMUSOK SUMUSON SUMUSOP SUMUSUBOK SUMUSULAT SUMUSUNOD SUMUSUNOG SUMUSURI
  SUMUTLA SUMUWAY SUMUYOD SUMUYO SUNAN SUNANG SUNATA SUNDAL SUNDALO SUNDAN SUNDANG SUNDO
  SUNDOAN SUNDOT SUNDUTIN SUNGAB SUNGAD SUNGAG SUNGALNGAL SUNGAW SUNGAY SUNGAYAN SUNGGAB
  SUNGGABAN SUNGGO SUNGIT SUNGKA SUNGKI SUNGKIT SUNGKITIN SUNGKO SUNGO SUNGOT SUNGSANG
  SUNGSOG SUNGSOL SUNGSONG SUNODAN SUNOGAN SUNOGIN SUNOK SUNONG SUNOT SUNTOK SUNTOKAN
  SUNTOKIN SUNUD SUNUGIN SUNUGAN SUNURAN SUOB SUOBAN SUONG SUONGIN SUOT SUOTAN SUOTIN
  SUPAK SUPALPAL SUPERHERO SUPERIOR SUPERMAN SUPERVISOR SUPILIN SUPLA SUPLADA SUPLADO
  SUPLE SUPLEMENTO SUPLIKA SUPLONG SUPORTA SUPORTADO SUPORTAHAN SUPOSISYON SUPOTAN SUPREMA
  SUPREMO SUPRESYON SUPRIMA SUPRIMIDO SUPSOP SUPSUPIN SURAL SURAT SURAY SURAYAN SURBAN
  SURCO SURENA SURENO SURIAN SURIIN SURIKAT SUROG SUROK SURONG SUROT SUROTONG SURPLUS
  SURPRESA SURREAL SURTIDO SURUAN SUSAN SUSANA SUSEPTIBLE SUSI SUSIAN SUSIIN SUSMARYOSEP
  SUSOAN SUSOG SUSON SUSONG SUSOP SUSOT SUSPEK SUSPEKTO SUSPENDE SUSPENDIDO SUSPENSYON
  SUSPIRO SUSTANSYA SUSTANSYADO SUSTENTO SUSTITUTO SUSUBOK SUSUGOD SUSUKAT SUSUKO SUSULAT
  SUSULONG SUSUMPA SUSUNDO SUSUNOD SUSUNOG SUSUOT SUSUPORTA SUSURI SUSUWAY SUTAK SUTAN
  SUTANA SUTANGHON SUTERA SUTIL SUTLA SUTRA SUTURA SUWAG SUWAGAN SUWAIL SUWAK SUWAL SUWAM
  SUWAN SUWANG SUWAPANG SUWAR SUWAS SUWAT SUWATO SUWAY SUWAYIN SUWEKO SUWELAS SUWELDO
  SUWELO SUWERO SUWERTE SUWERTEHIN SUWETER SUWI SUWIG SUWIL SUWIT SUWITIK SUYAAN SUYAIN
  SUYODIN SUYUAN SUYUIN
  TABAKO TABANG TABANGAN TABASAN TABING TABLADO TABLETA TABLERO TABONAN TABOY TABURETE
  TACLOBAN TADHANA TADTAD TADTARIN TADYAK TADYANG TAGALOG TAGAPAYO TAGAPUNO TAGARAW TAGAS
  TAGAYTAY TAGBILARAN TAGHOY TAGILID TAGINIT TAGISAN TAGLAY TAGLAYIN TAGLIGTAS TAGLUBOG
  TAGPIAN TAGPUAN TAGPUIN TAGSIBOL TAGSULOK TAGTAG TAGUAN TAGUBILIN TAGUIG TAGULAN TAGUMPAY
  TAGURI TAGUYOD TAHAKIN TAHANAN TAHANIN TAHASAN TAHIAN TAHIIN TAHIMIK TAHOLAN TAHONG
  TAIMTIM TAINGA TAISAN TAIWAN TAKALAN TAKALIN TAKASAN TAKASIN TAKBOHAN TAKBUHAN TAKBUHIN
  TAKDAAN TAKDANG TAKILID TAKILYA TAKIPAN TAKIPIN TAKIPSILIM TAKLOB TAKLUBAN TAKMAN
  TAKONG TAKOTIN TAKPAN TAKSI TAKSIL TAKSILAN TAKTAK TAKTIKA TAKWIL TALAAN TALAARAWAN
  TALABA TALAGA TALAGANG TALAHIB TALAKAY TALAKAYAN TALAKAYIN TALAMAK TALAMBUHAY TALAMPAS
  TALANGKA TALAPIA TALAPYA TALASAN TALASTAS TALATA TALAWAN TALAYTAY TALBOG TALBOS TALENTO
  TALIBA TALIBONG TALIKALA TALIKOD TALILONG TALIMA TALING TALINGHAGA TALINO TALIPAPA
  TALISAY TALISMAN TALIWAS TALONAN TALONG TALOSIN TALPAK TALSIK TALUKBONG TALULOT TALUNAN
  TALUNIN TALYER TAMADIN TAMANG TAMARAW TAMARINDO TAMASA TAMBAK TAMBAL TAMBALAN TAMBAN
  TAMBANG TAMBAT TAMBAY TAMBAYAN TAMBOK TAMBOL TAMBOR TAMBORIN TAMBULI TAMBUTSO TAMING
  TAMISAN TAMISIN TAMPAK TAMPAL TAMPALASAN TAMPANG TAMPOK TAMPOL TAMPON TANAGA TANAWAN
  TANAWIN TANDAAN TANDANG TANDAY TANDING TANDOK TANGAD TANGGAL TANGGALIN TANGGAP TANGGAPIN
  TANGGI TANGGIHAN TANGGIS TANGGOL TANGHAL TANGHALAN TANGHALI TANGHALIAN TANGIS TANGISAN
  TANGKA TANGKAD TANGKAL TANGKAP TANGKAS TANGKAT TANGKAY TANGKI TANGKILIK TANGKOD TANGKOL
  TANGLAD TANGLAW TANGOS TANIKALA TANIMAN TANIMIN TANKE TANKERO TANONG TANONGIN TANSAN
  TANSI TANSO TANTAN TANTIYA TANYAG TAONAN TAONG TAPAKAN TAPALAN TAPANG TAPATAN TAPATIN
  TAPAYAN TAPIKIN TAPILOK TAPING TAPISAN TAPONAN TAPOSIN TAPSI TAPSILOG TAPYAS TARANG
  TARAY TARDE TAREA TARIK TARING TARLAC TARSIER TARTAN TATAGAN TATAGIN TATAKAN TATAL
  TATANG TATLO TAUHAN TAUNAN TAWADIN TAWAGAN TAWAGIN TAWAS TAWIDIN TAYAAN TAYOG TAYONG
  TAYTAY TEATRO TEKNIKO TEKSTO TELEBISYON TELEFONO TELEGRAFO TELEGRAMA TELEPATIYA TELEPONO
  TELESKOPYO TEMATIKO TEMPERA TEMPESTAD TEMPLADO TEMPLO TEMPORAL TEMPRANO TENDENSYA TENDERO
  TENDON TENEDOR TENGAHAN TENIENTE TENISTA TENSYON TENTAKULO TENTASYON TENTATIBO TEOKRASYA
  TEOLOHIYA TEOLOGO TEOREMA TEORYA TERAPYA TERAPISTA TERASA TERIBLE TERITORYO TERMAL
  TERMINA TERMINADO TERMINAL TERMINO TERMOMETRO TERMOS TERMOSTATO TERRACOTA TERRAZA
  TERREMOTO TERRENO TERRESTRE TERRITORIO TERROR TERRORISMO TERRORISTA TERSERA TERSERO
  TERTULYA TESORERO TESORO TESTAMENTO TESTIGO TESTIMONYO TETANO TETANUS TEXTIL TEXTURA
  TIBAGIN TIBAYAN TIBAYIN TIBOK TIDAL TIDAS TIGANG TIGASAN TIGASIN TIGILAN TIGILIN TIGRESA
  TIHAYA TIISAN TIISIN TIKBALANG TIKET TIKIM TIKIMAN TIKLOP TIKMAN TIKOY TIKTAK TIKWAS
  TILADIN TILAPIA TILAPYA TILDE TILING TILOS TIMAWA TIMBA TIMBANG TIMBANGAN TIMBANGIN
  TIMBOG TIMBOK TIMBUL TIMBUWANG TIMID TIMIG TIMOG TIMON TIMONEL TIMPAK TIMPALAK TIMPANG
  TIMPIAN TIMPIIN TIMUGAN TIMYAS TINAGIN TINAPA TINAPAY TINDAHAN TINDAK TINDERA TINDERO
  TINDI TINDIG TINDIGAN TINGGA TINGGAL TINGGI TINGIN TINGINAN TINGKAD TINGKAL TINGKAT
  TINGKOD TINGNAN TINIDOR TINIG TINIK TINIKLING TINOLA TINTA TINTADO TINTAHAN TIPAKLONG
  TIPAN TIPANAN TIPID TIPIDIN TIPIS TIPISIN TIPON TIPONIN TIPUNAN TIRADA TIRADOR TIRAHAN
  TIRAM TIRANO TIRIK TIRIS TIRISIN TISAY TISIK TISOD TISODIN TISOY TITAN TITIG TITIGAN
  TITIK TITIKAN TITULAR TITULO TIWALA TIWALAAN TIWALAG TIWARIK TIWASAY TIYAGA TIYAGAIN
  TIYAK TIYAKIN TIYAN TOCINO TODOS TOGE TOKADOR TOKWA TOLDO TOLEDO TOLERA TOLERABLE
  TOLERANSYA TOLERANTE TOMADOR TOMATE TOMATES TOMBOLA TONADA TONAL TONDO TONEL TONELADA
  TONIKA TONIKO TONSIL TONSILITIS TONTO TOPASYO TOPIKO TOPOGRAPIYA TORAKS TOREADOR TOREO
  TORERO TORMENTA TORMENTO TORNADO TORNEO TORNIKETE TORNILYO TORON TORONJA TOROTOT TORPEDO
  TORPESA TORREON TORRENTE TORTA TORTILYA TORTOLA TORTUGA TORTURA TOSINO TOSTADA TOSTADO
  TOSTADOR TOTALIDAD TOTEM TOTOO TOTOONG TOTOY TOYONG TRABA TRABAHADOR TRABAHO TRABAHUHIN
  TRADISYON TRADISYUNAL TRADUKSYON TRAGEDYA TRAGIKO TRAHEDYA TRAHIKO TRAIDOR TRAILER
  TRAKTOR TRAMA TRAMPA TRAMPOLIN TRAMVIA TRANCE TRANGKA TRANGKAHAN TRANGKASO TRANGKILO
  TRANSAKSYON TRANSFORMA TRANSFUSYON TRANSISYON TRANSIT TRANSITIBO TRANSLASYON TRANSMISYON
  TRANSMITER TRANSPIRA TRANSPLANTA TRANSPORTE TRANSVERSAL TRANVIA TRAPAL TRAPESYO TRAPIK
  TRAPIKO TRAPOHAN TRASLADO TRASPASO TRASPORTE TRASTO TRASTORNO TRATADO TRAUMA TRAUMATIKO
  TRAVESIA TRAYDOR TRAYEKTORYA TREBOL TREINTA TREMENDO TRENA TRENSA TRENSADO TRES TRESE
  TRETA TRIADA TRIANGGULO TRIANGULO TRIBO TRIBU TRIBUNA TRIBUNAL TRIBUTO TRICYCLE TRIDENTE
  TRIGO TRILOGIYA TRILYON TRIMESTRE TRINIDAD TRINITY TRINO TRIO TRIPAS TRIPLE TRIPODE
  TRIPULANTE TRISIKEL TRISIKLO TRISTE TRISTESA TRITON TRIUNFO TRIVIAL TROFEO TROGLODITA
  TROIKA TROLEBUS TROMBA TROMBON TROMPA TROMPETA TROMPO TRONGKO TRONO TROPA TROPICAL
  TROPIKAL TROPIKO TROSO TROTE TROUPE TROYANO TRUCHA TRUENO TRUFFLE TRUKO TRUMPETA TRUMPO
  TSAA TSAKA TSALEKO TSAMBA TSAMPORADO TSAMPURADO TSANEL TSANSA TSAPA TSAPSUY TSARINA
  TSART TSARTER TSASIS TSATSA TSEKE TSEKAP TSEKLIST TSELERYO TSELO TSERI TSERIF TSESA
  TSIKA TSIKAHAN TSIKEN TSIKITING TSIKLET TSIKLON TSIKO TSIKOT TSILOG TSIMENEYA TSIMIS
  TSIMOSA TSIMOSO TSINA TSINELAS TSINITA TSINITO TSINO TSINOY TSIPON TSIPS TSIRIT TSIRKUS
  TSISMIS TSISMOSA TSISMOSO TSITSARON TSITSIRYA TSOKARAN TSOKOLATE TSONGO TSOPER TSOPSUY
  TSORISO TSUBIBO TSUKI TSUNAMI TSUPERA TSUPERO TSUPON TSURA TUBERO TUBIGAN TUBIGIN
  TUBOSIN TUDLA TUGIS TUGMAAN TUGONAN TUGONIN TUGPA TUGTOG TUGTOGAN TUGTOGIN TUHOD
  TUHOG TUHOL TUKLAP TUKLAS TUKLASIN TUKMOL TUKOD TUKOY TUKSOHIN TUKTOK TULAAN TULADIN
  TULAKIN TULALA TULANG TULARAN TULAYAN TULDOK TULIG TULIGSA TULIGSAIN TULINAN TULINGAN
  TULIP TULIRO TULISAN TULISIN TULOGAN TULONG TULONGAN TULOS TULOYAN TULUNGAN TULUS
  TULYA TUMABA TUMABIG TUMABLA TUMABON TUMAGAL TUMAGO TUMAGOS TUMAGPI TUMAGPO TUMAHAN
  TUMAHIMIK TUMAHOL TUMAKAS TUMAKBO TUMAKDA TUMAKIP TUMAKOT TUMALAS TUMALIM TUMALO TUMALON
  TUMALOS TUMAMAD TUMAMBA TUMAMIS TUMAMPI TUMAMPO TUMANAW TUMANDA TUMANIM TUMANOD TUMAPAK
  TUMAPAL TUMAPAT TUMAPIK TUMAPIS TUMAPON TUMAPOS TUMATAG TUMATAK TUMAWA TUMAWAD TUMAWAG
  TUMAWID TUMAYO TUMBAHAN TUMBANG TUMBAS TUMBOK TUMBONG TUMIBAG TUMIBAY TUMIBOK TUMIGAS
  TUMIGIL TUMIIS TUMIKAS TUMIKIM TUMIKOM TUMILAD TUMIMBA TUMINDIG TUMINIG TUMIPAK TUMIPID
  TUMIPIS TUMIPON TUMIRA TUMITIG TUMITIK TUMOR TUMUBIG TUMUBO TUMUBOS TUMUGMA TUMUGON
  TUMUGTOG TUMUKOD TUMUKSO TUMULAD TUMULAK TUMULAY TUMULIN TUMULIS TUMULOG TUMULONG TUMULOY
  TUMUMBA TUMUNAW TUMUNAY TUMUNGO TUMUNOG TUMUPAD TUMURO TUMUTOL TUMUTUBO TUMUTULONG
  TUMUTURO TUNAWIN TUNAYIN TUNGGA TUNGGAL TUNGGALI TUNGGALIAN TUNGHAY TUNGKAD TUNGKOD
  TUNGKOL TUNGKULIN TUNGO TUNGTUNGAN TUNIK TUNNEL TUNOG TUNOK TUNTON TUNTONIN TUNTUNAN
  TUNTUNIN TUPADIN TUPIG TUPOK TURBAN TURBANTE TURBINA TURING TURINGAN TURISMO TURISTA
  TURKESA TURKIYA TURNO TUROG TUROK TURON TURUAN TUSOK TUSOKIN TUTOL TUTOLAN TUTORAL
  TUTORIA TUTUBI TUTUPIN TUWAD TUWALA TUWALYA TUWID TUWIDIN TUWING TUWIRAN TUYAIN TUYO
  UGALIIN UGNAYAN ULINGAN UNGGOY WAGASAN WAKASAN WALISAN WASAKIN YABAGAN YAKAPIN YUKODIN
  JAZZ JEEP JELLY JERSEY JOKER JOLLY JUDO JUICE JUMBO JUMP JUNE JUNIOR JURY JUST JOTA JOKE JOIN JAR JAW JET JIG JOB JOG JOY JUG
  CAFE CAKE CALM CAMP CAN CAP CAR CARD CARE CASE CASH CAT CAVE CELL CENT CHEF CHIN CHIP CITY CLIP CLUB COAL COAT CODE COIN COLD COMA CONE COOK COOL COPY CORD CORE CORN COST COVE CRAB CREW CROP CROW CUB CUP CURE CUTE
  FACE FACT FAIR FALL FAME FAN FAR FARM FAST FAT FATE FEAR FEED FEEL FEET FELL FILE FILL FILM FIND FINE FIRE FIRM FISH FIST FIVE FLAG FLAT FLOW FOAM FOOD FOOL FOOT FORD FORM FORT FOUR FREE FROG FROM FUEL FULL FUND FURY
  AQUA QUACK QUAIL QUAKE QUALM QUART QUASI QUEEN QUEER QUERY QUEST QUEUE QUICK QUIET QUILL QUILT QUIP QUIT QUIZ QUOTA QUOTE QUA CHEQUE PARQUE
  VASE VAST VEAL VEIL VEIN VEND VENT VERB VERY VEST VETO VIAL VIBE VICE VIEW VILE VINE VISA VISE VITA VIVA VIVO VOID VOLT VOTE VOW
  BOX BOXES EXTRA FAX FIX MIX MIXER NEXT PIXEL SAX SIX TAX TAXI TEXT WAX XRAY APEX AXIS AXLE FLEX FLUX HEX LUXE ONYX OXEN VEX
  ZAP ZEAL ZEN ZERO ZEST ZIG ZINC ZIP ZOO ZOOM ZONE ZEBRA ZANY ZEBU JAZZ BUZZ FIZZ FUZZ GAZE HAZE MAZE OOZE SIZE
`;

// src/data/dictionaries/multilang-word-packs.ts
function parseDrawingPrompts(list) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of list) {
    const clean = raw.trim().replace(/\s+/g, " ").toLowerCase();
    const key = stripDiacritics(clean);
    if (clean.length >= 2 && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}
function buildCleanWordList(raw, prompts) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const add = (token) => {
    const clean = stripDiacritics(token).toUpperCase().replace(/[^A-Z]/g, "");
    if (clean.length >= 3 && clean.length <= 10 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  };
  for (const token of raw.split(/\s+/)) {
    if (token) add(token);
  }
  for (const prompt of prompts) {
    if (!prompt.includes(" ") && !prompt.includes("-")) {
      add(prompt);
    }
  }
  return out;
}
var ES_DRAWING_PROMPTS = parseDrawingPrompts([
  // Animals
  "perro",
  "gato",
  "caballo",
  "vaca",
  "cerdo",
  "oveja",
  "cabra",
  "conejo",
  "rat\xF3n",
  "h\xE1mster",
  "le\xF3n",
  "tigre",
  "elefante",
  "jirafa",
  "cebra",
  "mono",
  "gorila",
  "oso",
  "oso polar",
  "oso panda",
  "lobo",
  "zorro",
  "ciervo",
  "canguro",
  "koala",
  "camello",
  "hipop\xF3tamo",
  "rinoceronte",
  "cocodrilo",
  "serpiente",
  "tortuga",
  "rana",
  "lagarto",
  "dinosaurio",
  "tiranosaurio",
  "drag\xF3n",
  "unicornio",
  "\xE1guila",
  "b\xFAho",
  "loro",
  "ping\xFCino",
  "flamenco",
  "pato",
  "cisne",
  "gallina",
  "gallo",
  "paloma",
  "colibr\xED",
  "murci\xE9lago",
  "mariposa",
  "abeja",
  "hormiga",
  "ara\xF1a",
  "mariquita",
  "lib\xE9lula",
  "caracol",
  "pez",
  "tibur\xF3n",
  "ballena",
  "delf\xEDn",
  "pulpo",
  "medusa",
  "cangrejo",
  "langosta",
  "estrella de mar",
  "caballito de mar",
  "pez payaso",
  "foca",
  "morsa",
  "castor",
  "erizo",
  "ardilla",
  "mapache",
  "perezoso",
  // Food & Drink
  "manzana",
  "pl\xE1tano",
  "naranja",
  "lim\xF3n",
  "fresa",
  "cereza",
  "uva",
  "sand\xEDa",
  "mel\xF3n",
  "pi\xF1a",
  "mango",
  "aguacate",
  "tomate",
  "patata",
  "zanahoria",
  "cebolla",
  "ajo",
  "br\xF3coli",
  "ma\xEDz",
  "seta",
  "pan",
  "queso",
  "huevo",
  "huevo frito",
  "pizza",
  "hamburguesa",
  "perrito caliente",
  "taco",
  "burrito",
  "empanada",
  "paella",
  "churros",
  "tortilla espa\xF1ola",
  "espaguetis",
  "sushi",
  "ensalada",
  "sopa",
  "s\xE1ndwich",
  "palomitas",
  "patatas fritas",
  "helado",
  "cono de helado",
  "pastel",
  "tarta de cumplea\xF1os",
  "galleta",
  "dona",
  "chocolate",
  "caramelo",
  "piruleta",
  "miel",
  "caf\xE9",
  "taza de caf\xE9",
  "t\xE9",
  "leche",
  "zumo de naranja",
  "batido",
  "limonada",
  "botella de agua",
  "copa de vino",
  "cerveza",
  // Nature & Space
  "sol",
  "luna",
  "luna llena",
  "estrella",
  "estrella fugaz",
  "nube",
  "lluvia",
  "tormenta",
  "rayo",
  "arco\xEDris",
  "nieve",
  "copo de nieve",
  "mu\xF1eco de nieve",
  "viento",
  "tornado",
  "volc\xE1n",
  "monta\xF1a",
  "playa",
  "isla",
  "isla desierta",
  "desierto",
  "cactus",
  "bosque",
  "\xE1rbol",
  "palmera",
  "flor",
  "rosa",
  "girasol",
  "tulip\xE1n",
  "tr\xE9bol",
  "hoja",
  "r\xEDo",
  "cascada",
  "lago",
  "oc\xE9ano",
  "ola",
  "iceberg",
  "planeta",
  "tierra",
  "saturno",
  "cohete",
  "astronauta",
  "ovni",
  "extraterrestre",
  "telescopio",
  "galaxia",
  "agujero negro",
  "cometa",
  "eclipse solar",
  "fogata",
  "fuego",
  // Objects & Home
  "casa",
  "castillo",
  "torre",
  "puente",
  "faro",
  "molino de viento",
  "iglesia",
  "escuela",
  "hospital",
  "tienda de campa\xF1a",
  "igl\xFA",
  "pir\xE1mide",
  "rascacielos",
  "puerta",
  "ventana",
  "escalera",
  "cama",
  "silla",
  "mesa",
  "sof\xE1",
  "l\xE1mpara",
  "espejo",
  "reloj",
  "reloj de arena",
  "despertador",
  "llave",
  "candado",
  "paraguas",
  "gafas",
  "gafas de sol",
  "sombrero",
  "corona",
  "zapato",
  "bota",
  "calcet\xEDn",
  "camiseta",
  "pantal\xF3n",
  "vestido",
  "bufanda",
  "guante",
  "mochila",
  "maleta",
  "bolso",
  "cartera",
  "tel\xE9fono",
  "ordenador",
  "televisor",
  "c\xE1mara",
  "micr\xF3fono",
  "auriculares",
  "altavoz",
  "bater\xEDa",
  "bombilla",
  "vela",
  "linterna",
  "im\xE1n",
  "br\xFAjula",
  "mapa del tesoro",
  "cofre del tesoro",
  "libro",
  "cuaderno",
  "l\xE1piz",
  "bol\xEDgrafo",
  "pincel",
  "tijeras",
  "regla",
  "martillo",
  "destornillador",
  "sierra",
  "hacha",
  "pala",
  "escoba",
  "cubo",
  "cepillo de dientes",
  "jab\xF3n",
  "ducha",
  "ba\xF1era",
  "inodoro",
  "taza",
  "vaso",
  "plato",
  "cuchara",
  "tenedor",
  "cuchillo",
  "sart\xE9n",
  "olla",
  "nevera",
  "microondas",
  "tostadora",
  "lavadora",
  "ventilador",
  "calefactor",
  "globo",
  "globo aerost\xE1tico",
  "cometa de papel",
  "regalo",
  "pi\xF1ata",
  "trofeo",
  "medalla",
  "bandera",
  "moneda",
  "billete",
  "diamante",
  "anillo",
  // Transport
  "coche",
  "coche de polic\xEDa",
  "ambulancia",
  "cami\xF3n de bomberos",
  "autob\xFAs",
  "taxi",
  "cami\xF3n",
  "tractor",
  "bicicleta",
  "motocicleta",
  "patinete",
  "monopat\xEDn",
  "tren",
  "metro",
  "tranv\xEDa",
  "avi\xF3n",
  "helic\xF3ptero",
  "barco",
  "barco pirata",
  "velero",
  "submarino",
  "canoa",
  "yate",
  "ancla",
  // People, Jobs & Fantasy
  "rey",
  "reina",
  "princesa",
  "caballero",
  "pirata",
  "ninja",
  "mago",
  "bruja",
  "fantasma",
  "vampiro",
  "zombi",
  "momia",
  "esqueleto",
  "robot",
  "superh\xE9roe",
  "payaso",
  "hada",
  "sirena",
  "\xE1ngel",
  "demonio",
  "m\xE9dico",
  "bombero",
  "polic\xEDa",
  "cocinero",
  "pintor",
  "m\xFAsico",
  "futbolista",
  "profesor",
  "granjero",
  "detective",
  "bailarina",
  "cantante",
  "buzo",
  "pescador",
  // Sports, Music & Fun
  "f\xFAtbol",
  "baloncesto",
  "tenis",
  "b\xE9isbol",
  "golf",
  "boxeo",
  "nataci\xF3n",
  "esqu\xED",
  "surf",
  "ciclismo",
  "ajedrez",
  "dado",
  "cartas",
  "domin\xF3",
  "rompecabezas",
  "videojuego",
  "guitarra",
  "piano",
  "viol\xEDn",
  "trompeta",
  "saxof\xF3n",
  "tambor",
  "flauta",
  "arpa",
  "nota musical",
  "cine",
  "circo",
  "noria",
  "monta\xF1a rusa",
  "columpio",
  "tobog\xE1n",
  "trampol\xEDn",
  // Multi-word scenes & landmarks
  "torre eiffel",
  "gran muralla",
  "estatua de la libertad",
  "torre de pisa",
  "casa del \xE1rbol",
  "castillo de arena",
  "guerra de nieve",
  "puesta de sol",
  "salida del sol",
  "lluvia de estrellas",
  "gato negro",
  "pez dorado",
  "pato de goma",
  "oso de peluche",
  "\xE1rbol de navidad",
  "pap\xE1 noel",
  "calabaza de halloween",
  "telara\xF1a",
  "espantap\xE1jaros",
  "espada l\xE1ser",
  "varita m\xE1gica",
  "alfombra voladora",
  "bola de cristal",
  "poci\xF3n m\xE1gica",
  "m\xE1quina del tiempo",
  "coche de carreras",
  "barco de papel",
  "avi\xF3n de papel",
  "huella digital",
  "coraz\xF3n roto",
  "fuegos artificiales",
  "pastel de chocolate",
  "ensalada de frutas",
  "zumo de lim\xF3n",
  "sopa caliente"
]);
var ES_GRID_WORDS = buildCleanWordList(
  `
  SOL MAR LUZ PAN SAL DOS UNO MAS SER VER DAR AUN HAY HOY DIA FIN GOL OJO PIE RIO SUR VOZ PAZ REY LEY
  GAS MES RES TOS COL CAL MAL TAL RED SED FEA FEO OLA OSO UVA ALA AMO ARO AVE BAR BIO BUS ECO EJE ERA
  ESO FUE GEL IRA IVA LEA LIO LOA MIO MUY OIR ORO OSA PAR PAS PEZ PIA PIO POR POS PRO QUE RAS REO RIA
  ROL RON ROS RUA SAN SEA SET SIN SON SOR SOY SUB SUS TAN TEA TEN TIA TIO TON TOP TOS TUL TUS UNA USA
  USE USO VAL VAN VAS VEA VEN VES VIA VID VIO VIP VIS YEN ZEN ZOO AJ\xCD AJO ALLI AMA AME ANO ASA ASE ASO
  SALA PATA RATA LATA GATA MATA NATA DATA CATA BATA CASA MASA PASA TASA RASA MESA PESA BESA CESA MANO
  PANO SANO VANO CANO GANO GATO PATO RATO DATO BATO MATO CARA PARA RARA VARA TARA BARA CAMA RAMA FAMA
  DAMA LAMA MAMA GAMA CAPA MAPA TAPA PAPA SAPA LAPA VIDA MIDA PIDA LUNA CUNA DUNA TUNA NUBE SUBE AGUA
  PAGA VAGA SAGA DAGA AIRE BALA BANO BASE BEBE BESO BICI BIEN BOCA BODA BOLA BOTA BOTE BUHO CADA CAER
  CAFE CAJA CALA CANA CAOS CARO CASO CAZA CEJA CELO CENA CERO CIMA CINE CITA CLUB COCO CODO COLA COMA
  COMO CONO COPA CORO COSA COTA COTO CRIA CRIO CUBA CUBO CUCO DADO DEDO DEJA DIJE DIJO DIME DIOS DIVA
  DOCE DOMA DONA DOTE DUDA DURA DURO ECHA EDAD EDEN EJES ELLA ELLO ERAN ERAS ERES ERRA ESTA ESTE ESTO
  EURO FAJA FARO FASE FEAS FEOS FIAR FIJA FIJO FILA FILO FINA FINO FOCA FOCO FOSA FOSO FOTO FRIA FRIO
  FUGA FUI FUMA GALA GANA GIRA GIRO GOMA GOTA GOZA GOZO GRIS GUIA GULA GURU HABA HACE HADA HADO HAGA
  HALO HARE HATO HAYA HENO HICE HIEL HIGO HIJA HIJO HILA HILO HIPA HIPO HITO HIZO HOLA HORA HOYO HUIR
  HULE HUMO HUSO IBAN IBAS IDEA IMAN INCA IRAN IRAS IRIA IRIS ISLA ITEM IZAR JADE JALA JARA JAZZ JEFE
  JOTA JOYA JUDO JUEZ JUGO JURA KAKI KILO KIWI LACA LADO LAGO LAJA LANA LASA LATE LAUD LAVA LAVE LAXA
  LAXO LAZA LAZO LEAL LEER LEGA LEGO LEMA LENA LEON LEVA LEVE LIAR LIGA LIJA LILA LIMA LIMO LINO LIRA
  LISA LISO LIZA LIZO LOAR LOBA LOBO LOCA LOCO LODO LOMA LOMO LONA LORA LORO LOSA LOTE LOTO LOZA LUJO
  LUPA LUTO MAGA MAGO MAIZ MAJA MAJO MALA MALO MANA MARA MATE MAYA MAYO MAZA MAZO MERA MERO META METE
  MIAU MICA MICO MIDE MIES MIGA MIJO MIMA MIMO MINA MIRA MISA MITO MODA MODO MOFA MOJA MOLA MOLE MONA
  MONO MORA MORO MOTA MOTE MOTO MOZA MOZO MUDA MUDO MULA MULO MURA MURO MUSA MUTA NABO NACE NADA NADO
  NANA NAVE NENA NENE NEON NETA NETO NEXO NIDO NINA NINO NOTA NOVA NUCA NUDO NULA NULO OBRA OCHO OCIO
  ODIA ODIO ODRE OGRO OIDA OIDO OIGA OIGO OJAL OJEA OJEO OJOS OLAS OLEA OLEO OLER OLIA OLLA OLMO OLOR
  ONDA ONZA OPTE OPTO ORAR ORBE ORCA ORCO ORLA ORNA OROS ORTO OSAR OSEA OSEO OSOS OTRA OTRO OVAL OVNI
  PACE PAGO PAIS PAJA PALA PALO PANA PANE PARO PASE PASO PATE PAVA PAVO PECA PEGA PEGO PELA PELO PENA
  PEON PEOR PERA PERO PESO PETO PIAR PIBE PICA PICO PIDE PIEL PIES PILA PINA PINO PIPA PIRA PISA PISO
  PITA PITO PLAN POCA POCO PODA PODO POLA POLO POMA POMO PONI POPA PORO POSA POSO POTA POTE POYO POZA
  POZO PROA PUAS PUJA PUJO PULA PULE PUMA PUPA PURA PURO PUSO PUYA RABA RABO RADA RAER RAFA RAIZ RAJA
  RALA RALO RAMO RANA RAPA RARO RASO RAYA RAYO RAZA REAL REDA REDE REDO REGA REIA REIR REJA REJO REMA
  REMO RENO REOS RETA RETO REZA REZO RIAL RICA RICO RIFA RIGE RIMA RIMO RINO RIOS RISA RISO RITO RIZA
  RIZO ROBA ROBO ROCA ROCE RODA RODO ROER ROGO ROJA ROJO ROLA ROLE ROLO ROMA ROMO RONA ROPA ROSA ROSO
  ROTA ROTE ROTO ROYA ROZA ROZO RUBI RUCA RUDA RUDO RUGA RUGE RULO RUNA RUSA RUSO RUTA SABE SACA SACO
  SALE SALI SANA SANO SAPA SAPO SARA SARI SAYA SEBO SECA SECO SEDA SEDE SEGA SEIS SENA SENO SEPA SERA
  SERE SESO SETA SETO SIDO SIEN SIGA SILA SILO SIMA SINO SITA SITO SOBA SOBO SODA SOEZ SOFA SOGA SOLA
  SOLO SOMA SOPA SOPE SOSA SOSO SOTA SOTE SOTO SOYA SUBA SUBI SUBO SUDA SUDO SUFI SULA SUMA SUMO SUPE
  SUPO SURA SUYA SUYO TABA TABU TACA TACO TAJA TAJO TALA TALE TALO TANA TAPE TAPO TARE TARO TASE TASO
  TATA TAZA TAZO TEJA TEJE TEJO TELA TELE TEMA TEME TEMO TENA TENE TERA TERO TESA TESO TILA TILO TIMA
  TIMO TINA TINO TIPA TIPO TIRA TIRE TIRO TIZA TOCA TOCO TODA TODO TOGA TOLA TOMA TOME TOMO TONA TONO
  TOPA TOPE TOPO TORA TORO TOSA TOSE TOSO TRAE TRAS TREN TRES TRIA TRIO TRIS TUBA TUBO TUFO TULA TULE
  TUNO TUSA TUTA TUTE TUYA TUYO UBRE ULNA UNCE UNDA UNDE UNDO UNEN UNES UNIA UNIR UNIS UNJA UNJO UNOS
  UNTA UNTE UNTO URBE URDA URDE URDO UREA URGE URGI URNA USAD USAN USAR USAS USEN USES USOS UVAS VACA
  VADE VADO VAGO VAHO VALE VALI VALS VARE VARO VASA VASO VATE VAYA VEAN VEAS VEDA VEDE VEDO VEGA VEIA
  VEIS VEJA VEJE VEJO VELA VELE VELO VENA VERA VERE VERO VETA VETE VETO VIAL VIAS VICO VIDE VIDO VIGA
  VILO VINA VINE VINO VIRA VIRE VIRO VISA VISE VISO VITA VITE VITO VIVA VIVE VIVI VIVO VOCE VOGA VOGO
  VOLA VOTA VOTE VOTO YACE YALE YAMA YAPA YATE YAYA YAYO YEMA YENA YESO YODO YOGA YOGI YOLA YUCA YUDO
  YUGO YUTE ZAFE ZAFO ZAGA ZALA ZANA ZAPA ZAPE ZAPO ZARA ZATA ZETA ZINC ZOCO ZONA ZOPA ZOPO ZORA ZORO
  ZOTE ZULO ZUMA ZUMO
  ABACO ABAJO ABATE ABEJA ABETO ABONO ABRIL ABRIR ABUSO ACABO ACASO ACATA ACATO ACERA ACERO ACIDA
  ACIDO ACODA ACOGE ACOLA ACORA ACOSA ACOSO ACOTA ACTAS ACTOR ACTOS ACTUA ACTUE ACTUO ACUDA ACUDE
  ACUDI ACUDO ACUNA ACUSA ACUSE ACUSO ADIOS ADOBA ADOBE ADOBO ADORA ADORE ADORO ADOSA ADUCE ADULA
  ADULE ADULO AEREA AEREO AFAMA AFANA AFANE AFANO AFEAR AFILA AFILE AFILO AFINA AFINE AFINO AFONA
  AFONO AFORA AFORO AGAPA AGAPE AGATA AGAVE AGITA AGITE AGITO AGORA AGOTA AGOTE AGOTO AGRIA AGRIO
  AGUAR AGUAS AGUDA AGUDO AGUJA AGUZA AHILA AHITA AHITO AHOGA AHOGO AHORA AHUMA AHUME AHUMO AIRAR
  AIREA AIREO AIRES AISLA AISLE AISLO AJADA AJADO AJENA AJENO AJUAR ALABA ALABE ALABO ALADA ALADO
  ALAGA ALAMA ALAMO ALANA ALANO ALBAR ALBAS ALBOR ALBUM ALBUR ALDEA ALEGA ALEGO ALEJA ALEJE ALEJO
  ALERO ALETA ALEVE ALFIL ALGAR ALGAS ALGUN ALIAR ALIAS ALIGA ALISA ALISE ALISO ALMAS ALOJA ALOJE
  ALOJO ALTAR ALTAS ALTEA ALTOS ALUDA ALUDE ALUDI ALUDO ALZAR AMADA AMADO AMAGA AMAGO AMANA AMARA
  AMARE AMARO AMASA AMASE AMASO AMBAR AMBAS AMBOS AMEBA AMENA AMENO AMIGA AMIGO AMINA AMINO AMOLA
  AMORA AMPLA AMPLO ANCHA ANCHE ANCHO ANCLA ANCLE ANCLO ANDAN ANDAR ANDAS ANDEN ANDES ANEGA ANEJA
  ANEJO ANEXA ANEXE ANEXO ANGEL ANGLO ANIDA ANIDE ANIDO ANIMA ANIME ANIMO ANION ANISA ANODO ANONA
  ANSAR ANSAS ANSIA ANSIE ANSIO ANTAS ANTES ANTRO ANUAL ANUDA ANUDE ANUDO ANULA ANULE ANULO ANEJA
  ANORA ANORE ANORO APAGA APAGO APANA APARA APARE APARO APEAR APEGA APEGO APELA APELE APELO APENA
  APENE APENO APICE APILA APILE APILO APINA APITA APNEA APOCA APOCO APODA APODE APODO APOLO APONE
  APOSA APOSE APOSO APOYA APOYE APOYO APTAS APTOS APURA APURE APURO AQUEL ARABE ARADA ARADO ARANA
  ARARA ARARE ARBOL ARCAR ARCAS ARCON ARCOS ARDAN ARDEN ARDER ARDES ARDIA ARDID ARDIL ARDIO ARDOR
  ARDUA ARDUO AREAS ARENA ARENE ARENO AREPA ARETE ARGON ARGOT ARIDA ARIDO ARIES ARMAD ARMAN ARMAR
  ARMAS ARMEN ARMES ARNES AROMA AROME AROMO ARPAR ARPAS ARPIA ARPON ARRAS ARREA ARREO ARRIA ARROZ
  ARTES ARZON ASABA ASADA ASADO ASARA ASARE ASCUA ASEAR ASEOS ASIDA ASIDO ASILA ASILE ASILO ASNAL
  ASNOS ASOLA ASOLE ASOLO ASOMA ASOME ASOMO ASPAR ASPAS ASPID ASTAS ASTER ASTRO ASUMA ASUME ASUMI
  ASUMO ATABA ATACA ATACO ATADA ATADO ATAJA ATAJE ATAJO ATALA ATAPA ATARA ATARE ATASA ATASO ATAUD
  ATEAR ATEOS ATERA ATESA ATINA ATINE ATINO ATIZA ATIZE ATIZO ATLAS ATOMO ATONA ATONO ATORA ATORE
  ATORO ATRAE ATRAS ATRIL ATRIO ATROZ ATURA ATURE ATURO AUDAZ AUDIO AUGUR AULLA AULLE AULLO AUNAR
  AUPAR AURAS AUREA AUREO AUTOS AVALA AVALE AVALO AVARA AVARO AVENA AVIDA AVIDO AVION AVISA AVISE
  AVISO AVIVA AVIVE AVIVO AXIAL AXILA AYUDA AYUDE AYUDO AYUNA AYUNE AYUNO AZADA AZARA AZARO AZOAR
  AZOGA AZOGO AZORA AZORE AZORO AZOTA AZOTE AZOTO AZULA AZULE AZULO AZUZA
  PERRO PERRA GATOS GATAS CABRA VACAS CERDO CERDA OVEJA RATON LEONA TIGRE CEBRA MONOS LOBOS ZORRO
  ZORRA KOALA RANAS PATOS CISNE GALLO ARANA PULPO FOCAS ERIZO MANGO FRESA MELON LIMON PASTA PIZZA
  TACOS SOPAS MIELES LECHE VINOS QUESO HUEVO TORTA DULCE SALSA TRIGO AVENA POLLO CARNE JAMON ATUN
  SOLES LUNAS NUBES RAYOS NIEVE PLAYA ISLAS ARBOL ROSAS HOJAS LAGOS FUEGO MONTE VALLE ROCAS ARENA
  METAL PLATA COBRE CASAS TORRE FAROS CAMAS SILLA MESAS SOFAS RELOJ LLAVE GAFAS BOTAS FALDA BOLSO
  LIBRO LAPIZ REGLA COCHE BUSES TAXIS BARCO ANCLA REYES REINA MAGOS BRUJA NINJA ROBOT HADAS ANGEL
  ACTOR DANZA TENIS BOXEO ESQUI PIANO CIRCO NORIA TEATRO MUSEO PARQUE PLAZA CALLE MUNDO PAISES
  MADRE PADRE HIJOS HIJAS AMIGO AMIGA MUJER NINOS NINAS BEBES JOVEN VIEJO VIEJA NARIZ BOCAS PELOS
  BARBA BRAZO MANOS DEDOS PECHO HUESO SALUD SUENO MENTE ARTES FRASE RUIDO GRITO RISAS AMORES VALOR
  HONOR MIEDO RABIA DUDAS EXITO PRECIO VENTA BANCO CHICO CHICA ALTOS BAJOS LARGO LARGA CORTO CORTA
  ANCHO DEBIL LENTO LENTA NUEVO NUEVA BELLO BELLA SUCIO CLARO CLARA TIBIO TIBIA DUROS SECO LLENO
  VACIO FACIL FALSO JUSTO LIBRE SOLOS DOBLE BUENO BUENA MALOS MEJOR PEOR FELIZ CALMO SABIO SABIA
  LOCOS BRAVO BRAVA RICOS POBRE CAROS ROJOS AZULES VERDE GRISES NEGRO NEGRA HABLA DECIR PEDIR MIRAR
  TOCAR TOMAR TRAER ABRIR SUBIR BAJAR VENIR ANDAR VOLAR NADAR ALZAR COMER BEBER LAVAR PAGAR GANAR
  JUGAR SABER CREER PODER DEBER ODIAR TEMER LLORA CANTA BAILA PINTA LEERA CREAR PEGAR TIRAR PONER
  PARAR VIVIR MORIR NACER
  CABALLO CONEJO HAMSTER JIRAFA GORILA CIERVO CANGURO CAMELLO TORTUGA LAGARTO DRAGON AGUILA LOROS
  PATOJO GALLINA PALOMA COLIBRI ABEJAS HORMIGA CARACOL TIBURON BALLENA DELFIN MEDUSA CANGREJO
  CASTOR ARDILLA MAPACHE MANZANA PLATANO NARANJA CEREZA SANDIA AGUACATE TOMATE PATATA CEBOLLA
  BROCOLI PAELLA CHURROS SUSHI SALADO HELADO PASTEL GALLETA CARAMELO CERVEZA BATIDO TORMENTA
  VOLCAN MONTANA DESIERTO CACTUS BOSQUE PALMERA GIRASOL TULIPAN TREBOL CASCADA OCEANO ICEBERG
  PLANETA TIERRA SATURNO COHETE GALAXIA COMETA FOGATA CASTILLO PUENTE MOLINO IGLESIA ESCUELA
  PUERTA VENTANA LAMPARA ESPEJO CANDADO SOMBRERO CORONA ZAPATO CAMISA VESTIDO BUFANDA GUANTE
  MOCHILA MALETA CARTERA CAMARA BATERIA BOMBILLA LINTERNA BRUJULA CUADERNO PINCEL TIJERAS MARTILLO
  SIERRA ESCOBA DUCHA BANERA INODORO CUCHARA TENEDOR CUCHILLO SARTEN NEVERA TOSTADA GLOBOS REGALO
  PINATA TROFEO MEDALLA BANDERA MONEDA BILLETE DIAMANTE ANILLO AUTOBUS CAMION TRACTOR PATINETE
  TRANVIA BARCOS VELERO CANOAS PRINCESA PIRATA VAMPIRO MOMIAS PAYASO SIRENA DEMONIO MEDICO BOMBERO
  POLICIA PINTOR MUSICO GRANJERO CANTANTE BUCEAR FUTBOL BEISBOL NATACION AJEDREZ DOMINO GUITARRA
  VIOLIN TROMPETA SAXOFON TAMBOR FLAUTA COLUMPIO TOBOGAN TRAMPOLIN CAMINO PUERTO CIUDAD PUEBLO
  ALDEAS REGION FAMILIA HERMANO VECINO HOMBRE CUERPO CABEZA ROSTRO DIENTE LENGUA OREJA CUELLO
  ESPALDA PIERNA RODILLA CORAZON SANGRE FUERZA CULTURA IDIOMA PALABRA SONIDO SILENCIO LLANTO
  ALEGRIA AMISTAD ESPERA VERDAD JUSTICIA SUERTE DESTINO SECRETO TESORO SORPRESA TRABAJO OFICIO
  PROYECTO DINERO COMPRA TIENDA CUENTA DEUDAS GRANDE PESADO LIGERO FUERTE RAPIDO LIMPIO OSCURO
  CALIENTE AMARGO BLANDO HUMEDO ABIERTO CERRADO SIMPLE DIFICIL CIERTO SEGURO TRIPLE PRIMER ULTIMO
  TRISTE BARATO MORADO ROSADO MARRON BLANCO DORADO HABLAR CONTAR SENTIR PROBAR LLEVAR GUARDAR
  PERDER HALLAR BUSCAR MOSTRAR OCULTAR CERRAR ENTRAR SALIR PARTIR LLEGAR QUEDAR PASAR SEGUIR CORRER
  SALTAR SENTAR DORMIR COCINAR LIMPIAR VESTIR COMPRAR VENDER COSTAR ESTUDIAR PENSAR QUERER ESPERAR
  LLORAR CANTAR BAILAR PINTAR DIBUJAR ESCRIBIR ROMPER CORTAR EMPUJAR LANZAR CAMBIAR EMPEZAR ACABAR
  AYUDAR SALVAR CUIDAR LUCHAR VENCER CRECER
  ELEFANTE COCODRILO SERPIENTE UNICORNIO PINGUINO FLAMENCO MARIPOSA MARIQUITA LIBELULA LANGOSTA
  PEREZOSO ZANAHORIA EMPANADA ENSALADA SANDWICH PALOMITAS CHOCOLATE PIRULETA LIMONADA ARCOIRIS
  TORNADO HOSPITAL PIRAMIDE ESCALERA PARAGUAS CALCETIN CAMISETA PANTALON TELEFONO ORDENADOR
  TELEVISOR MICROFONO ALTAVOZ TORNILLO CEPILLO MICROONDAS LAVADORA VENTILADOR BICICLETA SUBMARINO
  CABALLERO FANTASMA ESQUELETO COCINERO PROFESOR DETECTIVE BAILARINA PESCADOR CICLISMO VIDEOJUEGO
  ESMERALDA ZAFIRO PALACIO FORTALEZA CATEDRAL UNIVERSO HORIZONTE AVENTURA LABERINTO PRIMAVERA
  VERANO OTONO INVIERNO RELAMPAGO PRADERA COLINA GLACIAR ORQUESTA CONCIERTO PELICULA PERIODICO
  REVISTA TECLADO PANTALLA AUTOMOVIL AMBULANCIA ESTRELLA ESTRELLAS MONTANAS PLANETAS PALACIOS
  VENTANAS BOSQUES JARDINES CAPITAN COMETAS TESOROS CAMINOS CORAZONES MAESTRO MAESTRA CAPITANA
  PRIMERO PRIMERA AVENTURAS MARIPOSAS SOLARES PLAZAS NOCHES FUEGOS TORRES VERDES PLAYAS MONTES
  FLORAS MARCOS CARTAS CAMPOS PERLAS TIGRES BRISAS BRISA
  KILO KILOS KIWI KOALA KARATE KAYAK KARMA KEBAB KENDO KIOSKO KIT KITS BIKINI POKER BUNKER TANK TANKS ROCK PUNK LOOK JOCKEY
  QUE QUESO QUIEN QUEMA QUITA QUEDO QUEDA QUIZ QUOTA QUINOA QUIMIO QUINTO QUINTA
  WEB WEBS WIFI WOK WATT WATTS WHISKY WAGON WALTZ SHOW SHOWS CLOWN BOWL BOWLS NEWS PAWN SLOW SNOW SWAN SWAP SWIM VIEW KIWIS
  AQUI BUQUE DUQUE JAQUE SAQUE TAQUE TOQUE PIQUE ROQUE PARQUE BOSQUE TANQUE CHEQUE
  ANEXO AXILA BOXEO EXTRA EXODO EXITO FLEXO LATEX NEXOS OXIDO RELAX SEXTO TELEX TEXTO MIXTO BORAX FENIX ONIX TORAX
  KIOSKO KAYAKS KODAK KURDO KARST
  `,
  ES_DRAWING_PROMPTS
);
var FR_DRAWING_PROMPTS = parseDrawingPrompts([
  // Animals
  "chien",
  "chat",
  "cheval",
  "vache",
  "cochon",
  "mouton",
  "ch\xE8vre",
  "lapin",
  "souris",
  "hamster",
  "lion",
  "tigre",
  "\xE9l\xE9phant",
  "girafe",
  "z\xE8bre",
  "singe",
  "gorille",
  "ours",
  "ours polaire",
  "panda",
  "loup",
  "renard",
  "cerf",
  "kangourou",
  "koala",
  "chameau",
  "hippopotame",
  "rhinoc\xE9ros",
  "crocodile",
  "serpent",
  "tortue",
  "grenouille",
  "l\xE9zard",
  "dinosaure",
  "dragon",
  "licorne",
  "ph\xE9nix",
  "aigle",
  "hibou",
  "perroquet",
  "pingouin",
  "flamant rose",
  "canard",
  "cygne",
  "poule",
  "coq",
  "pigeon",
  "colibri",
  "chauve-souris",
  "papillon",
  "abeille",
  "fourmi",
  "araign\xE9e",
  "coccinelle",
  "libellule",
  "escargot",
  "poisson",
  "requin",
  "baleine",
  "dauphin",
  "pieuvre",
  "m\xE9duse",
  "crabe",
  "homard",
  "\xE9toile de mer",
  "hippocampe",
  "poisson clown",
  "phoque",
  "morse",
  "castor",
  "h\xE9risson",
  "\xE9cureuil",
  "raton laveur",
  // Food & Drink
  "pomme",
  "banane",
  "orange",
  "citron",
  "fraise",
  "cerise",
  "raisin",
  "past\xE8que",
  "melon",
  "ananas",
  "mangue",
  "avocat",
  "tomate",
  "pomme de terre",
  "carotte",
  "oignon",
  "ail",
  "brocoli",
  "ma\xEFs",
  "champignon",
  "pain",
  "baguette",
  "croissant",
  "pain au chocolat",
  "fromage",
  "\u0153uf",
  "pizza",
  "hamburger",
  "hot-dog",
  "cr\xEApe",
  "gaufre",
  "quiche",
  "macaron",
  "\xE9clair",
  "tarte aux pommes",
  "spaghetti",
  "sushi",
  "salade",
  "soupe",
  "sandwich",
  "pop-corn",
  "frites",
  "glace",
  "cornet de glace",
  "g\xE2teau",
  "g\xE2teau d anniversaire",
  "biscuit",
  "beignet",
  "chocolat",
  "bonbon",
  "sucette",
  "miel",
  "caf\xE9",
  "tasse de caf\xE9",
  "th\xE9",
  "lait",
  "jus d orange",
  "limonade",
  "bouteille d eau",
  "verre de vin",
  "bi\xE8re",
  "champagne",
  // Nature & Space
  "soleil",
  "lune",
  "pleine lune",
  "\xE9toile",
  "\xE9toile filante",
  "nuage",
  "pluie",
  "orage",
  "\xE9clair",
  "arc-en-ciel",
  "neige",
  "flocon de neige",
  "bonhomme de neige",
  "vent",
  "tornade",
  "volcan",
  "montagne",
  "plage",
  "\xEEle",
  "\xEEle d\xE9serte",
  "d\xE9sert",
  "cactus",
  "for\xEAt",
  "arbre",
  "palmier",
  "fleur",
  "rose",
  "tournesol",
  "tulipe",
  "tr\xE8fle",
  "feuille",
  "rivi\xE8re",
  "cascade",
  "lac",
  "oc\xE9an",
  "vague",
  "iceberg",
  "plan\xE8te",
  "terre",
  "saturne",
  "fus\xE9e",
  "astronaute",
  "ovni",
  "extraterrestre",
  "t\xE9lescope",
  "galaxie",
  "trou noir",
  "com\xE8te",
  "\xE9clipse solaire",
  "feu de camp",
  "feu",
  // Objects & Home
  "maison",
  "ch\xE2teau",
  "tour",
  "pont",
  "phare",
  "moulin \xE0 vent",
  "\xE9glise",
  "\xE9cole",
  "h\xF4pital",
  "tente",
  "igloo",
  "pyramide",
  "gratte-ciel",
  "porte",
  "fen\xEAtre",
  "\xE9chelle",
  "lit",
  "chaise",
  "table",
  "canap\xE9",
  "lampe",
  "miroir",
  "horloge",
  "sablier",
  "r\xE9veil",
  "cl\xE9",
  "cadenas",
  "parapluie",
  "lunettes",
  "lunettes de soleil",
  "chapeau",
  "b\xE9ret",
  "couronne",
  "chaussure",
  "botte",
  "chaussette",
  "t-shirt",
  "pantalon",
  "robe",
  "\xE9charpe",
  "gant",
  "sac \xE0 dos",
  "valise",
  "sac \xE0 main",
  "portefeuille",
  "t\xE9l\xE9phone",
  "ordinateur",
  "t\xE9l\xE9vision",
  "appareil photo",
  "micro",
  "casque audio",
  "enceinte",
  "pile",
  "ampoule",
  "bougie",
  "lampe torche",
  "aimant",
  "boussole",
  "carte au tr\xE9sor",
  "coffre au tr\xE9sor",
  "livre",
  "cahier",
  "crayon",
  "stylo",
  "pinceau",
  "ciseaux",
  "r\xE8gle",
  "marteau",
  "tournevis",
  "scie",
  "hache",
  "pelle",
  "balai",
  "seau",
  "brosse \xE0 dents",
  "savon",
  "douche",
  "baignoire",
  "tasse",
  "verre",
  "assiette",
  "cuill\xE8re",
  "fourchette",
  "couteau",
  "po\xEAle",
  "casserole",
  "frigo",
  "grille-pain",
  "ventilateur",
  "ballon",
  "montgolfi\xE8re",
  "cerf-volant",
  "cadeau",
  "troph\xE9e",
  "m\xE9daille",
  "drapeau",
  "pi\xE8ce",
  "diamant",
  "bague",
  // Transport
  "voiture",
  "voiture de police",
  "ambulance",
  "camion de pompiers",
  "bus",
  "taxi",
  "camion",
  "tracteur",
  "v\xE9lo",
  "moto",
  "trottinette",
  "skateboard",
  "train",
  "m\xE9tro",
  "tramway",
  "avion",
  "h\xE9licopt\xE8re",
  "bateau",
  "bateau pirate",
  "voilier",
  "sous-marin",
  "cano\xEB",
  "yacht",
  "ancre",
  // People, Jobs & Fantasy
  "roi",
  "reine",
  "princesse",
  "chevalier",
  "pirate",
  "ninja",
  "magicien",
  "sorci\xE8re",
  "fant\xF4me",
  "vampire",
  "zombie",
  "momie",
  "squelette",
  "robot",
  "super-h\xE9ros",
  "clown",
  "f\xE9e",
  "sir\xE8ne",
  "ange",
  "diable",
  "m\xE9decin",
  "pompier",
  "policier",
  "cuisinier",
  "peintre",
  "musicien",
  "footballeur",
  "professeur",
  "fermier",
  "d\xE9tective",
  "danseuse",
  "chanteur",
  "plongeur",
  "p\xEAcheur",
  // Sports, Music & Fun
  "football",
  "basket",
  "tennis",
  "baseball",
  "golf",
  "boxe",
  "natation",
  "ski",
  "surf",
  "cyclisme",
  "\xE9checs",
  "d\xE9",
  "cartes",
  "domino",
  "puzzle",
  "jeu vid\xE9o",
  "guitare",
  "piano",
  "violon",
  "trompette",
  "saxophone",
  "tambour",
  "fl\xFBte",
  "harpe",
  "note de musique",
  "cin\xE9ma",
  "cirque",
  "grande roue",
  "montagnes russes",
  "balan\xE7oire",
  "toboggan",
  "trampoline",
  // Multi-word scenes & landmarks
  "tour eiffel",
  "arc de triomphe",
  "notre-dame",
  "statue de la libert\xE9",
  "tour de pise",
  "cabane dans les arbres",
  "ch\xE2teau de sable",
  "bataille de neige",
  "coucher de soleil",
  "lever de soleil",
  "pluie d \xE9toiles",
  "chat noir",
  "poisson rouge",
  "canard en plastique",
  "ours en peluche",
  "sapin de no\xEBl",
  "p\xE8re no\xEBl",
  "citrouille d halloween",
  "toile d araign\xE9e",
  "\xE9pouvantail",
  "sabre laser",
  "baguette magique",
  "tapis volant",
  "boule de cristal",
  "potion magique",
  "machine \xE0 voyager dans le temps",
  "voiture de course",
  "bateau en papier",
  "avion en papier",
  "empreinte digitale",
  "c\u0153ur bris\xE9",
  "feu d artifice",
  "g\xE2teau au chocolat",
  "salade de fruits",
  "soupe chaude",
  "pique-nique"
]);
var FR_GRID_WORDS = buildCleanWordList(
  `
  SOL MER FEU EAU AIR VIE ROI LOI FOI MOI TOI SOI RUE VUE NUE AMI BAL BAR BAS BAT BEC BEL BLE BOL BON
  BUS BUT CAP CAR CAS COL COQ COR COU CRI CRU DUC DUR ETE FER FIL FIN FOU GAZ GEL ILE JEU JUS LAC LIT
  LOT LYS MAI MAL MAT MET MIE MIL MIS MOT MUR NEZ NID NOM NON NUL OIE OSE OUI PAL PAN PAR PAS PAT PEU
  PIC PIE PIN PLI POT POU PRE QUE QUI RAS RAT RIZ ROC ROT SAC SEC SEL SIX SKI SOC SON SOT SOU SUD SUR
  TAC TAS TEL TER TES THE TIC TIR TOC TON TOT TRI TUE UNE UNI VAL VAN VAS VER VIA VIF VIL VIN VIS VIT
  VOL VOS ZEN ZOO AIL AGE AME ANE ANS ARC ART BIO BOA CEP CLE DES DOS DUO ECO EGO ELU EPI ERE EST EUX
  FEE GAI GUE ION LAS LES LIE LIN LUI LUT MUE NEE NET NIE NOS NUS ONT OTE PUB PUR PUT RIE RUT
  ABRI ACNE ACRE ACTE AIDE AILE AIME AINE AIRE AISE ALEA ALLO ALTO AMAS AMER AMIE AMIS ANGE ANIS ANSE
  AOUT APRE APTE ARCS ARDU ARME ARTS ASIE AUBE AUGE AUNE AURA AUTO AVAL AVEC AVEU AVIS AXER AZUR BABA
  BACS BAIE BAIL BAIN BALS BANC BANG BARD BARS BASE BATE BATS BAVE BEAU BEBE BECS BETE BIEN BILE BISE
  BLOC BLEU BOIS BOIT BOLS BOND BONS BORD BORE BOUC BOUE BOUM BOUT BOXE BRAS BREF BRIE BRIN BRIO BRIS
  BROC BRUT BUEE BUIS BURE BUSE BUTE BUTS CAFE CAGE CALE CAMP CANE CAPE CASE CAVE CEDE CENT CERF CHAI
  CHAR CHAT CHEF CHER CHEZ CHIC CHOC CHOU CHUT CIEL CIME CINE CINQ CIRE CITE CLAN CLEF CLIC CLOS CLOU
  CLUB COCA COCO CODE COIF COIN COLA COMA CONE COTE COUP COUR COUT CRIA CRIC CRIE CRIN CRIS CROC CRUE
  CRUS CUBE CUIR CUIS CUIT CURE CUVE DADA DAIM DAME DANS DARD DATE DECA DECO DEFI DEJA DEMO DENT DEUX
  DIME DINE DIRE DITE DIVA DODO DOIT DOJO DOME DONC DONS DORE DORS DOSE DOTE DOUE DOUX DRAP DUEL DUET
  DUNE DUOS DUPE DURA DURE DURS ECHO ECRU EGAL EGOS ELAN ELUE ELUS EMIR EMIS ERGO ETAT ETES ETUI EURO
  EXAM EXIL EXIT EXPO FACE FADE FAIT FAME FANA FANE FARD FATE FAUX FERA FERS FETE FEUX FIEF FILE FILM
  FILS FINE FINS FIXE FLAN FLOC FLOP FLOT FLOU FLUX FOIE FOIN FOIS FOND FONT FORT FRAI FRIC FRIT FUIR
  FUIS FUIT FUME FUSE GAGA GAGE GAIN GALA GALE GANT GARE GARS GATE GAVE GAZE GEAI GELA GELE GELS GENE
  GENS GITE GLAS GNOU GOLF GOND GONG GOUT GRAS GREC GRIL GRIS GROG GROS GRUE GUET HAIE HAIT HALE HALL
  HALO HALT HATE HAUT HEIN HERO HEUR HIER HORS HOTE HUEE HUER HUES HUIT HUNE HURE IGLU ILES ILOT IMAM
  INCA INFO INOX IODE IONS IOTA IRAI IRAS IREZ IRIS ISBA ITEM JADE JAIS JARS JASE JAZZ JEAN JETA JETE
  JETS JEUX JOIE JOLI JONC JOUA JOUE JOUG JOUR JUDO JUGE JUIF JUIN JUPE JURA JURE JURY JUTE KAKI KART
  KEPI KILO KILT KIWI KOLA LABO LACS LACE LAIC LAID LAIE LAIT LAMA LAME LAPS LARD LAVA LAVE LEGS LENT
  LESA LESE LEST LEUR LEVA LEVE LICE LIDO LIEN LIER LIES LIEU LILA LIMA LIME LINO LION LIRA LIRE LISA
  LISE LITE LITS LOBE LOCH LODE LOFT LOGE LOGO LOIR LOIS LONG LORS LOTO LOTS LOUE LOUP LUGE LULU LUNE
  LUTE LUXE LYNX LYRE MAGE MAIL MAIN MAIS MALA MALE MALT MAMA MANA MARC MARE MARI MARS MATA MATE MATH
  MATS MAUX MAXI MAYA MAZE MEGA MELA MELE MEME MEMO MENE MENS MENU MERE META METE METS MEUF MICA MIDI
  MIEL MIEN MILE MIME MINE MINI MIRA MIRE MISE MITE MODE MOIS MOKA MOLE MOME MONO MORS MORT MOTE MOTS
  MOUE MOUS MOUT MUET MULE MUNI MURA MURE MURS MUSA MUSE MUSK MUTE NAGE NAIF NAIN NANA NAPE NAVE NEFS
  NEON NERF NETS NEUF NEVE NICE NIDS NIER NIES NOEL NOIR NOME NOMS NORD NOTA NOTE NOUS NOVA NUDE NUIT
  NULS OBOE ODES OGRE OIES OKRA OMIS ONCE ONDE ONYX OPAL OPUS ORAL ORBE ORCA ORGE ORNA ORNE ORYX OSAI
  OSEE OSER OSES OTAI OTEE OTER OTES OURS OVAL OVNI PAGE PAIE PAIL PAIN PAIR PAIX PALE PALM PANE PANS
  PAPA PAPE PARA PARC PARE PARI PARS PART PATE PATS PAVA PAVE PAYA PAYE PAYS PEAU PELE PEND PENE PENS
  PEON PEPE PERD PERE PERI PESA PESE PESO PETA PETE PETS PEUR PEUX PIAF PICS PIED PIER PIES PIGE PILA
  PILE PINE PINS PION PIPA PIPE PIPS PIRE PITA PLAN PLAT PLIA PLIE PLIS PLOT POIL POIS POLE POLI POLO
  POND PONT POPE PORE PORC PORT POSA POSE POST POTE POTS POUR PRES PRET PRIA PRIE PRIS PRIT PROB PROD
  PROF PROG PROM PROP PROS PUCE PUER PUES PUIS PUMA PUNK PURE PURS PUTS QUAI QUEL QUID QUIN QUIT QUIZ
  RACE RADE RAGA RAGE RAID RAIE RAIL RAIS RAJA RALE RAMA RAME RANG RANI RAPA RAPE RAPT RARE RASA RASE
  RATA RATE RATS RAVA RAVE RAYA RAYE RAYS REAL REEL REFS REIN RELU REMA REME RENA REND RENT REPA REPO
  REST RETA RETE REVA REVE RHUM RIDA RIDE RIME RIPA RIPE RIRA RIRE RITE RIVA RIVE ROBA ROBE ROCK RODA
  RODE ROIS ROLA ROLE ROSE ROTA ROTE ROTI ROTS ROUE ROUT ROUX RUDE RUER RUES RULA RULE RUNE RUSA RUSE
  SACS SAGA SAGE SAGO SAIN SAIS SAKE SAKI SALA SALE SANG SANS SAPA SAPE SARI SATA SATE SAUT SAVA SAVE
  SCIE SECS SECT SEIN SELF SEMA SEME SEMI SENS SENT SEPT SERA SERE SERF SEVE SEXE SEXY SHAH SHOW SIDA
  SIEN SILO SINE SIRE SITE SKIS SLIP SNOB SODA SOFA SOIE SOIF SOIR SOIS SOJA SOLE SOLO SOMA SONE SONS
  SORE SORT SOTS SOUK SOUS SOYA SPAM STAR STAT STEP STOP STUC SUCA SUCE SUER SUES SUIF SUIS SUIT SUMO
  SURE SURF SYNC TACA TACO TACT TAIE TAIN TAIS TALC TALE TAMA TAME TANG TANK TAPA TAPE TARA TARE TARO
  TARS TART TASA TASE TATA TATE TAXA TAXE TAXI TELA TELE TEMA TEND TENS TENT TERA TEST TETA TETE THAI
  THON THYM TIDE TIEN TIER TIES TIGE TIPI TIRA TIRE TIRO TOFU TOGA TOIT TOLE TOME TONA TONE TONS TOPA
  TOPE TOPS TORD TORE TORS TORT TOTE TOTS TOUR TOUT TRAM TRAP TRES TRIA TRIE TRIO TRIP TROC TROP TROT
  TROU TSAR TUBA TUBE TUER TUES TUFA TUNA TUNE TURC TURF TUTU TYPA TYPE TYPO TZAR ULNA UNES UNIE UNIR
  UNIS UNIT UREE URGE URNE USAI USAS USEE USER USES VAGA VAIN VAIR VAIS VALA VALE VALS VANE VANS VASE
  VEDA VEGA VELA VELE VELO VENA VEND VENE VENT VERA VERE VERT VETA VETE VETO VETS VICE VIDA VIDE VIED
  VIER VIES VILE VINE VIOL VIRA VIRE VISA VISE VITA VITE VIVA VIVE VOGA VOIE VOIR VOIS VOIT VOIX VOLA
  VOLE VOLT VOTA VOTE VOTO VOYA YACK YAKS YOGA YOGI YOLE YOYO YUAN YUCA ZEBU ZELE ZERO ZEST ZETA ZINC
  ZINE ZIPS ZOLA ZONE ZOOM ZOOS ZOUK ZULU
  MAISON CHATEAU JARDIN FLEUR ARBRE FORET MONTAGNE RIVIERE OCEAN PLAGE SOLEIL ETOILE NUAGE PLUIE
  NEIGE VENT ORAGE LUMIERE OMBRE TEMPS HEURE JOUR NUIT MATIN SOIR ANNEE MOIS SEMAINE SAISON
  PRINTEMPS AUTOMNE HIVER MONDE TERRE CIEL ESPACE PLANETE GALAXIE COMETE ECLIPSE VOLCAN DESERT
  OASIS PRAIRIE COLLINE VALLEE FALAISE CASCADE SOURCE RUISSEAU ETANG MARAIS GLACIER ICEBERG
  CRISTAL DIAMANT RUBIS EMERAUDE SAPHIR PERLE ARGENT CUIVRE BRONZE ACIER METAL PIERRE ROCHE SABLE
  ARGILE MARBRE GRANIT BOIS FEUILLE BRANCHE RACINE TRONC ECORCE GRAINE FRUIT POMME POIRE PECHE
  PRUNE CERISE FRAISE FRAMBOISE MURE MYRTILLE RAISIN ORANGE CITRON BANANE MANGUE ANANAS MELON
  PASTEQUE KIWI AVOCAT TOMATE CAROTTE OIGNON POIREAU NAVET RADIS CHOU SALADE LAITUE EPINARD
  HARICOT POIS LENTILLE MAIS RIZ BLE AVOINE ORGE FARINE PAIN BAGUETTE CROISSANT BRIOCHE TARTE
  GATEAU BISCUIT BONBON CHOCOLAT SUCRE MIEL CONFITURE BEURRE CREME LAIT YAOURT FROMAGE OEUF
  VIANDE POULET BOEUF PORC AGNEAU POISSON SAUMON THON SARDINE CREVETTE CRABE HOMARD MOULE HUITRE
  SOUPE POTAGE SAUCE HUILE VINAIGRE SEL POIVRE EPICE HERBE MENTHE BASILIC THYM PERSIL CAFE THE
  TISANE JUS SIROP VIN BIERE CIDRE CHAMPAGNE VERRE TASSE BOL ASSIETTE PLAT COUTEAU FOURCHETTE
  CUILLERE POELE CASSEROLE FOUR FRIGO TABLE CHAISE FAUTEUIL CANAPE LIT ARMOIRE BUREAU ETAGERE
  LAMPE MIROIR TAPIS RIDEAU COUSSIN DRAP COUVERTURE OREILLER PORTE FENETRE MUR PLAFOND ESCALIER
  COULOIR CUISINE SALON CHAMBRE DOUCHE BAIGNOIRE LAVABO SAVON SERVIETTE BROSSE PEIGNE VETEMENT
  CHEMISE PANTALON ROBE JUPE PULL VESTE MANTEAU CHAPEAU CASQUETTE BONNET ECHARPE GANT CHAUSSETTE
  CHAUSSURE BOTTE SANDALE CEINTURE SAC VALISE POCHE BOUTON LUNETTES MONTRE BAGUE COLLIER BRACELET
  LIVRE CAHIER PAGE STYLO CRAYON GOMME REGLE CISEAUX COLLE PINCEAU PEINTURE DESSIN PHOTO IMAGE
  CARTE LETTRE ENVELOPPE TIMBRE JOURNAL MAGAZINE ECRAN CLAVIER SOURIS TELEPHONE TABLETTE RADIO
  TELEVISION CAMERA MICRO CASQUE MUSIQUE CHANSON MELODIE RYTHME NOTE GUITARE PIANO VIOLON FLUTE
  TROMPETTE TAMBOUR BATTERIE HARPE ORCHESTRE CONCERT THEATRE CINEMA FILM SCENE ACTEUR DANSE SPORT
  MATCH JOUEUR EQUIPE BALLON BALLE FILET SCORE POINT VICTOIRE DEFAITE COURSE SAUT NAGE VELO SKI
  SURF BOXE TENNIS FOOT BASKET RUGBY GOLF JUDO VOITURE CAMION BUS TRAIN METRO TRAM AVION HELICO
  FUSEE BATEAU NAVIRE VOILIER BARQUE CANOE RADEAU ANCRE VOILE PHARE PORT GARE ROUTE CHEMIN SENTIER
  AVENUE PLACE PONT TUNNEL VILLAGE VILLE CAPITALE PAYS REGION FRONTIERE DRAPEAU PEUPLE FAMILLE
  PARENT MERE PERE ENFANT FILS FILLE FRERE SOEUR ONCLE TANTE COUSIN VOISIN HOMME FEMME GARCON
  ADULTE JEUNE VIEUX REINE PRINCE PRINCESSE CHEVALIER PIRATE SOLDAT MEDECIN INFIRMIER POMPIER
  POLICIER JUGE AVOCAT PROFESSEUR ELEVE ETUDIANT ARTISTE PEINTRE AUTEUR CHANTEUR DANSEUR CUISINIER
  BOULANGER BOUCHER FERMIER JARDINIER PECHEUR CHASSEUR PILOTE MARIN CORPS TETE VISAGE FRONT OEIL
  YEUX BOUCHE LEVRE DENT LANGUE MENTON JOUE OREILLE CHEVEU BARBE EPAULE BRAS COUDE POIGNET MAIN
  DOIGT ONGLE POITRINE DOS VENTRE TAILLE HANCHE JAMBE GENOU CHEVILLE PIED TALON COEUR POUMON
  CERVEAU SANG PEAU MUSCLE FORCE ENERGIE SANTE MALADIE DOULEUR REPOS SOMMEIL REVE PENSEE IDEE
  MEMOIRE SAVOIR SCIENCE HISTOIRE CULTURE PHRASE VOIX SON BRUIT SILENCE CRI RIRE SOURIRE LARME
  JOIE BONHEUR PLAISIR AMOUR AMITIE PAIX ESPOIR COURAGE FIERTE HONNEUR VERITE JUSTICE LIBERTE
  CHANCE DESTIN MYSTERE SECRET MAGIE MIRACLE TRESOR PEUR COLERE TRISTESSE DOUTE ENNUI SURPRISE
  EMOTION SENTIMENT TRAVAIL METIER PROJET EFFORT SUCCES ARGENT MONNAIE PIECE BILLET PRIX VALEUR
  ACHAT VENTE MARCHE MAGASIN BOUTIQUE BANQUE COMPTE DETTE GRAND PETIT GROS MINCE LONG COURT HAUT
  BAS LARGE ETROIT LOURD LEGER FORT FAIBLE RAPIDE LENT NEUF ANCIEN MODERNE BEAU JOLI LAID PROPRE
  SALE CLAIR SOMBRE BRILLANT TERNE CHAUD FROID TIEDE DOUX DUR MOU SEC HUMIDE PLEIN VIDE OUVERT
  FERME SIMPLE FACILE DIFFICILE POSSIBLE VRAI FAUX JUSTE EXACT CERTAIN SUR LIBRE SEUL DOUBLE
  TRIPLE PREMIER DERNIER PROCHAIN SUIVANT BON MAUVAIS MEILLEUR PIRE HEUREUX TRISTE CONTENT FACHE
  CALME SAGE FOU BRAVE LACHE GENTIL MECHANT RICHE PAUVRE CHER GRATUIT ROUGE BLEU VERT JAUNE
  VIOLET ROSE MARRON GRIS BLANC NOIR DORE ARGENTE PARLER DIRE RACONTER DEMANDER REPONDRE ECOUTER
  ENTENDRE VOIR REGARDER OBSERVER SENTIR GOUTER TOUCHER PRENDRE DONNER OFFRIR RECEVOIR GARDER
  PERDRE TROUVER CHERCHER MONTRER CACHER OUVRIR FERMER ENTRER SORTIR MONTER DESCENDRE ALLER VENIR
  PARTIR ARRIVER RESTER PASSER SUIVRE MARCHER COURIR SAUTER VOLER NAGER TOMBER LEVER ASSEOIR
  COUCHER DORMIR REVEILLER MANGER BOIRE CUISINER LAVER NETTOYER RANGER PORTER METTRE ENLEVER
  ACHETER VENDRE PAYER COUTER GAGNER JOUER TRAVAILLER ETUDIER APPRENDRE COMPRENDRE CONNAITRE
  PENSER CROIRE VOULOIR POUVOIR DEVOIR FALLOIR AIMER ADORER PREFERER DETESTER ESPERER ATTENDRE
  CRAINDRE PLEURER CHANTER DANSER DESSINER PEINDRE ECRIRE LIRE COMPTER CALCULER CREER CONSTRUIRE
  FABRIQUER REPARER CASSER COUPER COLLER TIRER POUSSER LANCER ATTRAPER TENIR POSER PLACER CHANGER
  DEVENIR COMMENCER FINIR CONTINUER ARRETER AIDER SAUVER PROTEGER DEFENDRE ATTAQUER BATTRE VAINCRE
  VIVRE MOURIR NAITRE GRANDIR
  ABRICOT ACCORD ACCUEIL ACTION ACTRICE ADRESSE AFFAIRE AFRIQUE AGENCE AGENDA AGENT AIGLE AILIER
  AIMANT ALBUM ALCOOL ALERTE ALGUE ALIMENT ALLIANCE ALLURE ALPHABET ALPIN AMANDE AMATEUR AMBIANCE
  AMBRE AMENDE AMENER AMICAL AMIRAL AMPOULE AMUSER ANALYSE ANCIEN ANCRE ANGLAIS ANGLE ANIMAL
  ANIMER ANNEAU ANNEXE ANNONCE ANNUEL ANONYME ANTENNE ANTIQUE APERCU APERO APPAREIL APPEL APPETIT
  APPORT APPRIS APPUI APRES AQUARIUM ARABE ARAIGNEE ARBITRE ARCADE ARCHE ARCHIVE ARCTIQUE ARDOISE
  ARENE ARMEE ARMURE AROME ARPEGE ARRET ARRIERE ARRIVEE ARROSER ARSENAL ARTERE ARTICLE ARTISAN
  ASPECT ASPIRER ASSAUT ASSEZ ASSIS ASSURER ASTUCE ATELIER ATHLETE ATLAS ATOME ATTACHE ATTAQUE
  ATTEINT ATTENTE ATTIRER ATTRAIT AUBERGE AUCUN AUDACE AUDIENCE AUDIO AUDIT AUGURE AULNE AUMONE
  AUPRES AUREOLE AURORE AUSSI AUTANT AUTEL AUTORITE AUTOUR AUTRE AVALER AVANCE AVANT AVARE AVENIR
  AVERSE AVERTIR AVEUGLE AVIATEUR AVIATION AVIDE AVOUER AVRIL AZOTE BABORD BACON BADGE BAGAGE
  BAGARRE BAHUT BAIGNER BAISER BAISSER BALADE BALAI BALANCE BALCON BALEINE BALISE BALLOT BALSA
  BAMBOU BANAL BANDE BANDIT BANJO BANQUET BAPTEME BARAQUE BARBIER BARBU BARDAGE BARGE BARIL BARMAN
  BAROQUE BARRAGE BARRE BARREAU BARRER BARYTON BASALTE BASCULE BASIN BASQUE BASSE BASSIN BASTION
  BATAILLE BATIMENT BATIR BATON BATTANT BATTUE BAUME BAVARD BAVER BAVURE BAYOU BAZAR BEAGLE BEANT
  BEAUTE BECANE BECHE BECQUER BEDON BEGAYER BEIGE BEIGNET BELGE BELIER BELLE BEMOL BENEFICE BENET
  BENIN BENIR BENNE BENOIT BERCEAU BERCER BERET BERGE BERGER BERLINE BERNE BESACE BESOGNE BESOIN
  BESTIAL BETAIL BETISE BETON BEVUE BIAIS BIBERON BIBLE BIBLIQUE BICHE BICYCLE BIDE BIDET BIDON
  BIELLE BIENVENU BIFTECK BIGAME BIGARRE BIGOT BIGOUDI BIJOU BILAN BILLET BILLARD BILLE BILLION
  BILLOT BINAIRE BINER BINGO BINOME BIOLOGIE BIOMASSE BIOPSIE BIOTYPE BIPEDE BIPLACE BIPLAN BIQUE
  BIQUETTE BIRMAN BISEAU BISER BISON BISOU BISQUE BISSER BISTROT BITUME BIVOUAC BIZARRE BIZUT
  BLABLA BLAGUE BLAIREAU BLAMER BLANCHE BLASON BLAZER BLEME BLEMIR BLESSER BLETTE BLEUET BLEUIR
  BLINDER BLINDAGE BLINI BLITZ BLOCAGE BLOCUS BLOND BLONDE BLOQUER BLOUSON BLOUSE BLUES BLUFF
  BLUTER BOBARD BOBINE BOBO BOCAGE BOCAL BOCK BOGIE BOGUE BOHEME BOISER BOISSON BOITE BOITER
  BOITIER BOLERO BOLIDE BOLIVAR BOMBE BOMBER BOND BONDE BONDIR BONHOMME BONI BONJOUR BONNE BONSOIR
  BONTE BONUS BONZE BOOMER BOOSTER BORAX BORDEL BORDER BORDURE BOREAL BORGNE BORNE BORNER BOSQUET
  BOSSE BOSSER BOSSU BOTTER BOTTIN BOUCAN BOUCHER BOUCLE BOUCLER BOUDER BOUDIN BOUER BOUEE BOUEUX
  BOUFFE BOUFFER BOUFFIR BOUFFON BOUGER BOUGIE BOUGON BOUILLE BOUILLIR BOUILLON BOULE BOULEAU
  BOULER BOULET BOULEUX BOULON BOULOT BOUQUET BOURBE BOURDE BOURDON BOURG BOURGEON BOURRE BOURRER
  BOURRU BOURSE BOUSER BOUSEUX BOUTADE BOUTER BOUTON BOUTURE BOVIN BOWLING BOXER BOYAU BOYCOTT
  BRADAGE BRADER BRAHMAN BRAIE BRAILLER BRAISE BRAISER BRAMER BRANCARD BRANDE BRANDIR BRANDON
  BRANLER BRAQUE BRAQUER BRASER BRASERO BRASIER BRASSE BRASSER BRAVADE BRAVER BRAVO BRAYER BREBIS
  BRECHE BRELAN BREME BRETELLE BRETON BREVE BREVET BREVETER BRIBE BRIDE BRIDER BRIDGE BRIEF BRIERE
  BRIGADE BRIGAND BRIGUER BRILLER BRIMADE BRIMER BRIQUE BRIQUET BRISANT BRISE BRISER BRISTOL
  BRISURE BROCARD BROCHE BROCHER BROCHET BRODER BROIE BROKER BROMATE BROME BRONCHE BRONZER
  BROSSAGE BROSSER BROU BROUET BROUTER BROYAGE BROYER BRUGNON BRUINE BRUINER BRUIRE BRUITER
  BRULAGE BRULANT BRULE BRULER BRULEUR BRULOT BRULURE BRUME BRUMEUX BRUN BRUNE BRUNIR BRUSQUE
  BRUTAL BRUTE BRUYANT BRUYERE BUBON BUCAL BUCHE BUCHER BUCHET BUDGET BUFFET BUFFLE BUGGY BUGLE
  BUISSON BULBE BULGARE BULLE BULLDOG BULLER BUNGALOW BUNKER BURETTE BURGER BURIN BURINER BURNOUS
  BUSQUE BUSSE BUSTE BUSTIER BUTANE BUTER BUTEUR BUTIN BUTINER BUTOIR BUTOR BUTTE BUTTER BUVABLE
  BUVARD BUVETTE BUVEUR BYZANTIN CABALE CABANE CABANON CABARET CABAS CABESTAN CABINE CABINET CABLE
  CABLER CABOCHON CABOT CABOTER CABOTIN CABRER CABRI CABRIO CACAO CACHAT CACHE CACHER CACHET
  CACHOT CACHOU CACTUS CADASTRE CADAVRE CADEAU CADENAS CADENCE CADET CADI CADMIUM CADRAN CADRE
  CADRER CADUC CAFEIER CAFEINE CAFETER CAFETIN CAFTAN CAGEOT CAGNOTTE CAGOULE CAHOT CAHOTER CAHUTE
  CAID CAILLE CAILLER CAILLOU CAIMAN CAIRN CAISSE CAISSIER CAISSON CAJOLER CAJOU CALAGE CALAMAR
  CALAO CALCIUM CALCUL CALCULER CALER CALFAT CALIBRE CALICE CALICO CALIFAT CALIFE CALIN CALINER
  CALMANT CALMAR CALMER CALORIE CALOT CALOTTE CALQUE CALQUER CALUMET CALUS CALVAIRE CALVITIE
  CAMAIL CAMAIEU CAMBER CAMBOUI CAMBRER CAMBUSE CAMEE CAMELIA CAMELOT CAMISOLE CAMPER CAMPEUR
  CAMPHRE CAMPING CAMPUS CAMUS CANAILLE CANAL CANARD CANARI CANASTA CANCAN CANCER CANCRE CANDELA
  CANDEUR CANDI CANDIDAT CANDIDE CANER CANETON CANETTE CANEVAS CANICHE CANIF CANIN CANINE CANIVEAU
  CANNABIS CANNE CANNELER CANNELLE CANNER CANNETTE CANNIBAL CANON CANOPEE CANOT CANOTER CANOTIER
  CANTAL CANTATE CANTINE CANTIQUE CANTON CANTONAL CANTOR CANULAR CANULE CAPABLE CAPACITE CAPELAN
  CAPELINE CAPER CAPITAL CAPITAN CAPITEUX CAPITON CAPON CAPONNER CAPORAL CAPOT CAPOTE CAPOTER
  CAPRE CAPRICE CAPRIN CAPRON CAPSULE CAPTAGE CAPTER CAPTEUR CAPTIF CAPTION CAPTIVE CAPTURER
  CAPUCE CAPUCHE CAPUCHON CAPUCIN CAQUE CAQUET CAQUETER CARABE CARABIN CARACO CARAFE CARAFON
  CARAIBE CARAMEL CARAT CARBONE CARBURE CARCAN CARDAGE CARDAN CARDE CARDER CARDINAL CARDON CAREME
  CARENCE CARENE CARENER CARESSE CARESSER CARGO CARGUE CARIBOU CARIE CARIER CARILLON CARMIN
  CARNAGE CARNAL CARNAVAL CARNE CARNET CAROGNE CAROUBE CARPE CARPETTE CARQUOIS CARRE CARREAU
  CARRELER CARRER CARRIER CARRIOLE CARRURE CARTEL CARTER CARTIER CARTON CASAQUE CASBAH CASCADER
  CASEINE CASER CASERNE CASEUX CASIER CASINO CASQUETTE CASSABLE CASSANT CASSATE CASSE CASSER
  CASSETTE CASSIER CASSINE CASSIS CASSON CASSURE CASTE CASTEL CASTING CASTOR CASTRAT CASTRER
  CASUEL CATALAN CATCH CATHARE CATHODE CATIN CATOGAN CAUDAL CAUSAL CAUSANT CAUSE CAUSER CAUSERIE
  CAUSEUR CAUTION CAVALE CAVALER CAVALIER CAVEAU CAVECON CAVER CAVERNE CAVIAR CAVISTE CAVITE CEANS
  CECITE CEDER CEDILLE CEDRAT CEDRE CEINDRE CELADON CELEBRE CELEBRER CELER CELERI CELESTE CELIBAT
  CELLE CELLIER CELLULE CELTE CELTIQUE CEMENT CENACLE CENDRE CENDRER CENDRIER CENE CENSE CENSEUR
  CENSURE CENSURER CENTAURE CENTIEME CENTIME CENTRAGE CENTRAL CENTRE CENTRER CENTUPLE CENTURIE
  CEPAGE CEPE CERBERE CERCEAU CERCLAGE CERCLE CERCLER CERCUEIL CEREALE CEREBRAL CERFEUIL CERISAIE
  CERISIER CERIUM CERNE CERNER CERTAIN CERTES CERUMEN CERUSE CERVELAS CERVELET CERVELLE CERVICAL
  CERVOISE CESAR CESAREE CESARIEN CESIUM CESSANT CESSER CESSION CESTE CESURE CETACE CHABLIS CHACAL
  CHACUN CHAGRIN CHAHUT CHAHUTER CHAINAGE CHAINE CHAINER CHAINON CHAIR CHAIRE CHALAND CHALE CHALET
  CHALEUR CHALOUPE CHALUT CHALUTER CHAMADE CHAMANE CHAMBARD CHAMBORD CHAMBRER CHAMEAU CHAMOIS CHAMP
  CHANCE CHANCER CHANCEUX CHANCRE CHANDAIL CHANGE CHANGER CHANGEUR CHANOINE CHANT CHANTAGE CHANTER
  CHANTIER CHANVRE CHAOS CHAPE CHAPELET CHAPELLE CHAPERON CHAPITRE CHAPON CHAQUE CHARABIA CHARADE
  CHARBON CHARDON CHARGE CHARGER CHARGEUR CHARIOT CHARISMA CHARITE CHARLOT CHARME CHARMER CHARMEUR
  CHARNEL CHARNIER CHARNUE CHAROGNE CHARPIE CHARRIER CHARRON CHARRUE CHARTE CHARTER CHARTRE CHASSE
  CHASSER CHASSEUR CHASSIE CHASSIS CHASTE CHASTETE CHASUBLE CHATIER CHATON CHATOYER CHATRE CHATTE
  CHAUDEAU CHAUDRON CHAUFFE CHAUFFER CHAUME CHAUMIER CHAUSSE CHAUSSER CHAUVE CHAUVIN CHAUX CHAVIRER
  CHEBEC CHECK CHEIKH CHELEM CHEMINEE CHEMINER CHEMINOT CHENAIE CHENAL CHENE CHENEAU CHENET CHENIL
  CHENILLE CHEPTEL CHEQUE CHERE CHERI CHERIF CHERIR CHERTE CHERUBIN CHETIF CHEVAL CHEVALET CHEVELU
  CHEVESNE CHEVET CHEVRE CHEVREAU CHEVRON CHIASME CHIBOUK CHICANE CHICANER CHICHE CHICOT CHIEN
  CHIENNE CHIFFON CHIFFRE CHIFFRER CHIGNON CHIMERE CHIMIE CHIMIQUE CHIMISTE CHINAGE CHINE CHINER
  CHINOIS CHINOISE CHINON CHINTZ CHIOT CHIOURME CHIPER CHIPIE CHIPOTER CHIPS CHIQUE CHIQUER
  CHLORATE CHLORE CHLORURE CHOEUR CHOIR CHOISI CHOISIR CHOIX CHOLERA CHOMAGE CHOMER CHOMEUR CHOP
  CHOPINE CHOPPER CHOQUANT CHOQUER CHORAL CHORALE CHORISTE CHORUS CHOSE CHOUAN CHOUCAS CHOUCHOU
  CHOUETTE CHOURER CHOYER CHRETIEN CHRISME CHRIST CHROME CHROMER CHROMO CHRONO CHUTE CHUTER CHYLE
  CHYME CIBLE CIBLER CIBOIRE CIBOULE CICERONE CIERGE CIGALE CIGARE CIGOGNE CIGUE CILICE CILLER
  CIMENT CIMENTER CIMIER CINABRE CINEASTE CINGLANT CINGLER CINTRE CINTRER CIPAYE CIPPE CIRAGE
  CIRCA CIRCUIT CIRCULER CIREUR CIRIER CIRQUE CIRRHE CIRRHOSE CISAILLE CISEAU CISELER CISELEUR
  CISELURE CISTE CITADIN CITATION CITER CITERNE CITHARE CITOYEN CITRATE CITRIN CITRIQUE CIVET
  CIVETTE CIVIERE CIVIL CIVIQUE CIVISME CLABAUD CLABOTER CLAC CLAFIR CLAIRE CLAIRON CLAMEUR CLAMP
  CLAMPIN CLAP CLAPET CLAPIER CLAPIR CLAPOTER CLAPPE CLAPPER CLAQUE CLAQUER CLARINE CLARTE CLASSE
  CLASSER CLASSEUR CLAUSE CLAVEAU CLAVECIN CLAVETTE CLAYETTE CLAYMORE CLAYON CLEMENCE CLEMENT
  CLERC CLERGE CLERICAL CLICHE CLIENT CLIFTON CLIGNER CLIMAT CLIN CLINIQUE CLIP CLIPPER CLIQUE
  CLIQUER CLIQUET CLISSAGE CLISSE CLISSER CLIVAGE CLIVER CLOACA CLOCHE CLOCHER CLOCHARD CLOISON
  CLOITRE CLOITRER CLONE CLONER CLOPER CLOPINER CLOPORTE CLOQUE CLOQUER CLORE CLOSERIE CLOSET
  CLOTURE CLOTURER CLOUAGE CLOUER CLOUTER CLOUTIER CLOWN CLUBBING CLUSE COACTEUR COACH COACHER
  COAGULER COALISER COASSE COASSER COBALT COBAYE COBRA COCAGNE COCAINE COCARDE COCASSE COCCYX
  COCHE COCHER COCHET COCHON COCKTAIL COCON COCOTIER COCOTTE CODEC CODER CODEX CODILLE CODON
  COFFRE COFFRER COFFRET COGNAC COGNER COGNITIF COHERENT COHESION COHORTE COHUE COIFFE COIFFER
  COIFFEUR COIFFURE COINCER COINCIDE COING COLBACK COLEREUX COLIBRI COLIN COLIQUE COLIS COLISEE
  COLLAGE COLLANT COLLECTE COLLEGE COLLER COLLET COLLETER COLLEY COLLOIDE COLLOQUE COLLUDER
  COLLYRE COLMATER COLOMBE COLOMBO COLON COLONEL COLONIAL COLONIE COLONNE COLORANT COLORER
  COLORIER COLORIS COLOSSAL COLOSSE COLTAN COLZA COMBAT COMBE COMBIEN COMBINER COMBLE COMBLER
  COMEDIE COMEDIEN COMICE COMIQUE COMITE COMME COMMENT COMMERCE COMMERE COMMIS COMMODE COMMUN
  COMMUNAL COMMUNE COMMUTER COMPACT COMPAGNE COMPARER COMPARSE COMPAS COMPATIR COMPENSE COMPERE
  COMPILER COMPLET COMPLEXE COMPLICE COMPLOT COMPORTE COMPOSER COMPOTE COMPOST COMPOUND COMPRIME
  COMPRIS COMPTAGE COMPTANT COMPTER COMPTEUR COMPTOIR COMPULSE COMPUT COMTE COMTESSE CONCAVE
  CONCEDER CONCEPT CONCERT CONCILE CONCIS CONCLAVE CONCLURE CONCLU CONCORDE CONCOURS CONCRET
  CONCUBIN CONDAMNE CONDENSE CONDIGNE CONDOR CONDUITE CONDYLE CONFERER CONFETTI CONFIANT CONFIER
  CONFIN CONFINER CONFIRME CONFIT CONFLIT CONFRERE CONFUS CONGE CONGELER CONGRE CONGRES CONGRUS
  CONIFERE CONIQUE CONJOINT CONJUGAL CONJUGUE CONJURER CONNU CONOIDE CONQUE CONQUETE CONSCRIT
  CONSEIL CONSENTI CONSIGNE CONSOLE CONSOLER CONSOMME CONSONNE CONSORT CONSPUER CONSTANT CONSTAT
  CONSUL CONSULAT CONTACTE CONTE CONTENIR CONTENT CONTENTE CONTENU CONTER CONTESTE CONTEXTE
  CONTIGU CONTINU CONTOUR CONTRAT CONTRE CONTREE CONTRIT CONTRITE CONTROLE CONTUS CONVAINC
  CONVENIR CONVENT CONVENU CONVERGE CONVEXE CONVIER CONVIVE CONVOI CONVOLER CONVOYER COOLIE
  COOPTER COPAIN COPAL COPEAU COPIE COPIER COPIEUX COPILOTE COPINE COPINER COPTER COPULE COQUE
  COQUERET COQUET COQUETTE COQUILLE COQUIN COQUINE CORAIL CORAN CORBEAU CORDAGE CORDE CORDEAU
  CORDER CORDIAL CORDON COREE COREEN CORIACE CORME CORMIER CORMORAN CORNAC CORNARDE CORNE CORNEE
  CORNER CORNET CORNETTE CORNICHE CORNIER CORNU COROLLE CORONA CORONAL CORONER COROZO CORPOREL
  CORPUS CORRECT CORRIDOR CORRIGER CORRODER CORROI CORROSIF CORROYER CORSAGE CORSAIRE CORSE
  CORSER CORSET CORTEGE CORTEX CORTICAL CORVEE CORVETTE CORYPHEE CORYZA COSAQUE COSINUS COSMIQUE
  COSMOS COSSE COSSER COSSU COSTAL COSTAUD COSTUME COSTUMER COTEAU COTER COTERIE COTIER COTILLON
  COTINGA COTISER COTON COTOYER COTRE COTTAGE COTTE COUARD COUCHE COUCOU COUDE COUDER COUDOYER
  COUDRE COUDRIER COUENNE COUGAR COUINER COULAGE COULANT COULEE COULER COULEUR COULIS COULISSE
  COUPABLE COUPAGE COUPANT COUPE COUPELLE COUPER COUPERET COUPEUR COUPLE COUPLER COUPLET COUPOLE
  COUPON COUPURE COURANT COURBATU COURBE COURBER COURBURE COUREUR COURGE COURIER COURIR COURONNE
  COURRIER COURROIE COURROUX COURS COURSIER COURSON COURTAGE COURTAUD COURTE COURTINE COURTOIS
  COUSCOUS COUSEUSE COUSINER COUSU COUTANT COUTELAS COUTEUX COUTIL COUTUME COUTURE COUTURER
  COUVAIN COUVEE COUVENT COUVER COUVERT COUVREUR COUVRIR COVALENT COVENANT COWBOY COXAL COYOTE
  CRAC CRACHAT CRACHER CRACHIN CRACKER CRACRA CRADO CRAIE CRAINDRE CRAINTE CRAM CRAMER CRAMPE
  CRAMPON CRAN CRANE CRANER CRANEUR CRANIAL CRANIEN CRANTER CRAPAUD CRAPULE CRAQUAGE CRAQUER
  CRASH CRASSE CRASSEUX CRATERE CRAVACHE CRAVATE CRAVATER CRAWL CRAWLER CRAYEUX CREANCE CREATEUR
  CREATIF CREATION CRECELLE CRECHE CREDENCE CREDIBLE CREDIT CREDITER CREDO CREDULE CREMERIE
  CREMEUX CREMIER CRENAGE CRENEAU CRENELER CRENER CREOLE CREOSOTE CREPAGE CREPE CREPER CREPI
  CREPIN CREPINE CREPIR CREPITER CREPON CRESSON CRETACE CRETE CRETIN CRETINE CRETON CRETONNE
  CREUSAGE CREUSE CREUSER CREUSET CREUX CREVANT CREVASSE CREVE CREVER CRIAGE CRIANT CRIARD CRIBLE
  CRIBLER CRICKET CRIER CRIEUR CRIME CRIMINEL CRINIERE CRIQUE CRIQUET CRISE CRISPER CRISSER
  CRITIQUE CROASSER CROCHE CROCHER CROCHET CROCHU CROCO CROCUS CROIRE CROISADE CROISE CROISEE
  CROISER CROISEUR CROIT CROITRE CROIX CROMLECH CROONER CROQUANT CROQUE CROQUER CROQUET CROQUIS
  CROSSE CROSSER CROTALE CROTTE CROTTER CROTTIN CROULANT CROULER CROUP CROUPE CROUPIER CROUPION
  CROUPIR CROUTE CROUTON CROYABLE CROYANCE CROYANT CRUAUTE CRUCHE CRUCHON CRUCIAL CRUCIFIE
  CRUCIFIX CRUDITE CRUEL CRUMENT CRURAL CRUSTACE CRYOGENE CRYPTAGE CRYPTE CRYPTER CUBAGE CUBAIN
  CUBER CUBIQUE CUBISME CUBISTE CUBITUS CUEILLIR CUILLER CUIRASSE CUIRE CUISANT CUISSARD CUISSE
  CUISSON CUISTOT CUITE CUIVRAGE CUIVRER CULASSE CULBUTE CULBUTER CULMINER CULOT CULOTTE CULOTTER
  CULTE CULTIVER CULTUREL CUMIN CUMUL CUMULARD CUMULER CUMULUS CUNETTE CUPIDE CUPIDITE CUPIDON
  CUPULE CURABLE CURAGE CURARE CURATEUR CURATIF CURCUMA CUREE CURER CURETAGE CURETER CURETTE
  CUREUR CURIE CURIEUX CURISTE CURRY CURSEUR CURSIF CURSIVE CURSUS CUSCUTE CUSPIDE CUSTODE CUTANE
  CUTICULE CUTTER CUVAGE CUVEAU CUVEE CUVER CUVETTE CUVIER CYANOSE CYANURE CYBER CYCADEE CYCLABLE
  CYCLAMEN CYCLE CYCLIQUE CYCLISME CYCLISTE CYCLONE CYCLOPE CYGNE CYLINDRE CYMAISE CYMBALE CYNIQUE
  CYNISME CYPRES CYSTITE CZAR
  SOLAIRE HORIZON VOYAGE AVENTURE CATHEDRALE UNIVERS FLEURS ARBRES TERRES PLAGES NEIGES NUAGES
  MONDES COEURS CHANTS FORETS ROCHES PERLES TIGRES BRAVES CHATEAUX LUMIERES RIVIERES PLANETES
  DIAMANTS CRISTAUX BONHEURS MYSTERES CHAMBRES CUISINES FENETRES SOLEILS ETOILES TRESORS VOYAGES
  JARDINS PRAIRIES CASCADES MONTAGNES AVENTURES CHEVALIERS ORCHESTRES CHOCOLATS PAPILLONS
  EMERAUDES VICTOIRES
  WEB WEBS WIFI WOK WATT WATTS WHISKY WAGON WAGONS WATT SHOW SHOWS CLOWN SANDW TWEED KIWI
  WATER WATERY WHIST WALTZ WATTS SWING TWIST CLOWNS KIWIS WOKS KAYAK KEBAB KENDO KOALA KARMA
  `,
  FR_DRAWING_PROMPTS
);
var DE_DRAWING_PROMPTS = parseDrawingPrompts([
  // Animals
  "hund",
  "katze",
  "pferd",
  "kuh",
  "schwein",
  "schaf",
  "ziege",
  "kaninchen",
  "maus",
  "hamster",
  "l\xF6we",
  "tiger",
  "elefant",
  "giraffe",
  "zebra",
  "affe",
  "gorilla",
  "b\xE4r",
  "eisb\xE4r",
  "panda",
  "wolf",
  "fuchs",
  "hirsch",
  "k\xE4nguru",
  "koala",
  "kamel",
  "nilpferd",
  "nashorn",
  "krokodil",
  "schlange",
  "schildkr\xF6te",
  "frosch",
  "eidechse",
  "dinosaurier",
  "drache",
  "einhorn",
  "ph\xF6nix",
  "adler",
  "eule",
  "papagei",
  "pinguin",
  "flamingo",
  "ente",
  "schwan",
  "huhn",
  "hahn",
  "taube",
  "kolibri",
  "fledermaus",
  "schmetterling",
  "biene",
  "ameise",
  "spinne",
  "marienk\xE4fer",
  "libelle",
  "schnecke",
  "fisch",
  "hai",
  "wal",
  "delfin",
  "tintenfisch",
  "qualle",
  "krabbe",
  "hummer",
  "seestern",
  "seepferdchen",
  "clownfisch",
  "robbe",
  "walross",
  "biber",
  "igel",
  "eichh\xF6rnchen",
  "waschb\xE4r",
  "faultier",
  // Food & Drink
  "apfel",
  "banane",
  "orange",
  "zitrone",
  "erdbeere",
  "kirsche",
  "traube",
  "wassermelone",
  "melone",
  "ananas",
  "mango",
  "avocado",
  "tomate",
  "kartoffel",
  "karotte",
  "zwiebel",
  "knoblauch",
  "brokkoli",
  "mais",
  "pilz",
  "brot",
  "brezel",
  "br\xF6tchen",
  "k\xE4se",
  "ei",
  "spiegelei",
  "pizza",
  "hamburger",
  "bratwurst",
  "currywurst",
  "schnitzel",
  "spaghetti",
  "sushi",
  "salat",
  "suppe",
  "sandwich",
  "popcorn",
  "pommes",
  "eis",
  "eist\xFCte",
  "kuchen",
  "geburtstagstorte",
  "keks",
  "donut",
  "schokolade",
  "bonbon",
  "lutscher",
  "honig",
  "kaffee",
  "kaffeetasse",
  "tee",
  "milch",
  "orangensaft",
  "limonade",
  "wasserflasche",
  "weinglas",
  "bier",
  // Nature & Space
  "sonne",
  "mond",
  "vollmond",
  "stern",
  "sternschnuppe",
  "wolke",
  "regen",
  "gewitter",
  "blitz",
  "regenbogen",
  "schnee",
  "schneeflocke",
  "schneemann",
  "wind",
  "tornado",
  "vulkan",
  "berg",
  "strand",
  "insel",
  "einsame insel",
  "w\xFCste",
  "kaktus",
  "wald",
  "baum",
  "palme",
  "blume",
  "rose",
  "sonnenblume",
  "tulpe",
  "kleeblatt",
  "blatt",
  "fluss",
  "wasserfall",
  "see",
  "ozean",
  "welle",
  "eisberg",
  "planet",
  "erde",
  "saturn",
  "rakete",
  "astronaut",
  "ufo",
  "au\xDFerirdischer",
  "teleskop",
  "galaxie",
  "schwarzes loch",
  "komet",
  "sonnenfinsternis",
  "lagerfeuer",
  "feuer",
  // Objects & Home
  "haus",
  "schloss",
  "burg",
  "turm",
  "br\xFCcke",
  "leuchtturm",
  "windm\xFChle",
  "kirche",
  "schule",
  "krankenhaus",
  "zelt",
  "iglu",
  "pyramide",
  "wolkenkratzer",
  "t\xFCr",
  "fenster",
  "leiter",
  "bett",
  "stuhl",
  "tisch",
  "sofa",
  "lampe",
  "spiegel",
  "uhr",
  "sanduhr",
  "wecker",
  "schl\xFCssel",
  "vorh\xE4ngeschloss",
  "regenschirm",
  "brille",
  "sonnenbrille",
  "hut",
  "krone",
  "schuh",
  "stiefel",
  "socke",
  "hemd",
  "hose",
  "kleid",
  "schal",
  "handschuh",
  "rucksack",
  "koffer",
  "handtasche",
  "geldbeutel",
  "telefon",
  "computer",
  "fernseher",
  "kamera",
  "mikrofon",
  "kopfh\xF6rer",
  "lautsprecher",
  "batterie",
  "gl\xFChbirne",
  "kerze",
  "taschenlampe",
  "magnet",
  "kompass",
  "schatzkarte",
  "schatztruhe",
  "buch",
  "heft",
  "bleistift",
  "kugelschreiber",
  "pinsel",
  "schere",
  "lineal",
  "hammer",
  "schraubenzieher",
  "s\xE4ge",
  "axt",
  "schaufel",
  "besen",
  "eimer",
  "zahnb\xFCrste",
  "seife",
  "dusche",
  "badewanne",
  "tasse",
  "glas",
  "teller",
  "l\xF6ffel",
  "gabel",
  "messer",
  "pfanne",
  "topf",
  "k\xFChlschrank",
  "toaster",
  "ventilator",
  "luftballon",
  "hei\xDFluftballon",
  "papierdrachen",
  "geschenk",
  "pokal",
  "medaille",
  "flagge",
  "m\xFCnze",
  "diamant",
  "ring",
  // Transport
  "auto",
  "polizeiauto",
  "krankenwagen",
  "feuerwehrauto",
  "bus",
  "taxi",
  "lastwagen",
  "traktor",
  "fahrrad",
  "motorrad",
  "roller",
  "skateboard",
  "zug",
  "u-bahn",
  "stra\xDFenbahn",
  "flugzeug",
  "hubschrauber",
  "schiff",
  "piratenschiff",
  "segelboot",
  "u-boot",
  "kanu",
  "yacht",
  "anker",
  // People, Jobs & Fantasy
  "k\xF6nig",
  "k\xF6nigin",
  "prinzessin",
  "ritter",
  "pirat",
  "ninja",
  "zauberer",
  "hexe",
  "geist",
  "vampir",
  "zombie",
  "mumie",
  "skelett",
  "roboter",
  "superheld",
  "clown",
  "fee",
  "meerjungfrau",
  "engel",
  "teufel",
  "arzt",
  "feuerwehrmann",
  "polizist",
  "koch",
  "maler",
  "musiker",
  "fu\xDFballer",
  "lehrer",
  "bauer",
  "detektiv",
  "t\xE4nzerin",
  "s\xE4nger",
  "taucher",
  "angler",
  // Sports, Music & Fun
  "fu\xDFball",
  "basketball",
  "tennis",
  "baseball",
  "golf",
  "boxen",
  "schwimmen",
  "skifahren",
  "surfen",
  "schach",
  "w\xFCrfel",
  "spielkarten",
  "domino",
  "puzzle",
  "videospiel",
  "gitarre",
  "klavier",
  "geige",
  "trompete",
  "saxophon",
  "trommel",
  "fl\xF6te",
  "harfe",
  "musiknote",
  "kino",
  "zirkus",
  "riesenrad",
  "achterbahn",
  "schaukel",
  "rutsche",
  "trampolin",
  // Multi-word scenes & landmarks
  "brandenburger tor",
  "eiffelturm",
  "freiheitsstatue",
  "schiefer turm",
  "baumhaus",
  "sandburg",
  "schneeballschlacht",
  "sonnenuntergang",
  "sonnenaufgang",
  "schwarze katze",
  "goldfisch",
  "gummiente",
  "teddyb\xE4r",
  "weihnachtsbaum",
  "weihnachtsmann",
  "halloween k\xFCrbis",
  "spinnennetz",
  "vogelscheuche",
  "lichtschwert",
  "zauberstab",
  "fliegender teppich",
  "kristallkugel",
  "zaubertrank",
  "zeitmaschine",
  "rennwagen",
  "papierschiff",
  "papierflieger",
  "fingerabdruck",
  "gebrochenes herz",
  "feuerwerk",
  "schokoladenkuchen",
  "obstsalat",
  "hei\xDFe suppe"
]);
var DE_GRID_WORDS = buildCleanWordList(
  `
  ALT ARM ART AST AUE AUS BAD BAR BAU BEI BIN BIS BOT BOX BUS DAS DEM DEN DER DIE DIR DOM DUO EHE EHR
  EID EIL EIN EIS ELF END ENG ERB ERD ERZ ESS FAD FAN FAX FEE FIT FIX FUG FUR GAB GAG GAR GAS GAU GEB
  GEH GEL GEN GUT HAB HAI HAT HAU HEB HER HEU HIN HOF HOL HUB HUF HUT ICH IHM IHN IHR INN ION IST JAG
  JET JOB JOD JOG JUX KAI KAM KAP KAU KLO KUH KUR LAB LAG LAU LEB LEE LEG LID LOB LOG LOK LOS LOT LUG
  LUX MAG MAI MAL MAN MAT MET MIR MIT MIX MOB MOD MUS MUT NAG NAH NEU NIE NIX NOT NUN NUR NUT ODE OHM
  OHR OMA OMI OPA ORT OST PAN PAP PAR PAS PAT PER PET PIN POD POL POP POS POT PRO PUB PUR RAD RAM RAN
  RAP RAR RAS RAT RAU REB REG REH REI ROB ROH ROM ROS ROT RUF RUM SAG SAH SAT SAU SEE SEH SEI SET SEX
  SIE SKA SKI SOD SOG SOL SON SOS SUB SUD TAG TAL TAN TAT TAU TAX TEE TIP TOB TOD TON TOP TOR TOT TUE
  TUN TUT UHR ULM UNI UNS VIA VOM VON VOR WAG WAR WAS WEB WEG WEM WEN WER WES WIE WIR WOK YAK YEN ZIG
  ZOO ZUG
  ABER ACHT ADEL ADER AFFE AGIL AHNE AHNT AKTE AKUT ALGE ALLE ALPE ALTE AMEN AMME AMOK AMTE AMTS ANNO
  ARGE ARIE ARME ARMS ARZT ASCH ASPE ASSE ASTE ASTS ASYL ATEM ATOM AUCH AUEN AUGE AULA AURA AUTO AXEL
  AXTE AZUR BABY BACH BACK BADE BAHN BALD BALG BALK BALL BALZ BAND BANG BANK BANN BARE BARS BART BASE
  BASS BAST BAUE BAUM BAUS BAUT BEBE BEET BEIL BEIN BELL BERG BERN BEST BETA BETE BETT BIEN BIER BILD
  BIND BIRK BISS BIST BLEI BLOC BLOG BLUT BOCK BODE BOHR BOJE BOND BONN BOOM BOOT BORD BORN BOSS BOTE
  BOXE BRAT BREI BROT BRUT BUBE BUCH BUDE BUND BUNT BURG BUSS CAFE CHAT CHEF CHIC CHIP CITY CLAN CLIP
  CLOU CLUB CODE COKE COLA COOL COUP DACH DAME DANK DARM DART DATA DEAL DECK DEKO DEMO DICH DICK DIEB
  DIEN DIES DIET DILL DING DINO DIVA DOCK DOCH DOJO DOME DOOF DORF DORN DOSE DRAN DREH DREI DRIN DRUM
  DUAL DUEL DUET DUFT DUMM DUNE DUNG DUNN EBBE EBEN EBER ECHT ECKE EDEL EDEN EDLE EGGE EHEN EHER EHRE
  EIBE EIDE EIER EILE EILT EINE EINS EISE EKEL ELAN ELBE ELCH ELFE ELLE ENDE ENGE ENTE EPOS ERBE ERBT
  ERDE ERGO ERLE ERNT ERST ERZE ESCH ESEL ESPE ESSE ESST ETAT ETUI ETWA EUCH EUER EULE EURE EURO EXAM
  EXIL EXIT EXPO FACH FADE FAHL FAHN FAHR FAIR FAKE FALL FALT FAND FANG FANS FARB FARM FASE FASS FAST
  FAUL FAUN FEGE FEGT FEHL FEIG FEIL FEIN FELD FELL FELS FERN FEST FETE FETT FIEL FIES FILM FILZ FIND
  FINK FINN FIXE FLAG FLAK FLAT FLIE FLIP FLOH FLOP FLOT FLUG FLUR FLUT FLUX FOHN FOLG FOLK FOND FORM
  FORT FOTO FRAU FREI FROH FRUH FUGE FUGT FUHL FUHR FULL FUND FUNF FUNK FURZ FUSS GABE GALA GANG GANS
  GARE GARN GART GASE GAST GAUL GEBE GEBT GEHE GEHT GELD GELB GELL GEMS GENF GERE GERN GIER GIFT GILT
  GING GIPS GLAS GLUT GNAD GOLD GOLF GOND GONG GRAB GRAD GRAM GRAN GRAT GRAU GROB GROG GUCK GULF GURU
  GUTE GUTS HAAR HABE HABT HACK HAFE HAFT HAGE HAHN HAIE HAIN HAKE HALL HALM HALO HALT HAND HANG HANS
  HART HASE HAST HAUE HAUS HAUT HEBE HEBT HECK HEER HEFE HEFT HEGE HEGT HEIL HEIM HELD HELF HELL HELM
  HEMD HERB HERD HERO HERR HERZ HEUE HEUT HIEB HIER HIRN HIRT HISS HOCH HOCK HOFE HOFF HOHE HOHL HOHN
  HOLD HOLM HOLT HOLZ HORN HORT HOSE HOST HUFE HUHN HUND HUNG HUPE HUPF HUTE HUTS IBIS IDEE IDOL IGEL
  IHRE IKON IMAM INFO INKA IODE IONS IOTA IRAK IRAN IREN IRRE IRRT ISAR ITEM JADE JAGE JAGT JAHR JAZZ
  JEAN JEDE JENA JENE JETS JOBS JODE JUDO JULI JUNG JUNI JURA JURY JUTE KAHL KAHN KAKI KALB KALI KALK
  KALT KAMM KAMP KANT KAPO KAPP KARG KARL KARP KART KASE KATE KAUF KAUM KAUT KECK KEHL KEHR KEIF KEIL
  KEIM KEIN KEKS KELT KENN KERB KERL KERN KESS KHAN KICK KIEL KIEN KIES KIEZ KILO KILT KIND KINN KINO
  KIPP KIST KITA KITT KIWI KLAM KLAN KLAP KLAR KLAU KLEE KLEI KLEM KLIP KLON KLOP KLOS KLOT KLUB KLUG
  KNAB KNAP KNIE KNIF KNOB KNOP KNOT KOCH KOHL KOJE KOKA KOKS KOLA KOMA KOMM KOOG KOPF KORB KORD KORK
  KORN KOSE KOST KOTE KOTS KRAB KRAM KRAN KRAS KRAT KREB KREM KRIE KRIM KRON KRUG KRUM KUBA KUCK KUDU
  KUHE KUHL KUHN KULI KULT KUND KURE KURS KURT KURZ KUSS LABE LABS LABT LACH LACK LADE LADT LAGE LAGS
  LAGT LAHM LAIE LAKE LAMA LAMM LAMP LAND LANG LAPP LARM LARS LASE LASS LAST LAUB LAUE LAUF LAUG LAUN
  LAUS LAUT LAVA LAVE LEBE LEBT LECK LEER LEGE LEGT LEHM LEHN LEIB LEID LEIH LEIM LEIN LEIS LEIT LENK
  LENZ LERN LESE LEST LEUT LICH LIDE LIDO LIEB LIED LIEF LIEG LIEH LIEN LIES LIET LIGA LILA LIMA LIME
  LIMO LIND LINE LINK LINS LIRA LISA LIST LIVE LOBE LOBS LOBT LOCH LOCK LODE LOFT LOGE LOGO LOGS LOGT
  LOHE LOHN LOHT LORD LORE LOSE LOTE LOTH LOTO LOTS LOWE LUDE LUFT LUGE LUGS LUGT LUKE LULU LUMP LUNA
  LUND LUPE LUPF LUST LUTE LUXE LYNX LYON LYRA MACH MADE MAGD MAHL MAHN MAID MAIL MAIS MALE MALT MAMA
  MANN MARK MARS MASS MAST MATE MATT MAUL MAUS MEHL MEHR MEIN MELD MELK MEMO MENG MERK MESS METT MIEN
  MIES MIET MILD MILZ MIME MINE MINI MINT MINZ MIST MITT MODE MOHN MOHR MOIN MOLE MOLL MOND MONO MOOR
  MOOS MOPS MORD MOST MUDE MUFF MUHE MUHL MULL MUND MUSE MUSK MUSS MUTE MUTS NABE NACH NACK NAGE NAGT
  NAHE NAHM NAHT NAIV NAME NANA NAPP NARR NASE NASS NATO NEBE NECK NEHM NEID NEIG NEIN NENN NEON NEPP
  NERD NERV NEST NETT NEUE NEUN NIMM NIXE NOAH NORD NORM NOTE NOVA NULL NUSS OASE OBER OBST OCHS ODEN
  ODER ODEM OFEN OHNE OHRE OKAY OLIG OLIM OLIV OMAS OMEN OMIS ONYX OPAL OPAS OPER OPUS ORAL ORCA ORGA
  ORTE ORTS OSTE OSTS OTTO OVAL OXID PAAR PACK PAGE PAIR PALM PAMP PAPA PAPE PAPP PARA PARK PART PASS
  PAST PATE PATT PAUK PAUL PAUS PECH PEIL PEIN PELZ PENG PENN PERU PEST PETZ PFAD PFUI PICK PIEK PIEP
  PIER PIET PILS PILZ PIMP PINE PING PINK PINS PION PIST PITA PLAN PLAT PLOP PLOT PLUS POET POKE POLE
  POLO POMP PONY POOL POPE PORE PORT POSE POST POTT PRAG PRIM PRIO PROB PROF PROG PROM PROP PSST PUCK
  PUFF PULL PULP PULS PUMA PUMP PUNK PUNT PUPA PUPE PURE PUST PUTE PUTS PUTT PUTZ QUAD QUAI QUAK QUAL
  QUAR QUID QUIZ RABE RACK RADE RADS RAFF RAGE RAGT RAHM RAID RAJA RAMM RAMP RAND RANG RANK RANN RAPP
  RAPS RARE RASE RASP RAST RATE RATS RAUB RAUF RAUH RAUM RAUN RAUP RAUS RAUT RAVE REAL REBE RECK REDE
  REED REEF REFF REGE REGT REHE REHN REIF REIN REIS REIZ RENN RENT REPO REST REUE REUT RHEA RICH RICK
  RIED RIEF RIEG RIEM RIES RIET RIFF RIFT RIGA RIGG RILL RIND RING RINK RINN RIOT RISK RISS RIST RITE
  RITT RITZ ROBE ROCK RODE ROHE ROHR ROLE ROLF ROLL ROMA ROME ROSA ROSE ROSI ROTA ROTE ROTI ROTO ROTS
  ROTT RUBE RUBY RUCK RUDE RUFE RUFF RUFS RUFT RUGE RUGT RUHE RUHM RUHN RUHT RUIN RULE RUMP RUMS RUND
  RUNE RUNG RUPF RUSE RUSH RUSS RUST RUTE RUTH RUTS SAAL SAAT SACH SACK SAFE SAFT SAGA SAGE SAGO SAGS
  SAGT SAHE SAHT SAKE SAKI SALE SALM SALZ SAME SAND SANG SANK SANS SARG SARI SASS SATE SATT SATZ SAUE
  SAUM SAUN SAUT SCAN SECT SEGE SEHE SEHN SEHR SEHT SEID SEIF SEIH SEIL SEIM SEIN SEIT SEKT SELF SEMI
  SEND SENF SENG SENK SENS SENT SEPP SEPT SERA SERE SETS SEXY SICH SICK SIEB SIED SIEG SIEH SIEL SIEN
  SIES SIET SIGN SILO SIMS SIND SING SINK SINN SINS SIRE SITE SITZ SKAT SKIS SLAM SLIM SLIP SLOT SNOB
  SODA SODE SOFA SOFT SOGE SOGS SOHL SOHN SOJA SOLA SOLD SOLE SOLI SOLO SOMA SONG SONN SONS SORT SOUK
  SOUL SOYA SPAM SPAN SPAR SPAS SPAT SPIN SPOT SPUL SPUN SPUR STAB STAG STAL STAM STAN STAR STAT STAU
  STEG STEH STEI STEM STEP STER STET STIL STIR STOP STOR STUB STUD STUF STUM STUN STUR SUCH SUCK SUDE
  SUHL SUIT SUMO SUMP SUND SUNG SUNK SUPE SURF SUSS SYNC TABU TACK TACO TACT TAGE TAGS TAGT TAKT TALC
  TALM TALS TANG TANK TANN TAPA TAPE TARA TARE TARN TARO TARS TART TASS TAST TATA TATE TATS TAUB TAUE
  TAUF TAUG TAUN TAUS TAUT TAXA TAXE TAXI TEAK TEAM TECH TEER TEES TEIG TEIL TELE TELL TEMP TEND TERM
  TEST TETE TEXT THAI THON THUN THYM TICK TIEN TIER TIES TIFF TIGE TIKI TILL TINA TINE TING TINK TINS
  TIPI TIPO TIPS TIRE TOBE TOBT TODE TODS TOFU TOGA TOGS TOLE TOLL TOME TOMS TONA TONE TONG TONK TONS
  TONY TOPE TOPF TOPO TOPS TORA TORD TORE TORF TORN TORO TORS TORT TOST TOTE TOTO TOTS TOUR TRAB TRAD
  TRAG TRAM TRAP TRAS TRAT TRAU TRES TRET TREU TRIA TRIE TRIG TRIM TRIO TRIP TROC TROG TRON TROP TROT
  TROU TRUG TRUM TSAR TUBA TUBE TUBS TUCH TUEN TUER TUES TUFA TUFF TUFT TUGS TULE TUNA TUNG TUNS TURC
  TURF TURK TURM TURN TUSA TUTE TUTS TUTU TYPE TYPO TZAR UBER UFER ULAN ULKE ULKS ULKT ULME ULNA UNCE
  UNIA UNIE UNIS UNIT UNKE UNKT UNSE UNZE URAL URAN UREA UREN URGE URIG URIN URNE URNS URSA USER VADE
  VAGE VALS VAMP VANS VARS VASE VATE VEDA VEGA VELO VENA VEND VENT VERA VERT VETO VETS VIBE VICE VIDA
  VIDE VIEL VIER VIES VINA VINE VINO VIOL VISA VISE VITA VITE VIVA VIVE VIVO VOCE VOGT VOLE VOLK VOLT
  VORN VOTA VOTE VOTO WABE WABS WACH WACK WADE WADI WADS WAGE WAGS WAGT WAHL WAHN WAHR WALD WALE WALS
  WALT WAND WANE WANG WANN WANS WARM WARN WARS WART WATS WATT WEBE WEBS WEBT WECK WEDE WEDS WEGE WEGS
  WEHE WEHN WEHR WEHT WEIB WEID WEIH WEIL WEIN WEIS WEIT WELL WELS WELT WEND WENN WENS WERE WERK WERT
  WEST WETE WETS WETT WICH WIEG WIEN WIES WIET WILD WILL WIND WINO WINS WIRK WIRT WISS WIST WITE WITS
  WOGE WOGS WOGT WOHL WOHN WOKS WOLF WORT YACK YAKS YAMS YANG YETI YOGA YOGI YUAN YUCA YULE YURT ZACK
  ZAGS ZAHL ZAHM ZAHN ZANK ZAPS ZART ZEBU ZEIN ZEIT ZELT ZERO ZETA ZICK ZIEH ZIEL ZIER ZIGS ZILL ZINE
  ZING ZINK ZINN ZINS ZIPS ZITA ZITE ZITS ZOLA ZOLL ZONA ZONE ZONK ZOOM ZOON ZOOS ZORA ZORN ZORO ZOUK
  ZUBE ZUCH ZUCK ZUGE ZUGS ZULU ZUND ZUNF ZUPF ZURA ZURE ZURK ZURN ZUSA ZUTE ZWEI ZWER
  HAUS BAUM WALD BERG FLUSS MEER WELLE STRAND INSEL WUSTE FELD WIESE GARTEN BLUME ROSE TULPE BLATT
  ZWEIG WURZEL STAMM RINDE SAMEN FRUCHT APFEL BIRNE KIRSCHE PFLAUME BEERE TRAUBE MELONE BANANE ORANGE
  ZITRONE ANANAS MANGO TOMATE GURKE KAROTTE ZWIEBEL SALAT KOHL ERBSE BOHNE LINSE MAIS REIS WEIZEN
  HAFER ROGGEN MEHL BROT TEIG KUCHEN TORTE KEKS BREZEL BUTTER KASE MILCH SAHNE QUARK JOGHURT HONIG
  ZUCKER SALZ PFEFFER ESSIG SPECK SCHINKEN WURST FLEISCH FISCH LACHS THUN KREBS HUMMER SUPPE SOSSE
  NUDEL PIZZA KAFFEE TEE SAFT WASSER WEIN BIER GLAS TASSE TELLER SCHALE TOPF PFANNE MESSER GABEL
  LOFFEL HERD OFEN TISCH STUHL BANK SOFA SESSEL BETT SCHRANK REGAL LAMPE LICHT KERZE SPIEGEL TEPPICH
  VORHANG KISSEN DECKE TUCH SEIFE DUSCHE WANNE HANDTUCH BURSTE KAMM KLEID HEMD HOSE ROCK JACKE MANTEL
  PULLI SCHAL MUTZE HUT CAP SCHUH STIEFEL SOCKE GURTEL TASCHE KOFFER RUCKSACK BRILLE UHR RING KETTE
  ARMBAND BUCH HEFT SEITE STIFT PINSEL FARBE BILD FOTO KARTE BRIEF MARKE ZEITUNG MAGAZIN COMPUTER
  LAPTOP HANDY TELEFON RADIO KAMERA MIKRO BOXEN KABEL STROM BATTERIE MUSIK LIED MELODIE TAKT NOTE
  GITARRE KLAVIER GEIGE FLOTE TROMMEL HARFE ORCHESTER KONZERT THEATER KINO FILM BUHNE ROLLE SPORT
  SPIEL BALL TOR PUNKT SIEG TEAM KAMPF LAUF SPRUNG TENNIS GOLF SCHACH WURFEL PUZZLE AUTO WAGEN BUS
  ZUG BAHN TRAM TAXI LKW RAD FAHRRAD MOTORRAD ROLLER BOOT SCHIFF SEGEL ANKER HAFEN FLUGZEUG RAKETE
  BALLON STRASSE WEG PFAD BRUCKE TUNNEL PLATZ PARK STADT DORF LAND STAAT REICH GRENZE FAHNE VOLK
  FAMILIE MUTTER VATER ELTERN KIND SOHN TOCHTER BRUDER SCHWESTER ONKEL TANTE FREUND NACHBAR MANN
  FRAU JUNGE MADCHEN BABY MENSCH KONIG KONIGIN PRINZ RITTER PIRAT SOLDAT ARZT LEHRER SCHULER
  STUDENT MALER AUTOR SANGER TANZER KOCH BACKER BAUER FISCHER JAGER PILOT KAPITAN KORPER KOPF
  GESICHT STIRN AUGE NASE MUND LIPPE ZAHN ZUNGE KINN WANGE OHR HAAR BART HALS SCHULTER ARM ELLBOGEN
  HAND FINGER DAUMEN NAGEL BRUST RUCKEN BAUCH HUFTE BEIN KNIE FUSS FERSE HERZ LUNGE GEHIRN BLUT
  KNOCHEN HAUT MUSKEL KRAFT ENERGIE GESUND KRANK SCHMERZ RUHE SCHLAF TRAUM GEDANKE IDEE WISSEN KUNST
  KULTUR SPRACHE WORT SATZ STIMME TON KLANG LARM STILLE SCHREI LACHEN LACHELN TRANE FREUDE GLUCK
  LIEBE FRIEDEN HOFFNUNG MUT STOLZ EHRE WAHRHEIT RECHT FREIHEIT CHANCE SCHICKSAL GEHEIMNIS MAGIE
  WUNDER SCHATZ ANGST WUT TRAUER ZWEIFEL NEID SORGE GEFUHL ARBEIT BERUF PROJEKT ERFOLG GELD MUNZE
  SCHEIN PREIS WERT KAUF VERKAUF MARKT LADEN KONTO SCHULD SONNE MOND STERN WOLKE REGEN SCHNEE WIND
  STURM BLITZ DONNER NEBEL FROST HITZE KALTE WARME SCHATTEN FEUER FLAMME RAUCH ASCHE ERDE STEIN
  FELS SAND LEHM METALL EISEN STAHL GOLD SILBER KUPFER BRONZE ZINN BLEI DIAMANT KRISTALL PERLE HOLZ
  PAPIER STOFF LEDER WOLLE SEIDE PLASTIK GUMMI ZEIT STUNDE MINUTE SEKUNDE TAG NACHT MORGEN MITTAG
  ABEND WOCHE MONAT JAHR FRUHLING SOMMER HERBST WINTER GROSS KLEIN LANG KURZ HOCH TIEF BREIT SCHMAL
  DICK DUNN SCHWER LEICHT STARK SCHWACH SCHNELL LANGSAM JUNG NEU FRISCH SCHON HUBSCH SAUBER
  SCHMUTZIG HELL DUNKEL KLAR TRUB WARM KALT HEISS KUHL WEICH HART FEST FLUSSIG TROCKEN NASS VOLL LEER
  OFFEN EINFACH MOGLICH WAHR FALSCH RICHTIG SICHER FREI ALLEIN DOPPELT ERSTE LETZTE NACHSTE GUT
  SCHLECHT BESSER BESTE FROH TRAURIG RUHIG WILD KLUG DUMM BRAV MUTIG LIEB BOSE REICH ARM TEUER BILLIG
  ROT BLAU GRUN GELB LILA ROSA BRAUN GRAU WEISS SCHWARZ GOLDEN SILBERN SPRECHEN SAGEN FRAGEN
  ANTWORTEN HOREN SEHEN SCHAUEN RIECHEN SCHMECKEN FUHLEN NEHMEN GEBEN SCHENKEN HALTEN VERLIEREN
  FINDEN SUCHEN ZEIGEN OFFNEN KOMMEN GEHEN FAHREN FLIEGEN LAUFEN RENNEN SPRINGEN SCHWIMMEN FALLEN
  STEHEN SITZEN LIEGEN SCHLAFEN WACHEN ESSEN TRINKEN KOCHEN BACKEN WASCHEN PUTZEN TRAGEN ANZIEHEN
  KAUFEN VERKAUFEN ZAHLEN KOSTEN GEWINNEN SPIELEN ARBEITEN LERNEN STUDIEREN KENNEN DENKEN GLAUBEN
  WOLLEN KONNEN MUSSEN SOLLEN DURFEN LIEBEN MOGEN HASSEN HOFFEN WARTEN WEINEN SINGEN TANZEN MALEN
  ZEICHNEN SCHREIBEN LESEN RECHNEN BAUEN MACHEN SCHAFFEN BRECHEN SCHNEIDEN KLEBEN ZIEHEN DRUCKEN
  WERFEN FANGEN LEGEN STELLEN ANDERN WERDEN BEGINNEN ENDEN BLEIBEN STOPPEN HELFEN RETTEN SCHUTZEN
  KAMPFEN SIEGEN LEBEN STERBEN WACHSEN
  HUND KATZE PFERD RIND SCHAF ZIEGE HASE MAUS LOWE TIGER WOLF FUCHS HIRSCH AFFE BAR ADLER EULE ENTE
  GANS HUHN HAHN TAUBE RABE KRAHE SPATZ MEISE STORCH SCHWAN FROSCH KROTE SCHLANGE EIDECHSE BIENE
  WESPE FLIEGE MUCKE AMEISE SPINNE KAFER RAUPE WURM SCHNECKE HECHT KARPFEN FORELLE HERING HAI WAL
  DELFIN ROBBE QUELLE WELTALL PLANET KOMET STERNBILD SCHLOSS FENSTER FREUNDE ZUKUNFT HIMMEL SCHATZE
  MAGISCH WINDMUHLE LEUCHTTURM BAUMHAUS SANDBURG FEUERWERK REGENBOGEN SCHNEEMANN LAGERFEUER
  ZAUBERER RITTERBURG DRACHEN WASSERFALL ABENDROT ABENTEUER ABFAHRT ABFLUG ABGABE ABGANG ABGRUND
  ABHANDEN ABHANG ABHOLEN ABITUR ABKOMMEN ABKUHLEN ABLAGE ABLAUF ABLEGEN ABLEHNEN ABLENKEN ABLESEN
  ABLOSEN ABMACHEN ABMAHNEN ABMESSEN ABNAHME ABNEHMEN ABNEIGUNG ABNORMAL ABONNENT ABORDNEN ABPACKEN
  ABPASSEN ABPRALL ABPRALLEN ABPUTZEN ABRATEN ABRAUM ABRAUMEN ABRECHNEN ABREDE ABREISE ABREISEN
  ABREISSEN ABRIEB ABRISS ABROLLEN ABRUF ABRUFEN ABRUNDEN ABRUPT ABRUSTEN ABSAGE ABSAGEN ABSATZ
  ABSAUGEN ABSCHAFFEN ABSCHALTEN ABSCHAUM ABSCHEIDEN ABSCHEU ABSCHIED ABSCHIRMEN ABSCHLAG
  ABSCHLAGEN ABSCHLUSS ABSCHNITT ABSCHRIFT ABSCHUSS ABSCHWOREN ABSEHEN ABSEITS ABSENDEN ABSENDER
  ABSENKEN ABSETZEN ABSICHT ABSINKEN ABSITZEN ABSOLUT ABSPALTEN ABSPANN ABSPANNEN ABSPERREN
  ABSPIELEN ABSPRACHE ABSPRECHEN ABSPRINGEN ABSPRUNG ABSTAMMUNG ABSTAND ABSTATTEN ABSTAUBEN
  ABSTECHEN ABSTECKEN ABSTEHEN ABSTEIGEN ABSTELLEN ABSTEMPELN ABSTERBEN ABSTIEG ABSTIMMEN
  ABSTIMMUNG ABSTOSS ABSTOSSEN ABSTRAKT ABSTREIFEN ABSTREITEN ABSTRICH ABSTUFUNG ABSTURZ ABSTURZEN
  ABSUCHEN ABSURD ABTEIL ABTEILEN ABTEILUNG ABTIPPEN ABTONEN ABTRAGEN ABTREIBEN ABTRENNEN ABTRETEN
  ABTRIEB ABTRITT ABTROCKNEN ABTROPFEN ABTRUNNIG ABTUN ABWAGEN ABWAHL ABWAHLEN ABWANDELN ABWANDERN
  ABWANDTEN ABWARTEN ABWARTS ABWASCH ABWASCHEN ABWASSER ABWECHSELN ABWEG ABWEHR ABWEHREN ABWEICHEN
  ABWEICHUNG ABWEISEN ABWENDEN ABWERBEN ABWERFEN ABWERTEN ABWERTUNG ABWESEND ABWETZEN ABWICKELN
  ABWIEGELN ABWIEGEN ABWINKEN ABWISCHEN ABWURGEN ABZAHLEN ABZAPFEN ABZEICHEN ABZIEHEN ABZIELEN
  ABZUG ABZUGLICH ABZWEIGEN ACHSE ACHSEL ACHTBAR ACHTEN ACHTUNG ACHZEN ACKER ACKERBAU ACKERN ADELIG
  ADELN ADERLASS ADHESION ADJEKTIV ADJUNKT ADMIRAL ADOPTION ADOPTIEREN ADRESSE ADRESSAT ADRETT
  ADVENT ADVERB ADVOKAT AFFARE AFFEKT AFFIG AFTER AGENTUR AGIEREN AGILITAT AGITATION AGITATOR
  AGITIEREN AGONIE AGRAR AHNEN AHNLICH AHNUNG AHORNBAUM AKADEMIE AKADEMIKER AKAZIE AKKORD AKKU
  AKKURAT AKRIBIE AKROBAT AKROBATIK AKTEUR AKTINIE AKTION AKTIV AKTIVIEREN AKTIVIST AKTIVITAT
  AKTUALITAT AKTUELL AKUPUNKTUR AKUSTIK AKUSTISCH AKZENT AKZEPTANZ ALARM ALARMIEREN ALBATROS ALBERN
  ALBINO ALBUM ALCHEMIE ALGEBRA ALIBI ALIMENTE ALKALI ALKOHOL ALKOHOLLOS ALLEE ALLEINIG ALLEMAL
  ALLERDINGS ALLERGIE ALLERGIKER ALLERHAND ALLERLEI ALLERSEITS ALLESAMT ALLEZEIT ALLGEMEIN ALLIANZ
  ALLIGATOR ALLMACHT ALLMACHTIG ALLMAHLICH ALLOKATION ALLRAD ALLSEITIG ALLTAG ALLTAGLICH ALLURE
  ALLWISSEND ALLZUSEHR ALMANACH ALMOSEN ALOE ALPAKA ALPEN ALPHABET ALPHORN ALPIN ALPINISMUS ALPINIST
  ALPTRAUM ALRAUNE ALSBALD ALSDANN ALTAR ALTBAU ALTENHEIM ALTERN ALTERNATIV ALTERTUM ALTFRAU
  ALTKLUG ALTMODISCH ALTPAPIER ALTSTADT ALTWEIBER ALUMINIUM AMATEUR AMAZONE AMBITION AMBIVALENT
  AMBOSS AMBULANT AMBULANZ AMEISENBAR AMERIKA AMETHYST AMNESTIE AMOKLAUF AMORPH AMPERE AMPHIBIE
  AMPULLE AMSEL AMTLICH AMTSARZT AMTSBLATT AMTSHILFE AMTSMANN AMTSRAT AMTSZEIT AMULETT AMUSANT
  AMUSIEREN ANABOLIKA ANALOG ANALOGIE ANALYSE ANALYTIK ANALYTIKER ANALYTISCH ANARCHIE ANARCHIST
  ANATOMIE ANATOMISCH ANBAHNEN ANBAU ANBAUEN ANBEI ANBEISSEN ANBELANGEN ANBETER ANBETEN ANBETUNG
  ANBIEDERN ANBIETEN ANBIETER ANBINDEN ANBLASEN ANBLICK ANBLICKEN ANBOHREN ANBRATEN ANBRECHEN
  ANBRENNEN ANBRINGEN ANBRUCH ANBRULLEN ANDACHT ANDACHTIG ANDAUERN ANDENKEN ANDERMAL ANDERS
  ANDERSWO ANDERTHALB ANDERUNG ANDEUTEN ANDEUTUNG ANDICHTEN ANDIENEN ANDOCKEN ANDRANG ANDRANGEN
  ANDREHEN ANDROHEN ANDROHUNG ANDRUCKEN ANEIGEN ANEIGNEN ANEINANDER ANEKDOTE ANEKELN ANEMONE
  ANERBIETEN ANERKENNEN ANERZIEHEN ANFACHEN ANFAHREN ANFAHRT ANFALL ANFALLEN ANFALLIG ANFANG
  ANFANGEN ANFANGER ANFANGLICH ANFANGS ANFASSEN ANFAULEN ANFECHTEN ANFECHTUNG ANFEINDEN ANFERTIGEN
  ANFEUCHTEN ANFEUERN ANFINDEN ANFLEHEN ANFLIEGEN ANFLUG ANFORDERN ANFRAGE ANFRAGEN ANFRESSEN
  ANFREUNDEN ANFRIEREN ANFUGEN ANFUHLEN ANFUHREN ANFUHRER ANFULLEN ANFUNKEN ANGABE ANGEBEN ANGEBER
  ANGEBLICH ANGEBOREN ANGEBOT ANGEDEIHEN ANGEHEN ANGEHOREN ANGEHORIGE ANGEKLAGTE ANGEL ANGELN
  ANGELPUNKT ANGEMESSEN ANGENEHM ANGER ANGEREGT ANGESAGT ANGESEHEN ANGESICHT ANGEWANDT ANGEWIESEN
  ANGEWOHNEN ANGLER ANGLEICHEN ANGLIEDERN ANGLOTZEN ANGORA ANGREIFEN ANGREIFER ANGRENZEN ANGRIFF
  ANGRINSEN ANGSTEN ANGSTHASE ANGSTIG ANGSTIGEN ANGSTLICH ANGUCKEN ANHABEN ANHAFTEN ANHALT ANHALTEN
  ANHALTEND ANHALTER ANHAND ANHANG ANHANGEN ANHANGER ANHANGIG ANHANGLICH ANHAUFEN ANHAUFUNG ANHEBEN
  ANHEFTEN ANHEILEN ANHEIM ANHEIZEN ANHEUERN ANHIEB ANHIMMELN ANHOHE ANHOREN ANHORUNG ANHUPEN
  ANILIN ANIMATION ANIMIEREN ANIMOSITAT ANIS ANKAUF ANKAUFEN ANKERN ANKETTEN ANKLAGE ANKLAGEN
  ANKLAGER ANKLANG ANKLEBEN ANKLEIDEN ANKLICKEN ANKLINGEN ANKLOPFEN ANKNUPFEN ANKOMMEN ANKOPPELN
  ANKOREN ANKREIDEN ANKREUZEN ANKRIEGEN ANKUNDEN ANKUNDIGEN ANKUNFT ANKURBELN ANLACHELN ANLACHEN
  ANLAGE ANLANDEN ANLANGEN ANLASS ANLASSEN ANLASSER ANLASSLICH ANLAUF ANLAUFEN ANLAUT ANLAUTEN
  ANLEGEN ANLEGER ANLEHNEN ANLEHNUNG ANLEIHE ANLEINEN ANLEITEN ANLEITUNG ANLERNEN ANLESEN ANLIEFERN
  ANLIEGEN ANLIEGER ANLOCKEN ANLUGEN ANMACHEN ANMAHNEN ANMALEN ANMASSEN ANMASSEND ANMASSUNG
  ANMELDEN ANMELDUNG ANMERKEN ANMERKUNG ANMESSEN ANMIETEN ANMUT ANMUTEN ANMUTIG ANNAGELN ANNAHEN
  ANNAHERN ANNAHERND ANNAHERUNG ANNAHME ANNALEN ANNEHMBAR ANNEHMEN ANNEXION ANNIETEN ANODE ANOMALIE
  ANONYM ANONYMITAT ANORDNEN ANORDNUNG ANPACKEN ANPASSEN ANPASSUNG ANPEILEN ANPFEIFEN ANPFLANZEN
  ANPFLEGEN ANPINNEN ANPOBELN ANPRANGERN ANPREISEN ANPROBE ANPUMPEN ANRAINER ANRANZEN ANRATEN
  ANRAUCHEN ANRECHNEN ANRECHNUNG ANREDE ANREDEN ANREGEN ANREGEND ANREGUNG ANREICHERN ANREIHEN
  ANREISE ANREISEN ANREISSEN ANREIZ ANREIZEN ANREMPELN ANRENNEN ANRICHTE ANRICHTEN ANRIECHEN ANRISS
  ANRUCKEN ANRUF ANRUFEN ANRUFER ANRUHREN ANRUNDEN ANSAGE ANSAGEN ANSAGER ANSAMMELN ANSAMMLUNG
  ANSASSIG ANSATZ ANSAUGEN ANSCHAFFEN ANSCHALTEN ANSCHAUEN ANSCHAUUNG ANSCHEIN ANSCHICKEN
  ANSCHIEBEN ANSCHIRREN ANSCHLAG ANSCHLAGEN ANSCHLUSS ANSCHRIFT ANSCHUB ANSCHUREN ANSCHUSS
  ANSEGELN ANSEHEN ANSEHNLICH ANSEILEN ANSETZEN ANSICHT ANSICHTIG ANSIEDELN ANSIEDLER ANSIEDLUNG
  ANSINNEN ANSITZEN ANSPANNEN ANSPANNUNG ANSPAREN ANSPEIEN ANSPIELEN ANSPIELUNG ANSPIESSEN
  ANSPINNEN ANSPITZEN ANSPORN ANSPORNEN ANSPRACHE ANSPRECHEN ANSPRINGEN ANSPRITZEN ANSPRUCH
  ANSPUCKEN ANSPULEN ANSTACHELN ANSTALT ANSTAND ANSTANDIG ANSTARREN ANSTATT ANSTAUBEN ANSTAUEN
  ANSTAUNEN ANSTECHEN ANSTECKEN ANSTECKEND ANSTECKUNG ANSTEHEN ANSTEIGEN ANSTELLEN ANSTELLIG
  ANSTELLUNG ANSTEUERN ANSTIEG ANSTIFTEN ANSTIFTER ANSTIMMEN ANSTINKEN ANSTOSS ANSTOSSEN ANSTOSSIG
  ANSTRAHLEN ANSTREBEN ANSTRENGEN ANSTRICH ANSTRICKEN ANSTROMEN ANSTUCKELN ANSTURM ANSTURMEN
  ANSTURZEN ANSUCHEN ANTARKTIS ANTASTEN ANTEIL ANTEILIG ANTENNE ANTERIOR ANTHOLOGIE ANTHRAZIT
  ANTIK ANTIKE ANTIKORPER ANTILOPE ANTIMON ANTIPATHIE ANTIPPEN ANTIQUAR ANTIQUIERT ANTIQUITAT
  ANTITHESE ANTLITZ ANTRABEN ANTRAG ANTRAGEN ANTRAUEN ANTREFFEN ANTREIBEN ANTREIBER ANTRETEN
  ANTRIEB ANTRINKEN ANTRITT ANTROCKNEN ANTUN ANTWORT ANWAHL ANWAHLEN ANWALT ANWANDELN ANWANDLUNG
  ANWARMEN ANWARTER ANWEHEN ANWEISEN ANWEISUNG ANWENDEN ANWENDER ANWENDUNG ANWERBEN ANWERFEN
  ANWESEN ANWESEND ANWIEHERN ANWINKELN ANWIRKEN ANWOHNEN ANWOHNER ANWURF ANWURZELN ANZAHL ANZAHLEN
  ANZAHLUNG ANZAPFEN ANZEICHEN ANZEIGE ANZEIGEN ANZEIGER ANZETTELN ANZIEHEN ANZIEHEND ANZIEHUNG
  ANZISCHEN ANZUG ANZUGLICH ANZUNDEN ANZUNDER ANZWEIFELN
  SONNEN STERNE BLUMEN STEINE STADTE LICHTER NACHTE TRAUME KRAFTE STURME WOLKEN WELLEN TIGER
  SCHLOSSER GARTEN STRASSEN DIAMANTEN PLANETEN HIMMELN WASSER SPIEGELN FREIHEITEN DRACHEN
  QUAI QUAL QUARK QUART QUASI QUELL QUIRL QUITT QUOTA QUOTE AQUA QUIZ QUAD BEQUEM
  JAGD JAGEN JAGER JAHR JAHRE JAZZ JEDE JEDER JEDES JEANS JEEP JETZT JOB JOBS JOCH JODEL JOGA JOGI JOKER JOULE JUBEL JUDO JULI JUNG JUNGE JUNI JURA JURY JUST JUWEL
  VATER VOGEL VIER VIEL VILLA VISUM VOKAL VOLK VOLL VON VOR VORN VASE VIDEO VIRUS
  AXT BOX BOXEN BOXER EXAKT EXTRA FAX FAXEN FIX FIXEN HEXE HEXEN INDEX LATEX LUXUS MAXI MIX MIXEN MIXER NIXE OXID PIXEL RELAX TAXI TAXIS TELEX TEXT TEXTE TOXIN XENON XEROX
  ARMY BABY BODY BYTE CITY CURRY DERBY GYROS HANDY HOBBY HYMNE LYRIK NYLON OLYMP PARTY PONY RALLY RUBY RUGBY STORY STYLE TYP TYPE TYPEN YACHT YAK YOGA YOGI ZLOTY ZYSTE
  `,
  DE_DRAWING_PROMPTS
);
var IT_DRAWING_PROMPTS = parseDrawingPrompts([
  // Animals
  "cane",
  "gatto",
  "cavallo",
  "mucca",
  "maiale",
  "pecora",
  "capra",
  "coniglio",
  "topo",
  "criceto",
  "leone",
  "tigre",
  "elefante",
  "giraffa",
  "zebra",
  "scimmia",
  "gorilla",
  "orso",
  "orso polare",
  "panda",
  "lupo",
  "volpe",
  "cervo",
  "canguro",
  "koala",
  "cammello",
  "ippopotamo",
  "rinoceronte",
  "coccodrillo",
  "serpente",
  "tartaruga",
  "rana",
  "lucertola",
  "dinosauro",
  "drago",
  "unicorno",
  "fenice",
  "aquila",
  "gufo",
  "pappagallo",
  "pinguino",
  "fenicottero",
  "anatra",
  "cigno",
  "gallina",
  "gallo",
  "piccione",
  "colibr\xEC",
  "pipistrello",
  "farfalla",
  "ape",
  "formica",
  "ragno",
  "coccinella",
  "libellula",
  "lumaca",
  "pesce",
  "squalo",
  "balena",
  "delfino",
  "polpo",
  "medusa",
  "granchio",
  "aragosta",
  "stella marina",
  "cavalluccio marino",
  "pesce pagliaccio",
  "foca",
  "tricheco",
  "castoro",
  "riccio",
  "scoiattolo",
  "procione",
  // Food & Drink
  "mela",
  "banana",
  "arancia",
  "limone",
  "fragola",
  "ciliegia",
  "uva",
  "anguria",
  "melone",
  "ananas",
  "mango",
  "avocado",
  "pomodoro",
  "patata",
  "carota",
  "cipolla",
  "aglio",
  "broccolo",
  "mais",
  "fungo",
  "pane",
  "formaggio",
  "uovo",
  "pizza",
  "pizza margherita",
  "pasta",
  "spaghetti",
  "lasagna",
  "ravioli",
  "risotto",
  "hamburger",
  "panino",
  "tiramis\xF9",
  "cannolo",
  "gelato",
  "cono gelato",
  "torta",
  "torta di compleanno",
  "biscotto",
  "ciambella",
  "cioccolato",
  "caramella",
  "lecca-lecca",
  "miele",
  "caff\xE8",
  "espresso",
  "cappuccino",
  "t\xE8",
  "latte",
  "succo d arancia",
  "limonata",
  "bottiglia d acqua",
  "bicchiere di vino",
  "birra",
  "insalata",
  "zuppa",
  // Nature & Space
  "sole",
  "luna",
  "luna piena",
  "stella",
  "stella cadente",
  "nuvola",
  "pioggia",
  "temporale",
  "fulmine",
  "arcobaleno",
  "neve",
  "fiocco di neve",
  "pupazzo di neve",
  "vento",
  "tornado",
  "vulcano",
  "montagna",
  "spiaggia",
  "isola",
  "isola deserta",
  "deserto",
  "cactus",
  "foresta",
  "albero",
  "palma",
  "fiore",
  "rosa",
  "girasole",
  "tulipano",
  "quadrifoglio",
  "foglia",
  "fiume",
  "cascata",
  "lago",
  "oceano",
  "onda",
  "iceberg",
  "pianeta",
  "terra",
  "saturno",
  "razzo",
  "astronauta",
  "ufo",
  "alieno",
  "telescopio",
  "galassia",
  "buco nero",
  "cometa",
  "eclissi solare",
  "fal\xF2",
  "fuoco",
  // Objects & Home
  "casa",
  "castello",
  "torre",
  "ponte",
  "faro",
  "mulino a vento",
  "chiesa",
  "scuola",
  "ospedale",
  "tenda",
  "igloo",
  "piramide",
  "grattacielo",
  "porta",
  "finestra",
  "scala",
  "letto",
  "sedia",
  "tavolo",
  "divano",
  "lampada",
  "specchio",
  "orologio",
  "clessidra",
  "sveglia",
  "chiave",
  "lucchetto",
  "ombrello",
  "occhiali",
  "occhiali da sole",
  "cappello",
  "corona",
  "scarpa",
  "stivale",
  "calzino",
  "maglietta",
  "pantaloni",
  "vestito",
  "sciarpa",
  "guanto",
  "zaino",
  "valigia",
  "borsa",
  "portafoglio",
  "telefono",
  "computer",
  "televisore",
  "fotocamera",
  "microfono",
  "cuffie",
  "altoparlante",
  "batteria",
  "lampadina",
  "candela",
  "torcia",
  "calamita",
  "bussola",
  "mappa del tesoro",
  "forziere",
  "libro",
  "quaderno",
  "matita",
  "penna",
  "pennello",
  "forbici",
  "righello",
  "martello",
  "cacciavite",
  "sega",
  "ascia",
  "pala",
  "scopa",
  "secchio",
  "spazzolino",
  "sapone",
  "doccia",
  "vasca",
  "tazza",
  "bicchiere",
  "piatto",
  "cucchiaio",
  "forchetta",
  "coltello",
  "padella",
  "pentola",
  "frigorifero",
  "tostapane",
  "ventilatore",
  "palloncino",
  "mongolfiera",
  "aquilone",
  "regalo",
  "trofeo",
  "medaglia",
  "bandiera",
  "moneta",
  "diamante",
  "anello",
  // Transport
  "automobile",
  "auto della polizia",
  "ambulanza",
  "camion dei pompieri",
  "autobus",
  "taxi",
  "camion",
  "trattore",
  "bicicletta",
  "moto",
  "vespa",
  "monopattino",
  "skateboard",
  "treno",
  "metropolitana",
  "tram",
  "aereo",
  "elicottero",
  "nave",
  "nave pirata",
  "barca a vela",
  "gondola",
  "sottomarino",
  "canoa",
  "yacht",
  "ancora",
  // People, Jobs & Fantasy
  "re",
  "regina",
  "principessa",
  "cavaliere",
  "pirata",
  "ninja",
  "mago",
  "strega",
  "fantasma",
  "vampiro",
  "zombie",
  "mummia",
  "scheletro",
  "robot",
  "supereroe",
  "pagliaccio",
  "fata",
  "sirena",
  "angelo",
  "diavolo",
  "medico",
  "pompiere",
  "poliziotto",
  "cuoco",
  "pittore",
  "musicista",
  "calciatore",
  "insegnante",
  "contadino",
  "detective",
  "ballerina",
  "cantante",
  "subacqueo",
  "pescatore",
  // Sports, Music & Fun
  "calcio",
  "basket",
  "tennis",
  "baseball",
  "golf",
  "pugilato",
  "nuoto",
  "sci",
  "surf",
  "ciclismo",
  "scacchi",
  "dado",
  "carte",
  "domino",
  "puzzle",
  "videogioco",
  "chitarra",
  "pianoforte",
  "violino",
  "tromba",
  "sassofono",
  "tamburo",
  "flauto",
  "arpa",
  "nota musicale",
  "cinema",
  "circo",
  "ruota panoramica",
  "montagne russe",
  "altalena",
  "scivolo",
  "trampolino",
  // Multi-word scenes & landmarks
  "torre di pisa",
  "colosseo",
  "torre eiffel",
  "statua della libert\xE0",
  "casa sull albero",
  "castello di sabbia",
  "battaglia di neve",
  "tramonto",
  "alba",
  "pioggia di stelle",
  "gatto nero",
  "pesce rosso",
  "paperella di gomma",
  "orsacchiotto",
  "albero di natale",
  "babbo natale",
  "zucca di halloween",
  "ragnatela",
  "spaventapasseri",
  "spada laser",
  "bacchetta magica",
  "tappeto volante",
  "sfera di cristallo",
  "pozione magica",
  "macchina del tempo",
  "auto da corsa",
  "barca di carta",
  "aereo di carta",
  "impronta digitale",
  "cuore spezzato",
  "fuochi d artificio",
  "torta al cioccolato",
  "macedonia",
  "zuppa calda"
]);
var IT_GRID_WORDS = buildCleanWordList(
  `
  SOL MAR DUE UNO TRE SEI ORO APE ALA ARA BAR BIO BLU BOA BUE BUS CHE CHI CIO COL CON CUI DAL DEI DEL
  DIA DIO ECO EGO ERA ERO ETA FAR FUI GAS GEL GIA GIU GRU IRA IRE IVA LAB LED LEI LUI MAI MAL MIA MIE
  MIO NOI NON ODA ODE ODI ODO OLA ORA ORE ORI OSA OSE OSI OSO PAR PER PIE PIU POI POP PRO QUA QUI RAP
  RAS REO RIA RIO ROS SAI SAL SAN SCI SEA SER SET SIA SPA STA STO SUA SUE SUI SUO TAL TAR TEA TEL TER
  THE TIC TIR TOC TON TOP TRA TRI TUA TUE TUI TUO UNA UNI UVA VAI VAL VAN VAR VER VIA VIS VOL YAK YEN
  ZEN ZIA ZIE ZII ZIO ZOO AGO AHI AIA ALI AMO ANO API ARI ATI AVI BOH CAN CAR COR CRU DAI DAL DAM DAN
  DAR DAS DAT DEI DEL DEM DEN DER DES DET DIE DIL DIM DIN DIR DIS DIT DON DOR DOS DOT DUC DUL DUM DUN
  DUR EBA EBE EBO ECA ECI ECO EDA EDE EDO EFA EGE EGO EIA ELA ELE ELI ELO EMA EME EMI EMO ENA ENE ENI
  ENO EPA EPE EPI EPO ERA ERE ERI ERO ESA ESE ESI ESO ETA ETE ETI ETO EVA EVE EVI EVO FAC FAI FAL FAN
  FAR FAS FAT FAU FAX FAZ FEE FEL FEM FEN FER FES FET FEU FIA FIE FIL FIN FIO FIS FIT FLU FOI FOL FON
  FOR FOS FOT FOU FRA FRI FRO FUA FUE FUI FUL FUM FUN FUR FUS FUT
  ALBA ALGA ALTO ALTA AMAR ANCA ANSA ANTA ARCO AREA ARMA ARPA ARTE ASMA ASTA AULA AURA AUTO BACA BADA
  BAIA BALA BARA BASE BAVA BENE BERE BEVA BICI BODA BOGA BOLA BONA BORA BOSA BOTA BUCA BUCO BUFA BULA
  BURA CALA CALO CAMA CANE CAPA CAPO CARA CARO CASA CASO CAVA CEDA CEDE CELA CENA CEPA CEPO CERA CERO
  CESA CETO CIMA CINA CITA CODA COLA COLO COMA COMO CONO COPA CORO COSA COTA COTO COVA COVO CUBA CUBO
  CULA CUNA CUPA CUPO CURA CURO DADA DADO DAGA DAMA DANA DARA DATA DATO DAVA DECA DICA DICE DIGA DIRA
  DITA DITO DIVA DIVO DOGA DOLA DOMA DONA DONO DOPA DORA DOSA DOTA DOTE DUCA DUCE DUGA DUNA DURA DURO
  ERBA ERMA ERMO ERTA ERTO ESCA FADA FALA FAMA FAME FARA FARE FARO FASE FATA FATO FAVA FECE FEDE FERA
  FERO FETA FICA FICO FIDA FIDE FIDO FIGA FIGO FILA FILO FINA FINE FINO FIRA FISA FITA FOCA FOFA FOGA
  FOLA FONA FORA FORO FOSA FOTA FUGA FULA FUMA FUMO FURA FUSA FUSO GALA GAMA GANA GARA GATA GATO GAZA
  GELA GELO GEMA GERA GIGA GINA GIRA GIRO GITA GODA GODE GOLA GOMA GORA GOTA GULA GURU IENA INCA IOTA
  ISBA ISCA JOTA JUBA JUDO KAKI KILO KIWI LACA LAGA LAGO LAMA LAME LANA LAPA LARA LATA LATO LAVA LAVE
  LEDA LEGA LEGO LEMA LENA LESA LETA LEVA LIDA LIGA LILA LIMA LIMO LINA LINO LIRA LISA LISO LITA LODA
  LODE LOLA LOMA LONA LORA LORD LOSA LOTA LOTO LUCA LUCE LUGA LULA LUNA LUPA LUPO LUTA LUTO MACA MAGA
  MAGO MALA MALE MALO MAMA MANA MANO MAPA MARA MARE MASA MATA MAZA MEGA MELA MELO MENA MERA MERO MESA
  MESE META MICA MIDA MIGA MILA MIMA MIMO MINA MINO MIRA MIRO MISA MITA MITO MODA MODO MOFA MOLA MOLE
  MOMA MONA MONO MORA MORO MOSA MOTA MOTO MOVA MOZA MUCA MUDA MUDO MUFA MUGA MULA MULO MURA MURO MUSA
  MUTA MUTO NANA NAPA NARA NASA NASO NATA NATO NAVA NAVE NEGA NENA NERA NERO NETA NETO NEVA NEVE NIDO
  NINA NINO NODO NOIA NOLA NOMA NOME NONA NONO NORA NOTA NOTE NOTO NOVA NOVE NOVO NUBE NUCA NUDA NUDO
  NULA OBRA OCRA OGRA OLIA OLIO OLLA OLMO ONDA ONTA OPRA ORBA ORBO ORCA ORCO ORDA ORLA ORLO ORMA ORNA
  ORNO ORSA ORSO ORTA ORTO OSSA OSSO OTRA OTRO OVAL OZIA OZIO PACA PACE PAGA PAGO PALA PALO PANA PANE
  PANO PAPA PARA PARI PARO PASA PATA PATO PAVA PEDA PEGA PELA PELO PENA PENE PEPA PEPE PERA PERO PESA
  PESO PETA PETO PICA PICO PIDA PIGA PILA PILO PINA PINO PIPA PIRA PISA PISO PITA PODA POLA POLO POMA
  POMO PONA POPA PORA PORO POSA POSO POTA POZA PUMA PUNA PUNO PUPA PUPO PURA PURO PUSA RABA RACA RADA
  RAGA RALA RAMA RAMO RANA RAPA RARA RARO RASA RASO RATA RATO RAVA RAZA REDA REGA RELA REMA REMO RENA
  RENO RESA RESO RETA RETE RETO RICA RICO RIDA RIDE RIFA RIGA RILA RIMA RIMO RINA RIPA RIRA RISA RISO
  RITA RITO RIVA RODA RODE ROGA ROLA ROMA RONA ROPA RORA ROSA ROSO ROTA ROTO ROVA ROZA RUBA RUCA RUDA
  RUDE RUFA RUGA RULA RUMA RUNA RUPA RURA RUSA RUSO RUTA RUTO SABA SACA SADA SAGA SALA SALE SALO SAMA
  SANA SANO SAPA SARA SATA SAVA SEDA SEDE SEGA SELA SEMA SEME SENA SENO SEPA SERA SERE SERO SETA SETE
  SICA SIDA SIGA SILA SILO SIMA SINA SIPA SIRA SISA SITA SITO SODA SODO SOFA SOGA SOLA SOLE SOLO SOMA
  SONA SONO SOPA SORA SOSA SOTA SUBA SUCA SUDA SUDO SUGA SUGO SULA SUMA SUNA SUPA SURA SUSA TABA TACA
  TAGA TALA TAMA TANA TAPA TARA TASA TATA TAVA TAZA TEDA TEGA TELA TEMA TEME TEMO TENA TERA TESA TESO
  TETA TICA TIFA TIGA TILA TIMA TINA TINO TIPA TIPO TIRA TIRO TISA TITA TITO TOGA TOLA TOMA TONA TONO
  TOPA TOPO TORA TORO TOSA TOTA TUBA TUBO TUFA TUFO TUGA TULA TUMA TUNA TUPA TURA TUSA TUTA ULNA URNA
  URTA USSA USTA UVAL VACA VADA VAGA VAGO VALA VALE VANA VANO VARA VARO VASA VASO VATA VAVA VEDA VEDE
  VEGA VELA VELO VENA VERA VERO VESA VETA VICA VIDA VIGA VILA VILE VINA VINO VIRA VISA VISO VITA VITE
  VITO VIVA VIVE VIVO VODA VOGA VOLA VOLO VONA VORA VOSA VOTA VOTO ZAGA ZALA ZAMA ZANA ZAPA ZARA ZATA
  ZELA ZELO ZENA ZERA ZERO ZETA ZICA ZIGA ZILA ZIMA ZINA ZIRA ZITA ZITO ZOLA ZOMA ZONA ZOPA ZORA ZOTA
  ZUCA ZUGA ZULA ZUMA ZUNA ZUPA ZURA
  ACQUA AEREO AGLIO ALBERO AMARO AMICO AMICA AMORE ANCORA ANELLO ANIMA ARENA BANDA BARBA BARCA BARRA
  BASTA BIONDO BRAMA BRAVA BRAVO BREVE BRIGA BRINA BRODO BRUMA BRUTO CRINA CRODA CROMA CRUDO DRAGA
  DRAMA DROGA EBREA EDERA ELICA EPICA EPICO EPOCA ETICA ETICO FRANA FRASE FREGA FRESA FRITA GRADA
  GRADO GRAMA GRANA GRANO GRAPA GRATA GRATO GRAVA GRAVE GRECA GRECO GRIFA GRIMA GRINA GRIPA GRISA
  GRITA GROMA GRUPA GRUTA GUAIA GUARA GUATA GUAVA GUISA ISOLA ITALA LESTA LESTO OMBRA PRADA PRAMA
  PRANA PRATA PRATO PRAVA PREDA PREGA PRESA PRESO PRETA PRETE PRIMA PRIMO PRINA PRISA PROBA PRODA
  PROFA PROGA PROLA PROMA PRONA PRONO PROPA PROSA PROTA PROVA PRUDA PRUNA UMBRA
  CASA CASE MARE MARI SOLE SOLI LUNA LUNE VITA VITE AMORI CUORE CUORI FIORE FIORI ALBERI BOSCO
  BOSCHI MONTE MONTI FIUME FIUMI LAGO LAGHI ONDA ONDE VENTO VENTI NUVOLA NUVOLE PIOGGIA NEVE STELLA
  STELLE CIELO CIELI TERRA TERRE MONDO MONDI TEMPO TEMPI GIORNO GIORNI NOTTE NOTTI SERA SERE
  MATTINA ANNO ANNI MESE MESI SETTIMANA MINUTO SECONDO ESTATE INVERNO AUTUNNO PRIMAVERA FUOCO ACQUA
  ARIA LUCE LUCI OMBRE COLORE COLORI ROSSO ROSSA VERDE VERDI GIALLO GIALLA BIANCO BIANCA NERO NERA
  GRIGIO GRIGIA VIOLA ARANCIO MARRONE DORATO DORATA ARGENTO GRANDE GRANDI PICCOLO PICCOLA ALTO ALTA
  BASSO BASSA LUNGO LUNGA CORTO CORTA LARGO LARGA STRETTO STRETTA PESANTE LEGGERO FORTE FORTI DEBOLE
  VELOCE LENTO LENTA GIOVANE VECCHIO VECCHIA NUOVO NUOVA ANTICO ANTICA BELLO BELLA BRUTTO BRUTTA
  PULITO PULITA SPORCO SPORCA CHIARO CHIARA SCURO SCURA CALDO CALDA FREDDO FREDDA TIEPIDO DOLCE
  DOLCI AMARO AMARA ASPRO ASPRA SALATO SALATA DURO DURA MORBIDO SECCO SECCA UMIDO UMIDA PIENO PIENA
  VUOTO VUOTA APERTO APERTA CHIUSO CHIUSA SEMPLICE FACILE DIFFICILE VERO VERA FALSO FALSA GIUSTO
  GIUSTA CERTO CERTA SICURO SICURA LIBERO LIBERA SOLO SOLA DOPPIO TRIPLO PRIMO ULTIMO ULTIMA
  PROSSIMO BUONO BUONA CATTIVO MIGLIORE PEGGIORE FELICE TRISTE CALMO CALMA SAGGIO SAGGIA PAZZO PAZZA
  BRAVO BRAVA GENTILE RICCO RICCA POVERO POVERA CARO CARA GRATIS CANI GATTO GATTI CAVALLO MUCCA
  MAIALE PECORA CAPRA CONIGLIO TOPO TOPI LEONE TIGRE ELEFANTE GIRAFFA ZEBRA SCIMMIA ORSO ORSI LUPO
  LUPI VOLPE VOLPI CERVO CERVI CANGURO KOALA CAMMELLO SERPENTE RANA RANE AQUILA GUFO GUFI PAPPAGALLO
  PINGUINO ANATRA CIGNO GALLINA GALLO PICCIONE FARFALLA FORMICA RAGNO LUMACA PESCE PESCI SQUALO
  BALENA DELFINO POLPO MEDUSA GRANCHIO FOCA RICCIO SCOIATTOLO MELA MELE PERA PERE PESCA PRUGNA
  CILIEGIA FRAGOLA ANGURIA MELONE ANANAS MANGO ARANCIA LIMONE BANANA AVOCADO POMODORO PATATA CAROTA
  CIPOLLA BROCCOLO MAIS FUNGO FUNGHI PANE FORMAGGIO UOVO UOVA PIZZA PASTA LASAGNA RISOTTO PANINO
  GELATO TORTA TORTE BISCOTTO CIAMBELLA CIOCCOLATO MIELE ZUCCHERO SALE PEPE OLIO ACETO BURRO LATTE
  PANNA CARNE POLLO MANZO TONNO SALMONE ZUPPA INSALATA CAFFE SUCCO VINO VINI BIRRA TAVOLO TAVOLI
  SEDIA SEDIE DIVANO LETTO LETTI ARMADIO SPECCHIO LAMPADA TAPPETO TENDA TENDE CUSCINO COPERTA
  LENZUOLO PORTA PORTE FINESTRA MURO MURI TETTO TETTI PAVIMENTO SCALA SCALE CUCINA SALONE CAMERA
  BAGNO DOCCIA VASCA SAPONE SPAZZOLA PETTINE VESTITO CAMICIA PANTALONE GONNA MAGLIONE GIACCA
  CAPPOTTO CAPPELLO SCIARPA GUANTO CALZA SCARPA SCARPE STIVALE CINTURA BORSA BORSE VALIGIA ZAINO
  TASCA BOTTONE OCCHIALI OROLOGIO COLLANA BRACCIALE LIBRO LIBRI QUADERNO PAGINA FOGLIO PENNA MATITA
  GOMMA RIGHELLO FORBICI COLLA PENNELLO PITTURA DISEGNO FOTO IMMAGINE CARTA CARTE LETTERA BUSTA
  GIORNALE RIVISTA SCHERMO TASTIERA TELEFONO COMPUTER RADIO CAMERA MICROFONO CUFFIE MUSICA CANZONE
  MELODIA RITMO NOTA NOTE CHITARRA PIANO VIOLINO FLAUTO TROMBA TAMBURO ARPA ORCHESTRA CONCERTO
  TEATRO CINEMA FILM SCENA ATTORE DANZA SPORT PARTITA GIOCO GIOCHI GIOCATORE SQUADRA PALLA PALLONE
  RETE RETI PUNTO PUNTI VITTORIA SCONFITTA CORSA SALTO NUOTO BICI SURF PUGILATO TENNIS CALCIO BASKET
  GOLF SCACCHI CARTE PUZZLE MACCHINA CAMION AUTOBUS TRENO TRENI METRO TRAM AEREO RAZZO NAVE NAVI
  BARCA BARCE VELA VELE FARO FARI PORTO PORTI STAZIONE STRADA STRADE SENTIERO PIAZZA PIAZZE PONTE
  PONTI TUNNEL PAESE PAESI CITTA CAPITALE NAZIONE REGIONE CONFINE BANDIERA POPOLO FAMIGLIA MADRE
  PADRE GENITORE FIGLIO FIGLIA FRATELLO SORELLA CUGINO AMICO AMICI VICINO UOMO DONNA DONNE RAGAZZO
  RAGAZZA BAMBINO NEONATO ADULTO ANZIANO REGINA PRINCIPE CAVALIERE PIRATA SOLDATO MEDICO POMPIERE
  POLIZIOTTO GIUDICE AVVOCATO MAESTRO MAESTRA ALUNNO STUDENTE ARTISTA PITTORE AUTORE CANTANTE
  BALLERINO CUOCO FORNAIO CONTADINO PESCATORE CACCIATORE PILOTA MARINAIO CORPO CORPI TESTA VISO
  FRONTE OCCHIO OCCHI NASO BOCCA LABBRO DENTE DENTI LINGUA MENTO GUANCIA ORECCHIO CAPELLO BARBA
  COLLO SPALLA BRACCIO GOMITO POLSO MANO MANI DITO UNGHIA PETTO SCHIENA PANCIA FIANCO GAMBA
  GINOCCHIO CAVIGLIA PIEDE PIEDI TALLONE POLMONE CERVELLO SANGUE OSSO OSSA PELLE MUSCOLO FORZA
  ENERGIA SALUTE MALATTIA DOLORE RIPOSO SONNO SOGNO SOGNI PENSIERO IDEA IDEE MEMORIA SAPERE SCIENZA
  STORIA ARTE CULTURA PAROLA PAROLE FRASE VOCE SUONO SUONI RUMORE SILENZIO GRIDO RISO SORRISO
  LACRIMA GIOIA FELICITA PIACERE AMICIZIA PACE SPERANZA CORAGGIO ORGOGLIO ONORE VERITA GIUSTIZIA
  LIBERTA FORTUNA DESTINO MISTERO SEGRETO MAGIA MIRACOLO TESORO TESORI PAURA RABBIA TRISTEZZA
  DUBBIO NOIA SORPRESA EMOZIONE LAVORO MESTIERE PROGETTO SFORZO SUCCESSO SOLDI MONETA PREZZO VALORE
  ACQUISTO VENDITA MERCATO NEGOZIO BANCA CONTO DEBITO PIETRA PIETRE ROCCIA SABBIA ARGILLA MARMO
  GRANITO LEGNO METALLO FERRO ACCIAIO RAME BRONZO DIAMANTE RUBINO SMERALDO ZAFFIRO PERLA PERLE
  CRISTALLO VETRO TESSUTO LANA SETA COTONE PLASTICA GOMMA PARLARE DIRE RACCONTARE CHIEDERE
  RISPONDERE ASCOLTARE SENTIRE VEDERE GUARDARE OSSERVARE ANNUSARE GUSTARE TOCCARE PRENDERE DARE
  OFFRIRE RICEVERE TENERE PERDERE TROVARE CERCARE MOSTRARE NASCONDERE APRIRE CHIUDERE ENTRARE USCIRE
  SALIRE SCENDERE ANDARE VENIRE PARTIRE ARRIVARE RESTARE PASSARE SEGUIRE CAMMINARE CORRERE SALTARE
  VOLARE NUOTARE CADERE ALZARE SEDERE DORMIRE SVEGLIARE MANGIARE BERE CUCINARE LAVARE PULIRE PORTARE
  METTERE TOGLIERE COMPRARE VENDERE PAGARE COSTARE VINCERE GIOCARE LAVORARE STUDIARE IMPARARE CAPIRE
  CONOSCERE PENSARE CREDERE VOLERE POTERE DOVERE AMARE ADORARE PREFERIRE ODIARE SPERARE ASPETTARE
  TEMERE RIDERE PIANGERE SORRIDERE CANTARE BALLARE DISEGNARE DIPINGERE SCRIVERE LEGGERE CONTARE
  CALCOLARE CREARE COSTRUIRE RIPARARE ROMPERE TAGLIARE INCOLLARE TIRARE SPINGERE LANCIARE AFFERRARE
  POSARE CAMBIARE DIVENTARE INIZIARE FINIRE CONTINUARE FERMARE AIUTARE SALVARE PROTEGGERE DIFENDERE
  ATTACCARE BATTERE VIVERE MORIRE NASCERE CRESCERE
  PIANETA PIANETI FORESTA FORESTE MISTERI GIARDINO GIARDINI CASCATA CASCATE COLLINA COLLINE DESERTO
  DESERTI SPIAGGIA PALAZZO PALAZZI AVVENTURA TRAMONTO MONTAGNA MONTAGNE ORCHESTRA PARCO PARCHI
  TORRE TORRI MUSICALE MUSICALI ARCOBALENO TEMPORALE CRISTALLI DIAMANTI SMERALDI CANZONI FORTUNE
  ABBAIO ABBASSO ABBIAMO ABBINO ABBONO ABBUIO ABBUONO ABDICO ABETE ABILE ABILITA ABISSO ABITARE
  ABITATO ABITO ABITUO ABOLIRE ABRADE ABRASO ABROGA ABRUZZO ABSIDE ABUSARE ABUSIVO ABUSO ACACIA
  ACANTO ACARO ACCADE ACCADDE ACCANTO ACCAPO ACCEDE ACCENDE ACCENNO ACCENTO ACCERTA ACCESSO ACCETTA
  ACCIDIA ACCIUGA ACCOLLA ACCORDA ACCORDO ACCORGA ACCORRE ACCORTA ACCORTO ACCOSTA ACCUSA ACCUSARE
  ACERBA ACERBO ACERO ACETATO ACETICO ACETONE ACETOSA ACETOSO ACHILLE ACIDA ACIDITA ACIDO ACIDULO
  ACINO ACME ACNE ACONITO ACQUEA ACQUEO ACQUETA ACQUOSA ACQUOSO ACRE ACUME ACUMINE ACUTA ACUTEZZA
  ACUTO ADAGIO ADAMO ADATTA ADATTARE ADATTO ADDETTO ADDIO ADDITO ADDOBBA ADDOBBO ADDOME ADDOSSA
  ADDOSSO ADDOTTO ADDUCE ADDURRE ADEGUATO ADEPTO ADERIRE ADESCA ADESIVO ADESSO ADIBIRE ADIBITO
  ADIPOSA ADIPOSO ADIRARE ADIRATO ADIRE ADITO ADONE ADONIDE ADOPERA ADORARE ADORATO ADORNO ADOTTA
  ADOTTARE ADULA ADULARE ADULATO ADULTO ADUNA ADUNARE ADUNATA ADUNCO ADUSATO AEREA AEREO AFA AFASIA
  AFASICO AFFAMA AFFAMARE AFFANNA AFFANNO AFFARE AFFATTO AFFERMA AFFERRA AFFETTA AFFETTO AFFIDA
  AFFIDARE AFFIGGE AFFILA AFFILARE AFFILIA AFFINA AFFINARE AFFINE AFFIORA AFFISSA AFFISSO AFFITTA
  AFFITTO AFFLATO AFFOGA AFFOGARE AFFOLLA AFFONDA AFFONDO AFFORZA AFGHANO AFONA AFONIA AFONO AFOSA
  AFOSO AFRICANO AFTOSA AGAMI AGAPE AGARICO AGATA AGAVE AGENTE AGENZIA AGEVOLE AGGIO AGGIRA
  AGGIRARE AGGRADA AGGRAVA AGGREGA AGGUATO AGIATA AGIATO AGILE AGILITA AGIO AGIRE AGITARE AGITATO
  AGNELLA AGNELLO AGOGNA AGONE AGONIA AGORA AGOSTO AGRARIA AGRARIO AGRESTE AGRO AGRUME AGUGLIA
  AGUZZA AGUZZO AIRBAG AIRBUS AIRONE AITA AIUTARE AIUTO AIZZA AIZZARE ALAMARO ALANO ALATA ALATO
  ALBAGIA ALBATA ALBEDO ALBERGA ALBERGO ALBINO ALBIONE ALBIS ALBORE ALBUGO ALBUM ALBUME ALCAICA
  ALCALI ALCE ALCOL ALCOVA ALCUNA ALCUNO ALDEIDE ALDILA ALDO ALEA ALEGGIA ALENA ALENARE ALENO
  ALESARE ALESATO ALFA ALFANA ALFIERE ALGEBRA ALGENA ALGIDO ALIAS ALIBI ALICE ALIDADA ALIDO ALIENO
  ALINEA ALIPEDE ALISEO ALISSO ALITARE ALITO ALITOSA ALITOSI ALLAGA ALLARMA ALLARME ALLATTA ALLEARE
  ALLEATO ALLEGA ALLEGRO ALLENA ALLENARE ALLENTA ALLERTA ALLETTA ALLETTO ALLEVA ALLEVARE ALLEVIA
  ALLIEVA ALLIEVO ALLIGNA ALLINEA ALLORA ALLORO ALLUCE ALLUDE ALLUMA ALLUNGA ALLUNGO ALMA ALMENO
  ALMO ALOE ALOGENO ALONE ALPA ALPACCA ALPACA ALPE ALPINI ALPINO ALPISTA ALSI ALTANA ALTARE ALTEA
  ALTERA ALTERARE ALTERCO ALTERNA ALTERNO ALTEZZA ALTIERA ALTIERO ALTRO ALTROVE ALTRUI ALTURA
  ALUNNA ALUNNO ALVEARE ALVEO ALVEOLO ALVINO ALZARE ALZATA ALZATO AMABILE AMACA AMANTE AMANZA
  AMARENA AMAREZZA AMARONE AMARUME AMASIA AMATA AMATO AMATORE AMBEDUE AMBER AMBIGUA AMBIGUO AMBIO
  AMBIOSI AMBIRE AMBITO AMBO AMBRA AMBRATO AMEBA AMEBICO AMEN AMENA AMENITA AMENO AMENTO AMERICA
  AMIANTO AMICA AMICARE AMICATO AMIDO AMINICO AMMAINA AMMALARE AMMASSA AMMASSO AMMATTA AMMATTO
  AMMAZZA AMMENDA AMMENTA AMMESSO AMMETTE AMMEZZA AMMICCA AMMIRARE AMMOINA AMMOLLA AMMOLLO AMMONIA
  AMMONTA AMMONTE AMMORBA AMMORSA AMMORTA AMMOSTA AMMUFFA AMNESIA AMNIO AMORALE AMORFO AMORINO
  AMOROSA AMOROSO AMPERE AMPIA AMPIO AMPLIA AMPOLLA AMULETO AMURCA ANABASI ANAFORA ANALE ANALISI
  ANALOGA ANALOGO ANANAS ANATEMA ANATRA ANCELLA ANCHE ANCIA ANCILLA ANCO ANDANTE ANDANTI ANDARE
  ANDATA ANDATO ANDAZZO ANDE ANDINO ANDITO ANDORRA ANDRONE ANELARE ANELITO ANEMIA ANEMICO ANEMONE
  ANETO ANFIBIO ANFIBOL ANFORA ANGARIA ANGELO ANGINA ANGIOLA ANGIOLO ANGIOMA ANGLICA ANGLICI ANGLICO
  ANGOLA ANGOLO ANGORA ANGOSCE ANGUINA ANGURIA ANGUSTO ANICE ANIDRA ANIDRIDE ANIDRO ANILINA ANIMALE
  ANIMARE ANIMATO ANIMO ANIMOSA ANIMOSI ANIMOSO ANIONE ANITRA ANNALI ANNATA ANNEGA ANNERA ANNESSI
  ANNESSO ANNETTE ANNIDA ANNO ANNODA ANNOIA ANNONA ANNOSA ANNOSO ANNOTA ANNUALE ANNUIRE ANNULLA
  ANNULLO ANNUNCI ANNUO ANNUSA ANODINO ANODO ANOFELI ANOMALA ANOMALI ANOMALO ANOMIA ANONA ANONIMA
  ANONIMO ANSANTE ANSARE ANSIA ANSIETA ANSIOSA ANSIOSO ANTA ANTE ANTENNA ANTICA ANTICHI ANTICO
  ANTIGEL ANTIMON ANTOZOO ANTRACE ANTRO ANULARE ANURIA ANZI ANZICHE ANZIANA ANZIANO AORTA AORTICO
  APACHE APATIA APATICO APATITE APERTA APERTO APETALO APIARIO APICALE APICE APICULA APNEA APOCOPA
  APOCOPE APODE APOFISI APOFONE APOGEO APOLIDE APOLLO APOLOGO APORIA APPAIA APPALTA APPALTO APPANNA
  APPARE APPARSA APPARSO APPENA APPENDE APPENDI APPENSA APPESO APPESTA APPEZZA APPIANA APPIANO
  APPICCA APPICCO APPIEDE APPIENO APPLICA APPOGIO APPONE APPORRE APPORTA APPORTO APPOSTA APPOSTO
  APPOZZA APPRESO APPRODA APPRODO APPROVA APPUNTA APPUNTO APRICO APRILE APRIRE APTERO ARABA ARABICA
  ARABICO ARABO ARAGONA ARALDO ARAMEO ARANCIO ARARE ARATORE ARATRO ARATURA ARAZZO ARBITRA ARBITRI
  ARBITRO ARBOREA ARBOREO ARBUSTO ARCA ARCADE ARCADIA ARCAICO ARCANA ARCANO ARCATA ARCATO ARCAZZO
  ARCE ARCI ARCIERE ARCIERO ARCIGNO ARCIONE ARCO ARCONTE ARCUA ARCUARE ARCUATO ARDEA ARDENTE
  ARDENZA ARDERE ARDIRE ARDITO ARDORE ARDUA ARDUITA ARDUO AREALE ARECA ARENARE ARENILE ARENOSA
  ARENOSO AREOLA ARETINO ARGANO ARGENTA ARGENTE ARGENTI ARGINE ARGO ARGON ARGOT ARGUE ARGUIRE
  ARGUTA ARGUTO ARGUZIA ARIANO ARIDA ARIDITA ARIDO ARIETA ARIETE ARINGA ARIOSA ARIOSO ARISTA
  ARMADIO ARMARE ARMARIA ARMATA ARMATE ARMATO ARMENO ARMENTO ARMERIA ARMETTA ARMILLA ARMO ARMONIA
  ARMONIO ARNESE ARNICA ARNIONE ARO AROMA ARONIA ARPIA ARPIONE ARPISTA ARRA ARRECA ARREDA ARREDO
  ARRESTA ARRESTO ARRETRA ARRETRO ARRINGA ARRINGO ARRISA ARRIVA ARRIVO ARROCCA ARROCCO ARROGAR
  ARROLA ARRONZA ARROSA ARROSSA ARROSTA ARROSTO ARROTA ARSA ARSENIO ARSIA ARSIMA ARSO ARSURA ARTA
  ARTEMIS ARTERIA ARTICA ARTICO ARTIERE ARTRO ARTROSI ARZILLA ARZILLO
  JAZZ JEANS JEEP JOKER JUDO JOTA JUVENT JUNIOR JOVIAL JUBILO
  KILO KILOS KIWI KOALA KARATE KAYAK KARMA KEBAB KENDO KIT KITS
  QUI QUOTA QUASI QUINTO QUINTA QUADRA QUARZO QUERCE QUARTO QUARTA QUESTA QUESTO
  QUA QUE QUO ACQUA ACQUE CINQUE DUNQUE QUALE QUALI QUANDO QUANTO QUANTA QUANTI QUIETE QUINDI EQUO EQUA EQUI PASQUA SQUALO AQUILA
  WEB WEBS WIFI WOK WATT WATTS WHISKY SHOW SHOWS CLOWN WALTZ WATER SWING TWIST TWEED
  TAXI FAX MIX MIXER EXTRA PIXEL BOX BOXE XILOF XEROX EXAMEN EXITO RELAX LATEX TELEX INDEX BORAX
  YOGA YACHT YOGURT YANKEE YARD YARDS NYLON DANDY HOBBY RALLY RUGBY DERBY CURRY FERRY LOBBY PARTY PONY SEXY STORY TEDDY TORY
  `,
  IT_DRAWING_PROMPTS
);
var PT_DRAWING_PROMPTS = parseDrawingPrompts([
  // Animals
  "cachorro",
  "gato",
  "cavalo",
  "vaca",
  "porco",
  "ovelha",
  "cabra",
  "coelho",
  "rato",
  "hamster",
  "le\xE3o",
  "tigre",
  "elefante",
  "girafa",
  "zebra",
  "macaco",
  "gorila",
  "urso",
  "urso polar",
  "panda",
  "lobo",
  "raposa",
  "veado",
  "canguru",
  "coala",
  "camelo",
  "hipop\xF3tamo",
  "rinoceronte",
  "crocodilo",
  "cobra",
  "tartaruga",
  "sapo",
  "lagarto",
  "dinossauro",
  "drag\xE3o",
  "unic\xF3rnio",
  "f\xEAnix",
  "\xE1guia",
  "coruja",
  "papagaio",
  "pinguim",
  "flamingo",
  "pato",
  "cisne",
  "galinha",
  "galo",
  "pombo",
  "beija-flor",
  "morcego",
  "borboleta",
  "abelha",
  "formiga",
  "aranha",
  "joaninha",
  "lib\xE9lula",
  "caracol",
  "peixe",
  "tubar\xE3o",
  "baleia",
  "golfinho",
  "polvo",
  "\xE1gua-viva",
  "caranguejo",
  "lagosta",
  "estrela-do-mar",
  "cavalo-marinho",
  "peixe-palha\xE7o",
  "foca",
  "morsa",
  "castor",
  "ouri\xE7o",
  "esquilo",
  "guaxinim",
  "pregui\xE7a",
  // Food & Drink
  "ma\xE7\xE3",
  "banana",
  "laranja",
  "lim\xE3o",
  "morango",
  "cereja",
  "uva",
  "melancia",
  "mel\xE3o",
  "abacaxi",
  "manga",
  "abacate",
  "tomate",
  "batata",
  "cenoura",
  "cebola",
  "alho",
  "br\xF3colis",
  "milho",
  "cogumelo",
  "p\xE3o",
  "p\xE3o de queijo",
  "queijo",
  "ovo",
  "ovo frito",
  "pizza",
  "hamb\xFArguer",
  "cachorro-quente",
  "pastel",
  "coxinha",
  "brigadeiro",
  "feijoada",
  "pastel de nata",
  "espaguete",
  "sushi",
  "salada",
  "sopa",
  "sandu\xEDche",
  "pipoca",
  "batata frita",
  "sorvete",
  "casquinha de sorvete",
  "bolo",
  "bolo de anivers\xE1rio",
  "biscoito",
  "rosquinha",
  "chocolate",
  "bala",
  "pirulito",
  "mel",
  "caf\xE9",
  "x\xEDcara de caf\xE9",
  "ch\xE1",
  "leite",
  "suco de laranja",
  "limonada",
  "garrafa de \xE1gua",
  "ta\xE7a de vinho",
  "cerveja",
  "a\xE7a\xED",
  // Nature & Space
  "sol",
  "lua",
  "lua cheia",
  "estrela",
  "estrela cadente",
  "nuvem",
  "chuva",
  "tempestade",
  "raio",
  "arco-\xEDris",
  "neve",
  "floco de neve",
  "boneco de neve",
  "vento",
  "tornado",
  "vulc\xE3o",
  "montanha",
  "praia",
  "ilha",
  "ilha deserta",
  "deserto",
  "cacto",
  "floresta",
  "\xE1rvore",
  "palmeira",
  "flor",
  "rosa",
  "girassol",
  "tulipa",
  "trevo",
  "folha",
  "rio",
  "cachoeira",
  "lago",
  "oceano",
  "onda",
  "iceberg",
  "planeta",
  "terra",
  "saturno",
  "foguete",
  "astronauta",
  "ovni",
  "alien\xEDgena",
  "telesc\xF3pio",
  "gal\xE1xia",
  "buraco negro",
  "cometa",
  "eclipse solar",
  "fogueira",
  "fogo",
  // Objects & Home
  "casa",
  "castelo",
  "torre",
  "ponte",
  "farol",
  "moinho de vento",
  "igreja",
  "escola",
  "hospital",
  "barraca",
  "iglu",
  "pir\xE2mide",
  "arranha-c\xE9u",
  "porta",
  "janela",
  "escada",
  "cama",
  "cadeira",
  "mesa",
  "sof\xE1",
  "l\xE2mpada",
  "espelho",
  "rel\xF3gio",
  "ampulheta",
  "despertador",
  "chave",
  "cadeado",
  "guarda-chuva",
  "\xF3culos",
  "\xF3culos de sol",
  "chap\xE9u",
  "coroa",
  "sapato",
  "bota",
  "meia",
  "camiseta",
  "cal\xE7a",
  "vestido",
  "cachecol",
  "luva",
  "mochila",
  "mala",
  "bolsa",
  "carteira",
  "telefone",
  "computador",
  "televis\xE3o",
  "c\xE2mera",
  "microfone",
  "fone de ouvido",
  "caixa de som",
  "pilha",
  "vela",
  "lanterna",
  "\xEDm\xE3",
  "b\xFAssola",
  "mapa do tesouro",
  "ba\xFA do tesouro",
  "livro",
  "caderno",
  "l\xE1pis",
  "caneta",
  "pincel",
  "tesoura",
  "r\xE9gua",
  "martelo",
  "chave de fenda",
  "serrote",
  "machado",
  "p\xE1",
  "vassoura",
  "balde",
  "escova de dentes",
  "sabonete",
  "chuveiro",
  "banheira",
  "x\xEDcara",
  "copo",
  "prato",
  "colher",
  "garfo",
  "faca",
  "frigideira",
  "panela",
  "geladeira",
  "torradeira",
  "ventilador",
  "bal\xE3o",
  "bal\xE3o de ar quente",
  "pipa",
  "presente",
  "trof\xE9u",
  "medalha",
  "bandeira",
  "moeda",
  "diamante",
  "anel",
  // Transport
  "carro",
  "carro de pol\xEDcia",
  "ambul\xE2ncia",
  "caminh\xE3o de bombeiros",
  "\xF4nibus",
  "t\xE1xi",
  "caminh\xE3o",
  "trator",
  "bicicleta",
  "moto",
  "patinete",
  "skate",
  "trem",
  "metr\xF4",
  "bonde",
  "avi\xE3o",
  "helic\xF3ptero",
  "navio",
  "navio pirata",
  "veleiro",
  "submarino",
  "canoa",
  "iate",
  "\xE2ncora",
  // People, Jobs & Fantasy
  "rei",
  "rainha",
  "princesa",
  "cavaleiro",
  "pirata",
  "ninja",
  "mago",
  "bruxa",
  "fantasma",
  "vampiro",
  "zumbi",
  "m\xFAmia",
  "esqueleto",
  "rob\xF4",
  "super-her\xF3i",
  "palha\xE7o",
  "fada",
  "sereia",
  "anjo",
  "diabo",
  "m\xE9dico",
  "bombeiro",
  "policial",
  "cozinheiro",
  "pintor",
  "m\xFAsico",
  "jogador de futebol",
  "professor",
  "fazendeiro",
  "detetive",
  "bailarina",
  "cantor",
  "mergulhador",
  "pescador",
  // Sports, Music & Fun
  "futebol",
  "basquete",
  "t\xEAnis",
  "beisebol",
  "golfe",
  "boxe",
  "nata\xE7\xE3o",
  "esqui",
  "surfe",
  "ciclismo",
  "xadrez",
  "dado",
  "baralho",
  "domin\xF3",
  "quebra-cabe\xE7a",
  "videogame",
  "viol\xE3o",
  "guitarra",
  "piano",
  "violino",
  "trompete",
  "saxofone",
  "tambor",
  "flauta",
  "harpa",
  "nota musical",
  "cinema",
  "circo",
  "roda-gigante",
  "montanha-russa",
  "balan\xE7o",
  "escorregador",
  "trampolim",
  // Multi-word scenes & landmarks
  "cristo redentor",
  "torre eiffel",
  "est\xE1tua da liberdade",
  "torre de pisa",
  "casa na \xE1rvore",
  "castelo de areia",
  "guerra de neve",
  "p\xF4r do sol",
  "nascer do sol",
  "chuva de estrelas",
  "gato preto",
  "peixe dourado",
  "pato de borracha",
  "ursinho de pel\xFAcia",
  "\xE1rvore de natal",
  "papai noel",
  "ab\xF3bora de halloween",
  "teia de aranha",
  "espantalho",
  "sabre de luz",
  "varinha m\xE1gica",
  "tapete voador",
  "bola de cristal",
  "po\xE7\xE3o m\xE1gica",
  "m\xE1quina do tempo",
  "carro de corrida",
  "barco de papel",
  "avi\xE3o de papel",
  "impress\xE3o digital",
  "cora\xE7\xE3o partido",
  "fogos de artif\xEDcio",
  "bolo de chocolate",
  "salada de frutas",
  "sopa quente"
]);
var PT_GRID_WORDS = buildCleanWordList(
  `
  SOL MAR LUZ PAO SAL COR DOR VOZ PAZ REI LEI MAE PAI AVO TIA TIO RIO SUL DIA FIM GOL CEU MAO CAO NAO
  SAO VAO DAO FAZ DIZ VEZ MES CAL MAL TAL ALA AMO ANO ARA ARO AVE AZO BAR BEM BIO BOA BOI BOM BUS CAI
  CHA COM DAR DEU DOC DOM DOS ECO EGO ELA ELE ERA FAN FAR FEZ FIA FIO FOI FUI GAS GEL GIZ HEI IDA IDE
  IMA IRA JAZ JUS LAR LAS LER LES LIA LOA LOS LUA LUI MAI MAS MEL MEU MIA MIL MIM MOI MOR NAS NEM NEO
  NOS NUA NUS OCA OCO ODA ODE OLA OLE OPA ORA ORE ORO OSA OSO OVO PAL PAN PAR PAS PAU PEL PEN PER PES
  PIA PIE PIO POA POL PON POR POS POT PRO PUA PUM PUS QUE QUI RAI RAM RAP RAS REA REO RES RIA ROI ROL
  ROM ROS RUA RUM SAI SAM SAN SAR SEA SEI SEM SEN SER SET SEU SIM SIN SIR SOA SOI SOM SON SOR SOS SOU
  SUA SUL SUM SUS TAI TAL TAM TAN TAO TAR TAS TEA TEL TEM TEN TER TEU TOA TOL TOM TON TOP TOR TOS TUA
  TUL TUM TUS UMA UNS URA USA USE USO UVA VAI VAL VAN VAR VAS VEL VEM VEN VER VES VEU VIA VIE VIM VIO
  VIR VIS VOA VOE VOO VOS VOU YEN ZEN ZOO ACA AJO ATE BAU BOA CAU Ceu CHA COM CRU DAQ DEZ DIA DOC DOI
  DOS DUA EBA EIA EIX ELA ELE ELO EMA ERA ERO ESA ESE ETA EUA EUS FAE FAG FAI FAL FAN FAR FAS FAT FAU
  FAZ FEA FEE FEI FEL FEM FEN FER FES FET FEU FEZ FIA FIE FIL FIN FIO FIS FIT FOI FOL FON FOR FOS FOT
  FUI FUL FUM FUN FUR FUS FUT
  CASA MASA PASA TASA RASA MESA PESA BESA CESA MANO PANO SANO CANO GANO GATO PATO RATO DATO BATO MATO
  CARA PARA RARA VARA TARA BARA CAMA RAMA FAMA DAMA LAMA MAMA GAMA CAPA MAPA TAPA PAPA RAPA SAPA LAPA
  VIDA LIDA MIDA PIDA LUNA CUNA DUNA TUNA RUNA AGUA PAGA VAGA SAGA RAGA MAGA DAGA FOGO JOGO ROGO LOGO
  CEGO ARCO AMOR ATOR CAFE CAIR CAIS CAJA CALA CALO CANA CANO CAOS CAPO CARO CASO CAVA CAZA CEDA CEDE
  CEGA CEIA CELA CENA CEPA CERA CERO CESA CETO CHAO CHIA CIMA CINE CITA CLAN CLUB COAR COCA COCO CODA
  CODE CODO COLA COLO COMA COME COMO CONE CONO COPA COPO CORA CORE CORO COSA COTA COTO COVA COVE COVO
  COXA COXO CRER CRIA CRIO CRUA CRUZ CUBA CUBO CUCA CUCO CUIA CUJA CUJO CUMA CUNA CURA CURO DADA DADO
  DAMA DARA DATA DATO DAVA DEDO DELA DELE DEUS DEVA DEVE DICA DIGA DIGO DIRA DITA DITO DIVA DIVO DOAR
  DOCA DOCE DOIS DOLO DOMA DONA DONO DOPA DORA DOSE DOTA DOTE DOZE DUAS DUCA DUDA DUNA DURA DURO DUTO
  ECRA EDEN EDIL EIRA EIXO ELAS ELES ELFA ELFO ELMO ELOS EMIR ENTE EOLO ERAM ERAS ERES ERGA ERGO ERMA
  ERMO ERRA ERRE ERRO ERVA ESCA ESSE ESTA ESTE ESTO EURO FACA FACE FADA FADO FAIA FALA FALE FALO FAMA
  FARA FARE FARO FASE FATA FATO FAVA FAZE FEIA FEIO FENA FENO FERA FERE FERO FETA FETO FIAR FIAS FICA
  FICO FIDA FIDE FIDO FIEL FIGA FIGO FILA FILE FILO FINA FINE FINO FIOS FIRA FISA FITA FITE FITO FIXA
  FIXE FIXO FIZ FLAN FLOR FLUI FOCA FOCO FOFA FOFO FOGA FOLA FOLE FOME FONE FONO FORA FORE FORO FOSA
  FOSO FOTA FOTO FRIO FRUA FRUI FUGA FUGE FUJA FUJO FULA FUMA FUME FUMO FUNK FURA FURE FURO FUSA FUSO
  GADO GAGA GAGO GAIA GAIO GAJA GAJO GALA GALE GALO GAMA GAMO GANA GANG GANO GARA GASA GATA GATO GAZA
  GAZE GELA GELE GELO GEMA GEME GEMO GENA GENE GERA GERE GERO GIGA GIRA GIRE GIRO GITA GODO GOLA GOLE
  GOLO GOLS GOMA GOMO GORA GOTA GOZA GOZE GOZO GRAO GRAS GRAU GREI GRIS GRUA GUIA GUIO GULA GURU HAJA
  HALO HARE HATO HERA HINO HIPO HORA HOJE HULA HUMO HUNO IARA IATE IBIS ICON IDEA IDEM IDOL IENA ILHA
  ILHO IMAM IMAN INCA INDO INES IODA IODE IODO IOGA IOGO IOTA IRAM IRAN IRAS IREI IREM IRES IRIA IRIS
  IRMA IRMO IROS ISBA ISCA ISCO ISLA ISSO ISTO ITEM IZAR JACA JADE JALA JAMA JARA JATA JATO JAVA JAZA
  JAZE JAZZ JECA JEGA JEMA JERA JIGA JILA JIRA JOGA JOGO JOIA JOLA JOTA JUBA JUCA JUDA JUGO JUIZ JULA
  JUMA JURA JURE JURO KAKI KILO KIWI LACA LACE LACO LADA LADO LAGA LAGO LAIA LAJA LALA LAMA LAME LANA
  LAPA LARA LASA LATA LATO LAVA LAVE LAVO LEAL LEDA LEDO LEGA LEGO LEIA LEIO LEIS LEMA LEME LENA LENE
  LENO LEOA LERA LESA LESO LETA LEVA LEVE LEVO LIDA LIDE LIDO LIGA LIGO LILA LIMA LIME LIMO LINA LINO
  LIRA LISA LISO LITA LIXA LIXE LIXO LOBA LOBO LOCA LOCO LODA LODO LOGA LOGO LOJA LOLA LOMA LONA LORA
  LORD LORO LOSA LOTA LOTE LOTO LOZA LUCA LUGA LULA LUMA LUNA LUPA LUSA LUSO LUTA LUTE LUTO LUXA LUXE
  LUXO LUZA LUZE LUZO MACA MACE MACO MAGA MAGO MAIA MAIO MALA MALE MALO MAMA MAME MAMO MANA MANE MANO
  MAPA MARA MARE MASA MATA MATE MATO MEDA MEDE MEDO MEGA MEIA MEIO MELA MELE MELO MENA MERA MERO MESA
  META METE METO MEUS MICA MICO MIDA MIDE MIGA MIGO MILA MIMA MIME MIMO MINA MINE MINO MIRA MIRE MIRO
  MISA MITA MITO MOCA MOCO MODA MODO MOEI MOEM MOER MOES MOFA MOFE MOFO MOLA MOLE MOLO MONA MONO MORA
  MORE MORO MOTA MOTE MOTO MOVA MOVE MOVO MOZA MUCA MUDA MUDE MUDO MUFA MUGA MUGE MULA MULO MURA MURE
  MURO MUSA MUTA MUTO NABO NACA NADA NADE NADO NAIF NALA NAMA NANA NAPA NARA NASA NATA NATO NAVE NEGA
  NEGO NELA NELE NEMA NENA NENE NEON NERA NERO NETA NETO NEVA NEVE NEVO NIDO NINA NINO NODO NOIA NOLA
  NOMA NOME NONA NONO NORA NOTA NOTE NOTO NOVA NOVE NOVO NUBE NUCA NUDA NUDO NULA NULO OBRA OCRA OGRA
  OGRO OITO OLAR OLAS OLEA OLEO OLER OLHA OLHE OLHO OLIA OLLA OLMO OMEGA ONCA ONDA ONDE ONZE OPAL OPOR
  OPTA OPTE OPTO ORAM ORAR ORAS ORBA ORBE ORBO ORCA ORCO ORDA OREM ORES ORFA ORIA ORLA ORLE ORLO ORMA
  ORNA ORNE ORNO ORTA ORTO OSAR OSGA OSSA OSSO OURA OURO OUSA OUSE OUSO OVAL OVAR OVOS PACA PACE PAGA
  PAGO PAIA PAIO PAIS PAJA PALA PALO PANA PANO PAPA PAPE PAPO PARA PARE PARI PARO PASA PATA PATE PATO
  PAVA PAVO PECA PECO PEDE PEDI PEGA PEGO PEIA PELA PELE PELO PENA PENE PEPA PERA PERO PESA PESE PESO
  PETA PETO PICA PICO PIDA PIDE PIGA PILA PILO PINA PINO PIPA PIRA PIRO PISA PISE PISO PITA PITO PIVO
  PLAN PLAY POCA POCO PODA PODE PODO POIA POIS POLA POLE POLO POMA POMO PONA PONE PONO POPA PORA PORO
  POSA POSE POSO POTA POTE POVA POVO PRAT PROA PROL PUMA PUNA PUNE PUNI PUNO PUPA PUPO PURA PURO PUXA
  PUXE PUXO QUEM QUER RABA RABO RACA RADA RAFA RAGA RAIA RAIO RAIZ RAJA RALA RALE RALO RAMA RAMO RANA
  RAPA RAPE RAPO RARA RARO RASA RASO RATA RATO RAZA REAL REBO RECA REDA REDE REGA REGE REGI REGO REIA
  REIS REJA RELA REMA REME REMO RENA RENO RESA RESO RETA RETE RETO REUS REZA REZE REZO RIAL RIAM RIAS
  RIBA RICA RICO RIDA RIDE RIDO RIFA RIFE RIFO RIGA RIJA RIJO RILA RIMA RIME RIMO RINA RIOS RIPA RIRA
  RIRE RISA RISO RITA RITO RIVA RIXA ROAM ROAS ROBA ROBO ROCA ROCE RODA RODE RODO ROEI ROEM ROER ROES
  ROGA ROGO ROJA ROJO ROLA ROLE ROLO ROMA ROMO RONA ROPA RORA ROSA ROSO ROTA ROTE ROTO ROXA ROXO ROZA
  ROZE ROZO RUAS RUBA RUBI RUCA RUDA RUDE RUDO RUFA RUFO RUGA RUGE RUGI RUGO RUIA RUIM RUIN RUIR RUIS
  RUJO RULA RULE RULO RUMA RUMO RUNA RUPA RUSA RUSO RUTA RUTO SABA SABE SACA SACO SAGA SAIA SAIO SAIR
  SAIS SALA SALE SALO SANA SANE SANO SAPA SAPO SARA SARE SARO SEBA SEBO SECA SECO SEDA SEDE SEGA SEIA
  SEIO SEIS SEJA SELA SELE SELO SEMA SEME SENA SENO SEPA SERA SERE SERO SETA SETE SEUS SEXO SEXY SICA
  SIDA SIDO SIGA SIGO SILA SILO SIMA SINA SINO SIRA SISA SITA SITO SODA SOER SOFA SOGA SOIS SOJA SOLA
  SOLE SOLO SOMA SOME SOMI SOMO SONA SONO SOPA SORA SORE SORO SOSA SOTA SOTE SOTO SOVA SOVE SOVO SUBA
  SUBI SUBO SUCA SUCO SUDA SUDO SUFA SUGA SUGO SUIA SUJA SUJE SUJO SULA SULO SUMA SUME SUMI SUMO SUNA
  SUPA SUPE SUPO SURA SUSA SUTA SUTO TABA TABU TACA TACO TAGA TALA TALE TALO TAMA TANA TAPA TAPE TAPO
  TARA TARE TARO TASA TASE TASO TATA TATE TATO TAXA TAXE TAXI TAXO TAZA TEAR TEAS TECA TEDA TEGA TEIA
  TELA TELE TEMA TEME TEMI TEMO TENA TENE TERA TERE TERO TESA TESO TETA TETE TETO TEUS TEVE TIAS TICA
  TICO TIDA TIDO TIFA TIGA TILA TILO TIMA TIME TIMO TINA TINO TIPA TIPO TIRA TIRE TIRO TISA TITA TITO
  TIZA TOBA TOCA TOCO TODA TODO TOGA TOLA TOLO TOMA TOME TOMO TONA TONO TOPA TOPE TOPO TORA TORO TOSA
  TOSE TOSO TOTA TOTO TRAI TRAM TRAS TRAZ TREM TRES TRIA TRIO TRIS TUAS TUBA TUBO TUCA TUCO TUFA TUFO
  TUGA TULA TULE TUMA TUNA TUNO TUPA TUPE TUPI TUPO TURA TUSA TUSE TUSO TUTA TUTE TUTO TUYA TUYO ULNA
  UMAS UNDA UNDE UNDO UNEM UNES UNGA UNGE UNGI UNGO UNHA UNIA UNIR UNIS UNJA UNJO UNTA UNTE UNTO UPAS
  URBE URCA URDA URDE URDI URDO UREA URGA URGE URGI URGO URNA URSA URSO URTA USAI USAM USAR USAS USEI
  USEM USES USOS UTAS UVAL UVAS VACA VADA VADE VADO VAGA VAGO VAIA VAIS VALA VALE VALI VALO VANA VANO
  VARA VARE VARO VASA VASO VATA VATE VAZA VAZE VAZO VEDA VEDE VEDO VEEM VEES VEGA VEIA VEIO VEJA VEJO
  VELA VELE VELO VENA VENE VERA VERE VERO VETA VETE VETO VEZA VEZE VEZO VIAL VIAM VIAS VICA VICO VIDA
  VIDE VIDO VIGA VILA VILE VILO VINA VINE VINO VIRA VIRE VIRO VISA VISE VISO VITA VITE VITO VIVA VIVE
  VIVI VIVO VOGA VOGO VOLA VORA VOTA VOTE VOTO XALE XARA XEPA XERO XISTO XODO XUPA YOGA YOGI ZAGA ZALA
  ZAMA ZANA ZAPA ZARA ZELA ZELE ZELO ZERA ZERE ZERO ZETA ZICA ZIGA ZILA ZIMA ZINA ZINC ZIRA ZITA ZITO
  ZOLA ZOMA ZONA ZOPA ZORA ZOTA ZULA ZUMA ZUNA ZUPA ZURA
  BARCO BARCOS MARCO PARCO VALOR CALOR FAVOR SABOR HUMOR RUMOR TEMOR TUMOR MOTOR AUTOR FATOR SETOR
  VETOR RIGOR VIGOR COLOR DOLOR HONOR TERRA TERRAS SERRA GUERRA FERRO CERRO BERRO MORRO FORRO GORRO
  CORRO JORRO PORRO TORRO CARTA CARTAS PARTE PARTES MARTE SORTE FORTE NORTE CORTE PORTE MORTE MONTE
  MONTES PONTE PONTES FONTE CONTE FRENTE GENTE DENTE LENTE MENTE PENTE SENTE TENTE VENTE QUENTE
  CIDADE IDADE SAUDADE VERDADE LIBERDADE AMIZADE BONDADE MALDADE PIEDADE VAIDADE VONTADE METADE
  NOITE NOITES LEITE AZEITE ENFEITE DEITE PEITO FEITO JEITO LEITO PRETO PERTO CERTO ABERTO COBERTO
  DESERTO INVERNO VERAO OUTONO PRIMAVERA TEMPO TEMPOS CAMPO CAMPOS CORPO CORPOS PORTO PORTOS FORNO
  CORNO TORNO MORNO SONHO SONHOS BANHO GANHO VINHO LINHO NINHO PINHO CAMINHO VIZINHO MARINHO
  CARINHO ESPINHO MOINHO RAINHA GALINHA FARINHA MARINHA LINHA MINHA TINHA VINHA FOLHA BOLHA ROLHA
  MALHA PALHA TALHA CALHA FALHA MILHA PILHA TRILHA FILHA VELHA ABELHA OVELHA ORELHA TELHA OLHO OLHOS
  FILHO MILHO BRILHO TRILHO MOLHO JOELHO ESPELHO CONSELHO VERMELHO COELHO VELHO MUNDO MUNDOS FUNDO
  BANDO MANDO CANTO SANTO TANTO MANTO PRANTO QUANTO PONTO CONTO TONTO PRONTO JUNTO VENTO VENTOS
  CENTRO DENTRO CONTRA ENTRA PEDRA PEDRAS PADRE MADRE QUADRO VIDRO LIVRO LIVROS LIVRE FEBRE COBRE
  NOBRE POBRE SOBRE DOBRE SABRE TIGRE TIGRES MAGRO NEGRO SOGRO LOGRO AGRO LUCRO SACRO MACRO MICRO
  METRO LITRO NITRO FILTRO TEATRO QUATRO OUTRO NEUTRO ESTRELA ESTRELAS JANELA JANELAS PANELA CANELA
  TABELA CADEIRA MADEIRA BANDEIRA FRONTEIRA CARREIRA BARREIRA MANEIRA PRIMEIRA TERCEIRA TORNEIRA
  PALMEIRA FOGUEIRA CAVEIRA LADEIRA HORA HORAS AGORA FLORA AURORA SONORA SENHORA DOUTORA PINTORA
  CANTORA AUTORA ATORA COZINHA SALA QUARTO PORTA PORTAS MURO TETO CHAO ESCADA TELHADO JARDIM QUINTAL
  PRAIA PRAIAS ILHAS RIOS LAGOS MARES ONDAS NUVEM NUVENS CHUVA CHUVAS NEVE NEVES RAIOS TROVAO
  ARCOIRIS SOLES LUAS PLANETA PLANETAS ESPACO GALAXIA COMETA COMETAS VULCAO MONTANHA MONTANHAS VALE
  VALES COLINA COLINAS FLORESTA FLORESTAS BOSQUE BOSQUES PRADO ARVORE ARVORES FLORES ROSAS TULIPA
  GIRASSOL FOLHAS RAMOS RAIZES TRONCO CASCA SEMENTE FRUTA FRUTAS MACAS PERAS UVAS BANANA LARANJA
  LIMAO MORANGO CEREJA MELAO MELANCIA ABACAXI MANGA ABACATE TOMATE BATATA CENOURA CEBOLA ALHO MILHO
  ARROZ FEIJAO TRIGO AVEIA FARINHA PAES BOLOS TORTA TORTAS BISCOITO DOCE DOCES BALAS ACUCAR PIMENTA
  MANTEIGA QUEIJO OVOS CARNE FRANGO PEIXE PEIXES CAMARAO CARANGUEJO SOPAS SALADA PIZZA MASSA SUCO
  AGUAS VINHOS CERVEJA COPOS XICARA PRATO PRATOS TIGELA FACAS GARFO COLHER FOGAO GELADEIRA MESAS
  SOFAS CAMAS ARMARIO LAMPADA TAPETE CORTINA TRAVESSEIRO COBERTOR LENCOL SABAO TOALHA ESCOVA PENTE
  ROUPA ROUPAS CAMISA CALCA SAIA VESTIDO CASACO JAQUETA CHAPEU BONE LUVA MEIA SAPATO BOTA SANDALIA
  CINTO BOLSA MALA MOCHILA BOLSO BOTAO OCULOS RELOGIO ANEL ANEIS COLAR PULSEIRA CADERNO PAGINA
  CANETA LAPIS BORRACHA REGUA TESOURA COLA PINCEL TINTA DESENHO FOTOS IMAGEM ENVELOPE SELO JORNAL
  REVISTA TELA TECLADO MOUSE TELEFONE CELULAR COMPUTADOR RADIO TELEVISAO CAMERA MICROFONE FONE
  MUSICA CANCAO MELODIA RITMO NOTAS VIOLAO GUITARRA PIANO VIOLINO FLAUTA TROMPETE TAMBOR BATERIA
  HARPA ORQUESTRA SHOW CINEMA FILME FILMES CENA ATOR DANCA ESPORTE JOGOS JOGADOR TIME EQUIPE BOLA
  BOLAS REDE GOLS PONTOS VITORIA DERROTA CORRIDA SALTO NATACAO TENIS FUTEBOL BASQUETE GOLFE BOXE
  XADREZ DADO DADOS BARALHO CARRO CARROS CAMINHAO ONIBUS TREM TRENS METRO BONDE AVIAO FOGUETE NAVIO
  NAVIOS VELAS ANCORA FAROL ESTACAO ESTRADA ESTRADAS RUAS AVENIDA PRACA PRACAS TUNEL VILA VILAS
  CAPITAL PAIS ESTADO REGIAO POVO FAMILIA MAES PAIS FILHOS FILHAS IRMAO IRMA TIOS TIAS PRIMO PRIMA
  AVOS AMIGO AMIGA AMIGOS VIZINHOS HOMEM MULHER MENINO MENINA BEBE BEBES JOVEM ADULTO IDOSO REIS
  PRINCIPE PRINCESA CAVALEIRO PIRATA SOLDADO MEDICO BOMBEIRO POLICIAL JUIZ ADVOGADO PROFESSOR ALUNO
  ESTUDANTE ARTISTA PINTOR CANTOR DANCARINO COZINHEIRO PADEIRO FAZENDEIRO PESCADOR CACADOR PILOTO
  MARINHEIRO CABECA ROSTO TESTA NARIZ BOCA LABIO DENTES LINGUA QUEIXO BOCHECHA ORELHA CABELO BARBA
  PESCOCO OMBRO BRACO COTOVELO PULSO MAOS DEDO DEDOS UNHA COSTAS BARRIGA CINTURA QUADRIL PERNA
  TORNOZELO CALCANHAR CORACAO PULMAO CEREBRO SANGUE OSSOS PELE MUSCULO FORCA ENERGIA SAUDE DOENCA
  REPOUSO SONO PENSAMENTO IDEIA IDEIAS MEMORIA SABER CIENCIA HISTORIA CULTURA PALAVRA PALAVRAS
  FRASE VOZES SONS BARULHO SILENCIO GRITO RISO SORRISO LAGRIMA ALEGRIA FELICIDADE PRAZER ESPERANCA
  CORAGEM ORGULHO HONRA JUSTICA DESTINO MISTERIO SEGREDO MAGIA MILAGRE TESOURO TESOUROS MEDO RAIVA
  TRISTEZA DUVIDA TEDIO SURPRESA EMOCAO TRABALHO OFICIO PROJETO ESFORCO SUCESSO DINHEIRO MOEDA
  PRECO COMPRA VENDA MERCADO LOJA LOJAS BANCO CONTA DIVIDA ROCHA AREIA ARGILA MARMORE GRANITO METAL
  ACO OURO PRATA DIAMANTE DIAMANTES RUBI ESMERALDA SAFIRA PEROLA CRISTAL VIDROS PAPEL TECIDO COURO
  SEDA ALGODAO PLASTICO GRANDE GRANDES PEQUENO PEQUENA ALTO ALTA BAIXO BAIXA LONGO LONGA CURTO CURTA
  LARGO LARGA ESTREITO PESADO PESADA LEVE FRACO FRACA RAPIDO RAPIDA LENTO LENTA VELHO VELHA NOVO
  NOVA ANTIGO ANTIGA MODERNO BELO BELA BONITO BONITA FEIO FEIA LIMPO LIMPA SUJO SUJA CLARO CLARA
  ESCURO ESCURA BRILHANTE FRIO FRIA AMARGO AZEDO SALGADO MACIO SECO SECA UMIDO UMIDA CHEIO CHEIA
  VAZIO VAZIA FECHADO SIMPLES FACIL DIFICIL POSSIVEL ERRADO VERDADEIRO FALSO SEGURO SEGURA SOZINHO
  DUPLO TRIPLO PRIMEIRO ULTIMO PROXIMO MAU MELHOR PIOR FELIZ TRISTE CALMO CALMA SABIO SABIA LOUCO
  LOUCA BRAVO BRAVA GENTIL RICO RICA CARO CARA BARATO GRATIS AZUL AZUIS VERDE VERDES AMARELO LARANJA
  ROXO ROXA MARROM CINZA BRANCO BRANCA PRETA DOURADO PRATEADO FALAR DIZER CONTAR PERGUNTAR RESPONDER
  OUVIR ESCUTAR OLHAR OBSERVAR CHEIRAR PROVAR TOCAR PEGAR OFERECER RECEBER GUARDAR PERDER ACHAR
  ENCONTRAR PROCURAR MOSTRAR ESCONDER ABRIR FECHAR ENTRAR SAIR SUBIR DESCER PARTIR CHEGAR FICAR
  PASSAR SEGUIR ANDAR CAMINHAR CORRER PULAR SALTAR VOAR NADAR CAIR LEVANTAR SENTAR DEITAR DORMIR
  ACORDAR COMER BEBER COZINHAR LAVAR LIMPAR ARRUMAR USAR VESTIR TIRAR COMPRAR VENDER PAGAR CUSTAR
  GANHAR JOGAR TRABALHAR ESTUDAR APRENDER ENTENDER CONHECER PENSAR ACREDITAR QUERER PODER DEVER AMAR
  ADORAR PREFERIR ODIAR ESPERAR TEMER RIR CHORAR SORRIR CANTAR DANCAR DESENHAR PINTAR ESCREVER LER
  CALCULAR CRIAR CONSTRUIR FABRICAR CONSERTAR QUEBRAR CORTAR COLAR PUXAR EMPURRAR LANCAR SEGURAR
  COLOCAR MUDAR TORNAR COMECAR TERMINAR CONTINUAR PARAR AJUDAR SALVAR PROTEGER DEFENDER ATACAR BATER
  VENCER VIVER MORRER NASCER CRESCER
  PALACIO PALACIOS CASTELO CASTELOS AVENTURA AVENTURAS HORIZONTE LABIRINTO FORTALEZA CATEDRAL
  UNIVERSO CACHOEIRA CRISTAIS ESMERALDAS PEROLAS BRISA BRISAS TORRE TORRES
  ABALADO ABALAR ABALO ABANAR ABANICO ABARCAR ABAS ABATE ABATER ABATIDO ABADIA ABADE ABDICAR ABDOMEN
  ABDUCAO ABDUZIR ABEIRAR ABELHAO ABELHAR ABEMOL ABETO ABICAR ABISMAL ABISMAR ABISMO ABISSAL ABITO
  ABJECTO ABJURA ABJURAR ABLACAO ABLUCAO ABNEGA ABNEGAR ABOBADA ABOBADO ABOBORA ABOCAR ABOIAR ABOIO
  ABOLAR ABOLIR ABONA ABONADO ABONAR ABONO ABORDA ABORDAR ABORDO ABORTAR ABORTO ABOTOAR ABRACA
  ABRACAR ABRACO ABRANDA ABRANGE ABRASA ABRASAR ABRASAO ABREGO ABRICO ABRIGA ABRIGAR ABRIGO ABRIL
  ABROCHA ABROGA ABROGAR ABROLHO ABROTA ABROTEA ABRUPTO ABSENTA ABSIDE ABSINTO ABSOLVE ABSTER
  ABSTRAI ABSURDA ABSURDO ABULIA ABULICO ABUNDA ABUNDAR ABUSA ABUSAR ABUSIVO ABUSO ABUTRE ACABA
  ACABADO ACABAR ACACIA ACALCA ACALCAR ACALMA ACALMAR ACALORA ACAMA ACAMADO ACAMAR ACAMPA ACAMPAR
  ACAMPO ACANHA ACANHAR ACANTO ACARO ACASALA ACASO ACATA ACATAR ACECA ACEDE ACEDER ACEFALO ACEIRO
  ACEITA ACEITAR ACEITE ACEITO ACELERA ACELGA ACENA ACENAR ACENDE ACENDER ACENO ACENTO ACENTUA
  ACEPCAO ACERBA ACERBO ACERCA ACERCAR ACERO ACEROLA ACERTA ACERTAR ACERTO ACERVO ACESA ACESO
  ACETATO ACETICO ACETINA ACETONA ACETOSO ACHA ACHACA ACHACAR ACHADA ACHADO ACHAGAR ACHAQUE ACHATA
  ACHATAR ACHEGA ACHEGAR ACHEGAS ACHINAR ACIDAR ACIDEZ ACIDO ACIDULA ACIGANA ACIMA ACINAR ACINO
  ACINTE ACINTOS ACIONAR ACLAMA ACLAMAR ACLARA ACLARAR ACLIMA ACLIMAR ACLIVE ACOAR ACOCORA ACODE
  ACODIR ACOIMA ACOIMAR ACOITA ACOITAR ACOITE ACOLETA ACOLHE ACOLHER ACOLITO ACOMEDA ACOMETE
  ACOMODA ACONITE ACONTO ACOPELA ACOPLA ACOPLAR ACORDA ACORDAO ACORDAR ACORDE ACORDO ACOROAR ACORRE
  ACORRER ACORRIR ACOSSA ACOSSAR ACOSTA ACOSTAR ACOTAR ACOUGUE ACRAVO ACRE ACRETA ACRIA ACTA ACTINIA
  ACTINIO ACTIVA ACTIVAR ACTIVO ACTO ACTOR ACTRIZ ACTUA ACTUAL ACTUAR ACUADA ACUADO ACUAR ACUCENA
  ACUDE ACUDIR ACUIA ACUITA ACULEO ACUME ACUMULA ACUNHA ACUNHAR ACURADA ACURADO ACURAR ACURRA
  ACURVA ACURVAR ACUSA ACUSADO ACUSAR ACUTO ADAGA ADAGIO ADALID ADAMA ADAMADO ADAMAS ADAMICO
  ADAPTA ADAPTAR ADARGA ADARME ADEGA ADEJA ADEJAR ADELA ADEMAIS ADEMAN ADENDO ADENITE ADENOMA
  ADENSA ADENSAR ADENTA ADENTAR ADENTRA ADENTRO ADEPTA ADEPTO ADEQUA ADEQUAR ADERE ADERIR ADERNA
  ADERNAR ADESAO ADESIVO ADESTRA ADEUS ADIA ADIANTA ADIANTE ADIANTO ADIAR ADICAO ADIDA ADIDO
  ADIEIRO ADIL ADIMENTO ADIPOSA ADIPOSO ADIR ADITAR ADITIVO ADITO ADIVA ADJECAO ADJUNCA ADJUNTA
  ADJUNTO ADJURA ADJURAR ADJUTOR ADJUVA ADJUVAR ADMIRAR ADMITIR ADOBA ADOBAR ADOBE ADOCA ADOCAR
  ADOCICA ADOCICO ADOECE ADOECER ADOENTA ADONA ADONAI ADONDE ADONE ADONIDE ADONIS ADONIZA ADOPCAO
  ADOPTAR ADORA ADORAR ADORNA ADORNAR ADORNO ADOSSA ADOSSAR ADOTA ADOTAR ADOTIVO ADREDE ADRENAL
  ADRO ADROGA ADROGAR ADUANA ADUBA ADUBAR ADUBO ADUCAO ADUCHA ADUCHAR ADUELA ADUFA ADUFE ADULA
  ADULAR ADUNA ADUNAR ADUNCO ADUSIR ADUSTO ADUTOR ADUTORA ADUZIR ADVENA ADVENHA ADVENHO ADVERSA
  ADVERSO ADVERTE ADVIR ADVOGA ADVOGAR AEREA AEREO AEROBIO AEROSOL AFAGAR AFAGO AFAIMA AFAMADA
  AFAMADO AFAMAR AFAN AFANA AFANAR AFANOSO AFASIA AFASICO AFASTA AFASTAR AFATIA AFAVEL AFAZER
  AFEAR AFEGAO AFEICAO AFEITA AFEITAR AFEITO AFELIO AFERE AFERI AFERIR AFERRA AFERRAR AFETA AFETADA
  AFETADO AFETAR AFETIVO AFETO AFIADA AFIADO AFIADOR AFIANCA AFIAR AFICCAO AFIGURA AFILA AFILADO
  AFILAR AFILIA AFILIAR AFIM AFINA AFINADA AFINADO AFINAR AFINCA AFINCAR AFINCO AFIRMA AFIRMAR
  AFIXA AFIXAR AFIXO AFLA AFLAR AFLATO AFLICAO AFLIGE AFLIGIR AFLITA AFLITO AFLORA AFLORAR AFLUIR
  AFLUXO AFOBA AFOBADO AFOBAR AFOFA AFOFAR AFOGA AFOGADO AFOGAR AFOGO AFOITA AFOITAR AFOITEZ AFOITO
  AFONA AFONIA AFONO AFORA AFORAR AFORRA AFORRAR AFRENTA AFRICANO AFRO AFROUXA AFRONTA AFROUXO AFTA
  AFTOSA AFUMA AFUMAR AFUNDA AFUNDAR AFUNILA AFURA AFURAR AFUSA AFUSAR AGACHA AGACHAR AGADA AGALHA
  AGALOAR AGAMA AGAMI AGAPA AGAPE AGAR AGARICO AGARRA AGARRAR AGARRO AGATA AGAVE AGENCIA AGENDAR
  AGENTE AGIL AGILIZA AGIO AGIOTAR AGIOTA AGIR AGITA AGITADO AGITAR AGNADO AGNATO AGOGE AGOGO
  AGONIA AGONICA AGONICO AGONIZA AGOSTA AGOSTAR AGOSTO AGOURA AGOURAR AGOURO AGRACIA AGRADA
  AGRADAR AGRADO AGRAFA AGRAFAR AGRAFO AGRARIA AGRARIO AGRAVA AGRAVAR AGRAVO AGREDE AGREDIR AGREGA
  AGREGAR AGREMIA AGRESTE AGRIA AGRIADO AGRIAO AGRIO AGRUMA AGRUMAR AGRUME AGRUPA AGRUPAR AGUACA
  AGUADA AGUADO AGUADOR AGUAIS AGUAM AGUAPE AGUAR AGUARA AGUARDA AGUARDO AGUCA AGUCADO AGUCAR AGUDA
  AGUDEZA AGUDO AGUEI AGUEM AGUENTA AGUES AGUIA AGUIAR AGUILA AGUILHA AGUILHO AGULHA AGULHAO
  AGULHAR AGUSA AGUSAR AIMARA AIMORE AINDA AINO AIPO AIRADA AIRADO AIRAR AIRE AIROSO AISLA AIVECA
  AJOELHA AJOUJA AJOUJAR AJOUJO AJUDA AJUDAR AJUIZA AJUIZAR AJUNTA AJUNTAR AJUSTA AJUSTAR AJUSTE
  ALACRA ALACRAN ALACRE ALADA ALADO ALAGA ALAGADO ALAGAR ALAMBRE ALAMEDA ALAMO ALAMPA ALAMPAR ALANA
  ALANHA ALANHAR ALANO ALAPA ALAPAR ALAR ALARDE ALARGA ALARGAR ALARIDO ALARMA ALARMAR ALARME ALARVA
  ALARVE ALARVIA ALAS ALASTRA ALATA ALATINA ALATO ALAUDE ALAZAO ALBA ALBANES ALBARDA ALBARGA ALBATA
  ALBEDO ALBERGA ALBINO ALBION ALBOR ALBUM ALBUME ALBURNO ALCA ALCACER ALCACUZ ALCAIDE ALCALI
  ALCANCA ALCANCE ALCANCO ALCAR ALCARIA ALCATAR ALCATRA ALCE ALCEAR ALCOBA ALCOFA ALCOOL ALCOVA
  ALCUNHA ALCUNHO ALDEAO ALDEIA ALDEIDO ALDEOLA ALDEOTA ALDRABA ALEA ALECRIM ALEGA ALEGAR ALEGRA
  ALEGRAR ALEGRE ALEIJAO ALEIJAR ALEITA ALEITAR ALEIVE ALELUIA ALEM ALEMAO ALEMOA ALENTA ALENTAR
  ALENTO ALERGIA ALERTA ALERTAR ALESNA ALETA ALETEIA ALETRA ALETRIA ALEVINO ALFA ALFACE ALFAIA
  ALFAMA ALFANGE ALFAQUE ALFAR ALFAZEM ALFENIM ALFERES ALFOJA ALFORGE ALFORJE ALFOVA ALFOZ ALGA
  ALGAR ALGARVE ALGEBRA ALGEMAR ALGEMAS ALGERIA ALGIBE ALGIDEZ ALGIDO ALGO ALGOR ALGOZ ALGUEM
  ALGUMA ALGUM ALGUNS ALHADA ALHAJA ALHEAR ALHEIA ALHEIO ALHEIRA ALHETA ALHURES ALI ALIADA ALIADO
  ALIANCA ALIAR ALIAS ALIBI ALICATE ALICIA ALICIAR ALIDADE ALIEN ALIENA ALIENAR ALIFAFE ALIGERO
  ALIJAR ALIMPA ALIMPAR ALINA ALINEA ALINHA ALINHAR ALINHAV ALINHO ALIOZ ALIPA ALISAR ALISEO ALISMA
  ALISO ALISTA ALISTAR ALITERA ALIVIA ALIVIAR ALIVIO ALIZAR ALJAMA ALJAVA ALJEZ ALJOFAR ALJORCA
  ALJUBE ALLA ALLEGRO ALMA ALMACA ALMACEN ALMADIA ALMAGRA ALMAGRE ALMARIO ALMARRA ALMAS ALMECE
  ALMEIDA ALMEIRO ALMEJA ALMEJAR ALMENA ALMENAR ALMESCA ALMEZ ALMILE ALMO ALMOCAR ALMOCO ALMORCA
  ALMUDE ALO ALOCAR ALODIAL ALODIO ALOE ALOGENO ALOJA ALOJAR ALOMBA ALOMBAR ALONGA ALONGAR ALOPATA
  ALOQUE ALORDE ALORGA ALOURA ALOURAR ALPA ALPACA ALPARCA ALPARGA ALPE ALPENSE ALPINO ALPISTA
  ALPISTE ALPORCA ALQUILA ALQUINO ALRAIA ALROTA ALROTAR ALTAICO ALTANA ALTAR ALTEA ALTEAR ALTEIA
  ALTERA ALTERAR ALTERCA ALTERNA ALTERNO ALTEZA ALTIVA ALTIVEZ ALTIVO ALTONA ALTRO ALTURA ALUA
  ALUADA ALUADO ALUAR ALUCINA ALUDE ALUDIR ALUGAM ALUGAR ALUGUEL ALUGUER ALUIR ALUMBRA ALUMEAR
  ALUMIA ALUMIAR ALUMINA ALUNA ALUNAR ALURDA ALUSAO ALUSIVO ALUVIAL ALUVIAO ALVA ALVACA ALVADA
  ALVADO ALVANEL ALVARA ALVARAZ ALVARE ALVARO ALVEA ALVEIRO ALVEITA ALVEJA ALVEJAR ALVELOA ALVEO
  ALVEOLO ALVERCA ALVERNE ALVEZ ALVIAN ALVIAR ALVICAR ALVIDRA ALVIDRO ALVINO ALVIO ALVITRA ALVITRE
  ALVO ALVOR ALVORAR ALVURA ALZIRA AMA AMACA AMACIA AMACIAR AMADA AMADO AMADOR AMADURA AMAGA
  AMAGAR AMAGO AMAINAR AMALHA AMALHAR AMALHO AMALOCA AMAM AMANA AMANAR AMANDO AMANHA AMANHAR
  AMANHO AMANSA AMANSAR AMANTA AMANTAR AMANTE AMAPOLA AMARA AMARAR AMARELA AMARGA AMARGAR AMARGOR
  AMARICA AMARILH AMARINA AMARO AMARRA AMARRAR AMARRO AMARUME AMASIA AMASIAR AMASIO AMASSA AMASSAR
  AMATIVA AMATIVO AMAVEL AMAZONA AMBA AMBAGEM AMBAR AMBESAS AMBIGUA AMBIGUO AMBIO AMBIR AMBITO
  AMBICAO AMBO AMBOS AMBRA AMEACA AMEACAR AMEACO AMEBA AMEBICO AMECERA AMEIA AMEIGAR AMEIXA AMELIA
  AMELROA AMEM AMEN AMENA AMENINA AMENIZA AMENO AMENTO AMERICA AMETADE AMIA AMIANTO AMICA AMICO
  AMIDO AMIGADA AMIGADO AMIGAR AMILASE AMILO AMIMADA AMIMADO AMIMAR AMINA AMINICO AMINO AMIO AMISSO
  AMISTAR AMIUDAR AMIUDE AMNESIA AMNIO AMOCAR AMOEDA AMOEDAR AMOFINA AMOINAR AMOLA AMOLADO AMOLAR
  AMOLDA AMOLDAR AMOLECE AMOLEGA AMOLGA AMOLGAR AMOMO AMONA AMONIO AMONITA AMONITE AMONTA AMONTAR
  AMONTOA AMORA AMORADO AMORAL AMORAR AMORDA AMORENO AMORFO AMORICO AMORIM AMORIO AMORNA AMORNAR
  AMOROSA AMOROSO AMOS AMOSTRA AMOTA AMOTAR AMOTINA AMOUCO AMOURA AMOURAR AMOVEL AMOVER AMPARA
  AMPARAR AMPARO AMPERE AMPLIA AMPLIAR AMPLO AMPOLA AMPULHA AMPUTA AMPUTAR AMUADA AMUADO AMUAR
  AMUCO AMULETO AMUO AMURA AMURADA AMURAR AMURCA AMURRA AMURRAR ANA ANADIA ANAFADO ANAFAR ANAFIL
  ANAFILO ANAFORA ANAGA ANAGACA ANAJAZ ANAL ANALISA ANALISE ANALOGA ANALOGO ANANAS ANANAZ ANANICA
  ANANICO ANAO ANAPEST ANARCA ANATADO ANATEMA ANATRO ANAVEL ANCA ANCELHA ANCHA ANCHO ANCHOVA ANCIA
  ANCIADO ANCIAO ANCILHA ANDA ANDADA ANDADO ANDADOR ANDAIME ANDAINA ANDAJO ANDANCA ANDANTE ANDARE
  ANDAS ANDAVEL ANDE ANDEJA ANDEJO ANDES ANDILHA ANDINO ANDOR ANDORRA ANDRADA ANDRAJO ANDRINA
  ANDROID ANEDOTA ANEGA ANEGAR ANEGRO ANEIRAR ANELADO ANELAR ANELIDE ANELIDO ANELINA ANELITO ANELO
  ANEMIA ANEMICO ANEMONA ANEMONE ANETE ANETO ANEXA ANEXAR ANEXO ANFEXIA ANFIBIO ANFIBOL ANFIOXO
  ANFORA ANGA ANGARIA ANGELIM ANGELIN ANGELO ANGELUS ANGERIA ANGICO ANGINA ANGIOMA ANGLICA ANGLICI
  ANGLICO ANGOLA ANGORA ANGRA ANGU ANGUILA ANGUINA ANGULAR ANGULO ANGURIA ANGUSTO ANHANGA ANHELA
  ANHELAR ANHELO ANHO ANICA ANICO ANIDRA ANIDRO ANIL ANILHA ANILHAR ANILINA ANIMA ANIMADO ANIMAL
  ANIMAR ANIMATO ANIMICO ANIMO ANIMOSA ANIMOSO ANINHA ANINHAR ANION ANIS ANISADA ANISADO ANISAR
  ANISETE ANITA ANJINHO ANJO ANOA ANODIA ANODINO ANODIZA ANODO ANOES ANOFEL ANOMALA ANOMALO ANOMIA
  ANONA ANONIMA ANONIMO ANORMAL ANOSMIA ANOTA ANOTADO ANOTAR ANOVELA ANSA ANSIA ANSIAR ANSIOSA
  ANSIOSO ANTA ANTANHO ANTE ANTEA ANTEMAO ANTENAL ANTENOR ANTENNA ANTEPOR ANTEPOS ANTERO ANTES
  ANTESAL ANTESOL ANTESUL ANTEVE ANTEVER ANTEVES ANTEVID ANTEVIS ANTHIA ANTI ANTIAR ANTICA ANTICO
  ANTIGEL ANTIGUA ANTIGUO ANTILHA ANTIMON ANTO ANTONIA ANTONIO ANTOZOO ANTRAZ ANTRO ANU ANUAL
  ANUARIO ANUENTE ANUIR ANULA ANULADO ANULAR ANUNCIA ANUNCIO ANUO ANURIA ANURO ANVERSO ANZOL
  KILO KILOS KIWI KOALA KARATE KAYAK KARMA KEBAB KENDO KIT KITS
  WEB WEBS WIFI WOK WATT WATTS WHISKY SHOW SHOWS CLOWN WALTZ WATER SWING TWIST TWEED
  YOGA YACHT YOGURT YANKEE NYLON DANDY HOBBY RALLY RUGBY DERBY CURRY FERRY LOBBY PARTY PONY SEXY STORY TEDDY BODY BYTE RAYON SOYA STYLE
  QUE QUEM QUEDA QUEDO QUASE QUOTA QUINOA QUINTA QUINTO QUARTO QUARTA QUILO QUIZ QUAD QUATRO QUEIJO QUEIMA QUENTE QUERER QUERO AQUI CAQUI DUQUE JAQUE LEQUE PIQUE SAQUE TOQUE DIQUE PARQUE TANQUE
  `,
  PT_DRAWING_PROMPTS
);
var TL_DRAWING_PROMPTS = parseDrawingPrompts(TL_RAW_DRAWING_PROMPTS);
var TL_GRID_WORDS = buildCleanWordList(TL_RAW_GRID_WORDS, TL_DRAWING_PROMPTS);
var MULTILANG_WORD_PACKS = {
  es: {
    code: "es",
    drawingPrompts: ES_DRAWING_PROMPTS,
    words: ES_GRID_WORDS,
    featured3x3: [
      "SOLAR",
      "PLAZA",
      "NOCHE",
      "FUEGO",
      "TORRE",
      "VERDE",
      "PLAYA",
      "MONTE",
      "FLORA",
      "MARCO",
      "CARTA",
      "CAMPO",
      "PERLA",
      "TIGRE",
      "BRAVO",
      "BRISA"
    ],
    featured4x4: [
      "MONTANA",
      "PALACIO",
      "PLANETA",
      "CORAZON",
      "MAESTRO",
      "VENTANA",
      "BOSQUES",
      "CAPITAN",
      "COMETAS",
      "PRIMERO",
      "ALEGRIA",
      "DESTINO",
      "SECRETO",
      "TESOROS",
      "CAMINOS",
      "JARDINES",
      "ESTRELLA"
    ],
    featured5x5: [
      "PRIMAVERA",
      "ESMERALDA",
      "HORIZONTE",
      "LABERINTO",
      "FORTALEZA",
      "ESTRELLAS",
      "MARIPOSAS",
      "AVENTURAS",
      "RELAMPAGO",
      "UNIVERSO",
      "CATEDRAL",
      "CASTILLO"
    ],
    friendlyLetters: "EEEEEEEEEEEEAAAAAAAAAAAAOOOOOOOOOIIIIIIISSSSSSSSRRRRRRRNNNNNNNLLLLLLTTTTTTDDDDDDCCCCCMMMMMPPPPBBBBGGGGVVHHFF"
  },
  fr: {
    code: "fr",
    drawingPrompts: FR_DRAWING_PROMPTS,
    words: FR_GRID_WORDS,
    featured3x3: [
      "FLEUR",
      "ARBRE",
      "TERRE",
      "PLAGE",
      "NEIGE",
      "NUAGE",
      "MONDE",
      "COEUR",
      "TEMPS",
      "CHANT",
      "FORET",
      "ROCHE",
      "PERLE",
      "TIGRE",
      "BRAVE",
      "SOLAR"
    ],
    featured4x4: [
      "CHATEAU",
      "LUMIERE",
      "RIVIERE",
      "PLANETE",
      "DIAMANT",
      "CRISTAL",
      "COURAGE",
      "BONHEUR",
      "MYSTERE",
      "CHAMBRE",
      "CUISINE",
      "FENETRE",
      "HORIZON",
      "SOLEIL",
      "ETOILE",
      "TRESOR",
      "VOYAGE",
      "JARDIN",
      "PRAIRIE",
      "CASCADE"
    ],
    featured5x5: [
      "PRINTEMPS",
      "MONTAGNE",
      "AVENTURE",
      "CHEVALIER",
      "ORCHESTRE",
      "CHOCOLAT",
      "PAPILLON",
      "EMERAUDE",
      "UNIVERS",
      "VICTOIRE",
      "CATHEDRALE",
      "LUMIERE"
    ],
    friendlyLetters: "EEEEEEEEEEEEEEAAAAAAAAAIIIIIIIIISSSSSSSSRRRRRRRNNNNNNNTTTTTTTOOOOOOLLLLLLUUUUUUDDDDCCCCMMMMPPPPBBBBGGGGVVFF"
  },
  de: {
    code: "de",
    drawingPrompts: DE_DRAWING_PROMPTS,
    words: DE_GRID_WORDS,
    featured3x3: [
      "SONNE",
      "STERN",
      "BLUME",
      "STEIN",
      "STADT",
      "LICHT",
      "NACHT",
      "TRAUM",
      "KRAFT",
      "STARK",
      "GLUCK",
      "STURM",
      "WOLKE",
      "WELLE",
      "TIGER",
      "ADLER"
    ],
    featured4x4: [
      "SCHLOSS",
      "FENSTER",
      "GARTEN",
      "STRASSE",
      "FREUNDE",
      "DIAMANT",
      "PLANET",
      "ZUKUNFT",
      "HIMMEL",
      "SOMMER",
      "WINTER",
      "MORGEN",
      "WASSER",
      "SPIEGEL",
      "SCHATZE",
      "MAGISCH",
      "KRISTALL",
      "FREIHEIT",
      "DRACHEN",
      "WELTALL"
    ],
    featured5x5: [
      "REGENBOGEN",
      "LAGERFEUER",
      "WASSERFALL",
      "LEUCHTTURM",
      "FEUERWERK",
      "SCHNEEMANN",
      "WINDMUHLE",
      "RITTERBURG",
      "ABENTEUER",
      "ORCHESTER"
    ],
    friendlyLetters: "EEEEEEEEEEEEEEENNNNNNNNNIIIIIIIIRRRRRRRSSSSSSSTTTTTTTAAAAAAAADDDDDDUUUUUULLLLLLGGGGGGHHHHHHMMMMMOOBBBCCCKKPP"
  },
  it: {
    code: "it",
    drawingPrompts: IT_DRAWING_PROMPTS,
    words: IT_GRID_WORDS,
    featured3x3: [
      "CUORE",
      "FIORE",
      "MONTE",
      "FIUME",
      "VENTO",
      "NOTTE",
      "TERRA",
      "MONDO",
      "TEMPO",
      "CIELO",
      "PIZZA",
      "PASTA",
      "TORRE",
      "PONTE",
      "PARCO",
      "VOLPE"
    ],
    featured4x4: [
      "PIANETA",
      "FORESTA",
      "TESORO",
      "MISTERO",
      "LIBERTA",
      "FORTUNA",
      "DESTINO",
      "CASCATA",
      "COLLINA",
      "DESERTO",
      "CANZONE",
      "PALAZZO",
      "STELLA",
      "GIARDINO",
      "SPIAGGIA",
      "DIAMANTE",
      "CRISTALLO",
      "CORAGGIO",
      "MUSICALE",
      "MONTAGNA"
    ],
    featured5x5: [
      "PRIMAVERA",
      "SMERALDO",
      "ORCHESTRA",
      "MONTAGNA",
      "GIARDINO",
      "DIAMANTE",
      "CRISTALLO",
      "AVVENTURA",
      "TRAMONTO",
      "CIOCCOLATO",
      "TEMPORALE",
      "ARCOBALENO"
    ],
    friendlyLetters: "EEEEEEEEEEEEAAAAAAAAAAAIIIIIIIIIOOOOOOOOOONNNNNNNRRRRRRRLLLLLLTTTTTTSSSSSSCCCCCCDDDDDDMMMMPPPPBBBBGGGGVVZZ"
  },
  pt: {
    code: "pt",
    drawingPrompts: PT_DRAWING_PROMPTS,
    words: PT_GRID_WORDS,
    featured3x3: [
      "TERRA",
      "MONTE",
      "VENTO",
      "NOITE",
      "SONHO",
      "MUNDO",
      "TEMPO",
      "CAMPO",
      "PORTO",
      "BARCO",
      "PEDRA",
      "LIVRO",
      "TIGRE",
      "PRAIA",
      "FORTE",
      "NORTE"
    ],
    featured4x4: [
      "ESTRELA",
      "PLANETA",
      "CORACAO",
      "TESOURO",
      "DESTINO",
      "SEGREDO",
      "PALACIO",
      "CASTELO",
      "JANELA",
      "CADEIRA",
      "MADEIRA",
      "CAMINHO",
      "JARDIM",
      "FLORESTA",
      "MONTANHA",
      "DIAMANTE",
      "AVENTURA",
      "SAUDADE",
      "VERDADE",
      "AMIZADE"
    ],
    featured5x5: [
      "PRIMAVERA",
      "ESMERALDA",
      "HORIZONTE",
      "LABIRINTO",
      "FORTALEZA",
      "LIBERDADE",
      "ORQUESTRA",
      "CACHOEIRA",
      "ESTRELAS",
      "CHOCOLATE",
      "UNIVERSO",
      "CATEDRAL"
    ],
    friendlyLetters: "AAAAAAAAAAAAEEEEEEEEEEEEOOOOOOOOOIIIIIIISSSSSSSSRRRRRRRNNNNNNNDDDDDDTTTTTTMMMMMMLLLLLLCCCCCCPPPPBBBBGGGGVV"
  },
  tl: {
    code: "tl",
    drawingPrompts: TL_DRAWING_PROMPTS,
    words: TL_GRID_WORDS,
    featured3x3: [
      "BUHAY",
      "TUBIG",
      "BUWAN",
      "DAGAT",
      "ULING",
      "SULAT",
      "BIGAS",
      "GULAY",
      "ILONG",
      "DILAW",
      "KULAY",
      "SINAG",
      "BAGYO",
      "DAHON",
      "GINTO",
      "HIRAM"
    ],
    featured4x4: [
      "BUNDOK",
      "BULKAN",
      "SAGING",
      "MANGGA",
      "BANGKA",
      "GITARA",
      "BITUIN",
      "PAGONG",
      "PALAKA",
      "BINTANA",
      "PINTUAN",
      "KUSINA",
      "KALABAW",
      "KAIBIGAN",
      "PAMILYA",
      "DIWATA",
      "SIRENA",
      "TINAPAY",
      "KAMATIS",
      "SIBUYAS"
    ],
    featured5x5: [
      "BAHAGHARI",
      "KALABASA",
      "AMPALAYA",
      "PATINTERO",
      "SARANGGOLA",
      "SAMPAGUITA",
      "PARUPARO",
      "ALIMANGO",
      "BIBINGKA",
      "SINIGANG",
      "KASTILYO",
      "KAYAMANAN"
    ],
    friendlyLetters: "AAAAAAAAAAAAAAAAAAIIIIIIIIIIINNNNNNNNNNGGGGGGGGGLLLLLLLLTTTTTTTTSSSSSSSSKKKKKKKKBBBBBBBBPPPPPPPPMMMMMMMUUUUUUUOOOOOODDDDDDRRRRRRHHHHHHWWWWYY"
  }
};
function getMultiLangPack(code) {
  if (code === "en") return null;
  return MULTILANG_WORD_PACKS[code] ?? null;
}

// src/inkstream/shared/words.ts
var RAW_DEFAULT_WORDS = [
  // Animals & Creatures
  "elephant",
  "penguin",
  "giraffe",
  "octopus",
  "flamingo",
  "hedgehog",
  "kangaroo",
  "dolphin",
  "chameleon",
  "platypus",
  "squirrel",
  "butterfly",
  "jellyfish",
  "crocodile",
  "peacock",
  "panda",
  "lobster",
  "seahorse",
  "raccoon",
  "koala",
  "cheetah",
  "owl",
  "shark",
  "turtle",
  "hamster",
  "toucan",
  "narwhal",
  "beaver",
  "sloth",
  "walrus",
  "ladybug",
  "scorpion",
  "firefly",
  "goldfish",
  "parrot",
  "alpaca",
  "gorilla",
  "camel",
  "alligator",
  "antelope",
  "armadillo",
  "axolotl",
  "baboon",
  "badger",
  "barracuda",
  "bat",
  "bear",
  "bee",
  "beetle",
  "bison",
  "boar",
  "buffalo",
  "bull",
  "bumblebee",
  "capybara",
  "caribou",
  "cat",
  "caterpillar",
  "centipede",
  "chicken",
  "chimpanzee",
  "chinchilla",
  "chipmunk",
  "clam",
  "clownfish",
  "cobra",
  "cockatoo",
  "cockroach",
  "cougar",
  "cow",
  "coyote",
  "crab",
  "crane",
  "cricket",
  "crow",
  "deer",
  "dingo",
  "dog",
  "donkey",
  "dove",
  "dragonfly",
  "duck",
  "duckling",
  "eagle",
  "earthworm",
  "eel",
  "elk",
  "emu",
  "falcon",
  "ferret",
  "finch",
  "fox",
  "frog",
  "gazelle",
  "gecko",
  "gerbil",
  "goat",
  "goose",
  "gopher",
  "grasshopper",
  "grizzly bear",
  "groundhog",
  "guinea pig",
  "gull",
  "hare",
  "hawk",
  "heron",
  "hippo",
  "hornet",
  "horse",
  "hummingbird",
  "hyena",
  "iguana",
  "impala",
  "jackal",
  "jaguar",
  "kiwi",
  "komodo dragon",
  "lamb",
  "lemur",
  "leopard",
  "lion",
  "lizard",
  "llama",
  "lynx",
  "macaw",
  "magpie",
  "manatee",
  "mandrill",
  "manta ray",
  "meerkat",
  "millipede",
  "mink",
  "mole",
  "mongoose",
  "monkey",
  "moose",
  "mosquito",
  "moth",
  "mouse",
  "mule",
  "newt",
  "nightingale",
  "ocelot",
  "opossum",
  "orangutan",
  "orca",
  "ostrich",
  "otter",
  "ox",
  "oyster",
  "panther",
  "pelican",
  "pheasant",
  "pig",
  "pigeon",
  "piranha",
  "pony",
  "poodle",
  "porcupine",
  "possum",
  "puffin",
  "pug",
  "puma",
  "puppy",
  "python",
  "quail",
  "quokka",
  "rabbit",
  "ram",
  "rat",
  "rattlesnake",
  "raven",
  "reindeer",
  "rhino",
  "robin",
  "rooster",
  "salamander",
  "salmon",
  "sardine",
  "seagull",
  "seal",
  "sheep",
  "shrimp",
  "skunk",
  "snail",
  "snake",
  "sparrow",
  "spider",
  "squid",
  "starfish",
  "stingray",
  "stork",
  "swan",
  "swordfish",
  "tadpole",
  "tapir",
  "tarantula",
  "termite",
  "tiger",
  "toad",
  "tortoise",
  "trout",
  "tuna",
  "turkey",
  "viper",
  "vulture",
  "wallaby",
  "wasp",
  "weasel",
  "whale",
  "wolf",
  "wolverine",
  "wombat",
  "woodpecker",
  "worm",
  "yak",
  "zebra",
  "polar bear",
  "red panda",
  "sea turtle",
  "blue whale",
  "killer whale",
  "great white shark",
  "hammerhead shark",
  "bald eagle",
  "snowy owl",
  "flying squirrel",
  "praying mantis",
  "hermit crab",
  "king cobra",
  "snow leopard",
  "arctic fox",
  "golden retriever",
  "french bulldog",
  "sausage dog",
  "black cat",
  "alley cat",
  "alleyway cat",
  "guinea fowl",
  "sea lion",
  "sea otter",
  "sea urchin",
  "king penguin",
  "emperor penguin",
  "baby shark",
  "poison dart frog",
  "tree frog",
  "horned owl",
  "carrier pigeon",
  "vampire bat",
  "fruit bat",
  "electric eel",
  "angler fish",
  "flying fish",
  "puffer fish",
  "catfish",
  "saber tooth tiger",
  "woolly mammoth",
  "t rex",
  "stegosaurus",
  "triceratops",
  "pterodactyl",
  "brachiosaurus",
  "velociraptor",
  "dodo bird",
  "honey badger",
  "tasmanian devil",
  "mountain goat",
  "mountain lion",
  "wild boar",
  "baby elephant",
  "spotted hyena",
  "black panther",
  "giant squid",
  "blue jay",
  "rubber chicken",
  // Food, Drink & Kitchen
  "pizza",
  "avocado",
  "croissant",
  "pancake",
  "pineapple",
  "spaghetti",
  "cupcake",
  "hamburger",
  "watermelon",
  "sushi",
  "pretzel",
  "popcorn",
  "taco",
  "donut",
  "ice cream",
  "lemonade",
  "broccoli",
  "cheesecake",
  "hot dog",
  "waffle",
  "strawberry",
  "ramen",
  "sandwich",
  "burrito",
  "lollipop",
  "chocolate",
  "cinnamon roll",
  "fried egg",
  "mushroom",
  "coconut",
  "cherry",
  "banana split",
  "milkshake",
  "boba tea",
  "apple",
  "apricot",
  "artichoke",
  "asparagus",
  "bacon",
  "bagel",
  "baguette",
  "banana",
  "barbecue",
  "basil",
  "beans",
  "beef",
  "beetroot",
  "berry",
  "biscuit",
  "blackberry",
  "blueberry",
  "bread",
  "brisket",
  "brownie",
  "brussels sprout",
  "butter",
  "cabbage",
  "cake",
  "calzone",
  "candy",
  "cantaloupe",
  "caramel",
  "carrot",
  "cashew",
  "cauliflower",
  "caviar",
  "celery",
  "cereal",
  "cheese",
  "cheeseburger",
  "chili",
  "chips",
  "chive",
  "churro",
  "cider",
  "cinnamon",
  "clementine",
  "clove",
  "cocoa",
  "coffee",
  "coleslaw",
  "cookie",
  "corn",
  "cornbread",
  "couscous",
  "cracker",
  "cranberry",
  "cream",
  "crepe",
  "crisp",
  "crumpet",
  "cucumber",
  "curry",
  "custard",
  "date",
  "dumpling",
  "eclair",
  "egg",
  "eggplant",
  "enchilada",
  "espresso",
  "fajita",
  "falafel",
  "fig",
  "fish",
  "flan",
  "flatbread",
  "flour",
  "fondue",
  "fudge",
  "garlic",
  "gelato",
  "ginger",
  "gnocchi",
  "granola",
  "grape",
  "grapefruit",
  "gravy",
  "guacamole",
  "gum",
  "gummy bear",
  "ham",
  "hash brown",
  "hazelnut",
  "honey",
  "hotdog",
  "hummus",
  "icing",
  "jam",
  "jelly",
  "jellybean",
  "jerky",
  "kale",
  "kebab",
  "ketchup",
  "kiwi fruit",
  "lasagna",
  "latte",
  "leek",
  "lemon",
  "lentil",
  "lettuce",
  "licorice",
  "lime",
  "macaron",
  "macaroni",
  "mango",
  "maple syrup",
  "margarine",
  "marshmallow",
  "mayonnaise",
  "meatball",
  "meatloaf",
  "melon",
  "meringue",
  "milk",
  "mint",
  "mocha",
  "muffin",
  "mustard",
  "nacho",
  "noodle",
  "nutmeg",
  "oatmeal",
  "olive",
  "omelette",
  "onion",
  "orange",
  "oregano",
  "paella",
  "papaya",
  "paprika",
  "parmesan",
  "parsley",
  "pasta",
  "pastry",
  "peach",
  "peanut",
  "pear",
  "peas",
  "pecan",
  "pepper",
  "pepperoni",
  "pesto",
  "pickle",
  "pie",
  "pistachio",
  "pita",
  "plum",
  "pomegranate",
  "porridge",
  "potato",
  "prawn",
  "pudding",
  "pumpkin",
  "quiche",
  "radish",
  "raisin",
  "raspberry",
  "ravioli",
  "relish",
  "rhubarb",
  "ribs",
  "rice",
  "risotto",
  "roast",
  "salami",
  "salsa",
  "salt",
  "samosa",
  "sausage",
  "scone",
  "seaweed",
  "sesame",
  "sherbet",
  "smoothie",
  "soda",
  "sorbet",
  "soup",
  "sourdough",
  "soy sauce",
  "spinach",
  "sprinkles",
  "squash",
  "steak",
  "stew",
  "strudel",
  "stuffing",
  "sugar",
  "sundae",
  "syrup",
  "tangerine",
  "tart",
  "tea",
  "tempura",
  "thyme",
  "tiramisu",
  "toast",
  "toffee",
  "tofu",
  "tomato",
  "tortilla",
  "truffle",
  "turnip",
  "vanilla",
  "vinegar",
  "walnut",
  "wasabi",
  "yogurt",
  "zucchini",
  "fish and chips",
  "full english",
  "sausage roll",
  "garlic bread",
  "mac and cheese",
  "peanut butter",
  "cotton candy",
  "candy cane",
  "fortune cookie",
  "gingerbread man",
  "apple pie",
  "cherry pie",
  "pumpkin pie",
  "key lime pie",
  "grilled cheese",
  "french fries",
  "curly fries",
  "sweet potato",
  "onion rings",
  "spring roll",
  "egg roll",
  "bubble tea",
  "iced coffee",
  "iced tea",
  "hot chocolate",
  "root beer",
  "orange juice",
  "apple juice",
  "fruit punch",
  "energy drink",
  "birthday cake",
  "wedding cake",
  "chocolate cake",
  "carrot cake",
  "red velvet cake",
  "banana bread",
  "avocado toast",
  "french toast",
  "chicken nuggets",
  "chicken wings",
  "roast chicken",
  "mashed potatoes",
  "baked potato",
  "jacket potato",
  "potato chips",
  "tortilla chips",
  "corn on the cob",
  "baked beans",
  "beans on toast",
  "bacon and eggs",
  "scrambled eggs",
  "boiled egg",
  "deviled egg",
  "egg salad",
  "caesar salad",
  "fruit salad",
  "pasta salad",
  "tomato soup",
  "chicken soup",
  "noodle soup",
  "corn dog",
  "chili dog",
  "club sandwich",
  "cheese toastie",
  "ice cream cone",
  "ice cream bar",
  "ice pop",
  "snow cone",
  "caramel apple",
  "chocolate bar",
  "chocolate chip",
  "cookie dough",
  "smores",
  "trail mix",
  "cheese board",
  "pizza slice",
  "pizza box",
  "sushi roll",
  "rice ball",
  "dim sum",
  "pad thai",
  "fried rice",
  "butter chicken",
  "tikka masala",
  "naan bread",
  "yorkshire pudding",
  "cornish pasty",
  "scotch egg",
  "mince pie",
  "hot cross bun",
  "jam donut",
  "glazed donut",
  "glazed ham",
  "sunday roast",
  "steak and kidney",
  "whipped cream",
  "sour cream",
  "cream cheese",
  "blue cheese",
  "string cheese",
  "mozzarella stick",
  "pretzel bites",
  "pigs in blankets",
  "tater tots",
  "fish fingers",
  "fish stick",
  "lobster roll",
  "crab cake",
  "clam chowder",
  "beef jerky",
  "candy floss",
  "toffee apple",
  "sugar cube",
  "tea cup",
  "tea pot",
  "coffee bean",
  "coffee cup",
  // Everyday Objects & Home
  "umbrella",
  "telescope",
  "backpack",
  "headphones",
  "bicycle",
  "hourglass",
  "compass",
  "skateboard",
  "lantern",
  "typewriter",
  "microscope",
  "toothbrush",
  "sunglasses",
  "keyboard",
  "guitar",
  "violin",
  "camera",
  "balloon",
  "suitcase",
  "scissors",
  "magnifying glass",
  "alarm clock",
  "flashlight",
  "teapot",
  "trophy",
  "keyhole",
  "shopping cart",
  "paper airplane",
  "snow globe",
  "wind chime",
  "paint palette",
  "traffic light",
  "chessboard",
  "anchor",
  "boomerang",
  "binoculars",
  "lawnmower",
  "washing machine",
  "microwave",
  "toaster",
  "chandelier",
  "hammock",
  "wheelbarrow",
  "air conditioner",
  "alarm bell",
  "armchair",
  "ashtray",
  "axe",
  "baby bottle",
  "baby crib",
  "band aid",
  "barbell",
  "barrel",
  "basket",
  "bathtub",
  "battery",
  "bed",
  "bell",
  "bench",
  "blanket",
  "blender",
  "blinds",
  "book",
  "bookcase",
  "bookmark",
  "bookshelf",
  "bottle",
  "bottle opener",
  "bowl",
  "box",
  "briefcase",
  "broom",
  "brush",
  "bucket",
  "bulb",
  "button",
  "cabinet",
  "cage",
  "calendar",
  "can opener",
  "candle",
  "candlestick",
  "cane",
  "cardboard box",
  "carpet",
  "cart",
  "chair",
  "chalk",
  "chest",
  "chimney",
  "chopsticks",
  "clipboard",
  "clock",
  "closet",
  "clothesline",
  "clothespin",
  "coaster",
  "coat hanger",
  "coffee maker",
  "coffee pot",
  "coin",
  "colander",
  "comb",
  "cork",
  "corkscrew",
  "couch",
  "cradle",
  "crayon",
  "credit card",
  "crowbar",
  "cup",
  "curtain",
  "cushion",
  "dart",
  "desk",
  "diary",
  "dish",
  "dishwasher",
  "door",
  "doorbell",
  "doorknob",
  "doormat",
  "drawer",
  "drill",
  "drum",
  "dryer",
  "dumpster",
  "dustpan",
  "envelope",
  "eraser",
  "fan",
  "faucet",
  "feather",
  "fence",
  "file cabinet",
  "fireplace",
  "firewood",
  "flag",
  "flask",
  "flower pot",
  "flute",
  "folder",
  "fork",
  "fountain",
  "frame",
  "freezer",
  "fridge",
  "funnel",
  "furnace",
  "garbage can",
  "garden hose",
  "gate",
  "gift",
  "gift box",
  "glass",
  "glasses",
  "globe",
  "glue",
  "goblet",
  "grater",
  "grill",
  "hairbrush",
  "hairdryer",
  "hammer",
  "handbag",
  "handcuffs",
  "hanger",
  "heater",
  "helmet",
  "hinge",
  "hook",
  "hose",
  "hot tub",
  "ice cube",
  "ice tray",
  "incense",
  "ink",
  "iron",
  "ironing board",
  "jar",
  "jug",
  "juicer",
  "kettle",
  "key",
  "knife",
  "knob",
  "ladder",
  "ladle",
  "lamp",
  "lampshade",
  "laundry basket",
  "leash",
  "lens",
  "letter",
  "level",
  "lever",
  "lid",
  "light bulb",
  "lighter",
  "lock",
  "locket",
  "luggage",
  "magnet",
  "mailbox",
  "mallet",
  "map",
  "marker",
  "match",
  "matchbox",
  "mattress",
  "medal",
  "megaphone",
  "mirror",
  "mixer",
  "mop",
  "mortar",
  "mousetrap",
  "mug",
  "nail",
  "nail clippers",
  "nail file",
  "napkin",
  "needle",
  "net",
  "newspaper",
  "notebook",
  "notepad",
  "oar",
  "oven",
  "oven mitt",
  "package",
  "paddle",
  "padlock",
  "pail",
  "paint",
  "paint can",
  "paintbrush",
  "painting",
  "pan",
  "paper",
  "paper towel",
  "paperclip",
  "parcel",
  "passport",
  "peeler",
  "pen",
  "pencil",
  "pencil case",
  "pendulum",
  "perfume",
  "phone",
  "photo",
  "photo album",
  "piano",
  "pickaxe",
  "picnic basket",
  "picture frame",
  "pillow",
  "pillowcase",
  "pin",
  "pincushion",
  "pipe",
  "pitcher",
  "pitchfork",
  "plate",
  "pliers",
  "plug",
  "plunger",
  "pocket",
  "poker",
  "pole",
  "postage stamp",
  "postcard",
  "poster",
  "pot",
  "pouch",
  "power strip",
  "present",
  "printer",
  "prize",
  "pulley",
  "pump",
  "purse",
  "quilt",
  "radiator",
  "radio",
  "rag",
  "rake",
  "razor",
  "receipt",
  "remote control",
  "ribbon",
  "ring",
  "rocking chair",
  "rod",
  "roller",
  "rope",
  "rubber band",
  "rug",
  "ruler",
  "sack",
  "safe",
  "safety pin",
  "salt shaker",
  "sandpaper",
  "saucepan",
  "saucer",
  "saw",
  "scale",
  "scales",
  "scoop",
  "scraper",
  "screw",
  "screwdriver",
  "scroll",
  "seat",
  "shampoo",
  "sharpener",
  "shears",
  "sheet",
  "shelf",
  "shovel",
  "shower",
  "shower head",
  "shutter",
  "sieve",
  "sign",
  "sink",
  "skillet",
  "sleeping bag",
  "sledgehammer",
  "slide",
  "slingshot",
  "soap",
  "soap dish",
  "socket",
  "sofa",
  "spade",
  "spatula",
  "speaker",
  "sponge",
  "spool",
  "spoon",
  "spray bottle",
  "spring",
  "sprinkler",
  "squeegee",
  "stamp",
  "staple",
  "stapler",
  "statue",
  "steamer",
  "step ladder",
  "sticky note",
  "stool",
  "stopwatch",
  "stove",
  "strainer",
  "straw",
  "string",
  "stroller",
  "sundial",
  "swab",
  "swing",
  "switch",
  "syringe",
  "table",
  "tablecloth",
  "tack",
  "tag",
  "tape",
  "tape measure",
  "target",
  "tarp",
  "tea bag",
  "teddy bear",
  "telephone",
  "television",
  "tent",
  "thermos",
  "thermostat",
  "thimble",
  "thread",
  "ticket",
  "tile",
  "timer",
  "tin can",
  "tissue",
  "tissue box",
  "toilet",
  "toilet paper",
  "tongs",
  "toolbox",
  "toothpaste",
  "toothpick",
  "torch",
  "towel",
  "towel rack",
  "toy",
  "toy box",
  "trash bag",
  "trash can",
  "tray",
  "treadmill",
  "tripod",
  "trowel",
  "trunk",
  "tub",
  "tube",
  "tweezers",
  "twine",
  "vacuum",
  "vase",
  "vent",
  "vise",
  "wagon",
  "wallet",
  "wardrobe",
  "washer",
  "watch",
  "water bottle",
  "watering can",
  "wax",
  "wheel",
  "whip",
  "whisk",
  "whistle",
  "wick",
  "window",
  "wire",
  "wok",
  "wooden spoon",
  "wrench",
  "yarn",
  "zipper",
  "rubber duck",
  "bean bag",
  "bunk bed",
  "water bed",
  "grandfather clock",
  "cuckoo clock",
  "wall clock",
  "disco ball",
  "lava lamp",
  "desk lamp",
  "street lamp",
  "floor lamp",
  "piggy bank",
  "snow shovel",
  "sewing machine",
  "vending machine",
  "claw machine",
  "coffee machine",
  "cash register",
  "shopping basket",
  "frying pan",
  "rolling pin",
  "cutting board",
  "chopping board",
  "cheese grater",
  "fire extinguisher",
  "smoke alarm",
  "first aid kit",
  "swiss army knife",
  "keychain",
  "bubble wrap",
  "duct tape",
  "masking tape",
  "gift wrap",
  "wrapping paper",
  "birthday card",
  "greeting card",
  "magic eight ball",
  "stress ball",
  "snow brush",
  "lint roller",
  "shoe horn",
  "shoe polish",
  "bath bomb",
  "bubble bath",
  "loofah",
  "bath mat",
  "shower curtain",
  "medicine cabinet",
  "jewelry box",
  "music box",
  "lunch box",
  "pencil box",
  "bread box",
  "litter box",
  "sand box",
  "suggestion box",
  "ballot box",
  "boom box",
  "bird cage",
  "hamster wheel",
  "dog bowl",
  "cat tree",
  "scratching post",
  "pet bed",
  "baby monitor",
  "high chair",
  "car seat",
  "rocking horse",
  "jack in the box",
  "russian doll",
  "action figure",
  "bobblehead",
  "fidget spinner",
  "slinky",
  "yo yo",
  "hula hoop",
  "jump rope",
  "pogo stick",
  "water gun",
  "nerf gun",
  "bubble wand",
  "pinwheel",
  "kaleidoscope",
  "etch a sketch",
  "glow stick",
  "sparkler",
  "party popper",
  "confetti cannon",
  "pinata",
  "dream catcher",
  "wind sock",
  "weather vane",
  "bird feeder",
  "bird bath",
  "garden gnome",
  "lawn chair",
  "beach chair",
  "beach umbrella",
  "beach towel",
  "picnic blanket",
  "cooler box",
  "ice pack",
  "sleeping mask",
  "ear plugs",
  "neck pillow",
  "travel mug",
  "water jug",
  "wine glass",
  "champagne flute",
  "beer mug",
  "shot glass",
  "cocktail shaker",
  "ice bucket",
  "nutcracker",
  "garlic press",
  "pizza cutter",
  "ice cream scoop",
  "cake stand",
  "cookie jar",
  "cookie cutter",
  "muffin tin",
  "baking sheet",
  "mixing bowl",
  "measuring cup",
  "kitchen timer",
  "spice rack",
  "knife block",
  "dish rack",
  "sponge holder",
  "soap dispenser",
  "hand sanitizer",
  "wet wipes",
  "cotton swab",
  "dental floss",
  "mouthwash",
  "electric toothbrush",
  "shaving cream",
  "electric razor",
  "curling iron",
  "hair straightener",
  "hair clip",
  "hair tie",
  "bobby pin",
  "shower cap",
  // Clothing, Fashion & Accessories
  "apron",
  "bandana",
  "beanie",
  "belt",
  "beret",
  "bikini",
  "blazer",
  "blouse",
  "bonnet",
  "boot",
  "bow",
  "bow tie",
  "bracelet",
  "braid",
  "brooch",
  "buckle",
  "cap",
  "cape",
  "cardigan",
  "cloak",
  "clog",
  "coat",
  "collar",
  "corset",
  "costume",
  "crown",
  "cufflink",
  "diaper",
  "dress",
  "earmuffs",
  "earring",
  "eyepatch",
  "fedora",
  "fez",
  "flip flops",
  "fur coat",
  "glasses",
  "glove",
  "goggles",
  "gown",
  "hat",
  "headband",
  "headscarf",
  "heel",
  "hoodie",
  "jacket",
  "jeans",
  "jersey",
  "jumpsuit",
  "kilt",
  "kimono",
  "lab coat",
  "lace",
  "leggings",
  "leotard",
  "loafer",
  "mask",
  "mitten",
  "moccasin",
  "monocle",
  "necklace",
  "necktie",
  "nightgown",
  "overalls",
  "pajamas",
  "pants",
  "parka",
  "pendant",
  "poncho",
  "raincoat",
  "robe",
  "romper",
  "sandal",
  "sari",
  "scarf",
  "shawl",
  "shirt",
  "shoe",
  "shoelace",
  "shorts",
  "skirt",
  "slipper",
  "sneaker",
  "sock",
  "sombrero",
  "suit",
  "suspenders",
  "sweater",
  "sweatshirt",
  "swimsuit",
  "t shirt",
  "tiara",
  "tie",
  "tights",
  "toga",
  "top hat",
  "tracksuit",
  "trench coat",
  "trousers",
  "turban",
  "tutu",
  "tuxedo",
  "uniform",
  "veil",
  "vest",
  "visor",
  "waistcoat",
  "watch",
  "wetsuit",
  "wig",
  "cowboy hat",
  "cowboy boots",
  "sun hat",
  "party hat",
  "santa hat",
  "chef hat",
  "witch hat",
  "wizard hat",
  "pirate hat",
  "hard hat",
  "baseball cap",
  "graduation cap",
  "winter coat",
  "rain boots",
  "snow boots",
  "hiking boots",
  "combat boots",
  "high heels",
  "platform shoes",
  "ballet shoes",
  "clown shoes",
  "boxing gloves",
  "oven gloves",
  "rubber gloves",
  "gardening gloves",
  "winter gloves",
  "wedding dress",
  "prom dress",
  "life jacket",
  "bulletproof vest",
  "safety vest",
  "snorkel mask",
  "ski mask",
  "gas mask",
  "sleep mask",
  "crown jewels",
  "pocket watch",
  "diamond ring",
  "wedding ring",
  "friendship bracelet",
  "charm bracelet",
  "dog tag",
  "name tag",
  "fanny pack",
  "tote bag",
  "duffel bag",
  "messenger bag",
  "clutch bag",
  "garment bag",
  "bowtie",
  "sweatband",
  "wristband",
  "ankle bracelet",
  "nose ring",
  "belly ring",
  "leather jacket",
  "denim jacket",
  "bomber jacket",
  "puffer jacket",
  "varsity jacket",
  "hawaiian shirt",
  "polo shirt",
  "flannel shirt",
  "ugly sweater",
  "christmas jumper",
  // Nature, Weather & Space
  "volcano",
  "rainbow",
  "waterfall",
  "cactus",
  "tornado",
  "glacier",
  "lightning",
  "aurora",
  "campfire",
  "lighthouse",
  "mountain",
  "palm tree",
  "sunflower",
  "eclipse",
  "avalanche",
  "coral reef",
  "island",
  "snowflake",
  "meteor",
  "bonsai",
  "pinecone",
  "mushroom cloud",
  "crescent moon",
  "shooting star",
  "sandcastle",
  "geyser",
  "acorn",
  "algae",
  "aloe",
  "amber",
  "anemone",
  "asteroid",
  "atmosphere",
  "autumn",
  "bamboo",
  "bark",
  "bay",
  "beach",
  "blizzard",
  "blossom",
  "boulder",
  "branch",
  "breeze",
  "brook",
  "bush",
  "buttercup",
  "canyon",
  "cave",
  "cavern",
  "cedar",
  "cliff",
  "cloud",
  "clover",
  "coast",
  "comet",
  "constellation",
  "continent",
  "coral",
  "crater",
  "creek",
  "crystal",
  "cyclone",
  "daffodil",
  "daisy",
  "dandelion",
  "dawn",
  "delta",
  "desert",
  "dew",
  "diamond",
  "dirt",
  "drought",
  "dune",
  "dusk",
  "dust",
  "earth",
  "earthquake",
  "emerald",
  "equator",
  "erosion",
  "eruption",
  "estuary",
  "evergreen",
  "fern",
  "field",
  "fire",
  "fjord",
  "flame",
  "flood",
  "flora",
  "flower",
  "fog",
  "foliage",
  "forest",
  "fossil",
  "frost",
  "galaxy",
  "garden",
  "gem",
  "gemstone",
  "gold",
  "gorge",
  "grass",
  "gravel",
  "gravity",
  "grotto",
  "grove",
  "gulf",
  "hail",
  "hailstone",
  "harvest",
  "hay",
  "haze",
  "heat",
  "hedge",
  "herb",
  "hibiscus",
  "hill",
  "horizon",
  "hurricane",
  "ice",
  "iceberg",
  "icicle",
  "iris",
  "ivy",
  "jade",
  "jasmine",
  "jungle",
  "jupiter",
  "kelp",
  "lagoon",
  "lake",
  "landslide",
  "lava",
  "lavender",
  "lawn",
  "leaf",
  "lichen",
  "lily",
  "lily pad",
  "log",
  "lotus",
  "magma",
  "magnolia",
  "maple",
  "marigold",
  "mars",
  "marsh",
  "meadow",
  "mercury",
  "mesa",
  "meteorite",
  "mineral",
  "mist",
  "monsoon",
  "moon",
  "moss",
  "mud",
  "nebula",
  "neptune",
  "nest",
  "oak",
  "oasis",
  "ocean",
  "opal",
  "orbit",
  "orchard",
  "orchid",
  "ore",
  "ozone",
  "palm",
  "pansy",
  "pasture",
  "peak",
  "pearl",
  "pebble",
  "peninsula",
  "petal",
  "pine",
  "planet",
  "plant",
  "plateau",
  "pluto",
  "pollen",
  "pond",
  "poplar",
  "poppy",
  "prairie",
  "puddle",
  "quartz",
  "quicksand",
  "rain",
  "raindrop",
  "rainforest",
  "rapids",
  "ravine",
  "reed",
  "reef",
  "ridge",
  "river",
  "riverbank",
  "rock",
  "root",
  "rose",
  "ruby",
  "sand",
  "sandbar",
  "sap",
  "sapling",
  "sapphire",
  "saturn",
  "savanna",
  "sea",
  "seashell",
  "season",
  "seed",
  "sequoia",
  "shade",
  "shadow",
  "shell",
  "shore",
  "shrub",
  "silt",
  "silver",
  "sky",
  "sleet",
  "slope",
  "smog",
  "smoke",
  "snow",
  "snowball",
  "snowdrift",
  "soil",
  "solar",
  "spark",
  "spring",
  "spruce",
  "stalactite",
  "stalagmite",
  "stalk",
  "star",
  "starlight",
  "steam",
  "stem",
  "stone",
  "storm",
  "stream",
  "stump",
  "summit",
  "sun",
  "sunbeam",
  "sunlight",
  "sunrise",
  "sunset",
  "sunshine",
  "supernova",
  "swamp",
  "thorn",
  "thunder",
  "thunderbolt",
  "thunderstorm",
  "tide",
  "timber",
  "topaz",
  "tree",
  "trench",
  "tropics",
  "trunk",
  "tsunami",
  "tulip",
  "tumbleweed",
  "tundra",
  "twig",
  "twilight",
  "typhoon",
  "universe",
  "uranus",
  "valley",
  "vapor",
  "venus",
  "vine",
  "violet",
  "wave",
  "weather",
  "weed",
  "wetland",
  "whirlpool",
  "whirlwind",
  "wildfire",
  "wildflower",
  "willow",
  "wind",
  "winter",
  "wood",
  "woods",
  "northern lights",
  "southern lights",
  "black hole",
  "milky way",
  "solar system",
  "solar eclipse",
  "lunar eclipse",
  "full moon",
  "half moon",
  "new moon",
  "blood moon",
  "falling star",
  "falling leaf",
  "cherry blossom",
  "venus flytrap",
  "four leaf clover",
  "spider web",
  "bird nest",
  "beehive",
  "hornet nest",
  "anthill",
  "molehill",
  "tidal wave",
  "rogue wave",
  "heat wave",
  "cold front",
  "dust devil",
  "dust storm",
  "sand storm",
  "acid rain",
  "rain cloud",
  "storm cloud",
  "thunder cloud",
  "double rainbow",
  "desert oasis",
  "desert island",
  "tropical island",
  "bamboo forest",
  "pine forest",
  "weeping willow",
  "oak tree",
  "maple leaf",
  "christmas tree",
  "apple tree",
  "family tree",
  "tree stump",
  "tree trunk",
  "tree branch",
  "fallen log",
  "hot spring",
  "salt flat",
  "grand canyon",
  "mount everest",
  "north pole",
  "south pole",
  "ring of fire",
  "ice cap",
  "ice sheet",
  "frozen lake",
  "mountain range",
  "mountain peak",
  "volcanic ash",
  "lava flow",
  "ocean floor",
  "deep sea",
  "coral island",
  "sand dune",
  "mud puddle",
  "morning dew",
  "spider silk",
  "pine needle",
  "rose bush",
  "rose petal",
  "flower bed",
  "flower crown",
  "bouquet",
  "wreath",
  "ivy wall",
  "hedge maze",
  // Places, Landmarks & Architecture
  "castle",
  "pyramid",
  "igloo",
  "treehouse",
  "ferris wheel",
  "skyscraper",
  "windmill",
  "bridge",
  "library",
  "aquarium",
  "greenhouse",
  "bakery",
  "space station",
  "roller coaster",
  "cabin",
  "pagoda",
  "amphitheater",
  "observatory",
  "subway",
  "train station",
  "airport",
  "alley",
  "altar",
  "apartment",
  "arcade",
  "arch",
  "arena",
  "attic",
  "auditorium",
  "balcony",
  "bank",
  "bar",
  "barn",
  "barracks",
  "basement",
  "bathroom",
  "bazaar",
  "bedroom",
  "belfry",
  "bistro",
  "boardwalk",
  "boathouse",
  "bookstore",
  "booth",
  "boutique",
  "brewery",
  "bunker",
  "bungalow",
  "butcher",
  "cafe",
  "cafeteria",
  "camp",
  "campground",
  "campsite",
  "canal",
  "canteen",
  "capitol",
  "caravan",
  "carnival",
  "carousel",
  "cathedral",
  "cellar",
  "cemetery",
  "chapel",
  "chateau",
  "cinema",
  "circus",
  "citadel",
  "city",
  "classroom",
  "clinic",
  "club",
  "clubhouse",
  "coliseum",
  "college",
  "colosseum",
  "column",
  "compound",
  "condo",
  "conservatory",
  "cottage",
  "court",
  "courthouse",
  "courtyard",
  "crater",
  "crosswalk",
  "crypt",
  "culvert",
  "dam",
  "deck",
  "deli",
  "den",
  "depot",
  "diner",
  "disco",
  "dock",
  "dome",
  "dorm",
  "downtown",
  "drawbridge",
  "driveway",
  "dungeon",
  "elevator",
  "embassy",
  "escalator",
  "estate",
  "factory",
  "fair",
  "fairground",
  "farm",
  "farmhouse",
  "favela",
  "foyer",
  "freeway",
  "gallery",
  "garage",
  "garden",
  "gazebo",
  "ghetto",
  "grave",
  "graveyard",
  "grocery",
  "gym",
  "gymnasium",
  "hall",
  "hallway",
  "hamlet",
  "hangar",
  "harbor",
  "headquarters",
  "helipad",
  "hideout",
  "highway",
  "hospital",
  "hostel",
  "hotel",
  "house",
  "houseboat",
  "hut",
  "inn",
  "intersection",
  "jail",
  "jetty",
  "junkyard",
  "kennel",
  "kiosk",
  "kitchen",
  "lab",
  "laboratory",
  "labyrinth",
  "lair",
  "landing",
  "landmark",
  "lane",
  "laundromat",
  "lobby",
  "lodge",
  "loft",
  "lounge",
  "mall",
  "manor",
  "mansion",
  "marina",
  "market",
  "marketplace",
  "mausoleum",
  "maze",
  "metropolis",
  "mill",
  "mine",
  "minaret",
  "moat",
  "monastery",
  "monument",
  "mosque",
  "motel",
  "museum",
  "neighborhood",
  "nightclub",
  "nursery",
  "obelisk",
  "office",
  "opera house",
  "orphanage",
  "outpost",
  "overpass",
  "palace",
  "pantry",
  "park",
  "parking lot",
  "parlor",
  "patio",
  "pavilion",
  "penthouse",
  "pharmacy",
  "pier",
  "pillar",
  "pizzeria",
  "planetarium",
  "plantation",
  "plaza",
  "playground",
  "porch",
  "port",
  "prison",
  "pub",
  "pyramid",
  "quarry",
  "racetrack",
  "ranch",
  "resort",
  "restaurant",
  "rink",
  "road",
  "roof",
  "rooftop",
  "room",
  "ruins",
  "runway",
  "saloon",
  "salon",
  "sanctuary",
  "sauna",
  "sawmill",
  "school",
  "seaport",
  "sewer",
  "shack",
  "shed",
  "shelter",
  "shipyard",
  "shop",
  "shrine",
  "sidewalk",
  "silo",
  "spa",
  "spire",
  "stable",
  "stadium",
  "stage",
  "staircase",
  "stairs",
  "stall",
  "station",
  "steeple",
  "store",
  "storefront",
  "street",
  "studio",
  "suburb",
  "supermarket",
  "synagogue",
  "tavern",
  "temple",
  "tenement",
  "tent",
  "terminal",
  "terrace",
  "theater",
  "throne room",
  "tomb",
  "tower",
  "town",
  "townhouse",
  "track",
  "trail",
  "tunnel",
  "turret",
  "underpass",
  "university",
  "vault",
  "veranda",
  "viaduct",
  "villa",
  "village",
  "vineyard",
  "warehouse",
  "waterpark",
  "wharf",
  "winery",
  "workshop",
  "yard",
  "yurt",
  "zoo",
  "eiffel tower",
  "statue of liberty",
  "big ben",
  "tower bridge",
  "london eye",
  "stonehenge",
  "great wall",
  "leaning tower",
  "taj mahal",
  "golden gate bridge",
  "mount rushmore",
  "hollywood sign",
  "sydney opera house",
  "white house",
  "buckingham palace",
  "empire state building",
  "burj khalifa",
  "niagara falls",
  "haunted house",
  "gingerbread house",
  "dog house",
  "bird house",
  "doll house",
  "glass house",
  "beach house",
  "log cabin",
  "mobile home",
  "tiny house",
  "penthouse suite",
  "gas station",
  "petrol station",
  "police station",
  "fire station",
  "bus station",
  "bus stop",
  "post office",
  "coffee shop",
  "tea shop",
  "pet shop",
  "toy store",
  "candy store",
  "shoe store",
  "flower shop",
  "barber shop",
  "thrift store",
  "corner shop",
  "movie theater",
  "drive in",
  "bowling alley",
  "skating rink",
  "ice rink",
  "water park",
  "amusement park",
  "theme park",
  "skate park",
  "dog park",
  "national park",
  "safari park",
  "botanical garden",
  "ski resort",
  "ski slope",
  "ski lift",
  "swimming pool",
  "wave pool",
  "diving board",
  "splash pad",
  "clock tower",
  "bell tower",
  "water tower",
  "watch tower",
  "control tower",
  "radio tower",
  "castle gate",
  "castle wall",
  "secret passage",
  "trap door",
  "escape hatch",
  "attic window",
  "stained glass",
  "revolving door",
  "sliding door",
  "front porch",
  "back yard",
  "fire escape",
  "rooftop garden",
  "food court",
  "waiting room",
  "living room",
  "dining room",
  "locker room",
  "dressing room",
  "emergency room",
  "break room",
  "control room",
  "boiler room",
  "panic room",
  "court room",
  "ball room",
  "art museum",
  "wax museum",
  "science center",
  // Vehicles, Transport & Travel
  "submarine",
  "helicopter",
  "hot air balloon",
  "rocket",
  "pirate ship",
  "sailboat",
  "tractor",
  "bulldozer",
  "ambulance",
  "fire truck",
  "spaceship",
  "scooter",
  "kayak",
  "parachute",
  "cable car",
  "monster truck",
  "unicycle",
  "gondola",
  "jet ski",
  "airplane",
  "airship",
  "atv",
  "barge",
  "bike",
  "biplane",
  "blimp",
  "boat",
  "bobsled",
  "buggy",
  "bus",
  "cab",
  "canoe",
  "car",
  "caravan",
  "cargo ship",
  "carriage",
  "cart",
  "catamaran",
  "chariot",
  "chopper",
  "coach",
  "concorde",
  "convertible",
  "coupe",
  "crane",
  "cruiser",
  "cycle",
  "dinghy",
  "dirigible",
  "digger",
  "dogsled",
  "drone",
  "excavator",
  "ferry",
  "fighter",
  "flatbed",
  "forklift",
  "freighter",
  "frigate",
  "galleon",
  "glider",
  "go kart",
  "hang glider",
  "hatchback",
  "hearse",
  "hoverboard",
  "hovercraft",
  "humvee",
  "hydroplane",
  "jeep",
  "jet",
  "jetpack",
  "jumbo jet",
  "kart",
  "lifeboat",
  "liferaft",
  "limo",
  "limousine",
  "locomotive",
  "longboard",
  "lorry",
  "minibus",
  "minivan",
  "moped",
  "motorboat",
  "motorcycle",
  "motorhome",
  "pickup",
  "plane",
  "pontoon",
  "pram",
  "propeller",
  "quad bike",
  "raft",
  "rickshaw",
  "roadster",
  "rowboat",
  "rv",
  "schooner",
  "seaplane",
  "sedan",
  "segway",
  "semi truck",
  "ship",
  "shuttle",
  "sidecar",
  "ski",
  "skiff",
  "sled",
  "sledge",
  "sleigh",
  "snowboard",
  "snowmobile",
  "snowplow",
  "speedboat",
  "stagecoach",
  "steamboat",
  "steamroller",
  "streetcar",
  "stroller",
  "submersible",
  "suv",
  "tank",
  "tanker",
  "taxi",
  "toboggan",
  "train",
  "tram",
  "trawler",
  "tricycle",
  "trolley",
  "truck",
  "tugboat",
  "tuk tuk",
  "van",
  "vespa",
  "wagon",
  "warship",
  "wheelchair",
  "yacht",
  "zeppelin",
  "double decker bus",
  "school bus",
  "tour bus",
  "party bus",
  "ice cream truck",
  "ice cream van",
  "food truck",
  "dump truck",
  "tow truck",
  "garbage truck",
  "delivery van",
  "moving truck",
  "armored truck",
  "mail truck",
  "police car",
  "race car",
  "sports car",
  "bumper car",
  "clown car",
  "flying car",
  "electric car",
  "golf cart",
  "shopping trolley",
  "magic carpet",
  "covered wagon",
  "horse carriage",
  "cruise ship",
  "fishing boat",
  "banana boat",
  "glass bottom boat",
  "viking ship",
  "ghost ship",
  "aircraft carrier",
  "fighter jet",
  "stealth bomber",
  "private jet",
  "space shuttle",
  "lunar lander",
  "mars rover",
  "escape pod",
  "steam train",
  "bullet train",
  "freight train",
  "roller skates",
  "inline skates",
  "ice skates",
  "electric scooter",
  "kick scooter",
  "mobility scooter",
  "dirt bike",
  "mountain bike",
  "tandem bike",
  "bmx bike",
  "cement mixer",
  "combine harvester",
  "cherry picker",
  "street sweeper",
  "zamboni",
  "cable lift",
  "chair lift",
  "ferry boat",
  // Fantasy, Sci-Fi, Myth & Spooky
  "dragon",
  "unicorn",
  "astronaut",
  "wizard",
  "mermaid",
  "robot",
  "vampire",
  "ninja",
  "pirate",
  "superhero",
  "detective",
  "scarecrow",
  "snowman",
  "alien",
  "phoenix",
  "knight",
  "yeti",
  "centaur",
  "genie",
  "ghost",
  "treasure chest",
  "magic wand",
  "crystal ball",
  "time machine",
  "ufo",
  "portal",
  "crown",
  "sword",
  "shield",
  "alchemy",
  "amulet",
  "android",
  "angel",
  "antidote",
  "armor",
  "banshee",
  "basilisk",
  "battleaxe",
  "beast",
  "bigfoot",
  "broomstick",
  "cauldron",
  "cerberus",
  "chalice",
  "chimera",
  "clone",
  "coffin",
  "coven",
  "crossbow",
  "cryptid",
  "curse",
  "cyborg",
  "cyclops",
  "dagger",
  "demon",
  "devil",
  "dinosaur",
  "djinn",
  "dwarf",
  "elixir",
  "elf",
  "enchantment",
  "excalibur",
  "fairy",
  "fang",
  "forcefield",
  "frankenstein",
  "gargoyle",
  "ghoul",
  "giant",
  "gnome",
  "goblin",
  "golem",
  "gorgon",
  "gremlin",
  "griffin",
  "grimoire",
  "halfling",
  "harpy",
  "haunting",
  "hex",
  "hippogriff",
  "hobbit",
  "hologram",
  "hydra",
  "imp",
  "invisibility",
  "jedi",
  "jinn",
  "kaiju",
  "kelpie",
  "kobold",
  "kraken",
  "lance",
  "laser",
  "leprechaun",
  "leviathan",
  "lich",
  "lightsaber",
  "mace",
  "magic",
  "mage",
  "manticore",
  "medusa",
  "merman",
  "mimic",
  "minotaur",
  "monster",
  "mothman",
  "mummy",
  "mutant",
  "necromancer",
  "nymph",
  "ogre",
  "oracle",
  "orc",
  "paladin",
  "pegasus",
  "pentagram",
  "phantom",
  "pixie",
  "poltergeist",
  "potion",
  "prophecy",
  "psychic",
  "reaper",
  "relic",
  "rune",
  "sasquatch",
  "satyr",
  "scepter",
  "scroll",
  "scythe",
  "serpent",
  "shaman",
  "shapeshifter",
  "siren",
  "skeleton",
  "skull",
  "slime",
  "sorcerer",
  "sorceress",
  "specter",
  "spell",
  "sphinx",
  "spirit",
  "sprite",
  "staff",
  "starship",
  "supervillain",
  "talisman",
  "teleport",
  "titan",
  "tombstone",
  "treant",
  "trident",
  "troll",
  "valkyrie",
  "voodoo",
  "warlock",
  "warp",
  "werewolf",
  "wight",
  "witch",
  "wraith",
  "wyvern",
  "zombie",
  "loch ness monster",
  "grim reaper",
  "headless horseman",
  "tooth fairy",
  "easter bunny",
  "santa claus",
  "boogeyman",
  "mad scientist",
  "evil queen",
  "dark knight",
  "black knight",
  "white knight",
  "ice dragon",
  "fire dragon",
  "sea monster",
  "swamp monster",
  "cookie monster",
  "fairy godmother",
  "wicked witch",
  "witch doctor",
  "vampire hunter",
  "ghost hunter",
  "alien abduction",
  "flying saucer",
  "crop circle",
  "ray gun",
  "laser beam",
  "laser sword",
  "force field",
  "time travel",
  "black magic",
  "voodoo doll",
  "spell book",
  "potion bottle",
  "magic lamp",
  "magic mirror",
  "magic beans",
  "magic potion",
  "magic ring",
  "cursed treasure",
  "treasure map",
  "golden fleece",
  "fountain of youth",
  "philosopher stone",
  "trojan horse",
  "pandora box",
  "thor hammer",
  "iron throne",
  "death star",
  "space marine",
  "giant robot",
  "killer robot",
  "mech suit",
  "jet pack",
  "hover car",
  "warp drive",
  "wormhole",
  "parallel universe",
  "haunted mirror",
  "haunted doll",
  "jack o lantern",
  "candy corn",
  "cobweb",
  "grave stone",
  "full moon night",
  "crystal skull",
  "dragon egg",
  "phoenix feather",
  "unicorn horn",
  "mermaid tail",
  "pirate flag",
  "pirate hook",
  "pirate parrot",
  "wooden leg",
  "eye patch",
  // People, Jobs & Characters
  "acrobat",
  "actor",
  "actress",
  "admiral",
  "alchemist",
  "ambassador",
  "announcer",
  "archaeologist",
  "archer",
  "architect",
  "artist",
  "athlete",
  "auctioneer",
  "author",
  "baby",
  "babysitter",
  "baker",
  "ballerina",
  "bandit",
  "banker",
  "barber",
  "bard",
  "barista",
  "bartender",
  "beekeeper",
  "beggar",
  "bellhop",
  "blacksmith",
  "bodyguard",
  "bookkeeper",
  "boss",
  "botanist",
  "boxer",
  "bride",
  "builder",
  "burglar",
  "butcher",
  "butler",
  "caddie",
  "cameraman",
  "camper",
  "captain",
  "carpenter",
  "cartoonist",
  "cashier",
  "caveman",
  "celebrity",
  "champion",
  "chauffeur",
  "cheerleader",
  "chef",
  "chemist",
  "chief",
  "chimney sweep",
  "choir",
  "climber",
  "clown",
  "coach",
  "cobbler",
  "comedian",
  "commander",
  "composer",
  "conductor",
  "contortionist",
  "cook",
  "cop",
  "cosplayer",
  "courier",
  "cowboy",
  "cowgirl",
  "craftsman",
  "critic",
  "crook",
  "curator",
  "cyclist",
  "dancer",
  "dentist",
  "deputy",
  "designer",
  "director",
  "diver",
  "dj",
  "doctor",
  "doorman",
  "driver",
  "drummer",
  "duke",
  "economist",
  "editor",
  "electrician",
  "emperor",
  "empress",
  "engineer",
  "entertainer",
  "explorer",
  "falconer",
  "farmer",
  "fashionista",
  "fencer",
  "firefighter",
  "fisherman",
  "florist",
  "footballer",
  "forester",
  "fortune teller",
  "gamer",
  "gangster",
  "gardener",
  "general",
  "geologist",
  "gladiator",
  "golfer",
  "governor",
  "grandma",
  "grandpa",
  "grocer",
  "groom",
  "guard",
  "guide",
  "guitarist",
  "gymnast",
  "hacker",
  "hairdresser",
  "handyman",
  "herbalist",
  "hero",
  "hiker",
  "historian",
  "hitchhiker",
  "host",
  "hostess",
  "hunter",
  "hypnotist",
  "illustrator",
  "influencer",
  "inspector",
  "instructor",
  "inventor",
  "investigator",
  "janitor",
  "jester",
  "jeweler",
  "jockey",
  "jogger",
  "journalist",
  "judge",
  "juggler",
  "karateka",
  "king",
  "landlord",
  "lawyer",
  "lecturer",
  "librarian",
  "lifeguard",
  "locksmith",
  "lumberjack",
  "magician",
  "maid",
  "mailman",
  "manager",
  "marathoner",
  "marine",
  "marshal",
  "mason",
  "matador",
  "mayor",
  "mechanic",
  "medic",
  "merchant",
  "messenger",
  "midwife",
  "mime",
  "miner",
  "minister",
  "model",
  "monk",
  "mountaineer",
  "mover",
  "musician",
  "nanny",
  "narrator",
  "navigator",
  "neighbor",
  "newsreader",
  "nomad",
  "notary",
  "novelist",
  "nun",
  "nurse",
  "nutritionist",
  "officer",
  "optician",
  "orchestra",
  "outlaw",
  "painter",
  "paleontologist",
  "paramedic",
  "parent",
  "pastor",
  "patient",
  "pedestrian",
  "performer",
  "pharmacist",
  "pharaoh",
  "philosopher",
  "photographer",
  "physicist",
  "pianist",
  "pilot",
  "pioneer",
  "plumber",
  "poacher",
  "poet",
  "policeman",
  "politician",
  "pope",
  "porter",
  "postman",
  "potter",
  "preacher",
  "president",
  "priest",
  "prince",
  "princess",
  "principal",
  "prisoner",
  "producer",
  "professor",
  "programmer",
  "prospector",
  "psychologist",
  "publisher",
  "puppeteer",
  "quarterback",
  "queen",
  "racer",
  "ranger",
  "rapper",
  "receptionist",
  "referee",
  "repairman",
  "reporter",
  "rescuer",
  "researcher",
  "ringmaster",
  "robber",
  "rockstar",
  "royal",
  "runner",
  "sailor",
  "salesman",
  "samurai",
  "scholar",
  "scientist",
  "scout",
  "sculptor",
  "seamstress",
  "secretary",
  "senator",
  "sentry",
  "servant",
  "shepherd",
  "sheriff",
  "shoemaker",
  "shopkeeper",
  "singer",
  "skater",
  "skier",
  "skipper",
  "smith",
  "smuggler",
  "sniper",
  "soldier",
  "soloist",
  "specialist",
  "spectator",
  "spy",
  "squire",
  "stalker",
  "steward",
  "stewardess",
  "stockbroker",
  "storyteller",
  "streamer",
  "student",
  "stuntman",
  "sultan",
  "sumo",
  "surgeon",
  "surfer",
  "surveyor",
  "swimmer",
  "tailor",
  "tamer",
  "tattoo artist",
  "taxi driver",
  "teacher",
  "technician",
  "teller",
  "tenant",
  "therapist",
  "thief",
  "tinker",
  "tour guide",
  "tourist",
  "tracker",
  "trader",
  "trainer",
  "translator",
  "trapper",
  "traveler",
  "treasurer",
  "trucker",
  "trumpeter",
  "tutor",
  "twins",
  "tycoon",
  "umpire",
  "undertaker",
  "usher",
  "valet",
  "vendor",
  "vet",
  "veterinarian",
  "vicar",
  "viking",
  "villain",
  "violinist",
  "visitor",
  "vocalist",
  "volunteer",
  "waiter",
  "waitress",
  "warden",
  "warrior",
  "watchmaker",
  "watchman",
  "weaver",
  "welder",
  "wholesaler",
  "witness",
  "woodcutter",
  "worker",
  "wrestler",
  "writer",
  "zookeeper",
  "police officer",
  "flight attendant",
  "ballet dancer",
  "rock star",
  "pop star",
  "movie star",
  "secret agent",
  "private eye",
  "bounty hunter",
  "treasure hunter",
  "storm chaser",
  "park ranger",
  "coast guard",
  "crossing guard",
  "security guard",
  "royal guard",
  "bus driver",
  "truck driver",
  "race car driver",
  "pizza delivery",
  "mail carrier",
  "trash collector",
  "window washer",
  "dog walker",
  "pet sitter",
  "lion tamer",
  "snake charmer",
  "sword swallower",
  "fire breather",
  "tightrope walker",
  "trapeze artist",
  "street performer",
  "wedding planner",
  "interior designer",
  "fashion designer",
  "game developer",
  "news anchor",
  "weather forecaster",
  "talk show host",
  "game show host",
  "stand up comic",
  "sumo wrestler",
  "martial artist",
  "deep sea diver",
  "sky diver",
  "cave explorer",
  "mountain climber",
  "ice skater",
  "figure skater",
  "roller skater",
  "skateboarder",
  "snowboarder",
  // Sports, Games & Hobbies
  "basketball",
  "archery",
  "bowling",
  "surfing",
  "skateboarding",
  "fishing",
  "camping",
  "juggling",
  "origami",
  "karate",
  "fencing",
  "badminton",
  "volleyball",
  "snowboarding",
  "ping pong",
  "trampoline",
  "tug of war",
  "hopscotch",
  "kite",
  "aerobics",
  "aikido",
  "athletics",
  "backgammon",
  "badminton",
  "baseball",
  "billiards",
  "bingo",
  "blackjack",
  "bobsledding",
  "bodybuilding",
  "boxing",
  "bridge",
  "canoeing",
  "checkers",
  "cheerleading",
  "chess",
  "climbing",
  "cricket",
  "croquet",
  "crossword",
  "curling",
  "cycling",
  "dancing",
  "darts",
  "decathlon",
  "diving",
  "dodgeball",
  "dominoes",
  "draughts",
  "embroidery",
  "equestrian",
  "esports",
  "exercise",
  "fitness",
  "football",
  "foosball",
  "frisbee",
  "gardening",
  "geocaching",
  "golf",
  "gymnastics",
  "handball",
  "hiking",
  "hockey",
  "horseracing",
  "horseshoes",
  "hunting",
  "hurdles",
  "javelin",
  "jogging",
  "judo",
  "kayaking",
  "kickball",
  "kickboxing",
  "kitesurfing",
  "knitting",
  "kung fu",
  "lacrosse",
  "limbo",
  "ludo",
  "luge",
  "mahjong",
  "marathon",
  "marbles",
  "monopoly",
  "motocross",
  "mountaineering",
  "netball",
  "paintball",
  "painting",
  "paragliding",
  "parkour",
  "photography",
  "pickleball",
  "pilates",
  "pinball",
  "poker",
  "pole vault",
  "polo",
  "pool",
  "pottery",
  "quilting",
  "racing",
  "racquetball",
  "rafting",
  "rappelling",
  "reading",
  "relay",
  "rodeo",
  "roulette",
  "rowing",
  "rugby",
  "running",
  "sailing",
  "scrabble",
  "sculpting",
  "sewing",
  "shooting",
  "shot put",
  "shuffleboard",
  "skating",
  "skiing",
  "skipping",
  "sledding",
  "snooker",
  "snorkeling",
  "soccer",
  "softball",
  "solitaire",
  "spelunking",
  "sprinting",
  "squash",
  "sudoku",
  "sumo",
  "swimming",
  "taekwondo",
  "tag",
  "tai chi",
  "tennis",
  "tetris",
  "triathlon",
  "volleyball",
  "wakeboarding",
  "walking",
  "water polo",
  "weightlifting",
  "whittling",
  "windsurfing",
  "woodworking",
  "wrestling",
  "yachting",
  "yoga",
  "zumba",
  "table tennis",
  "ice hockey",
  "field hockey",
  "american football",
  "beach volleyball",
  "rock climbing",
  "bungee jumping",
  "sky diving",
  "scuba diving",
  "water skiing",
  "jet skiing",
  "figure skating",
  "speed skating",
  "roller derby",
  "arm wrestling",
  "thumb war",
  "sack race",
  "egg and spoon",
  "musical chairs",
  "hide and seek",
  "Simon says",
  "duck duck goose",
  "red light green light",
  "leap frog",
  "freeze tag",
  "capture the flag",
  "tic tac toe",
  "connect four",
  "battleship",
  "charades",
  "pictionary",
  "trivia",
  "board game",
  "card game",
  "video game",
  "arcade game",
  "chess piece",
  "chess king",
  "chess knight",
  "playing cards",
  "deck of cards",
  "poker chips",
  "slot machine",
  "claw machine",
  "pinball machine",
  "arcade machine",
  "game controller",
  "vr headset",
  "dice roll",
  "rubiks cube",
  "jigsaw puzzle",
  "word search",
  "dart board",
  "bulls eye",
  "pool table",
  "pool cue",
  "eight ball",
  "bowling ball",
  "bowling pin",
  "bowling strike",
  "golf club",
  "golf ball",
  "golf tee",
  "hole in one",
  "mini golf",
  "tennis racket",
  "tennis ball",
  "tennis court",
  "baseball bat",
  "baseball glove",
  "home run",
  "basketball hoop",
  "slam dunk",
  "soccer ball",
  "soccer goal",
  "penalty kick",
  "red card",
  "yellow card",
  "boxing ring",
  "boxing glove",
  "punching bag",
  "jump rope",
  "balance beam",
  "pommel horse",
  "uneven bars",
  "high jump",
  "long jump",
  "finish line",
  "starting line",
  "gold medal",
  "silver medal",
  "bronze medal",
  "podium",
  "scoreboard",
  "trophy cup",
  "foam finger",
  "bird watching",
  "whale watching",
  "star gazing",
  "stamp collecting",
  "coin collecting",
  "model train",
  "ship in a bottle",
  "scrapbooking",
  "calligraphy",
  "crochet",
  "cross stitch",
  "candle making",
  "soap making",
  "flower arranging",
  "bonsai trimming",
  "metal detecting",
  "gold panning",
  "fossil hunting",
  "rock hounding",
  "tree climbing",
  "rope swing",
  "zip lining",
  "cliff diving",
  "mud wrestling",
  "pillow fight",
  // Music, Arts & Entertainment
  "saxophone",
  "accordion",
  "drum set",
  "harp",
  "trumpet",
  "microphone",
  "vinyl record",
  "album",
  "amplifier",
  "animation",
  "ballet",
  "band",
  "banjo",
  "bass",
  "bassoon",
  "baton",
  "beatbox",
  "bell",
  "bongo",
  "boombox",
  "brass",
  "broadway",
  "bugle",
  "cabaret",
  "camera",
  "canvas",
  "caricature",
  "carol",
  "cartoon",
  "cassette",
  "castanet",
  "cello",
  "chalk",
  "charcoal",
  "chime",
  "choir",
  "chord",
  "chorus",
  "cinema",
  "clarinet",
  "clay",
  "collage",
  "comedy",
  "comic",
  "concert",
  "conga",
  "cowbell",
  "cymbal",
  "dance",
  "didgeridoo",
  "disco",
  "documentary",
  "drama",
  "drawing",
  "drum",
  "drumstick",
  "duet",
  "easel",
  "encore",
  "engraving",
  "epic",
  "etching",
  "fable",
  "festival",
  "fiddle",
  "film",
  "flute",
  "folklore",
  "fresco",
  "gong",
  "graffiti",
  "gramophone",
  "guitar",
  "harmonica",
  "harmony",
  "hip hop",
  "horn",
  "hymn",
  "improv",
  "jazz",
  "jukebox",
  "karaoke",
  "kazoo",
  "keyboard",
  "lullaby",
  "lute",
  "lyre",
  "mandolin",
  "maraca",
  "marimba",
  "masquerade",
  "melody",
  "metronome",
  "mime",
  "mosaic",
  "movie",
  "mural",
  "music",
  "musical",
  "novel",
  "oboe",
  "ocarina",
  "opera",
  "orchestra",
  "organ",
  "origami",
  "oscar",
  "pantomime",
  "pastel",
  "percussion",
  "piano",
  "piccolo",
  "play",
  "playlist",
  "podcast",
  "poem",
  "poetry",
  "pop",
  "portrait",
  "pottery",
  "puppet",
  "quartet",
  "radio",
  "rap",
  "record",
  "recorder",
  "reggae",
  "rehearsal",
  "rhythm",
  "rock",
  "salsa",
  "script",
  "sculpture",
  "serenade",
  "sitcom",
  "sitar",
  "sketch",
  "sketchbook",
  "snare",
  "solo",
  "song",
  "soprano",
  "soundtrack",
  "spotlight",
  "stage",
  "stencil",
  "stereo",
  "story",
  "symphony",
  "synth",
  "synthesizer",
  "tambourine",
  "tango",
  "tapestry",
  "tempo",
  "tenor",
  "theater",
  "thriller",
  "timpani",
  "tragedy",
  "triangle",
  "trio",
  "trombone",
  "tuba",
  "tune",
  "turntable",
  "ukulele",
  "viola",
  "violin",
  "waltz",
  "watercolor",
  "whistle",
  "woodwind",
  "xylophone",
  "yodel",
  "electric guitar",
  "acoustic guitar",
  "bass guitar",
  "air guitar",
  "grand piano",
  "upright piano",
  "drum kit",
  "french horn",
  "bag pipes",
  "pan flute",
  "steel drum",
  "record player",
  "cassette tape",
  "cd player",
  "mp3 player",
  "boom box",
  "sound board",
  "mixing desk",
  "stage light",
  "red carpet",
  "clapper board",
  "film reel",
  "film strip",
  "popcorn bucket",
  "movie ticket",
  "concert ticket",
  "backstage pass",
  "puppet show",
  "shadow puppet",
  "sock puppet",
  "hand puppet",
  "circus tent",
  "magic show",
  "magic trick",
  "balloon animal",
  "disco floor",
  "disco lights",
  "smoke machine",
  "paint brush",
  "spray paint",
  "oil painting",
  "finger painting",
  "face painting",
  "comic book",
  "comic strip",
  "graphic novel",
  "color wheel",
  "music note",
  "treble clef",
  "sheet music",
  "guitar pick",
  "guitar amp",
  "mic stand",
  "headset mic",
  "ring light",
  // Tech, Science & School
  "algorithm",
  "antenna",
  "app",
  "atom",
  "barcode",
  "beaker",
  "binary",
  "biology",
  "blackboard",
  "bluetooth",
  "browser",
  "bug",
  "cable",
  "calculator",
  "camera",
  "capsule",
  "cell",
  "charger",
  "chart",
  "chemistry",
  "chip",
  "circuit",
  "click",
  "cloud",
  "code",
  "compass",
  "computer",
  "console",
  "cursor",
  "cyber",
  "data",
  "database",
  "desktop",
  "diagram",
  "diploma",
  "disk",
  "dna",
  "download",
  "drone",
  "earbuds",
  "electricity",
  "electron",
  "email",
  "emoji",
  "engine",
  "equation",
  "eraser",
  "exam",
  "experiment",
  "fiber",
  "file",
  "firewall",
  "flask",
  "floppy",
  "folder",
  "formula",
  "fossil",
  "fraction",
  "fuse",
  "gadget",
  "gear",
  "gene",
  "generator",
  "geometry",
  "glasses",
  "globe",
  "goggles",
  "grade",
  "graph",
  "gravity",
  "hard drive",
  "hardware",
  "hashtag",
  "headset",
  "helix",
  "highlighter",
  "homework",
  "icon",
  "internet",
  "isotope",
  "joystick",
  "keyboard",
  "keypad",
  "lab",
  "laptop",
  "laser",
  "lecture",
  "lens",
  "lesson",
  "lever",
  "link",
  "locker",
  "login",
  "magnet",
  "math",
  "memory",
  "microchip",
  "microscope",
  "modem",
  "molecule",
  "monitor",
  "motherboard",
  "motor",
  "mouse",
  "mousepad",
  "network",
  "neuron",
  "neutron",
  "notebook",
  "nucleus",
  "orbit",
  "oxygen",
  "password",
  "pendulum",
  "periodic",
  "petri dish",
  "phone",
  "physics",
  "pixel",
  "planet",
  "plasma",
  "plug",
  "podcast",
  "pointer",
  "polygon",
  "portal",
  "printer",
  "prism",
  "processor",
  "program",
  "projector",
  "proton",
  "protractor",
  "pulley",
  "puzzle",
  "qr code",
  "quiz",
  "radar",
  "radiation",
  "radio",
  "ram",
  "reactor",
  "receiver",
  "remote",
  "report",
  "robot",
  "rocket",
  "router",
  "ruler",
  "satellite",
  "scanner",
  "school",
  "science",
  "screen",
  "screenshot",
  "script",
  "scroll",
  "search",
  "sensor",
  "server",
  "signal",
  "silicon",
  "smartphone",
  "smartwatch",
  "software",
  "solar",
  "sonar",
  "speaker",
  "spectrum",
  "spreadsheet",
  "stylus",
  "switch",
  "syllabus",
  "tablet",
  "telescope",
  "terminal",
  "test",
  "test tube",
  "textbook",
  "thermometer",
  "thumbdrive",
  "touchscreen",
  "trackpad",
  "transistor",
  "triangle",
  "turbine",
  "typing",
  "upload",
  "usb",
  "vaccine",
  "vacuum",
  "vector",
  "video",
  "virus",
  "volt",
  "voltage",
  "webcam",
  "website",
  "widget",
  "wifi",
  "wire",
  "wireless",
  "worksheet",
  "xray",
  "desktop computer",
  "wifi router",
  "usb drive",
  "flash drive",
  "power bank",
  "phone charger",
  "charging cable",
  "robot vacuum",
  "smart speaker",
  "smart home",
  "solar panel",
  "wind turbine",
  "space rover",
  "space probe",
  "dna helix",
  "bunsen burner",
  "safety goggles",
  "lab rat",
  "science fair",
  "volcano model",
  "light switch",
  "circuit board",
  "power outlet",
  "extension cord",
  "floppy disk",
  "chalk board",
  "white board",
  "bulletin board",
  "report card",
  "gold star",
  "school locker",
  "school bell",
  "school desk",
  "pencil sharpener",
  "glue stick",
  "three ring binder",
  "spiral notebook",
  "graph paper",
  "index card",
  "flash card",
  "pop quiz",
  "final exam",
  "graduation gown",
  "graduation hat",
  "study group",
  "book report",
  "field trip",
  "recess bell",
  "lunch tray",
  "hall pass",
  "search engine",
  "social media",
  "live stream",
  "video call",
  "voice message",
  "group chat",
  "text message",
  "push notification",
  "low battery",
  "blue screen",
  "loading screen",
  "error message",
  "dark mode",
  "airplane mode",
  "screen time",
  "voice assistant",
  "self driving car",
  "virtual reality",
  "augmented reality",
  "artificial intelligence",
  "solar flare",
  "blackboard eraser",
  // Body, Health & Medicine
  "ankle",
  "arm",
  "backbone",
  "bandage",
  "beard",
  "belly",
  "bicep",
  "blood",
  "bone",
  "brain",
  "cast",
  "cheek",
  "chest",
  "chin",
  "crutch",
  "dimple",
  "ear",
  "earlobe",
  "elbow",
  "eye",
  "eyebrow",
  "eyelash",
  "eyelid",
  "face",
  "fever",
  "finger",
  "fingernail",
  "fist",
  "foot",
  "forehead",
  "freckle",
  "germ",
  "gums",
  "hair",
  "hand",
  "head",
  "headache",
  "heart",
  "heartbeat",
  "heel",
  "hip",
  "jaw",
  "joint",
  "kidney",
  "knee",
  "kneecap",
  "knuckle",
  "leg",
  "lip",
  "liver",
  "lung",
  "medicine",
  "mole",
  "mouth",
  "muscle",
  "mustache",
  "nail",
  "neck",
  "nerve",
  "nose",
  "nostril",
  "ointment",
  "palm",
  "pill",
  "plaster",
  "pulse",
  "pupil",
  "rib",
  "ribcage",
  "scar",
  "shin",
  "shoulder",
  "skeleton",
  "skin",
  "skull",
  "smile",
  "sneeze",
  "spine",
  "splint",
  "stethoscope",
  "stomach",
  "stretcher",
  "sunburn",
  "sweat",
  "syringe",
  "tear",
  "teeth",
  "temple",
  "thermometer",
  "thigh",
  "throat",
  "thumb",
  "toe",
  "toenail",
  "tongue",
  "tooth",
  "toothache",
  "torso",
  "vein",
  "vitamin",
  "waist",
  "wart",
  "wrinkle",
  "wrist",
  "x ray",
  "wisdom tooth",
  "missing tooth",
  "black eye",
  "runny nose",
  "sore throat",
  "broken arm",
  "broken leg",
  "broken heart",
  "goose bumps",
  "brain freeze",
  "paper cut",
  "blood test",
  "eye exam",
  "eye chart",
  "eye drops",
  "ear drops",
  "cough syrup",
  "pill bottle",
  "ice pack",
  "hot water bottle",
  "heating pad",
  "wheel chair",
  "hearing aid",
  "contact lens",
  "braces",
  "retainer",
  "dentures",
  "fake mustache",
  "pony tail",
  "pig tails",
  "man bun",
  "mohawk",
  "mullet",
  "afro",
  "bald head",
  "six pack",
  "beer belly",
  "double chin",
  "dimples",
  "sideburns",
  "goatee",
  "unibrow",
  // Holidays, Celebrations & Culture
  "anniversary",
  "balloons",
  "banner",
  "birthday",
  "bonfire",
  "bouquet",
  "cake",
  "candle",
  "carnival",
  "carol",
  "celebration",
  "champagne",
  "christmas",
  "confetti",
  "costume",
  "cupid",
  "decoration",
  "diwali",
  "dreidel",
  "easter",
  "elf",
  "feast",
  "festival",
  "firecracker",
  "fireworks",
  "flag",
  "garland",
  "gift",
  "halloween",
  "hanukkah",
  "heart",
  "holiday",
  "holly",
  "invitation",
  "kwanzaa",
  "lantern",
  "mask",
  "menorah",
  "mistletoe",
  "ornament",
  "parade",
  "party",
  "pinata",
  "present",
  "pumpkin",
  "reindeer",
  "ribbon",
  "santa",
  "shamrock",
  "sleigh",
  "snowman",
  "sparkler",
  "stocking",
  "streamer",
  "thanksgiving",
  "tinsel",
  "toast",
  "turkey",
  "valentine",
  "wedding",
  "wreath",
  "new years eve",
  "april fools",
  "trick or treat",
  "haunted hayride",
  "pumpkin carving",
  "pumpkin patch",
  "apple bobbing",
  "candy bucket",
  "spooky skeleton",
  "easter egg",
  "easter basket",
  "egg hunt",
  "christmas eve",
  "christmas stocking",
  "christmas lights",
  "christmas wreath",
  "christmas card",
  "secret santa",
  "ugly christmas sweater",
  "snow globe",
  "gingerbread house",
  "candy cane",
  "yule log",
  "nutcracker soldier",
  "three wise men",
  "north pole",
  "naughty list",
  "nice list",
  "milk and cookies",
  "birthday party",
  "birthday hat",
  "birthday wish",
  "surprise party",
  "pool party",
  "pajama party",
  "tea party",
  "garden party",
  "block party",
  "wedding ring",
  "wedding veil",
  "wedding bells",
  "honeymoon",
  "baby shower",
  "gender reveal",
  "graduation day",
  "mothers day",
  "fathers day",
  "valentines day",
  "love letter",
  "box of chocolates",
  "red roses",
  "cupid arrow",
  "lucky shamrock",
  "pot of gold",
  "lunar new year",
  "dragon dance",
  "red envelope",
  "paper lantern",
  "fortune teller",
  "firework show",
  "countdown clock",
  "ball drop",
  "party horn",
  "party blower",
  // Actions, Concepts, Idioms & Fun Multi-Word Prompts
  "applause",
  "backflip",
  "balancing",
  "barking",
  "bathing",
  "blinking",
  "blushing",
  "bowing",
  "breakdance",
  "breathing",
  "brushing",
  "building",
  "burping",
  "camping",
  "cartwheel",
  "catching",
  "cheering",
  "chewing",
  "chopping",
  "clapping",
  "cleaning",
  "climbing",
  "coloring",
  "cooking",
  "coughing",
  "counting",
  "crawling",
  "crying",
  "cutting",
  "dancing",
  "daydream",
  "digging",
  "diving",
  "doodling",
  "dozing",
  "drawing",
  "dreaming",
  "drifting",
  "drinking",
  "driving",
  "dropping",
  "drowning",
  "drumming",
  "ducking",
  "eating",
  "erasing",
  "escaping",
  "exploding",
  "fainting",
  "falling",
  "feeding",
  "fighting",
  "fishing",
  "floating",
  "flying",
  "folding",
  "freezing",
  "frowning",
  "frying",
  "galloping",
  "gargling",
  "giggling",
  "gliding",
  "glowing",
  "gobbling",
  "golfing",
  "grinning",
  "growling",
  "hammering",
  "handstand",
  "hanging",
  "harvesting",
  "hatching",
  "haunting",
  "healing",
  "helping",
  "hiccup",
  "hiding",
  "hiking",
  "hopping",
  "howling",
  "hugging",
  "humming",
  "hunting",
  "ironing",
  "itching",
  "jogging",
  "juggling",
  "jumping",
  "kicking",
  "kissing",
  "kneeling",
  "knitting",
  "knocking",
  "laughing",
  "leaping",
  "licking",
  "lifting",
  "listening",
  "looking",
  "marching",
  "melting",
  "meowing",
  "milking",
  "mixing",
  "moonwalk",
  "mopping",
  "mowing",
  "napping",
  "nodding",
  "opening",
  "packing",
  "paddling",
  "painting",
  "panicking",
  "peeking",
  "peeling",
  "petting",
  "picking",
  "pinching",
  "planting",
  "playing",
  "plowing",
  "pointing",
  "poking",
  "popping",
  "pouring",
  "praying",
  "pumping",
  "punching",
  "pushing",
  "racing",
  "raining",
  "raking",
  "reading",
  "recycling",
  "relaxing",
  "riding",
  "ringing",
  "roaring",
  "roasting",
  "rocking",
  "rolling",
  "rowing",
  "running",
  "sailing",
  "saluting",
  "sawing",
  "screaming",
  "scrubbing",
  "searching",
  "sewing",
  "shaking",
  "shaving",
  "shivering",
  "shopping",
  "shouting",
  "shoveling",
  "showering",
  "shrinking",
  "shrugging",
  "singing",
  "sinking",
  "sitting",
  "skating",
  "sketching",
  "skiing",
  "skipping",
  "sleeping",
  "sleepwalking",
  "slicing",
  "sliding",
  "slipping",
  "smiling",
  "smoking",
  "snapping",
  "sneaking",
  "sneezing",
  "sniffing",
  "snoring",
  "snowing",
  "soaking",
  "soaring",
  "spilling",
  "spinning",
  "spitting",
  "splashing",
  "sprinting",
  "squatting",
  "squeezing",
  "stacking",
  "stamping",
  "standing",
  "staring",
  "stealing",
  "steering",
  "stepping",
  "stirring",
  "stomping",
  "stretching",
  "strolling",
  "studying",
  "stumbling",
  "surfing",
  "swallowing",
  "sweating",
  "sweeping",
  "swimming",
  "swinging",
  "tapping",
  "tasting",
  "teaching",
  "tearing",
  "texting",
  "thinking",
  "throwing",
  "tickling",
  "tiptoeing",
  "toasting",
  "tripping",
  "tumbling",
  "turning",
  "typing",
  "unpacking",
  "vacuuming",
  "voting",
  "waddling",
  "waiting",
  "waking",
  "walking",
  "washing",
  "watching",
  "watering",
  "waving",
  "weeping",
  "weighing",
  "welding",
  "whispering",
  "whistling",
  "winking",
  "wiping",
  "wishing",
  "wobbling",
  "working",
  "wrapping",
  "wrestling",
  "writing",
  "yawning",
  "yelling",
  "zipping",
  "zooming",
  "couch potato",
  "early bird",
  "night owl",
  "cat nap",
  "power nap",
  "doggy paddle",
  "belly flop",
  "cannon ball",
  "high five",
  "fist bump",
  "thumbs up",
  "thumbs down",
  "pinky promise",
  "pinky swear",
  "bear hug",
  "group hug",
  "secret handshake",
  "food fight",
  "snowball fight",
  "water fight",
  "thumb wrestling",
  "piggyback ride",
  "shoulder ride",
  "doing a wheelie",
  "mic drop",
  "photo bomb",
  "selfie stick",
  "taking a selfie",
  "road trip",
  "traffic jam",
  "flat tire",
  "speed bump",
  "blind spot",
  "dead end",
  "wrong way",
  "wet floor",
  "slippery slope",
  "thin ice",
  "cold feet",
  "head over heels",
  "raining cats and dogs",
  "piece of cake",
  "spill the beans",
  "break a leg",
  "couch surfing",
  "window shopping",
  "online shopping",
  "black friday",
  "spring cleaning",
  "alarm snooze",
  "bed head",
  "morning coffee",
  "midnight snack",
  "cheat day",
  "sugar rush",
  "sweet tooth",
  "green thumb",
  "poker face",
  "double take",
  "side eye",
  "mind blown",
  "lightbulb moment",
  "plot twist",
  "cliff hanger",
  "time out",
  "game over",
  "level up",
  "boss fight",
  "rage quit",
  "speed run",
  "treasure hunt",
  "scavenger hunt",
  "escape room",
  "truth or dare",
  "spin the bottle",
  "rock paper scissors",
  "coin flip",
  "lucky charm",
  "wish bone",
  "shooting gallery",
  "fire drill",
  "tornado warning",
  "brain storm",
  "bad dream",
  "sweet dreams",
  "stubbed toe",
  "belly laugh",
  "crying laughing",
  "happy dance",
  "victory lap",
  "victory dance",
  "crowd surfing",
  "stage dive",
  "karaoke night",
  "movie night",
  "game night",
  "sleep over",
  "camp fire",
  "snow angel",
  "sand angel",
  "making a wish",
  "blowing bubbles",
  "skipping stones",
  "flying a kite",
  "walking the dog",
  "baking cookies",
  "flipping pancakes",
  "grilling burgers",
  "roasting marshmallows",
  "building a fort",
  "pillow fort",
  "catching fireflies",
  "surfing a wave",
  "walking the plank",
  "digging for gold",
  "finding treasure",
  "chasing rainbows",
  "counting sheep",
  "burning toast",
  "spilling milk",
  "dropping the ball",
  "missing the bus",
  "catching a cold",
  "blowing a kiss",
  "crossing fingers",
  "rolling eyes",
  "biting nails",
  "twiddling thumbs",
  "pulling faces",
  "making faces",
  "sticking out tongue",
  "jumping for joy",
  "dancing in the rain",
  "singing in the shower",
  "walking on air",
  "walking on water",
  "walking on eggshells",
  "barking up the wrong tree",
  "elephant in the room",
  "cat out of the bag",
  "bull in a china shop",
  "fish out of water",
  "wolf in sheeps clothing",
  "frog in throat",
  "ants in pants",
  "busy bee",
  "social butterfly",
  "lone wolf",
  "dark horse",
  "underdog",
  "top dog",
  "hot potato",
  "big cheese",
  "bad apple",
  "apple of my eye",
  "cool as a cucumber",
  "butter fingers",
  "couch surfer",
  "backseat driver",
  "armchair quarterback",
  "party animal",
  "book worm",
  "grammar police",
  "fashion police",
  "fun police",
  "time flies",
  "money talks",
  "actions speak louder",
  "better late than never",
  "silver lining",
  "cloud nine",
  "once in a blue moon",
  "calm before the storm",
  "storm in a teacup",
  "tip of the iceberg",
  "needle in a haystack",
  "drop in the ocean",
  "bridge over troubled water",
  "light at the end of the tunnel",
  "pot calling the kettle black",
  "two peas in a pod",
  "wild goose chase",
  "monkey business",
  "horse play",
  "dog days",
  "cat walk",
  "bird brain",
  "chicken out",
  "duck out",
  "pig out",
  "wolf down",
  "clam up",
  "chicken pox",
  "butterfly effect",
  "domino effect",
  "snowball effect",
  "ripple effect",
  "chain reaction",
  "domino fall",
  "house of cards",
  "musical note",
  "broken record",
  "skipping a beat",
  "heart attack",
  "love at first sight",
  "blind date",
  "first date",
  "coffee date",
  "movie date",
  "family reunion",
  "class reunion",
  "house warming",
  "yard sale",
  "garage sale",
  "flea market",
  "farmers market",
  "car wash",
  "dog wash",
  "bake sale",
  "lemonade stand",
  "kissing booth",
  "photo booth",
  "ticket booth",
  "phone booth",
  "toll booth",
  "voting booth",
  "dj booth",
  "dunk tank",
  "bouncy castle",
  "ball pit",
  "slip and slide",
  "merry go round",
  "bumper boats",
  "lazy river",
  "log flume",
  "haunted train",
  "ghost train",
  "fun house",
  "hall of mirrors",
  "escape artist",
  "ring toss",
  "duck pond",
  "cotton candy machine",
  "popcorn stand",
  "hot dog stand",
  "taco stand"
];
var DEFAULT_WORDS = Array.from(
  new Set(
    RAW_DEFAULT_WORDS.map((w) => w.trim().toLowerCase().replace(/\s+/g, " ")).filter(Boolean)
  )
);
function getInkStreamWords(language) {
  const code = normalizeDictionaryLanguage(language);
  if (code === "en") return DEFAULT_WORDS;
  const pack = getMultiLangPack(code);
  if (pack && pack.drawingPrompts.length > 0) {
    return pack.drawingPrompts;
  }
  return DEFAULT_WORDS;
}
var AVATAR_COLORS = [
  "#2563EB",
  "#EF4444",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
  "#14B8A6",
  "#6366F1"
];
function levenshteinDistance(a, b) {
  const s1 = stripDiacritics(a).toLowerCase().trim();
  const s2 = stripDiacritics(b).toLowerCase().trim();
  if (s1 === s2) return 0;
  if (!s1.length) return s2.length;
  if (!s2.length) return s1.length;
  const prev = new Array(s2.length + 1);
  const curr = new Array(s2.length + 1);
  for (let j = 0; j <= s2.length; j++) prev[j] = j;
  for (let i = 1; i <= s1.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= s2.length; j++) prev[j] = curr[j];
  }
  return prev[s2.length];
}
function isCloseGuess(guess, target) {
  const g = stripDiacritics(guess).toLowerCase().trim().replace(/\s+/g, " ");
  const t = stripDiacritics(target).toLowerCase().trim().replace(/\s+/g, " ");
  if (!g || g === t) return false;
  const targetParts = t.split(" ").filter((p) => p.length >= 3);
  if (targetParts.length > 1) {
    if (targetParts.some((part) => g === part || g.length >= 4 && levenshteinDistance(g, part) <= 1)) {
      return true;
    }
  }
  if (t.length <= 3) {
    return levenshteinDistance(g, t) === 1;
  }
  const dist = levenshteinDistance(g, t);
  const threshold = t.length >= 7 ? 2 : 1;
  if (dist > 0 && dist <= threshold) return true;
  if (g.length >= 4 && Math.abs(g.length - t.length) <= 3 && (t.includes(g) || g.includes(t))) {
    return true;
  }
  return false;
}

// server/inkstream/store.ts
import fs from "node:fs";
import path from "node:path";
var customInkStreamDir = (process.env.INKSTREAM_DATA_DIR || "").trim();
var customPersistentDir = (process.env.PERSISTENT_DATA_DIR || "").trim();
var DATA_DIR = path.resolve(
  customInkStreamDir || (customPersistentDir ? path.join(customPersistentDir, "inkstream") : path.join(process.cwd(), "data"))
);
var STORE_PATH = path.resolve(DATA_DIR, "inkstream-store.json");
var MAX_ARTWORKS_PER_USER = 40;
var MAX_ANALYTICS_ROWS = 200;
var JsonInkStreamStore = class {
  constructor() {
    this.data = {
      users: [],
      artworks: [],
      sessions: [],
      roundAnalytics: []
    };
    this.load();
  }
  load() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      if (!fs.existsSync(STORE_PATH)) return;
      const raw = fs.readFileSync(STORE_PATH, "utf8");
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw);
      this.data = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        artworks: Array.isArray(parsed.artworks) ? parsed.artworks : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        roundAnalytics: Array.isArray(parsed.roundAnalytics) ? parsed.roundAnalytics : []
      };
      const now = Date.now();
      this.data.sessions = this.data.sessions.filter((s) => s.expires_at > now);
    } catch {
      this.data = { users: [], artworks: [], sessions: [], roundAnalytics: [] };
    }
  }
  save() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data), "utf8");
      fs.renameSync(tmp, STORE_PATH);
    } catch {
    }
  }
  findUserByEmail(email) {
    const lower = email.trim().toLowerCase();
    return this.data.users.find((u) => u.emailLower === lower);
  }
  findUserByUsername(username) {
    const lower = username.trim().toLowerCase();
    return this.data.users.find((u) => u.usernameLower === lower);
  }
  findUserById(id) {
    return this.data.users.find((u) => u.id === id);
  }
  createUser(record) {
    const normalized = {
      ...record,
      avatar: record.avatar || {
        color: AVATAR_COLORS[0],
        eyes: 0,
        mouth: 0,
        accessory: 0
      }
    };
    this.data.users.push(normalized);
    this.save();
    return normalized;
  }
  updateUserAvatar(userId, avatar) {
    const user = this.findUserById(userId);
    if (!user) return;
    user.avatar = avatar;
    this.save();
  }
  updateUserStreamerInfo(userId, isStreamer, tiktokHandle) {
    const user = this.findUserById(userId);
    if (!user) return;
    user.isStreamer = isStreamer;
    user.tiktokHandle = tiktokHandle;
    this.save();
  }
  recordGameResult(userId, score, won, wordsGuessed) {
    const user = this.findUserById(userId);
    if (!user) return;
    user.stats.gamesPlayed += 1;
    if (won) user.stats.gamesWon += 1;
    user.stats.totalScore += Math.max(0, score);
    user.stats.wordsGuessed += Math.max(0, wordsGuessed);
    if (score > user.stats.bestScore) user.stats.bestScore = score;
    this.save();
  }
  createPersistentSession(tokenHash, userId, expiresAt) {
    const now = Date.now();
    this.data.sessions = this.data.sessions.filter(
      (s) => s.expires_at > now && s.token_hash !== tokenHash
    );
    this.data.sessions.push({
      token_hash: tokenHash,
      user_id: userId,
      expires_at: expiresAt
    });
    this.save();
  }
  findPersistentSession(tokenHash) {
    const now = Date.now();
    const row = this.data.sessions.find((s) => s.token_hash === tokenHash);
    if (!row) return void 0;
    if (row.expires_at <= now) {
      this.deletePersistentSession(tokenHash);
      return void 0;
    }
    return row;
  }
  deletePersistentSession(tokenHash) {
    const before = this.data.sessions.length;
    this.data.sessions = this.data.sessions.filter((s) => s.token_hash !== tokenHash);
    if (this.data.sessions.length !== before) {
      this.save();
    }
  }
  toPublicUser(record) {
    return {
      id: record.id,
      username: record.username,
      isGuest: false,
      isStreamer: Boolean(record.isStreamer),
      tiktokHandle: record.tiktokHandle || void 0,
      avatar: record.avatar,
      stats: { ...record.stats }
    };
  }
  saveArtwork(record) {
    this.data.artworks.unshift(record);
    let userCount = 0;
    this.data.artworks = this.data.artworks.filter((art) => {
      if (art.userId !== record.userId) return true;
      userCount += 1;
      return userCount <= MAX_ARTWORKS_PER_USER;
    });
    this.save();
    return record;
  }
  listUserArtworks(userId) {
    return this.data.artworks.filter((art) => art.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
  }
  deleteUserArtwork(userId, artworkId) {
    const before = this.data.artworks.length;
    this.data.artworks = this.data.artworks.filter(
      (art) => !(art.id === artworkId && art.userId === userId)
    );
    const deleted = this.data.artworks.length < before;
    if (deleted) this.save();
    return deleted;
  }
  logRoundAnalytics(roomId, roomName, ownerId, entry) {
    this.data.roundAnalytics.unshift({
      roomId,
      roomName,
      ownerId,
      entry,
      createdAt: Date.now()
    });
    if (this.data.roundAnalytics.length > MAX_ANALYTICS_ROWS) {
      this.data.roundAnalytics = this.data.roundAnalytics.slice(0, MAX_ANALYTICS_ROWS);
    }
    this.save();
  }
};
var store = new JsonInkStreamStore();

// server/inkstream/auth.ts
var guestSessions = /* @__PURE__ */ new Map();
var HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var SESSION_TTL_MS = 1e3 * 60 * 60 * 24 * 7;
function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function sanitizeAvatar(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const color = typeof input.color === "string" && HEX_COLOR_RE.test(input.color) ? input.color : AVATAR_COLORS[0];
  const eyes = typeof input.eyes === "number" && Number.isInteger(input.eyes) ? Math.max(0, Math.min(5, input.eyes)) : 0;
  const mouth = typeof input.mouth === "number" && Number.isInteger(input.mouth) ? Math.max(0, Math.min(5, input.mouth)) : 0;
  const accessory = typeof input.accessory === "number" && Number.isInteger(input.accessory) ? Math.max(0, Math.min(5, input.accessory)) : 0;
  return { color, eyes, mouth, accessory };
}
function sanitizeUsername(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (cleaned.length < 2 || cleaned.length > 20) return null;
  if (!/^[a-zA-Z0-9 _.-]+$/.test(cleaned)) return null;
  return cleaned;
}
function sanitizeEmail(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > 120) return null;
  if (!EMAIL_RE.test(cleaned)) return null;
  return cleaned;
}
function sanitizeTikTokHandle(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 32);
}
function hashPassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(derivedKey.toString("hex"));
    });
  });
}
async function verifyPassword(password, salt, expectedHash) {
  const derived = await hashPassword(password, salt);
  const a = Buffer.from(derived, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
function issueRegisteredSession(user) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  store.createPersistentSession(tokenHash, user.id, Date.now() + SESSION_TTL_MS);
  return {
    token,
    user,
    createdAt: Date.now()
  };
}
function issueGuestSession(user) {
  const token = crypto.randomBytes(32).toString("hex");
  const session = {
    token,
    user,
    createdAt: Date.now()
  };
  guestSessions.set(token, session);
  return session;
}
function getSessionByToken(token) {
  if (!token || typeof token !== "string") return null;
  const guest = guestSessions.get(token);
  if (guest) return guest;
  const tokenHash = hashSessionToken(token);
  const dbSession = store.findPersistentSession(tokenHash);
  if (!dbSession) return null;
  const record = store.findUserById(dbSession.user_id);
  if (!record) return null;
  return {
    token,
    user: store.toPublicUser(record),
    createdAt: Date.now()
  };
}
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return void 0;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return void 0;
  return token.trim();
}
function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  const session = getSessionByToken(token);
  if (!session) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  req.session = session;
  next();
}
async function handleRegister(req, res) {
  const email = sanitizeEmail(req.body?.email);
  const username = sanitizeUsername(req.body?.username);
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const avatar = sanitizeAvatar(req.body?.avatar);
  const isStreamer = Boolean(req.body?.isStreamer);
  const tiktokHandle = sanitizeTikTokHandle(req.body?.tiktokHandle);
  if (!email) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (!username) {
    res.status(400).json({
      error: "Display name must be 2\u201320 characters (letters, numbers, spaces, _, -, .)."
    });
    return;
  }
  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: "Password must be at least 6 characters." });
    return;
  }
  if (store.findUserByEmail(email)) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }
  if (store.findUserByUsername(username)) {
    res.status(409).json({ error: "That display name is already taken." });
    return;
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(password, salt);
  const userId = `u_${crypto.randomBytes(8).toString("hex")}`;
  const created = store.createUser({
    id: userId,
    email,
    emailLower: email.toLowerCase(),
    username,
    usernameLower: username.toLowerCase(),
    passwordSalt: salt,
    passwordHash,
    isStreamer,
    tiktokHandle,
    avatar,
    stats: {
      gamesPlayed: 0,
      gamesWon: 0,
      totalScore: 0,
      wordsGuessed: 0,
      bestScore: 0
    },
    createdAt: Date.now()
  });
  const publicUser = store.toPublicUser(created);
  const session = issueRegisteredSession(publicUser);
  res.status(201).json({ token: session.token, user: publicUser });
}
async function handleLogin(req, res) {
  const identifier = typeof req.body?.email === "string" && req.body.email.trim() ? req.body.email.trim() : typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!identifier || !password) {
    res.status(400).json({ error: "Enter your email and password." });
    return;
  }
  const record = identifier.includes("@") ? store.findUserByEmail(identifier) : store.findUserByUsername(identifier);
  if (!record) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  const valid = await verifyPassword(password, record.passwordSalt, record.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  if (req.body?.avatar) {
    const avatar = sanitizeAvatar(req.body.avatar);
    store.updateUserAvatar(record.id, avatar);
  }
  if (typeof req.body?.isStreamer === "boolean" || typeof req.body?.tiktokHandle === "string") {
    const nextIsStreamer = typeof req.body?.isStreamer === "boolean" ? req.body.isStreamer : record.isStreamer;
    const nextHandle = typeof req.body?.tiktokHandle === "string" ? sanitizeTikTokHandle(req.body.tiktokHandle) : record.tiktokHandle;
    store.updateUserStreamerInfo(record.id, nextIsStreamer, nextHandle);
  }
  const fresh = store.findUserById(record.id) ?? record;
  const publicUser = store.toPublicUser(fresh);
  const session = issueRegisteredSession(publicUser);
  res.json({ token: session.token, user: publicUser });
}
function handleGuestLogin(req, res) {
  const raw = typeof req.body?.username === "string" ? req.body.username : "";
  const sanitized = sanitizeUsername(raw) ?? `Artist_${Math.floor(100 + Math.random() * 900)}`;
  const avatar = sanitizeAvatar(req.body?.avatar);
  const isStreamer = Boolean(req.body?.isStreamer);
  const tiktokHandle = sanitizeTikTokHandle(req.body?.tiktokHandle);
  const guestUser = {
    id: `g_${crypto.randomBytes(8).toString("hex")}`,
    username: sanitized,
    isGuest: true,
    isStreamer,
    tiktokHandle: tiktokHandle || void 0,
    avatar,
    stats: {
      gamesPlayed: 0,
      gamesWon: 0,
      totalScore: 0,
      wordsGuessed: 0,
      bestScore: 0
    }
  };
  const session = issueGuestSession(guestUser);
  res.status(201).json({ token: session.token, user: guestUser });
}
function handleUpdateProfile(req, res) {
  const session = req.session;
  if (!session) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (req.body?.avatar) {
    const avatar = sanitizeAvatar(req.body.avatar);
    session.user.avatar = avatar;
    if (!session.user.isGuest) {
      store.updateUserAvatar(session.user.id, avatar);
    }
  }
  if (typeof req.body?.isStreamer === "boolean" || typeof req.body?.tiktokHandle === "string") {
    const nextIsStreamer = typeof req.body?.isStreamer === "boolean" ? req.body.isStreamer : Boolean(session.user.isStreamer);
    const nextHandle = typeof req.body?.tiktokHandle === "string" ? sanitizeTikTokHandle(req.body.tiktokHandle) : session.user.tiktokHandle || "";
    session.user.isStreamer = nextIsStreamer;
    session.user.tiktokHandle = nextHandle || void 0;
    if (!session.user.isGuest) {
      store.updateUserStreamerInfo(session.user.id, nextIsStreamer, nextHandle);
    }
  }
  if (session.user.isGuest && req.body?.username) {
    const clean = sanitizeUsername(req.body.username);
    if (clean) {
      session.user.username = clean;
    }
  }
  res.json({ user: session.user });
}
function handleLogout(req, res) {
  const token = extractBearerToken(req);
  if (token) {
    guestSessions.delete(token);
    store.deletePersistentSession(hashSessionToken(token));
  }
  res.json({ ok: true });
}

// server/inkstream/gameManager.ts
import crypto2 from "node:crypto";

// server/inkstream/tiktokManager.ts
var nextInkStreamBridgeId = 0;
function cleanUrl2(val) {
  if (!val || typeof val !== "string") return "";
  const s = val.trim();
  if (!s || s === "undefined" || s === "null") return "";
  if (s.startsWith("//")) return `https:${s}`;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return "";
}
function sanitizeTikTokUsername(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 32);
}
var TikTokRoomBridge = class {
  constructor(callbacks) {
    this.subscribedUsername = null;
    this.disposed = false;
    this.status = {
      connected: false,
      mode: "disconnected",
      username: null,
      roomId: null,
      viewerCount: 0,
      chatEventsProcessed: 0,
      guessesMatched: 0,
      likesCount: 0,
      giftsDiamonds: 0,
      lastError: null
    };
    this.callbacks = callbacks;
    this.subscriberId = `inkstream:${++nextInkStreamBridgeId}:${Date.now().toString(36)}`;
  }
  getStatus() {
    return { ...this.status };
  }
  incrementMatchedGuess() {
    this.status.guessesMatched += 1;
    this.callbacks.onStatusChange(this.getStatus());
  }
  async connect(rawUsername, isTestMode = false) {
    const clean = sanitizeTikTokUsername(rawUsername);
    if (!clean) {
      return {
        ok: false,
        status: this.getStatus(),
        error: "Enter a valid TikTok @username (letters, numbers, underscores, or dots)."
      };
    }
    this.disconnect(false);
    this.disposed = false;
    if (isTestMode) {
      this.status = {
        connected: true,
        mode: "test",
        username: clean,
        roomId: "TEST_SIMULATION_ROOM",
        viewerCount: 1,
        chatEventsProcessed: 0,
        guessesMatched: 0,
        likesCount: 0,
        giftsDiamonds: 0,
        lastError: null
      };
      this.callbacks.onStatusChange(this.getStatus());
      return { ok: true, status: this.getStatus() };
    }
    return this.connectLivePooled(clean);
  }
  applyUpstreamSnapshot(cleanUsername, snap) {
    if (this.disposed || this.subscribedUsername !== cleanUsername) return;
    if (snap.directConnected) {
      this.status = {
        ...this.status,
        connected: true,
        mode: "live",
        username: cleanUsername,
        roomId: snap.roomId || `LIVE_${cleanUsername}`,
        viewerCount: snap.viewerCount > 0 ? snap.viewerCount : this.status.viewerCount || 1,
        lastError: null
      };
      this.callbacks.onStatusChange(this.getStatus());
      return;
    }
    if (snap.reconnecting) {
      this.status = {
        ...this.status,
        connected: false,
        lastError: snap.notice || "TikTok stream hiccup \u2014 auto-reconnecting\u2026"
      };
      this.callbacks.onStatusChange(this.getStatus());
    }
  }
  async connectLivePooled(cleanUsername) {
    this.subscribedUsername = cleanUsername;
    const snap = await tiktokLivePool.subscribe(cleanUsername, {
      id: this.subscriberId,
      hasActiveListeners: () => !this.disposed && this.subscribedUsername === cleanUsername,
      onChat: (chat) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        const comment = String(chat.comment || "").trim().slice(0, 160);
        if (!comment) return;
        this.status.chatEventsProcessed += 1;
        this.callbacks.onChat({
          uniqueId: sanitizeTikTokUsername(chat.uniqueId || chat.username || "viewer") || "viewer",
          nickname: String(chat.nickname || chat.uniqueId || "TikTok Viewer").trim().slice(0, 32),
          profilePictureUrl: cleanUrl2(chat.profilePictureUrl || chat.avatar),
          comment
        });
      },
      onLike: (like) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.status.likesCount += Number(like.likeCount) || 1;
        this.callbacks.onStatusChange(this.getStatus());
      },
      onGift: (gift) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.status.giftsDiamonds += Number(gift.diamondCount) || 1;
        this.callbacks.onStatusChange(this.getStatus());
      },
      onViewerCount: (viewerCount) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.status.viewerCount = viewerCount;
        this.callbacks.onStatusChange(this.getStatus());
      },
      onStreamEnd: () => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.subscribedUsername = null;
        tiktokLivePool.unsubscribe(cleanUsername, this.subscriberId, { immediate: true });
        this.status = {
          ...this.status,
          connected: false,
          mode: "disconnected",
          roomId: null,
          lastError: `@${cleanUsername}'s TikTok LIVE stream ended.`
        };
        this.callbacks.onStatusChange(this.getStatus());
      },
      onStatus: (nextSnap) => {
        this.applyUpstreamSnapshot(cleanUsername, nextSnap);
      }
    });
    if (this.disposed || this.subscribedUsername !== cleanUsername) {
      tiktokLivePool.unsubscribe(cleanUsername, this.subscriberId, { immediate: true });
      return { ok: false, status: this.getStatus(), error: "Connection superseded." };
    }
    if (!snap.directConnected) {
      this.subscribedUsername = null;
      tiktokLivePool.unsubscribe(cleanUsername, this.subscriberId, { immediate: true });
      const friendly = snap.errorKind === "offline" ? `@${cleanUsername} is currently offline on TikTok LIVE. Switch to Test Simulator to test chat answers now.` : snap.notice || `Could not connect directly to @${cleanUsername} on TikTok LIVE.`;
      this.status = {
        ...this.status,
        connected: false,
        mode: "disconnected",
        username: cleanUsername,
        roomId: null,
        lastError: friendly
      };
      this.callbacks.onStatusChange(this.getStatus());
      return { ok: false, status: this.getStatus(), error: friendly };
    }
    this.status = {
      ...this.status,
      connected: true,
      mode: "live",
      username: cleanUsername,
      roomId: snap.roomId || `LIVE_${cleanUsername}`,
      viewerCount: snap.viewerCount > 0 ? snap.viewerCount : 1,
      lastError: null
    };
    this.callbacks.onStatusChange(this.getStatus());
    return { ok: true, status: this.getStatus() };
  }
  injectChat(input) {
    const comment = String(input.comment || "").trim().slice(0, 160);
    if (!comment) return;
    const uniqueId = sanitizeTikTokUsername(input.uniqueId || input.nickname || "tiktok_viewer") || "tiktok_viewer";
    const nickname = String(input.nickname || uniqueId).trim().slice(0, 32);
    this.status.chatEventsProcessed += 1;
    this.callbacks.onChat({
      uniqueId,
      nickname,
      profilePictureUrl: cleanUrl2(input.profilePictureUrl),
      comment
    });
  }
  disconnect(notify = true) {
    this.disposed = true;
    if (this.subscribedUsername) {
      tiktokLivePool.unsubscribe(this.subscribedUsername, this.subscriberId, {
        immediate: true
      });
      this.subscribedUsername = null;
    }
    tiktokLivePool.unsubscribeEverywhere(this.subscriberId, { immediate: true });
    this.status = {
      connected: false,
      mode: "disconnected",
      username: null,
      roomId: null,
      viewerCount: 0,
      chatEventsProcessed: 0,
      guessesMatched: 0,
      likesCount: 0,
      giftsDiamonds: 0,
      lastError: null
    };
    if (notify) {
      this.callbacks.onStatusChange(this.getStatus());
    }
  }
};

// server/inkstream/gameManager.ts
var DEFAULT_SETTINGS = {
  name: "Studio Room",
  isPrivate: true,
  streamerMode: false,
  maxPlayers: 12,
  rounds: 3,
  drawTime: 80,
  wordChoices: 3,
  hintsCount: 2,
  customWords: [],
  customWordsOnly: false,
  language: "en"
};
var WORD_SELECT_SECONDS = 15;
var TURN_SUMMARY_SECONDS = 6;
var HEX_COLOR_RE2 = /^#[0-9a-fA-F]{6}$/;
function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto2.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}
function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}
function normalizeGuessText(raw) {
  return stripDiacritics(raw).toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, " ").replace(/\s+/g, " ").trim();
}
function doesTikTokCommentMatchWord(rawComment, secretWord) {
  const cleanComment = normalizeGuessText(rawComment);
  const cleanTarget = normalizeGuessText(secretWord);
  if (!cleanComment || !cleanTarget) return false;
  if (cleanComment === cleanTarget) return true;
  const words = cleanComment.split(" ");
  if (words.length <= 4) {
    const padded = ` ${cleanComment} `;
    if (padded.includes(` ${cleanTarget} `)) {
      return true;
    }
  }
  return false;
}
function sanitizeSettings(current, patch) {
  const name = typeof patch.name === "string" && patch.name.trim().length > 0 ? patch.name.trim().slice(0, 40) : current.name;
  const isPrivate = typeof patch.isPrivate === "boolean" ? patch.isPrivate : current.isPrivate;
  const streamerMode = typeof patch.streamerMode === "boolean" ? patch.streamerMode : current.streamerMode;
  const maxPlayers = typeof patch.maxPlayers === "number" && Number.isFinite(patch.maxPlayers) ? clamp(Math.round(patch.maxPlayers), 2, 20) : current.maxPlayers;
  const rounds = typeof patch.rounds === "number" && Number.isFinite(patch.rounds) ? clamp(Math.round(patch.rounds), 1, 10) : current.rounds;
  const drawTime = typeof patch.drawTime === "number" && Number.isFinite(patch.drawTime) ? clamp(Math.round(patch.drawTime), 30, 180) : current.drawTime;
  const wordChoices = typeof patch.wordChoices === "number" && Number.isFinite(patch.wordChoices) ? clamp(Math.round(patch.wordChoices), 2, 5) : current.wordChoices;
  const hintsCount = typeof patch.hintsCount === "number" && Number.isFinite(patch.hintsCount) ? clamp(Math.round(patch.hintsCount), 0, 3) : current.hintsCount;
  let customWords = current.customWords;
  if (Array.isArray(patch.customWords)) {
    customWords = patch.customWords.filter((w) => typeof w === "string").map((w) => w.trim().toLowerCase()).filter((w) => w.length >= 2 && w.length <= 32).slice(0, 200);
  }
  const customWordsOnly = typeof patch.customWordsOnly === "boolean" ? patch.customWordsOnly : current.customWordsOnly;
  const language = patch.language !== void 0 ? normalizeDictionaryLanguage(patch.language) : normalizeDictionaryLanguage(current.language);
  return {
    name,
    isPrivate,
    streamerMode,
    maxPlayers,
    rounds,
    drawTime,
    wordChoices,
    hintsCount,
    customWords,
    customWordsOnly,
    language
  };
}
function sanitizeCanvasCommand(raw) {
  if (!raw || typeof raw !== "object") return null;
  const cmd = raw;
  const id = typeof cmd.id === "string" && cmd.id.length > 0 && cmd.id.length <= 64 ? cmd.id : crypto2.randomBytes(6).toString("hex");
  if (cmd.kind === "fill") {
    const color = typeof cmd.color === "string" && HEX_COLOR_RE2.test(cmd.color) ? cmd.color : null;
    const x = typeof cmd.x === "number" && Number.isFinite(cmd.x) ? clamp(cmd.x, 0, 1) : null;
    const y = typeof cmd.y === "number" && Number.isFinite(cmd.y) ? clamp(cmd.y, 0, 1) : null;
    if (!color || x === null || y === null) return null;
    return { id, kind: "fill", color, x, y };
  }
  if (cmd.kind === "stroke") {
    const validTools = ["pencil", "eraser"];
    const tool = cmd.tool;
    if (typeof tool !== "string" || !validTools.includes(tool)) return null;
    const color = typeof cmd.color === "string" && HEX_COLOR_RE2.test(cmd.color) ? cmd.color : "#0F172A";
    const size = typeof cmd.size === "number" && Number.isFinite(cmd.size) ? clamp(cmd.size, 1, 48) : 6;
    const seed = typeof cmd.seed === "number" && Number.isFinite(cmd.seed) ? Math.floor(Math.abs(cmd.seed)) % 1e6 : 1337;
    if (!Array.isArray(cmd.points) || cmd.points.length === 0) return null;
    const points = cmd.points.slice(0, 1200).filter(
      (p) => Boolean(p) && typeof p === "object" && typeof p.x === "number" && typeof p.y === "number"
    ).map((p) => ({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) }));
    if (points.length === 0) return null;
    return {
      id,
      kind: "stroke",
      tool,
      color: tool === "eraser" ? "#FFFFFF" : color,
      size,
      seed,
      points
    };
  }
  return null;
}
var GameManager = class {
  constructor(io) {
    this.rooms = /* @__PURE__ */ new Map();
    this.socketRoomMap = /* @__PURE__ */ new Map();
    this.io = io;
    const cleanup = setInterval(() => {
      const cutoff = Date.now() - 4 * 60 * 60 * 1e3;
      for (const [roomId, room] of this.rooms.entries()) {
        const connected = this.getConnectedPlayers(room);
        if (connected.length === 0 || (room.turnStartedAt || room.createdAt) < cutoff) {
          this.clearTimer(room);
          room.tiktokBridge.disconnect(false);
          this.rooms.delete(roomId);
        }
      }
    }, 15 * 60 * 1e3);
    cleanup.unref();
  }
  getRoomOwnerId(roomId) {
    return this.rooms.get(roomId.toUpperCase())?.ownerId ?? null;
  }
  verifyStreamerPopupCredentials(roomId, secret) {
    const room = this.rooms.get(roomId.trim().toUpperCase());
    if (!room || !secret) return false;
    const a = Buffer.from(room.streamerSecret, "utf8");
    const b = Buffer.from(secret, "utf8");
    if (a.length !== b.length) return false;
    return crypto2.timingSafeEqual(a, b);
  }
  getStreamerPopupState(roomId) {
    const room = this.rooms.get(roomId.trim().toUpperCase());
    if (!room) return null;
    return this.buildStreamerPopupState(room);
  }
  selectWordFromStreamerPopup(roomId, wordIndex) {
    const room = this.rooms.get(roomId.trim().toUpperCase());
    if (!room) return;
    if (room.phase !== "WORD_SELECT" || room.drawerId !== room.ownerId) return;
    if (!Number.isInteger(wordIndex) || wordIndex < 0 || wordIndex >= room.wordOptions.length) {
      return;
    }
    this.startDrawingPhase(room, room.wordOptions[wordIndex]);
  }
  listPublicRooms() {
    const list = [];
    for (const room of this.rooms.values()) {
      const connectedCount = this.getConnectedPlayers(room).length;
      if (room.settings.isPrivate || connectedCount === 0) continue;
      const owner = room.players.get(room.ownerId);
      list.push({
        id: room.id,
        name: room.settings.name,
        ownerName: owner?.username ?? "Host",
        playerCount: connectedCount,
        maxPlayers: room.settings.maxPlayers,
        phase: room.phase,
        currentRound: room.currentRound,
        totalRounds: room.settings.rounds,
        streamerMode: room.settings.streamerMode
      });
    }
    return list.sort((a, b) => b.playerCount - a.playerCount);
  }
  createRoom(user, socketId, partialSettings, ownerSessionId) {
    this.leaveCurrentRoom(socketId);
    let roomId = generateRoomCode();
    while (this.rooms.has(roomId)) {
      roomId = generateRoomCode();
    }
    const settings = sanitizeSettings(
      {
        ...DEFAULT_SETTINGS,
        name: `${user.username}'s Studio`,
        streamerMode: Boolean(user.isStreamer)
      },
      partialSettings ?? {}
    );
    const streamerSecret = crypto2.randomBytes(16).toString("hex");
    let roomRef = null;
    const tiktokBridge = new TikTokRoomBridge({
      onChat: (chat) => {
        if (roomRef) this.handleIncomingTikTokChat(roomRef, chat);
      },
      onStatusChange: () => {
        if (roomRef) this.broadcastRoomState(roomRef);
      }
    });
    const room = {
      id: roomId,
      ownerId: user.id,
      ownerSessionId: ownerSessionId?.trim() || void 0,
      streamerSecret,
      createdAt: Date.now(),
      settings,
      phase: "LOBBY",
      currentRound: 0,
      turnNumber: 0,
      drawOrder: [],
      drawOrderIndex: 0,
      drawerId: null,
      secretWord: null,
      wordOptions: [],
      revealedIndices: /* @__PURE__ */ new Set(),
      usedWords: /* @__PURE__ */ new Set(),
      timeRemaining: 0,
      phaseTotalTime: 0,
      turnStartedAt: 0,
      players: /* @__PURE__ */ new Map(),
      messages: [],
      commands: [],
      hasFirstStroke: false,
      redoStack: [],
      turnSummary: null,
      artworks: [],
      reactions: /* @__PURE__ */ new Map(),
      turnGuessTimes: /* @__PURE__ */ new Map(),
      turnChatCount: 0,
      turnScoreDeltas: /* @__PURE__ */ new Map(),
      turnGuessOrder: 0,
      turnTikTokGuessOrder: 0,
      turnDrawerTikTokBonusAwarded: 0,
      isSoloMode: false,
      tiktokBridge,
      tiktokLeaderboard: /* @__PURE__ */ new Map(),
      tiktokChat: [],
      peakPlayersCount: 1,
      totalChatMessages: 0,
      totalStrokesDrawn: 0,
      playerAnalytics: /* @__PURE__ */ new Map(),
      roundHistory: [],
      timer: null
    };
    roomRef = room;
    this.rooms.set(roomId, room);
    this.addPlayerToRoom(room, user, socketId, true);
    this.pushSystemMessage(room, `${user.username} created the room (${roomId}).`);
    this.broadcastRoomState(room);
    return room;
  }
  joinOrQuickPlay(user, socketId, language, ownerSessionId) {
    const requestedLang = language ?? "en";
    for (const room of this.rooms.values()) {
      const connected = this.getConnectedPlayers(room);
      if (!room.settings.isPrivate && connected.length < room.settings.maxPlayers && (room.settings.language ?? "en") === requestedLang) {
        const res = this.joinRoom(room.id, user, socketId);
        if (res.room) return res.room;
      }
    }
    return this.createRoom(
      user,
      socketId,
      {
        name: `${user.username}'s Public Room`,
        isPrivate: false,
        language: requestedLang
      },
      ownerSessionId
    );
  }
  joinRoom(rawRoomId, user, socketId) {
    const roomId = rawRoomId.trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      return { error: `Room "${roomId}" was not found.` };
    }
    const existing = room.players.get(user.id);
    const connectedPlayers = this.getConnectedPlayers(room);
    if (!existing && connectedPlayers.length >= room.settings.maxPlayers) {
      return { error: "This room is full." };
    }
    this.leaveCurrentRoom(socketId);
    this.addPlayerToRoom(room, user, socketId, room.ownerId === user.id);
    if (connectedPlayers.length + (existing ? 0 : 1) > room.peakPlayersCount) {
      room.peakPlayersCount = this.getConnectedPlayers(room).length;
    }
    if (room.isSoloMode && this.getConnectedPlayers(room).length >= 2) {
      room.isSoloMode = false;
    }
    this.pushSystemMessage(room, `${user.username} joined the room.`);
    this.broadcastRoomState(room);
    this.emitAnalyticsToOwner(room);
    return { room };
  }
  addPlayerToRoom(room, user, socketId, isOwner) {
    const existing = room.players.get(user.id);
    if (existing) {
      existing.socketId = socketId;
      existing.username = user.username;
      existing.avatar = user.avatar;
      existing.connected = true;
      existing.isOwner = room.ownerId === user.id;
    } else {
      room.players.set(user.id, {
        id: user.id,
        socketId,
        username: user.username,
        avatar: user.avatar,
        score: 0,
        roundScore: 0,
        hasGuessed: false,
        isDrawing: false,
        isOwner,
        connected: true
      });
    }
    this.ensurePlayerAnalytics(room, user.id, user.username, user.avatar);
    this.socketRoomMap.set(socketId, { roomId: room.id, userId: user.id });
    const socket = this.io.sockets.get(socketId);
    if (socket) {
      socket.join(room.id);
    }
  }
  ensurePlayerAnalytics(room, playerId, username, avatar) {
    let entry = room.playerAnalytics.get(playerId);
    if (!entry) {
      entry = {
        playerId,
        username,
        avatar,
        totalScore: 0,
        turnsDrawn: 0,
        drawerPointsTotal: 0,
        guessesAttempted: 0,
        guessesCorrect: 0,
        guessTimesSec: [],
        messagesSent: 0,
        reactionsGiven: 0,
        likesReceived: 0,
        dislikesReceived: 0
      };
      room.playerAnalytics.set(playerId, entry);
    } else {
      entry.username = username;
      entry.avatar = avatar;
    }
    return entry;
  }
  leaveCurrentRoom(socketId) {
    const mapping = this.socketRoomMap.get(socketId);
    if (!mapping) return;
    this.socketRoomMap.delete(socketId);
    const room = this.rooms.get(mapping.roomId);
    if (!room) return;
    const socket = this.io.sockets.get(socketId);
    if (socket) {
      socket.leave(room.id);
    }
    const player = room.players.get(mapping.userId);
    if (!player) return;
    if (player.socketId !== socketId) return;
    player.connected = false;
    this.pushSystemMessage(room, `${player.username} left the room.`);
    const remaining = this.getConnectedPlayers(room);
    if (remaining.length === 0) {
      this.clearTimer(room);
      room.tiktokBridge.disconnect(false);
      this.rooms.delete(room.id);
      return;
    }
    if (room.ownerId === player.id) {
      const nextOwner = remaining[0];
      room.ownerId = nextOwner.id;
      for (const p of room.players.values()) {
        p.isOwner = p.id === nextOwner.id;
      }
      this.pushSystemMessage(room, `${nextOwner.username} is now the room owner.`);
    }
    if (room.drawerId === player.id && (room.phase === "WORD_SELECT" || room.phase === "DRAWING")) {
      this.finishTurn(room, "drawer_left");
      return;
    }
    if (room.phase === "DRAWING" && !room.isSoloMode) {
      this.checkAllGuessed(room);
    }
    this.broadcastRoomState(room);
    this.emitAnalyticsToOwner(room);
  }
  updateSettings(socketId, patch) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { error: "Only the lobby owner can update room settings." };
    }
    if (room.phase !== "LOBBY" && room.phase !== "GAME_OVER") {
      const patchKeys = Object.keys(patch);
      const onlyLiveSafe = patchKeys.every(
        (k) => k === "streamerMode" || k === "language"
      );
      if (onlyLiveSafe && patchKeys.length > 0) {
        const prevLang = room.settings.language;
        room.settings = sanitizeSettings(room.settings, patch);
        if (room.settings.language !== prevLang) {
          room.usedWords.clear();
          if (room.phase === "WORD_SELECT") {
            room.wordOptions = this.pickWordOptions(room);
          }
          this.pushSystemMessage(
            room,
            `Dictionary language switched to ${(room.settings.language || "en").toUpperCase()}.`
          );
        }
        this.broadcastRoomState(room);
        return {};
      }
      return { error: "Settings can only be edited between games." };
    }
    room.settings = sanitizeSettings(room.settings, patch);
    this.pushSystemMessage(room, "Room settings updated.");
    this.broadcastRoomState(room);
    return {};
  }
  // --- TikTok LIVE Integration (Host Only) ---
  async connectTikTok(socketId, username, isTestMode) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { ok: false, error: "Only the lobby owner can connect TikTok LIVE." };
    }
    const result = await room.tiktokBridge.connect(username, isTestMode);
    if (result.ok) {
      this.pushSystemMessage(
        room,
        isTestMode ? `TikTok Test Simulator connected as @${result.status.username}.` : `Connected to TikTok LIVE (@${result.status.username}). Chat answers are now active!`
      );
      this.broadcastRoomState(room);
    }
    return result;
  }
  disconnectTikTok(socketId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { ok: false, error: "Only the lobby owner can disconnect TikTok LIVE." };
    }
    room.tiktokBridge.disconnect(true);
    this.pushSystemMessage(room, "TikTok LIVE disconnected.");
    this.broadcastRoomState(room);
    return { ok: true };
  }
  injectTikTokTestChat(socketId, nickname, comment, profilePictureUrl, uniqueId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { ok: false, error: "Only the lobby owner can send simulated TikTok chat." };
    }
    const status = room.tiktokBridge.getStatus();
    if (!status.connected) {
      return { ok: false, error: "Connect TikTok LIVE or Test Simulator first." };
    }
    const cleanNick = String(nickname || "viewer").trim().slice(0, 28) || "viewer";
    const cleanUid = String(uniqueId || cleanNick).trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.]/g, "") || "viewer";
    room.tiktokBridge.injectChat({
      uniqueId: cleanUid,
      nickname: cleanNick,
      comment,
      profilePictureUrl
    });
    return { ok: true };
  }
  injectTikTokWebhook(roomId, ownerUserId, payload) {
    const room = this.rooms.get(roomId.trim().toUpperCase());
    if (!room) return { ok: false, error: "Room not found." };
    if (room.ownerId !== ownerUserId) {
      return { ok: false, error: "Only the room owner can push TikTok webhook events." };
    }
    room.tiktokBridge.injectChat(payload);
    return { ok: true };
  }
  /**
   * Forward incoming site-wide TikFinity / BetterTok / TikTok webhook chat messages
   * strictly into matching active InkStream rooms (scoped by roomId, ownerSessionId, or streamerHandle).
   */
  injectExternalWebhookChat(target, payload) {
    const targetObj = typeof target === "string" ? { streamerHint: target } : target || {};
    const cleanRoomId = String(targetObj.roomId || "").trim().toUpperCase();
    const cleanSessionId = String(targetObj.sessionId || "").trim().toLowerCase();
    const cleanHint = String(targetObj.streamerHint || "").trim().replace(/^@+/, "").toLowerCase();
    if (!cleanRoomId && !cleanSessionId && !cleanHint) {
      return 0;
    }
    let forwarded = 0;
    for (const room of this.rooms.values()) {
      const status = room.tiktokBridge.getStatus();
      const roomHandle = String(status.username || "").trim().replace(/^@+/, "").toLowerCase();
      const matchesRoomId = Boolean(cleanRoomId && room.id === cleanRoomId);
      const matchesSession = Boolean(
        cleanSessionId && room.ownerSessionId && room.ownerSessionId.toLowerCase() === cleanSessionId
      );
      const matchesHandle = Boolean(
        status.connected && cleanHint && roomHandle && roomHandle === cleanHint
      );
      if (matchesRoomId || matchesSession || matchesHandle) {
        room.tiktokBridge.injectChat(payload);
        forwarded += 1;
      }
    }
    return forwarded;
  }
  handleIncomingTikTokChat(room, chat) {
    const comment = chat.comment.trim().slice(0, 160);
    if (!comment) return;
    if (room.phase === "DRAWING" && room.secretWord) {
      if (!room.hasFirstStroke) {
        if (doesTikTokCommentMatchWord(comment, room.secretWord) || isCloseGuess(comment, room.secretWord)) {
          return;
        }
      } else {
        const existing = room.tiktokLeaderboard.get(chat.uniqueId);
        if (doesTikTokCommentMatchWord(comment, room.secretWord)) {
          if (existing?.hasGuessed) {
            return;
          }
          room.turnTikTokGuessOrder += 1;
          const elapsedSec = Math.max(
            0.5,
            Number(((Date.now() - room.turnStartedAt) / 1e3).toFixed(1))
          );
          const timeRatio = clamp(room.timeRemaining / Math.max(1, room.settings.drawTime), 0, 1);
          const speedBonus = Math.round(timeRatio * 250);
          const orderBonus = Math.max(0, 150 - (room.turnTikTokGuessOrder - 1) * 25);
          const points = 150 + speedBonus + orderBonus;
          const nextEntry = existing ? {
            ...existing,
            nickname: chat.nickname || existing.nickname,
            profilePictureUrl: chat.profilePictureUrl || existing.profilePictureUrl,
            score: existing.score + points,
            roundScore: existing.roundScore + points,
            wordsGuessed: existing.wordsGuessed + 1,
            hasGuessed: true,
            lastGuessSec: elapsedSec
          } : {
            uniqueId: chat.uniqueId,
            nickname: chat.nickname,
            profilePictureUrl: chat.profilePictureUrl,
            score: points,
            roundScore: points,
            wordsGuessed: 1,
            hasGuessed: true,
            lastGuessSec: elapsedSec
          };
          room.tiktokLeaderboard.set(chat.uniqueId, nextEntry);
          room.tiktokBridge.incrementMatchedGuess();
          if (room.drawerId && room.turnDrawerTikTokBonusAwarded < 280) {
            const drawer = room.players.get(room.drawerId);
            if (drawer) {
              const bonus = Math.min(40, 280 - room.turnDrawerTikTokBonusAwarded);
              room.turnDrawerTikTokBonusAwarded += bonus;
              drawer.score += bonus;
              drawer.roundScore += bonus;
              room.turnScoreDeltas.set(
                drawer.id,
                (room.turnScoreDeltas.get(drawer.id) ?? 0) + bonus
              );
              const drawerAnalytics = this.ensurePlayerAnalytics(
                room,
                drawer.id,
                drawer.username,
                drawer.avatar
              );
              drawerAnalytics.drawerPointsTotal += bonus;
              drawerAnalytics.totalScore = drawer.score;
            }
          }
          room.tiktokChat.push({
            id: crypto2.randomBytes(6).toString("hex"),
            uniqueId: chat.uniqueId,
            nickname: chat.nickname,
            profilePictureUrl: chat.profilePictureUrl,
            text: `Guessed the word! (+${points} pts)`,
            isCorrect: true,
            pointsAwarded: points,
            timestamp: Date.now()
          });
          if (room.tiktokChat.length > 40) room.tiktokChat.shift();
          this.pushChatMessage(room, {
            id: crypto2.randomBytes(6).toString("hex"),
            type: "correct",
            text: `@${chat.nickname} (TikTok) guessed the word! (+${points} pts)`,
            timestamp: Date.now()
          });
          this.io.to(room.id).emit("game:sound", { sound: "correct" });
          this.broadcastRoomState(room);
          this.emitAnalyticsToOwner(room);
          return;
        }
        if (isCloseGuess(comment, room.secretWord)) {
          return;
        }
      }
    }
    room.tiktokChat.push({
      id: crypto2.randomBytes(6).toString("hex"),
      uniqueId: chat.uniqueId,
      nickname: chat.nickname,
      profilePictureUrl: chat.profilePictureUrl,
      text: comment,
      isCorrect: false,
      timestamp: Date.now()
    });
    if (room.tiktokChat.length > 40) room.tiktokChat.shift();
    this.broadcastRoomState(room);
  }
  kickPlayer(socketId, targetUserId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { error: "Only the lobby owner can kick players." };
    }
    if (targetUserId === userId) {
      return { error: "You cannot kick yourself." };
    }
    const target = room.players.get(targetUserId);
    if (!target) return { error: "Player not found." };
    const targetSocket = this.io.sockets.get(target.socketId);
    if (targetSocket) {
      targetSocket.emit("room:kicked", { reason: "Removed by the room owner." });
      this.leaveCurrentRoom(target.socketId);
    } else {
      room.players.delete(targetUserId);
      this.broadcastRoomState(room);
    }
    return {};
  }
  startGame(socketId, soloPractice = false) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { error: "Only the lobby owner can start the game." };
    }
    const connected = this.getConnectedPlayers(room);
    const tiktokConnected = room.tiktokBridge.getStatus().connected;
    if (connected.length < 2 && !soloPractice && !tiktokConnected) {
      return {
        error: "Invite at least 1 friend, connect TikTok LIVE, or click Solo Practice to sketch now."
      };
    }
    this.clearTimer(room);
    room.isSoloMode = connected.length === 1;
    room.currentRound = 1;
    room.turnNumber = 0;
    room.usedWords.clear();
    room.turnSummary = null;
    room.commands = [];
    room.hasFirstStroke = false;
    room.redoStack = [];
    room.artworks = [];
    room.tiktokLeaderboard.clear();
    room.tiktokChat = [];
    for (const p of room.players.values()) {
      p.score = 0;
      p.roundScore = 0;
      p.hasGuessed = false;
      p.isDrawing = false;
    }
    room.drawOrder = connected.map((p) => p.id);
    room.drawOrderIndex = 0;
    this.pushSystemMessage(
      room,
      room.isSoloMode && tiktokConnected ? `Live Stream Game started! TikTok chat can guess every drawing.` : room.isSoloMode ? "Solo Practice started! Pick a word and sketch away." : `Game started! ${room.settings.rounds} rounds \xB7 ${room.settings.drawTime}s per turn.`
    );
    this.beginNextTurn(room);
    return {};
  }
  finishSoloTurnEarly(socketId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase === "DRAWING" && room.drawerId === userId && room.isSoloMode) {
      this.finishTurn(room, "solo_finished");
    }
  }
  returnToLobby(socketId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { error: "Not in a room." };
    const { room, userId } = ctx;
    if (room.ownerId !== userId) {
      return { error: "Only the lobby owner can reset the room." };
    }
    this.clearTimer(room);
    room.phase = "LOBBY";
    room.drawerId = null;
    room.secretWord = null;
    room.wordOptions = [];
    room.turnSummary = null;
    room.commands = [];
    room.hasFirstStroke = false;
    room.redoStack = [];
    room.timeRemaining = 0;
    for (const p of room.players.values()) {
      p.isDrawing = false;
      p.hasGuessed = false;
      p.roundScore = 0;
    }
    this.broadcastRoomState(room);
    return {};
  }
  selectWord(socketId, wordIndex) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "WORD_SELECT" || room.drawerId !== userId) return;
    if (!Number.isInteger(wordIndex) || wordIndex < 0 || wordIndex >= room.wordOptions.length) {
      return;
    }
    this.startDrawingPhase(room, room.wordOptions[wordIndex]);
  }
  handleCanvasCommand(socketId, rawCommand) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "DRAWING" || room.drawerId !== userId) return;
    const cmd = sanitizeCanvasCommand(rawCommand);
    if (!cmd) return;
    if (room.commands.some((existing) => existing.id === cmd.id)) return;
    if (room.commands.length >= 1500) return;
    room.commands.push(cmd);
    room.redoStack = [];
    room.totalStrokesDrawn += 1;
    const isVisibleMark = cmd.kind === "fill" && cmd.color.toUpperCase() !== "#FFFFFF" || cmd.kind === "stroke" && cmd.tool !== "eraser" && cmd.color.toUpperCase() !== "#FFFFFF";
    if (isVisibleMark) {
      this.markFirstStrokeIfNeeded(room);
    }
    const senderSocket = this.io.sockets.get(socketId);
    if (senderSocket) {
      senderSocket.to(room.id).emit("canvas:command", cmd);
    }
  }
  handleLiveStrokeSegment(socketId, payload) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "DRAWING" || room.drawerId !== userId) return;
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.points)) return;
    const validTools = ["pencil", "eraser"];
    if (!validTools.includes(payload.tool)) return;
    const color = HEX_COLOR_RE2.test(payload.color) ? payload.color : "#0F172A";
    const size = clamp(Number(payload.size) || 6, 1, 48);
    const seed = Math.floor(Math.abs(Number(payload.seed) || 1337)) % 1e6;
    const points = payload.points.slice(0, 64).filter((p) => typeof p?.x === "number" && typeof p?.y === "number").map((p) => ({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) }));
    if (points.length === 0) return;
    if (payload.tool !== "eraser" && color.toUpperCase() !== "#FFFFFF") {
      this.markFirstStrokeIfNeeded(room);
    }
    const senderSocket = this.io.sockets.get(socketId);
    if (senderSocket) {
      senderSocket.to(room.id).emit("canvas:live-segment", {
        strokeId: String(payload.strokeId).slice(0, 64),
        tool: payload.tool,
        color: payload.tool === "eraser" ? "#FFFFFF" : color,
        size,
        seed,
        points
      });
    }
  }
  handleCanvasUndo(socketId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "DRAWING" || room.drawerId !== userId) return;
    const popped = room.commands.pop();
    if (!popped) return;
    room.redoStack.push(popped);
    this.io.to(room.id).emit("canvas:sync", {
      commands: room.commands,
      canUndo: room.commands.length > 0,
      canRedo: room.redoStack.length > 0
    });
  }
  handleCanvasRedo(socketId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "DRAWING" || room.drawerId !== userId) return;
    const restored = room.redoStack.pop();
    if (!restored) return;
    room.commands.push(restored);
    this.io.to(room.id).emit("canvas:sync", {
      commands: room.commands,
      canUndo: room.commands.length > 0,
      canRedo: room.redoStack.length > 0
    });
  }
  handleCanvasClear(socketId) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "DRAWING" || room.drawerId !== userId) return;
    room.commands = [];
    room.redoStack = [];
    this.io.to(room.id).emit("canvas:sync", {
      commands: [],
      canUndo: false,
      canRedo: false
    });
  }
  handleChatMessage(socketId, rawText) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    const player = room.players.get(userId);
    if (!player) return;
    if (typeof rawText !== "string") return;
    const text = rawText.trim().slice(0, 160);
    if (!text) return;
    const analytics = this.ensurePlayerAnalytics(
      room,
      player.id,
      player.username,
      player.avatar
    );
    analytics.messagesSent += 1;
    room.totalChatMessages += 1;
    if (room.phase === "DRAWING" && room.secretWord) {
      room.turnChatCount += 1;
      if (room.drawerId === userId) {
        if (text.toLowerCase().includes(room.secretWord.toLowerCase())) {
          this.io.to(socketId).emit("game:close-guess", {
            guess: "",
            message: "You are drawing \u2014 do not type the secret word in chat."
          });
          return;
        }
        this.pushChatMessage(room, {
          id: crypto2.randomBytes(6).toString("hex"),
          type: "chat",
          senderId: player.id,
          senderName: player.username,
          text,
          timestamp: Date.now()
        });
        this.emitAnalyticsToOwner(room);
        return;
      }
      if (player.hasGuessed) {
        const msg = {
          id: crypto2.randomBytes(6).toString("hex"),
          type: "guessed-chat",
          senderId: player.id,
          senderName: player.username,
          text,
          timestamp: Date.now()
        };
        for (const p of room.players.values()) {
          if (p.connected && (p.hasGuessed || p.id === room.drawerId)) {
            this.io.to(p.socketId).emit("chat:message", msg);
          }
        }
        this.emitAnalyticsToOwner(room);
        return;
      }
      if (!room.hasFirstStroke) {
        this.io.to(socketId).emit("game:close-guess", {
          guess: "",
          message: "Wait for the first stroke \u2014 guesses do not count until drawing starts."
        });
        this.emitAnalyticsToOwner(room);
        return;
      }
      analytics.guessesAttempted += 1;
      const normalizedGuess = normalizeGuessText(text);
      const normalizedTarget = normalizeGuessText(room.secretWord);
      if (normalizedGuess === normalizedTarget) {
        player.hasGuessed = true;
        room.turnGuessOrder += 1;
        const elapsedSec = Math.max(
          0.5,
          Number(((Date.now() - room.turnStartedAt) / 1e3).toFixed(1))
        );
        const timeRatio = clamp(room.timeRemaining / Math.max(1, room.settings.drawTime), 0, 1);
        const speedBonus = Math.round(timeRatio * 250);
        const orderBonus = Math.max(0, 150 - (room.turnGuessOrder - 1) * 35);
        const guessPoints = 150 + speedBonus + orderBonus;
        player.score += guessPoints;
        player.roundScore += guessPoints;
        room.turnScoreDeltas.set(
          player.id,
          (room.turnScoreDeltas.get(player.id) ?? 0) + guessPoints
        );
        analytics.guessesCorrect += 1;
        analytics.guessTimesSec.push(elapsedSec);
        analytics.totalScore = player.score;
        room.turnGuessTimes.set(player.id, {
          username: player.username,
          sec: elapsedSec
        });
        if (room.drawerId) {
          const drawer = room.players.get(room.drawerId);
          if (drawer) {
            const eligible = Math.max(1, this.getConnectedPlayers(room).length - 1);
            const drawerBonus = Math.max(45, Math.round(280 / eligible));
            drawer.score += drawerBonus;
            drawer.roundScore += drawerBonus;
            room.turnScoreDeltas.set(
              drawer.id,
              (room.turnScoreDeltas.get(drawer.id) ?? 0) + drawerBonus
            );
            const drawerAnalytics = this.ensurePlayerAnalytics(
              room,
              drawer.id,
              drawer.username,
              drawer.avatar
            );
            drawerAnalytics.drawerPointsTotal += drawerBonus;
            drawerAnalytics.totalScore = drawer.score;
          }
        }
        this.pushChatMessage(room, {
          id: crypto2.randomBytes(6).toString("hex"),
          type: "correct",
          senderId: player.id,
          senderName: player.username,
          text: `${player.username} guessed the word! (+${guessPoints} pts)`,
          timestamp: Date.now()
        });
        this.io.to(room.id).emit("game:sound", { sound: "correct" });
        this.broadcastRoomState(room);
        this.emitAnalyticsToOwner(room);
        this.checkAllGuessed(room);
        return;
      }
      if (isCloseGuess(normalizedGuess, normalizedTarget)) {
        this.io.to(socketId).emit("game:close-guess", {
          guess: text,
          message: `"${text}" is close! Keep going.`
        });
        this.io.to(socketId).emit("game:sound", { sound: "close" });
        this.emitAnalyticsToOwner(room);
        return;
      }
    }
    this.pushChatMessage(room, {
      id: crypto2.randomBytes(6).toString("hex"),
      type: "chat",
      senderId: player.id,
      senderName: player.username,
      text,
      timestamp: Date.now()
    });
    this.emitAnalyticsToOwner(room);
  }
  handleReaction(socketId, reaction) {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, userId } = ctx;
    if (room.phase !== "DRAWING" && room.phase !== "TURN_SUMMARY") return;
    if (room.drawerId === userId) return;
    if (reaction !== "like" && reaction !== "dislike") return;
    const prev = room.reactions.get(userId);
    if (prev === reaction) return;
    room.reactions.set(userId, reaction);
    const voter = room.players.get(userId);
    if (voter) {
      const voterAnalytics = this.ensurePlayerAnalytics(
        room,
        voter.id,
        voter.username,
        voter.avatar
      );
      if (!prev) voterAnalytics.reactionsGiven += 1;
    }
    if (room.drawerId) {
      const drawer = room.players.get(room.drawerId);
      if (drawer) {
        const drawerAnalytics = this.ensurePlayerAnalytics(
          room,
          drawer.id,
          drawer.username,
          drawer.avatar
        );
        if (prev === "like")
          drawerAnalytics.likesReceived = Math.max(0, drawerAnalytics.likesReceived - 1);
        if (prev === "dislike")
          drawerAnalytics.dislikesReceived = Math.max(0, drawerAnalytics.dislikesReceived - 1);
        if (reaction === "like") drawerAnalytics.likesReceived += 1;
        if (reaction === "dislike") drawerAnalytics.dislikesReceived += 1;
      }
    }
    if (room.phase === "TURN_SUMMARY" && room.turnSummary) {
      let likes = 0;
      let dislikes = 0;
      for (const r of room.reactions.values()) {
        if (r === "like") likes += 1;
        if (r === "dislike") dislikes += 1;
      }
      room.turnSummary.artwork.likes = likes;
      room.turnSummary.artwork.dislikes = dislikes;
      const latestHistory = room.roundHistory[0];
      if (latestHistory && latestHistory.artworkId === room.turnSummary.artwork.id) {
        latestHistory.likes = likes;
        latestHistory.dislikes = dislikes;
      }
    }
    this.broadcastRoomState(room);
    this.emitAnalyticsToOwner(room);
  }
  getAnalyticsForRoom(roomId, requesterUserId) {
    const room = this.rooms.get(roomId.toUpperCase());
    if (!room) return null;
    if (room.ownerId !== requesterUserId) return null;
    return this.buildAnalyticsSnapshot(room);
  }
  buildAnalyticsSnapshot(room) {
    const allGuessTimes = [];
    let totalEligible = 0;
    let totalCorrect = 0;
    for (const h of room.roundHistory) {
      totalEligible += h.eligibleGuessers;
      totalCorrect += h.correctGuessers;
    }
    const playerMetrics = [];
    for (const a of room.playerAnalytics.values()) {
      for (const t of a.guessTimesSec) allGuessTimes.push(t);
      const avgGuessTimeSec2 = a.guessTimesSec.length > 0 ? Number(
        (a.guessTimesSec.reduce((sum, v) => sum + v, 0) / a.guessTimesSec.length).toFixed(1)
      ) : null;
      const guessAccuracy = a.guessesAttempted > 0 ? Math.round(a.guessesCorrect / a.guessesAttempted * 100) : 0;
      const avgPointsAsDrawer = a.turnsDrawn > 0 ? Math.round(a.drawerPointsTotal / a.turnsDrawn) : 0;
      const rawActivity = a.guessesCorrect * 22 + a.turnsDrawn * 25 + Math.min(a.messagesSent, 20) * 2 + a.reactionsGiven * 6;
      const engagementIndex = clamp(Math.round(rawActivity), 0, 100);
      playerMetrics.push({
        playerId: a.playerId,
        username: a.username,
        avatar: a.avatar,
        totalScore: room.players.get(a.playerId)?.score ?? a.totalScore,
        turnsDrawn: a.turnsDrawn,
        avgPointsAsDrawer,
        guessesAttempted: a.guessesAttempted,
        guessesCorrect: a.guessesCorrect,
        guessAccuracy,
        avgGuessTimeSec: avgGuessTimeSec2,
        messagesSent: a.messagesSent,
        reactionsGiven: a.reactionsGiven,
        likesReceived: a.likesReceived,
        dislikesReceived: a.dislikesReceived,
        engagementIndex
      });
    }
    playerMetrics.sort((a, b) => b.totalScore - a.totalScore);
    const overallGuessRate = totalEligible > 0 ? Math.round(totalCorrect / totalEligible * 100) : 0;
    const avgGuessTimeSec = allGuessTimes.length > 0 ? Number(
      (allGuessTimes.reduce((s, v) => s + v, 0) / allGuessTimes.length).toFixed(1)
    ) : null;
    const completedRounds = new Set(room.roundHistory.map((r) => r.roundNumber)).size;
    return {
      roomId: room.id,
      roomName: room.settings.name,
      createdAt: room.createdAt,
      totalRoundsCompleted: completedRounds,
      totalTurnsCompleted: room.roundHistory.length,
      overallGuessRate,
      avgGuessTimeSec,
      totalChatMessages: room.totalChatMessages,
      totalStrokesDrawn: room.totalStrokesDrawn,
      activePlayersCount: this.getConnectedPlayers(room).length,
      peakPlayersCount: room.peakPlayersCount,
      playerMetrics,
      roundHistory: room.roundHistory
    };
  }
  emitAnalyticsToOwner(room) {
    const owner = room.players.get(room.ownerId);
    if (!owner || !owner.connected) return;
    const snapshot = this.buildAnalyticsSnapshot(room);
    this.io.to(owner.socketId).emit("room:analytics", snapshot);
  }
  beginNextTurn(room) {
    this.clearTimer(room);
    const connectedIds = new Set(this.getConnectedPlayers(room).map((p) => p.id));
    while (room.drawOrderIndex < room.drawOrder.length && !connectedIds.has(room.drawOrder[room.drawOrderIndex])) {
      room.drawOrderIndex += 1;
    }
    if (room.drawOrderIndex >= room.drawOrder.length) {
      room.currentRound += 1;
      if (room.currentRound > room.settings.rounds) {
        this.finishGame(room);
        return;
      }
      room.drawOrder = this.getConnectedPlayers(room).map((p) => p.id);
      room.drawOrderIndex = 0;
      if (room.drawOrder.length === 0) {
        this.finishGame(room);
        return;
      }
      this.pushSystemMessage(room, `Round ${room.currentRound} of ${room.settings.rounds} begins!`);
    }
    const drawerId = room.drawOrder[room.drawOrderIndex];
    room.drawOrderIndex += 1;
    room.turnNumber += 1;
    room.drawerId = drawerId;
    room.secretWord = null;
    room.revealedIndices.clear();
    room.commands = [];
    room.hasFirstStroke = false;
    room.redoStack = [];
    room.turnSummary = null;
    room.reactions.clear();
    room.turnGuessTimes.clear();
    room.turnChatCount = 0;
    room.turnScoreDeltas.clear();
    room.turnGuessOrder = 0;
    room.turnTikTokGuessOrder = 0;
    room.turnDrawerTikTokBonusAwarded = 0;
    for (const p of room.players.values()) {
      p.isDrawing = p.id === drawerId;
      p.hasGuessed = false;
      p.roundScore = 0;
    }
    for (const tk of room.tiktokLeaderboard.values()) {
      tk.hasGuessed = false;
      tk.roundScore = 0;
    }
    room.wordOptions = this.pickWordOptions(room);
    room.phase = "WORD_SELECT";
    room.timeRemaining = WORD_SELECT_SECONDS;
    room.phaseTotalTime = WORD_SELECT_SECONDS;
    const drawer = room.players.get(drawerId);
    this.pushSystemMessage(room, `${drawer?.username ?? "Artist"} is choosing a word...`);
    this.broadcastRoomState(room);
    room.timer = setInterval(() => {
      room.timeRemaining -= 1;
      if (room.timeRemaining <= 0) {
        const langPool = getInkStreamWords(room.settings.language);
        const autoWord = room.wordOptions[Math.floor(Math.random() * room.wordOptions.length)] ?? langPool[0] ?? (room.settings.language === "en" ? DEFAULT_WORDS[0] : "word");
        this.startDrawingPhase(room, autoWord);
      } else {
        this.io.to(room.id).emit("game:tick", {
          timeRemaining: room.timeRemaining,
          maskedWord: ""
        });
        this.emitStreamerPopupState(room);
      }
    }, 1e3);
  }
  startDrawingPhase(room, word) {
    this.clearTimer(room);
    room.secretWord = word;
    room.usedWords.add(word.toLowerCase());
    room.wordOptions = [];
    room.revealedIndices.clear();
    room.phase = "DRAWING";
    room.hasFirstStroke = false;
    room.timeRemaining = room.settings.drawTime;
    room.phaseTotalTime = room.settings.drawTime;
    room.turnStartedAt = Date.now();
    if (room.drawerId) {
      const drawer = room.players.get(room.drawerId);
      if (drawer) {
        const a = this.ensurePlayerAnalytics(room, drawer.id, drawer.username, drawer.avatar);
        a.turnsDrawn += 1;
      }
    }
    this.io.to(room.id).emit("game:sound", { sound: "round_start" });
    this.broadcastRoomState(room);
    const hintRevealTimes = [];
    const total = room.settings.drawTime;
    if (room.settings.hintsCount >= 1) hintRevealTimes.push(Math.floor(total * 0.5));
    if (room.settings.hintsCount >= 2) hintRevealTimes.push(Math.floor(total * 0.25));
    if (room.settings.hintsCount >= 3) hintRevealTimes.push(Math.floor(total * 0.12));
    room.timer = setInterval(() => {
      room.timeRemaining -= 1;
      if (hintRevealTimes.includes(room.timeRemaining)) {
        this.revealOneLetter(room);
      }
      if (room.timeRemaining <= 0) {
        this.finishTurn(room, "time_up");
        return;
      }
      this.io.to(room.id).emit("game:tick", {
        timeRemaining: room.timeRemaining,
        maskedWord: this.buildMaskedWord(room)
      });
      this.emitStreamerPopupState(room);
    }, 1e3);
  }
  finishTurn(room, reason) {
    this.clearTimer(room);
    const word = room.secretWord ?? room.wordOptions[0] ?? getInkStreamWords(room.settings.language)[0] ?? "sketch";
    const drawer = room.drawerId ? room.players.get(room.drawerId) : void 0;
    let likes = 0;
    let dislikes = 0;
    for (const r of room.reactions.values()) {
      if (r === "like") likes += 1;
      if (r === "dislike") dislikes += 1;
    }
    const artwork = {
      id: `art_${crypto2.randomBytes(6).toString("hex")}`,
      roomId: room.id,
      roundNumber: room.currentRound,
      turnNumber: room.turnNumber,
      word,
      drawerId: room.drawerId ?? "",
      drawerName: drawer?.username ?? "Artist",
      drawerAvatar: drawer?.avatar ?? { color: "#2563EB", eyes: 0, mouth: 0, accessory: 0 },
      commands: [...room.commands],
      createdAt: Date.now(),
      likes,
      dislikes
    };
    room.artworks.unshift(artwork);
    if (room.artworks.length > 30) room.artworks.length = 30;
    const scoreDeltas = Array.from(room.players.values()).filter((p) => p.connected || room.turnScoreDeltas.has(p.id)).map((p) => ({
      playerId: p.id,
      username: p.username,
      points: room.turnScoreDeltas.get(p.id) ?? 0
    })).sort((a, b) => b.points - a.points);
    const eligibleGuessers = Math.max(
      0,
      this.getConnectedPlayers(room).filter((p) => p.id !== room.drawerId).length
    );
    const guessList = Array.from(room.turnGuessTimes.values()).sort((a, b) => a.sec - b.sec);
    const fastest = guessList[0] ?? null;
    const avgSec = guessList.length > 0 ? Number((guessList.reduce((s, g) => s + g.sec, 0) / guessList.length).toFixed(1)) : null;
    const guessRate = eligibleGuessers > 0 ? Math.round(guessList.length / eligibleGuessers * 100) : 0;
    const historyEntry = {
      turnNumber: room.turnNumber,
      roundNumber: room.currentRound,
      word,
      drawerId: room.drawerId ?? "",
      drawerName: drawer?.username ?? "Artist",
      startedAt: room.turnStartedAt || Date.now(),
      endedAt: Date.now(),
      durationSec: Math.max(
        1,
        Math.round((Date.now() - (room.turnStartedAt || Date.now())) / 1e3)
      ),
      eligibleGuessers,
      correctGuessers: guessList.length,
      guessRate,
      fastestGuesserName: fastest?.username ?? null,
      fastestGuessSec: fastest?.sec ?? null,
      averageGuessSec: avgSec,
      strokeCount: room.commands.length,
      chatMessagesCount: room.turnChatCount,
      likes,
      dislikes,
      artworkId: artwork.id,
      scoreDeltas
    };
    room.roundHistory.unshift(historyEntry);
    try {
      store.logRoundAnalytics(room.id, room.settings.name, room.ownerId, historyEntry);
    } catch {
    }
    room.phase = "TURN_SUMMARY";
    room.timeRemaining = TURN_SUMMARY_SECONDS;
    room.phaseTotalTime = TURN_SUMMARY_SECONDS;
    room.turnSummary = {
      word,
      drawerId: room.drawerId ?? "",
      drawerName: drawer?.username ?? "Artist",
      reason,
      scoreDeltas,
      artwork
    };
    this.pushSystemMessage(room, `The word was "${word}"!`);
    this.io.to(room.id).emit("game:sound", { sound: "turn_end" });
    this.broadcastRoomState(room);
    this.emitAnalyticsToOwner(room);
    room.timer = setInterval(() => {
      room.timeRemaining -= 1;
      if (room.timeRemaining <= 0) {
        this.beginNextTurn(room);
      } else {
        this.io.to(room.id).emit("game:tick", {
          timeRemaining: room.timeRemaining,
          maskedWord: word
        });
        this.emitStreamerPopupState(room);
      }
    }, 1e3);
  }
  finishGame(room) {
    this.clearTimer(room);
    room.phase = "GAME_OVER";
    room.hasFirstStroke = false;
    room.drawerId = null;
    room.secretWord = null;
    room.wordOptions = [];
    room.timeRemaining = 0;
    room.phaseTotalTime = 0;
    const ranked = this.getConnectedPlayers(room).sort((a, b) => b.score - a.score);
    const topScore = ranked[0]?.score ?? 0;
    for (const p of ranked) {
      const a = room.playerAnalytics.get(p.id);
      const won = !room.isSoloMode && ranked.length >= 2 && p.score === topScore && topScore > 0;
      store.recordGameResult(p.id, p.score, won, a?.guessesCorrect ?? 0);
    }
    if (ranked[0]) {
      this.pushSystemMessage(
        room,
        `Game over! ${ranked[0].username} finished #1 with ${ranked[0].score} pts.`
      );
    }
    this.io.to(room.id).emit("game:sound", { sound: "victory" });
    this.broadcastRoomState(room);
    this.emitAnalyticsToOwner(room);
  }
  checkAllGuessed(room) {
    if (room.tiktokBridge.getStatus().connected) return;
    const guessers = this.getConnectedPlayers(room).filter((p) => p.id !== room.drawerId);
    if (guessers.length === 0) return;
    if (guessers.every((p) => p.hasGuessed)) {
      this.finishTurn(room, "all_guessed");
    }
  }
  pickWordOptions(room) {
    let pool2 = [];
    if (room.settings.customWordsOnly && room.settings.customWords.length >= 2) {
      pool2 = [...room.settings.customWords];
    } else {
      pool2 = [...getInkStreamWords(room.settings.language), ...room.settings.customWords];
    }
    const fresh = pool2.filter((w) => !room.usedWords.has(w.toLowerCase()));
    const source = fresh.length >= room.settings.wordChoices ? fresh : pool2;
    const shuffled = [...source].sort(() => Math.random() - 0.5);
    const unique = [];
    for (const w of shuffled) {
      if (!unique.includes(w)) unique.push(w);
      if (unique.length >= room.settings.wordChoices) break;
    }
    return unique;
  }
  revealOneLetter(room) {
    const word = room.secretWord;
    if (!word) return;
    const candidates = [];
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      if (ch !== " " && ch !== "-" && !room.revealedIndices.has(i)) {
        candidates.push(i);
      }
    }
    const maxRevealed = Math.max(1, Math.floor(word.replace(/[^a-zA-Z0-9]/g, "").length * 0.45));
    if (candidates.length === 0 || room.revealedIndices.size >= maxRevealed) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    room.revealedIndices.add(pick);
  }
  buildMaskedWord(room) {
    if (!room.secretWord) return "";
    return room.secretWord.split("").map((ch, idx) => {
      if (ch === " ") return "  ";
      if (ch === "-") return "-";
      return room.revealedIndices.has(idx) ? ch.toUpperCase() : "_";
    }).join(" ");
  }
  getWordLengthHints(word) {
    if (!word) return [];
    return word.split(" ").map((seg) => seg.length);
  }
  pushSystemMessage(room, text) {
    this.pushChatMessage(room, {
      id: crypto2.randomBytes(6).toString("hex"),
      type: "system",
      text,
      timestamp: Date.now()
    });
  }
  pushChatMessage(room, msg) {
    room.messages.push(msg);
    if (room.messages.length > 100) {
      room.messages.shift();
    }
    this.io.to(room.id).emit("chat:message", msg);
  }
  buildStreamerPopupState(room) {
    const isStreamerTurn = room.drawerId === room.ownerId;
    const drawer = room.drawerId ? room.players.get(room.drawerId) : void 0;
    return {
      roomId: room.id,
      roomName: room.settings.name,
      phase: room.phase,
      currentRound: room.currentRound,
      totalRounds: room.settings.rounds,
      isStreamerTurn,
      drawerName: drawer?.username ?? "Waiting",
      wordOptions: isStreamerTurn && room.phase === "WORD_SELECT" ? room.wordOptions : [],
      secretWord: isStreamerTurn && (room.phase === "DRAWING" || room.phase === "TURN_SUMMARY") ? room.secretWord : room.phase === "TURN_SUMMARY" ? room.secretWord : null,
      timeRemaining: room.timeRemaining
    };
  }
  emitStreamerPopupState(room) {
    const popupState = this.buildStreamerPopupState(room);
    this.io.to(`streamer:${room.id}`).emit("streamer:state", popupState);
  }
  broadcastRoomState(room) {
    for (const player of room.players.values()) {
      if (!player.connected) continue;
      const clientState = this.buildClientStateForPlayer(room, player.id);
      this.io.to(player.socketId).emit("room:state", clientState);
    }
    this.emitStreamerPopupState(room);
  }
  buildClientStateForPlayer(room, playerId) {
    const isOwner = room.ownerId === playerId;
    const isDrawer = room.drawerId === playerId;
    const hideOnMainStreamScreen = room.settings.streamerMode && isOwner && isDrawer;
    const revealSecret = room.phase === "TURN_SUMMARY" || isDrawer && !hideOnMainStreamScreen;
    const revealWordOptions = isDrawer && room.phase === "WORD_SELECT" && !hideOnMainStreamScreen;
    const sortedPlayers = Array.from(room.players.values()).filter((p) => p.connected).sort((a, b) => b.score - a.score);
    const sortedTikTokLeaderboard = Array.from(room.tiktokLeaderboard.values()).sort(
      (a, b) => b.score - a.score || b.wordsGuessed - a.wordsGuessed
    );
    return {
      id: room.id,
      ownerId: room.ownerId,
      streamerSecret: isOwner ? room.streamerSecret : null,
      settings: room.settings,
      phase: room.phase,
      currentRound: room.currentRound,
      totalRounds: room.settings.rounds,
      turnNumber: room.turnNumber,
      drawerId: room.drawerId,
      maskedWord: room.phase === "DRAWING" ? this.buildMaskedWord(room) : room.phase === "TURN_SUMMARY" ? room.secretWord ?? "" : "",
      wordLengthHint: this.getWordLengthHints(room.secretWord),
      secretWord: revealSecret ? room.secretWord : null,
      wordOptions: revealWordOptions ? room.wordOptions : [],
      timeRemaining: room.timeRemaining,
      phaseTotalTime: room.phaseTotalTime,
      players: sortedPlayers,
      messages: room.messages.slice(-60),
      commands: room.commands,
      hasFirstStroke: room.hasFirstStroke,
      canUndo: room.commands.length > 0,
      canRedo: room.redoStack.length > 0,
      turnSummary: room.turnSummary,
      artworks: room.artworks,
      myReaction: room.reactions.get(playerId) ?? null,
      isSoloMode: room.isSoloMode,
      tiktokStatus: room.tiktokBridge.getStatus(),
      tiktokLeaderboard: sortedTikTokLeaderboard,
      tiktokChat: room.tiktokChat.slice(-30)
    };
  }
  getConnectedPlayers(room) {
    return Array.from(room.players.values()).filter((p) => p.connected);
  }
  getSocketContext(socketId) {
    const mapping = this.socketRoomMap.get(socketId);
    if (!mapping) return null;
    const room = this.rooms.get(mapping.roomId);
    if (!room) return null;
    return { room, userId: mapping.userId };
  }
  markFirstStrokeIfNeeded(room) {
    if (room.hasFirstStroke) return;
    room.hasFirstStroke = true;
    this.broadcastRoomState(room);
  }
  clearTimer(room) {
    if (room.timer) {
      clearInterval(room.timer);
      room.timer = null;
    }
  }
};

// server/inkstream/mountInkStream.ts
function mountInkStream(app, io) {
  const inkstreamIo = io.of("/inkstream");
  const gameManager = new GameManager(inkstreamIo);
  app.post("/api/inkstream/auth/register", (req, res) => {
    void handleRegister(req, res);
  });
  app.post("/api/inkstream/auth/login", (req, res) => {
    void handleLogin(req, res);
  });
  app.post("/api/inkstream/auth/guest", handleGuestLogin);
  app.post("/api/inkstream/auth/logout", handleLogout);
  app.get("/api/inkstream/auth/me", requireAuth, (req, res) => {
    const session = req.session;
    res.json({ user: session.user });
  });
  app.patch("/api/inkstream/auth/profile", requireAuth, handleUpdateProfile);
  app.get("/api/inkstream/rooms/public", (_req, res) => {
    res.json({ rooms: gameManager.listPublicRooms() });
  });
  app.get("/api/inkstream/rooms/:roomId/analytics", requireAuth, (req, res) => {
    const session = req.session;
    const roomId = String(req.params.roomId || "").trim().toUpperCase();
    const ownerId = gameManager.getRoomOwnerId(roomId);
    if (!ownerId) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    if (ownerId !== session.user.id) {
      res.status(403).json({ error: "Only the lobby owner can view room analytics." });
      return;
    }
    const analytics = gameManager.getAnalyticsForRoom(roomId, session.user.id);
    res.json({ analytics });
  });
  app.post("/api/inkstream/rooms/:roomId/tiktok-webhook", requireAuth, (req, res) => {
    const session = req.session;
    const roomId = String(req.params.roomId || "").trim().toUpperCase();
    const comment = typeof req.body?.comment === "string" ? req.body.comment : "";
    const uniqueId = typeof req.body?.uniqueId === "string" ? req.body.uniqueId : void 0;
    const nickname = typeof req.body?.nickname === "string" ? req.body.nickname : void 0;
    const profilePictureUrl = typeof req.body?.profilePictureUrl === "string" ? req.body.profilePictureUrl : void 0;
    const result = gameManager.injectTikTokWebhook(roomId, session.user.id, {
      uniqueId,
      nickname,
      comment,
      profilePictureUrl
    });
    if (!result.ok) {
      res.status(403).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });
  app.get("/api/inkstream/artworks", requireAuth, (req, res) => {
    const session = req.session;
    const artworks = store.listUserArtworks(session.user.id);
    res.json({ artworks });
  });
  app.post("/api/inkstream/artworks", requireAuth, (req, res) => {
    const session = req.session;
    const word = typeof req.body?.word === "string" ? req.body.word.trim().slice(0, 60) : "Sketch";
    const artistName = typeof req.body?.artistName === "string" ? req.body.artistName.trim().slice(0, 30) : session.user.username;
    const roomName = typeof req.body?.roomName === "string" ? req.body.roomName.trim().slice(0, 40) : "InkStream Studio";
    const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
    if (!dataUrl.startsWith("data:image/png;base64,") || dataUrl.length > 35e5) {
      res.status(400).json({ error: "Invalid PNG artwork data." });
      return;
    }
    const saved = store.saveArtwork({
      id: `saved_${crypto3.randomBytes(6).toString("hex")}`,
      userId: session.user.id,
      word,
      artistName,
      roomName,
      dataUrl,
      createdAt: Date.now()
    });
    res.status(201).json({ artwork: saved });
  });
  app.delete("/api/inkstream/artworks/:id", requireAuth, (req, res) => {
    const session = req.session;
    const id = String(req.params.id || "");
    const deleted = store.deleteUserArtwork(session.user.id, id);
    if (!deleted) {
      res.status(404).json({ error: "Artwork not found." });
      return;
    }
    res.json({ ok: true });
  });
  inkstreamIo.use((socket, next) => {
    const auth = socket.handshake.auth;
    if (typeof auth?.streamerRoomId === "string" && typeof auth?.streamerSecret === "string" && auth.streamerRoomId && auth.streamerSecret) {
      const roomId = auth.streamerRoomId.trim().toUpperCase();
      if (!gameManager.verifyStreamerPopupCredentials(roomId, auth.streamerSecret)) {
        next(new Error("INVALID_STREAMER_POPUP_KEY"));
        return;
      }
      socket.data.isStreamerPopup = true;
      socket.data.streamerRoomId = roomId;
      next();
      return;
    }
    const token = typeof auth?.token === "string" ? auth.token : void 0;
    const session = getSessionByToken(token);
    if (!session) {
      next(new Error("UNAUTHORIZED"));
      return;
    }
    socket.data.session = session;
    socket.data.liveSessionId = typeof auth?.liveSessionId === "string" ? auth.liveSessionId.trim().slice(0, 120) : void 0;
    next();
  });
  inkstreamIo.on("connection", (socket) => {
    if (socket.data.isStreamerPopup) {
      const roomId = String(socket.data.streamerRoomId || "");
      socket.join(`streamer:${roomId}`);
      const initial = gameManager.getStreamerPopupState(roomId);
      if (initial) {
        socket.emit("streamer:state", initial);
      }
      socket.on("streamer:select-word", (payload) => {
        gameManager.selectWordFromStreamerPopup(roomId, Number(payload?.index));
      });
      return;
    }
    const getUser = () => {
      const token = socket.data.session?.token;
      const fresh = getSessionByToken(token);
      return fresh?.user ?? socket.data.session.user;
    };
    const liveSessionId = typeof socket.data.liveSessionId === "string" ? socket.data.liveSessionId : void 0;
    socket.on(
      "room:create",
      (settings, ack) => {
        const room = gameManager.createRoom(getUser(), socket.id, settings, liveSessionId);
        ack?.({ ok: true, roomId: room.id });
      }
    );
    socket.on(
      "room:quick-play",
      (payloadOrAck, maybeAck) => {
        const isAckFirst = typeof payloadOrAck === "function";
        const ack = isAckFirst ? payloadOrAck : maybeAck;
        const language = !isAckFirst ? payloadOrAck?.language : void 0;
        const room = gameManager.joinOrQuickPlay(getUser(), socket.id, language, liveSessionId);
        ack?.({ ok: true, roomId: room.id });
      }
    );
    socket.on(
      "room:join",
      (payload, ack) => {
        const result = gameManager.joinRoom(String(payload?.roomId ?? ""), getUser(), socket.id);
        if (result.error) {
          ack?.({ ok: false, error: result.error });
        } else {
          ack?.({ ok: true, roomId: result.room?.id });
        }
      }
    );
    socket.on("room:leave", () => {
      gameManager.leaveCurrentRoom(socket.id);
    });
    socket.on(
      "room:update-settings",
      (patch, ack) => {
        const res = gameManager.updateSettings(socket.id, patch ?? {});
        ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
      }
    );
    socket.on(
      "room:kick",
      (payload, ack) => {
        const res = gameManager.kickPlayer(socket.id, String(payload?.targetUserId ?? ""));
        ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
      }
    );
    socket.on(
      "tiktok:connect",
      async (payload, ack) => {
        const result = await gameManager.connectTikTok(
          socket.id,
          String(payload?.username ?? ""),
          Boolean(payload?.isTestMode)
        );
        ack?.(result);
      }
    );
    socket.on(
      "tiktok:disconnect",
      (ack) => {
        const res = gameManager.disconnectTikTok(socket.id);
        ack?.(res);
      }
    );
    socket.on(
      "tiktok:test-chat",
      (payload, ack) => {
        const res = gameManager.injectTikTokTestChat(
          socket.id,
          String(payload?.nickname ?? "viewer"),
          String(payload?.text ?? ""),
          typeof payload?.profilePictureUrl === "string" ? payload.profilePictureUrl : void 0,
          typeof payload?.uniqueId === "string" ? payload.uniqueId : void 0
        );
        ack?.(res);
      }
    );
    socket.on(
      "game:start",
      (payload, ack) => {
        const res = gameManager.startGame(socket.id, Boolean(payload?.solo));
        ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
      }
    );
    socket.on("game:solo-finish", () => {
      gameManager.finishSoloTurnEarly(socket.id);
    });
    socket.on(
      "game:return-lobby",
      (ack) => {
        const res = gameManager.returnToLobby(socket.id);
        ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
      }
    );
    socket.on("game:select-word", (payload) => {
      gameManager.selectWord(socket.id, Number(payload?.index));
    });
    socket.on("canvas:command", (command) => {
      gameManager.handleCanvasCommand(socket.id, command);
    });
    socket.on(
      "canvas:live-segment",
      (segment) => {
        gameManager.handleLiveStrokeSegment(socket.id, segment);
      }
    );
    socket.on("canvas:undo", () => {
      gameManager.handleCanvasUndo(socket.id);
    });
    socket.on("canvas:redo", () => {
      gameManager.handleCanvasRedo(socket.id);
    });
    socket.on("canvas:clear", () => {
      gameManager.handleCanvasClear(socket.id);
    });
    socket.on("chat:send", (payload) => {
      gameManager.handleChatMessage(socket.id, payload?.text);
    });
    socket.on("game:react", (payload) => {
      gameManager.handleReaction(socket.id, payload?.reaction);
    });
    socket.on(
      "room:request-analytics",
      (payload, ack) => {
        const analytics = gameManager.getAnalyticsForRoom(
          String(payload?.roomId ?? ""),
          getUser().id
        );
        if (!analytics) {
          ack?.({ ok: false, error: "Only the lobby owner can view room analytics." });
        } else {
          ack?.({ ok: true, analytics });
        }
      }
    );
    socket.on("disconnect", () => {
      gameManager.leaveCurrentRoom(socket.id);
    });
  });
  return { gameManager };
}

// server/mpwh/mountMpwh.ts
import crypto6 from "node:crypto";

// server/mpwh/dictionary.ts
import crypto4 from "node:crypto";
import fs2 from "node:fs";
import { createRequire } from "node:module";
import path2 from "node:path";

// server/mpwh/targetWordsEn.ts
var RAW_TARGET_POOL = [
  "able",
  "above",
  "action",
  "actual",
  "advice",
  "after",
  "agent",
  "ahead",
  "alone",
  "among",
  "angel",
  "angle",
  "animal",
  "apple",
  "army",
  "arrive",
  "author",
  "away",
  "back",
  "ball",
  "base",
  "basket",
  "beach",
  "beauty",
  "become",
  "begin",
  "best",
  "between",
  "bird",
  "block",
  "board",
  "body",
  "book",
  "bottom",
  "brain",
  "brave",
  "break",
  "bright",
  "brother",
  "build",
  "butter",
  "cabin",
  "cake",
  "calm",
  "candle",
  "capital",
  "card",
  "case",
  "castle",
  "cause",
  "chair",
  "charge",
  "check",
  "chest",
  "child",
  "choose",
  "circle",
  "class",
  "climb",
  "close",
  "cloud",
  "coast",
  "coffee",
  "college",
  "come",
  "company",
  "control",
  "cool",
  "correct",
  "cotton",
  "count",
  "couple",
  "cover",
  "crash",
  "create",
  "cross",
  "crown",
  "custom",
  "dance",
  "dark",
  "date",
  "dead",
  "death",
  "deep",
  "design",
  "dinner",
  "doctor",
  "done",
  "double",
  "draw",
  "dress",
  "drive",
  "dust",
  "each",
  "earn",
  "east",
  "effect",
  "eight",
  "else",
  "engine",
  "enough",
  "entire",
  "escape",
  "ever",
  "example",
  "exercise",
  "extra",
  "fact",
  "fair",
  "family",
  "fast",
  "fear",
  "feel",
  "fence",
  "fight",
  "file",
  "film",
  "fine",
  "finish",
  "firm",
  "five",
  "flame",
  "flight",
  "flow",
  "food",
  "force",
  "forget",
  "found",
  "frame",
  "fresh",
  "front",
  "full",
  "future",
  "garden",
  "gentle",
  "gift",
  "give",
  "gold",
  "good",
  "grain",
  "grass",
  "green",
  "group",
  "guard",
  "guide",
  "hair",
  "hall",
  "handle",
  "happy",
  "have",
  "health",
  "heat",
  "help",
  "hero",
  "hill",
  "hole",
  "home",
  "honey",
  "horse",
  "hotel",
  "house",
  "human",
  "hunt",
  "hurt",
  "idea",
  "inside",
  "into",
  "iron",
  "issue",
  "join",
  "judge",
  "jump",
  "kind",
  "kitchen",
  "knock",
  "lake",
  "language",
  "last",
  "later",
  "leader",
  "learn",
  "leather",
  "legal",
  "lesson",
  "level",
  "life",
  "like",
  "line",
  "lion",
  "little",
  "local",
  "long",
  "lose",
  "love",
  "lower",
  "lucky",
  "magic",
  "major",
  "male",
  "manager",
  "mark",
  "marry",
  "match",
  "meal",
  "measure",
  "media",
  "meet",
  "menu",
  "metal",
  "middle",
  "milk",
  "mind",
  "minute",
  "miss",
  "model",
  "moment",
  "monkey",
  "more",
  "most",
  "motion",
  "mountain",
  "move",
  "much",
  "must",
  "narrow",
  "natural",
  "near",
  "need",
  "neither",
  "nest",
  "never",
  "nice",
  "nine",
  "noise",
  "normal",
  "nose",
  "nothing",
  "novel",
  "object",
  "offer",
  "officer",
  "only",
  "opinion",
  "order",
  "outside",
  "pack",
  "page",
  "paint",
  "paper",
  "park",
  "party",
  "past",
  "pattern",
  "people",
  "percent",
  "period",
  "phone",
  "piano",
  "picture",
  "pink",
  "pitch",
  "plain",
  "planet",
  "plastic",
  "play",
  "please",
  "poem",
  "point",
  "policy",
  "poor",
  "port",
  "potato",
  "pour",
  "prepare",
  "press",
  "price",
  "print",
  "prize",
  "process",
  "program",
  "promise",
  "protect",
  "prove",
  "pull",
  "pure",
  "purpose",
  "quarter",
  "question",
  "quiet",
  "race",
  "raise",
  "rapid",
  "rate",
  "read",
  "real",
  "reason",
  "recent",
  "region",
  "release",
  "remember",
  "replace",
  "report",
  "research",
  "rest",
  "reveal",
  "rhythm",
  "rich",
  "ring",
  "risk",
  "road",
  "role",
  "room",
  "rope",
  "rough",
  "royal",
  "rush",
  "safety",
  "salad",
  "same",
  "sand",
  "scale",
  "science",
  "screen",
  "season",
  "second",
  "seed",
  "seen",
  "self",
  "sense",
  "series",
  "serve",
  "seven",
  "shade",
  "shake",
  "shape",
  "sheep",
  "shelf",
  "shift",
  "shirt",
  "shoe",
  "shop",
  "short",
  "shoulder",
  "show",
  "shut",
  "sight",
  "signal",
  "silent",
  "silver",
  "simply",
  "sing",
  "sink",
  "size",
  "skin",
  "sleep",
  "slide",
  "small",
  "smell",
  "smoke",
  "snow",
  "social",
  "soft",
  "soldier",
  "some",
  "song",
  "sorry",
  "sound",
  "source",
  "space",
  "speak",
  "speech",
  "spell",
  "spirit",
  "spot",
  "spring",
  "staff",
  "stage",
  "stand",
  "standard",
  "star",
  "start",
  "state",
  "station",
  "steak",
  "steal",
  "steam",
  "steel",
  "step",
  "stick",
  "still",
  "stock",
  "stomach",
  "stone",
  "stop",
  "storm",
  "story",
  "straight",
  "strange",
  "stream",
  "stress",
  "strike",
  "strong",
  "student",
  "study",
  "stuff",
  "subject",
  "success",
  "sudden",
  "suit",
  "summer",
  "summit",
  "supply",
  "sure",
  "surprise",
  "survive",
  "sweet",
  "swim",
  "symbol",
  "system",
  "table",
  "take",
  "tall",
  "tape",
  "task",
  "teach",
  "tear",
  "temple",
  "term",
  "test",
  "text",
  "than",
  "that",
  "them",
  "then",
  "these",
  "thick",
  "thing",
  "thirty",
  "those",
  "thought",
  "thread",
  "through",
  "thumb",
  "ticket",
  "tight",
  "time",
  "tired",
  "together",
  "tone",
  "tonight",
  "tooth",
  "touch",
  "tour",
  "tower",
  "trade",
  "train",
  "treat",
  "trend",
  "trip",
  "truck",
  "trust",
  "tune",
  "turn",
  "twenty",
  "twin",
  "uncle",
  "union",
  "unit",
  "upon",
  "urban",
  "used",
  "user",
  "value",
  "various",
  "vehicle",
  "vessel",
  "view",
  "virtue",
  "visit",
  "voice",
  "vote",
  "wait",
  "wall",
  "warm",
  "wash",
  "watch",
  "weak",
  "weapon",
  "weather",
  "weekend",
  "weight",
  "well",
  "western",
  "wheat",
  "when",
  "whether",
  "white",
  "whom",
  "wide",
  "will",
  "window",
  "wing",
  "winter",
  "wish",
  "within",
  "witness",
  "wonder",
  "wooden",
  "word",
  "worker",
  "worse",
  "worth",
  "wound",
  "writer",
  "yard",
  "year",
  "young",
  "zebra",
  "zero",
  "zone"
];

// server/mpwh/dictionary.ts
var MIN_GUESS_LENGTH = 2;
var MAX_GUESS_LENGTH = 32;
function loadFullEnglishWords() {
  const candidates = [];
  try {
    if (typeof import.meta !== "undefined" && import.meta.url) {
      const req = createRequire(import.meta.url);
      candidates.push(req.resolve("an-array-of-english-words/index.json"));
    }
  } catch {
  }
  candidates.push(
    path2.resolve(process.cwd(), "node_modules/an-array-of-english-words/index.json")
  );
  for (const filePath of candidates) {
    try {
      if (fs2.existsSync(filePath)) {
        const parsed = JSON.parse(fs2.readFileSync(filePath, "utf8"));
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
    }
  }
  return [];
}
var DICTIONARIES = /* @__PURE__ */ new Map();
function buildEnglishDictionary() {
  const targetWords = Array.from(
    new Set(
      RAW_TARGET_POOL.map((w) => w.toLowerCase().trim()).filter(
        (w) => w.length >= 4 && w.length <= 8 && /^[a-z]+$/.test(w)
      )
    )
  ).slice(0, 500).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const validSet = new Set(targetWords);
  for (const raw of loadFullEnglishWords()) {
    const clean = String(raw).toLowerCase().trim();
    if (clean.length >= MIN_GUESS_LENGTH && clean.length <= MAX_GUESS_LENGTH && /^[a-z]+$/.test(clean)) {
      validSet.add(clean);
    }
  }
  const validArray = Array.from(validSet).sort(
    (a, b) => a < b ? -1 : a > b ? 1 : 0
  );
  const dict = {
    validArray,
    validSet,
    targetWords
  };
  DICTIONARIES.set("en", dict);
  return dict;
}
function getLanguageDictionary(langInput) {
  const lang = normalizeDictionaryLanguage(langInput);
  const cached = DICTIONARIES.get(lang);
  if (cached) return cached;
  if (lang === "en") {
    return buildEnglishDictionary();
  }
  const pack = MULTILANG_WORD_PACKS[lang];
  const validSet = /* @__PURE__ */ new Set();
  const targetSet = /* @__PURE__ */ new Set();
  const targetWords = [];
  if (pack) {
    for (const rawWord of pack.words) {
      const clean = stripDiacritics(rawWord).toLowerCase().replace(/[^a-z]/g, "");
      if (clean.length >= MIN_GUESS_LENGTH && clean.length <= MAX_GUESS_LENGTH) {
        validSet.add(clean);
        if (targetWords.length < 500 && clean.length >= 4 && clean.length <= 8 && !targetSet.has(clean)) {
          targetSet.add(clean);
          targetWords.push(clean);
        }
      }
    }
    for (const rawPrompt of pack.drawingPrompts) {
      const isSingle = !rawPrompt.includes(" ") && !rawPrompt.includes("-");
      for (const token of rawPrompt.split(/[\s-]+/)) {
        const clean = stripDiacritics(token).toLowerCase().replace(/[^a-z]/g, "");
        if (clean.length >= MIN_GUESS_LENGTH && clean.length <= MAX_GUESS_LENGTH) {
          validSet.add(clean);
          if (isSingle && targetWords.length < 500 && clean.length >= 4 && clean.length <= 8 && !targetSet.has(clean)) {
            targetSet.add(clean);
            targetWords.push(clean);
          }
        }
      }
    }
  }
  const validArray = Array.from(validSet).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  targetWords.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const dict = {
    validArray,
    validSet,
    targetWords
  };
  DICTIONARIES.set(lang, dict);
  return dict;
}
function normalizeGuessWord(raw) {
  return stripDiacritics(String(raw ?? "")).toLowerCase().trim().replace(/[^a-z]/g, "");
}
function isValidDictionaryWord(word, lang = "en") {
  const clean = normalizeGuessWord(word);
  if (clean.length < MIN_GUESS_LENGTH || clean.length > MAX_GUESS_LENGTH) {
    return false;
  }
  return getLanguageDictionary(lang).validSet.has(clean);
}
function seededIndices(seedStr, count, poolLength) {
  const picked = [];
  const used = /* @__PURE__ */ new Set();
  let nonce = 0;
  while (picked.length < count && nonce < 500) {
    const hash = crypto4.createHash("sha256").update(`${seedStr}:${nonce++}`).digest();
    const idx = hash.readUInt32BE(0) % poolLength;
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(idx);
    }
  }
  return picked;
}
function pickTargetWords(mode, lang = "en", dailyDate) {
  const count = mode === "classic" ? 1 : mode === "dual" ? 2 : 4;
  const pool2 = getLanguageDictionary(lang).targetWords;
  if (dailyDate) {
    const indices = seededIndices(
      `mpwh-daily:${lang}:${dailyDate}:${mode}`,
      count,
      pool2.length
    );
    const wordsPicked = indices.map((i) => pool2[i]);
    if (mode === "dual") {
      wordsPicked.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    }
    return wordsPicked;
  }
  const picked = [];
  const used = /* @__PURE__ */ new Set();
  let attempts = 0;
  while (picked.length < count && attempts < 240) {
    attempts++;
    const idx = crypto4.randomInt(0, pool2.length);
    const candidate = pool2[idx];
    if (used.has(candidate)) continue;
    if (mode === "dual" && picked.length === 1) {
      if (candidate.slice(0, 2) === picked[0].slice(0, 2)) continue;
    }
    used.add(candidate);
    picked.push(candidate);
  }
  if (mode === "dual") {
    picked.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  }
  return picked;
}
function lowerBoundIndex(arr, target) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = lo + hi >>> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function computeBisectHint(secretWord, closestBefore, closestAfter, alreadyUsed, lang = "en") {
  const { validArray, targetWords } = getLanguageDictionary(lang);
  const secretIdx = lowerBoundIndex(validArray, secretWord);
  const beforeIdx = closestBefore ? lowerBoundIndex(validArray, closestBefore) : 0;
  const afterIdx = closestAfter ? lowerBoundIndex(validArray, closestAfter) : validArray.length - 1;
  const distBefore = Math.max(0, secretIdx - beforeIdx);
  const distAfter = Math.max(0, afterIdx - secretIdx);
  const preferBefore = distBefore >= distAfter;
  const sides = preferBefore ? ["before", "after"] : ["after", "before"];
  for (const side of sides) {
    const start = side === "before" ? beforeIdx + (closestBefore ? 1 : 0) : secretIdx + 1;
    const end = side === "before" ? secretIdx - 1 : afterIdx - (closestAfter ? 1 : 0);
    if (start > end) continue;
    const requiredLen = secretWord.length;
    const bracketTargets = targetWords.filter(
      (w) => !alreadyUsed.has(w) && w !== secretWord && (side === "before" ? (!closestBefore || w > closestBefore) && w < secretWord : w > secretWord && (!closestAfter || w < closestAfter))
    );
    const sameLengthTargets = bracketTargets.filter((w) => w.length === requiredLen);
    const targetCandidates = sameLengthTargets.length > 0 ? sameLengthTargets : bracketTargets;
    if (targetCandidates.length > 0) {
      const pickIndex = side === "before" ? Math.floor(targetCandidates.length * 0.65) : Math.floor(targetCandidates.length * 0.35);
      return targetCandidates[Math.min(targetCandidates.length - 1, Math.max(0, pickIndex))];
    }
    const mid = Math.floor((start + end) / 2);
    const maxOffset = Math.max(mid - start, end - mid);
    const sameLenLimit = Math.min(maxOffset, 2500);
    let anyLenFallback = null;
    for (let offset = 0; offset <= maxOffset; offset++) {
      for (const candidateIdx of [mid + offset, mid - offset]) {
        if (candidateIdx >= start && candidateIdx <= end) {
          const w = validArray[candidateIdx];
          if (w && w !== secretWord && !alreadyUsed.has(w)) {
            if (w.length === requiredLen) {
              return w;
            }
            if (!anyLenFallback) {
              anyLenFallback = w;
            }
          }
        }
      }
      if (anyLenFallback && offset >= sameLenLimit) {
        return anyLenFallback;
      }
    }
    if (anyLenFallback) {
      return anyLenFallback;
    }
  }
  return null;
}
function computeProximityPct(_secretWord, closestBefore, closestAfter, solved, lang = "en") {
  if (solved) return 100;
  if (!closestBefore && !closestAfter) return 0;
  const { validArray } = getLanguageDictionary(lang);
  const total = Math.max(2, validArray.length);
  const lo = closestBefore ? lowerBoundIndex(validArray, closestBefore) : 0;
  const hi = closestAfter ? lowerBoundIndex(validArray, closestAfter) : total - 1;
  const span = Math.max(1, hi - lo);
  const pct = (1 - Math.log(span) / Math.log(total)) * 100;
  return Math.max(2, Math.min(99, Math.round(pct)));
}
function getDictionarySize(lang = "en") {
  return getLanguageDictionary(lang).validArray.length;
}

// server/mpwh/gameEngine.ts
var STREAM_LAG_BUFFER_MS = 4e3;
var NEXT_ROUND_DELAY_MS = 15e3;
function getInitialHints(mode) {
  if (mode === "classic") return 3;
  if (mode === "dual") return 4;
  return 6;
}
function createLadderSet(mode, secretWords, language = "en") {
  const boards = [];
  if (mode === "classic") {
    boards.push({
      boardIndex: 0,
      label: "Word Hunt Extreme",
      targets: [
        {
          index: 0,
          word: secretWords[0],
          solved: false,
          firstSolvedAt: null,
          bufferEndsAt: null,
          solvedAtGuess: null,
          clueLevel: 0,
          winners: []
        }
      ],
      guesses: [],
      guessWordSet: /* @__PURE__ */ new Set(),
      lastGuessWord: null
    });
  } else if (mode === "dual") {
    const sorted = [...secretWords].slice(0, 2).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    boards.push({
      boardIndex: 0,
      label: "Dual Ladder",
      targets: sorted.map((w, idx) => ({
        index: idx,
        word: w,
        solved: false,
        firstSolvedAt: null,
        bufferEndsAt: null,
        solvedAtGuess: null,
        clueLevel: 0,
        winners: []
      })),
      guesses: [],
      guessWordSet: /* @__PURE__ */ new Set(),
      lastGuessWord: null
    });
  } else {
    secretWords.slice(0, 4).forEach((w, bIdx) => {
      boards.push({
        boardIndex: bIdx,
        label: `Board ${bIdx + 1}`,
        targets: [
          {
            index: 0,
            word: w,
            solved: false,
            firstSolvedAt: null,
            bufferEndsAt: null,
            solvedAtGuess: null,
            clueLevel: 0,
            winners: []
          }
        ],
        guesses: [],
        guessWordSet: /* @__PURE__ */ new Set(),
        lastGuessWord: null
      });
    });
  }
  return {
    mode,
    language,
    status: "playing",
    boards,
    totalGuesses: 0,
    hintsRemaining: getInitialHints(mode),
    hintsUsed: 0,
    startedAt: Date.now(),
    finishedAt: null
  };
}
function isTargetBufferActive(target, now) {
  return target.solved && target.bufferEndsAt !== null && now < target.bufferEndsAt;
}
function isTargetLockedSolved(target, now) {
  return target.solved && !isTargetBufferActive(target, now);
}
function isBoardAllFound(board) {
  return board.targets.every((t) => t.solved);
}
function isBoardLockedSolved(board, now) {
  return board.targets.every((t) => isTargetLockedSolved(t, now));
}
function areAllTargetsLockedSolved(set, now) {
  return set.boards.every((b) => isBoardLockedSolved(b, now));
}
function getLongestCommonPrefix(a, b) {
  if (!a || !b) return "";
  const len = Math.min(a.length, b.length);
  let i = 0;
  while (i < len && a[i] === b[i]) {
    i++;
  }
  return a.slice(0, i);
}
function applyGuess(set, rawWord, guessedBy, targetBoardIndex, tiktokHandle, avatarUrl) {
  if (set.status !== "playing") {
    return {
      accepted: false,
      reason: "Press Start Game to begin a round.",
      word: "",
      firstSolvedWords: [],
      bufferMatchedWords: [],
      newBufferEndsAt: null
    };
  }
  const word = normalizeGuessWord(rawWord);
  if (word.length < 2 || word.length > 32) {
    return {
      accepted: false,
      reason: "Words must be at least 2 letters long.",
      word,
      firstSolvedWords: [],
      bufferMatchedWords: [],
      newBufferEndsAt: null
    };
  }
  if (!isValidDictionaryWord(word, set.language)) {
    return {
      accepted: false,
      reason: `"${word.toUpperCase()}" is not in the active dictionary.`,
      word,
      firstSolvedWords: [],
      bufferMatchedWords: [],
      newBufferEndsAt: null
    };
  }
  const now = Date.now();
  const bufferMatchedWords = [];
  let addedNewBufferWinner = false;
  for (const board of set.boards) {
    for (const target of board.targets) {
      if (isTargetBufferActive(target, now) && target.word === word) {
        const alreadyWinner = target.winners.some(
          (w) => w.name.toLowerCase() === guessedBy.toLowerCase()
        );
        if (!alreadyWinner) {
          target.winners.push({
            name: guessedBy,
            tiktokHandle,
            avatarUrl,
            guessedAt: now,
            isFirst: false,
            word: target.word
          });
          addedNewBufferWinner = true;
        }
        bufferMatchedWords.push(target.word);
      }
    }
  }
  if (bufferMatchedWords.length > 0) {
    return {
      accepted: true,
      word,
      firstSolvedWords: [],
      bufferMatchedWords,
      duplicateBufferWinner: !addedNewBufferWinner,
      newBufferEndsAt: null
    };
  }
  const candidateBoards = set.mode === "quad" && typeof targetBoardIndex === "number" && targetBoardIndex >= 0 && targetBoardIndex < 4 ? [set.boards[targetBoardIndex]] : set.boards.filter((b) => !isBoardLockedSolved(b, now));
  const activeUnsolvedBoards = candidateBoards.filter((b) => !isBoardLockedSolved(b, now));
  if (activeUnsolvedBoards.length === 0) {
    return {
      accepted: false,
      reason: "Round is complete.",
      word,
      firstSolvedWords: [],
      bufferMatchedWords: [],
      newBufferEndsAt: null
    };
  }
  const boardsNeedingWord = activeUnsolvedBoards.filter((b) => !b.guessWordSet.has(word));
  if (boardsNeedingWord.length === 0) {
    return {
      accepted: false,
      alreadyGuessed: true,
      reason: `Already guessed "${word.toUpperCase()}".`,
      word,
      firstSolvedWords: [],
      bufferMatchedWords: [],
      newBufferEndsAt: null
    };
  }
  set.totalGuesses += 1;
  const firstSolvedWords = [];
  let newBufferEndsAt = null;
  for (const board of boardsNeedingWord) {
    board.guessWordSet.add(word);
    let matchedTarget = false;
    for (const target of board.targets) {
      if (!target.solved && target.word === word) {
        target.solved = true;
        target.firstSolvedAt = now;
        target.bufferEndsAt = now + STREAM_LAG_BUFFER_MS;
        target.solvedAtGuess = set.totalGuesses;
        target.winners.push({
          name: guessedBy,
          tiktokHandle,
          avatarUrl,
          guessedAt: now,
          isFirst: true,
          word: target.word
        });
        matchedTarget = true;
        firstSolvedWords.push(target.word);
        newBufferEndsAt = target.bufferEndsAt;
      }
    }
    if (!matchedTarget) {
      board.lastGuessWord = word;
      board.guesses.push({
        word,
        order: set.totalGuesses,
        isHint: false,
        guessedBy,
        timestamp: now
      });
    }
  }
  return {
    accepted: true,
    word,
    firstSolvedWords,
    bufferMatchedWords: [],
    newBufferEndsAt
  };
}
function checkAndFinalizeRound(set, now = Date.now()) {
  if (set.status !== "playing") return false;
  if (areAllTargetsLockedSolved(set, now)) {
    set.status = "won";
    set.finishedAt = now;
    return true;
  }
  return false;
}
function applyHint(set, hintType, boardIndex, targetIndex, requestedBy) {
  if (set.status !== "playing") {
    return { accepted: false, reason: "Round is not active." };
  }
  if (set.hintsRemaining <= 0) {
    return { accepted: false, reason: "No hints remaining for this round." };
  }
  const board = set.boards[boardIndex];
  if (!board) {
    return { accepted: false, reason: "Invalid board." };
  }
  const target = board.targets[targetIndex];
  if (!target) {
    return { accepted: false, reason: "Invalid target." };
  }
  if (target.solved) {
    if (isTargetBufferActive(target, Date.now())) {
      return { accepted: false, reason: "Checking latest guesses..." };
    }
    return { accepted: false, reason: "That word is already found." };
  }
  if (hintType === "clue") {
    const maxClue = Math.min(3, target.word.length - 1);
    if (target.clueLevel >= maxClue) {
      return { accepted: false, reason: "Maximum letter clues already revealed." };
    }
    target.clueLevel += 1;
    set.hintsRemaining -= 1;
    set.hintsUsed += 1;
    return {
      accepted: true,
      clueText: `${target.word.length} letters \xB7 starts with "${target.word.slice(0, target.clueLevel).toUpperCase()}"`
    };
  }
  const now = Date.now();
  const { closestBefore, closestAfter } = getClosestBoundsForTarget(board, targetIndex, now);
  const used = new Set(board.guessWordSet);
  for (const t of board.targets) {
    used.add(t.word);
  }
  const hintWord = computeBisectHint(
    target.word,
    closestBefore?.word ?? null,
    closestAfter?.word ?? null,
    used,
    set.language
  );
  if (!hintWord) {
    return {
      accepted: false,
      reason: "Bracket is already maximally tight \u2014 try a Letter Clue!"
    };
  }
  set.hintsRemaining -= 1;
  set.hintsUsed += 1;
  board.guessWordSet.add(hintWord);
  board.lastGuessWord = hintWord;
  board.guesses.push({
    word: hintWord,
    order: set.totalGuesses,
    isHint: true,
    guessedBy: requestedBy,
    timestamp: now
  });
  return {
    accepted: true,
    hintWord
  };
}
function getClosestBoundsForTarget(board, targetIndex, now) {
  const targetWord = board.targets[targetIndex].word;
  let closestBefore = null;
  let closestAfter = null;
  const candidates = [...board.guesses];
  for (const other of board.targets) {
    if (other.index !== targetIndex && isTargetLockedSolved(other, now)) {
      candidates.push({
        word: other.word,
        order: other.solvedAtGuess ?? 0,
        isHint: false,
        guessedBy: other.winners[0]?.name,
        timestamp: other.firstSolvedAt ?? now
      });
    }
  }
  for (const entry of candidates) {
    if (entry.word < targetWord) {
      if (!closestBefore || entry.word > closestBefore.word) {
        closestBefore = entry;
      }
    } else if (entry.word > targetWord) {
      if (!closestAfter || entry.word < closestAfter.word) {
        closestAfter = entry;
      }
    }
  }
  return { closestBefore, closestAfter };
}
function calculateWinnerScore(mode, guesses, hintsUsed, durationMs, wordsFoundCount, firstSolvesCount) {
  const basePerWord = mode === "classic" ? 1e3 : mode === "dual" ? 950 : 850;
  const parGuesses = mode === "classic" ? 8 : mode === "dual" ? 14 : 20;
  const extraGuesses = Math.max(0, guesses - parGuesses);
  const guessPenalty = extraGuesses * 18;
  const efficiencyBonus = Math.max(0, (parGuesses - guesses) * 45);
  const hintPenalty = hintsUsed * 80;
  const seconds = Math.max(1, Math.floor(durationMs / 1e3));
  const speedBonus = Math.max(0, Math.round(180 - seconds * 0.8));
  const firstSolveBonus = firstSolvesCount * 150;
  const score = Math.max(
    150,
    Math.round(
      basePerWord * wordsFoundCount + efficiencyBonus + speedBonus + firstSolveBonus - guessPenalty - hintPenalty
    )
  );
  const pieces = Math.max(5, Math.round(score / 45));
  return { score, pieces };
}
function toBoardView(board, revealAll, language = "en", now = Date.now()) {
  const targets = board.targets.map((t, idx) => {
    const { closestBefore, closestAfter } = getClosestBoundsForTarget(board, idx, now);
    const publiclySolved = isTargetLockedSolved(t, now);
    const revealed = revealAll || publiclySolved;
    const sharedPrefix = getLongestCommonPrefix(
      closestBefore?.word ?? null,
      closestAfter?.word ?? null
    );
    return {
      index: t.index,
      solved: publiclySolved,
      bufferActive: false,
      bufferEndsAt: null,
      word: revealed ? t.word : null,
      revealedLength: t.word.length,
      revealedPrefix: revealed ? t.word : t.clueLevel > 0 ? t.word.slice(0, t.clueLevel) : null,
      sharedPrefix,
      solvedAtGuess: publiclySolved ? t.solvedAtGuess : null,
      winners: revealed ? t.winners.map((w) => ({
        ...w,
        word: w.word
      })) : [],
      closestBefore,
      closestAfter,
      proximityPct: computeProximityPct(
        t.word,
        closestBefore?.word ?? null,
        closestAfter?.word ?? null,
        publiclySolved,
        language
      )
    };
  });
  const lockedSolved = isBoardLockedSolved(board, now);
  return {
    boardIndex: board.boardIndex,
    label: board.label,
    targets,
    solved: lockedSolved,
    lockedSolved,
    guessCount: board.guesses.length + board.targets.filter((t) => isTargetLockedSolved(t, now)).length,
    lastGuessWord: board.lastGuessWord
  };
}

// server/mpwh/leaderboardStore.ts
import fs3 from "node:fs";
import path3 from "node:path";
var customMpwhDir = (process.env.MPWH_DATA_DIR || "").trim();
var customPersistentDir2 = (process.env.PERSISTENT_DATA_DIR || "").trim();
var DATA_DIR2 = path3.resolve(
  customMpwhDir || (customPersistentDir2 ? path3.join(customPersistentDir2, "mpwh") : path3.join(process.cwd(), ".relay_data"))
);
var DATA_FILE = path3.join(DATA_DIR2, "mpwh_leaderboard.json");
var MAX_STORED_ENTRIES = 500;
var entries = [];
function loadFromDisk() {
  try {
    if (!fs3.existsSync(DATA_FILE)) {
      entries = [];
      return;
    }
    const raw = fs3.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      entries = parsed.filter((e) => e && typeof e.playerName === "string" && typeof e.score === "number").map((e) => ({
        ...e,
        pieces: typeof e.pieces === "number" ? e.pieces : Math.max(5, Math.round(e.score / 45))
      }));
    }
  } catch (err) {
    console.warn("[MPWH] Could not read leaderboard file, starting fresh:", err);
    entries = [];
  }
}
function saveToDisk() {
  try {
    if (!fs3.existsSync(DATA_DIR2)) {
      fs3.mkdirSync(DATA_DIR2, { recursive: true });
    }
    const tmp = `${DATA_FILE}.tmp`;
    fs3.writeFileSync(tmp, JSON.stringify(entries, null, 2), "utf8");
    fs3.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.warn("[MPWH] Could not persist leaderboard file:", err);
  }
}
loadFromDisk();
function sortEntries(list) {
  return [...list].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.guesses !== b.guesses) return a.guesses - b.guesses;
    if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
    return b.createdAt - a.createdAt;
  });
}
function addLeaderboardEntry(entry) {
  entries.push(entry);
  entries = sortEntries(entries).slice(0, MAX_STORED_ENTRIES);
  saveToDisk();
  return entries;
}
function getLeaderboard(filter = "all", limit = 50) {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const filtered = entries.filter((e) => {
    if (filter === "all") return true;
    return e.mode === filter;
  });
  return sortEntries(filtered).slice(0, safeLimit);
}

// server/mpwh/soloRoutes.ts
import crypto5 from "node:crypto";
var MAX_SOLO_SESSIONS = 4e3;
var SOLO_TTL_MS = 2 * 60 * 60 * 1e3;
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidMode(mode) {
  return mode === "classic" || mode === "dual" || mode === "quad";
}
function serializeSoloSession(sess) {
  const set = sess.ladderSet;
  const now = Date.now();
  const revealAll = set.status === "won" || set.status === "gave_up";
  return {
    gameId: sess.gameId,
    mode: set.mode,
    language: set.language,
    dailyDate: sess.dailyDate,
    status: set.status === "idle" ? "playing" : set.status,
    boards: set.boards.map((b) => toBoardView(b, revealAll, set.language, now)),
    totalGuesses: set.totalGuesses,
    hintsRemaining: set.hintsRemaining,
    hintsUsed: set.hintsUsed,
    startedAt: set.startedAt ?? now,
    finishedAt: set.finishedAt,
    score: sess.score,
    pieces: sess.pieces,
    guessFeed: sess.guessFeed,
    dictionarySize: getDictionarySize(set.language)
  };
}
function pushSoloGuessFeed(sess, word, status, alreadyGuessed = false) {
  sess.guessFeed.unshift({
    id: crypto5.randomUUID(),
    playerName: "You",
    word,
    alreadyGuessed,
    status,
    timestamp: Date.now()
  });
  if (sess.guessFeed.length > 60) {
    sess.guessFeed.length = 60;
  }
}
function applySoloGuessInternal(sess, rawWord, targetBoardIndex) {
  const set = sess.ladderSet;
  if (set.status !== "playing") {
    return {
      accepted: false,
      word: "",
      reason: "This round has already ended. Start a new round!",
      matchedWords: [],
      allSolved: set.status === "won"
    };
  }
  const word = normalizeGuessWord(rawWord);
  if (word.length < 2 || word.length > 32) {
    return {
      accepted: false,
      word,
      reason: "Words must be at least 2 letters long.",
      matchedWords: [],
      allSolved: false
    };
  }
  if (!isValidDictionaryWord(word, set.language)) {
    return {
      accepted: false,
      word,
      reason: `"${word.toUpperCase()}" is not in the active dictionary.`,
      matchedWords: [],
      allSolved: false
    };
  }
  const candidateBoards = set.mode === "quad" && typeof targetBoardIndex === "number" && targetBoardIndex >= 0 && targetBoardIndex < set.boards.length ? [set.boards[targetBoardIndex]] : set.boards.filter((b) => !isBoardAllFound(b));
  const activeUnsolvedBoards = candidateBoards.filter((b) => !isBoardAllFound(b));
  if (activeUnsolvedBoards.length === 0) {
    return {
      accepted: false,
      word,
      reason: "That board is already solved.",
      matchedWords: [],
      allSolved: set.boards.every((b) => isBoardAllFound(b))
    };
  }
  const boardsNeedingWord = activeUnsolvedBoards.filter((b) => !b.guessWordSet.has(word));
  if (boardsNeedingWord.length === 0) {
    pushSoloGuessFeed(sess, word, "duplicate", true);
    return {
      accepted: false,
      alreadyGuessed: true,
      word,
      reason: `You already guessed "${word.toUpperCase()}".`,
      matchedWords: [],
      allSolved: false
    };
  }
  const now = Date.now();
  set.totalGuesses += 1;
  const matchedWords = [];
  for (const board of boardsNeedingWord) {
    board.guessWordSet.add(word);
    board.lastGuessWord = word;
    let matchedTarget = false;
    for (const target of board.targets) {
      if (!target.solved && target.word === word) {
        target.solved = true;
        target.firstSolvedAt = now;
        target.bufferEndsAt = null;
        target.solvedAtGuess = set.totalGuesses;
        target.winners.push({
          name: "You",
          guessedAt: now,
          isFirst: true,
          word: target.word
        });
        matchedTarget = true;
        matchedWords.push(target.word);
      }
    }
    if (!matchedTarget) {
      board.guesses.push({
        word,
        order: set.totalGuesses,
        isHint: false,
        guessedBy: "You",
        timestamp: now
      });
    }
  }
  pushSoloGuessFeed(sess, word, matchedWords.length > 0 ? "solved" : "guess", false);
  const allSolved = set.boards.every((b) => isBoardAllFound(b));
  if (allSolved) {
    set.status = "won";
    set.finishedAt = now;
    const totalTargets = set.boards.reduce((acc, b) => acc + b.targets.length, 0);
    const durationMs = Math.max(1e3, now - (set.startedAt ?? now));
    const { score, pieces } = calculateWinnerScore(
      set.mode,
      set.totalGuesses,
      set.hintsUsed,
      durationMs,
      totalTargets,
      totalTargets
    );
    sess.score = score;
    sess.pieces = pieces;
  }
  sess.lastActiveAt = now;
  return {
    accepted: true,
    word,
    matchedWords,
    allSolved
  };
}
function mountMpwhSoloRoutes(app) {
  const soloSessions = /* @__PURE__ */ new Map();
  const pruneSessions = () => {
    const cutoff = Date.now() - SOLO_TTL_MS;
    for (const [id, sess] of soloSessions.entries()) {
      if (sess.lastActiveAt < cutoff) {
        soloSessions.delete(id);
      }
    }
    if (soloSessions.size > MAX_SOLO_SESSIONS) {
      const oldest = Array.from(soloSessions.entries()).sort(
        (a, b) => a[1].lastActiveAt - b[1].lastActiveAt
      );
      const excess = soloSessions.size - MAX_SOLO_SESSIONS;
      for (let i = 0; i < excess; i++) {
        soloSessions.delete(oldest[i][0]);
      }
    }
  };
  const cleanupTimer = setInterval(pruneSessions, 15 * 60 * 1e3);
  cleanupTimer.unref();
  app.post("/api/mpwh/solo/start", (req, res) => {
    pruneSessions();
    const mode = isValidMode(req.body?.mode) ? req.body.mode : "classic";
    const language = normalizeDictionaryLanguage(req.body?.language);
    const rawDaily = typeof req.body?.dailyDate === "string" ? req.body.dailyDate.trim() : "";
    const dailyDate = ISO_DATE_RE.test(rawDaily) ? rawDaily : null;
    const secretWords = pickTargetWords(mode, language, dailyDate ?? void 0);
    const ladderSet = createLadderSet(mode, secretWords, language);
    if (mode === "classic" && ladderSet.boards[0]) {
      ladderSet.boards[0].label = dailyDate ? "Daily Word Hunt" : "Word Hunt";
    }
    const gameId = crypto5.randomUUID();
    const sess = {
      gameId,
      dailyDate,
      ladderSet,
      guessFeed: [],
      score: 0,
      pieces: 0,
      lastActiveAt: Date.now()
    };
    const replayActions = Array.isArray(req.body?.replayActions) ? req.body.replayActions.slice(0, 200) : [];
    for (const action of replayActions) {
      if (!action || typeof action !== "object") continue;
      if (action.type === "guess" && typeof action.word === "string") {
        const boardIdx = typeof action.targetBoardIndex === "number" ? action.targetBoardIndex : null;
        applySoloGuessInternal(sess, action.word, boardIdx);
      } else if (action.type === "hint" && (action.hintType === "bracket" || action.hintType === "clue") && typeof action.boardIndex === "number" && typeof action.targetIndex === "number") {
        applyHint(sess.ladderSet, action.hintType, action.boardIndex, action.targetIndex, "You");
      } else if (action.type === "reveal") {
        sess.ladderSet.status = "gave_up";
        sess.ladderSet.finishedAt = Date.now();
      }
    }
    soloSessions.set(gameId, sess);
    res.json({ state: serializeSoloSession(sess) });
  });
  app.post("/api/mpwh/solo/guess", (req, res) => {
    const gameId = typeof req.body?.gameId === "string" ? req.body.gameId.trim() : "";
    const sess = soloSessions.get(gameId);
    if (!sess) {
      res.status(404).json({
        accepted: false,
        reason: "Session expired. Starting a fresh board...",
        expired: true
      });
      return;
    }
    const word = typeof req.body?.word === "string" ? req.body.word : "";
    const targetBoardIndex = typeof req.body?.targetBoardIndex === "number" ? req.body.targetBoardIndex : null;
    const outcome = applySoloGuessInternal(sess, word, targetBoardIndex);
    res.json({
      outcome,
      state: serializeSoloSession(sess)
    });
  });
  app.post("/api/mpwh/solo/hint", (req, res) => {
    const gameId = typeof req.body?.gameId === "string" ? req.body.gameId.trim() : "";
    const sess = soloSessions.get(gameId);
    if (!sess) {
      res.status(404).json({ ok: false, error: "Session expired.", expired: true });
      return;
    }
    const hintType = req.body?.hintType === "clue" ? "clue" : "bracket";
    const boardIndex = Number(req.body?.boardIndex ?? 0);
    const targetIndex = Number(req.body?.targetIndex ?? 0);
    if (!Number.isInteger(boardIndex) || !Number.isInteger(targetIndex)) {
      res.status(400).json({ ok: false, error: "Invalid hint target." });
      return;
    }
    const result = applyHint(sess.ladderSet, hintType, boardIndex, targetIndex, "You");
    sess.lastActiveAt = Date.now();
    if (!result.accepted) {
      res.json({
        ok: false,
        error: result.reason ?? "Hint unavailable.",
        state: serializeSoloSession(sess)
      });
      return;
    }
    res.json({
      ok: true,
      hintWord: result.hintWord,
      clueText: result.clueText,
      state: serializeSoloSession(sess)
    });
  });
  app.post("/api/mpwh/solo/reveal", (req, res) => {
    const gameId = typeof req.body?.gameId === "string" ? req.body.gameId.trim() : "";
    const sess = soloSessions.get(gameId);
    if (!sess) {
      res.status(404).json({ ok: false, error: "Session expired.", expired: true });
      return;
    }
    if (sess.ladderSet.status === "playing") {
      sess.ladderSet.status = "gave_up";
      sess.ladderSet.finishedAt = Date.now();
    }
    sess.lastActiveAt = Date.now();
    res.json({ ok: true, state: serializeSoloSession(sess) });
  });
}

// server/mpwh/mountMpwh.ts
function sanitizeChannel(raw) {
  const cleaned = String(raw ?? "").trim().toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9_-]/g, "").slice(0, 48);
  return cleaned || "global";
}
function sanitizeOptionalSlug(raw) {
  return String(raw ?? "").trim().toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9_.:-]/g, "").slice(0, 160);
}
function sanitizeName(raw) {
  const cleaned = String(raw ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 26);
  return cleaned || "Player";
}
function isValidMode2(mode) {
  return mode === "classic" || mode === "dual" || mode === "quad";
}
function extractWordGuessFromChat(comment) {
  const trimmed = String(comment || "").trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  const cmdMatch = trimmed.match(/^(?:!guess|!g|!word|!w|\/g)\s+([^\s]+)$/i);
  if (cmdMatch) {
    candidate = cmdMatch[1];
  } else {
    const stripped = trimmed.replace(/^[.,!?;:'"()[\]]+|[.,!?;:'"()[\]]+$/g, "");
    if (/\s/.test(stripped)) return null;
    candidate = stripped;
  }
  const normalized = normalizeGuessWord(candidate);
  if (normalized.length < 2 || normalized.length > 32) return null;
  return normalized;
}
var MpwhManager = class {
  constructor(ns) {
    this.channels = /* @__PURE__ */ new Map();
    this.ns = ns;
    const cleanup = setInterval(() => {
      const cutoff = Date.now() - 4 * 60 * 60 * 1e3;
      for (const [ch, sess] of this.channels.entries()) {
        if (ch === "global") continue;
        const room = this.ns.adapter.rooms.get(ch);
        if ((!room || room.size === 0) && sess.lastActiveAt < cutoff) {
          this.clearChannelTimers(sess);
          this.channels.delete(ch);
        }
      }
    }, 30 * 60 * 1e3);
    cleanup.unref();
  }
  getOrCreateChannel(rawChannel) {
    const channel = sanitizeChannel(rawChannel);
    let sess = this.channels.get(channel);
    if (!sess) {
      sess = {
        channel,
        roundId: "idle",
        roundNumber: 0,
        mode: "classic",
        language: "en",
        ladderSet: null,
        nextRoundAt: null,
        roundWinners: [],
        recentActivity: [],
        guessFeed: [],
        pendingSolvedFeeds: /* @__PURE__ */ new Map(),
        bufferTimers: /* @__PURE__ */ new Set(),
        nextRoundTimer: null,
        autoNextRound: true,
        lastActiveAt: Date.now()
      };
      this.channels.set(channel, sess);
    }
    sess.lastActiveAt = Date.now();
    return sess;
  }
  setChannelIdentity(rawChannel, identity) {
    const sess = this.getOrCreateChannel(rawChannel);
    const cleanStreamer = sanitizeOptionalSlug(identity.streamerHandle);
    const cleanSession = sanitizeOptionalSlug(identity.sessionId);
    if (cleanStreamer) sess.streamerHandle = cleanStreamer;
    if (cleanSession) sess.ownerSessionId = cleanSession;
  }
  clearChannelTimers(sess) {
    for (const t of sess.bufferTimers) {
      clearTimeout(t);
    }
    sess.bufferTimers.clear();
    if (sess.nextRoundTimer) {
      clearTimeout(sess.nextRoundTimer);
      sess.nextRoundTimer = null;
    }
    sess.nextRoundAt = null;
  }
  pushActivity(sess, text, tone = "neutral") {
    sess.recentActivity.unshift({
      id: crypto6.randomUUID(),
      text,
      timestamp: Date.now(),
      tone
    });
    if (sess.recentActivity.length > 24) {
      sess.recentActivity.length = 24;
    }
  }
  pushGuessFeed(sess, entry) {
    sess.guessFeed.unshift({
      id: crypto6.randomUUID(),
      timestamp: Date.now(),
      ...entry
    });
    if (sess.guessFeed.length > 40) {
      sess.guessFeed.length = 40;
    }
  }
  getOnlineCount(channel) {
    return this.ns.adapter.rooms.get(channel)?.size ?? 0;
  }
  serializeGame(sess) {
    const now = Date.now();
    if (!sess.ladderSet) {
      return {
        channel: sess.channel,
        roundId: sess.roundId,
        roundNumber: sess.roundNumber,
        mode: sess.mode,
        language: sess.language,
        status: "idle",
        boards: [],
        totalGuesses: 0,
        hintsRemaining: getInitialHints(sess.mode),
        hintsUsed: 0,
        startedAt: null,
        finishedAt: null,
        nextRoundAt: null,
        serverNow: now,
        roundWinners: [],
        recentActivity: sess.recentActivity,
        guessFeed: sess.guessFeed
      };
    }
    const revealAll = sess.ladderSet.status === "won" || sess.ladderSet.status === "gave_up";
    return {
      channel: sess.channel,
      roundId: sess.roundId,
      roundNumber: sess.roundNumber,
      mode: sess.ladderSet.mode,
      language: sess.ladderSet.language,
      status: sess.ladderSet.status,
      boards: sess.ladderSet.boards.map(
        (b) => toBoardView(b, revealAll, sess.ladderSet.language, now)
      ),
      totalGuesses: sess.ladderSet.totalGuesses,
      hintsRemaining: sess.ladderSet.hintsRemaining,
      hintsUsed: sess.ladderSet.hintsUsed,
      startedAt: sess.ladderSet.startedAt,
      finishedAt: sess.ladderSet.finishedAt,
      nextRoundAt: sess.nextRoundAt,
      serverNow: now,
      roundWinners: sess.roundWinners,
      recentActivity: sess.recentActivity,
      guessFeed: sess.guessFeed
    };
  }
  broadcastGameState(sess) {
    this.ns.to(sess.channel).emit("mpwh:game_state", this.serializeGame(sess));
  }
  broadcastPresence(channel) {
    this.ns.to(channel).emit("mpwh:presence", {
      onlineCount: this.getOnlineCount(channel)
    });
  }
  computeRoundWinnerSummaries(sess, recordLeaderboard) {
    const set = sess.ladderSet;
    if (!set) return { summaries: [] };
    const now = Date.now();
    const durationMs = set.startedAt ? Math.max(1e3, now - set.startedAt) : 1e3;
    const winnerMap = /* @__PURE__ */ new Map();
    for (const board of set.boards) {
      for (const target of board.targets) {
        for (const w of target.winners) {
          const key = w.name.toLowerCase();
          let record = winnerMap.get(key);
          if (!record) {
            record = {
              name: w.name,
              tiktokHandle: w.tiktokHandle,
              wordsFound: /* @__PURE__ */ new Set(),
              firstSolves: 0
            };
            winnerMap.set(key, record);
          }
          if (!record.tiktokHandle && w.tiktokHandle) {
            record.tiktokHandle = w.tiktokHandle;
          }
          record.wordsFound.add(target.word);
          if (w.isFirst) record.firstSolves += 1;
        }
      }
    }
    const summaries = [];
    let latestEntry;
    for (const record of winnerMap.values()) {
      const wordsFoundArr = Array.from(record.wordsFound);
      const { score, pieces } = calculateWinnerScore(
        set.mode,
        set.totalGuesses,
        set.hintsUsed,
        durationMs,
        wordsFoundArr.length,
        record.firstSolves
      );
      summaries.push({
        name: record.name,
        tiktokHandle: record.tiktokHandle,
        wordsFound: wordsFoundArr,
        firstSolves: record.firstSolves,
        score,
        pieces
      });
      if (recordLeaderboard) {
        const entry = {
          id: crypto6.randomUUID(),
          playerName: record.name,
          mode: set.mode,
          score,
          pieces,
          guesses: set.totalGuesses,
          hintsUsed: set.hintsUsed,
          durationMs,
          wordsFound: wordsFoundArr.length,
          createdAt: now
        };
        addLeaderboardEntry(entry);
        latestEntry = entry;
      }
    }
    summaries.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.firstSolves - a.firstSolves;
    });
    return { summaries, latestEntry };
  }
  finalizeRoundAndRecordWinners(sess) {
    const set = sess.ladderSet;
    if (!set) return;
    const now = Date.now();
    const { summaries, latestEntry } = this.computeRoundWinnerSummaries(sess, true);
    sess.roundWinners = summaries;
    if (summaries.length > 0) {
      const topNames = summaries.slice(0, 3).map((w) => w.name).join(", ");
      const extra = summaries.length > 3 ? ` +${summaries.length - 3} more` : "";
      this.pushActivity(sess, `Round won by ${topNames}${extra}!`, "solve");
    } else {
      this.pushActivity(sess, "Round complete!", "solve");
    }
    this.ns.emit("mpwh:leaderboard_update", {
      leaderboard: getLeaderboard("all", 50),
      latestEntry
    });
    if (sess.autoNextRound) {
      const finishedRoundId = sess.roundId;
      sess.nextRoundAt = now + NEXT_ROUND_DELAY_MS;
      sess.nextRoundTimer = setTimeout(() => {
        if (sess.roundId !== finishedRoundId) return;
        this.startRound(sess.channel, sess.mode, sess.language);
      }, NEXT_ROUND_DELAY_MS);
    }
    this.broadcastGameState(sess);
  }
  queuePendingSolvedFeed(sess, word, entry) {
    const existing = sess.pendingSolvedFeeds.get(word) ?? [];
    existing.push(entry);
    sess.pendingSolvedFeeds.set(word, existing);
  }
  flushPendingSolvedFeeds(sess, words) {
    const keys = words ?? Array.from(sess.pendingSolvedFeeds.keys());
    for (const word of keys) {
      const queued = sess.pendingSolvedFeeds.get(word);
      if (!queued || queued.length === 0) continue;
      for (const entry of queued) {
        this.pushGuessFeed(sess, entry);
      }
      sess.pendingSolvedFeeds.delete(word);
    }
  }
  scheduleBufferExpiry(sess, roundId, solvedWords, delayMs) {
    const timer = setTimeout(() => {
      sess.bufferTimers.delete(timer);
      if (!sess.ladderSet || sess.roundId !== roundId) return;
      if (sess.ladderSet.status !== "playing") return;
      const now = Date.now();
      this.flushPendingSolvedFeeds(sess, solvedWords);
      for (const word of solvedWords) {
        const winnerNames = [];
        for (const board of sess.ladderSet.boards) {
          for (const target of board.targets) {
            if (target.word === word) {
              board.lastGuessWord = word;
              for (const w of target.winners) {
                if (!winnerNames.includes(w.name)) {
                  winnerNames.push(w.name);
                }
              }
            }
          }
        }
        if (winnerNames.length > 0) {
          const shown = winnerNames.slice(0, 3).join(", ");
          const extra = winnerNames.length > 3 ? ` +${winnerNames.length - 3} more` : "";
          this.pushActivity(
            sess,
            `${shown}${extra} found ${word.toUpperCase()}!`,
            "solve"
          );
        } else {
          this.pushActivity(sess, `Word revealed: ${word.toUpperCase()}`, "solve");
        }
      }
      const finalized = checkAndFinalizeRound(sess.ladderSet, now);
      if (finalized) {
        this.finalizeRoundAndRecordWinners(sess);
      } else {
        this.broadcastGameState(sess);
      }
    }, delayMs);
    sess.bufferTimers.add(timer);
  }
  startRound(rawChannel, mode, language, autoNextRound) {
    const sess = this.getOrCreateChannel(rawChannel);
    this.clearChannelTimers(sess);
    if (mode && isValidMode2(mode)) {
      sess.mode = mode;
    }
    if (language) {
      sess.language = normalizeDictionaryLanguage(language);
    }
    if (typeof autoNextRound === "boolean") {
      sess.autoNextRound = autoNextRound;
    }
    sess.roundNumber += 1;
    sess.roundId = crypto6.randomUUID();
    const secretWords = pickTargetWords(sess.mode, sess.language);
    sess.ladderSet = createLadderSet(sess.mode, secretWords, sess.language);
    sess.roundWinners = [];
    sess.recentActivity = [];
    sess.guessFeed = [];
    sess.pendingSolvedFeeds.clear();
    const modeLabel = sess.mode === "classic" ? "Classic (1 Word)" : sess.mode === "dual" ? "Dual Ladder (2 Words)" : "Quad Hunt (4 Boards)";
    this.pushActivity(
      sess,
      `Round #${sess.roundNumber} started \u2014 ${modeLabel}. Type a word!`,
      "system"
    );
    this.broadcastGameState(sess);
    return this.serializeGame(sess);
  }
  setMode(rawChannel, mode) {
    const sess = this.getOrCreateChannel(rawChannel);
    if (!isValidMode2(mode)) return this.serializeGame(sess);
    sess.mode = mode;
    if (!sess.ladderSet || sess.ladderSet.status === "idle") {
      this.broadcastGameState(sess);
      return this.serializeGame(sess);
    }
    return this.startRound(sess.channel, mode, sess.language);
  }
  setLanguage(rawChannel, rawLang) {
    const sess = this.getOrCreateChannel(rawChannel);
    const nextLang = normalizeDictionaryLanguage(rawLang);
    if (sess.language === nextLang) return this.serializeGame(sess);
    sess.language = nextLang;
    if (!sess.ladderSet || sess.ladderSet.status === "idle") {
      this.broadcastGameState(sess);
      return this.serializeGame(sess);
    }
    return this.startRound(sess.channel, sess.mode, nextLang);
  }
  submitGuess(rawChannel, rawWord, playerName, targetBoardIndex, tiktokHandle, avatarUrl) {
    const sess = this.getOrCreateChannel(rawChannel);
    if (!sess.ladderSet || sess.ladderSet.status !== "playing") {
      return {
        accepted: false,
        word: "",
        reason: "Press Start Game to begin a round.",
        matchedWords: [],
        wasLagBufferHit: false
      };
    }
    const cleanName = sanitizeName(playerName);
    const cleanAvatar = typeof avatarUrl === "string" && avatarUrl.trim() ? avatarUrl.trim().slice(0, 500) : void 0;
    const result = applyGuess(
      sess.ladderSet,
      rawWord,
      cleanName,
      targetBoardIndex,
      tiktokHandle,
      cleanAvatar
    );
    if (!result.accepted) {
      if (result.alreadyGuessed && result.word) {
        this.pushGuessFeed(sess, {
          playerName: cleanName,
          tiktokHandle,
          avatarUrl: cleanAvatar,
          word: result.word,
          alreadyGuessed: true,
          status: "duplicate"
        });
        this.broadcastGameState(sess);
      }
      return {
        accepted: false,
        word: result.word,
        reason: result.reason,
        matchedWords: [],
        wasLagBufferHit: false
      };
    }
    if (result.firstSolvedWords.length > 0) {
      for (const solvedWord of result.firstSolvedWords) {
        this.queuePendingSolvedFeed(sess, solvedWord, {
          playerName: cleanName,
          tiktokHandle,
          avatarUrl: cleanAvatar,
          word: result.word,
          alreadyGuessed: false,
          status: "solved"
        });
      }
      const delayMs = result.newBufferEndsAt ? Math.max(100, result.newBufferEndsAt - Date.now() + 40) : STREAM_LAG_BUFFER_MS + 40;
      this.scheduleBufferExpiry(sess, sess.roundId, result.firstSolvedWords, delayMs);
      return {
        accepted: true,
        word: result.word,
        matchedWords: [],
        wasLagBufferHit: false
      };
    }
    if (result.bufferMatchedWords.length > 0) {
      if (!result.duplicateBufferWinner) {
        for (const matchedWord of result.bufferMatchedWords) {
          this.queuePendingSolvedFeed(sess, matchedWord, {
            playerName: cleanName,
            tiktokHandle,
            avatarUrl: cleanAvatar,
            word: result.word,
            alreadyGuessed: false,
            status: "solved"
          });
        }
      }
      return {
        accepted: true,
        word: result.word,
        matchedWords: [],
        wasLagBufferHit: false
      };
    }
    this.pushGuessFeed(sess, {
      playerName: cleanName,
      tiktokHandle,
      avatarUrl: cleanAvatar,
      word: result.word,
      alreadyGuessed: false,
      status: "guess"
    });
    this.pushActivity(sess, `${cleanName} guessed ${result.word.toUpperCase()}`, "neutral");
    this.broadcastGameState(sess);
    return {
      accepted: true,
      word: result.word,
      matchedWords: [],
      wasLagBufferHit: false
    };
  }
  useHint(rawChannel, hintType, boardIndex, targetIndex, requestedBy) {
    const sess = this.getOrCreateChannel(rawChannel);
    if (!sess.ladderSet || sess.ladderSet.status !== "playing") {
      return { ok: false, error: "Start a game first to use hints." };
    }
    const res = applyHint(
      sess.ladderSet,
      hintType,
      boardIndex,
      targetIndex,
      requestedBy
    );
    if (!res.accepted) {
      return { ok: false, error: res.reason ?? "Hint unavailable." };
    }
    if (res.hintWord) {
      this.pushActivity(sess, `Hint placed ${res.hintWord.toUpperCase()}`, "hint");
    } else if (res.clueText) {
      this.pushActivity(sess, `Letter clue revealed: ${res.clueText}`, "hint");
    }
    this.broadcastGameState(sess);
    return { ok: true };
  }
  revealGame(rawChannel) {
    const sess = this.getOrCreateChannel(rawChannel);
    if (!sess.ladderSet || sess.ladderSet.status !== "playing") return;
    this.clearChannelTimers(sess);
    this.flushPendingSolvedFeeds(sess);
    const now = Date.now();
    sess.ladderSet.status = "gave_up";
    sess.ladderSet.finishedAt = now;
    const { summaries } = this.computeRoundWinnerSummaries(sess, false);
    sess.roundWinners = summaries;
    this.pushActivity(sess, "Round revealed by host.", "system");
    if (sess.mode === "quad" && sess.autoNextRound) {
      const finishedRoundId = sess.roundId;
      sess.nextRoundAt = now + NEXT_ROUND_DELAY_MS;
      sess.nextRoundTimer = setTimeout(() => {
        if (sess.roundId !== finishedRoundId) return;
        this.startRound(sess.channel, sess.mode, sess.language);
      }, NEXT_ROUND_DELAY_MS);
    }
    this.broadcastGameState(sess);
  }
  /**
   * Forwards external TikFinity / BetterTok webhook chat messages strictly into matching Word Hunt Extreme rooms.
   */
  injectExternalWebhookChat(target, payload) {
    const candidateWord = extractWordGuessFromChat(payload.comment);
    if (!candidateWord) return 0;
    const targetObj = typeof target === "string" ? { streamerHint: target } : target || {};
    const cleanChannel = targetObj.channel?.trim() ? sanitizeChannel(targetObj.channel) : "";
    const cleanHint = sanitizeOptionalSlug(targetObj.streamerHint);
    const cleanSessionId = sanitizeOptionalSlug(targetObj.sessionId);
    if (!cleanChannel && !cleanHint && !cleanSessionId) {
      return 0;
    }
    const displayName = sanitizeName(payload.nickname || payload.uniqueId || "Viewer");
    const tiktokHandle = payload.uniqueId || payload.nickname || void 0;
    const targetSessions = /* @__PURE__ */ new Set();
    if (cleanChannel) {
      const exact = this.channels.get(cleanChannel);
      if (exact && exact.ladderSet?.status === "playing") {
        targetSessions.add(exact);
      }
    }
    for (const sess of this.channels.values()) {
      if (sess.ladderSet?.status !== "playing") continue;
      if (cleanSessionId && sess.ownerSessionId && sess.ownerSessionId === cleanSessionId) {
        targetSessions.add(sess);
        continue;
      }
      if (cleanHint && (sess.channel === cleanHint || sanitizeOptionalSlug(sess.streamerHandle) === cleanHint)) {
        targetSessions.add(sess);
      }
    }
    let forwarded = 0;
    for (const sess of targetSessions) {
      if (sess.ladderSet?.status !== "playing") continue;
      this.submitGuess(
        sess.channel,
        candidateWord,
        displayName,
        null,
        tiktokHandle,
        payload.profilePictureUrl
      );
      forwarded += 1;
    }
    return forwarded;
  }
};
function mountMpwh(app, io) {
  const mpwhIo = io.of("/mpwh");
  const manager = new MpwhManager(mpwhIo);
  mountMpwhSoloRoutes(app);
  app.get("/api/mpwh/health", (req, res) => {
    const channel = sanitizeChannel(req.query.channel);
    const sess = manager.getOrCreateChannel(channel);
    res.json({
      ok: true,
      channel: sess.channel,
      language: sess.language,
      dictionarySize: getDictionarySize(sess.language),
      status: sess.ladderSet?.status ?? "idle",
      roundNumber: sess.roundNumber
    });
  });
  app.get("/api/mpwh/game", (req, res) => {
    const channel = sanitizeChannel(req.query.channel);
    const sess = manager.getOrCreateChannel(channel);
    if (typeof req.query.language === "string" && (!sess.ladderSet || sess.ladderSet.status === "idle")) {
      sess.language = normalizeDictionaryLanguage(req.query.language);
    }
    res.json({ game: manager.serializeGame(sess) });
  });
  app.post("/api/mpwh/game/start", (req, res) => {
    const channel = sanitizeChannel(req.body?.channel ?? req.query.channel);
    const requestedMode = req.body?.mode;
    const requestedLang = req.body?.language;
    manager.setChannelIdentity(channel, {
      streamerHandle: req.body?.streamerHandle,
      sessionId: req.body?.sessionId
    });
    const mode = isValidMode2(requestedMode) ? requestedMode : void 0;
    const lang = typeof requestedLang === "string" ? normalizeDictionaryLanguage(requestedLang) : void 0;
    const game = manager.startRound(channel, mode, lang);
    res.json({ game });
  });
  app.post("/api/mpwh/stream/guess", (req, res) => {
    const channel = sanitizeChannel(req.body?.channel ?? req.query.channel);
    const word = typeof req.body?.word === "string" ? req.body.word : "";
    const username = sanitizeName(req.body?.username ?? req.body?.playerName ?? "Viewer");
    const tiktokHandle = typeof req.body?.uniqueId === "string" ? req.body.uniqueId : username;
    const avatarUrl = typeof req.body?.avatarUrl === "string" ? req.body.avatarUrl : typeof req.body?.profilePictureUrl === "string" ? req.body.profilePictureUrl : void 0;
    const targetBoardIndex = typeof req.body?.targetBoardIndex === "number" ? req.body.targetBoardIndex : null;
    const outcome = manager.submitGuess(
      channel,
      word,
      username,
      targetBoardIndex,
      tiktokHandle,
      avatarUrl
    );
    const sess = manager.getOrCreateChannel(channel);
    res.json({ ...outcome, game: manager.serializeGame(sess) });
  });
  app.get("/api/mpwh/leaderboard", (req, res) => {
    const rawFilter = typeof req.query.mode === "string" ? req.query.mode : "all";
    const filter = isValidMode2(rawFilter) ? rawFilter : "all";
    const limit = Number(req.query.limit ?? 50);
    res.json({
      entries: getLeaderboard(filter, Number.isFinite(limit) ? limit : 50)
    });
  });
  mpwhIo.on("connection", (socket) => {
    const auth = socket.handshake.auth || {};
    const channel = sanitizeChannel(auth.channel || socket.handshake.query.channel);
    let playerName = sanitizeName(
      auth.playerName || `Player-${Math.floor(100 + Math.random() * 900)}`
    );
    void socket.join(channel);
    const sess = manager.getOrCreateChannel(channel);
    manager.setChannelIdentity(channel, {
      streamerHandle: auth.streamerHandle,
      sessionId: auth.sessionId
    });
    if (typeof auth.language === "string" && (!sess.ladderSet || sess.ladderSet.status === "idle")) {
      sess.language = normalizeDictionaryLanguage(auth.language);
    }
    socket.emit("mpwh:welcome", {
      clientId: socket.id,
      onlineCount: mpwhIo.adapter.rooms.get(channel)?.size ?? 1,
      game: manager.serializeGame(sess),
      leaderboard: getLeaderboard("all", 50)
    });
    manager.broadcastPresence(channel);
    socket.on("mpwh:set_name", (payload) => {
      if (payload?.playerName) {
        playerName = sanitizeName(payload.playerName);
      }
    });
    socket.on(
      "mpwh:set_streamer",
      (payload) => {
        manager.setChannelIdentity(channel, {
          streamerHandle: payload?.streamerHandle,
          sessionId: payload?.sessionId
        });
      }
    );
    socket.on("mpwh:set_mode", (payload) => {
      if (payload?.mode && isValidMode2(payload.mode)) {
        manager.setMode(channel, payload.mode);
      }
    });
    socket.on("mpwh:set_language", (payload) => {
      if (typeof payload?.language === "string") {
        manager.setLanguage(channel, payload.language);
      }
    });
    socket.on(
      "mpwh:start_game",
      (payload) => {
        manager.setChannelIdentity(channel, {
          streamerHandle: payload?.streamerHandle,
          sessionId: payload?.sessionId
        });
        const mode = payload?.mode && isValidMode2(payload.mode) ? payload.mode : void 0;
        const lang = typeof payload?.language === "string" ? normalizeDictionaryLanguage(payload.language) : void 0;
        manager.startRound(channel, mode, lang, payload?.autoNextRound);
      }
    );
    socket.on(
      "mpwh:submit_guess",
      (payload) => {
        const guesser = typeof payload?.playerName === "string" && payload.playerName.trim() ? sanitizeName(payload.playerName) : playerName;
        const outcome = manager.submitGuess(
          channel,
          payload?.word ?? "",
          guesser,
          payload?.targetBoardIndex ?? null,
          payload?.tiktokHandle,
          payload?.avatarUrl
        );
        if (!payload?.silent) {
          socket.emit("mpwh:guess_result", outcome);
        }
      }
    );
    socket.on(
      "mpwh:use_hint",
      (payload) => {
        const hintType = payload?.hintType === "clue" ? "clue" : "bracket";
        const boardIndex = typeof payload?.boardIndex === "number" ? payload.boardIndex : 0;
        const targetIndex = typeof payload?.targetIndex === "number" ? payload.targetIndex : 0;
        const res = manager.useHint(channel, hintType, boardIndex, targetIndex, playerName);
        if (!res.ok && res.error) {
          socket.emit("mpwh:error", { message: res.error });
        }
      }
    );
    socket.on("mpwh:reveal_game", () => {
      manager.revealGame(channel);
    });
    socket.on("disconnect", () => {
      manager.broadcastPresence(channel);
    });
  });
  return { manager };
}

// server/mysql-db.ts
import dotenv from "dotenv";
import fs4 from "fs";
import path4 from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
try {
  const currentDir = path4.dirname(fileURLToPath(import.meta.url));
  const candidateEnvPaths = [
    path4.resolve(process.cwd(), ".env"),
    path4.resolve(currentDir, ".env"),
    path4.resolve(currentDir, "..", ".env")
  ];
  for (const envPath of candidateEnvPaths) {
    if (fs4.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
} catch {
}
var SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    linked_tiktok_handle VARCHAR(40) NOT NULL DEFAULT '',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'en',
    dark_mode TINYINT(1) NOT NULL DEFAULT 1,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id),
    KEY idx_users_updated_at (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS user_progress (
    user_id VARCHAR(128) NOT NULL,
    bucket_id VARCHAR(40) NOT NULL,
    payload_json LONGTEXT NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id, bucket_id),
    KEY idx_user_progress_updated_at (updated_at),
    CONSTRAINT fk_user_progress_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS registered_users (
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    tiktok_connected TINYINT(1) NOT NULL DEFAULT 0,
    linked_tiktok_handle VARCHAR(40) NOT NULL DEFAULT '',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    auth_provider VARCHAR(16) NOT NULL DEFAULT 'email',
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id),
    KEY idx_registered_users_updated_at (updated_at),
    KEY idx_registered_users_tiktok (linked_tiktok_handle)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS tiktok_avatars (
    username VARCHAR(40) NOT NULL,
    content_type VARCHAR(64) NOT NULL DEFAULT 'image/jpeg',
    data_url MEDIUMTEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (username),
    KEY idx_tiktok_avatars_updated_at (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS leaderboard (
    entry_id VARCHAR(128) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    game_id VARCHAR(32) NOT NULL,
    puzzle_id VARCHAR(64) NOT NULL,
    puzzle_title VARCHAR(100) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    metric_label VARCHAR(60) NOT NULL,
    sub_metric_label VARCHAR(80) NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (entry_id),
    KEY idx_leaderboard_game_score (game_id, score DESC),
    KEY idx_leaderboard_score (score DESC),
    KEY idx_leaderboard_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS highscores (
    score_id VARCHAR(128) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    puzzle_id VARCHAR(64) NOT NULL,
    mode VARCHAR(32) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    words_found INT NOT NULL DEFAULT 0,
    total_words INT NOT NULL DEFAULT 1,
    bonus_words_count INT NOT NULL DEFAULT 0,
    found_featured TINYINT(1) NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (score_id),
    KEY idx_highscores_user_score (user_id, score DESC),
    KEY idx_highscores_score (score DESC)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
];
var pool = null;
var initPromise = null;
var isConnected = false;
var lastError = null;
var nextRetryAt = 0;
var lastLoggedError = null;
var RETRY_COOLDOWN_MS = 6e4;
function readEnvTrimmed(key) {
  const raw = String(process.env[key] || "").trim();
  if (raw.length >= 2 && (raw.startsWith('"') && raw.endsWith('"') || raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}
function readFirstEnv(keys) {
  for (const key of keys) {
    const val = readEnvTrimmed(key);
    if (val) return val;
  }
  return "";
}
function readFirstRawEnv(keys) {
  for (const key of keys) {
    const raw = process.env[key];
    if (typeof raw === "string" && raw.length > 0) {
      return raw;
    }
  }
  return "";
}
function getMissingMysqlEnvVars() {
  const mysqlUrl = readFirstEnv(["MYSQL_URL", "DATABASE_URL"]);
  if (mysqlUrl && /^mysql2?:\/\//i.test(mysqlUrl)) {
    return [];
  }
  const missing = [];
  if (!readFirstEnv(["MYSQL_HOST", "DB_HOST", "HOSTINGER_MYSQL_HOST"])) {
    missing.push("MYSQL_HOST");
  }
  if (!readFirstEnv(["MYSQL_USER", "MYSQL_USERNAME", "DB_USER", "DB_USERNAME"])) {
    missing.push("MYSQL_USER");
  }
  if (!readFirstEnv(["MYSQL_DATABASE", "MYSQL_DB", "MYSQL_NAME", "DB_DATABASE", "DB_NAME"])) {
    missing.push("MYSQL_DATABASE");
  }
  if (!readFirstRawEnv(["MYSQL_PASSWORD", "MYSQL_PASS", "DB_PASSWORD", "DB_PASS"])) {
    missing.push("MYSQL_PASSWORD");
  }
  return missing;
}
function isLoopbackHost(host) {
  const normalized = host.trim().toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1" || normalized === "[::1]" || normalized === "0.0.0.0";
}
function formatSafeMysqlError(err, targetHost, targetPort) {
  const errObj = err;
  const code = String(errObj?.code || "").toUpperCase();
  const rawMsg = String(errObj?.message || "");
  const isRefused = code === "ECONNREFUSED" || rawMsg.includes("ECONNREFUSED");
  if (isRefused && isLoopbackHost(targetHost)) {
    return `Cannot reach MySQL at localhost:${targetPort} from this preview server (Firestore fallback is active). Keep MYSQL_HOST=localhost when deploying on Hostinger, or set MYSQL_HOST to Hostinger's Remote MySQL hostname (and enable Remote MySQL in Hostinger) to connect from preview.`;
  }
  if (isRefused) {
    return `MySQL server refused the connection on port ${targetPort} (Firestore fallback is active). Verify your MySQL host, port, and Remote MySQL access settings.`;
  }
  if (code === "ETIMEDOUT" || code === "ECONNRESET" || code === "ENOTFOUND") {
    return `MySQL server is unreachable (${code}; Firestore fallback is active). Verify MYSQL_HOST and Remote MySQL permissions in Hostinger.`;
  }
  if (code === "ER_ACCESS_DENIED_ERROR") {
    return "MySQL authentication failed (access denied; Firestore fallback is active). Check MYSQL_USER, MYSQL_PASSWORD, and Remote MySQL host permissions.";
  }
  if (code === "ER_BAD_DB_ERROR") {
    return "MySQL database name was not found (Firestore fallback is active). Verify MYSQL_DATABASE matches your Hostinger database name.";
  }
  const sanitized = rawMsg.replace(/mysql2?:\/\/[^\s]+/gi, "mysql://***").trim();
  return sanitized || "MySQL connection unavailable (Firestore fallback is active).";
}
function buildPoolConfig() {
  const mysqlUrl = readFirstEnv(["MYSQL_URL", "DATABASE_URL"]);
  const useSsl = readFirstEnv(["MYSQL_SSL", "DB_SSL"]).toLowerCase() === "true";
  if (mysqlUrl && /^mysql2?:\/\//i.test(mysqlUrl)) {
    let targetHost = "mysql";
    let targetPort = 3306;
    try {
      const parsed = new URL(mysqlUrl);
      targetHost = parsed.hostname || "mysql";
      const parsedPort = Number(parsed.port || 3306);
      targetPort = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3306;
    } catch {
    }
    return {
      targetHost,
      targetPort,
      options: {
        uri: mysqlUrl,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 8e3,
        ...useSsl ? { ssl: { rejectUnauthorized: false } } : {}
      }
    };
  }
  let host = readFirstEnv(["MYSQL_HOST", "DB_HOST", "HOSTINGER_MYSQL_HOST"]);
  const user = readFirstEnv(["MYSQL_USER", "MYSQL_USERNAME", "DB_USER", "DB_USERNAME"]);
  const database = readFirstEnv([
    "MYSQL_DATABASE",
    "MYSQL_DB",
    "MYSQL_NAME",
    "DB_DATABASE",
    "DB_NAME"
  ]);
  const password = readFirstRawEnv(["MYSQL_PASSWORD", "MYSQL_PASS", "DB_PASSWORD", "DB_PASS"]);
  const portEnv = readFirstEnv(["MYSQL_PORT", "DB_PORT"]);
  let port = Number(portEnv || 3306);
  if (!host && user && database) {
    host = "localhost";
  }
  if (host && host.includes(":") && !host.startsWith("[")) {
    const colonIdx = host.lastIndexOf(":");
    const maybePort = Number(host.slice(colonIdx + 1));
    if (Number.isFinite(maybePort) && maybePort > 0 && maybePort <= 65535) {
      host = host.slice(0, colonIdx).trim();
      if (!portEnv) {
        port = maybePort;
      }
    }
  }
  if (!host || !user || !database) {
    return null;
  }
  const resolvedPort = Number.isFinite(port) && port > 0 ? port : 3306;
  return {
    targetHost: host,
    targetPort: resolvedPort,
    options: {
      host,
      port: resolvedPort,
      user,
      password,
      database,
      charset: "utf8mb4",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 8e3,
      ...useSsl ? { ssl: { rejectUnauthorized: false } } : {}
    }
  };
}
function isMysqlConfigured() {
  return buildPoolConfig() !== null;
}
async function initMysqlDatabase(force = false) {
  if (isConnected && pool) return true;
  if (initPromise) return initPromise;
  const resolved = buildPoolConfig();
  if (!resolved) {
    isConnected = false;
    lastError = null;
    nextRetryAt = 0;
    return false;
  }
  if (!force && nextRetryAt > Date.now()) {
    return false;
  }
  initPromise = (async () => {
    let nextPool = null;
    try {
      nextPool = mysql.createPool(resolved.options);
      const conn = await nextPool.getConnection();
      try {
        await conn.ping();
        for (const sql of SCHEMA_STATEMENTS) {
          await conn.execute(sql);
        }
        for (const alterSql of [
          `ALTER TABLE users ADD COLUMN avatar_url VARCHAR(512) NOT NULL DEFAULT '' AFTER linked_tiktok_handle`,
          `ALTER TABLE registered_users ADD COLUMN avatar_url VARCHAR(512) NOT NULL DEFAULT '' AFTER linked_tiktok_handle`
        ]) {
          try {
            await conn.execute(alterSql);
          } catch {
          }
        }
      } finally {
        conn.release();
      }
      pool = nextPool;
      isConnected = true;
      lastError = null;
      nextRetryAt = 0;
      lastLoggedError = null;
      console.log("[MySQL] Connected to Hostinger MySQL and verified schema.");
      return true;
    } catch (err) {
      if (nextPool) {
        void nextPool.end().catch(() => {
        });
      }
      isConnected = false;
      pool = null;
      nextRetryAt = Date.now() + RETRY_COOLDOWN_MS;
      const friendlyError = formatSafeMysqlError(
        err,
        resolved.targetHost,
        resolved.targetPort
      );
      lastError = friendlyError;
      if (lastLoggedError !== friendlyError) {
        lastLoggedError = friendlyError;
        console.warn("[MySQL] Fallback to Firestore:", friendlyError);
      }
      return false;
    } finally {
      initPromise = null;
    }
  })();
  return initPromise;
}
function getMysqlPool() {
  return isConnected ? pool : null;
}
async function getMysqlStatus(includeCounts = false) {
  const configured = isMysqlConfigured();
  if (!configured) {
    return {
      configured: false,
      connected: false,
      mode: "firestore-fallback",
      error: null,
      missingEnvVars: getMissingMysqlEnvVars(),
      tables: null
    };
  }
  if (!isConnected && !pool) {
    await initMysqlDatabase(includeCounts);
  }
  if (!isConnected || !pool) {
    return {
      configured: true,
      connected: false,
      mode: "firestore-fallback",
      error: lastError || "Could not connect to MySQL database.",
      tables: null
    };
  }
  if (!includeCounts) {
    return {
      configured: true,
      connected: true,
      mode: "mysql",
      error: null,
      tables: null
    };
  }
  try {
    const [
      [uRows],
      [pRows],
      [rRows],
      [lRows],
      [hRows]
    ] = await Promise.all([
      pool.query("SELECT COUNT(*) AS cnt FROM users"),
      pool.query("SELECT COUNT(*) AS cnt FROM user_progress"),
      pool.query("SELECT COUNT(*) AS cnt FROM registered_users"),
      pool.query("SELECT COUNT(*) AS cnt FROM leaderboard"),
      pool.query("SELECT COUNT(*) AS cnt FROM highscores")
    ]);
    const readCnt = (rows) => Number(Array.isArray(rows) && rows[0]?.cnt || 0);
    return {
      configured: true,
      connected: true,
      mode: "mysql",
      error: null,
      tables: {
        users: readCnt(uRows),
        user_progress: readCnt(pRows),
        registered_users: readCnt(rRows),
        leaderboard: readCnt(lRows),
        highscores: readCnt(hRows)
      }
    };
  } catch (err) {
    const resolved = buildPoolConfig();
    return {
      configured: true,
      connected: false,
      mode: "firestore-fallback",
      error: formatSafeMysqlError(
        err,
        resolved?.targetHost || "mysql",
        resolved?.targetPort || 3306
      ),
      tables: null
    };
  }
}

// server/firebase-token.ts
import fs5 from "fs";
import path5 from "path";
import { fileURLToPath as fileURLToPath2 } from "url";
import { getApps, getApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
var __filename = fileURLToPath2(import.meta.url);
var __dirname = path5.dirname(__filename);
var ADMIN_EMAILS = /* @__PURE__ */ new Set(["phreakfrog@gmail.com"]);
var cachedProjectId;
var cachedAdminApp;
function readFirebaseProjectId() {
  if (cachedProjectId !== void 0) return cachedProjectId;
  const envId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
  if (envId && envId !== "remixed-project-id") {
    cachedProjectId = envId;
    return cachedProjectId;
  }
  const candidates = [
    path5.resolve(__dirname, "..", "firebase-applet-config.json"),
    path5.resolve(process.cwd(), "firebase-applet-config.json")
  ];
  for (const cfgPath of candidates) {
    try {
      if (!fs5.existsSync(cfgPath)) continue;
      const raw = JSON.parse(fs5.readFileSync(cfgPath, "utf8"));
      const pid = String(raw?.projectId || "").trim();
      if (pid && pid !== "remixed-project-id") {
        cachedProjectId = pid;
        return cachedProjectId;
      }
    } catch {
    }
  }
  cachedProjectId = null;
  return null;
}
function getFirebaseVerifyApp() {
  if (cachedAdminApp !== void 0) return cachedAdminApp;
  const projectId = readFirebaseProjectId();
  if (!projectId) {
    cachedAdminApp = null;
    return null;
  }
  try {
    cachedAdminApp = getApps().length ? getApp() : initializeApp({ projectId });
    return cachedAdminApp;
  } catch (err) {
    console.error("[FirebaseAuth] Failed to initialize token verifier:", err);
    cachedAdminApp = null;
    return null;
  }
}
async function verifyFirebaseBearerToken(req) {
  const authHeader = String(req.headers.authorization || "").trim();
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    return null;
  }
  const app = getFirebaseVerifyApp();
  if (!app) {
    return null;
  }
  try {
    const decoded = await getAuth(app).verifyIdToken(token);
    if (!decoded?.uid) return null;
    return {
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : null,
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === "string" ? decoded.name : null,
      signInProvider: typeof decoded.firebase?.sign_in_provider === "string" ? decoded.firebase.sign_in_provider : null
    };
  } catch {
    return null;
  }
}
function isVerifiedAdminUser(user) {
  if (!user || !user.emailVerified || !user.email) return false;
  return ADMIN_EMAILS.has(user.email.trim().toLowerCase());
}

// server/mysql-routes.ts
var ID_REGEX = /^[a-zA-Z0-9_-]+$/;
var TIKTOK_HANDLE_REGEX = /^(@[a-zA-Z0-9_.-]+)?$/;
var ALLOWED_LANGUAGES = /* @__PURE__ */ new Set(["en", "es", "fr", "de", "it", "pt", "tl"]);
var ALLOWED_PROVIDERS = /* @__PURE__ */ new Set(["email", "google", "site"]);
var ALLOWED_SQUARED_MODES = /* @__PURE__ */ new Set(["express-3x3", "daily-4x4", "royal-5x5"]);
var ALLOWED_LEADERBOARD_GAMES = /* @__PURE__ */ new Set([
  "crossword",
  "rebus",
  "squared",
  "thematix",
  "destack",
  "unolingo",
  "wikirec",
  "wikicon",
  "mpsearch",
  "mpdifference",
  "mpcolossal",
  "tekscodle",
  "wordhunt",
  "goingdeep"
]);
var ALLOWED_PROGRESS_BUCKETS = /* @__PURE__ */ new Set([
  "daily_streaks",
  "interactive_scores",
  "crossword",
  "rebus",
  "squared",
  "thematix",
  "destack",
  "unolingo",
  "mpsearch",
  "mpdifference",
  "mpcolossal",
  "tekscodle",
  "wordhunt",
  "goingdeep"
]);
function isValidId(val, maxLen = 128) {
  return typeof val === "string" && val.length >= 1 && val.length <= maxLen && ID_REGEX.test(val);
}
function sanitizeDisplayName(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "Player";
  if (trimmed.toLowerCase().includes("phreakfrog")) {
    return "Missing Piece Host";
  }
  const clean = trimmed.includes("@") ? trimmed.split("@")[0] || "Player" : trimmed;
  return clean.slice(0, 60) || "Player";
}
function sanitizeTikTokHandle2(raw) {
  const cleaned = String(raw || "").trim().replace(/^@+/, "").toLowerCase();
  if (!cleaned) return "";
  const formatted = `@${cleaned}`;
  if (formatted.length > 40 || !TIKTOK_HANDLE_REGEX.test(formatted)) return "";
  return formatted;
}
function sanitizeLanguage(raw) {
  const code = String(raw || "en").trim().toLowerCase();
  return ALLOWED_LANGUAGES.has(code) ? code : "en";
}
function sanitizeProvider(raw, fallback = "email") {
  const p = String(raw || fallback).trim().toLowerCase();
  return ALLOWED_PROVIDERS.has(p) ? p : fallback;
}
function toSafeTimestamp(raw, fallback = Date.now()) {
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return Math.floor(num);
  return fallback;
}
async function requireAuthUser(req, res) {
  const authUser = await verifyFirebaseBearerToken(req);
  if (!authUser || !isValidId(authUser.uid, 128)) {
    res.status(401).json({ ok: false, error: "Valid Firebase sign-in token required." });
    return null;
  }
  return authUser;
}
function sanitizeAvatarUrl(raw, linkedTikTokHandle) {
  const cleanHandle = sanitizeTikTokHandle2(linkedTikTokHandle);
  if (cleanHandle) {
    return `/api/tiktok/avatar/${encodeURIComponent(cleanHandle.replace(/^@+/, ""))}`;
  }
  const s = String(raw || "").trim().slice(0, 512);
  if (!s) return "";
  if (s.startsWith("https://") && !s.includes(" ")) return s;
  if (/^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/i.test(s)) return s;
  return "";
}
async function getMysqlTikTokAvatar(cleanUsername) {
  const pool2 = getMysqlPool();
  if (!pool2 || !cleanUsername) return null;
  try {
    const [rows] = await pool2.execute(
      `SELECT username, content_type, data_url, updated_at
       FROM tiktok_avatars
       WHERE username = ?
       LIMIT 1`,
      [cleanUsername]
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    if (typeof r.data_url !== "string" || !r.data_url.startsWith("data:image/")) {
      return null;
    }
    return {
      username: `@${cleanUsername}`,
      contentType: String(r.content_type || "image/jpeg"),
      dataUrl: r.data_url,
      updatedAt: Number(r.updated_at) || Date.now()
    };
  } catch {
    return null;
  }
}
async function saveMysqlTikTokAvatar(record) {
  const pool2 = getMysqlPool();
  if (!pool2 || !record.cleanUsername || !record.dataUrl.startsWith("data:image/")) return;
  try {
    await pool2.execute(
      `INSERT INTO tiktok_avatars (username, content_type, data_url, updated_at)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content_type = VALUES(content_type),
         data_url = VALUES(data_url),
         updated_at = VALUES(updated_at)`,
      [
        record.cleanUsername.slice(0, 40),
        record.contentType.slice(0, 64),
        record.dataUrl,
        record.updatedAt
      ]
    );
  } catch {
  }
}
async function getMysqlRegisteredUsersForAdmin() {
  const pool2 = getMysqlPool();
  if (!pool2) return null;
  try {
    const [rows] = await pool2.query(
      `SELECT user_id, display_name, tiktok_connected, linked_tiktok_handle, avatar_url, auth_provider, created_at, updated_at
       FROM registered_users
       ORDER BY updated_at DESC
       LIMIT 1000`
    );
    return rows.map((r) => {
      const handle = sanitizeTikTokHandle2(r.linked_tiktok_handle);
      return {
        uid: String(r.user_id),
        displayName: sanitizeDisplayName(r.display_name),
        tiktokConnected: Boolean(r.tiktok_connected || handle),
        linkedTikTokHandle: handle,
        avatarUrl: sanitizeAvatarUrl(r.avatar_url, handle),
        authProvider: sanitizeProvider(r.auth_provider, "email"),
        createdAt: Number(r.created_at) || Date.now(),
        updatedAt: Number(r.updated_at) || Date.now()
      };
    });
  } catch {
    return null;
  }
}
function registerMysqlRoutes(app) {
  void initMysqlDatabase();
  app.get("/api/db/status", async (req, res) => {
    const includeCounts = req.query.counts === "1" || req.query.counts === "true";
    const status = await getMysqlStatus(includeCounts);
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, ...status });
  });
  app.get("/api/db/me/profile", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    try {
      const [rows] = await pool2.execute(
        `SELECT user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at, updated_at
         FROM users
         WHERE user_id = ?
         LIMIT 1`,
        [authUser.uid]
      );
      if (rows.length === 0) {
        res.json({ ok: true, profile: null });
        return;
      }
      const r = rows[0];
      const handle = sanitizeTikTokHandle2(r.linked_tiktok_handle);
      res.json({
        ok: true,
        profile: {
          userId: String(r.user_id),
          displayName: sanitizeDisplayName(r.display_name),
          linkedTikTokHandle: handle,
          avatarUrl: sanitizeAvatarUrl(r.avatar_url, handle),
          preferredLanguage: sanitizeLanguage(r.preferred_language),
          darkMode: Boolean(r.dark_mode),
          createdAt: Number(r.created_at),
          updatedAt: Number(r.updated_at)
        }
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/me/profile error:", err);
      res.status(500).json({ ok: false, error: "Failed to load user profile." });
    }
  });
  app.put("/api/db/me/profile", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const now = Date.now();
    try {
      const [existingRows] = await pool2.execute(
        `SELECT user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at
         FROM users
         WHERE user_id = ?
         LIMIT 1`,
        [authUser.uid]
      );
      if (existingRows.length === 0) {
        const displayName2 = sanitizeDisplayName(
          body.displayName ?? authUser.name ?? authUser.email?.split("@")[0]
        );
        const linkedTikTokHandle2 = sanitizeTikTokHandle2(body.linkedTikTokHandle);
        const avatarUrl2 = sanitizeAvatarUrl(body.avatarUrl, linkedTikTokHandle2);
        const preferredLanguage2 = sanitizeLanguage(body.preferredLanguage);
        const darkMode2 = typeof body.darkMode === "boolean" ? body.darkMode : true;
        await pool2.execute(
          `INSERT INTO users (user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            authUser.uid,
            displayName2,
            linkedTikTokHandle2,
            avatarUrl2,
            preferredLanguage2,
            darkMode2 ? 1 : 0,
            now,
            now
          ]
        );
        res.json({
          ok: true,
          profile: {
            userId: authUser.uid,
            displayName: displayName2,
            linkedTikTokHandle: linkedTikTokHandle2,
            avatarUrl: avatarUrl2,
            preferredLanguage: preferredLanguage2,
            darkMode: darkMode2,
            createdAt: now,
            updatedAt: now
          }
        });
        return;
      }
      const prev = existingRows[0];
      const displayName = body.displayName !== void 0 ? sanitizeDisplayName(body.displayName) : sanitizeDisplayName(prev.display_name);
      const linkedTikTokHandle = body.linkedTikTokHandle !== void 0 ? sanitizeTikTokHandle2(body.linkedTikTokHandle) : sanitizeTikTokHandle2(prev.linked_tiktok_handle);
      const avatarUrl = body.avatarUrl !== void 0 || body.linkedTikTokHandle !== void 0 ? sanitizeAvatarUrl(body.avatarUrl ?? prev.avatar_url, linkedTikTokHandle) : sanitizeAvatarUrl(prev.avatar_url, linkedTikTokHandle);
      const preferredLanguage = body.preferredLanguage !== void 0 ? sanitizeLanguage(body.preferredLanguage) : sanitizeLanguage(prev.preferred_language);
      const darkMode = typeof body.darkMode === "boolean" ? body.darkMode : Boolean(prev.dark_mode);
      await pool2.execute(
        `UPDATE users
         SET display_name = ?, linked_tiktok_handle = ?, avatar_url = ?, preferred_language = ?, dark_mode = ?, updated_at = ?
         WHERE user_id = ?`,
        [
          displayName,
          linkedTikTokHandle,
          avatarUrl,
          preferredLanguage,
          darkMode ? 1 : 0,
          now,
          authUser.uid
        ]
      );
      res.json({
        ok: true,
        profile: {
          userId: authUser.uid,
          displayName,
          linkedTikTokHandle,
          avatarUrl,
          preferredLanguage,
          darkMode,
          createdAt: Number(prev.created_at),
          updatedAt: now
        }
      });
    } catch (err) {
      console.error("[MySQL] PUT /api/db/me/profile error:", err);
      res.status(500).json({ ok: false, error: "Failed to save user profile." });
    }
  });
  app.get("/api/db/me/progress", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    try {
      const [rows] = await pool2.execute(
        `SELECT bucket_id, payload_json, created_at, updated_at
         FROM user_progress
         WHERE user_id = ?`,
        [authUser.uid]
      );
      const buckets = {};
      for (const r of rows) {
        const bId = String(r.bucket_id);
        if (!ALLOWED_PROGRESS_BUCKETS.has(bId)) continue;
        try {
          const parsed = typeof r.payload_json === "string" ? JSON.parse(r.payload_json) : r.payload_json;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            buckets[bId] = parsed;
          }
        } catch {
        }
      }
      res.json({ ok: true, buckets });
    } catch (err) {
      console.error("[MySQL] GET /api/db/me/progress error:", err);
      res.status(500).json({ ok: false, error: "Failed to load saved progress." });
    }
  });
  app.put("/api/db/me/progress/:bucketId", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    const bucketId = String(req.params.bucketId || "").trim();
    if (!ALLOWED_PROGRESS_BUCKETS.has(bucketId)) {
      res.status(400).json({ ok: false, error: "Invalid progress bucket ID." });
      return;
    }
    const payload = req.body?.payload;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      res.status(400).json({ ok: false, error: "Valid JSON object payload required." });
      return;
    }
    let serialized = "";
    try {
      serialized = JSON.stringify(payload);
    } catch {
      res.status(400).json({ ok: false, error: "Payload is not JSON serializable." });
      return;
    }
    if (serialized.length > 1024 * 1024) {
      res.status(413).json({ ok: false, error: "Progress payload exceeds 1 MB limit." });
      return;
    }
    const now = Date.now();
    try {
      const fallbackName = sanitizeDisplayName(
        authUser.name ?? authUser.email?.split("@")[0]
      );
      await pool2.execute(
        `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
         VALUES (?, ?, '', 'en', 1, ?, ?)`,
        [authUser.uid, fallbackName, now, now]
      );
      await pool2.execute(
        `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           payload_json = VALUES(payload_json),
           updated_at = VALUES(updated_at)`,
        [authUser.uid, bucketId, serialized, now, now]
      );
      res.json({ ok: true, bucketId, updatedAt: now });
    } catch (err) {
      console.error("[MySQL] PUT /api/db/me/progress error:", err);
      res.status(500).json({ ok: false, error: "Failed to save progress bucket." });
    }
  });
  app.get("/api/db/leaderboard", async (_req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    try {
      const [rows] = await pool2.query(
        `SELECT entry_id, user_id, display_name, game_id, puzzle_id, puzzle_title, score, metric_label, sub_metric_label, created_at, updated_at
         FROM leaderboard
         ORDER BY score DESC
         LIMIT 500`
      );
      res.json({
        ok: true,
        entries: rows.map((r) => ({
          id: String(r.entry_id),
          userId: String(r.user_id),
          displayName: sanitizeDisplayName(r.display_name),
          gameId: String(r.game_id),
          puzzleId: String(r.puzzle_id),
          puzzleTitle: String(r.puzzle_title),
          score: Number(r.score) || 0,
          metricLabel: String(r.metric_label),
          subMetricLabel: String(r.sub_metric_label),
          createdAt: Number(r.created_at) || Date.now(),
          updatedAt: Number(r.updated_at) || Date.now()
        }))
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/leaderboard error:", err);
      res.status(500).json({ ok: false, error: "Failed to load leaderboard." });
    }
  });
  app.post("/api/db/leaderboard", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const gameId = String(body.gameId || "").trim().toLowerCase();
    if (!ALLOWED_LEADERBOARD_GAMES.has(gameId)) {
      res.status(400).json({ ok: false, error: "Invalid gameId." });
      return;
    }
    const safeUid = authUser.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const puzzleId = String(body.puzzleId || gameId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const entryId = isValidId(body.entryId, 128) ? body.entryId : `${gameId}_${safeUid}`.slice(0, 128);
    if (!entryId.endsWith(`_${safeUid}`)) {
      res.status(403).json({ ok: false, error: "Entry ID must belong to signed-in user." });
      return;
    }
    const displayName = sanitizeDisplayName(body.displayName ?? authUser.name);
    const puzzleTitle = String(body.puzzleTitle || gameId).trim().slice(0, 100) || gameId;
    const score = Math.max(0, Math.min(1e6, Math.round(Number(body.score) || 0)));
    const metricLabel = String(body.metricLabel || `${score} pts`).trim().slice(0, 60);
    const subMetricLabel = String(body.subMetricLabel || metricLabel).trim().slice(0, 80);
    const now = Date.now();
    try {
      const [existing] = await pool2.execute(
        `SELECT user_id, score FROM leaderboard WHERE entry_id = ? LIMIT 1`,
        [entryId]
      );
      if (existing.length > 0) {
        if (String(existing[0].user_id) !== authUser.uid) {
          res.status(403).json({ ok: false, error: "Cannot modify another player's score." });
          return;
        }
        const prevScore = Number(existing[0].score) || 0;
        if (score >= prevScore) {
          await pool2.execute(
            `UPDATE leaderboard
             SET display_name = ?, puzzle_title = ?, score = ?, metric_label = ?, sub_metric_label = ?, updated_at = ?
             WHERE entry_id = ? AND user_id = ?`,
            [
              displayName,
              puzzleTitle,
              score,
              metricLabel,
              subMetricLabel,
              now,
              entryId,
              authUser.uid
            ]
          );
        }
      } else {
        await pool2.execute(
          `INSERT INTO leaderboard
             (entry_id, user_id, display_name, game_id, puzzle_id, puzzle_title, score, metric_label, sub_metric_label, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            entryId,
            authUser.uid,
            displayName,
            gameId,
            puzzleId || gameId,
            puzzleTitle,
            score,
            metricLabel,
            subMetricLabel,
            now,
            now
          ]
        );
      }
      res.json({ ok: true, entryId, score });
    } catch (err) {
      console.error("[MySQL] POST /api/db/leaderboard error:", err);
      res.status(500).json({ ok: false, error: "Failed to save leaderboard score." });
    }
  });
  app.get("/api/db/highscores", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const rawUserId = typeof req.query.userId === "string" ? req.query.userId.trim() : "";
    if (rawUserId && !isValidId(rawUserId, 128)) {
      res.status(400).json({ ok: false, error: "Invalid userId filter." });
      return;
    }
    try {
      const [rows] = rawUserId ? await pool2.execute(
        `SELECT score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at
             FROM highscores
             WHERE user_id = ?
             ORDER BY score DESC
             LIMIT 500`,
        [rawUserId]
      ) : await pool2.query(
        `SELECT score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at
             FROM highscores
             ORDER BY score DESC
             LIMIT 500`
      );
      res.json({
        ok: true,
        scores: rows.map((r) => ({
          id: String(r.score_id),
          userId: String(r.user_id),
          displayName: sanitizeDisplayName(r.display_name),
          puzzleId: String(r.puzzle_id),
          mode: String(r.mode),
          score: Number(r.score) || 0,
          wordsFound: Number(r.words_found) || 0,
          totalWords: Number(r.total_words) || 1,
          bonusWordsCount: Number(r.bonus_words_count) || 0,
          foundFeatured: Boolean(r.found_featured),
          createdAt: Number(r.created_at) || Date.now(),
          updatedAt: Number(r.updated_at) || Date.now()
        }))
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/highscores error:", err);
      res.status(500).json({ ok: false, error: "Failed to load high scores." });
    }
  });
  app.post("/api/db/highscores", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const mode = String(body.mode || "").trim();
    if (!ALLOWED_SQUARED_MODES.has(mode)) {
      res.status(400).json({ ok: false, error: "Invalid Squared mode." });
      return;
    }
    const safeUid = authUser.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
    const safePuzzleId = String(body.puzzleId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    if (!safePuzzleId) {
      res.status(400).json({ ok: false, error: "Valid puzzleId required." });
      return;
    }
    const scoreId = `${safeUid}_${safePuzzleId}`.slice(0, 128);
    const displayName = sanitizeDisplayName(body.displayName ?? authUser.name);
    const score = Math.max(0, Math.min(1e5, Math.floor(Number(body.score) || 0)));
    const totalWords = Math.max(1, Math.min(500, Math.floor(Number(body.totalWords) || 1)));
    const wordsFound = Math.max(
      0,
      Math.min(totalWords, Math.floor(Number(body.wordsFound) || 0))
    );
    const bonusWordsCount = Math.max(
      0,
      Math.min(500, Math.floor(Number(body.bonusWordsCount) || 0))
    );
    const foundFeatured = Boolean(body.foundFeatured);
    const now = Date.now();
    try {
      const [existing] = await pool2.execute(
        `SELECT user_id, score, words_found, bonus_words_count, found_featured FROM highscores WHERE score_id = ? LIMIT 1`,
        [scoreId]
      );
      if (existing.length > 0) {
        if (String(existing[0].user_id) !== authUser.uid) {
          res.status(403).json({ ok: false, error: "Cannot modify another player's high score." });
          return;
        }
        const prevScore = Number(existing[0].score) || 0;
        const prevWords = Number(existing[0].words_found) || 0;
        const prevBonus = Number(existing[0].bonus_words_count) || 0;
        const prevFeatured = Boolean(existing[0].found_featured);
        if (score >= prevScore && (score > prevScore || wordsFound > prevWords || bonusWordsCount > prevBonus || foundFeatured && !prevFeatured)) {
          await pool2.execute(
            `UPDATE highscores
             SET display_name = ?, score = ?, words_found = ?, bonus_words_count = ?, found_featured = ?, updated_at = ?
             WHERE score_id = ? AND user_id = ?`,
            [
              displayName,
              score,
              wordsFound,
              bonusWordsCount,
              foundFeatured || prevFeatured ? 1 : 0,
              now,
              scoreId,
              authUser.uid
            ]
          );
        }
      } else {
        await pool2.execute(
          `INSERT INTO highscores
             (score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            scoreId,
            authUser.uid,
            displayName,
            safePuzzleId,
            mode,
            score,
            wordsFound,
            totalWords,
            bonusWordsCount,
            foundFeatured ? 1 : 0,
            now,
            now
          ]
        );
      }
      res.json({ ok: true, scoreId, score });
    } catch (err) {
      console.error("[MySQL] POST /api/db/highscores error:", err);
      res.status(500).json({ ok: false, error: "Failed to save high score." });
    }
  });
  app.get("/api/db/registered-users", async (_req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    try {
      const users = await getMysqlRegisteredUsersForAdmin();
      res.json({ ok: true, users: users || [] });
    } catch (err) {
      console.error("[MySQL] GET /api/db/registered-users error:", err);
      res.status(500).json({ ok: false, error: "Failed to load registered users." });
    }
  });
  app.post("/api/db/registered-users", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const explicitTikTokUpdate = Boolean(body.explicitTikTokUpdate);
    const incomingName = sanitizeDisplayName(body.displayName ?? authUser.name);
    const incomingHandle = sanitizeTikTokHandle2(body.linkedTikTokHandle);
    const defaultProvider = authUser.signInProvider === "google.com" ? "google" : "email";
    const incomingProvider = sanitizeProvider(body.authProvider, defaultProvider);
    const now = Date.now();
    try {
      const [rows] = await pool2.execute(
        `SELECT display_name, linked_tiktok_handle, avatar_url, auth_provider FROM registered_users WHERE user_id = ? LIMIT 1`,
        [authUser.uid]
      );
      if (rows.length === 0) {
        const finalAvatar = sanitizeAvatarUrl(body.avatarUrl, incomingHandle);
        await pool2.execute(
          `INSERT INTO registered_users
             (user_id, display_name, tiktok_connected, linked_tiktok_handle, avatar_url, auth_provider, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            authUser.uid,
            incomingName,
            incomingHandle ? 1 : 0,
            incomingHandle,
            finalAvatar,
            incomingProvider,
            now,
            now
          ]
        );
      } else {
        const prev = rows[0];
        const prevHandle = sanitizeTikTokHandle2(prev.linked_tiktok_handle);
        const finalHandle = explicitTikTokUpdate ? incomingHandle : incomingHandle || prevHandle;
        const prevName = sanitizeDisplayName(prev.display_name);
        const isGeneric = incomingName === "Player" || incomingName === "Puzzle Seeker";
        const finalName = isGeneric && prevName !== "Player" ? prevName : incomingName;
        const finalAvatar = sanitizeAvatarUrl(
          body.avatarUrl ?? prev.avatar_url,
          finalHandle
        );
        const finalProvider = incomingProvider !== "site" ? incomingProvider : sanitizeProvider(prev.auth_provider, "site");
        await pool2.execute(
          `UPDATE registered_users
           SET display_name = ?, tiktok_connected = ?, linked_tiktok_handle = ?, avatar_url = ?, auth_provider = ?, updated_at = ?
           WHERE user_id = ?`,
          [
            finalName,
            finalHandle ? 1 : 0,
            finalHandle,
            finalAvatar,
            finalProvider,
            now,
            authUser.uid
          ]
        );
      }
      res.json({ ok: true, uid: authUser.uid });
    } catch (err) {
      console.error("[MySQL] POST /api/db/registered-users error:", err);
      res.status(500).json({ ok: false, error: "Failed to sync registered user." });
    }
  });
  app.post("/api/db/admin/import", async (req, res) => {
    const pool2 = getMysqlPool();
    if (!pool2) {
      res.status(503).json({
        ok: false,
        error: "Hostinger MySQL is not connected yet. Set MYSQL_* environment variables first."
      });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    if (!isVerifiedAdminUser(authUser)) {
      res.status(403).json({
        ok: false,
        error: "Verified Firebase Admin account required for direct database import."
      });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const usersList = Array.isArray(body.users) ? body.users : [];
    const progressList = Array.isArray(body.userProgress) ? body.userProgress : [];
    const registeredList = Array.isArray(body.registeredUsers) ? body.registeredUsers : [];
    const leaderboardList = Array.isArray(body.leaderboard) ? body.leaderboard : [];
    const highscoresList = Array.isArray(body.highscores) ? body.highscores : [];
    const now = Date.now();
    const counts = {
      users: 0,
      userProgress: 0,
      registeredUsers: 0,
      leaderboard: 0,
      highscores: 0
    };
    const conn = await pool2.getConnection();
    try {
      await conn.beginTransaction();
      for (const raw of usersList) {
        const uid = String(raw?.userId || raw?.uid || "").trim();
        if (!isValidId(uid, 128)) continue;
        await conn.execute(
          `INSERT INTO users
             (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             linked_tiktok_handle = IF(VALUES(linked_tiktok_handle) != '', VALUES(linked_tiktok_handle), linked_tiktok_handle),
             preferred_language = VALUES(preferred_language),
             dark_mode = VALUES(dark_mode),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            uid,
            sanitizeDisplayName(raw?.displayName),
            sanitizeTikTokHandle2(raw?.linkedTikTokHandle),
            sanitizeLanguage(raw?.preferredLanguage),
            raw?.darkMode === false ? 0 : 1,
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now)
          ]
        );
        counts.users += 1;
      }
      for (const raw of progressList) {
        const uid = String(raw?.userId || "").trim();
        const bucketId = String(raw?.bucketId || "").trim();
        if (!isValidId(uid, 128) || !ALLOWED_PROGRESS_BUCKETS.has(bucketId)) continue;
        if (!raw?.payload || typeof raw.payload !== "object") continue;
        let payloadJson = "";
        try {
          payloadJson = JSON.stringify(raw.payload);
        } catch {
          continue;
        }
        const createdAt = toSafeTimestamp(raw?.createdAt, now);
        const updatedAt = toSafeTimestamp(raw?.updatedAt, now);
        await conn.execute(
          `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, 'Player', '', 'en', 1, ?, ?)`,
          [uid, createdAt, updatedAt]
        );
        await conn.execute(
          `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             payload_json = IF(VALUES(updated_at) >= updated_at, VALUES(payload_json), payload_json),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [uid, bucketId, payloadJson, createdAt, updatedAt]
        );
        counts.userProgress += 1;
      }
      for (const raw of registeredList) {
        const uid = String(raw?.userId || raw?.uid || "").trim();
        if (!isValidId(uid, 128)) continue;
        const handle = sanitizeTikTokHandle2(raw?.linkedTikTokHandle);
        await conn.execute(
          `INSERT INTO registered_users
             (user_id, display_name, tiktok_connected, linked_tiktok_handle, auth_provider, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             tiktok_connected = IF(VALUES(linked_tiktok_handle) != '', 1, tiktok_connected),
             linked_tiktok_handle = IF(VALUES(linked_tiktok_handle) != '', VALUES(linked_tiktok_handle), linked_tiktok_handle),
             auth_provider = VALUES(auth_provider),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            uid,
            sanitizeDisplayName(raw?.displayName),
            handle ? 1 : 0,
            handle,
            sanitizeProvider(raw?.authProvider, "email"),
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now)
          ]
        );
        counts.registeredUsers += 1;
      }
      for (const raw of leaderboardList) {
        const entryId = String(raw?.entryId || raw?.id || "").trim();
        const uid = String(raw?.userId || "").trim();
        const gameId = String(raw?.gameId || "").trim().toLowerCase();
        if (!isValidId(entryId, 128) || !isValidId(uid, 128) || !ALLOWED_LEADERBOARD_GAMES.has(gameId)) {
          continue;
        }
        const score = Math.max(0, Math.min(1e6, Math.round(Number(raw?.score) || 0)));
        await conn.execute(
          `INSERT INTO leaderboard
             (entry_id, user_id, display_name, game_id, puzzle_id, puzzle_title, score, metric_label, sub_metric_label, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = IF(VALUES(score) >= score, VALUES(display_name), display_name),
             puzzle_title = IF(VALUES(score) >= score, VALUES(puzzle_title), puzzle_title),
             metric_label = IF(VALUES(score) >= score, VALUES(metric_label), metric_label),
             sub_metric_label = IF(VALUES(score) >= score, VALUES(sub_metric_label), sub_metric_label),
             score = GREATEST(score, VALUES(score)),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            entryId,
            uid,
            sanitizeDisplayName(raw?.displayName),
            gameId,
            String(raw?.puzzleId || gameId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || gameId,
            String(raw?.puzzleTitle || gameId).slice(0, 100),
            score,
            String(raw?.metricLabel || `${score} pts`).slice(0, 60),
            String(raw?.subMetricLabel || "").slice(0, 80),
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now)
          ]
        );
        counts.leaderboard += 1;
      }
      for (const raw of highscoresList) {
        const scoreId = String(raw?.scoreId || raw?.id || "").trim();
        const uid = String(raw?.userId || "").trim();
        const mode = String(raw?.mode || "").trim();
        if (!isValidId(scoreId, 128) || !isValidId(uid, 128) || !ALLOWED_SQUARED_MODES.has(mode)) {
          continue;
        }
        const score = Math.max(0, Math.min(1e5, Math.floor(Number(raw?.score) || 0)));
        const totalWords = Math.max(1, Math.min(500, Math.floor(Number(raw?.totalWords) || 1)));
        const wordsFound = Math.max(
          0,
          Math.min(totalWords, Math.floor(Number(raw?.wordsFound) || 0))
        );
        const bonusWordsCount = Math.max(
          0,
          Math.min(500, Math.floor(Number(raw?.bonusWordsCount) || 0))
        );
        const foundFeatured = raw?.foundFeatured ? 1 : 0;
        await conn.execute(
          `INSERT INTO highscores
             (score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = IF(VALUES(score) >= score, VALUES(display_name), display_name),
             words_found = GREATEST(words_found, VALUES(words_found)),
             bonus_words_count = GREATEST(bonus_words_count, VALUES(bonus_words_count)),
             found_featured = GREATEST(found_featured, VALUES(found_featured)),
             score = GREATEST(score, VALUES(score)),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            scoreId,
            uid,
            sanitizeDisplayName(raw?.displayName),
            String(raw?.puzzleId || "daily").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "daily",
            mode,
            score,
            wordsFound,
            totalWords,
            bonusWordsCount,
            foundFeatured,
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now)
          ]
        );
        counts.highscores += 1;
      }
      await conn.commit();
      res.json({ ok: true, imported: counts });
    } catch (err) {
      await conn.rollback();
      console.error("[MySQL] POST /api/db/admin/import error:", err);
      res.status(500).json({ ok: false, error: "Failed to import snapshot into MySQL." });
    } finally {
      conn.release();
    }
  });
}

// src/lib/seo-catalog.ts
var SITE_ORIGIN = "https://missingpiecepuzzles.fun";
var SITE_NAME = "The Missing Piece";
var TIKTOK_OFFICIAL_URL = "https://www.tiktok.com/@MissingPiecePuzzles";
var DEFAULT_OG_IMAGE_PATH = "/hero-image.png";
var ALL_7_LANGUAGES = ["en", "es", "fr", "de", "it", "pt", "tl"];
var HOME_FAQS = [
  {
    question: "How do TikTok LIVE interactive word games work?",
    answer: "Connect your TikTok LIVE stream via TikTok LIVE, TikFinity, BetterTok webhooks, or the built-in test simulator. Viewers type word guesses directly in TikTok chat and see their names, avatars, and scores update live on your stream overlay."
  },
  {
    question: "What overlays work with TikTok LIVE Studio and OBS Studio?",
    answer: "Every interactive game includes a dedicated transparent /overlay URL built as a browser source for TikTok LIVE Studio and OBS Studio, supporting portrait 9:16 mobile streams and custom canvas layouts."
  },
  {
    question: "Are the solo word games free to play in a browser?",
    answer: "Yes. All 12 solo word, crossword, rebus, and visual puzzles are 100% free to play directly in desktop or mobile browsers with no downloads required, and players can sign in with Google or Email to sync progress and streaks across sessions."
  },
  {
    question: "Which languages are supported in The Missing Piece word games?",
    answer: "Word games including Crowdle, Word Hunt Extreme, Squared, DeStack, MP Search, Lexi Tiles, and InkStream support 7 dictionary languages: English, Spanish, French, German, Italian, Portuguese, and Filipino / Tagalog."
  }
];
var INTERACTIVE_FAQS = [
  {
    question: "Which TikTok interactive games can I play with my stream viewers?",
    answer: "Streamers can host 9 live viewer-driven games: Word Hunt Extreme, Crowdle (crowd Wordle), InkStream (draw & guess), Squared Interactive, Lexi Tiles, DeStack Interactive, MP Search Interactive, WiKirecTangled, and WikiContexto."
  },
  {
    question: "Can viewers earn points across TikTok LIVE games?",
    answer: "Yes. Players can link their TikTok @username to their free Missing Piece account so scores earned during TikTok LIVE interactive streams are credited automatically to their profile."
  },
  {
    question: "How does the 4-second TikTok LIVE stream-lag buffer work in Word Hunt Extreme?",
    answer: "When a viewer solves the secret word in Word Hunt Extreme, a 4-second stream-lag winner window allows simultaneous chat guesses sent during stream delay to be credited fairly."
  }
];
var SOLO_FAQS = [
  {
    question: "What daily word games are included in the Solo Games hub?",
    answer: "The Solo Games hub features 12 free browser puzzles: MP Colossal (200x200 crossword atlas), Cruciverbalist Daily Crossword, Missing Rebus (733+ puzzles), Squared, Thematix, DeStack, Unolingo, WiKirecTangled, WikiContexto, MP Search, MP Difference, and TEKSCOdle."
  },
  {
    question: "Is my word game progress saved across sessions and devices?",
    answer: "Yes. Signing in with Google or Email & Password activates Firebase multi-session cloud sync so your active boards, daily streaks, preferred dictionary language, and leaderboard scores follow you across sessions."
  }
];
var DEFAULT_ROBOTS = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
var SEO_ROUTES = {
  "/": {
    canonicalPath: "/",
    title: "The Missing Piece \u2014 TikTok Interactive & Word Games",
    description: "Play free TikTok LIVE interactive chat games and 12 daily browser word, crossword, rebus, and puzzle games\u2014with live stream overlays and cloud leaderboards.",
    keywords: "tiktok games, tiktok interactive games, tiktok live word games, word games, free online word games, daily crossword, crowd wordle, word hunt extreme, browser puzzle games",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece gold controller and puzzle pieces for TikTok LIVE and word games",
    robots: DEFAULT_ROBOTS,
    heading: "TikTok Interactive Games & Free Daily Word Games",
    summary: "Discover 9 real-time TikTok LIVE interactive games for livestream creators and 12 free solo word, crossword, and puzzle games playable right in your browser.",
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [{ name: "Home", path: "/" }],
    faqs: HOME_FAQS
  },
  "/interactive-games": {
    canonicalPath: "/interactive-games",
    title: "TikTok LIVE Interactive Word Games | The Missing Piece",
    description: "Launch 9 free TikTok LIVE interactive word and drawing games with transparent OBS & LIVE Studio overlays, TikFinity webhooks, and viewer scoreboards.",
    keywords: "tiktok interactive games, tiktok live games, games to play on tiktok live, tiktok chat word games, tiktok live studio overlays, tikfinity word games, crowdle, word hunt extreme, inkstream",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece TikTok LIVE interactive word games and transparent stream overlays",
    robots: DEFAULT_ROBOTS,
    heading: "TikTok LIVE Interactive Games for Streamers & Chat",
    summary: "Host real-time TikTok LIVE word games, crowd Wordle battles, drawing rounds, and 3D letter-grid hunts directly with your chat audience.",
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" }
    ],
    faqs: INTERACTIVE_FAQS
  },
  "/interactive-games/overlays": {
    canonicalPath: "/interactive-games/overlays",
    title: "TikTok LIVE Studio Game Overlays | The Missing Piece",
    description: "Configure transparent browser-source overlays for TikTok LIVE Studio and OBS across all 9 interactive word, drawing, and chat guessing games.",
    keywords: "tiktok live studio overlay, obs browser source word games, transparent tiktok game overlay, interactive stream overlay",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "All interactive TikTok LIVE Studio and OBS overlays from The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "All TikTok Interactive LIVE Overlays",
    summary: "Copy transparent browser-source overlay URLs for TikTok LIVE Studio and OBS Studio for every interactive word and chat game.",
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "All Interactive Overlays", path: "/interactive-games/overlays" }
    ]
  },
  "/solo-games": {
    canonicalPath: "/solo-games",
    title: "Free Daily Word & Crossword Games | The Missing Piece",
    description: "Play 13 free daily word games, crosswords, alphabetical word hunts, visual rebuses, word searches, and price puzzles in your browser with daily streaks and cloud leaderboards.",
    keywords: "free word games, daily word games, online crossword puzzles, browser word games, word hunt, squared word grid, thematix, destack, unolingo, rebus puzzles, mp colossal",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "13 free solo word, crossword, and visual puzzle games on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "Free Daily Solo Word, Crossword & Puzzle Games",
    summary: "Play 13 daily and endless browser word games including Word Hunt, 200x200 MP Colossal crossword, Squared word grids, Unolingo, Thematix, DeStack, and Missing Rebus.",
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" }
    ],
    faqs: SOLO_FAQS
  },
  "/interactive-games/wikirec": {
    canonicalPath: "/interactive-games/wikirec",
    title: "WiKirecTangled \u2014 TikTok LIVE Wikipedia Word Game",
    description: "Trace 8-connected paths across a 3D keycap board with your TikTok LIVE chat to uncover hidden Wikipedia article titles in real time.",
    keywords: "wikirectangled, tiktok live wikipedia game, tiktok interactive word grid, chat word search game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WiKirecTangled TikTok LIVE interactive Wikipedia word grid game",
    robots: DEFAULT_ROBOTS,
    heading: "WiKirecTangled \u2014 TikTok LIVE Interactive Word Grid",
    summary: "Trace 8-connected word paths on a 3D keycap grid with your TikTok chat to unlock Common, Rare, and Ultra tiers and solve the hidden Wikipedia title.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "WiKirecTangled", path: "/interactive-games/wikirec" }
    ]
  },
  "/interactive-games/wikicon": {
    canonicalPath: "/interactive-games/wikicon",
    title: "WikiContexto \u2014 TikTok LIVE Chat Word Game",
    description: "Play WikiContexto live on TikTok! Viewers guess semantically close words in chat to unredact a hidden Wikipedia article word by word.",
    keywords: "wikicontexto, contexto tiktok live game, wikipedia redactle live, tiktok chat guessing game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WikiContexto TikTok LIVE semantic word guessing game",
    robots: DEFAULT_ROBOTS,
    heading: "WikiContexto \u2014 TikTok LIVE Article Word Discovery",
    summary: "Uncover a redacted Wikipedia article live with your TikTok chat audience using semantic similarity rankings and keycap word discovery.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "WikiContexto", path: "/interactive-games/wikicon" }
    ]
  },
  "/interactive-games/squared": {
    canonicalPath: "/interactive-games/squared",
    title: "Squared Live \u2014 TikTok LIVE 4\xD74 Word Grid Game",
    description: "Host a live 4x4 word hunt on TikTok LIVE! Viewers race in chat to spot 4+ letter words, trigger !rotate and !hint, and top the stream leaderboard.",
    keywords: "squared interactive, tiktok live word grid, squared tiktok game, boggle tiktok live, 4x4 word hunt chat game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Squared Interactive TikTok LIVE 4x4 letter grid word game",
    robots: DEFAULT_ROBOTS,
    heading: "Squared Interactive \u2014 TikTok LIVE 4\xD74 Word Grid",
    summary: "Host a fast-paced 4x4 letter grid on TikTok LIVE where chat players claim words, rotate the board with !rotate, and climb the live leaderboard.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Squared Interactive", path: "/interactive-games/squared" }
    ]
  },
  "/interactive-games/lexi": {
    canonicalPath: "/interactive-games/lexi",
    title: "Lexi Tiles \u2014 TikTok LIVE Anagram Word Game",
    description: "Play Lexi Tiles live with TikTok chat! Assemble anagram words from dynamic letter racks, stack combo multipliers, and discover rare words in real time.",
    keywords: "lexi tiles, tiktok anagram game, tiktok live word tiles, live chat anagram game, scrabble style tiktok game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Lexi Tiles TikTok LIVE interactive anagram word game",
    robots: DEFAULT_ROBOTS,
    heading: "Lexi Tiles \u2014 TikTok LIVE Anagram Word Arena",
    summary: "Challenge your TikTok LIVE chat to build high-scoring anagram words from dynamic letter tiles across 7 language dictionaries.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Lexi Tiles", path: "/interactive-games/lexi" }
    ]
  },
  "/interactive-games/destack": {
    canonicalPath: "/interactive-games/destack",
    title: "DeStack Live \u2014 TikTok Chat Word Pyramid Game",
    description: "Unstack the 4-layer 3D word pyramid live on TikTok! Chat viewers race to find valid 5-letter words from exposed top tiles before the timer reveals.",
    keywords: "destack interactive, tiktok word pyramid game, 3d word stack tiktok live, 5 letter word game chat",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "DeStack Interactive 4-layer 3D word pyramid game for TikTok LIVE",
    robots: DEFAULT_ROBOTS,
    heading: "DeStack Interactive \u2014 TikTok LIVE 3D Word Pyramid",
    summary: "Viewers race in TikTok chat to unstack hidden 5-letter words from a layered 3D letter tower before each tile auto-reveals.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "DeStack Interactive", path: "/interactive-games/destack" }
    ]
  },
  "/interactive-games/crowdle": {
    canonicalPath: "/interactive-games/crowdle",
    title: "Crowdle \u2014 TikTok LIVE Crowd Wordle Game",
    description: "Host crowd-voted Wordle on TikTok LIVE! Viewers vote in chat during Decision Sync to lock guesses across 5- to 8-letter words in 7 languages.",
    keywords: "crowdle, crowd wordle tiktok live, wordle on tiktok live, multiplayer chat wordle, tiktok interactive wordle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Crowdle multiplayer TikTok LIVE crowd-voted Wordle game",
    robots: DEFAULT_ROBOTS,
    heading: "Crowdle \u2014 TikTok LIVE Crowd-Voted Wordle",
    summary: "Bring crowd-voted 5-to-8 letter Wordle battles to TikTok LIVE with Decision Sync chat voting, Endless Chain streaks, and First-to-Find bonuses.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Crowdle", path: "/interactive-games/crowdle" }
    ]
  },
  "/interactive-games/mpsearch": {
    canonicalPath: "/interactive-games/mpsearch",
    title: "MP Search Live \u2014 TikTok LIVE Word Search Game",
    description: "Host a blind 10x10 word search on TikTok LIVE! Chat viewers scan the board without a word bank to spot hidden words and reach the Places 1-5 podium.",
    keywords: "mp search interactive, tiktok live word search, live chat word search, 10x10 word search tiktok",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Search Interactive 10x10 TikTok LIVE word search game",
    robots: DEFAULT_ROBOTS,
    heading: "MP Search Interactive \u2014 TikTok LIVE 10\xD710 Word Search",
    summary: "No word bank given: TikTok viewers scan the 10x10 letter grid together to find 8 to 12 hidden words and claim podium points.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "MP Search Interactive", path: "/interactive-games/mpsearch" }
    ]
  },
  "/interactive-games/inkstream": {
    canonicalPath: "/interactive-games/inkstream",
    title: "InkStream \u2014 TikTok LIVE Draw & Word Guess Game",
    description: "Draw live while TikTok chat races to guess the word! Features private streamer word picker, 20-player rooms, and TikFinity/BetterTok webhooks.",
    keywords: "inkstream, draw and guess tiktok live, pictionary tiktok live, tiktok chat drawing game, guess the drawing tiktok",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "InkStream live drawing and TikTok LIVE chat word guessing game",
    robots: DEFAULT_ROBOTS,
    heading: "InkStream \u2014 TikTok LIVE Drawing & Word Guessing Game",
    summary: "Draw live on screen while TikTok chat races to guess the secret word, complete with private streamer word selection and transparent LIVE overlays.",
    gameGenre: "Word & Drawing Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "InkStream", path: "/interactive-games/inkstream" }
    ]
  },
  "/interactive-games/mpwh": {
    canonicalPath: "/interactive-games/mpwh",
    title: "Word Hunt Extreme \u2014 TikTok LIVE Word Ladder Game",
    description: "Play Word Hunt Extreme live on TikTok! Pinch secret 4-8 letter words alphabetically from A to Z in Classic, Dual, or Quad modes with 4s stream-lag protection.",
    keywords: "word hunt extreme, tiktok word ladder game, alphabetical word guess game, tiktok live word hunt, dual ladder quad hunt",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Word Hunt Extreme alphabetical A-Z word ladder game for TikTok LIVE",
    robots: DEFAULT_ROBOTS,
    heading: "Word Hunt Extreme \u2014 TikTok LIVE Alphabetical Word Ladder",
    summary: "Pinch secret words alphabetically between A and Z in Classic, Dual Ladder, and Quad Hunt modes with TikTok LIVE chat, hints, and 7 language dictionaries.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Word Hunt Extreme", path: "/interactive-games/mpwh" }
    ]
  },
  "/interactive-games/short-fuse": {
    canonicalPath: "/interactive-games/short-fuse",
    title: "Short Fuse \u2014 TikTok LIVE Physics Word Elimination Game",
    description: "Host Short Fuse live on TikTok! Viewers drop physics avatars into the arena and race to type unique words matching escalating wave rules before the fuse detonates.",
    keywords: "short fuse, tiktok live word game, interactive word elimination, tiktok chat game, physics avatar word battle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Short Fuse 9:16 TikTok LIVE physics word elimination game show",
    robots: DEFAULT_ROBOTS,
    heading: "Short Fuse \u2014 TikTok LIVE Word Elimination Arena",
    summary: "9:16 vertical interactive TikTok LIVE word elimination game show with real-time 2D physics avatars, escalating wave rules, cosmetics, bot simulator, and live chat bridge.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Short Fuse", path: "/interactive-games/short-fuse" }
    ]
  },
  "/interactive-games/tow": {
    canonicalPath: "/interactive-games/tow",
    title: "Tug of Words \u2014 TikTok LIVE Red vs Blue Territory Word War",
    description: "Host Tug of Words live on TikTok! Viewers auto-balance into Team Red vs Team Blue and fire validated words to push the laser horizon border, claim power-up orbs, activate shields, and win 60-second territory wars.",
    keywords: "tug of words, tiktok live word game, red vs blue chat game, territory word war, tiktok interactive stream game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Tug of Words 9:16 TikTok LIVE Team Red vs Team Blue territory word battle",
    robots: DEFAULT_ROBOTS,
    heading: "Tug of Words \u2014 TikTok LIVE Territory Word War",
    summary: "9:16 vertical TikTok LIVE team tug-of-war word battle with 10,000+ validated words, 60-second 3-phase Overdrive matches, shields, Golden Bounties, battlefield power-up orbs, and Top 3 MVPs.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Tug of Words", path: "/interactive-games/tow" }
    ]
  },
  "/interactive-games/grandwheel": {
    canonicalPath: "/interactive-games/grandwheel",
    title: "Grand Wheel Live \u2014 TikTok LIVE Spinning Prize Wheel Word Game",
    description: "Host Grand Wheel Live on TikTok! Spin a 24-wedge studio prize wheel across 560 puzzles in 8 categories while chat viewers call letters, trigger !spin, unlock free letters via likes & gifts, and race to solve the 4x14 flipping board.",
    keywords: "grand wheel live, wheel of fortune tiktok live, tiktok live word wheel game, interactive prize wheel stream game, live chat phrase puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Grand Wheel Live TikTok interactive 24-wedge prize wheel and 4x14 flipping puzzle board",
    robots: DEFAULT_ROBOTS,
    heading: "Grand Wheel Live \u2014 TikTok LIVE Prize Wheel Word Show",
    summary: "Interactive TikTok LIVE spinning prize wheel game show with 560 puzzles across 8 categories, 3D flipping tiles, Host Custom Puzzles, Hall of Fame, and synced 9:16 transparent LIVE Studio overlay.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Grand Wheel Live", path: "/interactive-games/grandwheel" }
    ]
  },
  "/interactive-games/feud": {
    canonicalPath: "/interactive-games/feud",
    title: "Feud Live \u2014 TikTok LIVE Interactive Survey Game Show",
    description: "Host Feud Live on TikTok! Battle across 20 classic TV survey boards and custom questions with 3 timed tries, Red X strikes, 85% fuzzy matching, Top 10 Finalists vs. The Chat showdowns, and a synced 9:16 LIVE Studio overlay.",
    keywords: "feud live, family feud tiktok live, tiktok live survey game show, interactive chat feud game, top 10 survey finale stream game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Feud Live TikTok interactive 2-column gold-bezel survey board and Red X strike show",
    robots: DEFAULT_ROBOTS,
    heading: "Feud Live \u2014 TikTok LIVE Interactive Survey Show",
    summary: "Interactive TikTok LIVE survey game show with 20 classic surveys, custom host surveys, 85% fuzzy & synonym matching, Top 10 Finalists vs. The Chat showdowns, Hall of Fame pop-ups, and a synced 9:16 transparent overlay.",
    gameGenre: "Trivia & Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Feud Live", path: "/interactive-games/feud" }
    ]
  },
  "/solo-games/mpcolossal": {
    canonicalPath: "/solo-games/mpcolossal",
    title: "MP Colossal \u2014 200\xD7200 Giant Crossword Word Game",
    description: "Explore a free 40,000-square 200x200 giant crossword atlas across 25 themed sectors with Expedition Quests, Radar minimap, 3-tier hints, and Stream Layout.",
    keywords: "mp colossal, 200x200 giant crossword, massive online crossword, free browser crossword game, cryptic crossword atlas",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Colossal 200x200 giant crossword atlas game",
    robots: DEFAULT_ROBOTS,
    heading: "MP Colossal \u2014 200\xD7200 Giant Crossword Atlas",
    summary: "Solve over 4,100 clues across a 200x200 pan-and-zoom crossword world featuring 25 themed sectors, Expedition Quests, and cloud progress saving.",
    gameGenre: "Crossword & Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "MP Colossal", path: "/solo-games/mpcolossal" }
    ]
  },
  "/solo-games/rebus": {
    canonicalPath: "/solo-games/rebus",
    title: "Missing Rebus \u2014 733+ Visual Wordplay Puzzles",
    description: "Decode 733+ free visual rebus wordplay puzzles, word picture riddles, printable grid worksheets, and timed 5-round sprint mode right in your browser.",
    keywords: "rebus puzzles online, visual word puzzles, picture word riddles, free rebus game, dingbat puzzles",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Missing Rebus visual wordplay puzzle archive",
    robots: DEFAULT_ROBOTS,
    heading: "Missing Rebus \u2014 733+ Visual Wordplay Challenges",
    summary: "Crack over 733 typographic and visual rebus puzzles, compete in 5-round timed sprints, and save solved progress across sessions.",
    gameGenre: "Wordplay & Rebus Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Missing Rebus", path: "/solo-games/rebus" }
    ]
  },
  "/solo-games/squared": {
    canonicalPath: "/solo-games/squared",
    title: "Squared \u2014 Free Daily 3\xD73 to 5\xD75 Word Grid Game",
    description: "Swipe or type words across daily 3x3, 4x4, and 5x5 letter grids in 7 languages! Rotate the board, discover bonus words, and keep your daily streak alive.",
    keywords: "squared word game, daily word grid game, free boggle style word game, 4x4 word puzzle, multilingual word grid",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Squared daily 3x3, 4x4, and 5x5 letter grid word game",
    robots: DEFAULT_ROBOTS,
    heading: "Squared \u2014 Daily 3\xD73, 4\xD74 & 5\xD75 Word Grid Game",
    summary: "Play daily 3x3, 4x4, and 5x5 word grid puzzles in 7 languages with smooth 90-degree board rotation, bonus words, and cloud leaderboards.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Squared", path: "/solo-games/squared" }
    ]
  },
  "/solo-games/thematix": {
    canonicalPath: "/solo-games/thematix",
    title: "Thematix \u2014 Daily Theme Word Association Game",
    description: "Solve 6 alphabetically ordered words tied to one secret theme in Thematix! Play today's puzzle, explore the daily archive, or build custom word themes.",
    keywords: "thematix, word association game online, daily theme word puzzle, alphabetical word clue game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Thematix daily alphabetical word association puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "Thematix \u2014 Daily Word Association Game",
    summary: "Deduce the hidden category and six alphabetically sorted words using letter guesses, keyboard solves, and custom puzzle challenges.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Thematix", path: "/solo-games/thematix" }
    ]
  },
  "/solo-games/destack": {
    canonicalPath: "/solo-games/destack",
    title: "DeStack \u2014 Free 3D Word Unstacking Puzzle Game",
    description: "Unstack 3D 4-layer and 6-layer letter towers by spotting 5-letter words from exposed top tiles in DeStack. Supports Standard, Hard, and 7 languages.",
    keywords: "destack word game, 3d word unstacking game, 5 letter word tower puzzle, daily word stack game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "DeStack 3D layered word unstacking puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "DeStack \u2014 3D Layered Word Unstacking Game",
    summary: "Peel away layered 5-letter words layer by layer across daily Standard and 6-layer Hard towers in 7 dictionary languages.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "DeStack", path: "/solo-games/destack" }
    ]
  },
  "/solo-games/unolingo": {
    canonicalPath: "/solo-games/unolingo",
    title: "Unolingo \u2014 Free 26-Letter Zero-Clue Crossword",
    description: "Solve a 10x10 zero-clue crossword using all 26 letters A-Z exactly once! Play today's London daily puzzle or browse the 183-day archive for free.",
    keywords: "unolingo, zero clue crossword, 26 letter crossword puzzle, daily logic word game, free online unolingo",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Unolingo 10x10 26-letter zero-clue crossword puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "Unolingo \u2014 26-Letter Zero-Clue Crossword",
    summary: "Place each letter A\u2013Z exactly once into a 10x10 interlocking word grid without traditional clues across a 183-day daily puzzle archive.",
    gameGenre: "Crossword & Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Unolingo", path: "/solo-games/unolingo" }
    ]
  },
  "/solo-games/wikirec": {
    canonicalPath: "/solo-games/wikirec",
    title: "WiKirecTangled \u2014 Free Wikipedia Word Grid Game",
    description: "Trace connected paths across a 3D keycap board in WiKirecTangled Solo to find Common, Rare, and Ultra words and reveal the mystery Wikipedia article.",
    keywords: "wikirectangled solo, wikipedia word grid game, 3d keycap word game, daily trivia word puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WiKirecTangled solo Wikipedia word grid puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "WiKirecTangled \u2014 Solo Wikipedia Word Grid",
    summary: "Play daily, endless practice, or 4x4 Blitz Wikipedia word-grid challenges in your browser with synced solo leaderboards.",
    gameGenre: "Word & Trivia Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "WiKirecTangled", path: "/solo-games/wikirec" }
    ]
  },
  "/solo-games/wikicon": {
    canonicalPath: "/solo-games/wikicon",
    title: "WikiContexto \u2014 Daily Semantic Word Puzzle Game",
    description: "Reveal a redacted Wikipedia article using semantic closeness rankings and word-grid discovery in WikiContexto Solo. Free daily and endless browser modes.",
    keywords: "wikicontexto solo, redactle style game, semantic word guessing game, daily wikipedia puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WikiContexto solo semantic Wikipedia article word puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "WikiContexto \u2014 Solo Semantic Article Discovery",
    summary: "Guess words by semantic similarity to unredact mystery Wikipedia articles in Daily and Endless solo browser modes.",
    gameGenre: "Word & Trivia Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "WikiContexto", path: "/solo-games/wikicon" }
    ]
  },
  "/solo-games/mpsearch": {
    canonicalPath: "/solo-games/mpsearch",
    title: "MP Search \u2014 Free Daily 10\xD710 Word Search Game",
    description: "Play tactile 10x10 letterpress word searches across a 368-day daily archive in 7 languages! Spot hidden theme words and track streaks with cloud saves.",
    keywords: "mp search, free daily word search, online 10x10 word search, 368 day word search archive, multilingual word search",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Search daily 10x10 letterpress word search puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "MP Search \u2014 Daily 10\xD710 Word Search Game",
    summary: "Find hidden theme words in a tactile 10x10 letterpress grid across 368 daily puzzles and 7 selectable language dictionaries.",
    gameGenre: "Word Search Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "MP Search", path: "/solo-games/mpsearch" }
    ]
  },
  "/solo-games/mpdifference": {
    canonicalPath: "/solo-games/mpdifference",
    title: "MP Difference \u2014 Free Daily Spot the Difference",
    description: "Compare paired illustrated plates under a 2.2x optical loupe in MP Difference. Explore 8 themed worlds and a 6-month daily archive with cloud leaderboards.",
    keywords: "mp difference, spot the difference online free, daily visual puzzle game, optical loupe spot the difference",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Difference twin-plate spot the difference visual puzzle game",
    robots: DEFAULT_ROBOTS,
    heading: "MP Difference \u2014 Daily Spot the Difference",
    summary: "Inspect crisp illustrated twin plates with a 2.2x optical loupe across 8 worlds and a 6-month daily puzzle archive.",
    gameGenre: "Visual Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "MP Difference", path: "/solo-games/mpdifference" }
    ]
  },
  "/solo-games/tekscodle": {
    canonicalPath: "/solo-games/tekscodle",
    title: "TEKSCOdle \u2014 Free UK Supermarket Price Guessing Game",
    description: "Guess real UK supermarket prices across 1-item, 3-item, and 5-item baskets in TEKSCOdle\u2014featuring Daily Basket, Endless Practice, and Quick Play modes.",
    keywords: "tekscodle, uk supermarket price guesser, grocery price guessing game, daily basket game, pricele uk",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "TEKSCOdle UK supermarket basket price guessing game",
    robots: DEFAULT_ROBOTS,
    heading: "TEKSCOdle \u2014 UK Supermarket Price Guesser",
    summary: "Test your UK grocery pricing instincts across 3-round Daily Basket, Endless Practice, and Quick Play supermarket checkout modes.",
    gameGenre: "Trivia & Price Guessing Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "TEKSCOdle", path: "/solo-games/tekscodle" }
    ]
  },
  "/solo-games/wordhunt": {
    canonicalPath: "/solo-games/wordhunt",
    title: "Word Hunt \u2014 Free Solo Alphabetical Word Ladder Game",
    description: "Play solo Word Hunt in Classic (1 word), Dual (2 words), and Quad (4 boards) modes. Narrow the A\u2013Z alphabetical ladder using any dictionary word across 7 languages.",
    keywords: "word hunt solo, alphabetical word ladder game, binary search word game, daily word hunt, quad word hunt, free browser word puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Word Hunt solo alphabetical word ladder puzzle game",
    robots: DEFAULT_ROBOTS,
    heading: "Word Hunt \u2014 Solo Alphabetical Word Ladder",
    summary: "Crack hidden 4\u20138 letter words by narrowing the alphabetical bracket above and below across Classic, Dual, and Quad solo modes in 7 languages.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Word Hunt", path: "/solo-games/wordhunt" }
    ]
  },
  "/solo-games/goingdeep": {
    canonicalPath: "/solo-games/goingdeep",
    title: "Going Deep \u2014 Free 4-in-1 Layered Daily Word Puzzle",
    description: "Unlock hidden board words via LetterLock, Anagram, Mini Crossword, and Word Search mini-games to solve four thematic layers in Going Deep across Standard, Hard, and Expert modes.",
    keywords: "going deep puzzle, layered connections game, 4-in-1 daily word game, letterlock anagram crossword wordsearch, free browser word puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Going Deep 4-in-1 layered daily word puzzle game",
    robots: DEFAULT_ROBOTS,
    heading: "Going Deep \u2014 4-in-1 Layered Word Puzzle",
    summary: "Solve LetterLock, Anagram, Mini Crossword, and Word Search key puzzles to uncover hidden tiles and sort a 16-word board into four thematic layers.",
    gameGenre: "Word & Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Going Deep", path: "/solo-games/goingdeep" }
    ]
  },
  "/solo-games/wordlock": {
    canonicalPath: "/solo-games/wordlock",
    title: "WORDLOCK \u2014 Free 3D Mechanical Conveyor Vault Word Puzzle",
    description: "Rotate four interconnected 3D mechanical conveyor tracks until every horizontal row forms a valid 4-letter English word and the center Master Key locks in. Play Easy, Standard, Hard & Master modes with a 6-month daily archive.",
    keywords: "wordlock, 3d word puzzle, mechanical vault word game, daily 4-letter word puzzle, master key deduction game, free browser word game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WORDLOCK 3D mechanical conveyor vault daily word puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "WORDLOCK \u2014 3D Mechanical Vault Word Puzzle",
    summary: "Spin four vertical 3D conveyor tracks to align 5 or 7 valid 4-letter English words while cracking the hidden center Master Key within your click budget.",
    gameGenre: "Word & Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "WORDLOCK", path: "/solo-games/wordlock" }
    ]
  },
  "/solo-games/crossjig": {
    canonicalPath: "/solo-games/crossjig",
    title: "CrossJig \u2014 Free Tactile 3\xD73 Crossword Jigsaw Puzzle",
    description: "Swap 3\xD73 crossword fragments to reconstruct a seamless grid where every horizontal and vertical word is valid. Play Daily, Mini (3\xD73), Classic (3\xD74), and Master (3\xD75) jigsaw crosswords.",
    keywords: "crossjig, crossword jigsaw, 3x3 crossword tile puzzle, daily crossword jigsaw, word jigsaw game, free browser crossword game",
    ogImagePath: "/crossjig-website-thumbnail.svg",
    ogImageAlt: "CrossJig tactile 3\xD73 crossword jigsaw puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "CrossJig \u2014 Tactile 3\xD73 Crossword Jigsaw",
    summary: "Drag or tap to swap 3\xD73 crossword tiles until every word spanning across fragment seams forms a valid dictionary entry.",
    gameGenre: "Word & Crossword Jigsaw Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "CrossJig", path: "/solo-games/crossjig" }
    ]
  },
  "/solo-games/grandwheel": {
    canonicalPath: "/solo-games/grandwheel",
    title: "Grand Wheel \u2014 Free Studio Prize Wheel Word Game",
    description: "Spin the interactive 24-wedge studio wheel up to \xA32,500, reveal letters on the 3D flipping puzzle board, buy vowels, and solve phrases in Solo, 2\u20133 Player Pass & Play, or Custom Host Mode.",
    keywords: "grand wheel, wheel of fortune style word game, spinning wheel phrase puzzle, free browser word wheel game, pass and play phrase game, custom host word game",
    ogImagePath: "/grandwheel-website-thumbnail.svg",
    ogImageAlt: "Grand Wheel studio prize wheel word game",
    robots: DEFAULT_ROBOTS,
    heading: "Grand Wheel \u2014 Studio Prize Wheel",
    summary: "Spin or flick the 24-wedge prize wheel, flip 3D letters on the studio board, collect Free Spins, and solve phrases across 5 categories or host custom puzzles.",
    gameGenre: "Word & Game Show Puzzle",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Grand Wheel", path: "/solo-games/grandwheel" }
    ]
  },
  "/solo-games/lexicube": {
    canonicalPath: "/solo-games/lexicube",
    title: "LexiCube \u2014 Free Interactive 3D Word Cube Puzzle",
    description: "Twist and solve a 3D Rubik's-style word cube across 3\xD73, 4\xD74, and 5\xD75 sizes in LexiCube. Align all 6 color-coded faces upright with drag-to-turn slices, 3D arrow hints, undo/redo, and curated word sets.",
    keywords: "lexicube, 3d word cube, rubiks word puzzle, 3d rubiks cube word game, 3x3 4x4 5x5 word cube, free browser 3d word game",
    ogImagePath: "/lexicube-website-thumbnail.svg",
    ogImageAlt: "LexiCube interactive 3D Rubik's-style word cube puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "LexiCube \u2014 Interactive 3D Word Cube",
    summary: "Drag slices directly on a tactile 3D word cube across 3\xD73, 4\xD74, and 5\xD75 modes to align all 6 color-coded faces upright with smart 3D arrow hints and cloud leaderboards.",
    gameGenre: "3D Word & Spatial Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "LexiCube", path: "/solo-games/lexicube" }
    ]
  }
};
var ALIAS_TO_CANONICAL = {
  "/interactive-games/squaredint": "/interactive-games/squared",
  "/interactive-games/destackint": "/interactive-games/destack",
  "/interactive-games/mpsearchint": "/interactive-games/mpsearch",
  "/interactive-games/wbr": "/interactive-games/short-fuse"
};
function normalizePathname(rawPath) {
  const clean = (rawPath || "/").split("?")[0].split("#")[0].replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}
function resolveSeoForPath(rawPath, origin = SITE_ORIGIN) {
  const normalized = normalizePathname(rawPath);
  void origin;
  if (normalized.endsWith("/overlay")) {
    const basePath = normalized.slice(0, -"/overlay".length) || "/interactive-games";
    const canonicalBase = ALIAS_TO_CANONICAL[basePath] || basePath;
    const parentMeta = SEO_ROUTES[canonicalBase] || SEO_ROUTES["/interactive-games"];
    return {
      ...parentMeta,
      canonicalPath: `${canonicalBase}/overlay`,
      title: `${parentMeta.heading.split("\u2014")[0].trim()} Overlay | The Missing Piece`,
      description: `Transparent TikTok LIVE Studio and OBS browser-source overlay for ${parentMeta.heading}.`,
      robots: "noindex, nofollow",
      breadcrumbs: [
        ...parentMeta.breadcrumbs,
        { name: "LIVE Overlay", path: `${canonicalBase}/overlay` }
      ]
    };
  }
  const mappedPath = ALIAS_TO_CANONICAL[normalized] || normalized;
  return SEO_ROUTES[mappedPath] || SEO_ROUTES["/"];
}
function buildStructuredData(meta, origin = SITE_ORIGIN) {
  const canonicalUrl = `${origin}${meta.canonicalPath}`;
  const imageUrl = `${origin}${meta.ogImagePath}`;
  const graph = [
    {
      "@type": "Organization",
      "@id": `${origin}/#organization`,
      name: SITE_NAME,
      url: origin,
      logo: {
        "@type": "ImageObject",
        url: `${origin}/brand-logo.png`
      },
      sameAs: [TIKTOK_OFFICIAL_URL, "https://thegorillashack.co.uk/"]
    },
    {
      "@type": "WebSite",
      "@id": `${origin}/#website`,
      name: SITE_NAME,
      url: origin,
      publisher: { "@id": `${origin}/#organization` },
      description: "Free TikTok LIVE interactive word and drawing games plus 12 daily solo word, crossword, and puzzle games.",
      inLanguage: ALL_7_LANGUAGES
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: meta.breadcrumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${origin}${crumb.path}`
      }))
    }
  ];
  if (meta.canonicalPath === "/") {
    graph.push({
      "@type": "WebApplication",
      name: "The Missing Piece \u2014 TikTok Interactive & Word Games",
      url: origin,
      applicationCategory: "GameApplication",
      operatingSystem: "All",
      browserRequirements: "Requires JavaScript",
      description: meta.description,
      image: imageUrl,
      inLanguage: ALL_7_LANGUAGES,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD"
      }
    });
    graph.push({
      "@type": "ItemList",
      name: "TikTok Interactive Games & Daily Word Games",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Word Hunt Extreme (TikTok LIVE)", url: `${origin}/interactive-games/mpwh` },
        { "@type": "ListItem", position: 2, name: "Crowdle \u2014 Crowd Wordle (TikTok LIVE)", url: `${origin}/interactive-games/crowdle` },
        { "@type": "ListItem", position: 3, name: "InkStream \u2014 Draw & Guess (TikTok LIVE)", url: `${origin}/interactive-games/inkstream` },
        { "@type": "ListItem", position: 4, name: "Squared Interactive (TikTok LIVE)", url: `${origin}/interactive-games/squared` },
        { "@type": "ListItem", position: 5, name: "Lexi Tiles (TikTok LIVE)", url: `${origin}/interactive-games/lexi` },
        { "@type": "ListItem", position: 6, name: "MP Colossal 200x200 Crossword", url: `${origin}/solo-games/mpcolossal` },
        { "@type": "ListItem", position: 7, name: "Squared Daily Word Grid", url: `${origin}/solo-games/squared` },
        { "@type": "ListItem", position: 8, name: "Unolingo 26-Letter Crossword", url: `${origin}/solo-games/unolingo` },
        { "@type": "ListItem", position: 9, name: "Thematix Word Association", url: `${origin}/solo-games/thematix` },
        { "@type": "ListItem", position: 10, name: "DeStack 3D Word Tower", url: `${origin}/solo-games/destack` }
      ]
    });
  } else if (meta.canonicalPath === "/interactive-games") {
    graph.push({
      "@type": "CollectionPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      mainEntity: {
        "@type": "ItemList",
        name: "TikTok LIVE Interactive Word & Chat Games",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "WiKirecTangled Live", url: `${origin}/interactive-games/wikirec` },
          { "@type": "ListItem", position: 2, name: "WikiContexto Live", url: `${origin}/interactive-games/wikicon` },
          { "@type": "ListItem", position: 3, name: "Squared Interactive", url: `${origin}/interactive-games/squared` },
          { "@type": "ListItem", position: 4, name: "Lexi Tiles", url: `${origin}/interactive-games/lexi` },
          { "@type": "ListItem", position: 5, name: "DeStack Interactive", url: `${origin}/interactive-games/destack` },
          { "@type": "ListItem", position: 6, name: "Crowdle", url: `${origin}/interactive-games/crowdle` },
          { "@type": "ListItem", position: 7, name: "MP Search Interactive", url: `${origin}/interactive-games/mpsearch` },
          { "@type": "ListItem", position: 8, name: "InkStream", url: `${origin}/interactive-games/inkstream` },
          { "@type": "ListItem", position: 9, name: "Word Hunt Extreme", url: `${origin}/interactive-games/mpwh` },
          { "@type": "ListItem", position: 10, name: "Short Fuse", url: `${origin}/interactive-games/short-fuse` },
          { "@type": "ListItem", position: 11, name: "Tug of Words", url: `${origin}/interactive-games/tow` },
          { "@type": "ListItem", position: 12, name: "Grand Wheel Live", url: `${origin}/interactive-games/grandwheel` },
          { "@type": "ListItem", position: 13, name: "Feud Live", url: `${origin}/interactive-games/feud` }
        ]
      }
    });
  } else if (meta.canonicalPath === "/solo-games") {
    graph.push({
      "@type": "CollectionPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      mainEntity: {
        "@type": "ItemList",
        name: "Free Solo Word & Crossword Browser Games",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "MP Colossal 200x200 Crossword", url: `${origin}/solo-games/mpcolossal` },
          { "@type": "ListItem", position: 2, name: "Missing Rebus", url: `${origin}/solo-games/rebus` },
          { "@type": "ListItem", position: 3, name: "Squared Word Grid", url: `${origin}/solo-games/squared` },
          { "@type": "ListItem", position: 4, name: "Thematix Word Association", url: `${origin}/solo-games/thematix` },
          { "@type": "ListItem", position: 5, name: "DeStack 3D Word Tower", url: `${origin}/solo-games/destack` },
          { "@type": "ListItem", position: 6, name: "Unolingo 26-Letter Crossword", url: `${origin}/solo-games/unolingo` },
          { "@type": "ListItem", position: 7, name: "WiKirecTangled Solo", url: `${origin}/solo-games/wikirec` },
          { "@type": "ListItem", position: 8, name: "WikiContexto Solo", url: `${origin}/solo-games/wikicon` },
          { "@type": "ListItem", position: 9, name: "MP Search Word Search", url: `${origin}/solo-games/mpsearch` },
          { "@type": "ListItem", position: 10, name: "MP Difference", url: `${origin}/solo-games/mpdifference` },
          { "@type": "ListItem", position: 11, name: "TEKSCOdle", url: `${origin}/solo-games/tekscodle` },
          { "@type": "ListItem", position: 12, name: "Word Hunt", url: `${origin}/solo-games/wordhunt` },
          { "@type": "ListItem", position: 13, name: "Going Deep", url: `${origin}/solo-games/goingdeep` },
          { "@type": "ListItem", position: 14, name: "WORDLOCK", url: `${origin}/solo-games/wordlock` },
          { "@type": "ListItem", position: 15, name: "CrossJig", url: `${origin}/solo-games/crossjig` },
          { "@type": "ListItem", position: 16, name: "Grand Wheel", url: `${origin}/solo-games/grandwheel` },
          { "@type": "ListItem", position: 17, name: "LexiCube", url: `${origin}/solo-games/lexicube` }
        ]
      }
    });
  } else if (meta.gameGenre) {
    graph.push({
      "@type": "VideoGame",
      name: meta.heading,
      url: canonicalUrl,
      description: meta.description,
      genre: meta.gameGenre,
      gamePlatform: ["Web Browser", "Desktop", "Mobile Web", ...meta.isInteractive ? ["TikTok LIVE Studio", "OBS Studio"] : []],
      applicationCategory: "Game",
      operatingSystem: "Any",
      playMode: meta.isInteractive ? ["MultiPlayer", "CoOp", "SinglePlayer"] : "SinglePlayer",
      inLanguage: meta.inLanguages || ["en"],
      image: imageUrl,
      publisher: { "@id": `${origin}/#organization` },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock"
      }
    });
  }
  if (meta.faqs && meta.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: meta.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer
        }
      }))
    });
  }
  return {
    "@context": "https://schema.org",
    "@graph": graph
  };
}
function escapeHtmlAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeHtmlText(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function renderSeoHeadHtml(rawPath, origin = SITE_ORIGIN) {
  const meta = resolveSeoForPath(rawPath, origin);
  const canonicalUrl = `${origin}${meta.canonicalPath}`;
  const ogImageUrl = `${origin}${meta.ogImagePath}`;
  const jsonLdStr = JSON.stringify(buildStructuredData(meta, origin));
  return [
    `<meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`,
    `<title>${escapeHtmlText(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />`,
    `<meta name="theme-color" content="#160524" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="sitemap" type="application/xml" title="Sitemap" href="${origin}/sitemap.xml" />`,
    `<link rel="alternate" type="text/plain" title="LLM Discovery Guide" href="${origin}/llms.txt" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<meta property="og:image:width" content="1472" />`,
    `<meta property="og:image:height" content="640" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(meta.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<script id="mp-route-jsonld" type="application/ld+json">${jsonLdStr}</script>`
  ].join("\n    ");
}
function renderSeoNoscriptHtml(rawPath, origin = SITE_ORIGIN) {
  const meta = resolveSeoForPath(rawPath, origin);
  return `<main>
          <h1>${escapeHtmlText(meta.heading)}</h1>
          <p>${escapeHtmlText(meta.summary)}</p>
          <ul>
            <li><a href="${origin}/interactive-games">TikTok LIVE Interactive Games (9 Live Chat Games)</a></li>
            <li><a href="${origin}/interactive-games/mpwh">Word Hunt Extreme \u2014 TikTok LIVE Word Ladder</a></li>
            <li><a href="${origin}/interactive-games/crowdle">Crowdle \u2014 TikTok LIVE Crowd Wordle</a></li>
            <li><a href="${origin}/interactive-games/inkstream">InkStream \u2014 TikTok LIVE Draw &amp; Guess</a></li>
            <li><a href="${origin}/solo-games">Solo Word &amp; Crossword Games Hub (12 Games)</a></li>
            <li><a href="${origin}/solo-games/mpcolossal">MP Colossal \u2014 200x200 Giant Crossword Atlas</a></li>
            <li><a href="${origin}/solo-games/squared">Squared \u2014 Daily Word Grid</a></li>
            <li><a href="${origin}/solo-games/unolingo">Unolingo \u2014 26-Letter Crossword</a></li>
          </ul>
        </main>`;
}

// server.ts
var __filename2 = fileURLToPath3(import.meta.url);
var __dirname2 = path6.dirname(__filename2);
var WebcastPushConnection = TikTokLiveConnection2;
function cleanUrl3(val) {
  if (!val || typeof val !== "string") return "";
  const s = val.trim();
  if (!s || s === "undefined" || s === "null") return "";
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return "";
}
function extractProfilePicture(data) {
  if (!data || typeof data !== "object") return "";
  const directPfp = cleanUrl3(
    data.profilePictureUrl || data.avatarUrl || data.avatar || data.pfp
  );
  if (directPfp) return directPfp;
  const user = data.user || data.userDetails || data.author || data.sender || data;
  const userPfp = cleanUrl3(
    user?.profilePictureUrl || user?.avatarUrl || user?.avatar || user?.pfp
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
    user?.profilePictureUrlList?.[0]
  ];
  for (const url of candidates) {
    const cleaned = cleanUrl3(url);
    if (cleaned) return cleaned;
  }
  return "";
}
var DATA_DIR3 = path6.join(__dirname2, ".relay_data");
var STREAMERS_FILE = path6.join(DATA_DIR3, "authorized_streamers.json");
var DEFAULT_SERVER_STREAMERS = [
  {
    id: "user-mrdimpz",
    username: "mrdimpz",
    displayHandle: "@mrdimpz",
    key: "LIVE-DIMP-2026",
    label: "The Missing Piece Official",
    createdAt: 173e10,
    createdBy: "MPAdmin"
  },
  {
    id: "user-mindtipgames",
    username: "mindtipgames",
    displayHandle: "@mindtipgames",
    key: "LIVE-MIND-2026",
    label: "MindTipGames Live Host",
    createdAt: 173e10,
    createdBy: "MPAdmin"
  }
];
function loadServerStreamers() {
  try {
    if (fs6.existsSync(STREAMERS_FILE)) {
      const raw = fs6.readFileSync(STREAMERS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
  }
  return [...DEFAULT_SERVER_STREAMERS];
}
function saveServerStreamers(list) {
  try {
    if (!fs6.existsSync(DATA_DIR3)) {
      fs6.mkdirSync(DATA_DIR3, { recursive: true });
    }
    fs6.writeFileSync(STREAMERS_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
  }
}
var REGISTERED_USERS_FILE = path6.join(DATA_DIR3, "registered_users.json");
var AVATARS_DIR = path6.join(DATA_DIR3, "tiktok_avatars");
var avatarFetchInFlight = /* @__PURE__ */ new Map();
var liveAvatarCaptureLastAttempt = /* @__PURE__ */ new Map();
var ALLOWED_TIKTOK_IMAGE_HOST_SUFFIXES = [
  "tiktokcdn.com",
  "tiktokcdn-us.com",
  "tiktokcdn-eu.com",
  "tiktokcdn-in.com",
  "tiktokv.com",
  "muscdn.com",
  "byteoversea.com",
  "ibytedtos.com",
  "ibyteimg.com",
  "ttwstatic.com",
  "tikwm.com",
  "unavatar.io"
];
function isSafeTikTokImageUrl(rawUrl) {
  if (!rawUrl || rawUrl.length > 2048) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return false;
  if (host === "localhost" || host === "0.0.0.0" || host.includes(":") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    return false;
  }
  return ALLOWED_TIKTOK_IMAGE_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}
function cleanTikTokHandleForAvatar(rawUsername) {
  const cleaned = String(rawUsername || "").trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
  if (!cleaned || cleaned === "." || cleaned === ".." || cleaned.includes("..")) {
    return "";
  }
  return cleaned;
}
function resolveAvatarFilePath(cleanUsername, ext) {
  const safe = cleanTikTokHandleForAvatar(cleanUsername);
  if (!safe) return null;
  const baseDir = path6.resolve(AVATARS_DIR);
  const resolved = path6.resolve(baseDir, `${safe}.${ext}`);
  if (!resolved.startsWith(baseDir + path6.sep)) return null;
  return resolved;
}
function buildTikTokAvatarEndpoint(cleanUsername) {
  return cleanUsername ? `/api/tiktok/avatar/${encodeURIComponent(cleanUsername)}` : "";
}
function getCachedTikTokAvatarFromDisk(cleanUsername) {
  try {
    const file = resolveAvatarFilePath(cleanUsername, "json");
    if (file && fs6.existsSync(file)) {
      const parsed = JSON.parse(fs6.readFileSync(file, "utf8"));
      if (parsed && typeof parsed.dataUrl === "string" && parsed.dataUrl.startsWith("data:image/")) {
        return parsed;
      }
    }
  } catch {
  }
  return null;
}
function persistTikTokAvatarToDisk(cleanUsername, record, buf) {
  try {
    if (!fs6.existsSync(AVATARS_DIR)) {
      fs6.mkdirSync(AVATARS_DIR, { recursive: true });
    }
    const jsonPath = resolveAvatarFilePath(cleanUsername, "json");
    const imgPath = resolveAvatarFilePath(cleanUsername, "jpg");
    if (!jsonPath || !imgPath) return;
    fs6.writeFileSync(jsonPath, JSON.stringify(record), "utf8");
    if (buf) {
      fs6.writeFileSync(imgPath, buf);
    } else if (record.dataUrl.includes(",")) {
      const rawB64 = record.dataUrl.slice(record.dataUrl.indexOf(",") + 1);
      fs6.writeFileSync(imgPath, Buffer.from(rawB64, "base64"));
    }
  } catch {
  }
}
function associateCachedAvatarWithRegisteredUsers(cleanUsername) {
  const safe = cleanTikTokHandleForAvatar(cleanUsername);
  if (!safe) return;
  const targetHandle = `@${safe}`;
  const endpoint = buildTikTokAvatarEndpoint(safe);
  try {
    const users = loadServerRegisteredUsers();
    let changed = false;
    const updated = users.map((u) => {
      if (normalizeServerTikTokHandle(u.linkedTikTokHandle) === targetHandle) {
        if (u.avatarUrl !== endpoint || u.tiktokAvatarUrl !== endpoint) {
          changed = true;
          return {
            ...u,
            avatarUrl: endpoint,
            tiktokAvatarUrl: endpoint,
            updatedAt: Math.max(u.updatedAt || 0, Date.now())
          };
        }
      }
      return u;
    });
    if (changed) {
      saveServerRegisteredUsers(updated);
    }
  } catch {
  }
}
async function fetchImageAsCachedAvatar(cleanUsername, candidateUrl) {
  const safe = cleanTikTokHandleForAvatar(cleanUsername);
  if (!safe || !isSafeTikTokImageUrl(candidateUrl)) return null;
  try {
    let currentUrl = candidateUrl;
    let imgRes = null;
    for (let hops = 0; hops < 3; hops += 1) {
      if (!isSafeTikTokImageUrl(currentUrl)) return null;
      const res = await fetch(currentUrl, {
        redirect: "manual",
        signal: AbortSignal.timeout(6e3),
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Referer: "https://www.tiktok.com/",
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
        }
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return null;
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      imgRes = res;
      break;
    }
    if (!imgRes || !imgRes.ok) return null;
    const ct = (imgRes.headers.get("content-type") || "image/jpeg").split(";")[0].trim().toLowerCase();
    if (!ct.startsWith("image/") || ct === "image/svg+xml") return null;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (buf.length < 200 || buf.length > 2 * 1024 * 1024) return null;
    const dataUrl = `data:${ct};base64,${buf.toString("base64")}`;
    const record = {
      username: `@${safe}`,
      contentType: ct,
      dataUrl,
      updatedAt: Date.now()
    };
    persistTikTokAvatarToDisk(safe, record, buf);
    associateCachedAvatarWithRegisteredUsers(safe);
    void saveMysqlTikTokAvatar({
      cleanUsername: safe,
      contentType: ct,
      dataUrl,
      updatedAt: record.updatedAt
    });
    return record;
  } catch {
    return null;
  }
}
function cacheTikTokAvatarFromLiveUrl(rawUsername, profilePictureUrl) {
  const cleanUsername = cleanTikTokHandleForAvatar(rawUsername);
  const url = cleanUrl3(profilePictureUrl);
  if (!cleanUsername || !url || !isSafeTikTokImageUrl(url)) return;
  if (url.includes("pravatar.cc") || url.includes("dicebear.com") || url.includes("ui-avatars.com")) {
    return;
  }
  const now = Date.now();
  const lastTry = liveAvatarCaptureLastAttempt.get(cleanUsername) || 0;
  if (now - lastTry < 6 * 60 * 60 * 1e3) return;
  const existing = getCachedTikTokAvatarFromDisk(cleanUsername);
  if (existing && now - (existing.updatedAt || 0) < 24 * 60 * 60 * 1e3) {
    liveAvatarCaptureLastAttempt.set(cleanUsername, now);
    associateCachedAvatarWithRegisteredUsers(cleanUsername);
    return;
  }
  liveAvatarCaptureLastAttempt.set(cleanUsername, now);
  if (liveAvatarCaptureLastAttempt.size > 2e3) {
    const oldestKeys = Array.from(liveAvatarCaptureLastAttempt.keys()).slice(0, 500);
    for (const k of oldestKeys) liveAvatarCaptureLastAttempt.delete(k);
  }
  void fetchImageAsCachedAvatar(cleanUsername, url);
}
tiktokLivePool.setAvatarObserver((uniqueId, pfpUrl) => {
  cacheTikTokAvatarFromLiveUrl(uniqueId, pfpUrl);
});
async function downloadTikTokProfileAvatar(rawUsername, forceRefresh = false) {
  const cleanUsername = cleanTikTokHandleForAvatar(rawUsername);
  if (!cleanUsername) return null;
  if (!forceRefresh) {
    const existing = getCachedTikTokAvatarFromDisk(cleanUsername);
    if (existing && Date.now() - (existing.updatedAt || 0) < 7 * 24 * 60 * 60 * 1e3) {
      return existing;
    }
    const dbCached = await getMysqlTikTokAvatar(cleanUsername);
    if (dbCached && Date.now() - (dbCached.updatedAt || 0) < 7 * 24 * 60 * 60 * 1e3) {
      persistTikTokAvatarToDisk(cleanUsername, dbCached);
      return dbCached;
    }
  }
  const inflight = avatarFetchInFlight.get(cleanUsername);
  if (inflight) return inflight;
  const task = (async () => {
    try {
      const urlsToTry = [];
      try {
        const pageRes = await fetch(`https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}`, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9"
          }
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          let imageSourceUrl = "";
          const thumbMatch = html.match(/"avatarThumb"\s*:\s*"([^"]+)"/) || html.match(/"avatarMedium"\s*:\s*"([^"]+)"/) || html.match(/"avatarLarger"\s*:\s*"([^"]+)"/);
          if (thumbMatch && thumbMatch[1]) {
            try {
              imageSourceUrl = JSON.parse(`"${thumbMatch[1]}"`);
            } catch {
              imageSourceUrl = thumbMatch[1].replace(/\\u002F/g, "/").replace(/\\u0026/g, "&");
            }
          }
          if (!imageSourceUrl) {
            const ogMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
            if (ogMatch && ogMatch[1] && !ogMatch[1].includes("tiktok-logo")) {
              imageSourceUrl = ogMatch[1].replace(/&amp;/g, "&");
            }
          }
          if (imageSourceUrl) urlsToTry.push(imageSourceUrl);
        }
      } catch {
      }
      if (urlsToTry.length === 0) {
        try {
          const tikwmRes = await fetch(
            `https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(cleanUsername)}`,
            {
              headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                Accept: "application/json"
              }
            }
          );
          if (tikwmRes.ok) {
            const data = await tikwmRes.json();
            const u = data?.data?.user;
            const tikwmUrl = cleanUrl3(u?.avatarThumb || u?.avatarMedium || u?.avatarLarger);
            if (tikwmUrl) urlsToTry.push(tikwmUrl);
          }
        } catch {
        }
      }
      urlsToTry.push(`https://unavatar.io/tiktok/${encodeURIComponent(cleanUsername)}?fallback=false`);
      for (const candidateUrl of urlsToTry) {
        const saved = await fetchImageAsCachedAvatar(cleanUsername, candidateUrl);
        if (saved) return saved;
      }
    } finally {
      avatarFetchInFlight.delete(cleanUsername);
    }
    return getCachedTikTokAvatarFromDisk(cleanUsername) || await getMysqlTikTokAvatar(cleanUsername);
  })();
  avatarFetchInFlight.set(cleanUsername, task);
  return task;
}
function normalizeServerTikTokHandle(raw) {
  const cleaned = String(raw || "").trim().replace(/^@+/, "").toLowerCase();
  return cleaned ? `@${cleaned}` : "";
}
function sanitizeServerDisplayName(raw) {
  const text = String(raw || "").trim();
  if (!text) return "Player";
  if (text.toLowerCase().includes("phreakfrog")) return "Missing Piece Host";
  if (text.includes("@")) {
    return (text.split("@")[0] || "Player").slice(0, 40);
  }
  return text.slice(0, 40);
}
function sanitizeServerAvatarUrl(raw, linkedTikTokHandle) {
  const cleanHandle = cleanTikTokHandleForAvatar(linkedTikTokHandle);
  if (cleanHandle) {
    return buildTikTokAvatarEndpoint(cleanHandle);
  }
  const s = String(raw || "").trim().slice(0, 512);
  if (!s) return "";
  if (s.startsWith("https://") && !s.includes(" ")) return s;
  if (/^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/i.test(s)) return s;
  return "";
}
function sanitizeRegisteredUserPayload(raw) {
  if (!raw || typeof raw !== "object") return null;
  const uid = String(raw.uid || "").trim().slice(0, 128);
  if (!uid) return null;
  const linkedTikTokHandle = normalizeServerTikTokHandle(raw.linkedTikTokHandle);
  const avatarUrl = sanitizeServerAvatarUrl(
    raw.avatarUrl || raw.tiktokAvatarUrl,
    linkedTikTokHandle
  );
  const authProvider = raw.authProvider === "google" || raw.authProvider === "email" ? raw.authProvider : "site";
  const now = Date.now();
  return {
    uid,
    displayName: sanitizeServerDisplayName(raw.displayName),
    tiktokConnected: Boolean(linkedTikTokHandle),
    linkedTikTokHandle,
    avatarUrl,
    tiktokAvatarUrl: linkedTikTokHandle ? avatarUrl : "",
    authProvider,
    createdAt: Number(raw.createdAt) > 0 ? Number(raw.createdAt) : now,
    updatedAt: Number(raw.updatedAt) > 0 ? Number(raw.updatedAt) : now
  };
}
function loadServerRegisteredUsers() {
  try {
    if (fs6.existsSync(REGISTERED_USERS_FILE)) {
      const raw = fs6.readFileSync(REGISTERED_USERS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(sanitizeRegisteredUserPayload).filter((u) => Boolean(u)).sort((a, b) => b.updatedAt - a.updatedAt);
      }
    }
  } catch {
  }
  return [];
}
function saveServerRegisteredUsers(list) {
  try {
    if (!fs6.existsSync(DATA_DIR3)) {
      fs6.mkdirSync(DATA_DIR3, { recursive: true });
    }
    fs6.writeFileSync(
      REGISTERED_USERS_FILE,
      JSON.stringify(list, null, 2),
      "utf8"
    );
  } catch {
  }
}
function upsertServerRegisteredUsers(incoming) {
  const existing = loadServerRegisteredUsers();
  const map = /* @__PURE__ */ new Map();
  for (const user of existing) {
    map.set(user.uid, user);
  }
  for (const item of incoming) {
    const prev = map.get(item.uid);
    if (!prev) {
      const resolvedAvatar = sanitizeServerAvatarUrl(
        item.avatarUrl || item.tiktokAvatarUrl,
        item.linkedTikTokHandle
      );
      map.set(item.uid, {
        uid: item.uid,
        displayName: item.displayName,
        linkedTikTokHandle: item.linkedTikTokHandle,
        tiktokConnected: Boolean(item.linkedTikTokHandle),
        avatarUrl: resolvedAvatar,
        tiktokAvatarUrl: item.linkedTikTokHandle ? resolvedAvatar : "",
        authProvider: item.authProvider,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      });
    } else {
      const useIncoming = item.updatedAt >= prev.updatedAt;
      const mergedHandle = item.explicitTikTokUpdate ? item.linkedTikTokHandle : item.linkedTikTokHandle || prev.linkedTikTokHandle;
      const isGenericIncoming = !item.displayName || item.displayName === "Player" || item.displayName === "Puzzle Seeker";
      const mergedName = !isGenericIncoming && (useIncoming || prev.displayName === "Player") ? item.displayName : prev.displayName || item.displayName;
      const mergedAvatar = sanitizeServerAvatarUrl(
        item.avatarUrl || item.tiktokAvatarUrl || prev.avatarUrl || prev.tiktokAvatarUrl,
        mergedHandle
      );
      map.set(item.uid, {
        uid: item.uid,
        displayName: mergedName,
        linkedTikTokHandle: mergedHandle,
        tiktokConnected: Boolean(mergedHandle),
        avatarUrl: mergedAvatar,
        tiktokAvatarUrl: mergedHandle ? mergedAvatar : "",
        authProvider: item.authProvider !== "site" ? item.authProvider : prev.authProvider,
        createdAt: Math.min(prev.createdAt, item.createdAt),
        updatedAt: Math.max(prev.updatedAt, item.updatedAt)
      });
    }
  }
  const merged = Array.from(map.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
  saveServerRegisteredUsers(merged);
  return merged;
}
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: "*", methods: ["GET", "POST", "OPTIONS"] },
    transports: ["websocket", "polling"],
    allowEIO3: true,
    perMessageDeflate: false,
    httpCompression: false,
    maxHttpBufferSize: 5e6,
    pingTimeout: 6e4,
    pingInterval: 2e4,
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1e3,
      skipMiddlewares: true
    }
  });
  app.use((req, res, next) => {
    const isDbApi = req.path.startsWith("/api/db/");
    if (isDbApi) {
      const origin = String(req.headers.origin || "").trim();
      const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").trim();
      if (origin && host) {
        try {
          const parsedOrigin = new URL(origin);
          if (parsedOrigin.host === host) {
            res.setHeader("Access-Control-Allow-Origin", origin);
            res.setHeader("Vary", "Origin");
          }
        } catch {
        }
      }
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    } else {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With"
    );
    if (req.method === "OPTIONS") {
      res.status(200).json({ ok: true });
      return;
    }
    next();
  });
  app.use(express.json({ limit: "12mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.text({ type: "text/plain", limit: "1mb" }));
  function parseRequestBody(req) {
    if (typeof req.body === "string") {
      try {
        const parsed = JSON.parse(req.body);
        if (parsed && typeof parsed === "object") return parsed;
      } catch {
        return {};
      }
      return {};
    }
    return req.body && typeof req.body === "object" ? req.body : {};
  }
  registerMysqlRoutes(app);
  const inkstream = mountInkStream(app, io);
  const mpwh = mountMpwh(app, io);
  const sessions = /* @__PURE__ */ new Map();
  let overlayVersionCounter = 0;
  const serverBootId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const overlaySnapshots = /* @__PURE__ */ new Map();
  function parseOverlayHostCreatedAt(hostSessionId) {
    if (!hostSessionId || typeof hostSessionId !== "string") return 0;
    const match = /^host_([0-9a-z]+)_/i.exec(hostSessionId.trim());
    if (!match) return 0;
    const parsed = parseInt(match[1], 36);
    if (!Number.isFinite(parsed) || parsed < 15e11) return 0;
    return parsed;
  }
  function sanitizeOverlayChannel(raw) {
    return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 64);
  }
  function sanitizeOverlayStreamer(raw) {
    return String(raw || "").trim().replace(/^@+/, "").toLowerCase().slice(0, 80);
  }
  function getNewestOverlaySnapshot(gameId, streamer, channel = "") {
    const cleanChannel = sanitizeOverlayChannel(channel);
    const cleanStreamer = sanitizeOverlayStreamer(streamer);
    if (cleanChannel) {
      const chSnap = overlaySnapshots.get(`overlay:${gameId}:ch:${cleanChannel}`);
      if (chSnap) return chSnap;
      return cleanStreamer ? overlaySnapshots.get(`overlay:${gameId}:s:${cleanStreamer}`) : void 0;
    }
    if (cleanStreamer) {
      return overlaySnapshots.get(`overlay:${gameId}:s:${cleanStreamer}`);
    }
    return overlaySnapshots.get(`overlay:${gameId}:default`);
  }
  function upsertOverlaySnapshot(params) {
    const { gameId, state, hostSessionId, seq, stateHash, senderSocket } = params;
    const streamer = sanitizeOverlayStreamer(params.streamer);
    const channel = sanitizeOverlayChannel(params.channel);
    const incomingHostCreatedAt = parseOverlayHostCreatedAt(hostSessionId);
    const now = Date.now();
    const primaryKey = channel ? `overlay:${gameId}:ch:${channel}` : streamer ? `overlay:${gameId}:s:${streamer}` : `overlay:${gameId}:default`;
    const currentExisting = overlaySnapshots.get(primaryKey);
    if (currentExisting) {
      if (hostSessionId && currentExisting.hostSessionId === hostSessionId && typeof seq === "number" && typeof currentExisting.seq === "number" && seq <= currentExisting.seq) {
        return {
          gameId,
          streamer: currentExisting.streamer,
          channel: currentExisting.channel,
          state: currentExisting.state,
          stateHash: currentExisting.stateHash,
          updatedAt: currentExisting.updatedAt,
          hostSessionId: currentExisting.hostSessionId,
          seq: currentExisting.seq,
          serverVersion: currentExisting.serverVersion,
          bootId: serverBootId
        };
      }
      if (hostSessionId && currentExisting.hostSessionId && currentExisting.hostSessionId !== hostSessionId && incomingHostCreatedAt > 0 && (currentExisting.hostCreatedAt || 0) > incomingHostCreatedAt && now - currentExisting.updatedAt < 2e4) {
        return {
          gameId,
          streamer: currentExisting.streamer,
          channel: currentExisting.channel,
          state: currentExisting.state,
          stateHash: currentExisting.stateHash,
          updatedAt: currentExisting.updatedAt,
          hostSessionId: currentExisting.hostSessionId,
          seq: currentExisting.seq,
          serverVersion: currentExisting.serverVersion,
          bootId: serverBootId
        };
      }
    }
    const updatedAt = now;
    const serverVersion = ++overlayVersionCounter;
    const record = {
      state,
      updatedAt,
      streamer,
      channel,
      hostSessionId,
      hostCreatedAt: incomingHostCreatedAt,
      seq,
      stateHash,
      serverVersion
    };
    const targetRooms = /* @__PURE__ */ new Set([primaryKey]);
    overlaySnapshots.set(primaryKey, record);
    if (channel && streamer) {
      const streamerKey = `overlay:${gameId}:s:${streamer}`;
      const existingAlias = overlaySnapshots.get(streamerKey);
      const aliasOwnedByNewerHost = existingAlias && existingAlias.hostSessionId && hostSessionId && existingAlias.hostSessionId !== hostSessionId && (existingAlias.hostCreatedAt || 0) > incomingHostCreatedAt && now - existingAlias.updatedAt < 2e4;
      if (!aliasOwnedByNewerHost) {
        overlaySnapshots.set(streamerKey, record);
        targetRooms.add(streamerKey);
      }
    }
    const packet = {
      gameId,
      streamer,
      channel,
      state,
      updatedAt,
      hostSessionId,
      seq,
      stateHash,
      serverVersion,
      bootId: serverBootId
    };
    const roomsArr = Array.from(targetRooms);
    if (senderSocket) {
      senderSocket.to(roomsArr).emit("overlay-state-sync", packet);
    } else {
      io.to(roomsArr).emit("overlay-state-sync", packet);
    }
    return packet;
  }
  function applyOverlayNoCacheHeaders(res) {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0"
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    res.removeHeader("ETag");
  }
  app.post("/api/overlay/state", (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const body = req.body || {};
    const gameId = String(body.gameId || "").trim().toLowerCase();
    const streamer = sanitizeOverlayStreamer(body.streamer);
    const channel = sanitizeOverlayChannel(body.channel);
    if (!gameId || body.state === void 0) {
      res.status(400).json({ ok: false, error: "Missing gameId or state" });
      return;
    }
    const hostSessionId = typeof body.hostSessionId === "string" ? body.hostSessionId : void 0;
    const seq = typeof body.seq === "number" ? body.seq : void 0;
    const stateHash = typeof body.stateHash === "string" ? body.stateHash : void 0;
    const packet = upsertOverlaySnapshot({
      gameId,
      streamer,
      channel,
      state: body.state,
      hostSessionId,
      seq,
      stateHash
    });
    res.json({
      ok: true,
      updatedAt: packet.updatedAt,
      hostSessionId: packet.hostSessionId,
      seq: packet.seq,
      stateHash: packet.stateHash,
      serverVersion: packet.serverVersion,
      bootId: serverBootId
    });
  });
  app.get("/api/overlay/state", (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const gameId = String(req.query.gameId || "").trim().toLowerCase();
    const streamer = sanitizeOverlayStreamer(req.query.streamer);
    const channel = sanitizeOverlayChannel(req.query.channel);
    const afterVersionRaw = Number(req.query.afterVersion);
    const afterBootId = String(req.query.afterBootId || "").trim();
    if (!gameId) {
      res.status(400).json({ ok: false, error: "Missing gameId" });
      return;
    }
    const snap = getNewestOverlaySnapshot(gameId, streamer, channel);
    if (!snap) {
      res.json({
        ok: true,
        hasSnapshot: false,
        bootId: serverBootId,
        serverTime: Date.now()
      });
      return;
    }
    if (afterBootId === serverBootId && Number.isFinite(afterVersionRaw) && afterVersionRaw > 0 && snap.serverVersion <= afterVersionRaw) {
      res.json({
        ok: true,
        hasSnapshot: true,
        unchanged: true,
        hostSessionId: snap.hostSessionId,
        seq: snap.seq,
        stateHash: snap.stateHash,
        serverVersion: snap.serverVersion,
        bootId: serverBootId,
        serverTime: Date.now()
      });
      return;
    }
    res.json({
      ok: true,
      hasSnapshot: true,
      gameId,
      streamer: snap.streamer,
      channel: snap.channel,
      state: snap.state,
      updatedAt: snap.updatedAt,
      hostSessionId: snap.hostSessionId,
      seq: snap.seq,
      stateHash: snap.stateHash,
      serverVersion: snap.serverVersion,
      bootId: serverBootId,
      serverTime: Date.now()
    });
  });
  let globalWebhookCount = 0;
  let lastWebhookTime = 0;
  let lastWebhookProvider = "";
  function normalizeSessionKey(rawSessionId) {
    if (typeof rawSessionId === "string" && rawSessionId.trim()) {
      return rawSessionId.trim().slice(0, 140);
    }
    return "default_isolated_session";
  }
  function normalizeGameId(rawGameId) {
    if (typeof rawGameId === "string" && rawGameId.trim()) {
      return rawGameId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 48);
    }
    return "";
  }
  function resolveSessionKey(rawSessionId, rawGameId) {
    let baseSessionId = normalizeSessionKey(rawSessionId);
    const gameId = normalizeGameId(rawGameId);
    if (gameId && baseSessionId.toLowerCase().endsWith(`__${gameId}`)) {
      baseSessionId = baseSessionId.slice(0, -(gameId.length + 2)) || baseSessionId;
    }
    const sessionKey = gameId ? `${baseSessionId}::${gameId}` : baseSessionId;
    return { sessionKey, baseSessionId, gameId };
  }
  function matchesSessionBase(sess, rawSid) {
    if (!rawSid || !sess) return false;
    if (sess.baseSessionId === rawSid || sess.sessionId === rawSid) return true;
    const lowerRaw = rawSid.toLowerCase();
    if (sess.gameId && lowerRaw === `${String(sess.baseSessionId || "").toLowerCase()}__${sess.gameId}`) {
      return true;
    }
    return false;
  }
  function getOrCreateSession(rawSessionId, rawGameId) {
    const { sessionKey, baseSessionId, gameId } = resolveSessionKey(
      rawSessionId,
      rawGameId
    );
    let state = sessions.get(sessionKey);
    if (!state) {
      state = {
        sessionId: sessionKey,
        baseSessionId,
        gameId,
        explicitlyDisconnected: false,
        connectedUsername: null,
        connectedRoomId: null,
        directConnected: false,
        reconnecting: false,
        rateLimited: false,
        rateLimitResetAt: 0,
        lastNotice: "",
        isTestMode: false,
        provider: "tikfinity",
        connectedGames: new Set(gameId ? [gameId] : []),
        eventSeq: 0,
        recentEvents: [],
        orphanTimer: null,
        lastActiveAt: Date.now(),
        lastPollAt: Date.now()
      };
      sessions.set(sessionKey, state);
    }
    state.lastActiveAt = Date.now();
    return state;
  }
  function hasActiveSocketForSession(session) {
    const room = io.sockets.adapter.rooms.get(`session:${session.sessionId}`);
    return Boolean(room && room.size > 0);
  }
  function hasActiveClientForSession(session) {
    if (hasActiveSocketForSession(session)) return true;
    return Date.now() - (Number(session.lastPollAt) || 0) < 45e3;
  }
  function clearSessionOrphanTimer(session) {
    if (session?.orphanTimer) {
      clearTimeout(session.orphanTimer);
      session.orphanTimer = null;
    }
  }
  function unsubscribeSessionFromPool(session, immediate = false) {
    if (session.connectedUsername) {
      tiktokLivePool.unsubscribe(session.connectedUsername, session.sessionId, {
        immediate
      });
    } else {
      tiktokLivePool.unsubscribeEverywhere(session.sessionId, { immediate });
    }
    session.directConnected = false;
    session.reconnecting = false;
  }
  function scheduleSessionOrphanCleanup(session) {
    if (!session || !session.connectedUsername || session.isTestMode) return;
    if (hasActiveSocketForSession(session)) return;
    clearSessionOrphanTimer(session);
    session.orphanTimer = setTimeout(() => {
      session.orphanTimer = null;
      if (hasActiveSocketForSession(session)) return;
      if (Date.now() - (Number(session.lastPollAt) || 0) < 25e3) return;
      if (!session.connectedUsername) return;
      unsubscribeSessionFromPool(session, true);
      session.connectedUsername = null;
      session.connectedRoomId = null;
      session.directConnected = false;
      session.reconnecting = false;
      session.rateLimited = false;
      session.rateLimitResetAt = 0;
      session.lastNotice = "";
    }, 25e3);
    session.orphanTimer.unref?.();
  }
  function disconnectSessionTikTok(session) {
    clearSessionOrphanTimer(session);
    session.explicitlyDisconnected = true;
    unsubscribeSessionFromPool(session, true);
    session.connectedUsername = null;
    session.connectedRoomId = null;
    session.directConnected = false;
    session.reconnecting = false;
    session.rateLimited = false;
    session.rateLimitResetAt = 0;
    session.lastNotice = "";
    session.isTestMode = false;
    session.connectedGames.clear();
  }
  const sessionCleanupTimer = setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1e3;
    for (const [key, sess] of sessions.entries()) {
      const hasListeners = hasActiveClientForSession(sess);
      if (!hasListeners && sess.connectedUsername && !sess.isTestMode) {
        unsubscribeSessionFromPool(sess, true);
        sess.connectedUsername = null;
        sess.connectedRoomId = null;
      }
      if (!hasListeners && sess.lastActiveAt < cutoff) {
        disconnectSessionTikTok(sess);
        sessions.delete(key);
      }
    }
  }, 2 * 60 * 1e3);
  sessionCleanupTimer.unref();
  function pushAndEmitToSession(session, type, payload) {
    session.eventSeq += 1;
    session.lastActiveAt = Date.now();
    const enriched = {
      ...payload,
      ...session.gameId ? { gameId: payload?.gameId || session.gameId } : {},
      _seq: session.eventSeq,
      timestamp: Number(payload?.timestamp) || Date.now()
    };
    session.recentEvents.push({
      seq: session.eventSeq,
      timestamp: enriched.timestamp,
      type,
      payload: enriched
    });
    if (session.recentEvents.length > 250) {
      session.recentEvents.splice(0, session.recentEvents.length - 250);
    }
    io.to(`session:${session.sessionId}`).emit(type, enriched);
  }
  function buildSessionStatusPayload(session, gameId) {
    const cleanUsername = session.connectedUsername || "";
    const isConnected2 = Boolean(cleanUsername);
    const resolvedGameId = gameId || session.gameId || void 0;
    const connectionMode = session.isTestMode ? "test" : session.directConnected ? "direct" : "relay";
    return {
      connected: isConnected2,
      reconnecting: Boolean(session.reconnecting),
      directConnected: Boolean(session.directConnected),
      connectionMode,
      rateLimited: Boolean(session.rateLimited),
      rateLimitResetAt: session.rateLimitResetAt || void 0,
      notice: session.lastNotice || void 0,
      username: cleanUsername,
      roomId: isConnected2 ? session.connectedRoomId || `LIVE_${cleanUsername}` : "",
      gameId: resolvedGameId,
      isTestMode: Boolean(session.isTestMode),
      provider: session.provider || "tikfinity"
    };
  }
  function emitConnectedState(session, gameId) {
    const statusPayload = buildSessionStatusPayload(session, gameId);
    const connPayload = {
      username: statusPayload.username,
      roomId: statusPayload.roomId,
      gameId: statusPayload.gameId,
      isTestMode: statusPayload.isTestMode,
      provider: statusPayload.provider,
      directConnected: statusPayload.directConnected,
      connectionMode: statusPayload.connectionMode,
      rateLimited: statusPayload.rateLimited,
      notice: statusPayload.notice
    };
    io.to(`session:${session.sessionId}`).emit("tiktok-connected", connPayload);
    io.to(`session:${session.sessionId}`).emit("tiktok-status", statusPayload);
  }
  function applyUpstreamSnapshotToSession(session, snap, gameId) {
    if (session.explicitlyDisconnected || session.isTestMode) return;
    if (!session.connectedUsername || session.connectedUsername.toLowerCase() !== snap.username.toLowerCase()) {
      return;
    }
    session.directConnected = snap.directConnected;
    session.reconnecting = snap.reconnecting;
    session.connectedRoomId = snap.roomId || `LIVE_${session.connectedUsername}`;
    session.rateLimited = snap.rateLimited;
    session.rateLimitResetAt = snap.rateLimitResetAt || 0;
    session.lastNotice = snap.notice || "";
    session.lastActiveAt = Date.now();
    emitConnectedState(session, gameId);
  }
  async function connectSessionTikTokStream(session, rawUsername, gameId, options = {}) {
    const cleanUsername = String(rawUsername || "").trim().replace(/^@+/, "");
    if (!cleanUsername) {
      return { connected: false, error: "Username is required" };
    }
    const isTestMode = Boolean(options?.isTestMode);
    const provider = options?.provider === "bettertok" ? "bettertok" : "tikfinity";
    const forceReconnect = Boolean(options?.forceReconnect);
    if (gameId) {
      session.connectedGames.add(gameId);
    }
    session.provider = provider;
    session.lastActiveAt = Date.now();
    session.lastPollAt = Date.now();
    clearSessionOrphanTimer(session);
    if (isTestMode) {
      unsubscribeSessionFromPool(session, true);
      session.explicitlyDisconnected = false;
      session.isTestMode = true;
      session.directConnected = false;
      session.reconnecting = false;
      session.rateLimited = false;
      session.rateLimitResetAt = 0;
      session.lastNotice = "";
      session.connectedUsername = cleanUsername;
      session.connectedRoomId = "TEST_SIMULATION_ROOM";
      emitConnectedState(session, gameId);
      return {
        ok: true,
        ...buildSessionStatusPayload(session, gameId)
      };
    }
    if (session.connectedUsername && session.connectedUsername.toLowerCase() !== cleanUsername.toLowerCase()) {
      unsubscribeSessionFromPool(session, true);
    }
    session.explicitlyDisconnected = false;
    session.isTestMode = false;
    session.connectedUsername = cleanUsername;
    if (!session.directConnected) {
      session.connectedRoomId = `LIVE_${cleanUsername}`;
    }
    const snap = await tiktokLivePool.subscribe(
      cleanUsername,
      {
        id: session.sessionId,
        hasActiveListeners: () => hasActiveClientForSession(session),
        onChat: (chatPayload) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          cacheTikTokAvatarFromLiveUrl(chatPayload.uniqueId, chatPayload.profilePictureUrl);
          pushAndEmitToSession(session, "chat-message", chatPayload);
        },
        onLike: (likePayload) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          cacheTikTokAvatarFromLiveUrl(likePayload.uniqueId, likePayload.profilePictureUrl);
          pushAndEmitToSession(session, "like-event", likePayload);
        },
        onGift: (giftPayload) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          cacheTikTokAvatarFromLiveUrl(giftPayload.uniqueId, giftPayload.profilePictureUrl);
          pushAndEmitToSession(session, "gift-event", giftPayload);
        },
        onStatus: (nextSnap) => {
          applyUpstreamSnapshotToSession(session, nextSnap, gameId);
        }
      },
      { forceReconnect }
    );
    applyUpstreamSnapshotToSession(session, snap, gameId);
    return {
      ok: true,
      ...buildSessionStatusPayload(session, gameId)
    };
  }
  function ingestWebhookPayload(rawPayload, providerName = "tiktok") {
    let payload = rawPayload && typeof rawPayload === "object" ? { ...rawPayload } : {};
    if (typeof payload.data === "string") {
      try {
        const parsed = JSON.parse(payload.data);
        if (parsed && typeof parsed === "object") {
          payload = { ...payload, ...parsed };
        }
      } catch {
      }
    } else if (payload.data && typeof payload.data === "object") {
      payload = { ...payload, ...payload.data };
    }
    if (payload.event && typeof payload.event === "object") {
      payload = { ...payload, ...payload.event };
    }
    const user = payload.user || payload.sender || payload.author || payload.common?.user || {};
    const rawNick = user.nickname || user.nickName || user.displayName || user.name || payload.nickname || payload.nickName || payload.displayName || payload.name || "";
    const cleanedNick = String(rawNick).trim().replace(/^@+/, "");
    const rawUnique = user.uniqueId || user.displayId || user.username || user.handle || user.userId || user.id || payload.uniqueId || payload.displayId || payload.username || payload.handle || payload.userId || "";
    const cleanedUnique = String(rawUnique).trim().replace(/^@+/, "");
    const uniqueId = cleanedUnique && cleanedUnique.toLowerCase() !== "viewer" ? cleanedUnique : cleanedNick && cleanedNick.toLowerCase() !== "viewer" ? cleanedNick : cleanedUnique || "viewer";
    const nickname = cleanedNick || uniqueId || "Viewer";
    const extractedWebhookPfp = extractProfilePicture(payload) || extractProfilePicture(user);
    if (extractedWebhookPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
      cacheTikTokAvatarFromLiveUrl(uniqueId, extractedWebhookPfp);
    }
    const profilePictureUrl = extractedWebhookPfp || `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
    const eventType = String(
      payload.type || payload.event || payload.eventType || payload.event_type || ""
    ).toLowerCase();
    let normType = null;
    let normData = null;
    if (eventType === "gift" || eventType === "gift-event" || payload.giftName || payload.gift_name || payload.diamondCount) {
      normType = "gift-event";
      const repeatCount = Number(payload.repeatCount || payload.repeat_count || payload.count) || 1;
      const diamondCount = Number(
        payload.diamondCount || payload.diamonds || payload.gift?.diamondCount
      ) || 1;
      normData = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        giftName: String(
          payload.giftName || payload.gift_name || payload.gift?.name || "Gift"
        ),
        giftId: Number(payload.giftId) || 0,
        repeatCount,
        diamondCount: diamondCount * repeatCount,
        repeatEnd: true,
        profilePictureUrl,
        avatar: profilePictureUrl,
        timestamp: Date.now()
      };
    } else if (eventType === "like" || eventType === "like-event" || payload.likeCount || payload.like_count) {
      normType = "like-event";
      const likeCount = Number(payload.likeCount || payload.like_count || payload.count) || 1;
      normData = {
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        likeCount: Math.max(1, likeCount),
        totalLikeCount: Number(payload.totalLikeCount || payload.total) || likeCount,
        profilePictureUrl,
        avatar: profilePictureUrl,
        timestamp: Date.now()
      };
    } else {
      const comment = String(
        payload.comment || payload.content || payload.message || payload.text || payload.word || payload.msg || payload.chatMessage || payload.chat || ""
      ).trim();
      if (comment) {
        normType = "chat-message";
        normData = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId: uniqueId,
          uniqueId,
          username: uniqueId,
          nickname,
          comment,
          text: comment,
          profilePictureUrl,
          avatar: profilePictureUrl,
          timestamp: Date.now()
        };
      }
    }
    if (!normType || !normData) {
      return null;
    }
    globalWebhookCount += 1;
    lastWebhookTime = Date.now();
    lastWebhookProvider = providerName;
    const targetSessionId = typeof payload.sessionId === "string" && payload.sessionId.trim() ? normalizeSessionKey(payload.sessionId) : "";
    const targetGameId = normalizeGameId(payload.gameId);
    const targetChannel = typeof payload.channel === "string" ? payload.channel.trim() : "";
    const targetRoomId = typeof payload.roomId === "string" ? payload.roomId.trim() : typeof payload.room === "string" ? payload.room.trim() : "";
    const streamerHint = String(
      payload.streamer || payload.streamerUsername || payload.host || payload.roomUsername || ""
    ).trim().replace(/^@+/, "");
    const cleanStreamerHint = streamerHint.toLowerCase();
    let inkstreamForwarded = 0;
    let mpwhForwarded = 0;
    if (normType === "chat-message" && normData && "comment" in normData) {
      if (!targetGameId || targetGameId === "inkstream") {
        inkstreamForwarded = inkstream.gameManager.injectExternalWebhookChat(
          {
            streamerHint: cleanStreamerHint,
            roomId: targetRoomId,
            sessionId: targetSessionId
          },
          {
            uniqueId: normData.uniqueId,
            nickname: normData.nickname,
            comment: normData.comment,
            profilePictureUrl: normData.profilePictureUrl
          }
        );
      }
      if (!targetGameId || targetGameId === "mpwh") {
        mpwhForwarded = mpwh.manager.injectExternalWebhookChat(
          {
            streamerHint: cleanStreamerHint,
            channel: targetChannel || targetRoomId,
            sessionId: targetSessionId
          },
          {
            uniqueId: normData.uniqueId,
            nickname: normData.nickname,
            comment: normData.comment,
            profilePictureUrl: normData.profilePictureUrl
          }
        );
      }
    }
    const skipBridgeEcho = targetGameId === "inkstream" && inkstreamForwarded > 0 || targetGameId === "mpwh" && mpwhForwarded > 0;
    if (!skipBridgeEcho) {
      if (targetSessionId) {
        if (targetGameId) {
          const exactSess = getOrCreateSession(targetSessionId, targetGameId);
          if (!exactSess.explicitlyDisconnected) {
            pushAndEmitToSession(exactSess, normType, normData);
          }
        } else {
          let matchedAny = false;
          for (const sess of sessions.values()) {
            if (matchesSessionBase(sess, targetSessionId)) {
              if (!sess.explicitlyDisconnected) {
                pushAndEmitToSession(sess, normType, normData);
              }
              matchedAny = true;
            }
          }
          if (!matchedAny) {
            const defSess = getOrCreateSession(targetSessionId);
            if (!defSess.explicitlyDisconnected) {
              pushAndEmitToSession(defSess, normType, normData);
            }
          }
        }
      } else if (cleanStreamerHint) {
        for (const sess of sessions.values()) {
          if (sess.explicitlyDisconnected) continue;
          if (targetGameId && sess.gameId && sess.gameId !== targetGameId) {
            continue;
          }
          if (sess.connectedUsername && sess.connectedUsername.toLowerCase() === cleanStreamerHint) {
            pushAndEmitToSession(sess, normType, normData);
          }
        }
      } else if (sessions.has("default_isolated_session")) {
        const defSess = sessions.get("default_isolated_session");
        if (!defSess.explicitlyDisconnected) {
          pushAndEmitToSession(defSess, normType, normData);
        }
      }
    }
    return { type: normType, payload: normData, provider: providerName };
  }
  app.get("/api/tiktok/status", (req, res) => {
    const gameId = normalizeGameId(req.query.gameId) || void 0;
    const session = getOrCreateSession(req.query.sessionId, gameId);
    session.lastPollAt = Date.now();
    clearSessionOrphanTimer(session);
    res.json({
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      seq: session.eventSeq,
      lastWebhookTime,
      lastWebhookProvider,
      totalWebhooksReceived: globalWebhookCount
    });
  });
  app.get("/api/tiktok/events", (req, res) => {
    const gameId = normalizeGameId(req.query.gameId) || void 0;
    const session = getOrCreateSession(req.query.sessionId, gameId);
    session.lastPollAt = Date.now();
    clearSessionOrphanTimer(session);
    const since = Number(req.query.since) || 0;
    const events = session.recentEvents.filter((e) => e.seq > since);
    res.json({
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      seq: session.eventSeq,
      events
    });
  });
  app.get("/api/tiktok/diagnostic", (req, res) => {
    const gameId = normalizeGameId(req.query.gameId) || void 0;
    const session = getOrCreateSession(req.query.sessionId, gameId);
    res.json({
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      lastWebhookTime,
      lastWebhookProvider,
      totalWebhooksReceived: globalWebhookCount,
      activeSessions: sessions.size,
      pool: tiktokLivePool.getDiagnostics(),
      recentEvents: session.recentEvents.slice(-10),
      serverTime: Date.now()
    });
  });
  app.get("/api/tiktok/sample-words", (_req, res) => {
    const words = [
      "planet",
      "galaxy",
      "orbit",
      "science",
      "history",
      "nature",
      "system",
      "energy"
    ];
    res.json({
      words,
      titleWords: ["planet", "galaxy", "science", "history"],
      rareWords: ["orbit", "nebula", "cosmos", "gravity"],
      commonWords: ["nature", "system", "energy", "world", "time", "year"]
    });
  });
  app.post("/api/tiktok/connect", async (req, res) => {
    const body = parseRequestBody(req);
    const gameId = normalizeGameId(body.gameId || req.query.gameId) || void 0;
    const session = getOrCreateSession(
      body.sessionId || req.query.sessionId,
      gameId
    );
    const result = await connectSessionTikTokStream(
      session,
      body.username || "",
      gameId,
      {
        isTestMode: Boolean(body.isTestMode),
        provider: body.provider,
        forceReconnect: Boolean(body.forceReconnect)
      }
    );
    res.json({ ...result, gameId });
  });
  app.post("/api/tiktok/disconnect", (req, res) => {
    const body = parseRequestBody(req);
    const gameId = normalizeGameId(body.gameId || req.query.gameId) || void 0;
    const rawSid = normalizeSessionKey(body.sessionId || req.query.sessionId);
    const primarySession = getOrCreateSession(rawSid, gameId);
    const targets = /* @__PURE__ */ new Set([primarySession]);
    for (const sess of sessions.values()) {
      if (gameId && sess.gameId !== gameId) continue;
      if (matchesSessionBase(sess, rawSid) || sess.baseSessionId === primarySession.baseSessionId) {
        targets.add(sess);
      }
    }
    for (const sess of targets) {
      disconnectSessionTikTok(sess);
      const statusPayload = buildSessionStatusPayload(
        sess,
        gameId || sess.gameId || void 0
      );
      io.to(`session:${sess.sessionId}`).emit("tiktok-status", statusPayload);
      io.to(`session:${sess.sessionId}`).emit(
        "tiktok-disconnected",
        gameId || sess.gameId ? { gameId: gameId || sess.gameId } : void 0
      );
    }
    res.json({ ok: true, connected: false, gameId });
  });
  const handleWebhookIngest = (providerName) => (req, res) => {
    const result = ingestWebhookPayload(
      { ...req.query, ...parseRequestBody(req) },
      providerName
    );
    if (result) {
      res.json({ ok: true, ...result });
      return;
    }
    res.json({ ok: true, status: "ready" });
  };
  app.post("/api/tiktok/event", handleWebhookIngest("tiktok"));
  app.post("/api/tiktok/webhook", handleWebhookIngest("tiktok"));
  app.post("/api/tikfinity/event", handleWebhookIngest("tikfinity"));
  app.post("/api/tikfinity/webhook", handleWebhookIngest("tikfinity"));
  app.post("/api/bettertok/event", handleWebhookIngest("bettertok"));
  app.post("/api/bettertok/webhook", handleWebhookIngest("bettertok"));
  app.post("/api/tiktok/simulate", (req, res) => {
    const gameId = normalizeGameId(
      req.body?.gameId || req.body?.payload?.gameId || req.query.gameId
    ) || void 0;
    const session = getOrCreateSession(
      req.body?.sessionId || req.query.sessionId,
      gameId
    );
    const { type, payload } = req.body || {};
    if (type === "chat-message" || type === "like-event" || type === "gift-event") {
      const enrichedPayload = { ...payload || {} };
      if (type === "chat-message") {
        const nestedUser = enrichedPayload.user || enrichedPayload.userDetails || enrichedPayload.author || enrichedPayload.sender || {};
        const nick = String(
          enrichedPayload.nickname || enrichedPayload.displayName || nestedUser.nickname || nestedUser.displayName || enrichedPayload.uniqueId || enrichedPayload.username || "Viewer"
        ).trim().replace(/^@+/, "");
        const candidateId = String(
          enrichedPayload.uniqueId || enrichedPayload.userId || enrichedPayload.username || nestedUser.uniqueId || nestedUser.username || nestedUser.userId || ""
        ).trim().replace(/^@+/, "");
        const uId = candidateId && candidateId.toLowerCase() !== "viewer" ? candidateId : nick && nick.toLowerCase() !== "viewer" ? nick : "viewer";
        const comment = String(
          enrichedPayload.comment || enrichedPayload.text || ""
        ).trim();
        const pfp = cleanUrl3(
          enrichedPayload.profilePictureUrl || enrichedPayload.avatar || nestedUser.profilePictureUrl || nestedUser.avatar || ""
        ) || `https://i.pravatar.cc/150?u=${encodeURIComponent(uId || nick)}`;
        enrichedPayload.userId = uId;
        enrichedPayload.uniqueId = uId;
        enrichedPayload.username = uId;
        enrichedPayload.nickname = nick;
        enrichedPayload.comment = comment;
        enrichedPayload.text = comment;
        enrichedPayload.profilePictureUrl = pfp;
        enrichedPayload.avatar = pfp;
      }
      pushAndEmitToSession(session, type, enrichedPayload);
      res.json({ ok: true, seq: session.eventSeq });
    } else {
      res.status(400).json({ ok: false, error: "Invalid event type" });
    }
  });
  app.post("/api/auth/streamer-activity", (req, res) => {
    const body = parseRequestBody(req);
    const rawSid = normalizeSessionKey(body.sessionId || req.query.sessionId);
    const now = Date.now();
    for (const sess of sessions.values()) {
      if (matchesSessionBase(sess, rawSid)) {
        sess.lastActiveAt = now;
      }
    }
    res.json({ ok: true });
  });
  app.post("/api/auth/streamer-logout", (req, res) => {
    const body = parseRequestBody(req);
    const rawSid = normalizeSessionKey(body.sessionId || req.query.sessionId);
    for (const sess of sessions.values()) {
      if (matchesSessionBase(sess, rawSid)) {
        disconnectSessionTikTok(sess);
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-status",
          buildSessionStatusPayload(sess, sess.gameId || void 0)
        );
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-disconnected",
          sess.gameId ? { gameId: sess.gameId } : void 0
        );
      }
    }
    res.json({ ok: true });
  });
  app.post("/api/auth/validate-streamer", (req, res) => {
    const rawUser = String(req.body?.username || "").trim().replace(/^@+/, "").toLowerCase();
    const rawKey = String(req.body?.key || "").trim().toUpperCase();
    const streamers = loadServerStreamers();
    const matched = streamers.find(
      (u) => String(u.username || "").toLowerCase() === rawUser && String(u.key || "").toUpperCase() === rawKey
    );
    if (!matched) {
      res.status(401).json({
        ok: false,
        error: "Invalid @username or LIVE-xxxx-xxxx key."
      });
      return;
    }
    res.json({ ok: true, user: matched });
  });
  app.get("/api/admin/authorized-users", (_req, res) => {
    res.json({ ok: true, users: loadServerStreamers() });
  });
  app.post("/api/admin/authorized-users", (req, res) => {
    const current = loadServerStreamers();
    if (Array.isArray(req.body?.users)) {
      saveServerStreamers(req.body.users);
      res.json({ ok: true, users: req.body.users });
      return;
    }
    const cleanUser = String(req.body?.username || "").trim().replace(/^@+/, "").toLowerCase();
    const key = String(req.body?.key || "").trim().toUpperCase();
    if (!cleanUser || !key) {
      res.status(400).json({ ok: false, error: "Username and key required" });
      return;
    }
    const existingIdx = current.findIndex((u) => u.username === cleanUser);
    const record = {
      id: existingIdx >= 0 ? current[existingIdx].id : `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUser,
      displayHandle: `@${cleanUser}`,
      key,
      label: req.body?.label ? String(req.body.label).trim() : void 0,
      createdAt: Date.now(),
      createdBy: req.body?.createdBy || "MPAdmin"
    };
    if (existingIdx >= 0) {
      current[existingIdx] = record;
    } else {
      current.unshift(record);
    }
    saveServerStreamers(current);
    res.json({ ok: true, user: record, users: current });
  });
  app.post("/api/admin/login", (req, res) => {
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    if (username.toLowerCase() === "mpadmin" && password === "MPPassword1") {
      res.json({
        ok: true,
        username: "MPAdmin",
        token: `adm_${Date.now()}`
      });
      return;
    }
    res.status(401).json({ ok: false, error: "Invalid admin credentials" });
  });
  app.get("/api/admin/registered-users", async (_req, res) => {
    const registered = loadServerRegisteredUsers();
    const mysqlUsers = await getMysqlRegisteredUsersForAdmin() || [];
    const streamers = loadServerStreamers();
    const byUid = /* @__PURE__ */ new Map();
    const handlesPresent = /* @__PURE__ */ new Set();
    for (const u of [...registered, ...mysqlUsers]) {
      const prev = byUid.get(u.uid);
      const handle = normalizeServerTikTokHandle(
        u.linkedTikTokHandle || prev?.linkedTikTokHandle || ""
      );
      const resolvedAvatar = sanitizeServerAvatarUrl(
        u.avatarUrl || u.tiktokAvatarUrl || prev?.avatarUrl,
        handle
      );
      byUid.set(u.uid, {
        uid: u.uid,
        displayName: u.displayName && u.displayName !== "Player" ? u.displayName : prev?.displayName || u.displayName || "Player",
        tiktokConnected: Boolean(handle),
        linkedTikTokHandle: handle,
        avatarUrl: resolvedAvatar,
        tiktokAvatarUrl: handle ? resolvedAvatar : "",
        authProvider: u.authProvider !== "site" ? u.authProvider : prev?.authProvider || u.authProvider,
        createdAt: Math.min(prev?.createdAt || u.createdAt, u.createdAt),
        updatedAt: Math.max(prev?.updatedAt || 0, u.updatedAt)
      });
      if (handle) {
        handlesPresent.add(handle);
      }
    }
    for (const st of streamers) {
      const handle = normalizeServerTikTokHandle(st.username || st.displayHandle);
      if (handle && !handlesPresent.has(handle)) {
        const uid = `streamer_${handle.replace(/^@+/, "")}`;
        if (!byUid.has(uid)) {
          const ts = Number(st.createdAt) > 0 ? Number(st.createdAt) : Date.now();
          const avatarUrl = sanitizeServerAvatarUrl("", handle);
          byUid.set(uid, {
            uid,
            displayName: sanitizeServerDisplayName(st.label || st.username || handle.replace(/^@+/, "")),
            tiktokConnected: true,
            linkedTikTokHandle: handle,
            avatarUrl,
            tiktokAvatarUrl: avatarUrl,
            authProvider: "site",
            createdAt: ts,
            updatedAt: ts
          });
        }
      }
    }
    const combined = Array.from(byUid.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
    for (const u of combined) {
      if (u.linkedTikTokHandle) {
        const clean = cleanTikTokHandleForAvatar(u.linkedTikTokHandle);
        if (clean && !getCachedTikTokAvatarFromDisk(clean)) {
          void downloadTikTokProfileAvatar(clean, false);
        }
      }
    }
    res.json({ ok: true, users: combined });
  });
  app.post("/api/registered-users/sync", (req, res) => {
    const candidates = [];
    if (Array.isArray(req.body?.users)) {
      for (const rawItem of req.body.users) {
        const clean = sanitizeRegisteredUserPayload(rawItem);
        if (clean) {
          candidates.push({
            ...clean,
            explicitTikTokUpdate: Boolean(rawItem?.explicitTikTokUpdate)
          });
        }
      }
    }
    if (req.body?.user) {
      const clean = sanitizeRegisteredUserPayload(req.body.user);
      if (clean) {
        candidates.push({
          ...clean,
          explicitTikTokUpdate: Boolean(
            req.body?.explicitTikTokUpdate ?? req.body?.user?.explicitTikTokUpdate
          )
        });
      }
    }
    if (candidates.length === 0) {
      res.status(400).json({ ok: false, error: "Valid user record required" });
      return;
    }
    const merged = upsertServerRegisteredUsers(candidates);
    for (const c of candidates) {
      if (c.linkedTikTokHandle) {
        void downloadTikTokProfileAvatar(c.linkedTikTokHandle);
      }
    }
    res.json({ ok: true, count: merged.length, users: merged });
  });
  app.get("/api/tiktok/profile-avatar", async (req, res) => {
    const rawUsername = req.query.username || req.query.handle || "";
    const force = req.query.force === "1" || req.query.force === "true";
    const clean = String(rawUsername || "").trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    if (!clean) {
      res.status(400).json({ ok: false, error: "TikTok username required" });
      return;
    }
    const downloaded = await downloadTikTokProfileAvatar(clean, force);
    if (downloaded && downloaded.dataUrl) {
      res.json({
        ok: true,
        username: `@${clean}`,
        avatarUrl: downloaded.dataUrl,
        endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`
      });
      return;
    }
    res.json({
      ok: false,
      username: `@${clean}`,
      avatarUrl: "",
      endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`
    });
  });
  app.post("/api/tiktok/profile-avatar", async (req, res) => {
    const rawUsername = req.body?.username || req.body?.handle || "";
    const rawSourceUrl = cleanUrl3(req.body?.sourceUrl || req.body?.profilePictureUrl || "");
    const force = Boolean(req.body?.force);
    const clean = cleanTikTokHandleForAvatar(rawUsername);
    if (!clean) {
      res.status(400).json({ ok: false, error: "TikTok username required" });
      return;
    }
    let downloaded = null;
    if (rawSourceUrl && isSafeTikTokImageUrl(rawSourceUrl)) {
      const existing = !force ? getCachedTikTokAvatarFromDisk(clean) : null;
      if (existing && Date.now() - (existing.updatedAt || 0) < 6 * 60 * 60 * 1e3) {
        associateCachedAvatarWithRegisteredUsers(clean);
        downloaded = existing;
      } else {
        downloaded = await fetchImageAsCachedAvatar(clean, rawSourceUrl);
      }
    }
    if (!downloaded) {
      downloaded = await downloadTikTokProfileAvatar(clean, force);
    }
    if (downloaded && downloaded.dataUrl) {
      res.json({
        ok: true,
        username: `@${clean}`,
        avatarUrl: downloaded.dataUrl,
        endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`
      });
      return;
    }
    res.json({
      ok: false,
      username: `@${clean}`,
      avatarUrl: "",
      endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`
    });
  });
  app.get("/api/tiktok/avatar/:username", async (req, res) => {
    const clean = cleanTikTokHandleForAvatar(req.params.username);
    const force = req.query.force === "1" || req.query.refresh === "1" || req.query.force === "true";
    if (!clean) {
      res.status(404).end();
      return;
    }
    const downloaded = await downloadTikTokProfileAvatar(clean, force);
    if (downloaded && downloaded.dataUrl) {
      const commaIdx = downloaded.dataUrl.indexOf(",");
      if (commaIdx > 0) {
        const base64 = downloaded.dataUrl.slice(commaIdx + 1);
        const buf = Buffer.from(base64, "base64");
        res.setHeader("Content-Type", downloaded.contentType || "image/jpeg");
        res.setHeader("Cache-Control", force ? "no-store" : "public, max-age=300");
        res.send(buf);
        return;
      }
    }
    res.redirect(`https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(clean)}`);
  });
  io.on("connection", (socket) => {
    const handshakeSessionId = typeof socket.handshake.query?.sessionId === "string" && socket.handshake.query.sessionId.trim() ? socket.handshake.query.sessionId.trim() : socket.id;
    let socketGameId = normalizeGameId(socket.handshake.query?.gameId);
    let activeSession = getOrCreateSession(handshakeSessionId, socketGameId);
    clearSessionOrphanTimer(activeSession);
    socket.join(`session:${activeSession.sessionId}`);
    if (activeSession.connectedUsername) {
      socket.emit(
        "tiktok-status",
        buildSessionStatusPayload(activeSession, socketGameId || void 0)
      );
    }
    const switchSocketSession = (nextSessionId, nextGameId) => {
      const targetSid = typeof nextSessionId === "string" && nextSessionId.trim() ? nextSessionId.trim() : activeSession.baseSessionId;
      const targetGid = nextGameId !== void 0 ? normalizeGameId(nextGameId) : socketGameId;
      socketGameId = targetGid;
      const nextSession = getOrCreateSession(targetSid, targetGid);
      clearSessionOrphanTimer(nextSession);
      if (nextSession.sessionId !== activeSession.sessionId) {
        const prevSession = activeSession;
        socket.leave(`session:${prevSession.sessionId}`);
        activeSession = nextSession;
        socket.join(`session:${activeSession.sessionId}`);
        scheduleSessionOrphanCleanup(prevSession);
      } else {
        activeSession = nextSession;
      }
      return activeSession;
    };
    socket.on("join-session", (payload) => {
      let nextSid = void 0;
      let nextGid = void 0;
      if (typeof payload === "string" && payload.trim()) {
        nextSid = payload.trim();
      } else if (payload && typeof payload === "object") {
        nextSid = payload.sessionId;
        if ("gameId" in payload) {
          nextGid = payload.gameId;
        }
      }
      if (nextSid || nextGid !== void 0) {
        const switched = switchSocketSession(nextSid, nextGid);
        socket.emit(
          "tiktok-status",
          buildSessionStatusPayload(switched, socketGameId || void 0)
        );
      }
    });
    socket.on("register-streamer", (payload, ack) => {
      const uname = payload && typeof payload === "object" ? String(payload.username || "").trim().replace(/^@+/, "") : "";
      if (payload && typeof payload === "object" && payload.sessionId) {
        switchSocketSession(payload.sessionId, payload.gameId ?? socketGameId);
      }
      if (typeof ack === "function") {
        ack({ ok: true, username: uname });
      }
      socket.emit("streamer-registered", { ok: true, username: uname });
    });
    socket.on("streamer-auth-login", (payload, ack) => {
      const uname = payload && typeof payload === "object" ? String(payload.username || "").trim().replace(/^@+/, "") : "";
      if (typeof ack === "function") {
        ack({ ok: true, username: uname ? `@${uname}` : "@streamer" });
      }
    });
    socket.on("connect-tiktok", async (payload, ack) => {
      let targetUser = "";
      let targetGameId = socketGameId;
      let isTestMode = false;
      let provider = "tikfinity";
      let forceReconnect = false;
      if (typeof payload === "string") {
        targetUser = payload;
      } else if (payload && typeof payload === "object") {
        if (typeof payload.gameId === "string" && payload.gameId.trim()) {
          targetGameId = normalizeGameId(payload.gameId);
        }
        if (typeof payload.sessionId === "string" && payload.sessionId.trim()) {
          switchSocketSession(payload.sessionId, targetGameId);
        } else if (targetGameId !== socketGameId) {
          switchSocketSession(activeSession.baseSessionId, targetGameId);
        }
        if (typeof payload.username === "string") {
          targetUser = payload.username;
        }
        if (payload.isTestMode) {
          isTestMode = true;
        }
        if (typeof payload.provider === "string") {
          provider = payload.provider;
        }
        if (payload.forceReconnect) {
          forceReconnect = true;
        }
      }
      const cleanUser = targetUser.trim().replace(/^@+/, "");
      const result = await connectSessionTikTokStream(
        activeSession,
        cleanUser || activeSession.connectedUsername || "streamer",
        targetGameId || void 0,
        { isTestMode, provider, forceReconnect }
      );
      if (typeof ack === "function") {
        ack(result);
      }
    });
    socket.on("disconnect-tiktok", (payload) => {
      let targetGameId = socketGameId;
      let rawSid = activeSession.baseSessionId;
      if (payload && typeof payload === "object") {
        if (typeof payload.gameId === "string" && payload.gameId.trim()) {
          targetGameId = normalizeGameId(payload.gameId);
        }
        if (typeof payload.sessionId === "string" && payload.sessionId.trim()) {
          rawSid = normalizeSessionKey(payload.sessionId);
          switchSocketSession(payload.sessionId, targetGameId);
        } else if (targetGameId && targetGameId !== socketGameId) {
          switchSocketSession(activeSession.baseSessionId, targetGameId);
        }
      }
      const targets = /* @__PURE__ */ new Set([activeSession]);
      for (const sess of sessions.values()) {
        if (targetGameId && sess.gameId !== targetGameId) continue;
        if (matchesSessionBase(sess, rawSid) || sess.baseSessionId === activeSession.baseSessionId) {
          targets.add(sess);
        }
      }
      for (const sess of targets) {
        disconnectSessionTikTok(sess);
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-status",
          buildSessionStatusPayload(
            sess,
            targetGameId || sess.gameId || void 0
          )
        );
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-disconnected",
          targetGameId || sess.gameId ? { gameId: targetGameId || sess.gameId } : void 0
        );
      }
    });
    socket.on("streamer-auth-logout", (payload) => {
      const rawSid = payload && typeof payload === "object" && typeof payload.sessionId === "string" ? normalizeSessionKey(payload.sessionId) : activeSession.baseSessionId;
      for (const sess of sessions.values()) {
        if (matchesSessionBase(sess, rawSid)) {
          disconnectSessionTikTok(sess);
          io.to(`session:${sess.sessionId}`).emit(
            "tiktok-status",
            buildSessionStatusPayload(sess, sess.gameId || void 0)
          );
          io.to(`session:${sess.sessionId}`).emit(
            "tiktok-disconnected",
            sess.gameId ? { gameId: sess.gameId } : void 0
          );
        }
      }
    });
    socket.on("tiktok-keepalive", (payload) => {
      activeSession.lastActiveAt = Date.now();
      clearSessionOrphanTimer(activeSession);
      if (payload && typeof payload === "object" && typeof payload.username === "string" && payload.username.trim() && !activeSession.connectedUsername && !activeSession.explicitlyDisconnected) {
        const cleanUser = payload.username.trim().replace(/^@+/, "");
        void connectSessionTikTokStream(
          activeSession,
          cleanUser,
          normalizeGameId(payload.gameId) || socketGameId || void 0,
          {
            isTestMode: Boolean(payload.isTestMode),
            provider: payload.provider
          }
        );
      }
    });
    socket.on("chat-message", (chatPayload) => {
      if (chatPayload && typeof chatPayload === "object") {
        const nestedUser = chatPayload.user || chatPayload.userDetails || chatPayload.author || chatPayload.sender || {};
        const nickname = String(
          chatPayload.nickname || chatPayload.displayName || nestedUser.nickname || nestedUser.displayName || chatPayload.uniqueId || chatPayload.username || "Viewer"
        ).trim().replace(/^@+/, "");
        const candidateId = String(
          chatPayload.uniqueId || chatPayload.userId || chatPayload.username || nestedUser.uniqueId || nestedUser.username || nestedUser.userId || ""
        ).trim().replace(/^@+/, "");
        const uniqueId = candidateId && candidateId.toLowerCase() !== "viewer" ? candidateId : nickname && nickname.toLowerCase() !== "viewer" ? nickname : "viewer";
        const comment = String(
          chatPayload.comment || chatPayload.text || ""
        ).trim();
        if (!comment) return;
        const profilePictureUrl = cleanUrl3(
          chatPayload.profilePictureUrl || chatPayload.avatar || nestedUser.profilePictureUrl || nestedUser.avatar || ""
        ) || `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
        const payload = {
          id: chatPayload.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId: uniqueId,
          uniqueId,
          username: uniqueId,
          nickname,
          comment,
          text: comment,
          avatar: profilePictureUrl,
          profilePictureUrl,
          timestamp: chatPayload.timestamp || Date.now()
        };
        pushAndEmitToSession(activeSession, "chat-message", payload);
      }
    });
    socket.on("like-event", (likePayload) => {
      if (likePayload && typeof likePayload === "object") {
        pushAndEmitToSession(activeSession, "like-event", likePayload);
      }
    });
    socket.on("gift-event", (giftPayload) => {
      if (giftPayload && typeof giftPayload === "object") {
        pushAndEmitToSession(activeSession, "gift-event", giftPayload);
      }
    });
    const syncHostOverlayMembership = (gameId, streamer, channel, hostSessionId) => {
      const trackedRooms = socket.data.overlayHostRooms || /* @__PURE__ */ new Set();
      if (channel) {
        const hostChannelRoom = `overlay-host:${gameId}:ch:${channel}`;
        socket.join(hostChannelRoom);
        trackedRooms.add(hostChannelRoom);
      }
      if (streamer) {
        const hostStreamerRoom = `overlay-host:${gameId}:s:${streamer}`;
        socket.join(hostStreamerRoom);
        trackedRooms.add(hostStreamerRoom);
      }
      if (!channel && !streamer) {
        const hostDefaultRoom = `overlay-host:${gameId}:default`;
        socket.join(hostDefaultRoom);
        trackedRooms.add(hostDefaultRoom);
      }
      socket.data.overlayHostRooms = trackedRooms;
      if (hostSessionId) {
        socket.data.overlayHostSessionId = hostSessionId;
      }
    };
    socket.on("register-overlay-host", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      const hostSessionId = typeof payload.hostSessionId === "string" ? payload.hostSessionId : void 0;
      if (!gameId) return;
      syncHostOverlayMembership(gameId, streamer, channel, hostSessionId);
    });
    socket.on("overlay-host-leave", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId) return;
      if (channel) socket.leave(`overlay-host:${gameId}:ch:${channel}`);
      if (streamer) socket.leave(`overlay-host:${gameId}:s:${streamer}`);
      if (!channel && !streamer) socket.leave(`overlay-host:${gameId}:default`);
    });
    socket.on("disconnecting", () => {
    });
    socket.on("disconnect", () => {
      scheduleSessionOrphanCleanup(activeSession);
    });
    socket.on("join-overlay", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId) return;
      if (channel) {
        socket.join(`overlay:${gameId}:ch:${channel}`);
      } else if (streamer) {
        socket.join(`overlay:${gameId}:s:${streamer}`);
      } else {
        socket.join(`overlay:${gameId}:default`);
      }
      const snap = getNewestOverlaySnapshot(gameId, streamer, channel);
      if (snap) {
        socket.emit("overlay-state-sync", {
          gameId,
          streamer: snap.streamer,
          channel: snap.channel,
          state: snap.state,
          updatedAt: snap.updatedAt,
          hostSessionId: snap.hostSessionId,
          seq: snap.seq,
          stateHash: snap.stateHash,
          serverVersion: snap.serverVersion,
          bootId: serverBootId
        });
      }
      const hostTargets = [];
      if (channel) hostTargets.push(`overlay-host:${gameId}:ch:${channel}`);
      if (streamer) hostTargets.push(`overlay-host:${gameId}:s:${streamer}`);
      if (hostTargets.length === 0) hostTargets.push(`overlay-host:${gameId}:default`);
      io.to(hostTargets).emit("overlay-request-state", { gameId, streamer, channel });
    });
    socket.on("overlay-state-update", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId || payload.state === void 0) return;
      const hostSessionId = typeof payload.hostSessionId === "string" ? payload.hostSessionId : void 0;
      const seq = typeof payload.seq === "number" ? payload.seq : void 0;
      const stateHash = typeof payload.stateHash === "string" ? payload.stateHash : void 0;
      syncHostOverlayMembership(gameId, streamer, channel, hostSessionId);
      upsertOverlaySnapshot({
        gameId,
        streamer,
        channel,
        state: payload.state,
        hostSessionId,
        seq,
        stateHash,
        senderSocket: socket
      });
    });
  });
  app.get("/favicon.ico", (_req, res) => {
    const icoPath = path6.join(__dirname2, "public", "favicon.ico");
    if (fs6.existsSync(icoPath)) {
      res.setHeader("Content-Type", "image/x-icon");
      res.setHeader("Cache-Control", "no-cache, must-revalidate");
      res.sendFile(icoPath);
      return;
    }
    const pngPath = path6.join(__dirname2, "public", "favicon.png");
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "no-cache, must-revalidate");
    res.sendFile(pngPath);
  });
  const candidateDistDirs = [
    path6.join(__dirname2, "dist"),
    path6.resolve(process.cwd(), "dist")
  ];
  const distPath = candidateDistDirs.find(
    (dir) => fs6.existsSync(path6.join(dir, "index.html"))
  ) || candidateDistDirs[0];
  const hasBuiltDist = fs6.existsSync(path6.join(distPath, "index.html"));
  const isDevLifecycle = process.env.npm_lifecycle_event === "dev" || __filename2.endsWith(".ts") && process.env.npm_lifecycle_event !== "start" && process.env.NODE_ENV === "development";
  const useProdStatic = hasBuiltDist && (__filename2.endsWith(".js") || process.env.npm_lifecycle_event === "start" || process.env.NODE_ENV === "production" || !isDevLifecycle);
  let viteReady = useProdStatic;
  app.get("/api/health", async (_req, res) => {
    const dbStatus = await getMysqlStatus(false);
    const poolDiag = tiktokLivePool.getDiagnostics();
    res.json({
      ok: true,
      mode: useProdStatic ? "production" : "development",
      bootId: serverBootId,
      distReady: hasBuiltDist,
      viteReady,
      uptimeSec: Math.round(process.uptime()),
      database: {
        mode: dbStatus.mode,
        configured: dbStatus.configured,
        connected: dbStatus.connected
      },
      tiktok: {
        signApiKeyConfigured: poolDiag.signApiKeyConfigured,
        activeUpstreamRooms: poolDiag.activeUpstreamRooms,
        directConnectedRooms: poolDiag.directConnectedRooms,
        globalRateLimited: poolDiag.globalRateLimited
      }
    });
  });
  if (!useProdStatic) {
    const viteReadyPromise = import("vite").then(
      ({ createServer: createViteServer }) => createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false,
          watch: process.env.DISABLE_HMR === "true" ? null : {
            ignored: [
              "**/dist/**",
              "**/.relay_data/**",
              "**/data/**",
              "**/public/the-missing-piece-hostinger.zip"
            ]
          }
        },
        appType: "spa"
      })
    ).then((vite) => {
      viteReady = true;
      return vite;
    });
    viteReadyPromise.catch((err) => {
      console.error("[Server] Failed to initialize Vite dev middleware:", err);
    });
    app.use((req, res, next) => {
      viteReadyPromise.then((vite) => vite.middlewares(req, res, next)).catch(next);
    });
  } else {
    let cachedIndexHtml = null;
    const readBuiltIndexHtml = () => {
      if (cachedIndexHtml) return cachedIndexHtml;
      cachedIndexHtml = fs6.readFileSync(path6.join(distPath, "index.html"), "utf8");
      return cachedIndexHtml;
    };
    const injectSeoIntoHtml = (template, rawPath, origin) => {
      const headBlock = `<!-- SEO_HEAD_START -->
    ${renderSeoHeadHtml(rawPath, origin)}
    <!-- SEO_HEAD_END -->`;
      const noscriptBlock = `<!-- SEO_NOSCRIPT_START -->
        ${renderSeoNoscriptHtml(rawPath, origin)}
        <!-- SEO_NOSCRIPT_END -->`;
      return template.replace(/<!--\s*SEO_HEAD_START\s*-->[\s\S]*?<!--\s*SEO_HEAD_END\s*-->/, () => headBlock).replace(
        /<!--\s*SEO_NOSCRIPT_START\s*-->[\s\S]*?<!--\s*SEO_NOSCRIPT_END\s*-->/,
        () => noscriptBlock
      );
    };
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html") || filePath.includes("index-latest.")) {
            res.setHeader(
              "Cache-Control",
              "no-store, no-cache, must-revalidate, max-age=0"
            );
          } else if (filePath.includes(`${path6.sep}assets${path6.sep}`) || /\.(webp|png|jpg|jpeg|svg|woff2?|mp4|webm|ico)$/i.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        }
      })
    );
    app.use("/api", (_req, res) => {
      res.status(404).json({ ok: false, error: "API endpoint not found" });
    });
    app.use((req, res, next) => {
      if (req.path.startsWith("/socket.io") || req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, max-age=0"
      );
      try {
        const reqHost = String(req.get("host") || "");
        const origin = reqHost.includes("missingpiecepuzzles.fun") ? SITE_ORIGIN : reqHost ? `${req.protocol}://${reqHost}` : SITE_ORIGIN;
        const html = injectSeoIntoHtml(readBuiltIndexHtml(), req.path, origin);
        res.status(200).type("html").send(html);
      } catch {
        res.sendFile(path6.join(distPath, "index.html"));
      }
    });
  }
  const PORT = Number(process.env.PORT) || 3e3;
  httpServer.on("error", (err) => {
    console.error("[Server] HTTP server error:", err);
  });
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Server running on port ${PORT} (${useProdStatic ? "production-static" : "vite-dev"})`
    );
  });
  const shutdown = (signal) => {
    console.log(`[Server] Received ${signal}, shutting down cleanly...`);
    tiktokLivePool.disconnectAll();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2e3).unref();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}
process.on("unhandledRejection", (reason) => {
  console.error("[Server] Unhandled promise rejection (kept alive):", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[Server] Uncaught exception:", err);
  if (err && (err.code === "EADDRINUSE" || err.code === "EACCES")) {
    process.exit(1);
  }
});
startServer().catch((err) => {
  console.error("[Server] Fatal startup error:", err);
  process.exit(1);
});
export {
  WebcastPushConnection
};
