import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Lock, LogIn, Menu, Moon, Sun, Trophy, UserPlus, X } from "lucide-react";
import {
  clearActiveInteractiveStreamerSession,
  getActiveInteractiveStreamerSession,
  isValidLiveKeyFormat,
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
  validateInteractiveStreamerKey,
} from "../../lib/interactive-key-auth";
import {
  liveChatBridge,
  scheduleAutoConnectForStreamer,
} from "../../lib/live-chat-bridge";
import {
  FREE_ROUND_PROMO_DURATION_MS,
  INTERACTIVE_CONTACT_EMAIL,
  INTERACTIVE_CONTACT_TIKTOK_HANDLE,
  INTERACTIVE_CONTACT_TIKTOK_URL,
  InteractiveGameSlug,
  MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
  subscribeFreeRoundPromoSplash,
  useInteractiveDailyLimit,
} from "../../lib/interactive-daily-limits";
import {
  getLiveConnectionSessionId,
  isVerifiedRegisteredUser,
  normalizeTikTokHandle,
  setLinkedTikTokHandle,
  useInteractiveProfileScores,
  useUnifiedAuth,
} from "../../lib/unified-game-auth";
import { useSiteTheme } from "../../lib/site-theme";
import { UserProfileIcon } from "../user-profile-icon";
import {
  getOverlayConfigFromLocation,
  publishOverlayPromoSplash,
} from "../../lib/live-overlay";
import {
  OverlayAllTimeModalShowcase,
  OverlayAllTimeScoreboard,
} from "./overlay-all-time-scoreboard";
import {
  FreeRoundPromoSplash,
  OverlayFreeRoundPromoSplash,
} from "./free-round-promo-splash";

const AdminPortalModal = lazy(() =>
  import("./admin-portal-modal").then((m) => ({ default: m.AdminPortalModal }))
);
const UnifiedAuthModal = lazy(() =>
  import("../solo-games/unified-auth-modal").then((m) => ({
    default: m.UnifiedAuthModal,
  }))
);
const InteractiveAllTimeModal = lazy(() =>
  import("./all-time-scoreboard-modal").then((m) => ({
    default: m.InteractiveAllTimeModal,
  }))
);

interface InteractiveStreamGateProps {
  gameTitle: string;
  gameSlug: InteractiveGameSlug;
  compactMobileHeader?: boolean;
  hideMobileMenuButton?: boolean;
  children: React.ReactNode;
}

/**
 * Provides unified open access across all interactive games:
 * - Anyone without a Stream Key can play up to 3 rounds per game per day.
 * - Anyone with a valid Stream Key (`LIVE-xxxx-xxxx` registered for a `@username`)
 *   gets unlimited usage across all interactive games.
 * - Also provides direct Admin Portal access, optional Stream Key unlock modal,
 *   Back link to `/interactive-games`, and Brand Logo link to `/`.
 */
export function InteractiveStreamGate({
  gameTitle,
  gameSlug,
  compactMobileHeader = false,
  hideMobileMenuButton = false,
  children,
}: InteractiveStreamGateProps) {
  const { isOverlay } = getOverlayConfigFromLocation();
  if (isOverlay) {
    return (
      <>
        {children}
        {gameSlug !== "feudint" &&
          gameSlug !== "grandwheelint" &&
          gameSlug !== "pointlessint" &&
          gameSlug !== "flipgridint" &&
          gameSlug !== "introdrop" &&
          gameSlug !== "multiworm" &&
          gameSlug !== "quizcity" && (
            <OverlayAllTimeScoreboard gameId={gameSlug} variant="dock" />
          )}
        <OverlayAllTimeModalShowcase gameId={gameSlug} />
        <OverlayFreeRoundPromoSplash gameId={gameSlug} />
      </>
    );
  }
  return (
    <InteractiveStreamGateInner
      gameTitle={gameTitle}
      gameSlug={gameSlug}
      compactMobileHeader={compactMobileHeader}
      hideMobileMenuButton={hideMobileMenuButton}
    >
      {children}
    </InteractiveStreamGateInner>
  );
}

function InteractiveStreamGateInner({
  gameTitle,
  gameSlug,
  compactMobileHeader = false,
  hideMobileMenuButton = false,
  children,
}: InteractiveStreamGateProps) {
  const { activeStreamer } = useInteractiveAuthStore();
  const { user: siteUser, authReady } = useUnifiedAuth();
  const isRegisteredSignedIn = authReady && isVerifiedRegisteredUser(siteUser);
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const profileScores = useInteractiveProfileScores(isRegisteredSignedIn ? siteUser?.uid : undefined);
  const dailyLimit = useInteractiveDailyLimit(gameSlug);

  const [usernameInput, setUsernameInput] = useState("");
  const [streamKeyInput, setStreamKeyInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [showAllTimeModal, setShowAllTimeModal] = useState(false);
  const [allTimeScope, setAllTimeScope] = useState<InteractiveGameSlug | "all">(gameSlug);
  const [promoSplash, setPromoSplash] = useState<{
    triggeredAt: number;
    durationMs: number;
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unifiedDrawerOpen, setUnifiedDrawerOpen] = useState(false);
  const [hasChildManagedHeader, setHasChildManagedHeader] = useState(false);
  const [showLimitWall, setShowLimitWall] = useState<boolean>(
    () => !dailyLimit.requiresAuth && !dailyLimit.isUnlimited && dailyLimit.isLimitReached
  );
  const wasSignedInRef = useRef<boolean>(isRegisteredSignedIn);
  const autoConnectedStreamRef = useRef<string | null>(null);

  const openAuthModal = (mode: "login" | "register" = "login") => {
    setAuthModalMode(mode);
    setShowProfileModal(true);
  };

  // Automatically close the sign-in modal once a previously signed-out user completes registration or sign-in
  useEffect(() => {
    if (!wasSignedInRef.current && isRegisteredSignedIn && showProfileModal) {
      setShowProfileModal(false);
    }
    wasSignedInRef.current = isRegisteredSignedIn;
  }, [isRegisteredSignedIn, showProfileModal]);

  // Allow embedded games with a unified mobile menu to open the Stream Key modal directly
  useEffect(() => {
    const onOpenKeyModal = () => {
      if (!isRegisteredSignedIn) {
        openAuthModal("login");
        return;
      }
      setErrorMsg(null);
      setShowKeyModal(true);
    };
    window.addEventListener("open-interactive-stream-key-modal", onOpenKeyModal);
    const onOpenAllTime = (ev: Event) => {
      const detail = (ev as CustomEvent<{ scope?: InteractiveGameSlug | "all" }>).detail;
      setAllTimeScope(detail?.scope || gameSlug);
      setShowAllTimeModal(true);
    };
    window.addEventListener("open-interactive-all-time-scoreboard", onOpenAllTime);
    return () => {
      window.removeEventListener(
        "open-interactive-stream-key-modal",
        onOpenKeyModal
      );
      window.removeEventListener(
        "open-interactive-all-time-scoreboard",
        onOpenAllTime
      );
    };
  }, [isRegisteredSignedIn, gameSlug]);

  // Coordinate with the universal MobileHeaderDrawer so interactive games never show two floating Menu buttons
  useEffect(() => {
    if (hideMobileMenuButton || typeof window === "undefined") return;

    const mq = window.matchMedia("(max-width: 767px)");
    let attrObserver: MutationObserver | null = null;

    const syncManagedFlag = () => {
      const hasManaged =
        document.documentElement.getAttribute("data-has-managed-mobile-header") ===
        "true";
      setHasChildManagedHeader(hasManaged);
    };

    const onDrawerChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setUnifiedDrawerOpen(Boolean(detail?.open));
    };

    const attachIfMobile = () => {
      if (mq.matches) {
        syncManagedFlag();
        if (!attrObserver) {
          attrObserver = new MutationObserver(syncManagedFlag);
          attrObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-has-managed-mobile-header"],
          });
        }
      } else {
        attrObserver?.disconnect();
        attrObserver = null;
        setHasChildManagedHeader(false);
        setUnifiedDrawerOpen(false);
      }
    };

    attachIfMobile();
    mq.addEventListener("change", attachIfMobile);
    window.addEventListener("mp-mobile-header-drawer-change", onDrawerChange);

    return () => {
      attrObserver?.disconnect();
      mq.removeEventListener("change", attachIfMobile);
      window.removeEventListener("mp-mobile-header-drawer-change", onDrawerChange);
    };
  }, [hideMobileMenuButton]);

  // Reserve space at the bottom of the unified mobile drawer for the docked Stream Access panel
  useEffect(() => {
    if (!hideMobileMenuButton && hasChildManagedHeader && unifiedDrawerOpen) {
      document.documentElement.style.setProperty("--mp-drawer-bottom-offset", "132px");
      return () => {
        document.documentElement.style.removeProperty("--mp-drawer-bottom-offset");
      };
    }
    document.documentElement.style.removeProperty("--mp-drawer-bottom-offset");
    return undefined;
  }, [hideMobileMenuButton, hasChildManagedHeader, unifiedDrawerOpen]);

  // Show a 5-second branded Thank-You pop-up between round end and scoreboard for free (non-key) rounds
  useEffect(() => {
    let hideTimer: number | null = null;
    const unsub = subscribeFreeRoundPromoSplash(gameSlug, (detail) => {
      if (activeStreamer) return;
      const durationMs = detail.durationMs || FREE_ROUND_PROMO_DURATION_MS;
      const triggeredAt = detail.triggeredAt || Date.now();
      setPromoSplash({ triggeredAt, durationMs });
      publishOverlayPromoSplash({
        gameId: gameSlug,
        streamer: liveChatBridge.getStatus().username || undefined,
        durationMs,
      });
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
      }
      hideTimer = window.setTimeout(() => {
        hideTimer = null;
        setPromoSplash(null);
      }, durationMs);
    });
    return () => {
      unsub();
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
      }
    };
  }, [gameSlug, activeStreamer]);

  // Smoothly reveal the Daily Limit screen when a signed-in free user finishes their 3rd round,
  // allowing the 5s Thank-You pop-up + scoreboard reveal to display cleanly first.
  useEffect(() => {
    if (!isRegisteredSignedIn || dailyLimit.requiresAuth || dailyLimit.isUnlimited || !dailyLimit.isLimitReached) {
      setShowLimitWall(false);
      return;
    }
    if (dailyLimit.lockImmediately) {
      setShowLimitWall(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowLimitWall(true);
    }, FREE_ROUND_PROMO_DURATION_MS + 3500);
    return () => window.clearTimeout(timer);
  }, [
    isRegisteredSignedIn,
    dailyLimit.requiresAuth,
    dailyLimit.isUnlimited,
    dailyLimit.isLimitReached,
    dailyLimit.lockImmediately,
  ]);

  // Inactivity Tracker for active Stream Key sessions (throttled inside touchActiveInteractiveStreamerSession)
  useEffect(() => {
    if (!activeStreamer) return;

    const onUserActivity = () => {
      touchActiveInteractiveStreamerSession();
    };

    window.addEventListener("pointerdown", onUserActivity, { passive: true });
    window.addEventListener("keydown", onUserActivity, { passive: true });
    window.addEventListener("touchstart", onUserActivity, { passive: true });

    const interval = setInterval(() => {
      const current = getActiveInteractiveStreamerSession();
      if (!current) {
        clearActiveInteractiveStreamerSession();
      }
    }, 60_000);

    return () => {
      window.removeEventListener("pointerdown", onUserActivity);
      window.removeEventListener("keydown", onUserActivity);
      window.removeEventListener("touchstart", onUserActivity);
      clearInterval(interval);
    };
  }, [activeStreamer]);

  // Auto-connect to the streamer's TikTok LIVE stream after the interactive game page finishes loading
  useEffect(() => {
    const isBlocked =
      !authReady || !isRegisteredSignedIn || (showLimitWall && !activeStreamer);
    if (isBlocked) return;
    // InkStream manages its own room-scoped TikTok LIVE connection once the host enters a room
    if (gameSlug === "inkstream") return;

    const verifiedSession = getActiveInteractiveStreamerSession();
    const cleanHandle = (verifiedSession?.username || "").trim().replace(/^@+/, "");
    if (!verifiedSession || !cleanHandle || !isValidLiveKeyFormat(verifiedSession.key)) {
      return;
    }

    const connectKey = `${gameSlug}:${cleanHandle.toLowerCase()}`;
    if (autoConnectedStreamRef.current === connectKey) {
      return;
    }

    let triggered = false;
    const cancel = scheduleAutoConnectForStreamer(gameSlug, cleanHandle, {
      onConnect: (handle) => {
        triggered = true;
        autoConnectedStreamRef.current = connectKey;
        if (!liveChatBridge.isAutoConnectEligible(gameSlug)) {
          return;
        }
        const sessionId = getLiveConnectionSessionId(gameSlug);
        void liveChatBridge.connectStream(handle, gameSlug, {
          sessionId,
          isTestMode: false,
          forceReconnect: false,
        });
      },
    });

    return () => {
      cancel();
      if (!triggered && autoConnectedStreamRef.current === connectKey) {
        autoConnectedStreamRef.current = null;
      }
    };
  }, [
    authReady,
    isRegisteredSignedIn,
    showLimitWall,
    activeStreamer?.username,
    activeStreamer?.key,
    gameSlug,
  ]);

  // If the signed-in website user unlocks a stream key with a TikTok @username
  // and hasn't linked a TikTok @ yet, automatically link it to their profile.
  const handleUnlockStreamKey = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isRegisteredSignedIn || !siteUser) {
      setErrorMsg("You must be registered and signed in before activating a Stream Key.");
      openAuthModal("login");
      return;
    }
    const result = validateInteractiveStreamerKey(
      usernameInput,
      streamKeyInput
    );
    if (!result.valid || !result.streamer) {
      setErrorMsg(
        result.error ||
          "Valid @username and LIVE-xxxx-xxxx stream key required."
      );
      return;
    }
    if (!siteUser.linkedTikTokHandle) {
      setLinkedTikTokHandle(
        siteUser.uid,
        siteUser.displayName || "Player",
        result.streamer.username
      );
    }
    setShowKeyModal(false);
    setShowLimitWall(false);
    setUsernameInput("");
    setStreamKeyInput("");
  };

  const renderAuthRequiredCard = () => (
    <div
      className="relative z-20 w-full max-w-lg rounded-2xl bg-[#121526] border-2 border-[#D4A437]/75 shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-6 sm:p-8"
      style={{ backgroundColor: "#121526", opacity: 1 }}
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 group"
          title="Back to Home Screen"
        >
          <img
            src="/brand-logo.png"
            alt="The Missing Piece"
            className="w-11 h-11 rounded-xl border border-amber-400/60 object-cover bg-[#090b14]"
          />
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-400">
              <Lock className="w-3.5 h-3.5" />
              Account Required
            </span>
            <h1 className="text-xl font-extrabold text-white group-hover:text-amber-300 transition-colors">
              {gameTitle}
            </h1>
          </div>
        </Link>
      </div>

      <div className="space-y-3 mb-6">
        <p className="text-sm text-slate-100 leading-relaxed">
          You must be <strong className="text-amber-300">registered and signed in</strong> to
          access <strong className="text-white">{gameTitle}</strong> or any interactive game —
          including the{" "}
          <strong className="text-amber-300">
            {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY}-round daily free trial
          </strong>
          .
        </p>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Creating an account is free and takes seconds. Once signed in, you immediately unlock{" "}
          {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} free rounds per interactive game every day (or
          unlimited rounds with a registered Stream Key).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => openAuthModal("login")}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm tracking-wide shadow-lg cursor-pointer transition-all inline-flex items-center justify-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In</span>
        </button>

        <button
          type="button"
          onClick={() => openAuthModal("register")}
          className="w-full py-3 px-4 rounded-xl bg-[#26143d] hover:bg-[#331b52] border border-amber-400/55 text-amber-200 font-extrabold text-sm tracking-wide cursor-pointer transition-all inline-flex items-center justify-center gap-2"
        >
          <UserPlus className="w-4 h-4" />
          <span>Create Free Account</span>
        </button>
      </div>

      <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <Link
          to="/interactive-games"
          className="text-slate-200 hover:text-amber-300 font-semibold underline"
        >
          ← Back to Interactive Games
        </Link>
        <Link
          to="/"
          className="text-amber-300 hover:text-amber-200 font-semibold underline"
        >
          Return Home
        </Link>
      </div>
    </div>
  );

  const renderKeyCard = (isLimitReachedMode: boolean) => (
    <div
      className="relative z-20 w-full max-w-lg rounded-2xl bg-[#121526] border-2 border-[#D4A437]/70 shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-6 sm:p-8"
      style={{ backgroundColor: "#121526", opacity: 1 }}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 group"
          title="Back to Home Screen"
        >
          <img
            src="/brand-logo.png"
            alt="The Missing Piece"
            className="w-10 h-10 rounded-xl border border-amber-400/60 object-cover bg-[#090b14]"
          />
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-widest text-amber-400">
              {isLimitReachedMode
                ? `Daily Free Limit Reached (${MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY}/${MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY})`
                : "Unlimited Interactive Access"}
            </span>
            <h1 className="text-xl font-extrabold text-white group-hover:text-amber-300 transition-colors">
              {gameTitle}
            </h1>
          </div>
        </Link>

        {!isLimitReachedMode ? (
          <button
            type="button"
            onClick={() => setShowKeyModal(false)}
            className="px-3 py-1.5 rounded-lg bg-[#1d2238] hover:bg-[#2a3150] border border-white/15 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowAdminModal(true)}
            className="px-3 py-1.5 rounded-lg bg-[#2b1f0d] hover:bg-[#3a2a12] border border-amber-400/50 text-amber-300 text-xs font-bold transition-colors cursor-pointer"
            style={{ backgroundColor: "#2b1f0d", opacity: 1 }}
          >
            🔑 Admin Key Portal
          </button>
        )}
      </div>

      {isLimitReachedMode ? (
        <div className="mb-5 space-y-2.5">
          <p className="text-sm text-slate-200 leading-relaxed">
            You’ve played all{" "}
            <strong className="text-amber-300">
              {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} free rounds
            </strong>{" "}
            of <strong className="text-white">{gameTitle}</strong> for today.
            Free rounds reset every day, and you can still play up to{" "}
            {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} free rounds on any other
            interactive game.
          </p>
          <p className="text-sm text-slate-300 leading-relaxed">
            Have a Stream Key? Enter it below for{" "}
            <strong className="text-emerald-300">unlimited rounds</strong>{" "}
            across all interactive games.
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-200 leading-relaxed mb-5">
          Free players get{" "}
          <strong className="text-amber-300">
            {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} rounds per game per day
          </strong>{" "}
          ({dailyLimit.remaining} left today in {gameTitle}). Enter your
          registered TikTok{" "}
          <code className="text-amber-300 font-mono">@username</code> and{" "}
          <code className="text-amber-300 font-mono">LIVE-xxxx-xxxx</code>{" "}
          stream key to unlock{" "}
          <strong className="text-emerald-300">unlimited usage</strong> across
          all interactive games.
        </p>
      )}

      <form onSubmit={handleUnlockStreamKey} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5">
            TikTok @Username
          </label>
          <input
            type="text"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            placeholder="@yourtiktokhandle"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#090b14] border border-white/20 text-white font-mono text-sm focus:outline-none focus:border-amber-400"
            style={{ backgroundColor: "#090b14", opacity: 1 }}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5">
            Stream Key
          </label>
          <input
            type="password"
            value={streamKeyInput}
            onChange={(e) => setStreamKeyInput(e.target.value.toUpperCase())}
            placeholder="LIVE-XXXX-XXXX"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#090b14] border border-white/20 text-amber-300 font-mono text-sm tracking-wider uppercase focus:outline-none focus:border-amber-400"
            style={{ backgroundColor: "#090b14", opacity: 1 }}
            required
          />
        </div>

        {errorMsg && (
          <div
            className="p-3 rounded-xl bg-[#331019] border border-rose-400/50 text-rose-200 text-xs font-semibold"
            style={{ backgroundColor: "#331019", opacity: 1 }}
          >
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm tracking-wide shadow-lg cursor-pointer transition-all"
        >
          Unlock Unlimited Interactive Access
        </button>
      </form>

      {/* Contact Info to Arrange a Stream Key */}
      <div className="mt-5 p-3.5 rounded-xl bg-[#1b102d] border border-amber-400/35 text-xs text-slate-200 leading-relaxed">
        <div className="font-bold text-amber-300 mb-1">
          Want a Stream Key for unlimited rounds?
        </div>
        <p>
          Email{" "}
          <a
            href={`mailto:${INTERACTIVE_CONTACT_EMAIL}?subject=${encodeURIComponent("Interactive Stream Key Request")}`}
            className="text-amber-300 hover:text-amber-200 font-bold underline"
          >
            {INTERACTIVE_CONTACT_EMAIL}
          </a>{" "}
          or message{" "}
          <a
            href={INTERACTIVE_CONTACT_TIKTOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 hover:text-amber-200 font-bold underline"
          >
            {INTERACTIVE_CONTACT_TIKTOK_HANDLE}
          </a>{" "}
          on TikTok to arrange your personal stream key.
        </p>
      </div>

      <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <Link
          to="/interactive-games"
          className="text-slate-200 hover:text-amber-300 font-semibold underline"
        >
          ← Back to Interactive Games
        </Link>
        <button
          type="button"
          onClick={() => {
            setShowKeyModal(false);
            setShowAdminModal(true);
          }}
          className="text-amber-300 hover:text-amber-200 font-semibold underline cursor-pointer"
        >
          Admin Key Portal
        </button>
      </div>
    </div>
  );

  const isBlockingScreenActive =
    !authReady || !isRegisteredSignedIn || (showLimitWall && !activeStreamer);

  return (
    <div
      className={`${
        compactMobileHeader && !isBlockingScreenActive
          ? "h-dvh overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible"
          : "min-h-screen"
      } flex flex-col bg-[#f7f3fc] text-[#2b0938] dark:bg-[#08090f] dark:text-slate-100 transition-colors`}
    >
      {/* Unified Interactive Games Top Bar (Desktop/Tablet only; moved to floating Menu drawer on mobile < 768px) */}
      <div
        className={`hidden md:flex sticky top-0 z-50 w-full shrink-0 bg-[#faf7ff] dark:bg-[#0d101b] border-b border-[#4a1259]/20 dark:border-white/15 items-center justify-between text-xs shadow-sm dark:shadow-md transition-colors ${
          compactMobileHeader
            ? "px-2 py-1 sm:px-5 sm:py-2 gap-1.5 sm:gap-2 flex-nowrap sm:flex-wrap"
            : "px-3 sm:px-5 py-2 flex-wrap gap-2"
        }`}
      >
        <div className={`flex items-center min-w-0 ${compactMobileHeader ? "gap-1.5 sm:gap-3" : "gap-2 sm:gap-3"}`}>
          <Link
            to="/interactive-games"
            className={`inline-flex items-center gap-1 rounded-lg bg-[#efe7fb] hover:bg-[#e4d5f8] dark:bg-[#181d30] dark:hover:bg-[#232a42] border border-[#4a1259]/20 dark:border-white/15 text-[#2b0938] dark:text-slate-200 font-bold transition-colors whitespace-nowrap shrink-0 ${
              compactMobileHeader ? "px-2 py-1 sm:px-2.5 sm:py-1.5" : "px-2.5 py-1.5"
            }`}
            title="Back to Interactive Games"
          >
            {compactMobileHeader ? (
              <>
                <span className="sm:hidden">←</span>
                <span className="hidden sm:inline">← Back</span>
              </>
            ) : (
              "← Back"
            )}
          </Link>

          <Link
            to="/"
            className={`inline-flex items-center rounded-lg hover:bg-[#efe7fb] dark:hover:bg-[#181d30] transition-colors group shrink-0 ${
              compactMobileHeader ? "gap-1.5 px-1 py-0.5 sm:gap-2 sm:px-2.5 sm:py-1" : "gap-2 px-2.5 py-1"
            }`}
            title="Return to The Missing Piece Home Screen"
          >
            <img
              src="/brand-logo.png"
              alt="The Missing Piece Home"
              className={`rounded-md object-cover border border-amber-500/60 dark:border-amber-400/50 ${
                compactMobileHeader ? "w-5 h-5 sm:w-6 sm:h-6" : "w-6 h-6"
              }`}
            />
            <span
              className={`font-extrabold tracking-tight text-[#2b0938] group-hover:text-amber-700 dark:text-white dark:group-hover:text-amber-300 transition-colors whitespace-nowrap ${
                compactMobileHeader ? "hidden sm:inline" : ""
              }`}
            >
              The Missing Piece
            </span>
          </Link>

          <span className="hidden md:inline-block text-[#4a1259]/40 dark:text-slate-500">·</span>
          <span className="hidden md:inline-block font-semibold text-amber-700 dark:text-amber-300">
            {gameTitle}
          </span>
        </div>

        <div
          className={`flex items-center ${
            compactMobileHeader
              ? "flex-nowrap sm:flex-wrap gap-1 sm:gap-2 shrink-0"
              : "flex-wrap gap-2"
          }`}
        >
          {!isRegisteredSignedIn ? (
            <>
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  compactMobileHeader ? "px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs" : "px-3 py-1.5"
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("register")}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-[#f0e6fb] hover:bg-[#e4d3f7] dark:bg-[#26143d] dark:hover:bg-[#331b52] border border-[#4a1259]/30 dark:border-purple-400/45 text-[#2b0938] dark:text-purple-100 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  compactMobileHeader ? "px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs" : "px-3 py-1.5"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register Free</span>
              </button>
            </>
          ) : (
            <>
              {activeStreamer ? (
                <div
                  className={`inline-flex items-center rounded-lg bg-emerald-100 border border-emerald-600/35 text-emerald-900 dark:bg-[#0c2e24] dark:border-emerald-400/50 dark:text-emerald-200 ${
                    compactMobileHeader ? "gap-1 px-1.5 py-0.5 sm:gap-2 sm:px-2.5 sm:py-1" : "gap-2 px-2.5 py-1"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse shrink-0" />
                  <span className={`font-mono font-bold ${compactMobileHeader ? "max-w-[72px] sm:max-w-none truncate" : ""}`}>
                    {activeStreamer.username}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 ${
                      compactMobileHeader ? "hidden sm:inline" : ""
                    }`}
                  >
                    Unlimited
                  </span>
                  <button
                    type="button"
                    onClick={() => clearActiveInteractiveStreamerSession()}
                    className="ml-0.5 sm:ml-1 text-[10px] sm:text-[11px] font-bold text-rose-700 hover:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200 underline cursor-pointer whitespace-nowrap"
                  >
                    {compactMobileHeader ? (
                      <>
                        <span className="sm:hidden">Key</span>
                        <span className="hidden sm:inline">Switch Key</span>
                      </>
                    ) : (
                      "Switch Key"
                    )}
                  </button>
                </div>
              ) : dailyLimit.isUnlimited ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 border border-emerald-600/35 text-emerald-900 dark:bg-[#0c2e24] dark:border-emerald-400/50 dark:text-emerald-200 font-bold whitespace-nowrap ${
                    compactMobileHeader ? "px-1.5 py-1 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs" : "px-2.5 py-1"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                  <span>Test Bypass · Unlimited</span>
                </span>
              ) : (
                <>
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border font-semibold whitespace-nowrap ${
                      compactMobileHeader ? "px-1.5 py-1 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs" : "px-2.5 py-1"
                    } ${
                      dailyLimit.remaining > 0
                        ? "bg-amber-100 border-amber-600/35 text-amber-900 dark:bg-[#2b1f0d] dark:border-amber-400/50 dark:text-amber-200"
                        : "bg-rose-100 border-rose-600/35 text-rose-900 dark:bg-[#331019] dark:border-rose-400/50 dark:text-rose-200"
                    }`}
                    title={`Registered free players can play up to ${MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} rounds per game per day. Stream Key holders get unlimited usage.`}
                  >
                    {compactMobileHeader ? (
                      <>
                        <span className="sm:hidden font-mono tabular-nums">
                          {dailyLimit.remaining}/{dailyLimit.limit}
                        </span>
                        <span className="hidden sm:inline">
                          {dailyLimit.remaining > 0
                            ? `Free Play: ${dailyLimit.remaining}/${dailyLimit.limit} rounds left today`
                            : `Daily Limit Reached (0/${dailyLimit.limit} left)`}
                        </span>
                      </>
                    ) : (
                      <span>
                        {dailyLimit.remaining > 0
                          ? `Free Play: ${dailyLimit.remaining}/${dailyLimit.limit} rounds left today`
                          : `Daily Limit Reached (0/${dailyLimit.limit} left)`}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setShowKeyModal(true);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg bg-amber-400/25 hover:bg-amber-400/40 dark:bg-amber-400/20 dark:hover:bg-amber-400/30 border border-amber-600/45 dark:border-amber-400/60 text-amber-950 dark:text-amber-200 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      compactMobileHeader ? "px-2 py-1 text-[11px] sm:px-2.5 sm:py-1.5 sm:text-xs" : "px-2.5 py-1.5"
                    }`}
                  >
                    {compactMobileHeader ? (
                      <>
                        <span className="sm:hidden">🔑 Key</span>
                        <span className="hidden sm:inline">🔑 Enter Stream Key</span>
                      </>
                    ) : (
                      "🔑 Enter Stream Key"
                    )}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => openAuthModal("login")}
                title="Account & Link TikTok @"
                className={`inline-flex items-center gap-1.5 rounded-lg bg-[#f0e6fb] hover:bg-[#e4d3f7] dark:bg-[#26143d] dark:hover:bg-[#331b52] border border-[#4a1259]/30 dark:border-purple-400/45 text-[#2b0938] dark:text-purple-100 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  compactMobileHeader ? "px-2 py-1 sm:px-2.5 sm:py-1.5" : "px-2.5 py-1.5"
                }`}
              >
                <UserProfileIcon user={siteUser} className="w-4 h-4 shrink-0" />
                <span className={compactMobileHeader ? "hidden sm:inline" : ""}>
                  {`${siteUser.displayName}${siteUser.linkedTikTokHandle ? ` (${normalizeTikTokHandle(siteUser.linkedTikTokHandle)})` : " · Link TikTok @"}`}
                </span>
                {profileScores && profileScores.totalPoints > 0 && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 dark:bg-[#3b2a0e] dark:text-amber-300 font-mono text-[10px] ${
                      compactMobileHeader ? "hidden sm:inline" : ""
                    }`}
                  >
                    {profileScores.totalPoints.toLocaleString()} pts
                  </span>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setAllTimeScope(gameSlug);
              setShowAllTimeModal(true);
            }}
            title={`View ${gameTitle} & Overall All-Time Scoreboards`}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F6C915]/25 to-amber-500/20 hover:from-[#F6C915]/40 hover:to-amber-500/35 border border-[#D4A437]/60 text-[#2b0938] dark:text-[#FFE47A] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              compactMobileHeader ? "px-2 py-1 text-[11px] sm:px-2.5 sm:py-1.5 sm:text-xs" : "px-2.5 py-1.5"
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915]" />
            <span>All-Time</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-[#efe7fb] hover:bg-[#e4d5f8] dark:bg-[#181d30] dark:hover:bg-[#232a42] border border-[#4a1259]/25 dark:border-white/15 text-[#2b0938] dark:text-amber-300 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              compactMobileHeader ? "px-2 py-1 sm:px-2.5 sm:py-1.5" : "px-2.5 py-1.5"
            }`}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{darkMode ? "Light" : "Dark"}</span>
          </button>
        </div>
      </div>

      {/* Mobile Floating Menu Button & Slide-Over Header Drawer (< 768px) */}
      {!hideMobileMenuButton && !hasChildManagedHeader && (
        <>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="md:hidden fixed top-2 right-2 z-50 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#160524]/90 border border-[#F6C915]/60 text-[#F6C915] shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-transform"
          >
            <Menu className="w-4 h-4" />
          </button>

          {mobileMenuOpen && (
            <div
              className="md:hidden fixed inset-0 z-[70] flex justify-end bg-black/70 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-label="Game Menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <div
                className="w-[82vw] max-w-xs h-full bg-[#faf7ff] dark:bg-[#0d101b] border-l border-[#4a1259]/25 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden text-xs"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-4 py-3 border-b border-[#4a1259]/20 dark:border-white/15 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src="/brand-logo.png"
                      alt="The Missing Piece"
                      className="w-7 h-7 rounded-lg object-cover border border-amber-500/60 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#2b0938] dark:text-white truncate">
                        {gameTitle}
                      </div>
                      <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 truncate">
                        The Missing Piece
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close menu"
                    className="w-8 h-8 rounded-lg bg-[#efe7fb] dark:bg-white/10 text-[#2b0938] dark:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/interactive-games"
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2 rounded-xl bg-[#efe7fb] dark:bg-[#181d30] border border-[#4a1259]/20 dark:border-white/15 text-[#2b0938] dark:text-slate-100 font-bold text-center"
                    >
                      ← Interactive
                    </Link>
                    <Link
                      to="/"
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2 rounded-xl bg-[#efe7fb] dark:bg-[#181d30] border border-[#4a1259]/20 dark:border-white/15 text-[#2b0938] dark:text-slate-100 font-bold text-center"
                    >
                      Home
                    </Link>
                  </div>

                  {!isRegisteredSignedIn ? (
                    <div className="rounded-xl bg-amber-100/80 dark:bg-[#2b1f0d] border border-amber-600/35 dark:border-amber-400/50 p-3 space-y-2">
                      <div className="font-bold text-amber-900 dark:text-amber-200">
                        Sign in or register to unlock 3 free rounds/day
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            openAuthModal("login");
                          }}
                          className="w-full py-2 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            openAuthModal("register");
                          }}
                          className="w-full py-2 rounded-lg bg-[#26143d] text-amber-200 border border-amber-400/50 font-extrabold cursor-pointer"
                        >
                          Register
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {activeStreamer ? (
                        <div className="rounded-xl bg-emerald-100 dark:bg-[#0c2e24] border border-emerald-600/35 dark:border-emerald-400/50 p-3 space-y-2 text-emerald-900 dark:text-emerald-200">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono font-bold truncate">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                              {activeStreamer.username}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600/15 dark:bg-emerald-500/20">
                              Unlimited
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              clearActiveInteractiveStreamerSession();
                              setMobileMenuOpen(false);
                            }}
                            className="w-full py-1.5 rounded-lg bg-rose-600/15 text-rose-700 dark:text-rose-300 font-bold cursor-pointer"
                          >
                            Switch Stream Key
                          </button>
                        </div>
                      ) : dailyLimit.isUnlimited ? (
                        <div className="rounded-xl bg-emerald-100 dark:bg-[#0c2e24] border border-emerald-600/35 dark:border-emerald-400/50 p-3 text-emerald-900 dark:text-emerald-200 font-bold">
                          Test Bypass Active · Unlimited Rounds
                        </div>
                      ) : (
                        <div className="rounded-xl bg-amber-100/80 dark:bg-[#2b1f0d] border border-amber-600/35 dark:border-amber-400/50 p-3 space-y-2">
                          <div className="font-bold text-amber-900 dark:text-amber-200">
                            {dailyLimit.remaining > 0
                              ? `Free Play: ${dailyLimit.remaining}/${dailyLimit.limit} rounds left today`
                              : `Daily Limit Reached (0/${dailyLimit.limit} left)`}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              setErrorMsg(null);
                              setShowKeyModal(true);
                            }}
                            className="w-full py-2 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                          >
                            🔑 Enter Stream Key
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openAuthModal("login");
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#f0e6fb] dark:bg-[#26143d] border border-[#4a1259]/30 dark:border-purple-400/45 text-[#2b0938] dark:text-purple-100 font-bold cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <UserProfileIcon user={siteUser} className="w-4 h-4 shrink-0" />
                          <span className="truncate">
                            {`${siteUser.displayName}${siteUser.linkedTikTokHandle ? ` (${normalizeTikTokHandle(siteUser.linkedTikTokHandle)})` : ""}`}
                          </span>
                        </span>
                        {profileScores && profileScores.totalPoints > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 dark:bg-[#3b2a0e] dark:text-amber-300 font-mono text-[10px] shrink-0">
                            {profileScores.totalPoints.toLocaleString()} pts
                          </span>
                        )}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAllTimeScope(gameSlug);
                      setShowAllTimeModal(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#F6C915]/25 to-amber-500/20 border border-[#D4A437]/60 text-[#2b0938] dark:text-[#FFE47A] font-extrabold cursor-pointer"
                  >
                    <Trophy className="w-4 h-4 text-amber-600 dark:text-[#F6C915]" />
                    <span>All-Time Scoreboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#efe7fb] dark:bg-[#181d30] border border-[#4a1259]/25 dark:border-white/15 text-[#2b0938] dark:text-amber-300 font-bold cursor-pointer"
                  >
                    {darkMode ? (
                      <>
                        <Sun className="w-4 h-4" /> Switch to Light Mode
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4" /> Switch to Dark Mode
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Docked Stream Gate footer inside the unified MobileHeaderDrawer when a child game has its own header */}
      {isRegisteredSignedIn && !hideMobileMenuButton && hasChildManagedHeader && unifiedDrawerOpen && (
        <div className="md:hidden fixed bottom-0 right-0 w-[min(340px,88vw)] h-[132px] z-[46] border-t border-[#D4A437]/35 bg-[#faf7ff] dark:bg-[#160524] px-3 py-2.5 flex flex-col justify-between gap-2 text-[11px] shadow-[0_-6px_20px_rgba(0,0,0,0.25)]">
          <div className="flex items-center justify-between gap-2">
            {activeStreamer ? (
              <>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-700 dark:text-emerald-300 truncate">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  {activeStreamer.username}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearActiveInteractiveStreamerSession();
                    window.dispatchEvent(new Event("close-mp-mobile-header-drawer"));
                  }}
                  className="px-2 py-1 rounded-lg bg-rose-600/15 text-rose-700 dark:text-rose-300 font-bold cursor-pointer shrink-0"
                >
                  Switch Key
                </button>
              </>
            ) : (
              <>
                <span className="font-bold text-amber-800 dark:text-amber-300 truncate">
                  {dailyLimit.remaining > 0
                    ? `Free: ${dailyLimit.remaining}/${dailyLimit.limit} left`
                    : `Limit reached (0/${dailyLimit.limit})`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new Event("close-mp-mobile-header-drawer"));
                    setErrorMsg(null);
                    setShowKeyModal(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer shrink-0"
                >
                  🔑 Stream Key
                </button>
              </>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <Link
              to="/interactive-games"
              onClick={() =>
                window.dispatchEvent(new Event("close-mp-mobile-header-drawer"))
              }
              className="px-1.5 py-1.5 rounded-lg bg-[#efe7fb] dark:bg-[#181d30] border border-[#4a1259]/20 dark:border-white/15 text-[#2b0938] dark:text-slate-100 font-bold text-center truncate"
            >
              ← Games
            </Link>
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new Event("close-mp-mobile-header-drawer"));
                setAllTimeScope(gameSlug);
                setShowAllTimeModal(true);
              }}
              className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-[#F6C915]/20 border border-[#D4A437]/55 text-[#2b0938] dark:text-[#FFE47A] font-extrabold truncate cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915] shrink-0" />
              <span className="truncate">All-Time</span>
            </button>
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new Event("close-mp-mobile-header-drawer"));
                openAuthModal("login");
              }}
              className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-[#f0e6fb] dark:bg-[#26143d] border border-[#4a1259]/25 dark:border-purple-400/40 text-[#2b0938] dark:text-purple-100 font-bold truncate cursor-pointer"
            >
              <UserProfileIcon user={siteUser} className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{siteUser.displayName}</span>
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-[#efe7fb] dark:bg-[#181d30] border border-[#4a1259]/20 dark:border-white/15 text-[#2b0938] dark:text-amber-300 font-bold cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? "Light" : "Dark"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Account Gate, Daily Limit Wall, or Game Area */}
      {!authReady ? (
        <div className="flex-1 flex items-center justify-center p-6 bg-radial from-purple-200/40 via-[#f7f3fc] to-[#f7f3fc] dark:from-purple-950/40 dark:via-[#08090f] dark:to-[#08090f]">
          <div className="flex flex-col items-center gap-3 text-center">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-12 h-12 rounded-xl border border-amber-400/60 object-cover animate-pulse"
            />
            <p className="text-sm font-bold text-[#2b0938] dark:text-amber-300">
              Checking your account…
            </p>
          </div>
        </div>
      ) : !isRegisteredSignedIn ? (
        <div className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-radial from-purple-200/50 via-[#f7f3fc] to-[#f7f3fc] dark:from-purple-950/40 dark:via-[#08090f] dark:to-[#08090f]">
          {renderAuthRequiredCard()}
        </div>
      ) : showLimitWall && !activeStreamer ? (
        <div className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-radial from-purple-200/50 via-[#f7f3fc] to-[#f7f3fc] dark:from-purple-950/40 dark:via-[#08090f] dark:to-[#08090f]">
          {renderKeyCard(true)}
        </div>
      ) : (
        <div
          className={`relative z-10 flex-1 flex flex-col ${
            compactMobileHeader ? "min-h-0 overflow-hidden sm:overflow-visible" : ""
          }`}
        >
          {children}
        </div>
      )}

      {/* Optional Stream Key Modal for signed-in non-key users who want to unlock unlimited play early */}
      {isRegisteredSignedIn && showKeyModal && !activeStreamer && !showLimitWall && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          {renderKeyCard(false)}
        </div>
      )}

      <Suspense fallback={null}>
        {showAdminModal && (
          <AdminPortalModal
            isOpen={showAdminModal}
            onClose={() => setShowAdminModal(false)}
          />
        )}
        {showProfileModal && (
          <UnifiedAuthModal
            isOpen={showProfileModal}
            onClose={() => setShowProfileModal(false)}
            initialTab="account"
            initialAuthMode={authModalMode}
            user={siteUser}
          />
        )}
        {showAllTimeModal && (
          <InteractiveAllTimeModal
            isOpen={showAllTimeModal}
            onClose={() => setShowAllTimeModal(false)}
            initialScope={allTimeScope}
            broadcastToOverlay={{
              gameId: gameSlug,
              streamer: activeStreamer?.username || liveChatBridge.getStatus().username || undefined,
            }}
          />
        )}
      </Suspense>
      <FreeRoundPromoSplash
        isOpen={Boolean(promoSplash)}
        triggeredAt={promoSplash?.triggeredAt}
        durationMs={promoSplash?.durationMs}
      />
    </div>
  );
}
