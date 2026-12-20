import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Disc3,
  FileSpreadsheet,
  Info,
  Link2,
  ListMusic,
  Loader2,
  Music2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { GameSettings, QuizPack } from '../types/quiz';
import {
  createPendingTracks,
  dedupeAppendedTracks,
  parseTracklistInput,
} from '../utils/tracklistParser';

interface StreamerPlaylistsViewProps {
  activePack: QuizPack;
  starterPacks: QuizPack[];
  adminPacks: QuizPack[];
  tempPacks: QuizPack[];
  settings: GameSettings;
  isLoadingAdminPacks: boolean;
  isBatchFetching: boolean;
  batchProgress: { completed: number; total: number; label: string } | null;
  onSelectPack: (packId: string, autoFetch?: boolean) => void;
  onAddTemporaryPack: (pack: QuizPack, autoFetch?: boolean) => void;
  onRemoveTemporaryPack: (packId: string) => void;
  onRefreshAdminPacks: () => void;
  onStartBatchFetch: (packToFetch?: QuizPack) => void;
  onCancelBatchFetch: () => void;
  onLaunchLive: () => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const StreamerPlaylistsView: React.FC<StreamerPlaylistsViewProps> = ({
  activePack,
  starterPacks,
  adminPacks,
  tempPacks,
  settings,
  isLoadingAdminPacks,
  isBatchFetching,
  batchProgress,
  onSelectPack,
  onAddTemporaryPack,
  onRemoveTemporaryPack,
  onRefreshAdminPacks,
  onStartBatchFetch,
  onCancelBatchFetch,
  onLaunchLive,
  onNotify,
}) => {
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [isImportingSpotify, setIsImportingSpotify] = useState(false);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);

  const [showQuickList, setShowQuickList] = useState(false);
  const [tempListName, setTempListName] = useState('');
  const [tempTrackText, setTempTrackText] = useState('');
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const activeStats = useMemo(() => {
    const ready = activePack.tracks.filter(
      (t) => t.selectedMatch && t.selectedMatch.previewUrl
    ).length;
    return { ready, total: activePack.tracks.length };
  }, [activePack.tracks]);

  const handleImportSpotifyTemporary = async () => {
    const trimmed = spotifyUrl.trim();
    if (!trimmed) {
      setSpotifyError('Paste a public Spotify playlist link first.');
      return;
    }

    setSpotifyError(null);
    setIsImportingSpotify(true);
    try {
      const res = await fetch('/api/introdrop/import-spotify-playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !Array.isArray(data.tracks)) {
        const msg =
          typeof data?.error === 'string'
            ? data.error
            : 'Could not import that Spotify playlist. Make sure it is set to Public.';
        setSpotifyError(msg);
        onNotify(msg, 'warning');
        return;
      }

      const rawLines = (data.tracks as Array<{ artist?: string; title?: string; rawInput?: string }>)
        .map((t) => {
          const artist = String(t.artist || '').trim();
          const title = String(t.title || '').trim();
          if (artist && title) return `${artist} - ${title}`;
          return String(t.rawInput || title || artist).trim();
        })
        .filter(Boolean)
        .join('\n');

      const parsed = parseTracklistInput(rawLines);
      if (parsed.length === 0) {
        setSpotifyError('No playable song titles were detected in that playlist.');
        return;
      }

      const { added: newTracks, skippedCount } = dedupeAppendedTracks([], createPendingTracks(parsed));
      const playlistTitle =
        typeof data.playlistName === 'string' && data.playlistName.trim()
          ? data.playlistName.trim()
          : 'Imported Spotify Playlist';
      const nowIso = new Date().toISOString();

      const tempPack: QuizPack = {
        id: `temp-spotify-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: playlistTitle,
        description: 'Temporary Spotify playlist (removed when the game is closed).',
        createdAt: nowIso,
        updatedAt: nowIso,
        isStarter: false,
        isAdminPack: false,
        isTemporary: true,
        tracks: newTracks,
      };

      onAddTemporaryPack(tempPack, true);
      setSpotifyUrl('');
      const dupNote =
        skippedCount > 0
          ? `, ignored ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'}`
          : '';
      onNotify(
        `Loaded temporary playlist "${playlistTitle}" (${newTracks.length} songs${dupNote}). Syncing audio previews…`,
        'success'
      );
    } catch {
      const msg = 'Could not connect to the playlist importer. Try again in a moment.';
      setSpotifyError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsImportingSpotify(false);
    }
  };

  const handleCreateTemporaryFromText = () => {
    const parsed = parseTracklistInput(tempTrackText);
    if (parsed.length === 0) {
      onNotify('Paste at least one song (e.g. Artist - Song Title) to create a temporary playlist.', 'warning');
      return;
    }

    const { added: newTracks, skippedCount } = dedupeAppendedTracks([], createPendingTracks(parsed));
    const title = tempListName.trim() || `Temporary Playlist (${newTracks.length} songs)`;
    const nowIso = new Date().toISOString();

    const tempPack: QuizPack = {
      id: `temp-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: title,
      description: 'Temporary streamer playlist (removed when the game is closed).',
      createdAt: nowIso,
      updatedAt: nowIso,
      isStarter: false,
      isAdminPack: false,
      isTemporary: true,
      tracks: newTracks,
    };

    onAddTemporaryPack(tempPack, true);
    setTempListName('');
    setTempTrackText('');
    setShowQuickList(false);
    const dupNote =
      skippedCount > 0
        ? `, ignored ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'}`
        : '';
    onNotify(
      `Loaded temporary playlist "${title}" (${newTracks.length} songs${dupNote}). Syncing audio previews…`,
      'success'
    );
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setTempTrackText(text);
      if (!tempListName.trim()) {
        setTempListName(file.name.replace(/\.(csv|txt)$/i, ''));
      }
      setShowQuickList(true);
      onNotify(`Loaded "${file.name}". Click Load Temporary Playlist to start matching clips.`, 'info');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const renderPackCard = (pack: QuizPack, badgeLabel: string, badgeClass: string, removable = false) => {
    const isActive = activePack.id === pack.id;
    const readyCount = pack.tracks.filter((t) => t.selectedMatch && t.selectedMatch.previewUrl).length;

    return (
      <div
        key={pack.id}
        className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 ${
          isActive
            ? 'bg-[#2B0948] border-[#F6C915] shadow-lg shadow-[#F6C915]/10'
            : 'bg-[#1B052E]/90 border-[#D4A437]/25 hover:border-[#F6C915]/60'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-black text-white leading-snug">{pack.name}</h3>
            <span
              className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wide border ${badgeClass}`}
            >
              {badgeLabel}
            </span>
          </div>
          {pack.description && (
            <p className="text-xs text-[#C8B2DE] line-clamp-2">{pack.description}</p>
          )}
          <div className="flex items-center gap-3 pt-1 text-[11px] font-semibold text-[#B89FD4]">
            <span className="inline-flex items-center gap-1">
              <Music2 className="w-3.5 h-3.5 text-[#F6C915]" />
              {pack.tracks.length} songs
            </span>
            {readyCount > 0 && (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {readyCount} clips ready
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectPack(pack.id, true)}
            disabled={isBatchFetching && !isActive}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-colors cursor-pointer ${
              isActive
                ? 'bg-[#F6C915] text-[#1D0830]'
                : 'bg-[#11031D] hover:bg-[#3A0E61] text-[#FFE47A] border border-[#D4A437]/35'
            }`}
          >
            {isActive ? 'Selected Pack' : 'Select & Sync'}
          </button>

          {isActive && (
            <button
              type="button"
              onClick={onLaunchLive}
              disabled={activeStats.ready === 0}
              className="py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 border border-emerald-400/45 text-emerald-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Play</span>
            </button>
          )}

          {removable && (
            <button
              type="button"
              onClick={() => onRemoveTemporaryPack(pack.id)}
              title="Remove temporary playlist"
              className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 space-y-5">
      {/* Prominent Temporary Notice Banner */}
      <div className="rounded-2xl bg-amber-500/12 border border-[#F6C915]/45 p-4 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#F6C915]/20 border border-[#F6C915]/45 flex items-center justify-center text-[#F6C915] shrink-0 mt-0.5">
          <Clock className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-black text-[#FFE47A]">
            Temporary Streamer Playlists vs. Official Packs
          </h2>
          <p className="text-xs text-[#E5DBF0] leading-relaxed">
            Pick any official or admin-created playlist below, or import a public Spotify playlist for this stream.{' '}
            <strong className="text-[#FFE47A]">
              Streamer-imported playlists are temporary for this session only and will be automatically removed when the game is closed or refreshed.
            </strong>{' '}
            Permanent packs are created and managed in the main site Admin Panel.
          </p>
        </div>
      </div>

      {/* Active Pack Status Bar */}
      <div className="rounded-2xl bg-[#1B052E]/90 border border-[#D4A437]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#2B0948] border border-[#F6C915]/45 flex items-center justify-center text-[#F6C915] shrink-0">
            <Disc3 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-black text-white truncate">{activePack.name}</span>
              {activePack.isTemporary && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-black uppercase">
                  Temporary · Session Only
                </span>
              )}
            </div>
            <p className="text-xs text-[#C8B2DE]">
              {activeStats.ready}/{activeStats.total} audio previews ready ({settings.country} storefront)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isBatchFetching ? (
            <button
              type="button"
              onClick={onCancelBatchFetch}
              className="px-3.5 py-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/45 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Sync</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartBatchFetch(activePack)}
              disabled={activePack.tracks.length === 0}
              className="px-3.5 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] disabled:opacity-40 border border-[#D4A437]/35 text-[#FFE47A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Sync Audio Previews</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLaunchLive}
            disabled={activeStats.ready === 0}
            className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-40 text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Launch Live Stage ({activeStats.ready})</span>
          </button>
        </div>

        {isBatchFetching && batchProgress && (
          <div className="w-full pt-2 border-t border-[#D4A437]/20 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFE47A] font-bold flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F6C915]" />
                Matching songs via iTunes…
              </span>
              <span className="font-mono text-[#C8B2DE]">
                {batchProgress.completed}/{batchProgress.total}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#11031D] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D4A437] via-[#F6C915] to-[#FFE47A] transition-all duration-200"
                style={{
                  width: `${
                    batchProgress.total > 0
                      ? Math.round((batchProgress.completed / batchProgress.total) * 100)
                      : 10
                  }%`,
                }}
              />
            </div>
            <p className="text-[11px] text-[#B89FD4] truncate">{batchProgress.label}</p>
          </div>
        )}
      </div>

      {/* Import Temporary Spotify Playlist / Quick Tracklist */}
      <div className="rounded-2xl bg-[#1B052E]/90 border border-emerald-400/35 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-emerald-300 flex items-center gap-1.5">
              <Link2 className="w-4 h-4" />
              <span>Import Temporary Spotify Playlist</span>
            </h3>
            <p className="text-xs text-[#C8B2DE] mt-0.5">
              Paste any <strong className="text-white">Public</strong> Spotify playlist link to split it into playable songs for this session only.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[11px] font-bold text-[#FFE47A] flex items-center gap-1 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Upload CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQuickList((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[11px] font-bold text-[#FFE47A] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showQuickList ? 'Hide Quick List' : 'Paste Tracklist'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={spotifyUrl}
            onChange={(e) => {
              setSpotifyUrl(e.target.value);
              if (spotifyError) setSpotifyError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isImportingSpotify) {
                e.preventDefault();
                void handleImportSpotifyTemporary();
              }
            }}
            placeholder="https://open.spotify.com/playlist/..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#11031D] border border-emerald-400/35 text-xs sm:text-sm text-white placeholder-[#7A6394] focus:border-emerald-300 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleImportSpotifyTemporary()}
            disabled={isImportingSpotify || !spotifyUrl.trim()}
            className="px-4 py-2.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-45 border border-emerald-400/55 text-emerald-100 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {isImportingSpotify ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Importing Songs…</span>
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4" />
                <span>Load Temporary Playlist</span>
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] text-amber-200/90 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 shrink-0 text-[#F6C915]" />
          <span>
            Imported playlists are kept in memory for this session only and disappear automatically when you close or reload IntroDrop Live.
          </span>
        </p>

        {spotifyError && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200 font-semibold">
            {spotifyError}
          </div>
        )}

        {/* Collapsible Temporary Quick Tracklist / CSV Input */}
        {showQuickList && (
          <div className="pt-3 border-t border-[#D4A437]/20 space-y-2.5">
            <input
              type="text"
              value={tempListName}
              onChange={(e) => setTempListName(e.target.value)}
              placeholder="Temporary playlist name (optional)"
              className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 text-xs text-white placeholder-[#7A6394] focus:border-[#F6C915] focus:outline-none"
            />
            <textarea
              value={tempTrackText}
              onChange={(e) => setTempTrackText(e.target.value)}
              rows={5}
              placeholder={`Paste one song per line or Exportify CSV:\nQueen - Don't Stop Me Now\nWhitney Houston - I Wanna Dance with Somebody\nThe Killers - Mr. Brightside`}
              className="w-full rounded-xl bg-[#11031D] border border-[#D4A437]/30 p-3 text-xs font-mono text-[#E5DBF0] placeholder-[#7A6394] focus:border-[#F6C915] focus:outline-none resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowQuickList(false)}
                className="px-3 py-1.5 rounded-xl bg-[#2B0948] text-xs font-bold text-[#C8B2DE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateTemporaryFromText}
                disabled={!tempTrackText.trim()}
                className="px-4 py-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-40 text-[#1D0830] text-xs font-black cursor-pointer"
              >
                Load Temporary Playlist
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Temporary Session Playlists */}
      {tempPacks.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F6C915]" />
              <span>Your Temporary Session Playlists ({tempPacks.length})</span>
            </h3>
            <span className="text-[11px] text-[#C8B2DE]">
              Removed automatically when the game closes
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tempPacks.map((tp) =>
              renderPackCard(
                tp,
                'Temporary',
                'bg-amber-500/20 border-amber-400/50 text-amber-200',
                true
              )
            )}
          </div>
        </div>
      )}

      {/* Permanent Admin-Created Playlists */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[#F6C915]" />
            <span>Site Created Playlists ({adminPacks.length})</span>
          </h3>
          <button
            type="button"
            onClick={onRefreshAdminPacks}
            disabled={isLoadingAdminPacks}
            className="px-2.5 py-1 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[11px] font-bold text-[#FFE47A] inline-flex items-center gap-1 cursor-pointer"
          >
            {isLoadingAdminPacks ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        {adminPacks.length === 0 ? (
          <div className="rounded-2xl bg-[#1B052E]/65 border border-[#D4A437]/20 p-5 text-center text-xs text-[#C8B2DE]">
            No custom site playlists have been published by an admin yet. Pick a Starter Pack below or import a temporary Spotify playlist above.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {adminPacks.map((ap) =>
              renderPackCard(
                ap,
                'Site Pack',
                'bg-[#F6C915]/20 border-[#F6C915]/50 text-[#FFE47A]'
              )
            )}
          </div>
        )}
      </div>

      {/* Built-in Starter Packs */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-black text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#F6C915]" />
          <span>Official Starter Packs ({starterPacks.length})</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {starterPacks.map((sp) =>
            renderPackCard(
              sp,
              'Starter',
              'bg-purple-500/20 border-purple-400/45 text-purple-200'
            )
          )}
        </div>
      </div>
    </div>
  );
};
