import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Disc3, Loader2, RefreshCw } from 'lucide-react';
import { STARTER_PACKS } from '../data/starterPacks';
import { useAudioClipEngine } from '../hooks/useAudioClipEngine';
import type { GameSettings, QuizPack, ToastNotice } from '../types/quiz';
import {
  deleteAdminIntroDropPack,
  fetchAdminIntroDropPacks,
  saveAdminIntroDropPack,
  type IntroDropAdminCredentials,
} from '../utils/adminPacksApi';
import { runSequentialTrackLookup } from '../utils/itunesJsonp';
import { sortTracksNeedsAttentionFirst } from '../utils/roundDeck';
import { loadSettings } from '../utils/storage';
import { QuizBuilderView } from './QuizBuilderView';

interface AdminIntroDropBuilderSectionProps {
  adminCredentials: IntroDropAdminCredentials;
}

export const AdminIntroDropBuilderSection: React.FC<AdminIntroDropBuilderSectionProps> = ({
  adminCredentials,
}) => {
  const [settings] = useState<GameSettings>(() => loadSettings());
  const [adminPacks, setAdminPacks] = useState<QuizPack[]>([]);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [isSavingPack, setIsSavingPack] = useState(false);
  const [activePack, setActivePack] = useState<QuizPack>(() => ({
    ...STARTER_PACKS[0],
    tracks: STARTER_PACKS[0].tracks.map((t) => ({ ...t })),
  }));
  const [isBatchFetching, setIsBatchFetching] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    completed: number;
    total: number;
    label: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const batchAbortRef = useRef<AbortController | null>(null);
  const activePackRef = useRef<QuizPack>(activePack);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    activePackRef.current = activePack;
  }, [activePack]);

  const audio = useAudioClipEngine(settings.volume);

  const notify = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'info') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: `${Date.now()}`, message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    []
  );

  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const reloadAdminPacks = useCallback(async (selectFirstIfAvailable = false) => {
    setIsLoadingLibrary(true);
    try {
      const packs = await fetchAdminIntroDropPacks();
      setAdminPacks(packs);
      if (selectFirstIfAvailable && packs.length > 0) {
        setActivePack({
          ...packs[0],
          tracks: packs[0].tracks.map((t) => ({ ...t })),
        });
      }
    } finally {
      setIsLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    void reloadAdminPacks(true);
  }, [reloadAdminPacks]);

  const persistPackSilently = useCallback(
    async (packToPersist: QuizPack): Promise<QuizPack | null> => {
      const trimmedName = packToPersist.name.trim();
      if (!trimmedName || packToPersist.isStarter || packToPersist.id.startsWith('starter-')) {
        return null;
      }
      const payload: QuizPack = {
        ...packToPersist,
        name: trimmedName,
        isStarter: false,
        isAdminPack: true,
        isTemporary: false,
        updatedAt: new Date().toISOString(),
      };
      const result = await saveAdminIntroDropPack(payload, adminCredentials);
      if (result.ok) {
        setAdminPacks(result.packs);
        return result.pack;
      }
      return null;
    },
    [adminCredentials]
  );

  const startBatchFetch = useCallback(
    async (packOverride?: QuizPack) => {
      const targetPack = packOverride ?? activePackRef.current;
      const workingTracks = targetPack.tracks.map((t) => ({ ...t }));
      const needsLookup = workingTracks.filter(
        (t) => !t.selectedMatch || !t.selectedMatch.previewUrl
      );
      if (needsLookup.length === 0) {
        if (!targetPack.isStarter && !targetPack.id.startsWith('starter-') && targetPack.tracks.length > 0) {
          const saved = await persistPackSilently(targetPack);
          if (saved) {
            notify(
              `Published "${saved.name}" to both IntroDrop Solo & Live (${saved.tracks.length} tracks ready).`,
              'success'
            );
            return;
          }
        }
        notify('All tracks in this pack already have iTunes audio previews.', 'info');
        return;
      }

      batchAbortRef.current?.abort();
      const controller = new AbortController();
      batchAbortRef.current = controller;

      setIsBatchFetching(true);
      setBatchProgress({
        completed: 0,
        total: needsLookup.length,
        label: 'Connecting to iTunes Search API…',
      });

      try {
        const outcome = await runSequentialTrackLookup(
          workingTracks,
          settings.country,
          settings.fetchDelayMs,
          {
            signal: controller.signal,
            onProgress: (completed, total, label) => {
              setBatchProgress({ completed, total, label });
            },
            onTrackUpdate: (trackId, patch) => {
              const idx = workingTracks.findIndex((t) => t.id === trackId);
              if (idx !== -1) {
                workingTracks[idx] = { ...workingTracks[idx], ...patch };
              }
              setActivePack((prev) => {
                if (prev.id !== targetPack.id) return prev;
                const nextTracks = prev.tracks.map((t) =>
                  t.id === trackId ? { ...t, ...patch } : t
                );
                return {
                  ...prev,
                  tracks:
                    patch.status === 'not_found' || patch.status === 'low_confidence'
                      ? sortTracksNeedsAttentionFirst(nextTracks)
                      : nextTracks,
                  updatedAt: new Date().toISOString(),
                };
              });
            },
          }
        );

        if (!outcome.cancelled) {
          const sortedTracks = sortTracksNeedsAttentionFirst(workingTracks);
          const updatedSnapshot: QuizPack = {
            ...targetPack,
            name: activePackRef.current.id === targetPack.id ? activePackRef.current.name : targetPack.name,
            description:
              activePackRef.current.id === targetPack.id
                ? activePackRef.current.description
                : targetPack.description,
            tracks: sortedTracks,
            updatedAt: new Date().toISOString(),
          };
          setActivePack((prev) =>
            prev.id === targetPack.id ? { ...prev, tracks: sortedTracks } : prev
          );
          const autoPublished =
            !updatedSnapshot.isStarter &&
            !updatedSnapshot.id.startsWith('starter-') &&
            updatedSnapshot.tracks.length > 0
              ? await persistPackSilently(updatedSnapshot)
              : null;

          const needsAttentionCount = outcome.lowConfidence + outcome.failed;
          notify(
            `Audio sync done: ${outcome.matched} matched${
              outcome.lowConfidence ? `, ${outcome.lowConfidence} to review` : ''
            }${outcome.failed ? `, ${outcome.failed} unavailable` : ''}${
              needsAttentionCount > 0 ? ' (moved to top of list)' : ''
            }${autoPublished ? ' — published to IntroDrop Solo & Live!' : '.'}`,
            outcome.matched > 0 ? 'success' : 'warning'
          );
        }
      } catch {
        if (!controller.signal.aborted) {
          notify('Some iTunes preview lookups failed. Try again or swap matches.', 'warning');
        }
      } finally {
        if (batchAbortRef.current === controller) {
          batchAbortRef.current = null;
          setIsBatchFetching(false);
          setBatchProgress(null);
        }
      }
    },
    [notify, persistPackSilently, settings.country, settings.fetchDelayMs]
  );

  const handleCancelBatchFetch = useCallback(() => {
    batchAbortRef.current?.abort();
    batchAbortRef.current = null;
    setIsBatchFetching(false);
    setBatchProgress(null);
    notify('Cancelled audio preview sync.', 'info');
  }, [notify]);

  const handleSelectPack = useCallback(
    (packId: string, autoFetch = false) => {
      batchAbortRef.current?.abort();
      setIsBatchFetching(false);
      setBatchProgress(null);
      audio.stop();

      const found =
        STARTER_PACKS.find((p) => p.id === packId) ||
        adminPacks.find((p) => p.id === packId);
      if (!found) return;

      const cloned: QuizPack = {
        ...found,
        tracks: found.tracks.map((t) => ({ ...t })),
      };
      setActivePack(cloned);
      notify(`Loaded "${cloned.name}" (${cloned.tracks.length} tracks).`, 'info');

      if (autoFetch) {
        const hasMissing = cloned.tracks.some(
          (t) => !t.selectedMatch || !t.selectedMatch.previewUrl
        );
        if (hasMissing) {
          window.setTimeout(() => {
            void startBatchFetch(cloned);
          }, 80);
        }
      }
    },
    [adminPacks, audio, notify, startBatchFetch]
  );

  const handleCreateNewPack = useCallback(() => {
    batchAbortRef.current?.abort();
    setIsBatchFetching(false);
    setBatchProgress(null);
    audio.stop();

    const nowIso = new Date().toISOString();
    const blankPack: QuizPack = {
      id: `admin-pack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: 'New Quiz Pack',
      description: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      isStarter: false,
      isAdminPack: true,
      tracks: [],
    };
    setActivePack(blankPack);
    notify(
      'Started a blank pack. Name it, import from Spotify or paste songs, fetch previews, then click Save to Site Library.',
      'success'
    );
  }, [audio, notify]);

  const handleSavePackToServer = useCallback(
    async (packToSave: QuizPack) => {
      const trimmedName = packToSave.name.trim();
      if (!trimmedName) {
        notify('Please enter a pack title before saving.', 'warning');
        return;
      }

      setIsSavingPack(true);
      try {
        const isEditingStarter = Boolean(packToSave.isStarter) || packToSave.id.startsWith('starter-');
        const payload: QuizPack = {
          ...packToSave,
          id: isEditingStarter
            ? `admin-pack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
            : packToSave.id,
          name: trimmedName,
          isStarter: false,
          isAdminPack: true,
          isTemporary: false,
          updatedAt: new Date().toISOString(),
        };

        const result = await saveAdminIntroDropPack(payload, adminCredentials);
        if (!result.ok) {
          notify(result.error, 'error');
          return;
        }
        setAdminPacks(result.packs);
        setActivePack(result.pack);
        notify(
          `Saved "${result.pack.name}" to IntroDrop Solo & Live (${result.pack.tracks.length} tracks).`,
          'success'
        );
      } finally {
        setIsSavingPack(false);
      }
    },
    [adminCredentials, notify]
  );

  const handleDeleteAdminPack = useCallback(
    async (packId: string) => {
      const target = adminPacks.find((p) => p.id === packId);
      const result = await deleteAdminIntroDropPack(packId, adminCredentials);
      if (!result.ok) {
        notify(result.error, 'error');
        return;
      }
      setAdminPacks(result.packs);
      if (activePack.id === packId) {
        const fallback = result.packs[0] ?? STARTER_PACKS[0];
        setActivePack({
          ...fallback,
          tracks: fallback.tracks.map((t) => ({ ...t })),
        });
      }
      notify(`Deleted "${target?.name ?? 'quiz pack'}" from the site library.`, 'info');
    },
    [activePack.id, adminCredentials, adminPacks, notify]
  );

  const handleImportPack = useCallback(
    (imported: QuizPack) => {
      batchAbortRef.current?.abort();
      setIsBatchFetching(false);
      setBatchProgress(null);
      audio.stop();
      const normalized: QuizPack = {
        ...imported,
        id:
          imported.id.startsWith('starter-') || imported.id.startsWith('temp-')
            ? `admin-pack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
            : imported.id,
        tracks: sortTracksNeedsAttentionFirst(imported.tracks),
        isStarter: false,
        isAdminPack: true,
        isTemporary: false,
      };
      setActivePack(normalized);

      // Immediately publish to both IntroDrop Solo & Live and auto-fetch any missing audio previews
      void persistPackSilently(normalized).then((saved) => {
        if (saved) {
          notify(
            `Published "${saved.name}" to IntroDrop Solo & Live (${saved.tracks.length} tracks). Syncing audio previews…`,
            'success'
          );
        } else {
          notify(
            `Loaded "${normalized.name}" (${normalized.tracks.length} tracks). Syncing audio previews…`,
            'info'
          );
        }
        const needsAudio = normalized.tracks.some((t) => !t.selectedMatch?.previewUrl);
        if (needsAudio) {
          void startBatchFetch(normalized);
        }
      });
    },
    [audio, notify, persistPackSilently, startBatchFetch]
  );

  return (
    <div className="rounded-2xl bg-[#11031D] border border-[#D4A437]/30 overflow-hidden text-white">
      {/* Admin IntroDrop Header Bar */}
      <div className="px-4 py-3 bg-[#1B052E] border-b border-[#D4A437]/25 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#2B0948] border border-[#F6C915]/45 flex items-center justify-center text-[#F6C915]">
            <Disc3 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-black text-[#FFE47A] uppercase tracking-wider">
              IntroDrop Solo &amp; Live · Site-Wide Quiz Builder
            </div>
            <div className="text-[11px] text-[#C8B2DE]">
              Build, upload manual lists, or import from Spotify — published automatically to both IntroDrop Solo and IntroDrop Live.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void reloadAdminPacks(false)}
          disabled={isLoadingLibrary}
          className="px-3 py-1.5 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] disabled:opacity-50 border border-[#D4A437]/35 text-[#FFE47A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {isLoadingLibrary ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>Refresh Library ({adminPacks.length})</span>
        </button>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          className={`mx-4 mt-3 px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
            toast.tone === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
              : toast.tone === 'warning'
              ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
              : toast.tone === 'error'
              ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
              : 'bg-[#2B0948] border-[#D4A437]/40 text-[#FFE47A]'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Full Quiz Builder */}
      <QuizBuilderView
        pack={activePack}
        starterPacks={STARTER_PACKS}
        savedPacks={adminPacks}
        settings={settings}
        audioState={audio.state}
        onPlayClip={audio.playClip}
        onPauseAudio={audio.pause}
        onUpdatePack={setActivePack}
        onCreateNewPack={handleCreateNewPack}
        onSavePackCopy={(p) => void handleSavePackToServer(p)}
        onDeleteSavedPack={(id) => void handleDeleteAdminPack(id)}
        onSelectPack={handleSelectPack}
        onImportPack={handleImportPack}
        onStartBatchFetch={(p) => void startBatchFetch(p)}
        onCancelBatchFetch={handleCancelBatchFetch}
        isBatchFetching={isBatchFetching}
        batchProgress={batchProgress}
        onLaunchLive={() => void handleSavePackToServer(activePack)}
        onNotify={notify}
        adminMode
        isSavingPack={isSavingPack}
      />
    </div>
  );
};
