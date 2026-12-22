import { io, Socket } from "socket.io-client";
import {
  captureLiveTikTokPlayerAvatar,
  findAccountByTikTokHandle,
  getCachedTikTokAvatar,
  getLiveConnectionSessionId,
  isPlaceholderAvatarUrl,
} from "./unified-game-auth";
import { touchActiveInteractiveStreamerSession } from "./interactive-key-auth";

export interface LiveChatCommentEvent {
  id: string;
  userId: string;
  uniqueId: string;
  username: string;
  nickname: string;
  comment: string;
  avatar: string;
  profilePictureUrl?: string;
  timestamp: number;
  _seq?: number;
}

export interface LiveLikeEvent {
  userId: string;
  uniqueId: string;
  username: string;
  nickname: string;
  avatar: string;
  profilePictureUrl?: string;
  likeCount: number;
  totalLikeCount: number;
  _seq?: number;
}

export interface LiveGiftEvent {
  userId: string;
  uniqueId: string;
  username: string;
  nickname: string;
  avatar: string;
  profilePictureUrl?: string;
  giftName: string;
  giftId: number;
  repeatCount: number;
  diamondCount: number;
  repeatEnd?: boolean;
  _seq?: number;
}

export interface LiveRoomMember {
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

export interface LiveRoomPresenceEvent {
  viewerCount: number;
  anonymousCount: number;
  totalViewerCount: number;
  members: LiveRoomMember[];
  updatedAt: number;
  gameId?: string;
}

export interface LiveStatusEvent {
  connected: boolean;
  reconnecting?: boolean;
  directConnected?: boolean;
  connectionMode?: "direct" | "relay" | "test";
  viewerCount?: number;
  anonymousCount?: number;
  roomPresence?: LiveRoomPresenceEvent | null;
  rateLimited?: boolean;
  rateLimitResetAt?: number;
  username?: string;
  roomId?: string;
  gameId?: string;
  error?: string;
  notice?: string;
}

export interface EventDeduplicator {
  shouldProcess: (type: "chat" | "like" | "gift", payload: any) => boolean;
}

export function createEventDeduplicator(): EventDeduplicator {
  const seenKeys = new Set<string>();
  return {
    shouldProcess(type, payload) {
      if (!payload) return false;
      const keysToCheck: string[] = [];
      if (typeof payload._seq === "number") {
        keysToCheck.push(`${type}:seq:${payload._seq}`);
      }
      const rawId = payload.id || payload.eventId || payload.msgId;
      if (rawId) {
        keysToCheck.push(`${type}:id:${rawId}`);
      }
      if (keysToCheck.length === 0) return true;
      if (keysToCheck.some((k) => seenKeys.has(k))) return false;
      keysToCheck.forEach((k) => seenKeys.add(k));
      if (seenKeys.size > 600) {
        const oldest = Array.from(seenKeys).slice(0, 250);
        oldest.forEach((k) => seenKeys.delete(k));
      }
      return true;
    },
  };
}

export function normalizeIncomingChatPayload(raw: any): {
  id: string;
  uniqueId: string;
  nickname: string;
  comment: string;
  profilePictureUrl: string;
  timestamp: number;
  _seq?: number;
} | null {
  if (!raw || typeof raw !== "object") return null;
  const nested = raw.user || raw.userDetails || raw.author || raw.sender || {};
  const candidateNick = String(
    raw.nickname ||
      raw.displayName ||
      nested.nickname ||
      nested.displayName ||
      nested.name ||
      "",
  )
    .trim()
    .replace(/^@+/, "");
  const idCandidates = [
    raw.uniqueId,
    raw.username,
    raw.userId,
    nested.uniqueId,
    nested.displayId,
    nested.username,
    nested.userId,
    nested.id,
  ]
    .map((v) => String(v || "").trim().replace(/^@+/, ""))
    .filter(Boolean);
  const candidateId =
    idCandidates.find((v) => v.toLowerCase() !== "viewer") || idCandidates[0] || "";
  const uniqueId =
    candidateId && candidateId.toLowerCase() !== "viewer"
      ? candidateId
      : candidateNick && candidateNick.toLowerCase() !== "viewer"
        ? candidateNick
        : candidateId || "viewer";
  const nickname = candidateNick || uniqueId || "Viewer";
  const comment = String(raw.comment ?? raw.text ?? "").trim();
  const rawAvatar = String(
    raw.profilePictureUrl || raw.avatar || nested.profilePictureUrl || nested.avatar || "",
  ).trim();
  const normalizedRawAvatar = rawAvatar.startsWith("//")
    ? `https:${rawAvatar}`
    : rawAvatar;
  const cachedTikTokAvatar =
    uniqueId && uniqueId.toLowerCase() !== "viewer"
      ? getCachedTikTokAvatar(uniqueId)
      : "";
  const isRegisteredTikTokPlayer =
    uniqueId && uniqueId.toLowerCase() !== "viewer"
      ? Boolean(findAccountByTikTokHandle(uniqueId))
      : false;
  const profilePictureUrl =
    normalizedRawAvatar.startsWith("http") && !isPlaceholderAvatarUrl(normalizedRawAvatar)
      ? normalizedRawAvatar
      : cachedTikTokAvatar ||
        (isRegisteredTikTokPlayer
          ? `/api/tiktok/avatar/${encodeURIComponent(uniqueId.toLowerCase())}`
          : normalizedRawAvatar.startsWith("http")
            ? normalizedRawAvatar
            : `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`);
  return {
    id: String(
      raw.id ||
        raw.msgId ||
        `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ),
    uniqueId,
    nickname,
    comment,
    profilePictureUrl,
    timestamp: Number(raw.timestamp) || Date.now(),
    _seq: typeof raw._seq === "number" ? raw._seq : undefined,
  };
}

export function triggerResilientConnect(
  socket: Socket | null | undefined,
  options: {
    username: string;
    isTestMode?: boolean;
    provider?: string;
    key?: string;
    sessionId?: string;
    gameId?: string;
    forceReconnect?: boolean;
  },
  onConnected?: (info: { username: string; roomId?: string }) => void,
) {
  const clean = String(options.username || "")
    .trim()
    .replace(/^@+/, "");
  const gameId = options.gameId;
  const sessionId = options.sessionId || getLiveConnectionSessionId(gameId);
  const isTestMode = Boolean(options.isTestMode);
  if (!clean) return;

  if (gameId) {
    liveChatBridge.setActiveGame(gameId);
  }

  // Ensure any game-local socket joins the same session room without firing a duplicate connect-tiktok
  if (socket && socket.connected) {
    socket.emit("join-session", { sessionId, gameId });
  }

  void liveChatBridge
    .connectStream(clean, gameId, {
      sessionId,
      isTestMode,
      provider: options.provider,
      forceReconnect: Boolean(options.forceReconnect),
    })
    .then((res) => {
      if (onConnected) {
        onConnected({
          username: res.username || clean,
          roomId:
            res.roomId || (isTestMode ? "TEST_SIMULATION_ROOM" : `LIVE_${clean}`),
        });
      }
    })
    .catch(() => {
      if (socket) {
        socket.emit("connect-tiktok", {
          username: clean,
          sessionId,
          gameId,
          isTestMode,
          provider: options.provider,
          forceReconnect: Boolean(options.forceReconnect),
        });
      }
    });
}

export function forceReconnectBridge(
  socket: Socket | null | undefined,
  options: {
    username: string;
    isTestMode?: boolean;
    provider?: string;
    key?: string;
    sessionId?: string;
    gameId?: string;
  },
  onConnected?: (info: { username: string; roomId?: string }) => void,
) {
  triggerResilientConnect(
    socket,
    { ...options, forceReconnect: true },
    onConnected,
  );
}

export function triggerResilientDisconnect(
  _socket: Socket | null | undefined,
  options: {
    sessionId?: string;
    gameId?: string;
  } = {},
) {
  const sessionId = options.sessionId || getLiveConnectionSessionId(options.gameId);
  void liveChatBridge.disconnectStream(options.gameId, sessionId);
}

export function emitResilientEvent(
  socket: Socket | null | undefined,
  type: "chat-message" | "like-event" | "gift-event",
  payload: Record<string, unknown>,
) {
  const gameId = typeof payload?.gameId === "string" ? payload.gameId : undefined;
  const sessionId =
    typeof payload?.sessionId === "string" && payload.sessionId.trim()
      ? payload.sessionId.trim()
      : getLiveConnectionSessionId(gameId);
  if (typeof window !== "undefined") {
    fetch("/api/tiktok/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, gameId, type, payload }),
    }).catch(() => {
      if (socket) {
        socket.emit(type, payload);
      }
    });
  } else if (socket) {
    socket.emit(type, payload);
  }
}

export function attachResilientChatListeners(params: {
  gameId?: string;
  onChat?: (data: any) => void;
  onLike?: (data: any) => void;
  onGift?: (data: any) => void;
  onStatus?: (status: LiveStatusEvent) => void;
  onPresence?: (presence: LiveRoomPresenceEvent) => void;
  deduplicator?: EventDeduplicator;
}): () => void {
  if (params.gameId) {
    liveChatBridge.setActiveGame(params.gameId);
  }
  const dedup = params.deduplicator || createEventDeduplicator();
  const unsubs: Array<() => void> = [];

  if (params.onChat) {
    unsubs.push(
      liveChatBridge.onChat((ev) => {
        const normalized = normalizeIncomingChatPayload(ev) || ev;
        if (dedup.shouldProcess("chat", normalized)) {
          captureLiveTikTokPlayerAvatar(
            normalized?.uniqueId || ev?.username,
            normalized?.profilePictureUrl || ev?.avatar,
          );
          params.onChat?.(normalized);
        }
      }),
    );
  }
  if (params.onLike) {
    unsubs.push(
      liveChatBridge.onLike((ev) => {
        if (dedup.shouldProcess("like", ev)) {
          captureLiveTikTokPlayerAvatar(
            ev?.uniqueId || ev?.username,
            ev?.profilePictureUrl || ev?.avatar,
          );
          params.onLike?.(ev);
        }
      }),
    );
  }
  if (params.onGift) {
    unsubs.push(
      liveChatBridge.onGift((ev) => {
        if (dedup.shouldProcess("gift", ev)) {
          captureLiveTikTokPlayerAvatar(
            ev?.uniqueId || ev?.username,
            ev?.profilePictureUrl || ev?.avatar,
          );
          params.onGift?.(ev);
        }
      }),
    );
  }
  if (params.onStatus) {
    unsubs.push(
      liveChatBridge.onStatus((status) => {
        if (!params.gameId || !status.gameId || status.gameId === params.gameId) {
          params.onStatus?.(status);
        }
      }),
    );
  }
  if (params.onPresence) {
    unsubs.push(
      liveChatBridge.onPresence((presence) => {
        if (!params.gameId || !presence.gameId || presence.gameId === params.gameId) {
          params.onPresence?.(presence);
        }
      }),
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

type Listener<T> = (payload: T) => void;

class LiveChatBridge {
  private socket: Socket | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private pollInFlight = false;
  private httpCooldownUntil = 0;
  private httpBackoffMs = 0;
  private lastPollAt = 0;
  private lastSeq = 0;
  private seenSeqs = new Set<number>();

  private statusListeners = new Set<Listener<LiveStatusEvent>>();
  private chatListeners = new Set<Listener<LiveChatCommentEvent>>();
  private likeListeners = new Set<Listener<LiveLikeEvent>>();
  private giftListeners = new Set<Listener<LiveGiftEvent>>();
  private presenceListeners = new Set<Listener<LiveRoomPresenceEvent>>();

  private currentStatus: LiveStatusEvent = { connected: false };
  private currentPresence: LiveRoomPresenceEvent | null = null;
  private initialized = false;
  private sessionId = "isolated_default";
  private customSessionId: string | null = null;
  private activeGameId: string | undefined = undefined;
  private activeUsername = "";
  private activeIsTestMode = false;
  private activeProvider: string | undefined = undefined;
  private explicitlyDisconnected = false;
  private disconnectGeneration = 0;
  private hasConnectedOnce = false;
  private lastKeepaliveAt = 0;
  private lastAutoRecoverAt = 0;

  private isOverlayRoute(): boolean {
    if (typeof window === "undefined") return false;
    const cleanPath = window.location.pathname.toLowerCase().replace(/\/+$/, "");
    const params = new URLSearchParams(window.location.search);
    return (
      cleanPath.endsWith("/overlay") ||
      params.get("overlay") === "1" ||
      params.get("clean") === "1"
    );
  }

  public getSessionId(gameIdOverride?: string): string {
    const targetGameId = gameIdOverride ?? this.activeGameId;
    if (
      this.customSessionId &&
      (!gameIdOverride || gameIdOverride === this.activeGameId)
    ) {
      if (this.sessionId !== this.customSessionId) {
        this.sessionId = this.customSessionId;
        this.syncSocketMembership();
      }
      return this.sessionId;
    }
    const nextId = getLiveConnectionSessionId(targetGameId);
    if (nextId !== this.sessionId) {
      this.sessionId = nextId;
      this.syncSocketMembership();
    }
    return this.sessionId;
  }

  public setActiveGame(gameId?: string): void {
    const clean = gameId ? String(gameId).trim().toLowerCase() : undefined;
    if (clean === this.activeGameId) return;
    this.activeGameId = clean;
    this.customSessionId = null;
    this.activeUsername = "";
    this.activeIsTestMode = false;
    this.explicitlyDisconnected = false;
    this.lastSeq = 0;
    this.seenSeqs.clear();
    this.currentStatus = { connected: false, gameId: clean };
    this.currentPresence = null;
    this.sessionId = getLiveConnectionSessionId(clean);
    this.syncSocketMembership();
  }

  public getStatus(): LiveStatusEvent {
    return { ...this.currentStatus };
  }

  public isAutoConnectEligible(gameId: string): boolean {
    if (this.isOverlayRoute()) return false;
    const clean = String(gameId || "").trim().toLowerCase();
    if (!clean) return false;
    if (this.activeGameId === clean) {
      if (this.explicitlyDisconnected) return false;
      if (this.activeUsername || this.currentStatus.connected) return false;
    }
    return true;
  }

  private hasActiveUiListeners(): boolean {
    return (
      this.statusListeners.size > 0 ||
      this.chatListeners.size > 0 ||
      this.likeListeners.size > 0 ||
      this.giftListeners.size > 0 ||
      this.presenceListeners.size > 0
    );
  }

  private syncSocketMembership(): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit("join-session", {
        sessionId: this.sessionId,
        gameId: this.activeGameId,
      });
    }
  }

  private sendKeepaliveAndRecover(): void {
    if (
      this.explicitlyDisconnected ||
      !this.activeUsername ||
      !this.hasActiveUiListeners()
    ) {
      return;
    }
    touchActiveInteractiveStreamerSession();
    this.lastKeepaliveAt = Date.now();
    if (this.socket && this.socket.connected) {
      this.socket.emit("tiktok-keepalive", {
        sessionId: this.getSessionId(),
        gameId: this.activeGameId,
        username: this.activeUsername,
        isTestMode: this.activeIsTestMode,
        provider: this.activeProvider,
      });
    }
  }

  public init() {
    if (this.initialized || typeof window === "undefined") return;
    if (this.isOverlayRoute()) return;
    this.initialized = true;
    this.sessionId = getLiveConnectionSessionId(this.activeGameId);

    try {
      this.socket = io(window.location.origin, {
        path: "/socket.io",
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1500,
        reconnectionDelayMax: 10000,
        randomizationFactor: 0.4,
        timeout: 15000,
        query: {
          sessionId: this.sessionId,
          ...(this.activeGameId ? { gameId: this.activeGameId } : {}),
        },
      });

      this.socket.on("connect", () => {
        const wasReconnect = this.hasConnectedOnce;
        this.hasConnectedOnce = true;
        this.getSessionId();
        this.syncSocketMembership();
        // Auto-recover active TikTok LIVE stream transparently after any network drop or server restart
        if (wasReconnect && !this.explicitlyDisconnected && this.activeUsername) {
          this.sendKeepaliveAndRecover();
          void this.connectStream(this.activeUsername, this.activeGameId, {
            sessionId: this.getSessionId(),
            isTestMode: this.activeIsTestMode,
            provider: this.activeProvider,
            forceReconnect: false,
          });
        }
      });

      this.socket.on("disconnect", (reason) => {
        if (!this.explicitlyDisconnected && this.activeUsername && reason !== "io client disconnect") {
          this.updateStatus({
            ...this.currentStatus,
            connected: true,
            reconnecting: true,
            username: this.activeUsername,
            gameId: this.activeGameId,
            notice: "Connection dropped — auto-reconnecting…",
          });
        }
      });

      this.socket.on("tiktok-status", (status: LiveStatusEvent) => {
        if (this.activeGameId && status?.gameId && status.gameId !== this.activeGameId) {
          return;
        }
        if (status.connected && status.username) {
          this.activeUsername = status.username;
          this.explicitlyDisconnected = false;
        } else if (status.connected === false) {
          this.activeUsername = "";
          this.explicitlyDisconnected = true;
        }
        this.updateStatus(status);
      });

      this.socket.on("tiktok-disconnected", (payload?: { gameId?: string }) => {
        if (this.activeGameId && payload?.gameId && payload.gameId !== this.activeGameId) {
          return;
        }
        this.activeUsername = "";
        this.activeIsTestMode = false;
        this.explicitlyDisconnected = true;
        this.currentPresence = null;
        this.updateStatus({
          connected: false,
          username: "",
          roomId: "",
          gameId: this.activeGameId,
        });
      });

      this.socket.on("room-presence", (data: LiveRoomPresenceEvent) => {
        if (this.explicitlyDisconnected) return;
        if (this.activeGameId && data?.gameId && data.gameId !== this.activeGameId) return;
        this.updatePresence(data);
      });

      this.socket.on("chat-message", (data: LiveChatCommentEvent) => {
        if (this.explicitlyDisconnected) return;
        const evGameId = (data as any)?.gameId;
        if (this.activeGameId && evGameId && evGameId !== this.activeGameId) return;
        touchActiveInteractiveStreamerSession();
        if (this.shouldProcess(data._seq)) {
          this.chatListeners.forEach((cb) => cb(data));
        }
      });

      this.socket.on("like-event", (data: LiveLikeEvent) => {
        if (this.explicitlyDisconnected) return;
        const evGameId = (data as any)?.gameId;
        if (this.activeGameId && evGameId && evGameId !== this.activeGameId) return;
        if (this.shouldProcess(data._seq)) {
          this.likeListeners.forEach((cb) => cb(data));
        }
      });

      this.socket.on("gift-event", (data: LiveGiftEvent) => {
        if (this.explicitlyDisconnected) return;
        const evGameId = (data as any)?.gameId;
        if (this.activeGameId && evGameId && evGameId !== this.activeGameId) return;
        if (this.shouldProcess(data._seq)) {
          this.giftListeners.forEach((cb) => cb(data));
        }
      });

      // Automatically wake socket & recover stream when network returns or tab comes back into focus
      const handleNetworkOrWake = () => {
        if (this.socket && this.socket.disconnected && !this.socket.active) {
          this.socket.connect();
        }
        if (!this.explicitlyDisconnected && this.activeUsername && this.hasActiveUiListeners()) {
          this.sendKeepaliveAndRecover();
        }
      };
      window.addEventListener("online", handleNetworkOrWake);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) handleNetworkOrWake();
      });
    } catch {
      // Fallback to HTTP polling
    }

    // Only poll HTTP when a stream is actually active; never waste requests when disconnected/idle
    this.pollTimer = setInterval(() => {
      const now = Date.now();
      const socketUp = Boolean(this.socket?.connected);
      const isStreamActive =
        !this.explicitlyDisconnected &&
        Boolean(this.activeUsername || this.currentStatus.connected) &&
        this.hasActiveUiListeners();

      if (this.socket && this.socket.disconnected && !this.socket.active && isStreamActive) {
        this.socket.connect();
      }
      if (isStreamActive && now - this.lastKeepaliveAt >= 45_000) {
        this.sendKeepaliveAndRecover();
      }
      if (!isStreamActive) {
        return;
      }
      const minInterval = socketUp ? 30_000 : 3_000;
      if (now - this.lastPollAt >= minInterval) {
        void this.pollEvents();
      }
    }, 2500);
  }

  private shouldProcess(seq?: number): boolean {
    if (typeof seq !== "number") return true;
    if (this.seenSeqs.has(seq)) return false;
    this.seenSeqs.add(seq);
    if (seq > this.lastSeq) {
      this.lastSeq = seq;
    }
    if (this.seenSeqs.size > 400) {
      const oldest = Array.from(this.seenSeqs).slice(0, 150);
      oldest.forEach((s) => this.seenSeqs.delete(s));
    }
    return true;
  }

  private updateStatus(status: LiveStatusEvent) {
    this.currentStatus = status;
    this.statusListeners.forEach((cb) => cb(status));
  }

  private updatePresence(presence: LiveRoomPresenceEvent) {
    this.currentPresence = presence;
    this.presenceListeners.forEach((cb) => cb(presence));
  }

  private async pollEvents() {
    const now = Date.now();
    if (this.pollInFlight || now < this.httpCooldownUntil || this.explicitlyDisconnected) return;
    if (typeof document !== "undefined" && document.hidden && !this.currentStatus.connected) {
      return;
    }
    const pollGen = this.disconnectGeneration;
    this.pollInFlight = true;
    this.lastPollAt = now;
    try {
      const sid = encodeURIComponent(this.getSessionId(this.activeGameId));
      const gidParam = this.activeGameId
        ? `&gameId=${encodeURIComponent(this.activeGameId)}`
        : "";
      const res = await fetch(
        `/api/tiktok/events?sessionId=${sid}${gidParam}&since=${this.lastSeq}`,
      );
      if (pollGen !== this.disconnectGeneration || this.explicitlyDisconnected) {
        return;
      }
      if (!res.ok) {
        if (
          res.status === 401 ||
          res.status === 403 ||
          res.status === 426 ||
          res.status === 429 ||
          res.status >= 500
        ) {
          this.httpBackoffMs =
            this.httpBackoffMs > 0 ? Math.min(120000, this.httpBackoffMs * 2) : 20000;
          this.httpCooldownUntil = Date.now() + this.httpBackoffMs;
        }
        return;
      }
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        this.httpBackoffMs =
          this.httpBackoffMs > 0 ? Math.min(120000, this.httpBackoffMs * 2) : 20000;
        this.httpCooldownUntil = Date.now() + this.httpBackoffMs;
        return;
      }
      this.httpBackoffMs = 0;
      this.httpCooldownUntil = 0;
      const data = await res.json();
      if (pollGen !== this.disconnectGeneration || this.explicitlyDisconnected) {
        return;
      }

      if (typeof data.connected === "boolean") {
        if (
          data.connected &&
          (data.connected !== this.currentStatus.connected ||
            data.username !== this.currentStatus.username ||
            data.directConnected !== this.currentStatus.directConnected ||
            data.rateLimited !== this.currentStatus.rateLimited ||
            data.notice !== this.currentStatus.notice)
        ) {
          this.updateStatus({
            connected: data.connected,
            reconnecting: Boolean(data.reconnecting),
            directConnected: Boolean(data.directConnected),
            connectionMode: data.connectionMode,
            viewerCount: typeof data.viewerCount === "number" ? data.viewerCount : undefined,
            anonymousCount: typeof data.anonymousCount === "number" ? data.anonymousCount : undefined,
            rateLimited: Boolean(data.rateLimited),
            rateLimitResetAt: data.rateLimitResetAt,
            notice: data.notice,
            username: data.username,
            roomId: data.roomId,
            gameId: this.activeGameId,
          });
        } else if (!data.connected && this.currentStatus.connected) {
          if (!this.explicitlyDisconnected && this.activeUsername && !data.error) {
            // Session disappeared on server (e.g. container recycle or cold restart) — auto-recover transparently
            const nowMs = Date.now();
            if (nowMs - this.lastAutoRecoverAt >= 12_000) {
              this.lastAutoRecoverAt = nowMs;
              this.updateStatus({
                ...this.currentStatus,
                connected: true,
                reconnecting: true,
                username: this.activeUsername,
                gameId: this.activeGameId,
                notice: "Stream session refreshed — auto-reconnecting…",
              });
              void this.connectStream(this.activeUsername, this.activeGameId, {
                sessionId: this.getSessionId(this.activeGameId),
                isTestMode: this.activeIsTestMode,
                provider: this.activeProvider,
                forceReconnect: false,
              });
            }
          } else {
            this.activeUsername = "";
            this.explicitlyDisconnected = true;
            this.updateStatus({
              connected: false,
              username: "",
              roomId: "",
              gameId: this.activeGameId,
            });
          }
        }
      }

      if (data.roomPresence && typeof data.roomPresence === "object") {
        this.updatePresence({
          ...data.roomPresence,
          gameId: this.activeGameId,
        });
      }

      if (Array.isArray(data.events)) {
        for (const item of data.events) {
          const itemSeq =
            typeof item.seq === "number"
              ? item.seq
              : typeof item.payload?._seq === "number"
                ? item.payload._seq
                : undefined;
          if (!this.shouldProcess(itemSeq)) continue;
          if (item.type === "chat-message") {
            touchActiveInteractiveStreamerSession();
            this.chatListeners.forEach((cb) =>
              cb(item.payload as LiveChatCommentEvent),
            );
          } else if (item.type === "like-event") {
            this.likeListeners.forEach((cb) =>
              cb(item.payload as LiveLikeEvent),
            );
          } else if (item.type === "gift-event") {
            this.giftListeners.forEach((cb) =>
              cb(item.payload as LiveGiftEvent),
            );
          }
        }
      }
    } catch {
      // Ignore network polling errors
    } finally {
      this.pollInFlight = false;
    }
  }

  public async connectStream(
    username: string,
    gameId?: string,
    extraOptions?: {
      sessionId?: string;
      isTestMode?: boolean;
      provider?: string;
      forceReconnect?: boolean;
    },
  ): Promise<LiveStatusEvent> {
    this.init();
    if (gameId) {
      this.setActiveGame(gameId);
    }
    const clean = username.trim().replace(/^@+/, "");
    if (!clean) {
      const errStatus = { connected: false, error: "Enter a TikTok @username" };
      this.updateStatus(errStatus);
      return errStatus;
    }

    this.explicitlyDisconnected = false;
    this.activeUsername = clean;
    this.activeIsTestMode = Boolean(extraOptions?.isTestMode);
    this.activeProvider = extraOptions?.provider;
    this.lastKeepaliveAt = Date.now();

    const targetGameId = gameId || this.activeGameId;
    const sessionId = extraOptions?.sessionId || this.getSessionId(targetGameId);
    this.customSessionId = extraOptions?.sessionId || null;
    this.sessionId = sessionId;
    const connectGen = this.disconnectGeneration;

    if (this.socket && this.socket.disconnected && !this.socket.active) {
      this.socket.connect();
    }
    if (this.socket && this.socket.connected) {
      this.socket.emit("join-session", {
        sessionId,
        gameId: targetGameId,
      });
    }

    try {
      const res = await fetch("/api/tiktok/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: clean,
          sessionId,
          gameId: targetGameId,
          isTestMode: Boolean(extraOptions?.isTestMode),
          provider: extraOptions?.provider,
          forceReconnect: Boolean(extraOptions?.forceReconnect),
        }),
      });
      if (connectGen !== this.disconnectGeneration || this.explicitlyDisconnected) {
        return { connected: false, gameId: targetGameId };
      }
      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("application/json")) {
        const data = (await res.json()) as LiveStatusEvent;
        if (connectGen !== this.disconnectGeneration || this.explicitlyDisconnected) {
          return { connected: false, gameId: targetGameId };
        }
        this.updateStatus(data);
        if (data.roomPresence && typeof data.roomPresence === "object") {
          this.updatePresence({
            ...data.roomPresence,
            gameId: targetGameId,
          });
        }
        return data;
      }
    } catch {
      // Fallback to socket or local relay status
    }

    if (connectGen !== this.disconnectGeneration || this.explicitlyDisconnected) {
      return { connected: false, gameId: targetGameId };
    }

    const fallbackStatus: LiveStatusEvent = {
      connected: true,
      username: clean,
      roomId: `LIVE_${clean}`,
      gameId: targetGameId,
    };
    this.updateStatus(fallbackStatus);
    return fallbackStatus;
  }

  public async disconnectStream(gameId?: string, explicitSessionId?: string): Promise<void> {
    this.init();
    const targetGameId = gameId || this.activeGameId;
    this.disconnectGeneration += 1;
    this.explicitlyDisconnected = true;
    this.activeUsername = "";
    this.activeIsTestMode = false;
    this.currentPresence = null;
    this.updateStatus({
      connected: false,
      username: "",
      roomId: "",
      gameId: targetGameId,
    });
    const sessionId = explicitSessionId || this.getSessionId(targetGameId);
    this.customSessionId = null;
    this.sessionId = sessionId;
    try {
      const res = await fetch("/api/tiktok/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ sessionId, gameId: targetGameId }),
      });
      if (!res.ok) {
        this.socket?.emit("disconnect-tiktok", {
          sessionId,
          gameId: targetGameId,
        });
      }
    } catch {
      this.socket?.emit("disconnect-tiktok", {
        sessionId,
        gameId: targetGameId,
      });
    }
  }

  public async reconnectNow(gameId?: string): Promise<LiveStatusEvent | null> {
    if (!this.activeUsername) return null;
    if (this.socket && this.socket.disconnected) {
      this.socket.connect();
    }
    return this.connectStream(this.activeUsername, gameId || this.activeGameId, {
      sessionId: this.getSessionId(),
      isTestMode: this.activeIsTestMode,
      provider: this.activeProvider,
      forceReconnect: true,
    });
  }

  public onStatus(cb: Listener<LiveStatusEvent>): () => void {
    this.init();
    this.statusListeners.add(cb);
    cb(this.currentStatus);
    return () => this.statusListeners.delete(cb);
  }

  public onChat(cb: Listener<LiveChatCommentEvent>): () => void {
    this.init();
    this.chatListeners.add(cb);
    return () => this.chatListeners.delete(cb);
  }

  public onLike(cb: Listener<LiveLikeEvent>): () => void {
    this.init();
    this.likeListeners.add(cb);
    return () => this.likeListeners.delete(cb);
  }

  public onGift(cb: Listener<LiveGiftEvent>): () => void {
    this.init();
    this.giftListeners.add(cb);
    return () => this.giftListeners.delete(cb);
  }

  public onPresence(cb: Listener<LiveRoomPresenceEvent>): () => void {
    this.init();
    this.presenceListeners.add(cb);
    if (this.currentPresence) {
      cb(this.currentPresence);
    }
    return () => this.presenceListeners.delete(cb);
  }

  public emitSimulatedChat(username: string, comment: string) {
    const clean = username.trim().replace(/^@/, "") || "viewer";
    const event: LiveChatCommentEvent = {
      id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: clean.toLowerCase(),
      uniqueId: clean.toLowerCase(),
      username: clean,
      nickname: clean,
      comment,
      avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(clean)}`,
      profilePictureUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(clean)}`,
      timestamp: Date.now(),
    };
    this.chatListeners.forEach((cb) => cb(event));
  }
}

export const liveChatBridge = new LiveChatBridge();

/**
 * Waits for the page to finish loading plus a brief post-mount settle window
 * so game listeners and sockets are mounted, then automatically connects the
 * interactive game to the logged-in streamer's TikTok LIVE stream.
 */
export function scheduleAutoConnectForStreamer(
  gameId: string,
  rawUsername: string,
  options?: {
    delayMs?: number;
    onConnect?: (cleanUsername: string) => void | Promise<void>;
  },
): () => void {
  if (typeof window === "undefined") return () => {};
  const cleanUsername = String(rawUsername || "")
    .trim()
    .replace(/^@+/, "");
  const cleanGameId = String(gameId || "")
    .trim()
    .toLowerCase();
  if (!cleanUsername || !cleanGameId) return () => {};

  const delayMs = options?.delayMs ?? 600;
  let cancelled = false;
  let timerId: number | null = null;
  let rafId = 0;

  const triggerConnect = () => {
    if (cancelled) return;
    rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (options?.onConnect) {
          void options.onConnect(cleanUsername);
          return;
        }
        if (!liveChatBridge.isAutoConnectEligible(cleanGameId)) {
          return;
        }
        const sessionId = getLiveConnectionSessionId(cleanGameId);
        void liveChatBridge.connectStream(cleanUsername, cleanGameId, {
          sessionId,
          isTestMode: false,
          forceReconnect: false,
        });
      }, delayMs);
    });
  };

  if (document.readyState === "complete") {
    triggerConnect();
  } else {
    window.addEventListener("load", triggerConnect, { once: true });
  }

  return () => {
    cancelled = true;
    window.removeEventListener("load", triggerConnect);
    if (rafId) window.cancelAnimationFrame(rafId);
    if (timerId !== null) window.clearTimeout(timerId);
  };
}
