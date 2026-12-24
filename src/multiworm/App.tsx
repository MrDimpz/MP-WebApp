import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Moon,
  Radio,
  Sun,
  Trophy,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { triggerVictoryConfetti } from '@/lib/confetti';
import {
  getLocalTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import {
  getActiveInteractiveStreamerSession,
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import { recordInteractiveWin } from '@/lib/interactive-win-tally';
import {
  attachResilientChatListeners,
  createEventDeduplicator,
  forceReconnectBridge,
  liveChatBridge,
  triggerResilientConnect,
} from '@/lib/live-chat-bridge';
import { useOverlayConfig, useOverlaySync } from '@/lib/live-overlay';
import { ensurePublicLoadoutsLoaded } from '@/lib/shortfuse-cosmetics';
import { useSiteTheme } from '@/lib/site-theme';
import {
  captureLiveTikTokPlayerAvatar,
  creditInteractiveScoreByTikTokHandle,
  getCleanDisplayName,
  getLiveConnectionSessionId,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { HostControlPanel, type WsBridgeStatus } from './components/HostControlPanel';
import { MW_FIXED_DT, multiWormEngine } from './engine';
import type { MultiWormHostHudSnapshot, MultiWormOverlaySnapshot } from './types';

const STORAGE_KEY_LIVE_HANDLE = 'multiworm_live_handle_v1';

declare global {
  interface Window {
    handleTikTokChat?: (
      nickname: string,
      message: string,
      avatarUrl?: string | null
    ) => void;
  }
}

export default function MultiWormApp() {
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;
  const isTransparentOverlay = isOverlay && overlayConfig.bg === 'transparent';

  const { user: currentUser } = useUnifiedAuth();
  const dailyStreak = useDailyStreak('multiworm');
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const { activeStreamer: activeStreamerSession } = useInteractiveAuthStore();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [focusArena, setFocusArena] = useState(false);
  const [hud, setHud] = useState<MultiWormHostHudSnapshot>(() =>
    multiWormEngine.getHostHudSnapshot()
  );

  // Built-in Missing Piece TikTok LIVE bridge state
  const [liveHandle, setLiveHandle] = useState<string>(() => {
    const fromSession = getActiveInteractiveStreamerSession()?.username || '';
    if (fromSession) return fromSession;
    try {
      return localStorage.getItem(STORAGE_KEY_LIVE_HANDLE) || '';
    } catch {
      return '';
    }
  });
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [isLiveConnecting, setIsLiveConnecting] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const liveSessionId = useMemo(
    () => getLiveConnectionSessionId('multiworm'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUser?.uid, activeStreamerSession?.username]
  );

  // Optional external TikFinity / local WebSocket bridge state
  const [wsUrl, setWsUrl] = useState('ws://localhost:21213/');
  const [wsStatus, setWsStatus] = useState<WsBridgeStatus>('DISCONNECTED');
  const wsRef = useRef<WebSocket | null>(null);

  // Canvas & overlay sync snapshot state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [overlaySnapshot, setOverlaySnapshot] = useState<MultiWormOverlaySnapshot | null>(() =>
    isOverlay ? null : multiWormEngine.exportOverlaySnapshot()
  );
  const realViewerKeysRef = useRef<Set<string>>(new Set());

  // Sync overlay mode flag into engine
  useEffect(() => {
    multiWormEngine.setOverlayMode(isOverlay);
  }, [isOverlay]);

  // Persist liveHandle
  useEffect(() => {
    if (isOverlay) return;
    try {
      localStorage.setItem(STORAGE_KEY_LIVE_HANDLE, liveHandle);
    } catch {
      // ignore storage errors
    }
  }, [liveHandle, isOverlay]);

  // Subscribe to host HUD updates
  useEffect(() => {
    if (isOverlay) return;
    return multiWormEngine.subscribeHud((snap) => {
      setHud(snap);
    });
  }, [isOverlay]);

  // Expose global window.handleTikTokChat hook for external scripts / OBS browser console
  useEffect(() => {
    if (isOverlay) return;
    window.handleTikTokChat = (nickname, message, avatarUrl = null) => {
      multiWormEngine.handleTikTokChat(nickname, message, avatarUrl);
    };
    return () => {
      if (window.handleTikTokChat) {
        delete window.handleTikTokChat;
      }
    };
  }, [isOverlay]);

  // Preload viewer Avatar Shop tombstones so player graves appear immediately
  useEffect(() => {
    void ensurePublicLoadoutsLoaded();
  }, []);

  // Wire platform Victory, Daily Limits, Daily Streak, All-Time & TikTok account score crediting
  useEffect(() => {
    if (isOverlay) {
      multiWormEngine.onVictoryCallback = null;
      multiWormEngine.onBeforeNextRoundCallback = null;
      return;
    }

    multiWormEngine.onVictoryCallback = (winner, _round, matchNumber, _isDraw, players) => {
      triggerVictoryConfetti();
      recordInteractiveRoundCompleted('multiworm', `multiworm-match-${matchNumber}`);
      recordDailyPuzzleSolved('multiworm', getLocalTodayDateStr());

      const winTeamIdx = multiWormEngine.winningTeamIndex;
      if (winTeamIdx !== null) {
        const winningTeamSurvivors = players.filter((p) => p.alive && p.teamIndex === winTeamIdx);
        winningTeamSurvivors.forEach((p) => {
          recordInteractiveWin('multiworm', p.nickname, p.avatarUrl || undefined);
        });
      } else if (winner) {
        recordInteractiveWin('multiworm', winner.nickname, winner.avatarUrl || undefined);
      }

      // Credit real viewers (winning team / winner + top killers) to linked Missing Piece accounts
      const isPlayerWinner = (p: (typeof players)[number]) =>
        winTeamIdx !== null
          ? p.alive && p.teamIndex === winTeamIdx
          : Boolean(winner && p.id === winner.id);

      const rankedReal = players
        .filter((p) => !p.isBot && realViewerKeysRef.current.has(p.key))
        .sort((a, b) => {
          const aWin = isPlayerWinner(a) ? 1 : 0;
          const bWin = isPlayerWinner(b) ? 1 : 0;
          if (aWin !== bWin) return bWin - aWin;
          return b.kills - a.kills;
        });

      rankedReal.slice(0, 8).forEach((p, idx) => {
        const won = isPlayerWinner(p);
        const pts = (won ? 150 : 30) + p.kills * 25;
        creditInteractiveScoreByTikTokHandle({
          tiktokUsername: p.tiktokUsername || p.nickname,
          gameId: 'multiworm',
          pointsEarned: pts,
          reason: won
            ? winTeamIdx !== null
              ? `MultiWorm Team Victory (${p.kills} KOs)`
              : `MultiWorm Victory Royale (${p.kills} KOs)`
            : `MultiWorm #${idx + 1} (${p.kills} KOs)`,
        });
      });
    };

    multiWormEngine.onBeforeNextRoundCallback = (token) => {
      return tryConsumeOrCheckNextRound('multiworm', token);
    };

    return () => {
      multiWormEngine.onVictoryCallback = null;
      multiWormEngine.onBeforeNextRoundCallback = null;
    };
  }, [isOverlay]);

  // Fixed-timestep 60fps simulation & high-DPI canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let lastOverlayPushAt = 0;

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      accumulator += Math.min(rawDt, 0.1);

      while (accumulator >= MW_FIXED_DT) {
        multiWormEngine.updatePhysics(MW_FIXED_DT);
        accumulator -= MW_FIXED_DT;
      }

      if (!isOverlay) {
        multiWormEngine.flushHudSubscribers(false);

        const pushIntervalMs =
          multiWormEngine.phase === 'FIRING' ||
          multiWormEngine.rockets.length > 0 ||
          Boolean(multiWormEngine.tutorial?.active) ||
          multiWormEngine.players.some((p) => p.alive && p.falling)
            ? 75
            : 260;
        if (now - lastOverlayPushAt >= pushIntervalMs) {
          lastOverlayPushAt = now;
          setOverlaySnapshot(multiWormEngine.exportOverlaySnapshot());
        }
      }

      if (canvasRef.current) {
        multiWormEngine.render(canvasRef.current);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isOverlay]);

  // Live Overlay Sync (Host emits -> Overlay applies)
  const handleSyncedState = useCallback(
    (incoming: MultiWormOverlaySnapshot) => {
      if (!isOverlay) return;
      multiWormEngine.applyOverlaySnapshot(incoming);
    },
    [isOverlay]
  );

  useOverlaySync<MultiWormOverlaySnapshot>({
    gameId: 'multiworm',
    streamer: liveHandle || activeStreamerSession?.username || overlayConfig.streamer,
    channel: overlayConfig.channel,
    isOverlay,
    localState: isOverlay ? null : overlaySnapshot,
    onSyncedState: handleSyncedState,
  });

  // Ingest real TikTok chat messages into MultiWorm
  const handleIncomingRealChat = useCallback(
    (nickname: string, message: string, avatarUrl?: string | null, uniqueId?: string) => {
      if (isOverlay) return;
      const cleanName = (nickname || uniqueId || 'Viewer').trim().replace(/^@+/, '');
      const cleanHandle = (uniqueId || nickname || cleanName).trim().replace(/^@+/, '');
      if (!cleanName || !message.trim()) return;
      realViewerKeysRef.current.add(cleanName.toLowerCase());
      if (avatarUrl) {
        captureLiveTikTokPlayerAvatar(cleanHandle, avatarUrl);
      }
      multiWormEngine.handleTikTokChat(cleanName, message, avatarUrl || null, cleanHandle);
    },
    [isOverlay]
  );

  // Built-in Missing Piece TikTok LIVE chat bridge listener
  useEffect(() => {
    if (isOverlay) return;
    liveChatBridge.setActiveGame('multiworm');
    const deduplicator = createEventDeduplicator();

    const detach = attachResilientChatListeners({
      gameId: 'multiworm',
      deduplicator,
      onChat: (ev) => {
        handleIncomingRealChat(
          ev.nickname || ev.uniqueId || 'Viewer',
          ev.comment || '',
          ev.profilePictureUrl || ev.avatar || null,
          ev.uniqueId || ev.username
        );
      },
      onStatus: (status) => {
        const active = Boolean(status.connected);
        setIsLiveConnected(active);
        setIsLiveConnecting(Boolean(status.reconnecting));
        if (status.error) {
          setLiveError(status.error);
        } else if (active) {
          setLiveError(null);
        }
      },
    });

    return () => {
      detach();
    };
  }, [isOverlay, handleIncomingRealChat]);

  const handleConnectLive = useCallback(() => {
    const cleaned = liveHandle.trim().replace(/^@+/, '');
    if (!cleaned) return;
    setLiveError(null);
    setIsLiveConnecting(true);
    touchActiveInteractiveStreamerSession();
    triggerResilientConnect(null, {
      username: cleaned,
      gameId: 'multiworm',
      sessionId: liveSessionId,
    });
  }, [liveHandle, liveSessionId]);

  const handleDisconnectLive = useCallback(() => {
    setIsLiveConnected(false);
    setIsLiveConnecting(false);
    void liveChatBridge.disconnectStream('multiworm', liveSessionId);
  }, [liveSessionId]);

  const handleForceReconnectLive = useCallback(() => {
    const cleaned = liveHandle.trim().replace(/^@+/, '');
    if (!cleaned) return;
    setLiveError(null);
    setIsLiveConnecting(true);
    forceReconnectBridge(null, {
      username: cleaned,
      gameId: 'multiworm',
      sessionId: liveSessionId,
    });
  }, [liveHandle, liveSessionId]);

  // External TikFinity / Local WebSocket Bridge
  const disconnectWs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      wsRef.current.onclose = null;
      try {
        wsRef.current.close();
      } catch {
        // ignore close errors
      }
      wsRef.current = null;
    }
    setWsStatus('DISCONNECTED');
  }, []);

  const toggleWsBridge = useCallback(() => {
    if (wsRef.current) {
      disconnectWs();
      return;
    }
    const trimmed = wsUrl.trim();
    if (!trimmed) return;
    setWsStatus('CONNECTING');
    try {
      const ws = new WebSocket(trimmed);
      wsRef.current = ws;
      ws.onopen = () => {
        setWsStatus('CONNECTED');
        multiWormEngine.addChatEntry('Bridge', 'External WebSocket connected', 'info');
      };
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data || '{}'));
          const data =
            payload && payload.data && typeof payload.data === 'object' ? payload.data : payload;
          if (payload?.event && payload.event !== 'chat' && !data.message && !data.comment) {
            return;
          }
          const nickname = data.nickname || data.username || data.uniqueId || data.user;
          const uniqueId = data.uniqueId || data.username || nickname;
          const message = data.message || data.comment || data.text;
          const avatarUrl =
            data.profilePictureUrl ||
            data.avatarUrl ||
            data.avatar ||
            data.profilePic ||
            data.userProfilePic ||
            null;
          if (nickname && message) {
            handleIncomingRealChat(String(nickname), String(message), avatarUrl, String(uniqueId || nickname));
          }
        } catch {
          // ignore non-JSON frames
        }
      };
      ws.onerror = () => {
        setWsStatus('ERROR');
      };
      ws.onclose = () => {
        wsRef.current = null;
        setWsStatus((prev) => (prev === 'ERROR' ? 'ERROR' : 'DISCONNECTED'));
      };
    } catch {
      setWsStatus('ERROR');
    }
  }, [wsUrl, disconnectWs, handleIncomingRealChat]);

  useEffect(() => {
    return () => {
      disconnectWs();
    };
  }, [disconnectWs]);

  const memberLabel = getCleanDisplayName(currentUser);

  // ============================================================
  // PURE FRAMELESS 715×760 TIKTOK LIVE STUDIO OVERLAY VIEW
  // ============================================================
  if (isOverlay) {
    return (
      <main
        aria-label="MultiWorm LIVE Studio Overlay"
        className={`h-screen w-screen overflow-hidden flex items-center justify-center ${
          isTransparentOverlay ? 'bg-transparent' : 'bg-[#160524]'
        }`}
      >
        <div className="relative h-full w-full flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            className="block max-w-full max-h-full aspect-[715/760] h-full w-auto object-contain rounded-xl border border-[#D4A437]/45 shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
            aria-label="MultiWorm destructible artillery arena"
          />
        </div>
      </main>
    );
  }

  // ============================================================
  // FULL HOST STUDIO VIEW (MISSING PIECE BRANDING & COLOURS)
  // ============================================================
  return (
    <main
      aria-label="MultiWorm Live Host Studio"
      className="min-h-screen lg:h-screen w-full lg:overflow-hidden flex flex-col pt-[100px] md:pt-0 bg-[#F5EEFC] dark:bg-[#140421] text-[#1D0830] dark:text-[#F5F3F7]"
    >
      {/* Top Studio Header Bar */}
      <header className="relative z-40 shrink-0 w-full bg-white/95 dark:bg-[#160524]/95 backdrop-blur-md border-b border-[#E3D4F4] dark:border-[#F6C915]/20 px-2.5 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/interactive-games"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#4C266D] dark:text-[#F6C915] text-xs font-bold transition-colors shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Interactive Games</span>
            <span className="sm:hidden">Back</span>
          </Link>

          <div className="hidden md:flex items-center gap-2 min-w-0 pl-1">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-6 h-6 rounded-md object-contain bg-[#2B0938] p-0.5 border border-[#F6C915]/35 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <p className="text-xs font-black tracking-tight text-[#2B0938] dark:text-white truncate">
                MULTI<span className="text-[#9A6E00] dark:text-[#F6C915]">WORM</span>
              </p>
              <p className="text-[9px] font-bold tracking-widest uppercase text-[#6B4A8A] dark:text-[#E2C9F2]/60 truncate">
                The Missing Piece · Live Artillery
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap ${
              isLiveConnected
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-[#F4ECFC] dark:bg-[#2B0938] border-[#D7C4EC] dark:border-[#F6C915]/25 text-[#5A2D82] dark:text-[#D6CBE2]'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${isLiveConnected ? 'animate-pulse' : ''}`} />
            <span>
              {isLiveConnected && liveHandle ? `@${liveHandle.replace(/^@+/, '')}` : 'TikTok Ready'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setFocusArena((v) => !v)}
            title={focusArena ? 'Show Host Controls' : 'Focus Arena (Hide Host Panel)'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#4C266D] dark:text-[#F6C915] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            {focusArena ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline">{focusArena ? 'Show Panel' : 'Focus Arena'}</span>
          </button>

          <LiveOverlayButton
            gameTitle="MultiWorm"
            gameSlug="multiworm"
            streamerHandle={liveHandle || activeStreamerSession?.username || ''}
            recommendedSize="715 × 760 or 1430 × 1520"
            label="LIVE Overlay"
          />

          <DailyStreakBadge
            streak={dailyStreak.streak}
            solvedToday={dailyStreak.solvedToday}
            variant={darkMode ? 'amber-dark' : 'amber-light'}
            compact
          />

          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('open-interactive-all-time-scoreboard', {
                  detail: { scope: 'multiworm' },
                })
              )
            }
            title="Open MultiWorm All-Time Scoreboard"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2B0938] hover:bg-[#3A0F4D] border border-[#F6C915]/55 text-[#F6C915] text-xs font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">All-Time</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#4C266D] dark:text-[#F6C915] transition-colors cursor-pointer shrink-0"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#F6C915]/30 text-[#2B0938] dark:text-white text-xs font-bold transition-colors cursor-pointer max-w-[140px]"
            title="Account & Interactive Scores"
          >
            <UserProfileIcon
              user={currentUser}
              className="w-4 h-4 text-[#9A6E00] dark:text-[#F6C915] shrink-0"
            />
            <span className="truncate hidden sm:inline">{memberLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Left/Center 715:760 Arena + Right Host Control Panel */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* Arena Stage */}
        <section className="relative flex-none lg:flex-1 lg:min-h-0 flex items-center justify-center p-2 sm:p-4 overflow-hidden bg-gradient-to-b from-[#dcece2] via-[#eef6f1] to-[#d4e8dc] dark:from-[#061810] dark:via-[#0b2a1c] dark:to-[#04110b]">
          {/* Subtle Missing Piece Emblem Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <img
              src="/assets/aistudio/3d_logo_944e5372.png"
              alt=""
              className="w-[420px] h-[420px] object-contain opacity-10 select-none"
            />
          </div>

          <div className="relative z-10 w-full lg:h-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="block w-full max-w-[540px] lg:max-w-full lg:max-h-full aspect-[715/760] h-auto lg:h-full lg:w-auto object-contain rounded-2xl border-2 border-[#D4A437]/75 shadow-[0_20px_56px_rgba(4,20,13,0.52)]"
              aria-label="MultiWorm 2D destructible terrain artillery battle arena"
            />
          </div>
        </section>

        {/* Host Control Panel */}
        {!focusArena && (
          <HostControlPanel
            hud={hud}
            liveHandle={liveHandle}
            isLiveConnected={isLiveConnected}
            isLiveConnecting={isLiveConnecting}
            liveError={liveError}
            onLiveHandleChange={setLiveHandle}
            onConnectLive={handleConnectLive}
            onDisconnectLive={handleDisconnectLive}
            onForceReconnectLive={handleForceReconnectLive}
            wsUrl={wsUrl}
            wsStatus={wsStatus}
            onWsUrlChange={setWsUrl}
            onToggleWs={toggleWsBridge}
            onStartAiming={() => multiWormEngine.startAimingPhase()}
            onFireNow={() => multiWormEngine.startFiringPhase(false)}
            onNextRound={() => multiWormEngine.nextRound()}
            onNewGame={() => multiWormEngine.newGame(false)}
            onRegenTerrain={() => multiWormEngine.regenerateTerrainOnly(false)}
            onAddBot={() => multiWormEngine.addBot(false)}
            onAdd10Bots={() => multiWormEngine.addMultipleBots(10)}
            onRandomizeAims={() => multiWormEngine.randomizeAllBotAims()}
            onClearLobby={() => multiWormEngine.clearLobby()}
            onUpdateSettings={(patch) => multiWormEngine.updateSettings(patch)}
            onSimulateChat={(nick, msg) => multiWormEngine.handleTikTokChat(nick, msg, null)}
            onStartTutorial={() => multiWormEngine.startTutorialDemo()}
            onStopTutorial={() => multiWormEngine.stopTutorialDemo()}
            onTutorialStep={(idx) => multiWormEngine.setTutorialStep(idx)}
            onTutorialPrev={() => multiWormEngine.prevTutorialStep()}
            onTutorialNext={() => multiWormEngine.nextTutorialStep()}
            onTutorialReplay={() => multiWormEngine.replayTutorialStep()}
          />
        )}
      </div>

      {/* Unified Account Modal */}
      <UnifiedAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        user={currentUser}
        initialTab="account"
      />
    </main>
  );
}
