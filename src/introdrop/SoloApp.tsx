import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Disc3,
  PlayCircle,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import { recordDailyPuzzleSolved } from '@/lib/daily-streak';
import {
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import './introdrop.css';

import { STARTER_PACKS } from './data/starterPacks';
import { useAudioClipEngine } from './hooks/useAudioClipEngine';
import type {
  GameSettings,
  QuizPack,
  RoundResult,
  ToastNotice,
} from './types/quiz';
import type { TikTokRoomSnapshot } from './types/tiktok';
import {
  INTRODROP_ADMIN_PACKS_UPDATED_EVENT,
  fetchAdminIntroDropPacks,
} from './utils/adminPacksApi';
import { runSequentialTrackLookup, searchTrackOnITunes } from './utils/itunesJsonp';
import { prepareRandomizedPackOrder } from './utils/roundDeck';
import {
  loadSoloActivePackId,
  loadSoloActivePackSnapshot,
  loadSoloSettings,
  saveSoloActivePackId,
  saveSoloActivePackSnapshot,
  saveSoloSettingsToStorage,
} from './utils/storage';
import { LivePlayView } from './components/LivePlayView';
import { ScoreboardView } from './components/ScoreboardView';
import { SettingsView } from './components/SettingsView';

const UnifiedAuthModal = lazy(() =>
  import('@/components/solo-games/unified-auth-modal').then((m) => ({
    default: m.UnifiedAuthModal,
  }))
);

type SoloTab = 'play' | 'scoreboard' | 'settings';

const EMPTY_TIKTOK_SNAPSHOT: TikTokRoomSnapshot = {
  connectionStatus: 'disconnected',
  channelUsername: '',
  roomId: null,
  viewerCount: 0,
  errorMessage: null,
  config: {
    basePoints: 100,
    maxSpeedBonus: 100,
    speedWindowSec: 20,
    firstPlaceBonus: 50,
    secondPlaceBonus: 30,
    thirdPlaceBonus: 15,
    maxWinnersPerRound: 0,
    maskWinningChat: true,
  },
  round: {
    roundId: null,
    trackId: null,
    clipDuration: 5,
    isOpen: false,
    startedAt: null,
    firstCorrectAt: null,
    revealedAt: null,
    winners: [],
  },
  vote: {
    isOpen: false,
    options: [],
    totalVotes: 0,
    winnerPackId: null,
    winnerPackName: null,
  },
  chatFeed: [],
  leaderboard: [],
};

const NOOP = () => {};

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

export default function IntroDropSoloApp() {
  const { user } = useUnifiedAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<SoloTab>('play');
  const [settings, setSettings] = useState<GameSettings>(() => loadSoloSettings());
  const [adminPacks, setAdminPacks] = useState<QuizPack[]>([]);
  const [activePack, setActivePack] = useState<QuizPack>(() => {
    const snap = loadSoloActivePackSnapshot();
    if (
      snap &&
      snap.tracks.length > 0 &&
      !snap.isTemporary &&
      !snap.id.startsWith('temp-')
    ) {
      return prepareRandomizedPackOrder(snap, true);
    }
    const savedId = loadSoloActivePackId();
    const match =
      STARTER_PACKS.find((p) => p.id === savedId) || STARTER_PACKS[0];
    return prepareRandomizedPackOrder(clonePack(match), true);
  });

  const [roundSeed, setRoundSeed] = useState(1);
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
  const fetchAbortRef = useRef<AbortController | null>(null);
  const autoFetchedInitialRef = useRef(false);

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

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const rawNext = { ...prev, ...patch };
      const next: GameSettings = {
        ...rawNext,
        gameMode: rawNext.gameMode === 'player_type' ? 'player_type' : 'player_mc',
        countdownSeconds: 0,
        liveGuessSeconds: 0,
        portraitLayout: false,
      };
      saveSoloSettingsToStorage(next);
      return next;
    });
  }, []);

  // Load read-only site packs published by admins (synced across Solo & Live)
  const refreshAdminPacks = useCallback(async () => {
    const packs = await fetchAdminIntroDropPacks();
    setAdminPacks(packs);
    setActivePack((current) => {
      if (!current.isAdminPack) return current;
      const latest = packs.find((p) => p.id === current.id);
      if (!latest) return current;
      if (latest.updatedAt !== current.updatedAt || latest.tracks.length !== current.tracks.length) {
        return prepareRandomizedPackOrder(clonePack(latest), true);
      }
      return current;
    });
  }, []);

  useEffect(() => {
    void refreshAdminPacks();
    const onUpdated = () => {
      void refreshAdminPacks();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshAdminPacks();
      }
    };
    window.addEventListener(INTRODROP_ADMIN_PACKS_UPDATED_EVENT, onUpdated);
    window.addEventListener('focus', onUpdated);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener(INTRODROP_ADMIN_PACKS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('focus', onUpdated);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshAdminPacks]);

  // Persist solo active pack selection
  useEffect(() => {
    if (activePack.isTemporary || activePack.id.startsWith('temp-')) return;
    saveSoloActivePackId(activePack.id);
    saveSoloActivePackSnapshot(activePack);
  }, [activePack]);

  const cancelBatchFetch = useCallback(() => {
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
    setIsBatchFetching(false);
    setBatchProgress(null);
  }, []);

  const startBatchFetch = useCallback(
    async (packOverride?: QuizPack) => {
      const targetPack = packOverride ?? activePack;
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
      setBatchProgress({
        completed: 0,
        total: needsLookup.length,
        label: 'Loading audio clips…',
      });

      try {
        const outcome = await runSequentialTrackLookup(
          targetPack.tracks,
          settings.country,
          settings.fetchDelayMs,
          {
            signal: controller.signal,
            onProgress: (completed, total, label) => {
              setBatchProgress({ completed, total, label });
            },
            onTrackUpdate: (trackId, patch) => {
              setActivePack((prev) => ({
                ...prev,
                tracks: prev.tracks.map((t) =>
                  t.id === trackId ? { ...t, ...patch } : t
                ),
              }));
            },
          }
        );

        if (!outcome.cancelled) {
          notify(
            `Ready to play: ${outcome.matched} song clips loaded.`,
            outcome.matched > 0 ? 'success' : 'warning'
          );
        }
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
          setIsBatchFetching(false);
          setBatchProgress(null);
        }
      }
    },
    [activePack, notify, settings.country, settings.fetchDelayMs]
  );

  const handleRefreshTrackPreview = useCallback(
    async (trackId: string): Promise<string | null> => {
      const target = activePack.tracks.find((t) => t.id === trackId);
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
    [activePack.tracks, settings.country]
  );

  // Auto-fetch starter pack previews on first visit
  useEffect(() => {
    if (autoFetchedInitialRef.current) return;
    autoFetchedInitialRef.current = true;
    const hasPlayable = activePack.tracks.some((t) =>
      Boolean(t.selectedMatch?.previewUrl)
    );
    if (!hasPlayable && activePack.tracks.length > 0) {
      void startBatchFetch(activePack);
    }
  }, [activePack, startBatchFetch]);

  const handleSelectPack = useCallback(
    (packId: string, autoFetch = true) => {
      cancelBatchFetch();
      audioEngine.stop();
      const found =
        adminPacks.find((p) => p.id === packId) ||
        STARTER_PACKS.find((p) => p.id === packId);
      if (!found) return;
      const nextPack = prepareRandomizedPackOrder(clonePack(found), true);
      setActivePack(nextPack);
      setRoundSeed((s) => s + 1);
      setResults([]);
      setSessionScore(0);
      setSessionStreak(0);
      setBestStreak(0);

      if (autoFetch) {
        const needs = nextPack.tracks.some((t) => !t.selectedMatch?.previewUrl);
        if (needs) {
          void startBatchFetch(nextPack);
        }
      }
    },
    [adminPacks, audioEngine, cancelBatchFetch, startBatchFetch]
  );

  const handleShufflePack = useCallback(() => {
    setActivePack((prev) => prepareRandomizedPackOrder(prev, true));
    setRoundSeed((s) => s + 1);
    notify('Dealt a fresh shuffled round of up to 10 songs.', 'info');
  }, [notify]);

  const handleRecordRoundResult = useCallback(
    (res: RoundResult) => {
      setResults((prev) => [...prev, res]);
      if (res.outcome === 'correct') {
        setSessionScore((prev) => {
          const nextScore = prev + res.pointsEarned;
          if (nextScore > 0) {
            void saveUnifiedLeaderboardScore({
              gameId: 'introdrop',
              score: nextScore,
              user,
              metricLabel: `${nextScore.toLocaleString()} pts`,
            });
          }
          return nextScore;
        });
        setSessionStreak((prev) => {
          const next = prev + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
      } else if (res.outcome === 'missed') {
        setSessionStreak(0);
      }
    },
    [user]
  );

  const handleResetSession = useCallback(() => {
    setResults([]);
    setSessionScore(0);
    setSessionStreak(0);
    setBestStreak(0);
  }, []);

  const handleRoundCompleted = useCallback(() => {
    recordDailyPuzzleSolved('introdrop');
  }, []);

  const handleOpenLeaderboard = useCallback(() => {
    setAuthModalOpen(true);
  }, []);

  return (
    <div
      className={`w-full bg-gradient-to-b from-[#160524] via-[#1B052E] to-[#11031D] text-[#F5F3F7] flex flex-col ${
        activeTab === 'play'
          ? 'h-[100dvh] overflow-y-auto sm:h-auto sm:min-h-screen sm:overflow-visible'
          : 'min-h-screen'
      }`}
    >
      {/* Branded Missing Piece Top Header */}
      <header className="sticky top-0 z-30 shrink-0 bg-[#160524]/95 backdrop-blur-md border-b border-[#D4A437]/30 px-2.5 sm:px-5 py-1.5 sm:py-2.5">
        <div className="max-w-5xl mx-auto flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2.5">
          {/* Left: Back to Solo Games + Brand Identity */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <Link
              to="/solo-games"
              className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-[#23063A] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[#FFE47A] transition-colors shrink-0"
              title="Back to Solo Games"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-6 h-6 sm:w-8 sm:h-8 object-contain shrink-0 drop-shadow-[0_0_8px_rgba(246,201,21,0.4)]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xs sm:text-base font-black tracking-wide text-[#FFE47A] truncate whitespace-nowrap">
                  INTRODROP SOLO
                </h1>
                <Disc3 className="w-4 h-4 text-[#F6C915] hidden sm:block shrink-0" />
              </div>
              <p className="hidden sm:block text-[11px] text-[#C8B2DE] truncate">
                Guess the Song from the Opening Beat · The Missing Piece
              </p>
            </div>
          </div>

          {/* Center: 3 Single-Player Tabs (No Playlists / Builder) */}
          <nav className="flex items-center gap-0.5 sm:gap-1 bg-[#11031D] p-0.5 sm:p-1 rounded-lg sm:rounded-xl border border-[#D4A437]/25 shrink-0">
            {(
              [
                { id: 'play', label: 'Play', icon: PlayCircle },
                { id: 'scoreboard', label: 'Recap', icon: Trophy },
                { id: 'settings', label: 'Settings', icon: Settings },
              ] as Array<{
                id: SoloTab;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
              }>
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-2 sm:px-3 py-1.5 rounded-md sm:rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === id
                    ? 'bg-[#F6C915] text-[#1D0830] shadow'
                    : 'text-[#C8B2DE] hover:text-white hover:bg-[#23063A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </nav>

          {/* Right: Solo Leaderboard */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenLeaderboard}
              className="px-2 sm:px-3 py-1.5 rounded-lg sm:rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/40 text-xs font-bold text-[#FFE47A] flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Solo Leaderboard"
            >
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span className="hidden sm:inline">Leaderboard</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className={activeTab === 'play' ? 'flex-1 min-h-0 flex flex-col pb-1 sm:pb-10' : 'flex-1 pb-10'}>
        {activeTab === 'play' && (
          <LivePlayView
            soloOnly
            pack={activePack}
            starterPacks={STARTER_PACKS}
            savedPacks={adminPacks}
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
            onGoToBuilder={NOOP}
            onGoToScoreboard={() => setActiveTab('scoreboard')}
            onOpenAllTime={handleOpenLeaderboard}
            onShufflePack={handleShufflePack}
            sessionScore={sessionScore}
            sessionStreak={sessionStreak}
            onRecordRoundResult={handleRecordRoundResult}
            onResetSession={handleResetSession}
            onBeforeStartRound={() => true}
            onRoundCompleted={handleRoundCompleted}
            isBatchFetching={isBatchFetching}
            batchProgress={batchProgress}
            tiktokSnapshot={EMPTY_TIKTOK_SNAPSHOT}
            onTikTokConnect={NOOP}
            onTikTokDisconnect={NOOP}
            onTikTokReconnect={NOOP}
            onTikTokStartRound={NOOP}
            onTikTokRevealRound={NOOP}
            onTikTokResetRound={NOOP}
            onTikTokSendLocalChat={NOOP}
            onTikTokUpdateConfig={NOOP}
            onTikTokResetLeaderboard={NOOP}
            onStageSync={NOOP}
            roundSeed={roundSeed}
            onNotify={notify}
          />
        )}

        {activeTab === 'scoreboard' && (
          <ScoreboardView
            soloOnly
            packName={activePack.name}
            results={results}
            sessionScore={sessionScore}
            bestStreak={bestStreak}
            tiktokLeaderboard={[]}
            audioState={audioEngine.state}
            onPlayClip={audioEngine.playClip}
            onPauseAudio={audioEngine.pause}
            onPlayAgain={() => {
              handleResetSession();
              setActivePack((prev) => prepareRandomizedPackOrder(prev, true));
              setRoundSeed((s) => s + 1);
              setActiveTab('play');
            }}
            onShuffleAndPlay={() => {
              handleResetSession();
              handleShufflePack();
              setActiveTab('play');
            }}
            onOpenAllTime={handleOpenLeaderboard}
            onResetTikTokBoard={NOOP}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            soloOnly
            settings={settings}
            onUpdateSettings={updateSettings}
            onNotify={notify}
          />
        )}
      </main>

      {/* Unified Solo Leaderboard / Account Modal */}
      {authModalOpen && (
        <Suspense fallback={null}>
          <UnifiedAuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            user={user}
            initialGameId="introdrop"
            initialTab="leaderboards"
          />
        </Suspense>
      )}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-bold flex items-center justify-between gap-3 backdrop-blur-md ${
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
