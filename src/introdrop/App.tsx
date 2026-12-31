import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Disc3,
  ListMusic,
  PlayCircle,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { useInteractiveAuthStore } from '@/lib/interactive-key-auth';
import { useOverlayConfig, useOverlaySync } from '@/lib/live-overlay';
import {
  recordInteractiveRoundCompleted,
  tryConsumeOrCheckNextRound,
} from '@/lib/interactive-daily-limits';
import { recordDailyPuzzleSolved } from '@/lib/daily-streak';
import { getInteractiveWinCount } from '@/lib/interactive-win-tally';
import './introdrop.css';

import { STARTER_PACKS } from './data/starterPacks';
import { useAudioClipEngine } from './hooks/useAudioClipEngine';
import { useTikTokQuiz } from './hooks/useTikTokQuiz';
import type {
  AppTab,
  GameSettings,
  IntroDropOverlaySnapshot,
  QuizPack,
  QuizTrack,
  RoundResult,
  ToastNotice,
} from './types/quiz';
import {
  INTRODROP_ADMIN_PACKS_UPDATED_EVENT,
  fetchAdminIntroDropPacks,
} from './utils/adminPacksApi';
import { runSequentialTrackLookup, searchTrackOnITunes } from './utils/itunesJsonp';
import { SONGS_PER_ROUND, prepareRandomizedPackOrder } from './utils/roundDeck';
import { playStudioFx } from './utils/soundFx';
import {
  loadActivePackId,
  loadActivePackSnapshot,
  loadSettings,
  saveActivePackId,
  saveActivePackSnapshot,
  saveSettingsToStorage,
} from './utils/storage';
import { LivePlayView, type LiveStageSyncState } from './components/LivePlayView';
import { StreamerPlaylistsView } from './components/StreamerPlaylistsView';
import { ScoreboardView } from './components/ScoreboardView';
import { SettingsView } from './components/SettingsView';
import { OverlayStage } from './components/OverlayStage';

function clonePack(pack: QuizPack): QuizPack {
  return {
    ...pack,
    tracks: pack.tracks.map((t) => ({
      ...t,
      selectedMatch: t.selectedMatch ? { ...t.selectedMatch } : null,
      alternatives: [...t.alternatives],
    })),
  };
}

export default function IntroDropApp() {
  const overlayConfig = useOverlayConfig();
  const isOverlay = overlayConfig.isOverlay;
  const { activeStreamer } = useInteractiveAuthStore();

  const [activeTab, setActiveTab] = useState<AppTab>('play');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [adminPacks, setAdminPacks] = useState<QuizPack[]>([]);
  const [isLoadingAdminPacks, setIsLoadingAdminPacks] = useState(false);
  // Streamer-imported playlists live strictly in memory and are cleared when the game closes
  const [tempPacks, setTempPacks] = useState<QuizPack[]>([]);
  const [activePack, setActivePack] = useState<QuizPack>(() => {
    const snap = loadActivePackSnapshot();
    if (
      snap &&
      snap.tracks.length > 0 &&
      !snap.isTemporary &&
      !snap.id.startsWith('temp-')
    ) {
      return prepareRandomizedPackOrder(snap, false);
    }
    const savedId = loadActivePackId();
    const match =
      STARTER_PACKS.find((p) => p.id === savedId) ||
      STARTER_PACKS[0];
    return prepareRandomizedPackOrder(clonePack(match), false);
  });

  const [roundSeed, setRoundSeed] = useState(1);
  const [autoOpenVoteSignal, setAutoOpenVoteSignal] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [sessionScore, setSessionScore] = useState(0);
  const [sessionStreak, setSessionStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const [isBatchFetching, setIsBatchFetching] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    completed: number;
    total: number;
    label: string;
  } | null>(null);
  const activePackRef = useRef(activePack);
  activePackRef.current = activePack;
  const fetchAbortRef = useRef<AbortController | null>(null);
  const autoFetchedInitialRef = useRef(false);

  // Synced overlay state
  const [stageSync, setStageSync] = useState<LiveStageSyncState>({
    trackNumber: 1,
    totalTracks: Math.min(SONGS_PER_ROUND, activePack.tracks.length),
    clipDuration: settings.heardleMode ? 1 : settings.defaultClipDuration,
    isRevealed: false,
    roundOutcome: 'idle',
    revealedTitle: '',
    revealedArtist: '',
    revealedAlbum: '',
    revealedYear: '',
    artworkUrl: '',
    liveGuessLeft: null,
    liveTimerPhase: 'idle',
    firstCorrectDelayLeft: null,
    autoAdvanceLeft: null,
    nextRoundVote: null,
    setFinale: null,
  });
  const [syncedOverlaySnapshot, setSyncedOverlaySnapshot] =
    useState<IntroDropOverlaySnapshot | null>(null);

  const notify = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const audioEngine = useAudioClipEngine(settings.volume);

  const tiktokQuiz = useTikTokQuiz({
    isOverlay,
    onWinner: (winner) => {
      playStudioFx('correct', settings.soundFxEnabled);
      if (winner.rank === 1) {
        notify(
          settings.heardleMode
            ? `🏆 Song Winner: ${winner.nickname} (+${winner.totalPointsAwarded} pts) — 4s lag window open!`
            : `🏆 1st Correct: ${winner.nickname} (+${winner.totalPointsAwarded} pts)!`,
          'success'
        );
      }
    },
  });

  // Persist settings
  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettingsToStorage(next);
      return next;
    });
  }, []);

  // Load permanent admin-created packs from server and refresh when Site Admin Panel saves or tab focuses
  const refreshAdminPacks = useCallback(async () => {
    if (isOverlay) return;
    setIsLoadingAdminPacks(true);
    try {
      const packs = await fetchAdminIntroDropPacks();
      setAdminPacks(packs);
      setActivePack((current) => {
        if (!current.isAdminPack) return current;
        const latest = packs.find((p) => p.id === current.id);
        if (!latest) return current;
        if (latest.updatedAt !== current.updatedAt || latest.tracks.length !== current.tracks.length) {
          return prepareRandomizedPackOrder(clonePack(latest), false);
        }
        return current;
      });
    } finally {
      setIsLoadingAdminPacks(false);
    }
  }, [isOverlay]);

  const lastAdminRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    if (isOverlay) return;
    lastAdminRefreshAtRef.current = Date.now();
    void refreshAdminPacks();
    const onUpdated = () => {
      lastAdminRefreshAtRef.current = Date.now();
      void refreshAdminPacks();
    };
    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastAdminRefreshAtRef.current < 60_000) return;
      lastAdminRefreshAtRef.current = now;
      void refreshAdminPacks();
    };
    window.addEventListener(INTRODROP_ADMIN_PACKS_UPDATED_EVENT, onUpdated);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener(INTRODROP_ADMIN_PACKS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [isOverlay, refreshAdminPacks]);

  // Debounced persistence of active pack snapshot (prevents 50+ synchronous JSON.stringify writes during batch sync)
  useEffect(() => {
    if (isOverlay) return;
    if (activePack.isTemporary || activePack.id.startsWith('temp-')) return;
    const timer = window.setTimeout(() => {
      saveActivePackId(activePack.id);
      saveActivePackSnapshot(activePack);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [activePack, isOverlay]);

  const cancelBatchFetch = useCallback(() => {
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
    setIsBatchFetching(false);
    setBatchProgress(null);
  }, []);

  const startBatchFetch = useCallback(
    async (packOverride?: QuizPack) => {
      const targetPack = packOverride ?? activePackRef.current;
      const needsLookup = targetPack.tracks.filter(
        (t) => t.status !== 'matched' || !t.selectedMatch?.previewUrl
      );
      if (needsLookup.length === 0) {
        notify('All tracks in this pack already have iTunes audio previews!', 'success');
        return;
      }

      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      setIsBatchFetching(true);
      setBatchProgress({ completed: 0, total: needsLookup.length, label: 'Loading audio clips…' });

      // Coalesce background track patches so active gameplay & answer timers are not thrashed by 100+ re-renders
      const pendingPatches = new Map<string, Partial<QuizTrack>>();
      let flushTimer: number | null = null;
      let lastProgressAt = 0;
      let hasUnlockedPlayable = targetPack.tracks.some((t) => Boolean(t.selectedMatch?.previewUrl));

      const flushPendingPatches = () => {
        if (flushTimer !== null) {
          window.clearTimeout(flushTimer);
          flushTimer = null;
        }
        if (pendingPatches.size === 0) return;
        const batch = new Map(pendingPatches);
        pendingPatches.clear();
        setActivePack((prev) => {
          if (prev.id !== targetPack.id) return prev;
          return {
            ...prev,
            tracks: prev.tracks.map((t) => {
              const p = batch.get(t.id);
              return p ? { ...t, ...p } : t;
            }),
          };
        });
        if (targetPack.isTemporary) {
          setTempPacks((prev) =>
            prev.map((tp) =>
              tp.id === targetPack.id
                ? {
                    ...tp,
                    tracks: tp.tracks.map((t) => {
                      const p = batch.get(t.id);
                      return p ? { ...t, ...p } : t;
                    }),
                  }
                : tp
            )
          );
        }
      };

      try {
        const outcome = await runSequentialTrackLookup(
          targetPack.tracks,
          settings.country,
          settings.fetchDelayMs,
          {
            signal: controller.signal,
            onProgress: (completed, total, label) => {
              const now = Date.now();
              if (!hasUnlockedPlayable || completed >= total || now - lastProgressAt >= 500) {
                lastProgressAt = now;
                setBatchProgress({ completed, total, label });
              }
            },
            onTrackUpdate: (trackId, patch) => {
              // Skip transient 'searching' updates once the pack already has playable songs
              if (hasUnlockedPlayable && patch.status === 'searching' && !patch.selectedMatch) {
                return;
              }
              const prevPatch = pendingPatches.get(trackId);
              pendingPatches.set(trackId, prevPatch ? { ...prevPatch, ...patch } : patch);

              if (!hasUnlockedPlayable && patch.selectedMatch?.previewUrl) {
                hasUnlockedPlayable = true;
                flushPendingPatches();
                return;
              }
              if (flushTimer === null) {
                flushTimer = window.setTimeout(flushPendingPatches, 650);
              }
            },
          }
        );

        flushPendingPatches();

        if (!outcome.cancelled) {
          notify(
            `Audio sync done: ${outcome.matched} matched${
              outcome.lowConfidence ? `, ${outcome.lowConfidence} to review` : ''
            }${outcome.failed ? `, ${outcome.failed} unavailable` : ''}.`,
            outcome.matched > 0 ? 'success' : 'warning'
          );
        }
      } finally {
        flushPendingPatches();
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
          setIsBatchFetching(false);
          setBatchProgress(null);
        }
      }
    },
    [notify, settings.country, settings.fetchDelayMs]
  );

  const handleRefreshTrackPreview = useCallback(
    async (trackId: string): Promise<string | null> => {
      const target = activePackRef.current.tracks.find((t) => t.id === trackId);
      if (!target) return null;
      const outcome = await searchTrackOnITunes(
        target.queryArtist,
        target.queryTitle,
        settings.country,
        { bypassCache: true }
      );
      if (outcome.selectedMatch?.previewUrl) {
        setActivePack((prev) => ({
          ...prev,
          tracks: prev.tracks.map((t) =>
            t.id === trackId
              ? {
                  ...t,
                  status: outcome.status,
                  selectedMatch: outcome.selectedMatch,
                  alternatives: outcome.alternatives,
                  statusNote: outcome.statusNote,
                }
              : t
          ),
        }));
        return outcome.selectedMatch.previewUrl;
      }
      return null;
    },
    [settings.country]
  );

  // Auto-fetch starter pack previews on first visit so user can immediately press Play
  useEffect(() => {
    if (isOverlay || autoFetchedInitialRef.current) return;
    autoFetchedInitialRef.current = true;
    const hasPlayable = activePack.tracks.some((t) => Boolean(t.selectedMatch?.previewUrl));
    if (!hasPlayable && activePack.tracks.length > 0) {
      void startBatchFetch(activePack);
    }
  }, [activePack, isOverlay, startBatchFetch]);

  const stopAudio = audioEngine.stop;
  const resetTikTokSessionStandings = tiktokQuiz.resetSessionStandings;

  const handleSelectPack = useCallback(
    (packId: string, autoFetch = true) => {
      cancelBatchFetch();
      stopAudio();
      const found =
        tempPacks.find((p) => p.id === packId) ||
        adminPacks.find((p) => p.id === packId) ||
        STARTER_PACKS.find((p) => p.id === packId);
      if (!found) return;
      const nextPack = prepareRandomizedPackOrder(clonePack(found), false);
      setActivePack(nextPack);
      setRoundSeed((s) => s + 1);
      setResults([]);
      setSessionScore(0);
      setSessionStreak(0);

      if (autoFetch) {
        const needs = nextPack.tracks.some((t) => !t.selectedMatch?.previewUrl);
        if (needs) {
          void startBatchFetch(nextPack);
        }
      }
    },
    [adminPacks, cancelBatchFetch, startBatchFetch, stopAudio, tempPacks]
  );

  const handleAddTemporaryPack = useCallback(
    (tempPack: QuizPack, autoFetch = true) => {
      cancelBatchFetch();
      stopAudio();
      const normalized: QuizPack = prepareRandomizedPackOrder(
        {
          ...clonePack(tempPack),
          isStarter: false,
          isAdminPack: false,
          isTemporary: true,
        },
        false
      );
      setTempPacks((prev) => [normalized, ...prev]);
      setActivePack(normalized);
      setRoundSeed((s) => s + 1);
      setResults([]);
      setSessionScore(0);
      setSessionStreak(0);

      if (autoFetch && normalized.tracks.some((t) => !t.selectedMatch?.previewUrl)) {
        void startBatchFetch(normalized);
      }
    },
    [cancelBatchFetch, startBatchFetch, stopAudio]
  );

  const handleRemoveTemporaryPack = useCallback(
    (packId: string) => {
      setTempPacks((prev) => prev.filter((p) => p.id !== packId));
      if (activePack.id === packId) {
        cancelBatchFetch();
        stopAudio();
        const fallback = adminPacks[0] ?? STARTER_PACKS[0];
        setActivePack(prepareRandomizedPackOrder(clonePack(fallback), false));
        setRoundSeed((s) => s + 1);
      }
      notify('Removed temporary playlist.', 'info');
    },
    [activePack.id, adminPacks, cancelBatchFetch, notify, stopAudio]
  );

  const combinedSavedAndTempPacks = useMemo(
    () => [...tempPacks, ...adminPacks],
    [adminPacks, tempPacks]
  );

  const handleShufflePack = useCallback(() => {
    setActivePack((prev) => prepareRandomizedPackOrder(prev, false));
    setRoundSeed((s) => s + 1);
    resetTikTokSessionStandings();
    notify('Dealt a fresh shuffled round of up to 10 songs & reset Session Board.', 'info');
  }, [notify, resetTikTokSessionStandings]);

  const handleRecordRoundResult = useCallback((res: RoundResult) => {
    setResults((prev) => [...prev, res]);
    if (res.outcome === 'correct') {
      setSessionScore((prev) => prev + res.pointsEarned);
      setSessionStreak((prev) => {
        const next = prev + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else if (res.outcome === 'missed') {
      setSessionStreak(0);
    }
  }, []);

  const handleResetSession = useCallback(() => {
    setResults([]);
    setSessionScore(0);
    setSessionStreak(0);
    setBestStreak(0);
  }, []);

  const handleBeforeStartRound = useCallback((roundToken: string) => {
    return tryConsumeOrCheckNextRound('introdrop', roundToken);
  }, []);

  const handleRoundCompleted = useCallback((roundToken: string) => {
    recordInteractiveRoundCompleted('introdrop', roundToken);
    recordDailyPuzzleSolved('introdrop');
  }, []);

  const handleOpenAllTime = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent('open-interactive-all-time-scoreboard', {
        detail: { scope: 'introdrop' },
      })
    );
  }, []);

  const handleGoToBuilder = useCallback(() => setActiveTab('builder'), []);
  const handleGoToScoreboard = useCallback(() => setActiveTab('scoreboard'), []);
  const handleSyncedOverlayState = useCallback((incoming: IntroDropOverlaySnapshot | null) => {
    if (incoming) setSyncedOverlaySnapshot(incoming);
  }, []);

  // Quantize overlay audio progress/elapsed (~2Hz) so Socket.IO & BroadcastChannel aren't flooded during clip playback
  const quantizedAudioProgress = Math.round(audioEngine.state.progress * 20) / 20;
  const quantizedAudioElapsed = Math.round(audioEngine.state.elapsed * 2) / 2;

  // Build real-time overlay snapshot for TikTok LIVE Studio
  const localOverlaySnapshot = useMemo<IntroDropOverlaySnapshot | null>(() => {
    if (isOverlay) return null;
    const snap = tiktokQuiz.snapshot;
    return {
      packName: activePack.name,
      trackNumber: stageSync.trackNumber,
      totalTracks: stageSync.totalTracks,
      gameMode: settings.gameMode,
      heardleMode: settings.heardleMode,
      clipDuration: stageSync.clipDuration,
      isPlaying: audioEngine.state.isPlaying,
      isLoadingAudio: audioEngine.state.isLoading,
      audioProgress: quantizedAudioProgress,
      audioElapsed: quantizedAudioElapsed,
      isRevealed: stageSync.isRevealed,
      roundOutcome: stageSync.roundOutcome,
      revealedTitle: stageSync.revealedTitle,
      revealedArtist: stageSync.revealedArtist,
      revealedAlbum: stageSync.revealedAlbum,
      revealedYear: stageSync.revealedYear,
      artworkUrl: stageSync.artworkUrl,
      liveGuessSeconds: settings.liveGuessSeconds,
      liveGuessLeft: stageSync.liveGuessLeft,
      liveTimerPhase: stageSync.liveTimerPhase,
      firstCorrectDelayLeft: stageSync.firstCorrectDelayLeft ?? null,
      autoModeEnabled: settings.autoModeEnabled,
      autoAdvanceLeft: stageSync.autoAdvanceLeft ?? null,
      roundIsOpen: snap.round.isOpen,
      totalCorrectCount: snap.round.winners.length,
      roundWinners: snap.round.winners.slice(0, 5).map((w) => ({
        uniqueId: w.uniqueId,
        nickname: w.nickname,
        avatarUrl: w.avatarUrl,
        rank: w.rank,
        elapsedMs: w.elapsedMs,
        totalPointsAwarded: w.totalPointsAwarded,
        winTally: w.rank === 1 ? getInteractiveWinCount('introdrop', w.nickname) : undefined,
      })),
      topStandings: snap.leaderboard.slice(0, 10).map((st) => ({
        uniqueId: st.uniqueId,
        nickname: st.nickname,
        avatarUrl: st.avatarUrl,
        totalPoints: st.totalPoints,
        correctCount: st.correctCount,
        currentStreak: st.currentStreak,
        wins: getInteractiveWinCount('introdrop', st.nickname),
      })),
      recentChat: snap.chatFeed.slice(-6).map((c) => ({
        id: c.id,
        uniqueId: c.uniqueId,
        nickname: c.nickname,
        avatarUrl: c.avatarUrl,
        displayComment: c.displayComment,
        isCorrect: c.isCorrect,
        isClose: c.isClose,
        pointsAwarded: c.pointsAwarded,
        rank: c.rank,
      })),
      tiktokStatus: snap.connectionStatus,
      channelUsername: snap.channelUsername,
      hostScore: sessionScore,
      hostStreak: sessionStreak,
      nextRoundVote: stageSync.nextRoundVote ?? null,
      setFinale: stageSync.setFinale ?? null,
    };
  }, [
    activePack.name,
    audioEngine.state.isLoading,
    audioEngine.state.isPlaying,
    isOverlay,
    quantizedAudioElapsed,
    quantizedAudioProgress,
    sessionScore,
    sessionStreak,
    settings.autoModeEnabled,
    settings.gameMode,
    settings.heardleMode,
    settings.liveGuessSeconds,
    stageSync,
    tiktokQuiz.snapshot,
  ]);

  useOverlaySync<IntroDropOverlaySnapshot>({
    gameId: 'introdrop',
    streamer:
      overlayConfig.streamer ||
      activeStreamer?.username ||
      tiktokQuiz.snapshot.channelUsername ||
      '',
    channel: overlayConfig.channel,
    isOverlay,
    localState: isOverlay ? null : localOverlaySnapshot,
    onSyncedState: handleSyncedOverlayState,
  });

  // Broadcast Overlay Mode
  if (isOverlay) {
    return <OverlayStage snapshot={syncedOverlaySnapshot} overlayConfig={overlayConfig} />;
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#160524] via-[#1B052E] to-[#11031D] text-[#F5F3F7] flex flex-col">
      {/* Branded Missing Piece Top Header */}
      <header className="sticky top-0 z-30 bg-[#160524] border-b border-[#D4A437]/30 px-3 sm:px-5 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Back + Brand Identity */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/interactive-games"
              className="p-2 rounded-xl bg-[#23063A] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[#FFE47A] transition-colors shrink-0"
              title="Back to Interactive Games"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-8 h-8 object-contain shrink-0 drop-shadow-[0_0_8px_rgba(246,201,21,0.4)]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-black tracking-wide text-[#FFE47A] truncate">
                  INTRODROP LIVE
                </h1>
                <Disc3 className="w-4 h-4 text-[#F6C915] hidden sm:block shrink-0" />
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#C8B2DE] truncate">
                Guess the Song from the Opening Beat · The Missing Piece
              </p>
            </div>
          </div>

          {/* Center: 4 Main Navigation Tabs */}
          <nav className="flex items-center gap-1 bg-[#11031D] p-1 rounded-xl border border-[#D4A437]/25">
            {(
              [
                { id: 'play', label: 'Live Stage', icon: PlayCircle },
                { id: 'builder', label: 'Playlists', icon: ListMusic },
                { id: 'scoreboard', label: 'Scoreboard', icon: Trophy },
                { id: 'settings', label: 'Settings', icon: Settings },
              ] as Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === id
                    ? 'bg-[#F6C915] text-[#1D0830] shadow'
                    : 'text-[#C8B2DE] hover:text-white hover:bg-[#23063A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{label}</span>
              </button>
            ))}
          </nav>

          {/* Right: All-Time Board & TikTok LIVE Overlay */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenAllTime}
              className="px-3 py-1.5 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/40 text-xs font-bold text-[#FFE47A] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span className="hidden sm:inline">All-Time</span>
            </button>

            <LiveOverlayButton
              gameTitle="IntroDrop Live"
              gameSlug="introdrop"
              streamerHandle={activeStreamer?.username || tiktokQuiz.snapshot.channelUsername || undefined}
              recommendedSize="715 × 760 (or 1430 × 1520)"
            />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 pb-10">
        {activeTab === 'play' && (
          <LivePlayView
            pack={activePack}
            starterPacks={STARTER_PACKS}
            savedPacks={combinedSavedAndTempPacks}
            settings={settings}
            onUpdateSettings={updateSettings}
            audioState={audioEngine.state}
            onPlayClip={audioEngine.playClip}
            onPauseAudio={audioEngine.pause}
            onResumeAudio={audioEngine.resume}
            onStopAudio={audioEngine.stop}
            onSetClipDuration={audioEngine.setClipDuration}
            onRefreshTrackPreview={handleRefreshTrackPreview}
            onSelectPack={handleSelectPack}
            onGoToBuilder={handleGoToBuilder}
            onGoToScoreboard={handleGoToScoreboard}
            onOpenAllTime={handleOpenAllTime}
            onShufflePack={handleShufflePack}
            sessionScore={sessionScore}
            sessionStreak={sessionStreak}
            onRecordRoundResult={handleRecordRoundResult}
            onResetSession={handleResetSession}
            onBeforeStartRound={handleBeforeStartRound}
            onRoundCompleted={handleRoundCompleted}
            isBatchFetching={isBatchFetching}
            batchProgress={batchProgress}
            tiktokSnapshot={tiktokQuiz.snapshot}
            onTikTokConnect={tiktokQuiz.connectChannel}
            onTikTokDisconnect={tiktokQuiz.disconnectChannel}
            onTikTokReconnect={tiktokQuiz.reconnectChannel}
            onTikTokStartRound={tiktokQuiz.startRound}
            onTikTokRevealRound={tiktokQuiz.revealRound}
            onTikTokResetRound={tiktokQuiz.resetRound}
            onTikTokSendLocalChat={tiktokQuiz.sendLocalChat}
            onTikTokUpdateConfig={tiktokQuiz.updateConfig}
            onTikTokResetLeaderboard={tiktokQuiz.resetLeaderboard}
            onTikTokResetSessionStandings={tiktokQuiz.resetSessionStandings}
            onTikTokAwardSetWin={tiktokQuiz.awardSessionSetWin}
            onTikTokStartVote={tiktokQuiz.startVote}
            onTikTokCloseVote={tiktokQuiz.closeVote}
            onTikTokCancelVote={tiktokQuiz.cancelVote}
            onStageSync={setStageSync}
            onNotify={notify}
            roundSeed={roundSeed}
            autoOpenVoteSignal={autoOpenVoteSignal}
          />
        )}

        {activeTab === 'builder' && (
          <StreamerPlaylistsView
            activePack={activePack}
            starterPacks={STARTER_PACKS}
            adminPacks={adminPacks}
            tempPacks={tempPacks}
            settings={settings}
            isLoadingAdminPacks={isLoadingAdminPacks}
            isBatchFetching={isBatchFetching}
            batchProgress={batchProgress}
            onSelectPack={handleSelectPack}
            onAddTemporaryPack={handleAddTemporaryPack}
            onRemoveTemporaryPack={handleRemoveTemporaryPack}
            onRefreshAdminPacks={() => void refreshAdminPacks()}
            onStartBatchFetch={(p) => void startBatchFetch(p)}
            onCancelBatchFetch={cancelBatchFetch}
            onLaunchLive={() => setActiveTab('play')}
            onNotify={notify}
          />
        )}

        {activeTab === 'scoreboard' && (
          <ScoreboardView
            packName={activePack.name}
            results={results}
            sessionScore={sessionScore}
            bestStreak={bestStreak}
            tiktokLeaderboard={tiktokQuiz.snapshot.leaderboard}
            audioState={audioEngine.state}
            onPlayClip={audioEngine.playClip}
            onPauseAudio={audioEngine.pause}
            onPlayAgain={() => {
              handleResetSession();
              tiktokQuiz.resetSessionStandings();
              setStageSync((prev) => ({ ...prev, setFinale: null }));
              setActivePack((prev) => prepareRandomizedPackOrder(prev, false));
              setRoundSeed((s) => s + 1);
              setActiveTab('play');
            }}
            onShuffleAndPlay={() => {
              handleResetSession();
              setStageSync((prev) => ({ ...prev, setFinale: null }));
              handleShufflePack();
              setActiveTab('play');
            }}
            onStartNextRoundVote={
              settings.nextRoundVotingEnabled
                ? () => {
                    setActiveTab('play');
                    setAutoOpenVoteSignal((n) => n + 1);
                  }
                : undefined
            }
            onOpenAllTime={handleOpenAllTime}
            onResetTikTokBoard={tiktokQuiz.resetLeaderboard}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            onNotify={notify}
          />
        )}
      </main>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-bold flex items-center justify-between gap-3 ${
                t.tone === 'success'
                  ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-100'
                  : t.tone === 'warning'
                    ? 'bg-amber-950/90 border-[#F6C915]/60 text-[#FFE47A]'
                    : t.tone === 'error'
                      ? 'bg-rose-950/90 border-rose-400/50 text-rose-100'
                      : 'bg-[#23063A]/95 border-[#D4A437]/45 text-white'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
