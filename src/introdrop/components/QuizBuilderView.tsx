import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type { AudioClipState, PlayClipOptions } from '../hooks/useAudioClipEngine';
import type {
  GameSettings,
  ITunesTrackCandidate,
  QuizPack,
  QuizTrack,
} from '../types/quiz';
import { searchTrackOnITunes } from '../utils/itunesJsonp';
import { sortTracksNeedsAttentionFirst } from '../utils/roundDeck';
import { exportPackAsJsonFile, parseImportedPackJson } from '../utils/storage';
import {
  createPendingTracks,
  dedupeAppendedTracks,
  parseTracklistInput,
} from '../utils/tracklistParser';
import { ArtworkTile } from './ArtworkTile';

const SAMPLE_TRACKLIST = `Queen - Don't Stop Me Now
Whitney Houston - I Wanna Dance with Somebody
The Killers - Mr. Brightside
Michael Jackson - Billie Jean
Outkast - Hey Ya!
Fleetwood Mac - Dreams
a-ha - Take On Me
Daft Punk - One More Time`;

interface QuizBuilderViewProps {
  pack: QuizPack;
  starterPacks: QuizPack[];
  savedPacks: QuizPack[];
  settings: GameSettings;
  audioState: AudioClipState;
  onPlayClip: (opts: PlayClipOptions) => Promise<void>;
  onPauseAudio: () => void;
  onUpdatePack: (updated: QuizPack) => void;
  onCreateNewPack: () => void;
  onSavePackCopy: (pack: QuizPack) => void;
  onDeleteSavedPack: (packId: string) => void;
  onSelectPack: (packId: string, autoFetch?: boolean) => void;
  onImportPack: (pack: QuizPack) => void;
  onStartBatchFetch: (packToFetch?: QuizPack) => void;
  onCancelBatchFetch: () => void;
  isBatchFetching: boolean;
  batchProgress: { completed: number; total: number; label: string } | null;
  onLaunchLive: () => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  adminMode?: boolean;
  isSavingPack?: boolean;
}

export const QuizBuilderView: React.FC<QuizBuilderViewProps> = ({
  pack,
  starterPacks,
  savedPacks,
  settings,
  audioState,
  onPlayClip,
  onPauseAudio,
  onUpdatePack,
  onCreateNewPack,
  onSavePackCopy,
  onDeleteSavedPack,
  onSelectPack,
  onImportPack,
  onStartBatchFetch,
  onCancelBatchFetch,
  isBatchFetching,
  batchProgress,
  onLaunchLive,
  onNotify,
  adminMode = false,
  isSavingPack = false,
}) => {
  const [bulkText, setBulkText] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [isImportingSpotify, setIsImportingSpotify] = useState(false);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);
  const [swapTrack, setSwapTrack] = useState<QuizTrack | null>(null);
  const [swapQuery, setSwapQuery] = useState('');
  const [swapResults, setSwapResults] = useState<ITunesTrackCandidate[]>([]);
  const [isSwapSearching, setIsSwapSearching] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const packTitleInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    let matched = 0;
    let low = 0;
    let missing = 0;
    let pending = 0;
    for (const t of pack.tracks) {
      if (t.status === 'matched' && t.selectedMatch?.previewUrl) matched++;
      else if (t.status === 'low_confidence' && t.selectedMatch?.previewUrl) low++;
      else if (t.status === 'not_found') missing++;
      else pending++;
    }
    return { matched, low, missing, pending, ready: matched + low };
  }, [pack.tracks]);

  const handleBulkAdd = (replaceExisting: boolean) => {
    const parsed = parseTracklistInput(bulkText);
    if (parsed.length === 0) {
      onNotify('Paste at least one song (e.g. "Artist - Song Title") or upload a CSV.', 'warning');
      return;
    }
    const rawNewTracks = createPendingTracks(parsed);
    const { added, skippedCount } = dedupeAppendedTracks(
      replaceExisting ? [] : pack.tracks,
      rawNewTracks
    );

    if (added.length === 0) {
      setBulkText('');
      onNotify(
        `All ${skippedCount} track${skippedCount === 1 ? '' : 's'} are already in this playlist — ignored duplicates.`,
        'info'
      );
      return;
    }

    const updated: QuizPack = {
      ...pack,
      updatedAt: new Date().toISOString(),
      tracks: sortTracksNeedsAttentionFirst(replaceExisting ? added : [...pack.tracks, ...added]),
    };
    onUpdatePack(updated);
    setBulkText('');
    const dupNote =
      skippedCount > 0
        ? ` (ignored ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'})`
        : '';
    onNotify(
      `${replaceExisting ? 'Replaced with' : 'Added'} ${added.length} track${added.length === 1 ? '' : 's'}${dupNote}. Fetching audio previews…`,
      'success'
    );
    onStartBatchFetch(updated);
  };

  const handleSpotifyPlaylistImport = async (mode: 'new_pack' | 'append') => {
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
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        playlistName?: string;
        tracks?: Array<{ artist: string; title: string; rawInput: string }>;
      } | null;

      if (!res.ok || !data?.ok || !Array.isArray(data.tracks) || data.tracks.length === 0) {
        const msg =
          data?.error ||
          'Could not import that Spotify playlist. Ensure it is Public or use Exportify CSV.';
        setSpotifyError(msg);
        onNotify(msg, 'error');
        return;
      }

      const rawPendingTracks = createPendingTracks(
        data.tracks.map((t) => ({
          rawInput: t.rawInput,
          queryArtist: t.artist,
          queryTitle: t.title,
        }))
      );

      if (mode === 'new_pack') {
        const { added: uniqueTracks, skippedCount } = dedupeAppendedTracks([], rawPendingTracks);
        const now = new Date().toISOString();
        const newPack: QuizPack = {
          id: `pack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: data.playlistName || 'Spotify Playlist',
          description: `Imported from Spotify (${uniqueTracks.length} songs)`,
          tracks: uniqueTracks,
          createdAt: now,
          updatedAt: now,
          isStarter: false,
        };
        onImportPack(newPack);
        setSpotifyUrl('');
        const dupNote =
          skippedCount > 0
            ? ` (ignored ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'})`
            : '';
        onNotify(
          `Imported "${newPack.name}" with ${uniqueTracks.length} separated songs${dupNote} — fetching audio previews…`,
          'success'
        );
      } else {
        const { added, skippedCount } = dedupeAppendedTracks(pack.tracks, rawPendingTracks);
        if (added.length === 0) {
          setSpotifyUrl('');
          onNotify(
            `All ${skippedCount} song${skippedCount === 1 ? '' : 's'} from "${data.playlistName || 'Spotify'}" are already in this playlist — ignored duplicates.`,
            'info'
          );
          return;
        }
        const updated: QuizPack = {
          ...pack,
          updatedAt: new Date().toISOString(),
          tracks: sortTracksNeedsAttentionFirst([...pack.tracks, ...added]),
        };
        onUpdatePack(updated);
        setSpotifyUrl('');
        const dupNote =
          skippedCount > 0
            ? ` (ignored ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'})`
            : '';
        onNotify(
          `Added ${added.length} song${added.length === 1 ? '' : 's'} from "${data.playlistName || 'Spotify'}"${dupNote} — fetching audio previews…`,
          'success'
        );
        onStartBatchFetch(updated);
      }
    } catch {
      const msg = 'Network error while importing Spotify playlist. Please try again.';
      setSpotifyError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsImportingSpotify(false);
    }
  };

  const handleClickNewPack = () => {
    onCreateNewPack();
    window.setTimeout(() => {
      packTitleInputRef.current?.focus();
      packTitleInputRef.current?.select();
    }, 40);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setBulkText(text);
      onNotify(`Loaded "${file.name}" into importer — click Append or Replace to process.`, 'info');
    } catch {
      onNotify('Could not read the selected CSV/text file.', 'error');
    }
  };

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedPackJson(text);
      onImportPack({
        ...imported,
        tracks: sortTracksNeedsAttentionFirst(imported.tracks),
      });
      onNotify(`Imported "${imported.name}" (${imported.tracks.length} tracks).`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invalid JSON quiz pack.', 'error');
    }
  };

  const moveTrack = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= pack.tracks.length) return;
    const arr = [...pack.tracks];
    const tmp = arr[index];
    arr[index] = arr[nextIdx];
    arr[nextIdx] = tmp;
    onUpdatePack({ ...pack, updatedAt: new Date().toISOString(), tracks: arr });
  };

  const deleteTrack = (trackId: string) => {
    onUpdatePack({
      ...pack,
      updatedAt: new Date().toISOString(),
      tracks: pack.tracks.filter((t) => t.id !== trackId),
    });
  };

  const updateTrackOffset = (trackId: string, startOffset: number) => {
    onUpdatePack({
      ...pack,
      updatedAt: new Date().toISOString(),
      tracks: pack.tracks.map((t) => (t.id === trackId ? { ...t, startOffset } : t)),
    });
  };

  const openSwapModal = (track: QuizTrack) => {
    setSwapTrack(track);
    setSwapQuery(`${track.queryArtist} ${track.queryTitle}`.trim());
    setSwapResults(track.alternatives ?? []);
  };

  const runManualSwapSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!swapQuery.trim() || !swapTrack) return;
    setIsSwapSearching(true);
    try {
      const res = await searchTrackOnITunes(swapTrack.queryArtist, swapTrack.queryTitle, settings.country, {
        bypassCache: true,
        customSearchTerm: swapQuery.trim(),
      });
      setSwapResults(res.alternatives);
      if (res.alternatives.length === 0) {
        onNotify('No iTunes tracks found for that search term.', 'warning');
      }
    } finally {
      setIsSwapSearching(false);
    }
  };

  const applySwapCandidate = (candidate: ITunesTrackCandidate) => {
    if (!swapTrack) return;
    const nextTracks = pack.tracks.map((t) =>
      t.id === swapTrack.id
        ? {
            ...t,
            status: candidate.previewUrl ? ('matched' as const) : ('not_found' as const),
            statusNote: undefined,
            selectedMatch: candidate,
            alternatives: swapResults.length > 0 ? swapResults : t.alternatives,
          }
        : t
    );
    onUpdatePack({
      ...pack,
      updatedAt: new Date().toISOString(),
      tracks: sortTracksNeedsAttentionFirst(nextTracks),
    });
    setSwapTrack(null);
    onNotify(`Updated match to "${candidate.trackName}" by ${candidate.artistName}.`, 'success');
  };

  const handleAudition = (trackId: string, url: string, startOffset = 0) => {
    if (audioState.isPlaying && audioState.activeTrackId === trackId) {
      onPauseAudio();
      return;
    }
    void onPlayClip({
      url,
      trackId,
      startOffset,
      duration: 6,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 space-y-5">
      {/* Pack Library Strip */}
      <div className="rounded-2xl bg-[#1B052E]/90 border border-[#D4A437]/25 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-white">
              {adminMode ? 'IntroDrop Solo & Live — Official & Admin Quiz Packs' : 'Quiz Packs Library'}
            </h2>
            <p className="text-xs text-[#C8B2DE]">
              {adminMode
                ? 'Packs created, uploaded manually, or imported from Spotify here are stored permanently and available in both IntroDrop Solo and IntroDrop Live.'
                : 'Choose a starter pack, load your saved packs, or import a custom Spotify/CSV list.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClickNewPack}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-black text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>New Pack</span>
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-xs font-bold text-[#FFE47A] flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={() => exportPackAsJsonFile(pack)}
              className="px-3 py-1.5 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-xs font-bold text-[#FFE47A] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => onSavePackCopy(pack)}
              disabled={isSavingPack}
              className="px-3 py-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-50 text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              {isSavingPack ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{adminMode ? 'Save to Site Library' : 'Save Pack'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {starterPacks.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => onSelectPack(sp.id, true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                pack.id === sp.id
                  ? 'bg-[#F6C915] text-[#1D0830] border-[#F6C915]'
                  : 'bg-[#11031D] text-[#E5DBF0] border-[#D4A437]/25 hover:border-[#F6C915]/60'
              }`}
            >
              ★ {sp.name}
            </button>
          ))}
          {savedPacks.map((sp) => (
            <div
              key={sp.id}
              className={`inline-flex items-center rounded-xl border text-xs font-bold overflow-hidden ${
                pack.id === sp.id
                  ? 'bg-[#F6C915] text-[#1D0830] border-[#F6C915]'
                  : 'bg-[#23063A] text-[#E5DBF0] border-[#D4A437]/25'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPack(sp.id, false)}
                className="px-3 py-1.5 cursor-pointer"
              >
                {sp.name} ({sp.tracks.length})
              </button>
              <button
                type="button"
                onClick={() => onDeleteSavedPack(sp.id)}
                className="px-2 py-1.5 hover:bg-rose-500/25 cursor-pointer"
                title="Delete saved pack"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Two-Column Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Left: Pack Details & Bulk Importer */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#1B052E]/95 border border-[#D4A437]/30 p-4 space-y-3">
            <h3 className="text-sm font-black text-[#FFE47A] uppercase tracking-wider">
              Pack Metadata
            </h3>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#C8B2DE]">Pack Title</span>
              <input
                ref={packTitleInputRef}
                type="text"
                value={pack.name}
                onChange={(e) =>
                  onUpdatePack({ ...pack, name: e.target.value, updatedAt: new Date().toISOString() })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/25 focus:border-[#F6C915] focus:outline-none text-sm text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#C8B2DE]">Description</span>
              <textarea
                rows={2}
                value={pack.description}
                onChange={(e) =>
                  onUpdatePack({
                    ...pack,
                    description: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/25 focus:border-[#F6C915] focus:outline-none text-xs text-white resize-none"
              />
            </label>
          </div>

          {/* Direct Spotify Playlist Importer */}
          <div className="rounded-2xl bg-gradient-to-b from-[#1D0733] to-[#160524] border border-emerald-400/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <Music2 className="w-4 h-4 text-emerald-400" />
                Spotify Playlist Import
              </h3>
              <span className="text-[10px] font-mono text-emerald-200/80 uppercase">Auto-Split</span>
            </div>
            <p className="text-[11px] text-[#C8B2DE] leading-relaxed">
              Paste any <strong className="text-white">public</strong> Spotify playlist link (Share → Copy link to playlist) to split every song into separate tracks and auto-match audio previews.
            </p>
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-[#A88FC4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={spotifyUrl}
                onChange={(e) => {
                  setSpotifyUrl(e.target.value);
                  if (spotifyError) setSpotifyError(null);
                }}
                placeholder="https://open.spotify.com/playlist/..."
                disabled={isImportingSpotify}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#11031D] border border-emerald-400/30 focus:border-emerald-400 focus:outline-none text-xs text-white placeholder-[#7A5999]"
              />
            </div>
            {spotifyError && (
              <p className="text-[11px] text-rose-300 font-semibold">{spotifyError}</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSpotifyPlaylistImport('new_pack')}
                disabled={isImportingSpotify || !spotifyUrl.trim()}
                className="flex-1 px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-[#11031D] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isImportingSpotify ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FilePlus2 className="w-3.5 h-3.5" />
                )}
                <span>Import as New Pack</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSpotifyPlaylistImport('append')}
                disabled={isImportingSpotify || !spotifyUrl.trim()}
                className="px-3 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] disabled:opacity-45 border border-emerald-400/35 text-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Append</span>
              </button>
            </div>
            <p className="text-[10px] text-[#A88FC4]">
              Imports up to 100 songs per public link. For private playlists or 100+ songs, export a CSV with Exportify and upload it below.
            </p>
          </div>

          <div className="rounded-2xl bg-[#1B052E]/95 border border-[#D4A437]/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#FFE47A] uppercase tracking-wider flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-[#F6C915]" />
                Bulk Tracklist Importer
              </h3>
              <button
                type="button"
                onClick={() => setBulkText(SAMPLE_TRACKLIST)}
                className="text-[11px] font-bold text-[#F6C915] hover:underline cursor-pointer"
              >
                Paste Sample
              </button>
            </div>
            <p className="text-[11px] text-[#C8B2DE]">
              Paste Exportify/Spotify CSV rows, tab-separated playlists, or one{' '}
              <code className="text-[#FFE47A]">Artist - Song Title</code> per line.
            </p>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`Queen - Bohemian Rhapsody\nWhitney Houston - I Wanna Dance with Somebody\n...or drop a Spotify Exportify CSV`}
              className="w-full px-3 py-2.5 rounded-xl bg-[#11031D] border border-[#D4A437]/25 focus:border-[#F6C915] focus:outline-none text-xs font-mono text-white placeholder-[#7A5999]"
            />

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleCsvUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="px-3 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-xs font-bold text-[#FFE47A] cursor-pointer"
              >
                Upload CSV/TXT
              </button>
              <button
                type="button"
                onClick={() => handleBulkAdd(false)}
                disabled={!bulkText.trim()}
                className="flex-1 px-3 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-45 text-[#1D0830] text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Append</span>
              </button>
              <button
                type="button"
                onClick={() => handleBulkAdd(true)}
                disabled={!bulkText.trim()}
                className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
              >
                Replace
              </button>
            </div>
          </div>
        </div>

        {/* Right: Track Queue & iTunes Audio Status */}
        <div className="rounded-2xl bg-[#1B052E]/95 border border-[#D4A437]/30 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D4A437]/20">
            <div>
              <h3 className="text-base font-black text-white">
                Tracks ({pack.tracks.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono mt-0.5">
                <span className="text-emerald-300 font-bold">{stats.matched} matched</span>
                {stats.low > 0 && <span className="text-[#FFE47A] font-bold">{stats.low} review (top)</span>}
                {stats.pending > 0 && <span className="text-[#C8B2DE]">{stats.pending} pending</span>}
                {stats.missing > 0 && <span className="text-rose-300 font-bold">{stats.missing} missing (top)</span>}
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
                  <span>Cancel Fetch</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartBatchFetch()}
                  disabled={pack.tracks.length === 0}
                  className="px-3.5 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] disabled:opacity-40 border border-[#D4A437]/35 text-[#FFE47A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#F6C915]" />
                  <span>Fetch Audio Previews</span>
                </button>
              )}

              {adminMode ? (
                <button
                  type="button"
                  onClick={() => onSavePackCopy(pack)}
                  disabled={isSavingPack || pack.tracks.length === 0}
                  className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-40 text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  {isSavingPack ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save &amp; Publish ({stats.ready} ready)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLaunchLive}
                  disabled={stats.ready === 0}
                  className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-40 text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Launch Live Stage ({stats.ready})</span>
                </button>
              )}
            </div>
          </div>

          {isBatchFetching && batchProgress && (
            <div className="p-3 rounded-xl bg-[#11031D] border border-[#F6C915]/35 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#FFE47A] font-bold flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F6C915]" />
                  Matching via iTunes ({settings.country})…
                </span>
                <span className="font-mono text-[#C8B2DE]">
                  {batchProgress.completed}/{batchProgress.total}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#23063A] overflow-hidden">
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

          {/* Track List */}
          <div className="space-y-2 max-h-[620px] overflow-y-auto pr-1">
            {pack.tracks.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#B89FD4]">
                No tracks yet. Paste songs on the left or pick a Starter Pack above.
              </div>
            ) : (
              pack.tracks.map((track, idx) => {
                const match = track.selectedMatch;
                const isThisPlaying = audioState.isPlaying && audioState.activeTrackId === track.id;
                const isMissing = track.status === 'not_found';
                const isReview = track.status === 'low_confidence';
                return (
                  <div
                    key={track.id}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3 ${
                      isMissing
                        ? 'bg-rose-950/35 border-rose-400/50'
                        : isReview
                          ? 'bg-amber-950/30 border-[#F6C915]/55'
                          : 'bg-[#23063A]/65 border-[#D4A437]/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="w-6 text-center text-xs font-mono font-bold text-[#B89FD4] shrink-0">
                        {idx + 1}
                      </span>
                      <ArtworkTile
                        src={match?.artworkUrl100}
                        alt={match?.trackName || track.queryTitle}
                        sizeClass="w-11 h-11"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">
                            {match ? match.trackName : track.queryTitle || track.rawInput}
                          </span>
                          {track.status === 'matched' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                          {isReview && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#FFE47A] shrink-0">
                              <AlertTriangle className="w-3.5 h-3.5 text-[#F6C915]" />
                              Review
                            </span>
                          )}
                          {isMissing && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-rose-300 shrink-0">
                              <XCircle className="w-3.5 h-3.5 text-rose-400" />
                              Missing
                            </span>
                          )}
                          {track.status === 'searching' && (
                            <Loader2 className="w-3.5 h-3.5 text-[#F6C915] animate-spin shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#C8B2DE] truncate">
                          {match ? match.artistName : track.queryArtist || 'Pending iTunes lookup'}
                          {track.statusNote ? ` · ${track.statusNote}` : ''}
                        </p>

                        {/* Cue Start Offset Slider */}
                        {match?.previewUrl && (
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="text-[10px] font-mono text-[#B89FD4] shrink-0">
                              Cue: +{track.startOffset}s
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={25}
                              step={1}
                              value={track.startOffset}
                              onChange={(e) => updateTrackOffset(track.id, Number(e.target.value))}
                              aria-label="Preview cue start offset in seconds"
                              className="introdrop-slider w-28"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      {match?.previewUrl && (
                        <button
                          type="button"
                          onClick={() => handleAudition(track.id, match.previewUrl, track.startOffset)}
                          className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                            isThisPlaying
                              ? 'bg-[#F6C915] text-[#1D0830] border-[#F6C915]'
                              : 'bg-[#11031D] hover:bg-[#2B0948] text-[#FFE47A] border-[#D4A437]/25'
                          }`}
                          title="Audition 6s clip"
                        >
                          {isThisPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openSwapModal(track)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#11031D] hover:bg-[#2B0948] border border-[#D4A437]/25 text-[11px] font-bold text-[#FFE47A] cursor-pointer"
                      >
                        Swap Match
                      </button>

                      <button
                        type="button"
                        onClick={() => moveTrack(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg bg-[#11031D] hover:bg-[#2B0948] disabled:opacity-30 text-[#C8B2DE] cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveTrack(idx, 1)}
                        disabled={idx === pack.tracks.length - 1}
                        className="p-1.5 rounded-lg bg-[#11031D] hover:bg-[#2B0948] disabled:opacity-30 text-[#C8B2DE] cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTrack(track.id)}
                        className="p-1.5 rounded-lg bg-[#11031D] hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                        title="Remove track"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Swap Match Modal */}
      {swapTrack && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSwapTrack(null)}
        >
          <div
            className="w-full max-w-xl rounded-3xl bg-[#1B052E] border-2 border-[#D4A437]/50 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#23063A] border-b border-[#D4A437]/25 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white">Swap iTunes Audio Match</h3>
                <p className="text-xs text-[#C8B2DE]">
                  Original: {swapTrack.rawInput || `${swapTrack.queryArtist} - ${swapTrack.queryTitle}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTrack(null)}
                className="p-1.5 rounded-lg bg-[#11031D] text-[#C8B2DE] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <form onSubmit={runManualSwapSearch} className="flex gap-2">
                <input
                  type="text"
                  value={swapQuery}
                  onChange={(e) => setSwapQuery(e.target.value)}
                  placeholder="Search iTunes song or artist…"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#11031D] border border-[#D4A437]/30 focus:border-[#F6C915] focus:outline-none text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={isSwapSearching || !swapQuery.trim()}
                  className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-50 text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {isSwapSearching ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Search</span>
                </button>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {swapResults.length === 0 ? (
                  <p className="text-xs text-[#B89FD4] text-center py-8">
                    Search above to find alternate iTunes studio versions.
                  </p>
                ) : (
                  swapResults.map((cand) => {
                    const isPlayingCand =
                      audioState.isPlaying && audioState.activeTrackId === `swap_${cand.trackId}`;
                    return (
                      <div
                        key={cand.trackId}
                        className="p-2.5 rounded-xl bg-[#23063A]/80 border border-[#D4A437]/20 flex items-center gap-3"
                      >
                        <ArtworkTile src={cand.artworkUrl100} alt={cand.trackName} sizeClass="w-11 h-11" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-white truncate">{cand.trackName}</div>
                          <div className="text-xs text-[#FFE47A] truncate">{cand.artistName}</div>
                          <div className="text-[11px] text-[#B89FD4] truncate">
                            {cand.collectionName} · {cand.releaseYear}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {cand.previewUrl && (
                            <button
                              type="button"
                              onClick={() => handleAudition(`swap_${cand.trackId}`, cand.previewUrl, 0)}
                              className="p-2 rounded-lg bg-[#11031D] hover:bg-[#2B0948] border border-[#D4A437]/25 text-[#FFE47A] cursor-pointer"
                              title="Preview"
                            >
                              {isPlayingCand ? (
                                <Pause className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => applySwapCandidate(cand)}
                            className="px-3 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] text-xs font-black cursor-pointer"
                          >
                            Use
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
