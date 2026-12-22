import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowDown,
  Clock,
  Crown,
  EyeOff,
  Gift,
  Heart,
  MessageSquare,
  Pause,
  Pin,
  PinOff,
  Play,
  Plug,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Unplug,
  Users,
  X,
} from "lucide-react";
import {
  attachResilientChatListeners,
  createEventDeduplicator,
  liveChatBridge,
  type LiveGiftEvent,
  type LiveLikeEvent,
  type LiveRoomMember,
  type LiveRoomPresenceEvent,
  type LiveStatusEvent,
} from "@/lib/live-chat-bridge";

const CHAT_VIEWER_GAME_ID = "chat-viewer";
const MAX_FEED_ITEMS = 600;
const PREFS_STORAGE_KEY = "mp_tiktok_chat_viewer_prefs_v1";

type FeedFilter = "all" | "chat" | "gift" | "like" | "members";
type MemberScope = "all" | "private";
type TextScale = "sm" | "md" | "lg";

interface FeedItemBase {
  id: string;
  uniqueId: string;
  nickname: string;
  avatar: string;
  timestamp: number;
}

interface ChatFeedItem extends FeedItemBase {
  kind: "chat";
  comment: string;
}

interface GiftFeedItem extends FeedItemBase {
  kind: "gift";
  giftId: number;
  giftName: string;
  repeatCount: number;
  diamondCount: number;
  repeatEnd?: boolean;
}

interface LikeFeedItem extends FeedItemBase {
  kind: "like";
  likeCount: number;
  totalLikeCount: number;
}

type FeedItem = ChatFeedItem | GiftFeedItem | LikeFeedItem;

interface ViewerPrefs {
  lastUsername: string;
  textScale: TextScale;
  showTimestamps: boolean;
  includeLikesInAll: boolean;
}

const DEFAULT_PREFS: ViewerPrefs = {
  lastUsername: "",
  textScale: "md",
  showTimestamps: true,
  includeLikesInAll: true,
};

const AUTHOR_COLOR_CLASSES = [
  "text-sky-400",
  "text-emerald-400",
  "text-amber-400",
  "text-pink-400",
  "text-violet-400",
  "text-orange-400",
  "text-teal-400",
  "text-blue-400",
  "text-fuchsia-400",
  "text-lime-400",
];

function getAuthorColorClass(seed: string): string {
  const clean = seed.toLowerCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) | 0;
  }
  return AUTHOR_COLOR_CLASSES[Math.abs(hash) % AUTHOR_COLOR_CLASSES.length];
}

function loadPrefs(): ViewerPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ViewerPrefs>;
    return {
      lastUsername: typeof parsed.lastUsername === "string" ? parsed.lastUsername : "",
      textScale:
        parsed.textScale === "sm" || parsed.textScale === "md" || parsed.textScale === "lg"
          ? parsed.textScale
          : "md",
      showTimestamps:
        typeof parsed.showTimestamps === "boolean" ? parsed.showTimestamps : true,
      includeLikesInAll:
        typeof parsed.includeLikesInAll === "boolean" ? parsed.includeLikesInAll : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: ViewerPrefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function getInitials(name: string): string {
  const clean = name.replace(/^@+/, "").trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function UserAvatar({
  src,
  name,
  sizeClass,
}: {
  src: string;
  name: string;
  sizeClass: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-full bg-white/[0.08] border border-white/[0.1] flex items-center justify-center text-[11px] font-semibold text-slate-300 select-none`}
        aria-hidden="true"
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-full object-cover bg-white/[0.06] border border-white/[0.1]`}
    />
  );
}

export default function ChatPage() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const urlUserParam = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return (params.get("user") || params.get("username") || params.get("u") || "")
      .trim()
      .replace(/^@+/, "");
  }, []);

  const [usernameInput, setUsernameInput] = useState<string>(
    urlUserParam || initialPrefs.lastUsername,
  );
  const [status, setStatus] = useState<LiveStatusEvent>({ connected: false });
  const [isConnecting, setIsConnecting] = useState(false);
  const [dismissedBanner, setDismissedBanner] = useState<string | null>(null);

  const [items, setItems] = useState<FeedItem[]>([]);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [memberScope, setMemberScope] = useState<MemberScope>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [textScale, setTextScale] = useState<TextScale>(initialPrefs.textScale);
  const [showTimestamps, setShowTimestamps] = useState<boolean>(initialPrefs.showTimestamps);
  const [includeLikesInAll, setIncludeLikesInAll] = useState<boolean>(
    initialPrefs.includeLikesInAll,
  );

  const [pinnedItem, setPinnedItem] = useState<ChatFeedItem | null>(null);
  const [scrollPaused, setScrollPaused] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const [counts, setCounts] = useState({ chat: 0, gift: 0, like: 0, diamonds: 0 });
  const [presence, setPresence] = useState<LiveRoomPresenceEvent | null>(null);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef(true);
  const scrollPausedRef = useRef(false);
  const autoConnectedUrlUserRef = useRef(false);

  useEffect(() => {
    isAtBottomRef.current = isAtBottom;
  }, [isAtBottom]);

  useEffect(() => {
    scrollPausedRef.current = scrollPaused;
  }, [scrollPaused]);

  useEffect(() => {
    savePrefs({
      lastUsername: usernameInput.trim().replace(/^@+/, ""),
      textScale,
      showTimestamps,
      includeLikesInAll,
    });
  }, [usernameInput, textScale, showTimestamps, includeLikesInAll]);

  const appendFeedItem = useCallback((nextItem: FeedItem) => {
    setItems((prev) => {
      // Coalesce consecutive like bursts from the same viewer within 3 seconds
      if (nextItem.kind === "like" && prev.length > 0) {
        const last = prev[prev.length - 1];
        if (
          last.kind === "like" &&
          last.uniqueId.toLowerCase() === nextItem.uniqueId.toLowerCase() &&
          nextItem.timestamp - last.timestamp < 3500
        ) {
          const updated: LikeFeedItem = {
            ...last,
            id: nextItem.id,
            likeCount: last.likeCount + nextItem.likeCount,
            totalLikeCount: nextItem.totalLikeCount || last.totalLikeCount,
            timestamp: nextItem.timestamp,
          };
          return [...prev.slice(0, -1), updated];
        }
      }

      // Coalesce active gift streak combos from the same viewer + gift within 4 seconds
      if (nextItem.kind === "gift" && prev.length > 0) {
        for (let i = prev.length - 1; i >= Math.max(0, prev.length - 6); i -= 1) {
          const candidate = prev[i];
          if (
            candidate.kind === "gift" &&
            !candidate.repeatEnd &&
            candidate.uniqueId.toLowerCase() === nextItem.uniqueId.toLowerCase() &&
            candidate.giftId === nextItem.giftId &&
            nextItem.timestamp - candidate.timestamp < 4500 &&
            nextItem.repeatCount >= candidate.repeatCount
          ) {
            const updated: GiftFeedItem = {
              ...candidate,
              repeatCount: nextItem.repeatCount,
              diamondCount: nextItem.diamondCount,
              repeatEnd: nextItem.repeatEnd,
              timestamp: nextItem.timestamp,
            };
            const copy = prev.slice();
            copy[i] = updated;
            return copy;
          }
        }
      }

      const next = prev.length >= MAX_FEED_ITEMS ? [...prev.slice(-(MAX_FEED_ITEMS - 1)), nextItem] : [...prev, nextItem];
      return next;
    });

    if (!isAtBottomRef.current || scrollPausedRef.current) {
      setUnreadCount((c) => c + 1);
    }
  }, []);

  // Wire up liveChatBridge listeners for the dedicated chat-viewer session
  useEffect(() => {
    liveChatBridge.setActiveGame(CHAT_VIEWER_GAME_ID);
    const dedup = createEventDeduplicator();

    const detach = attachResilientChatListeners({
      gameId: CHAT_VIEWER_GAME_ID,
      deduplicator: dedup,
      onStatus: (nextStatus) => {
        setStatus(nextStatus);
        if (nextStatus.connected || nextStatus.error) {
          setIsConnecting(false);
        }
        if (!nextStatus.connected) {
          setPresence(null);
        } else if (nextStatus.roomPresence) {
          setPresence(nextStatus.roomPresence);
        }
        setDismissedBanner(null);
      },
      onPresence: (nextPresence) => {
        setPresence(nextPresence);
      },
      onChat: (ev) => {
        const comment = String(ev?.comment || "").trim();
        if (!comment) return;
        const uniqueId = String(ev?.uniqueId || ev?.username || "viewer")
          .trim()
          .replace(/^@+/, "");
        const nickname = String(ev?.nickname || uniqueId || "Viewer").trim();
        const avatar = String(ev?.profilePictureUrl || ev?.avatar || "").trim();
        const timestamp = Number(ev?.timestamp) || Date.now();
        const id = String(
          ev?.id || `chat-${timestamp}-${Math.random().toString(36).slice(2, 7)}`,
        );

        setCounts((c) => ({ ...c, chat: c.chat + 1 }));
        appendFeedItem({
          kind: "chat",
          id,
          uniqueId,
          nickname,
          avatar,
          comment,
          timestamp,
        });
      },
      onGift: (ev: LiveGiftEvent) => {
        const uniqueId = String(ev?.uniqueId || ev?.username || "viewer")
          .trim()
          .replace(/^@+/, "");
        const nickname = String(ev?.nickname || uniqueId || "Viewer").trim();
        const avatar = String(ev?.profilePictureUrl || ev?.avatar || "").trim();
        const repeatCount = Math.max(1, Number(ev?.repeatCount) || 1);
        const diamondUnit = Math.max(0, Number(ev?.diamondCount) || 0);
        const timestamp = Date.now();
        const id = `gift-${timestamp}-${ev?.giftId || 0}-${Math.random().toString(36).slice(2, 6)}`;

        if (ev?.repeatEnd !== false) {
          setCounts((c) => ({
            ...c,
            gift: c.gift + 1,
            diamonds: c.diamonds + diamondUnit * repeatCount,
          }));
        }

        appendFeedItem({
          kind: "gift",
          id,
          uniqueId,
          nickname,
          avatar,
          giftId: Number(ev?.giftId) || 0,
          giftName: String(ev?.giftName || "Gift").trim(),
          repeatCount,
          diamondCount: diamondUnit,
          repeatEnd: ev?.repeatEnd,
          timestamp,
        });
      },
      onLike: (ev: LiveLikeEvent) => {
        const uniqueId = String(ev?.uniqueId || ev?.username || "viewer")
          .trim()
          .replace(/^@+/, "");
        const nickname = String(ev?.nickname || uniqueId || "Viewer").trim();
        const avatar = String(ev?.profilePictureUrl || ev?.avatar || "").trim();
        const likeCount = Math.max(1, Number(ev?.likeCount) || 1);
        const totalLikeCount = Math.max(0, Number(ev?.totalLikeCount) || 0);
        const timestamp = Date.now();
        const id = `like-${timestamp}-${Math.random().toString(36).slice(2, 6)}`;

        setCounts((c) => ({ ...c, like: c.like + likeCount }));
        appendFeedItem({
          kind: "like",
          id,
          uniqueId,
          nickname,
          avatar,
          likeCount,
          totalLikeCount,
          timestamp,
        });
      },
    });

    return () => {
      detach();
    };
  }, [appendFeedItem]);

  const handleConnect = useCallback(
    async (rawHandle?: string, forceReconnect = false) => {
      const clean = (rawHandle ?? usernameInput).trim().replace(/^@+/, "");
      if (!clean) return;
      setUsernameInput(clean);
      setIsConnecting(true);
      setDismissedBanner(null);
      try {
        const res = await liveChatBridge.connectStream(clean, CHAT_VIEWER_GAME_ID, {
          isTestMode: false,
          forceReconnect,
        });
        setStatus(res);
        if (res.roomPresence) {
          setPresence(res.roomPresence);
        }
      } finally {
        setIsConnecting(false);
      }
    },
    [usernameInput],
  );

  const handleDisconnect = useCallback(async () => {
    setIsConnecting(false);
    setPresence(null);
    await liveChatBridge.disconnectStream(CHAT_VIEWER_GAME_ID);
  }, []);

  // Auto-connect if `?user=handle` was provided in the URL (unless `?autoconnect=0`)
  useEffect(() => {
    if (!urlUserParam || autoConnectedUrlUserRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("autoconnect") === "0") return;
    autoConnectedUrlUserRef.current = true;
    void handleConnect(urlUserParam, false);
  }, [urlUserParam, handleConnect]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleConnect(usernameInput, Boolean(status.connected));
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "chat" && item.kind !== "chat") return false;
      if (filter === "gift" && item.kind !== "gift") return false;
      if (filter === "like" && item.kind !== "like") return false;
      if (filter === "all" && !includeLikesInAll && item.kind === "like") return false;

      if (!q) return true;
      if (item.uniqueId.toLowerCase().includes(q) || item.nickname.toLowerCase().includes(q)) {
        return true;
      }
      if (item.kind === "chat") return item.comment.toLowerCase().includes(q);
      if (item.kind === "gift") return item.giftName.toLowerCase().includes(q);
      return "like".includes(q);
    });
  }, [items, filter, includeLikesInAll, searchQuery]);

  const liveViewerCount = useMemo(() => {
    if (!status.connected) return 0;
    if (presence && typeof presence.viewerCount === "number") {
      return presence.viewerCount;
    }
    return typeof status.viewerCount === "number" ? status.viewerCount : 0;
  }, [status.connected, status.viewerCount, presence]);

  const liveAnonymousCount = useMemo(() => {
    if (!status.connected) return 0;
    if (presence && typeof presence.anonymousCount === "number") {
      return presence.anonymousCount;
    }
    return typeof status.anonymousCount === "number" ? status.anonymousCount : 0;
  }, [status.connected, status.anonymousCount, presence]);

  const roomMembers = useMemo<LiveRoomMember[]>(() => {
    return presence?.members ?? [];
  }, [presence]);

  const identifiedPrivateCount = useMemo(
    () => roomMembers.filter((m) => m.isPrivate).length,
    [roomMembers],
  );

  const totalPrivateCount = identifiedPrivateCount + liveAnonymousCount;

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roomMembers.filter((m) => {
      if (memberScope === "private" && !m.isPrivate) return false;
      if (!q) return true;
      if (m.uniqueId.toLowerCase().includes(q) || m.nickname.toLowerCase().includes(q)) {
        return true;
      }
      if (m.isPrivate && ("private".includes(q) || "hidden".includes(q))) return true;
      if (m.isModerator && ("mod".includes(q) || "moderator".includes(q))) return true;
      if (m.isSubscriber && ("sub".includes(q) || "subscriber".includes(q))) return true;
      return false;
    });
  }, [roomMembers, memberScope, searchQuery]);

  const visibleAnonymousEntries = useMemo(() => {
    if (liveAnonymousCount <= 0) return [];
    const q = searchQuery.trim().toLowerCase();
    if (
      q &&
      !"private viewer".includes(q) &&
      !"hidden".includes(q) &&
      !"anonymous".includes(q)
    ) {
      return [];
    }
    const capped = Math.min(liveAnonymousCount, 100);
    return Array.from({ length: capped }, (_, idx) => idx + 1);
  }, [liveAnonymousCount, searchQuery]);

  const latestFilteredKey =
    filteredItems.length > 0
      ? `${filteredItems[filteredItems.length - 1].id}:${filteredItems[filteredItems.length - 1].timestamp}`
      : "";

  // Reliable container-level autoscroll that continues working even at MAX_FEED_ITEMS cap
  useEffect(() => {
    if (filter === "members" || !isAtBottom || scrollPaused) return;
    const el = feedRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [latestFilteredKey, filter, isAtBottom, scrollPaused, textScale]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 48;
    if (nearBottom !== isAtBottom) {
      setIsAtBottom(nearBottom);
      if (nearBottom && !scrollPaused) {
        setUnreadCount(0);
      }
    }
  };

  const jumpToLatest = () => {
    setScrollPaused(false);
    setIsAtBottom(true);
    setUnreadCount(0);
    const el = feedRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  };

  const handleClearFeed = () => {
    setItems([]);
    setPinnedItem(null);
    setUnreadCount(0);
    setCounts({ chat: 0, gift: 0, like: 0, diamonds: 0 });
  };

  const isDirectLive = Boolean(
    status.connected && status.directConnected !== false && !status.reconnecting,
  );
  const isRelayMode = Boolean(
    status.connected && status.directConnected === false && !status.reconnecting,
  );
  const isReconnecting = Boolean(status.reconnecting);
  const activeChannel = (status.username || "").replace(/^@+/, "");

  const bannerMessage = status.error || status.notice || null;
  const showBanner = Boolean(bannerMessage && bannerMessage !== dismissedBanner);
  const isErrorBanner = Boolean(status.error);

  const textClasses =
    textScale === "sm"
      ? {
          row: "py-2 px-4 gap-2.5",
          avatar: "w-7 h-7",
          name: "text-[13px]",
          body: "text-[13px] leading-snug",
          meta: "text-[11px]",
        }
      : textScale === "lg"
        ? {
            row: "py-3.5 px-5 gap-3.5",
            avatar: "w-10 h-10",
            name: "text-[15px]",
            body: "text-[17px] leading-relaxed",
            meta: "text-xs",
          }
        : {
            row: "py-2.5 px-4 gap-3",
            avatar: "w-8 h-8",
            name: "text-[14px]",
            body: "text-[15px] leading-normal",
            meta: "text-[11px]",
          };

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#0B0E14] text-slate-100 font-['Plus_Jakarta_Sans',system-ui,sans-serif] selection:bg-cyan-500/30 selection:text-cyan-100">
      {/* Top Broadcast Control Bar */}
      <header className="shrink-0 bg-[#111620] border-b border-white/[0.08] px-4 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Live Connection Readout */}
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap font-['Outfit','Plus_Jakarta_Sans',sans-serif]">
              TikTok Live Chat
            </h1>
            <span className="h-4 w-px bg-white/[0.12] shrink-0" aria-hidden="true" />
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isDirectLive
                    ? "bg-emerald-500"
                    : isConnecting || isReconnecting || isRelayMode
                      ? "bg-amber-400"
                      : "bg-slate-600"
                }`}
                aria-hidden="true"
              />
              <span className="font-medium text-slate-300 truncate">
                {isConnecting
                  ? "Connecting…"
                  : isReconnecting
                    ? `Reconnecting${activeChannel ? ` · @${activeChannel}` : "…"}`
                    : isDirectLive
                      ? `Live · @${activeChannel || usernameInput}`
                      : isRelayMode
                        ? `Retrying · @${activeChannel || usernameInput}`
                        : "Offline"}
              </span>
            </div>

            {status.connected && (
              <>
                <span className="h-4 w-px bg-white/[0.12] shrink-0 hidden sm:inline-block" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setFilter("members")}
                  title="View real-time chat members"
                  className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-200 hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-mono tabular-nums font-semibold">
                    {liveViewerCount.toLocaleString()}
                  </span>
                  <span className="text-slate-400 hidden sm:inline">in chat</span>
                  {totalPrivateCount > 0 && (
                    <span className="hidden md:inline-flex items-center gap-1 text-slate-400 font-mono tabular-nums text-xs">
                      <span>·</span>
                      <EyeOff className="w-3 h-3 text-amber-400/90" />
                      <span>{totalPrivateCount.toLocaleString()} private</span>
                    </span>
                  )}
                </button>
              </>
            )}
          </div>

          {/* Connect / Disconnect Form */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 w-full sm:w-auto sm:min-w-[340px] md:min-w-[400px]"
          >
            <div className="relative flex-1 min-w-0">
              <span
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-sm select-none"
                aria-hidden="true"
              >
                @
              </span>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value.replace(/^@+/, ""))}
                placeholder="tiktok_username"
                aria-label="TikTok username"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full h-9 pl-7 pr-3 rounded-lg bg-[#0B0E14] border border-white/[0.12] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/70 focus:ring-1 focus:ring-cyan-400/40 transition-colors"
              />
            </div>

            {!status.connected ? (
              <button
                type="submit"
                disabled={isConnecting || !usernameInput.trim()}
                className="h-9 px-3.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 disabled:hover:bg-cyan-500 text-slate-950 font-semibold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Plug className="w-4 h-4" />
                <span>{isConnecting ? "Connecting" : "Connect"}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  disabled={isConnecting || !usernameInput.trim()}
                  title="Reconnect stream"
                  className="h-9 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 font-medium text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isConnecting ? "animate-spin" : ""}`} />
                  <span className="hidden sm:inline">Reconnect</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDisconnect()}
                  className="h-9 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </header>

      {/* Filter, Search & Display Controls Strip */}
      <div className="shrink-0 bg-[#0E131C] border-b border-white/[0.07] px-4 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Segmented Filter Tabs */}
          <nav
            aria-label="Feed filters"
            className="flex items-center gap-1 bg-[#090C11] p-0.5 rounded-lg border border-white/[0.07] overflow-x-auto max-w-full"
          >
            {(
              [
                { id: "all", label: "All", count: items.length },
                { id: "chat", label: "Chat", count: counts.chat },
                { id: "gift", label: "Gifts", count: counts.gift },
                { id: "like", label: "Likes", count: counts.like },
                {
                  id: "members",
                  label: "Members",
                  count: status.connected
                    ? Math.max(liveViewerCount, roomMembers.length + liveAnonymousCount)
                    : roomMembers.length,
                },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-white/[0.11] text-white"
                      : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    {tab.count.toLocaleString()}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Search + Display Toggles */}
          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end min-w-0">
            <div className="relative flex-1 sm:w-52 sm:flex-initial min-w-[140px]">
              <Search
                className="pointer-events-none w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={filter === "members" ? "Search members…" : "Search user or text…"}
                aria-label={filter === "members" ? "Filter members" : "Filter messages"}
                className="w-full h-8 pl-8 pr-7 rounded-md bg-[#090C11] border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {filter === "all" && (
              <button
                type="button"
                onClick={() => setIncludeLikesInAll((v) => !v)}
                title={includeLikesInAll ? "Hide likes from All feed" : "Show likes in All feed"}
                className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  includeLikesInAll
                    ? "bg-white/[0.07] border-white/[0.12] text-slate-200"
                    : "bg-transparent border-white/[0.07] text-slate-500 hover:text-slate-300"
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Likes</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTimestamps((v) => !v)}
              title="Toggle timestamps"
              className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                showTimestamps
                  ? "bg-white/[0.07] border-white/[0.12] text-slate-200"
                  : "bg-transparent border-white/[0.07] text-slate-500 hover:text-slate-300"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Time</span>
            </button>

            {/* Font size selector */}
            <div
              className="flex items-center bg-[#090C11] border border-white/[0.08] rounded-md p-0.5"
              role="group"
              aria-label="Message text size"
            >
              {(["sm", "md", "lg"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setTextScale(size)}
                  className={`h-6 w-6 rounded text-[11px] font-semibold uppercase cursor-pointer transition-colors ${
                    textScale === size
                      ? "bg-white/[0.12] text-white"
                      : "text-slate-500 hover:text-slate-200"
                  }`}
                >
                  {size[0]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (scrollPaused) {
                  jumpToLatest();
                } else {
                  setScrollPaused(true);
                }
              }}
              title={scrollPaused ? "Resume auto-scroll" : "Pause auto-scroll"}
              className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                scrollPaused
                  ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                  : "bg-transparent border-white/[0.08] text-slate-300 hover:bg-white/[0.05]"
              }`}
            >
              {scrollPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{scrollPaused ? "Paused" : "Auto-scroll"}</span>
            </button>

            <button
              type="button"
              onClick={handleClearFeed}
              disabled={items.length === 0 && !pinnedItem}
              title="Clear chat feed"
              className="h-8 px-2.5 rounded-md border border-white/[0.08] text-xs font-medium text-slate-400 hover:text-rose-300 hover:border-rose-500/30 disabled:opacity-35 disabled:hover:text-slate-400 disabled:hover:border-white/[0.08] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Clear</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Connection Error / Notice Banner */}
      {showBanner && bannerMessage && (
        <div
          role={isErrorBanner ? "alert" : "status"}
          className={`shrink-0 border-b px-4 py-2 text-xs sm:text-sm ${
            isErrorBanner
              ? "bg-rose-950/50 border-rose-500/25 text-rose-200"
              : "bg-amber-950/40 border-amber-500/25 text-amber-200"
          }`}
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <p className="min-w-0 break-words">{bannerMessage}</p>
            <button
              type="button"
              onClick={() => setDismissedBanner(bannerMessage)}
              aria-label="Dismiss notice"
              className="text-current/70 hover:text-current shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Pinned Message Spotlight (Only visible when user pins a message) */}
      {pinnedItem && (
        <div className="shrink-0 bg-[#141C2B] border-b border-cyan-400/30 px-4 py-3">
          <div className="max-w-6xl mx-auto flex items-start gap-3">
            <UserAvatar src={pinnedItem.avatar} name={pinnedItem.nickname} sizeClass="w-10 h-10" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-xs mb-0.5">
                <Pin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span
                  className={`font-semibold truncate ${getAuthorColorClass(pinnedItem.uniqueId)}`}
                >
                  {pinnedItem.nickname}
                </span>
                {pinnedItem.nickname.toLowerCase() !== pinnedItem.uniqueId.toLowerCase() && (
                  <span className="text-slate-400 font-mono text-[11px] truncate">
                    @{pinnedItem.uniqueId}
                  </span>
                )}
                <span className="text-slate-500 font-mono tabular-nums text-[11px]">
                  {formatTime(pinnedItem.timestamp)}
                </span>
              </div>
              <p className="text-base sm:text-lg font-medium text-white break-words leading-snug">
                {pinnedItem.comment}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPinnedItem(null)}
              className="h-8 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.13] text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <PinOff className="w-3.5 h-3.5" />
              <span>Unpin</span>
            </button>
          </div>
        </div>
      )}

      {/* Live Chat / Members Viewport */}
      <main className="relative flex-1 min-h-0 flex flex-col">
        {filter === "members" ? (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Members Summary Strip */}
            <div className="shrink-0 bg-[#0D1119] border-b border-white/[0.07] px-4 py-2.5">
              <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-400">In chat now</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-white">
                      {liveViewerCount.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-400">Identified</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-cyan-300">
                      {roomMembers.length.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-400">Showing as private</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-amber-300">
                      {totalPrivateCount.toLocaleString()}
                    </span>
                  </div>
                  {(presence?.totalViewerCount || 0) > 0 && (
                    <div className="hidden sm:flex items-baseline gap-1.5">
                      <span className="text-slate-400">Total visits</span>
                      <span className="font-mono tabular-nums text-sm font-medium text-slate-300">
                        {(presence?.totalViewerCount || 0).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>

                <div
                  className="flex items-center gap-1 bg-[#090C11] p-0.5 rounded-md border border-white/[0.07]"
                  role="group"
                  aria-label="Member visibility filter"
                >
                  {(
                    [
                      { id: "all", label: "All members" },
                      { id: "private", label: `Private (${totalPrivateCount})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMemberScope(opt.id)}
                      className={`h-6 px-2.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        memberScope === opt.id
                          ? "bg-white/[0.11] text-white"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Members Scrollable List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              <div className="max-w-6xl mx-auto min-h-full flex flex-col">
                {filteredMembers.length === 0 && visibleAnonymousEntries.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-16">
                    <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mb-4">
                      <Users className="w-5 h-5" />
                    </div>
                    {!status.connected ? (
                      <>
                        <h2 className="text-base font-semibold text-white mb-1">
                          Not connected to a stream
                        </h2>
                        <p className="text-sm text-slate-400 max-w-md">
                          Connect to a live TikTok creator above to see real-time viewer counts,
                          active members, and private viewers.
                        </p>
                      </>
                    ) : searchQuery || memberScope === "private" ? (
                      <>
                        <h2 className="text-base font-semibold text-white mb-1">
                          No matching members
                        </h2>
                        <p className="text-sm text-slate-400 max-w-sm mb-4">
                          {memberScope === "private" && totalPrivateCount === 0
                            ? "No viewers are currently showing as private."
                            : "Try clearing your search or switching back to All members."}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setMemberScope("all");
                            setSearchQuery("");
                          }}
                          className="h-8 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-sm font-medium text-white cursor-pointer transition-colors"
                        >
                          Show all members
                        </button>
                      </>
                    ) : (
                      <>
                        <h2 className="text-base font-semibold text-white mb-1">
                          Waiting for room member updates
                        </h2>
                        <p className="text-sm text-slate-400 max-w-sm">
                          Viewers will appear here automatically as TikTok sends room updates,
                          joins, messages, gifts, and likes.
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <ol className="divide-y divide-white/[0.04] pb-6">
                    {filteredMembers.map((member) => {
                      const authorColorClass = getAuthorColorClass(member.uniqueId);
                      const showHandle =
                        !member.isAnonymous &&
                        member.nickname.toLowerCase() !== member.uniqueId.toLowerCase();
                      const activityLabel =
                        member.messageCount > 0
                          ? `${member.messageCount.toLocaleString()} ${member.messageCount === 1 ? "msg" : "msgs"}`
                          : member.source === "ranked"
                            ? "Active in room"
                            : member.source === "gift"
                              ? "Sent gift"
                              : member.source === "like"
                                ? "Liked stream"
                                : member.source === "social"
                                  ? "Followed / shared"
                                  : member.source === "private"
                                    ? "Private join"
                                    : "Joined chat";

                      return (
                        <li
                          key={member.id}
                          className={`flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors ${
                            member.isPrivate ? "bg-amber-500/[0.03]" : ""
                          } ${textClasses.row}`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {member.isAnonymous ? (
                              <div
                                className={`${textClasses.avatar} shrink-0 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-300`}
                                aria-hidden="true"
                              >
                                <EyeOff className="w-4 h-4" />
                              </div>
                            ) : (
                              <UserAvatar
                                src={member.avatar}
                                name={member.nickname}
                                sizeClass={textClasses.avatar}
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                {typeof member.rank === "number" && member.rank > 0 && (
                                  <span className="font-mono tabular-nums text-[11px] font-semibold text-cyan-400">
                                    #{member.rank}
                                  </span>
                                )}
                                <span
                                  className={`font-semibold truncate ${
                                    member.isAnonymous ? "text-amber-200" : authorColorClass
                                  } ${textClasses.name}`}
                                >
                                  {member.nickname}
                                </span>
                                {showHandle && (
                                  <span className={`font-mono text-slate-500 truncate ${textClasses.meta}`}>
                                    @{member.uniqueId}
                                  </span>
                                )}
                                {member.isPrivate && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                                    <EyeOff className="w-3 h-3" />
                                    <span>Private</span>
                                  </span>
                                )}
                                {member.isModerator && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                                    <Shield className="w-3 h-3" />
                                    <span>Mod</span>
                                  </span>
                                )}
                                {member.isSubscriber && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300">
                                    <Crown className="w-3 h-3" />
                                    <span>Sub</span>
                                  </span>
                                )}
                              </div>
                              <div className={`text-slate-400 flex items-center gap-2 ${textClasses.meta}`}>
                                <span>{activityLabel}</span>
                                {typeof member.score === "number" && member.score > 0 && (
                                  <span className="font-mono tabular-nums text-slate-500">
                                    · {member.score.toLocaleString()} pts
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {showTimestamps && (
                            <span
                              className={`font-mono tabular-nums text-slate-500 shrink-0 ${textClasses.meta}`}
                            >
                              {formatTime(member.lastSeenAt)}
                            </span>
                          )}
                        </li>
                      );
                    })}

                    {/* Viewers explicitly reported by TikTok as private / hidden from public viewer list */}
                    {visibleAnonymousEntries.map((index) => (
                      <li
                        key={`private-viewer-${index}`}
                        className={`flex items-center justify-between gap-3 bg-amber-500/[0.04] hover:bg-amber-500/[0.07] transition-colors ${textClasses.row}`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={`${textClasses.avatar} shrink-0 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-300`}
                            aria-hidden="true"
                          >
                            <EyeOff className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className={`font-semibold text-amber-200 ${textClasses.name}`}>
                                Private Viewer #{index}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300/90">
                                <EyeOff className="w-3 h-3" />
                                <span>Private</span>
                              </span>
                            </div>
                            <p className={`text-slate-400 ${textClasses.meta}`}>
                              Viewer ranking / presence hidden by TikTok privacy settings · Watching live
                            </p>
                          </div>
                        </div>
                        <span className={`font-mono text-emerald-400/90 shrink-0 ${textClasses.meta}`}>
                          Live
                        </span>
                      </li>
                    ))}

                    {liveAnonymousCount > 100 && visibleAnonymousEntries.length > 0 && (
                      <li className="px-4 py-3 text-xs text-amber-300/80 font-mono tabular-nums">
                        +{(liveAnonymousCount - 100).toLocaleString()} more private viewers currently watching
                      </li>
                    )}

                    {memberScope === "all" &&
                      !searchQuery &&
                      liveViewerCount > roomMembers.length + liveAnonymousCount && (
                        <li className="px-4 py-3 text-xs text-slate-500">
                          +
                          {(
                            liveViewerCount -
                            (roomMembers.length + liveAnonymousCount)
                          ).toLocaleString()}{" "}
                          silent viewers currently watching (not yet in top list or active in chat)
                        </li>
                      )}
                  </ol>
                )}
              </div>
            </div>
          </div>
        ) : (
        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          <div className="max-w-6xl mx-auto min-h-full flex flex-col">
            {filteredItems.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-16">
                <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mb-4">
                  <MessageSquare className="w-5 h-5" />
                </div>

                {items.length > 0 ? (
                  <>
                    <h2 className="text-base font-semibold text-white mb-1">
                      No matching messages
                    </h2>
                    <p className="text-sm text-slate-400 max-w-sm mb-4">
                      Try clearing your search term or switching back to the All tab.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter("all");
                        setSearchQuery("");
                        setIncludeLikesInAll(true);
                      }}
                      className="h-8 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-sm font-medium text-white cursor-pointer transition-colors"
                    >
                      Reset filters
                    </button>
                  </>
                ) : status.connected ? (
                  <>
                    <h2 className="text-base font-semibold text-white mb-1">
                      Connected to @{activeChannel || usernameInput}
                    </h2>
                    <p className="text-sm text-slate-400 max-w-sm">
                      Waiting for incoming TikTok LIVE chat, gifts, and likes. Click any chat
                      message to pin it to the top.
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="text-base font-semibold text-white mb-1">
                      Connect to a TikTok LIVE stream
                    </h2>
                    <p className="text-sm text-slate-400 max-w-md">
                      Enter a live creator&apos;s TikTok username above and select Connect to view
                      their chat, gifts, and likes in real time.
                    </p>
                    <p className="text-xs text-slate-500 font-mono mt-3">
                      Tip: bookmark /chat?user=username to connect automatically
                    </p>
                  </>
                )}
              </div>
            ) : (
              <ol className="divide-y divide-white/[0.04] pb-6">
                {filteredItems.map((item) => {
                  const authorColorClass = getAuthorColorClass(item.uniqueId);
                  const showHandle =
                    item.nickname.toLowerCase() !== item.uniqueId.toLowerCase();

                  if (item.kind === "gift") {
                    const totalDiamonds = item.diamondCount * item.repeatCount;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-start bg-amber-500/[0.06] hover:bg-amber-500/[0.09] transition-colors ${textClasses.row}`}
                      >
                        <UserAvatar
                          src={item.avatar}
                          name={item.nickname}
                          sizeClass={textClasses.avatar}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            {showTimestamps && (
                              <span
                                className={`font-mono tabular-nums text-slate-500 ${textClasses.meta}`}
                              >
                                {formatTime(item.timestamp)}
                              </span>
                            )}
                            <span
                              className={`font-semibold break-all ${authorColorClass} ${textClasses.name}`}
                            >
                              {item.nickname}
                            </span>
                            {showHandle && (
                              <span className={`font-mono text-slate-500 ${textClasses.meta}`}>
                                @{item.uniqueId}
                              </span>
                            )}
                          </div>
                          <div
                            className={`mt-0.5 flex flex-wrap items-center gap-2 text-amber-200 ${textClasses.body}`}
                          >
                            <Gift className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                              Sent <strong className="font-semibold text-white">{item.giftName}</strong>{" "}
                              <span className="font-mono tabular-nums text-amber-300">
                                ×{item.repeatCount}
                              </span>
                            </span>
                            {totalDiamonds > 0 && (
                              <span className="font-mono tabular-nums text-xs text-amber-300/80">
                                ({totalDiamonds.toLocaleString()} coins)
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  }

                  if (item.kind === "like") {
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center hover:bg-white/[0.02] transition-colors ${textClasses.row}`}
                      >
                        <UserAvatar
                          src={item.avatar}
                          name={item.nickname}
                          sizeClass={textClasses.avatar}
                        />
                        <div className="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          {showTimestamps && (
                            <span
                              className={`font-mono tabular-nums text-slate-500 ${textClasses.meta}`}
                            >
                              {formatTime(item.timestamp)}
                            </span>
                          )}
                          <span
                            className={`font-semibold break-all ${authorColorClass} ${textClasses.name}`}
                          >
                            {item.nickname}
                          </span>
                          <span className="text-slate-400 text-xs sm:text-sm flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span className="font-mono tabular-nums">
                              +{item.likeCount.toLocaleString()}
                            </span>
                            <span>{item.likeCount === 1 ? "like" : "likes"}</span>
                          </span>
                        </div>
                      </li>
                    );
                  }

                  const isPinned = pinnedItem?.id === item.id;

                  return (
                    <li
                      key={item.id}
                      onClick={() => setPinnedItem(isPinned ? null : item)}
                      className={`group flex items-start cursor-pointer transition-colors ${
                        isPinned
                          ? "bg-cyan-500/[0.09]"
                          : "hover:bg-white/[0.03]"
                      } ${textClasses.row}`}
                    >
                      <UserAvatar
                        src={item.avatar}
                        name={item.nickname}
                        sizeClass={textClasses.avatar}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          {showTimestamps && (
                            <span
                              className={`font-mono tabular-nums text-slate-500 ${textClasses.meta}`}
                            >
                              {formatTime(item.timestamp)}
                            </span>
                          )}
                          <span
                            className={`font-semibold break-all ${authorColorClass} ${textClasses.name}`}
                          >
                            {item.nickname}
                          </span>
                          {showHandle && (
                            <span className={`font-mono text-slate-500 ${textClasses.meta}`}>
                              @{item.uniqueId}
                            </span>
                          )}
                        </div>
                        <p className={`text-slate-100 break-words mt-0.5 ${textClasses.body}`}>
                          {item.comment}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedItem(isPinned ? null : item);
                        }}
                        aria-label={isPinned ? "Unpin message" : "Pin message"}
                        title={isPinned ? "Unpin message" : "Pin to top"}
                        className={`shrink-0 h-7 w-7 rounded-md flex items-center justify-center transition-opacity cursor-pointer ${
                          isPinned
                            ? "opacity-100 text-cyan-400 bg-cyan-500/15"
                            : "opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-white hover:bg-white/[0.08]"
                        }`}
                      >
                        {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
        )}

        {/* Floating Jump-to-Latest Button when scrolled up or paused */}
        {filter !== "members" && (!isAtBottom || scrollPaused) && filteredItems.length > 0 && (
          <div className="pointer-events-none absolute bottom-4 inset-x-0 flex justify-center px-4">
            <button
              type="button"
              onClick={jumpToLatest}
              className="pointer-events-auto h-9 px-4 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs sm:text-sm shadow-lg shadow-black/40 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ArrowDown className="w-4 h-4" />
              <span>
                {unreadCount > 0
                  ? `Jump to latest · ${unreadCount.toLocaleString()} new`
                  : "Jump to latest"}
              </span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
