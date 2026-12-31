import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Crown,
  Disc3,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Headphones,
  Keyboard,
  ListMusic,
  Loader2,
  Mic2,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  RotateCcw,
  Shield,
  Shuffle,
  SkipForward,
  Smartphone,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Volume2,
  Vote,
  X,
  XCircle,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { WinTallyBadge } from '@/components/interactive-games/win-tally-badge';
import { getInteractiveAllTimeLeaderboard } from '@/lib/interactive-all-time';
import { getInteractiveWinCount } from '@/lib/interactive-win-tally';
import type { AudioClipState, PlayClipOptions } from '../hooks/useAudioClipEngine';
import type {
  AutoNextTrackOption,
  ClipDurationOption,
  GameMode,
  GameSettings,
  IntroDropOverlaySetFinale,
  IntroDropOverlayStanding,
  IntroDropOverlayVoteState,
  LiveTimerPhase,
  QuizPack,
  QuizTrack,
  RoundResult,
  VinylShieldMode,
} from '../types/quiz';
import type {
  TikTokRoomSnapshot,
  TikTokScoringConfig,
  TikTokViewerStanding,
} from '../types/tiktok';
import { evaluateTypedGuess } from '../utils/fuzzyMatch';
import {
  SONGS_PER_ROUND,
  VOTE_COOLDOWN_ROUNDS,
  dealRoundTracks,
  loadRecentPlayedPackIds,
  markTrackUsedInPack,
  pickNextRoundVotePacks,
  recordPlayedPackForVoteCooldown,
} from '../utils/roundDeck';
import { playStudioFx } from '../utils/soundFx';
import { VinylDisc } from './VinylDisc';
import { AudioWaveform } from './AudioWaveform';
import { TikTokLivePanel } from './TikTokLivePanel';

const CLIP_OPTIONS: ClipDurationOption[] = [1, 2, 5, 10, 15, 30];
const AUTO_NEXT_OPTIONS: AutoNextTrackOption[] = [5, 8, 10, 12, 15, 20];
const FIRST_CORRECT_LAG_SECONDS = 4;
const SET_FINALE_AUTO_SECONDS = 16;

export interface LiveStageSyncState {
  trackNumber: number;
  totalTracks: number;
  clipDuration: number;
  isRevealed: boolean;
  roundOutcome: 'idle' | 'correct' | 'missed' | 'skipped' | 'revealed';
  revealedTitle: string;
  revealedArtist: string;
  revealedAlbum: string;
  revealedYear: string;
  artworkUrl: string;
  liveGuessLeft: number | null;
  liveTimerPhase: LiveTimerPhase;
  firstCorrectDelayLeft?: number | null;
  autoAdvanceLeft?: number | null;
  nextRoundVote?: IntroDropOverlayVoteState | null;
  setFinale?: IntroDropOverlaySetFinale | null;
}

interface LivePlayViewProps {
  pack: QuizPack;
  starterPacks: QuizPack[];
  savedPacks: QuizPack[];
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  audioState: AudioClipState;
  onPlayClip: (opts: PlayClipOptions) => Promise<void>;
  onPauseAudio: () => void;
  onResumeAudio: () => Promise<void>;
  onStopAudio: () => void;
  onSetClipDuration?: (duration: number) => void;
  onSelectPack: (packId: string, autoFetch?: boolean) => void;
  onGoToBuilder: () => void;
  onGoToScoreboard: () => void;
  onOpenAllTime: () => void;
  onShufflePack: () => void;
  sessionScore: number;
  sessionStreak: number;
  onRecordRoundResult: (result: RoundResult) => void;
  onResetSession: () => void;
  onBeforeStartRound: (roundToken: string) => boolean;
  onRoundCompleted: (roundToken: string) => void;
  isBatchFetching: boolean;
  batchProgress: { completed: number; total: number; label: string } | null;
  tiktokSnapshot: TikTokRoomSnapshot;
  onTikTokConnect: (username: string) => void;
  onTikTokDisconnect: () => void;
  onTikTokReconnect: () => void;
  onTikTokStartRound: (payload: {
    trackId: string;
    trackTitle: string;
    artistName: string;
    clipDuration: number;
  }) => void;
  onTikTokRevealRound: () => void;
  onTikTokResetRound: () => void;
  onTikTokSendLocalChat: (username: string, comment: string) => void;
  onTikTokUpdateConfig: (patch: Partial<TikTokScoringConfig>) => void;
  onTikTokResetLeaderboard: () => void;
  onTikTokResetSessionStandings?: () => void;
  onTikTokAwardSetWin?: () => {
    winners: TikTokViewerStanding[];
    standings: TikTokViewerStanding[];
  };
  onTikTokStartVote?: (
    options: Array<{ packId: string; name: string; trackCount: number }>
  ) => void;
  onTikTokCloseVote?: () => { packId: string; name: string } | null;
  onTikTokCancelVote?: () => void;
  onStageSync: (state: LiveStageSyncState) => void;
  onRefreshTrackPreview?: (trackId: string) => Promise<string | null>;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  roundSeed?: number;
  autoOpenVoteSignal?: number;
  soloOnly?: boolean;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

const FALLBACK_DISTRACTORS: Array<{ title: string; artist: string }> = [
  { title: 'Dreams', artist: 'Fleetwood Mac' },
  { title: 'Blinding Lights', artist: 'The Weeknd' },
  { title: 'Superstition', artist: 'Stevie Wonder' },
  { title: 'Uptown Funk', artist: 'Mark Ronson ft. Bruno Mars' },
  { title: 'September', artist: 'Earth, Wind & Fire' },
  { title: 'Dancing Queen', artist: 'ABBA' },
];

export const LivePlayView: React.FC<LivePlayViewProps> = ({
  pack,
  starterPacks,
  savedPacks,
  settings,
  onUpdateSettings,
  audioState,
  onPlayClip,
  onPauseAudio,
  onResumeAudio,
  onStopAudio,
  onSetClipDuration,
  onSelectPack,
  onGoToBuilder,
  onGoToScoreboard,
  onOpenAllTime,
  onShufflePack,
  sessionScore,
  sessionStreak,
  onRecordRoundResult,
  onResetSession,
  onBeforeStartRound,
  onRoundCompleted,
  isBatchFetching,
  batchProgress,
  tiktokSnapshot,
  onTikTokConnect,
  onTikTokDisconnect,
  onTikTokReconnect,
  onTikTokStartRound,
  onTikTokRevealRound,
  onTikTokResetRound,
  onTikTokSendLocalChat,
  onTikTokUpdateConfig,
  onTikTokResetLeaderboard,
  onTikTokResetSessionStandings,
  onTikTokAwardSetWin,
  onTikTokStartVote,
  onTikTokCloseVote,
  onTikTokCancelVote,
  onStageSync,
  onRefreshTrackPreview,
  onNotify,
  roundSeed = 0,
  autoOpenVoteSignal = 0,
  soloOnly = false,
}) => {
  const effectiveGameMode: GameMode = soloOnly
    ? settings.gameMode === 'player_type'
      ? 'player_type'
      : 'player_mc'
    : settings.gameMode;
  const effectivePortrait = soloOnly ? false : settings.portraitLayout;

  const playableTracks = useMemo(
    () => pack.tracks.filter((t) => Boolean(t.selectedMatch?.previewUrl)),
    [pack.tracks]
  );
  const playableTracksRef = useRef<QuizTrack[]>(playableTracks);
  playableTracksRef.current = playableTracks;

  const allPacks = useMemo(() => [...starterPacks, ...savedPacks], [savedPacks, starterPacks]);
  const eligibleVotePacks = useMemo(
    () => allPacks.filter((p) => p.id !== pack.id && p.tracks.length > 0),
    [allPacks, pack.id]
  );

  const [recentVotePackIds, setRecentVotePackIds] = useState<string[]>(() =>
    soloOnly ? [] : loadRecentPlayedPackIds()
  );

  // Record each played category so it stays excluded from chat votes for at least 3 votes
  useEffect(() => {
    if (soloOnly || !pack.id) return;
    setRecentVotePackIds(recordPlayedPackForVoteCooldown(pack.id));
  }, [pack.id, soloOnly]);

  const [localRoundSeed, setLocalRoundSeed] = useState(0);
  const [roundTrackIds, setRoundTrackIds] = useState<string[]>(() =>
    dealRoundTracks(pack.id, playableTracks, soloOnly, SONGS_PER_ROUND).roundTracks.map((t) => t.id)
  );
  const [trackIndex, setTrackIndex] = useState(0);
  const [clipDuration, setClipDuration] = useState<ClipDurationOption>(
    settings.heardleMode ? 1 : settings.defaultClipDuration
  );
  const [isRevealed, setIsRevealed] = useState(false);
  const [roundOutcome, setRoundOutcome] = useState<
    'idle' | 'correct' | 'missed' | 'skipped' | 'revealed'
  >('idle');
  const [typedGuess, setTypedGuess] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [closeHint, setCloseHint] = useState<string | null>(null);
  const [soloCountdownLeft, setSoloCountdownLeft] = useState<number | null>(null);
  const [liveGuessLeft, setLiveGuessLeft] = useState<number | null>(null);
  const [liveTimerPhase, setLiveTimerPhase] = useState<LiveTimerPhase>('idle');
  const [showStreamerSongHint, setShowStreamerSongHint] = useState(true);
  const [isPlayingFullClip, setIsPlayingFullClip] = useState(false);
  const [voteSecondsLeft, setVoteSecondsLeft] = useState<number | null>(null);
  const [firstCorrectDelayLeft, setFirstCorrectDelayLeft] = useState<number | null>(null);
  const [autoAdvanceLeft, setAutoAdvanceLeft] = useState<number | null>(null);
  const [setFinale, setSetFinale] = useState<IntroDropOverlaySetFinale | null>(null);
  const [finaleSecondsLeft, setFinaleSecondsLeft] = useState<number | null>(null);

  const roundStartRef = useRef<number>(Date.now());
  const roundRecordedRef = useRef<boolean>(false);
  const lastHandledClipEndRef = useRef<number>(audioState.clipEndedCount);
  const lagStartedForRoundRef = useRef<string | null>(null);
  const autoPlayPendingRef = useRef<boolean>(false);
  const setWinAwardedKeyRef = useRef<string | null>(null);

  const roundTracks = useMemo(() => {
    const byId = new Map(playableTracks.map((t) => [t.id, t]));
    const resolved = roundTrackIds
      .map((id) => byId.get(id))
      .filter((t): t is QuizTrack => Boolean(t));
    if (resolved.length > 0) return resolved;
    return playableTracks.slice(0, SONGS_PER_ROUND);
  }, [playableTracks, roundTrackIds]);

  const currentTrack: QuizTrack | undefined = roundTracks[trackIndex];
  const currentMatch = currentTrack?.selectedMatch ?? null;
  const isFullClipActive = isPlayingFullClip && (audioState.isPlaying || audioState.isLoading);

  // Deal a fresh randomized non-repeating 10-song round when pack or roundSeed changes
  useEffect(() => {
    const fresh = dealRoundTracks(
      pack.id,
      playableTracksRef.current,
      soloOnly,
      SONGS_PER_ROUND
    ).roundTracks.map((t) => t.id);
    setRoundTrackIds(fresh);
    setTrackIndex(0);
    setIsRevealed(false);
    setRoundOutcome('idle');
    setTypedGuess('');
    setSelectedChoice(null);
    setCloseHint(null);
    setSoloCountdownLeft(null);
    setLiveGuessLeft(null);
    setLiveTimerPhase('idle');
    setIsPlayingFullClip(false);
    setVoteSecondsLeft(null);
    setFirstCorrectDelayLeft(null);
    setAutoAdvanceLeft(null);
    setSetFinale(null);
    setFinaleSecondsLeft(null);
    setClipDuration(settings.heardleMode ? 1 : settings.defaultClipDuration);
    roundRecordedRef.current = false;
    lagStartedForRoundRef.current = null;
    onStopAudio();
    onTikTokResetRound();
    onTikTokCancelVote?.();
  }, [pack.id, roundSeed, localRoundSeed, soloOnly]);

  // Top up roundTrackIds as previews stream in during initial batch fetch without shifting currentTrack
  useEffect(() => {
    if (playableTracks.length === 0) return;
    setRoundTrackIds((prev) => {
      const validSet = new Set(playableTracks.map((t) => t.id));
      const kept = prev.filter((id) => validSet.has(id));
      const targetLen = Math.min(SONGS_PER_ROUND, playableTracks.length);
      if (kept.length >= targetLen) {
        return kept.length === prev.length ? prev : kept;
      }
      if (kept.length === 0) {
        return dealRoundTracks(pack.id, playableTracks, soloOnly, SONGS_PER_ROUND).roundTracks.map(
          (t) => t.id
        );
      }
      const existingSet = new Set(kept);
      const nextIds = [...kept];
      for (const track of playableTracks) {
        if (nextIds.length >= targetLen) break;
        if (!existingSet.has(track.id)) {
          existingSet.add(track.id);
          nextIds.push(track.id);
        }
      }
      return nextIds;
    });
  }, [pack.id, playableTracks, soloOnly]);

  // Keep trackIndex in bounds
  useEffect(() => {
    if (trackIndex >= roundTracks.length && roundTracks.length > 0) {
      setTrackIndex(0);
    }
  }, [roundTracks.length, trackIndex]);

  // Clear full-clip flag if playback stops externally
  useEffect(() => {
    if (isPlayingFullClip && !audioState.isPlaying && !audioState.isLoading) {
      setIsPlayingFullClip(false);
    }
  }, [audioState.isLoading, audioState.isPlaying, isPlayingFullClip]);

  // Keep clipDuration synced if user changes default setting while idle
  useEffect(() => {
    if (!isRevealed && roundOutcome === 'idle' && !audioState.isPlaying) {
      setClipDuration(settings.heardleMode ? 1 : settings.defaultClipDuration);
    }
  }, [settings.defaultClipDuration, settings.heardleMode]);

  const resetForTrack = useCallback(
    (nextIdx: number) => {
      onStopAudio();
      onTikTokResetRound();
      setTrackIndex(nextIdx);
      setIsRevealed(false);
      setRoundOutcome('idle');
      setTypedGuess('');
      setSelectedChoice(null);
      setCloseHint(null);
      setSoloCountdownLeft(null);
      setLiveGuessLeft(null);
      setLiveTimerPhase('idle');
      setFirstCorrectDelayLeft(null);
      setAutoAdvanceLeft(null);
      setIsPlayingFullClip(false);
      setClipDuration(settings.heardleMode ? 1 : settings.defaultClipDuration);
      roundStartRef.current = Date.now();
      roundRecordedRef.current = false;
      lagStartedForRoundRef.current = null;
    },
    [onStopAudio, onTikTokResetRound, settings.defaultClipDuration, settings.heardleMode]
  );

  const finalizeRound = useCallback(
    (
      outcome: 'correct' | 'missed' | 'skipped' | 'revealed',
      pointsEarned: number,
      guessText?: string
    ) => {
      setIsRevealed(true);
      setRoundOutcome(outcome);
      setSoloCountdownLeft(null);
      setLiveTimerPhase('ended');
      setLiveGuessLeft(null);
      setFirstCorrectDelayLeft(null);

      if (effectiveGameMode === 'tiktok_live') {
        onTikTokRevealRound();
      }

      if (!currentTrack || !currentMatch || roundRecordedRef.current) return;
      roundRecordedRef.current = true;
      markTrackUsedInPack(pack.id, currentTrack, soloOnly);

      const roundToken = `${pack.id}_${currentTrack.id}_${trackIndex}`;
      onRoundCompleted(roundToken);

      onRecordRoundResult({
        trackId: currentTrack.id,
        trackTitle: currentMatch.trackName,
        artistName: currentMatch.artistName,
        artworkUrl: currentMatch.artworkUrl600 || currentMatch.artworkUrl100,
        previewUrl: currentMatch.previewUrl,
        startOffset: currentTrack.startOffset,
        outcome,
        pointsEarned,
        clipDurationUsed: clipDuration,
        timeTakenMs: Math.max(250, Date.now() - roundStartRef.current),
        guessText,
        streakAtWin: outcome === 'correct' ? sessionStreak + 1 : 0,
      });
    },
    [
      clipDuration,
      currentMatch,
      currentTrack,
      effectiveGameMode,
      onRecordRoundResult,
      onRoundCompleted,
      onTikTokRevealRound,
      pack.id,
      sessionStreak,
      soloOnly,
      trackIndex,
    ]
  );

  const handleReveal = useCallback(
    (playRewardClip = true) => {
      if (isRevealed) return;
      playStudioFx('reveal', settings.soundFxEnabled);
      finalizeRound(
        effectiveGameMode === 'host' || effectiveGameMode === 'tiktok_live' ? 'revealed' : 'skipped',
        0
      );

      if (playRewardClip && currentTrack && currentMatch?.previewUrl) {
        void onPlayClip({
          url: currentMatch.previewUrl,
          trackId: currentTrack.id,
          startOffset: currentTrack.startOffset,
          duration: 15,
          vinylShield: 'off',
          onResolveFreshUrl: onRefreshTrackPreview
            ? () => onRefreshTrackPreview(currentTrack.id)
            : undefined,
        });
      }
    },
    [
      currentMatch,
      currentTrack,
      effectiveGameMode,
      finalizeRound,
      isRevealed,
      onPlayClip,
      onRefreshTrackPreview,
      settings.soundFxEnabled,
    ]
  );

  const audioStateRef = useRef(audioState);
  audioStateRef.current = audioState;

  const handlePlayCurrent = useCallback(
    async (overrideDuration?: ClipDurationOption) => {
      if (!currentTrack || !currentMatch?.previewUrl) return;
      const dur = overrideDuration ?? clipDuration;
      const latestAudio = audioStateRef.current;

      // Daily limit gate check when opening a fresh round
      const roundToken = `${pack.id}_${currentTrack.id}_${trackIndex}`;
      if (!isRevealed && !roundRecordedRef.current) {
        const allowed = onBeforeStartRound(roundToken);
        if (!allowed) return;
      }

      if (
        latestAudio.isPlaying &&
        latestAudio.activeTrackId === currentTrack.id &&
        overrideDuration === undefined
      ) {
        setIsPlayingFullClip(false);
        onPauseAudio();
        return;
      }

      if (
        !latestAudio.isPlaying &&
        latestAudio.activeTrackId === currentTrack.id &&
        latestAudio.progress > 0 &&
        latestAudio.progress < 0.98 &&
        Math.abs(latestAudio.clipDuration - dur) < 0.05 &&
        overrideDuration === undefined
      ) {
        setIsPlayingFullClip(false);
        if (effectiveGameMode === 'tiktok_live' && !isRevealed && settings.liveGuessSeconds > 0) {
          setLiveTimerPhase('playing_intro');
          setLiveGuessLeft((prev) =>
            prev !== null && prev > 0 ? prev : settings.liveGuessSeconds
          );
        }
        await onResumeAudio();
        return;
      }

      setIsPlayingFullClip(false);
      roundStartRef.current = Date.now();

      if (effectiveGameMode === 'tiktok_live' && !isRevealed) {
        onTikTokStartRound({
          trackId: currentTrack.id,
          trackTitle: currentMatch.trackName,
          artistName: currentMatch.artistName,
          clipDuration: dur,
        });
        if (settings.liveGuessSeconds > 0) {
          setLiveTimerPhase('playing_intro');
          setLiveGuessLeft(settings.liveGuessSeconds);
        }
      }

      if (
        !soloOnly &&
        (effectiveGameMode === 'player_mc' || effectiveGameMode === 'player_type') &&
        settings.countdownSeconds > 0 &&
        !isRevealed
      ) {
        setSoloCountdownLeft(settings.countdownSeconds);
      }

      await onPlayClip({
        url: currentMatch.previewUrl,
        trackId: currentTrack.id,
        startOffset: currentTrack.startOffset,
        duration: dur,
        vinylShield: !isRevealed ? settings.vinylShieldMode ?? 'off' : 'off',
        onResolveFreshUrl: onRefreshTrackPreview
          ? () => onRefreshTrackPreview(currentTrack.id)
          : undefined,
      });
    },
    [
      clipDuration,
      currentMatch,
      currentTrack,
      effectiveGameMode,
      isRevealed,
      onBeforeStartRound,
      onPauseAudio,
      onPlayClip,
      onRefreshTrackPreview,
      onResumeAudio,
      onTikTokStartRound,
      pack.id,
      settings.countdownSeconds,
      settings.liveGuessSeconds,
      settings.vinylShieldMode,
      soloOnly,
      trackIndex,
    ]
  );

  const handleRevealRef = useRef(handleReveal);
  handleRevealRef.current = handleReveal;
  const handlePlayCurrentRef = useRef(handlePlayCurrent);
  handlePlayCurrentRef.current = handlePlayCurrent;

  // Always start the live player guess countdown whenever the active intro clip hits its duration limit
  useEffect(() => {
    if (audioState.clipEndedCount === lastHandledClipEndRef.current) return;
    lastHandledClipEndRef.current = audioState.clipEndedCount;

    if (isPlayingFullClip) {
      setIsPlayingFullClip(false);
      return;
    }

    if (!currentTrack || audioState.lastEndedTrackId !== currentTrack.id) return;
    if (isRevealed) return;

    if (effectiveGameMode === 'tiktok_live' && settings.liveGuessSeconds > 0) {
      setLiveGuessLeft((prev) =>
        prev !== null && prev > 0 ? prev : settings.liveGuessSeconds
      );
      setLiveTimerPhase('counting');
    }
  }, [
    audioState.clipEndedCount,
    audioState.lastEndedTrackId,
    currentTrack,
    effectiveGameMode,
    isPlayingFullClip,
    isRevealed,
    settings.liveGuessSeconds,
  ]);

  const handleSelectClipDuration = useCallback(
    (sec: ClipDurationOption) => {
      setClipDuration(sec);
      onUpdateSettings({
        defaultClipDuration: sec,
        heardleMode: false,
      });
      const latestAudio = audioStateRef.current;
      if (currentTrack && latestAudio.activeTrackId === currentTrack.id) {
        if (latestAudio.isPlaying) {
          onSetClipDuration?.(sec);
        } else if (latestAudio.progress > 0 && latestAudio.progress < 1) {
          onStopAudio();
        }
      }
    },
    [
      currentTrack,
      onSetClipDuration,
      onStopAudio,
      onUpdateSettings,
    ]
  );

  const handleToggleHeardle = useCallback(() => {
    const nextHeardle = !settings.heardleMode;
    const nextDuration: ClipDurationOption = nextHeardle ? 1 : settings.defaultClipDuration;
    const patch: Partial<GameSettings> = { heardleMode: nextHeardle };
    if (!soloOnly && nextHeardle && settings.liveGuessSeconds === 0) {
      patch.liveGuessSeconds = 15;
      onNotify?.('Heardle ON — enabled 15s countdown so clips auto-extend 1s → 30s.', 'info');
    }
    onUpdateSettings(patch);
    setClipDuration(nextDuration);
    const latestAudio = audioStateRef.current;
    if (currentTrack && latestAudio.activeTrackId === currentTrack.id) {
      if (latestAudio.isPlaying) {
        onSetClipDuration?.(nextDuration);
      } else if (latestAudio.progress > 0 && latestAudio.progress < 1) {
        onStopAudio();
      }
    }
  }, [
    currentTrack,
    onNotify,
    onSetClipDuration,
    onStopAudio,
    onUpdateSettings,
    settings.defaultClipDuration,
    settings.heardleMode,
    settings.liveGuessSeconds,
    soloOnly,
  ]);

  const handleExtendClip = useCallback(() => {
    const idx = CLIP_OPTIONS.indexOf(clipDuration);
    const nextDur = CLIP_OPTIONS[Math.min(CLIP_OPTIONS.length - 1, idx + 1)] ?? 30;
    setClipDuration(nextDur);
    void handlePlayCurrent(nextDur);
  }, [clipDuration, handlePlayCurrent]);

  const handleToggleFullClip = useCallback(async () => {
    if (!currentTrack || !currentMatch?.previewUrl) return;
    if (isFullClipActive) {
      setIsPlayingFullClip(false);
      onPauseAudio();
      return;
    }
    setIsPlayingFullClip(true);
    await onPlayClip({
      url: currentMatch.previewUrl,
      trackId: currentTrack.id,
      startOffset: 0,
      duration: 30,
      vinylShield: 'off',
      onResolveFreshUrl: onRefreshTrackPreview
        ? () => onRefreshTrackPreview(currentTrack.id)
        : undefined,
    });
  }, [
    currentMatch,
    currentTrack,
    isFullClipActive,
    onPauseAudio,
    onPlayClip,
    onRefreshTrackPreview,
  ]);

  const startFreshTenSongSet = useCallback(
    (targetPackId?: string, shouldAutoPlay = false) => {
      onTikTokResetSessionStandings?.();
      onResetSession();
      setSetFinale(null);
      setFinaleSecondsLeft(null);
      setAutoAdvanceLeft(null);
      setFirstCorrectDelayLeft(null);
      setIsPlayingFullClip(false);
      autoPlayPendingRef.current = !soloOnly && shouldAutoPlay;

      if (targetPackId && targetPackId !== pack.id) {
        onSelectPack(targetPackId, true);
      } else {
        setLocalRoundSeed((s) => s + 1);
      }
    },
    [onResetSession, onSelectPack, onTikTokResetSessionStandings, pack.id, soloOnly]
  );

  const openSetFinale = useCallback(() => {
    if (soloOnly) return;
    onTikTokRevealRound();
    setAutoAdvanceLeft(null);
    setFirstCorrectDelayLeft(null);
    setIsPlayingFullClip(false);
    onStopAudio();

    const setKey = `${pack.id}_${roundSeed}_${localRoundSeed}`;
    let standingsSource: TikTokViewerStanding[] = tiktokSnapshot.leaderboard;
    let awardedWinners: TikTokViewerStanding[] = [];
    if (setWinAwardedKeyRef.current !== setKey) {
      setWinAwardedKeyRef.current = setKey;
      const result = onTikTokAwardSetWin?.();
      if (result) {
        standingsSource = result.standings;
        awardedWinners = result.winners;
      }
    }

    const sessionStandings: IntroDropOverlayStanding[] = standingsSource.slice(0, 10).map((st) => ({
      uniqueId: st.uniqueId,
      nickname: st.nickname,
      avatarUrl: st.avatarUrl,
      totalPoints: st.totalPoints,
      correctCount: st.correctCount,
      currentStreak: st.currentStreak,
      wins: getInteractiveWinCount('introdrop', st.nickname),
    }));

    const overallStandings: IntroDropOverlayStanding[] = getInteractiveAllTimeLeaderboard(
      'introdrop',
      'points'
    )
      .slice(0, 10)
      .map((entry) => ({
        uniqueId: entry.key,
        nickname: entry.name,
        avatarUrl: entry.avatarUrl,
        totalPoints: entry.points,
        correctCount: entry.wins,
        currentStreak: 0,
        wins: entry.wins,
      }));

    const autoSec = settings.autoModeEnabled ? SET_FINALE_AUTO_SECONDS : null;
    setSetFinale({
      isActive: true,
      packName: pack.name,
      tracksPlayed: roundTracks.length,
      secondsLeft: autoSec,
      pausedForFullClip: false,
      sessionWinner: sessionStandings[0] ?? null,
      sessionStandings,
      overallStandings,
    });
    setFinaleSecondsLeft(autoSec);

    if (awardedWinners.length > 0) {
      playStudioFx('correct', settings.soundFxEnabled);
      const names = awardedWinners.map((w) => w.nickname).join(' & ');
      onNotify?.(`🏆 Set of 10 Complete! Session Winner: ${names} (+1 Win)`, 'success');
    } else {
      onNotify?.(`Set of ${roundTracks.length} complete — showing Final Scoreboard on overlay.`, 'info');
    }
  }, [
    localRoundSeed,
    onNotify,
    onStopAudio,
    onTikTokAwardSetWin,
    onTikTokRevealRound,
    pack.id,
    pack.name,
    roundSeed,
    roundTracks.length,
    settings.autoModeEnabled,
    settings.soundFxEnabled,
    soloOnly,
    tiktokSnapshot.leaderboard,
  ]);

  const openNextRoundVote = useCallback(() => {
    if (soloOnly) return;
    const { picked: pickedPacks } = pickNextRoundVotePacks(
      allPacks,
      pack.id,
      recentVotePackIds,
      4
    );
    if (pickedPacks.length === 0) {
      onNotify?.('No other playlists available to vote on.', 'warning');
      return;
    }
    const picked = pickedPacks.map((p) => ({
      packId: p.id,
      name: p.name,
      trackCount: p.tracks.length,
    }));
    setSetFinale(null);
    setFinaleSecondsLeft(null);
    onTikTokResetRound();
    onTikTokStartVote?.(picked);
    setVoteSecondsLeft(settings.voteDurationSeconds ?? 20);
  }, [
    allPacks,
    onNotify,
    onTikTokResetRound,
    onTikTokStartVote,
    pack.id,
    recentVotePackIds,
    settings.voteDurationSeconds,
    soloOnly,
  ]);

  const handleFinishVote = useCallback(
    (forcedPackId?: string) => {
      let targetPackId = forcedPackId;
      let targetName = '';
      if (forcedPackId) {
        const opt = tiktokSnapshot.vote.options.find((o) => o.packId === forcedPackId);
        targetName = opt?.name || '';
        onTikTokCancelVote?.();
      } else {
        const winner = onTikTokCloseVote?.();
        if (winner) {
          targetPackId = winner.packId;
          targetName = winner.name;
        }
      }
      setVoteSecondsLeft(null);
      setIsPlayingFullClip(false);
      if (targetPackId) {
        playStudioFx('correct', settings.soundFxEnabled);
        if (targetName) {
          onNotify?.(`Next round locked in: ${targetName}! Session board reset for next 10 songs.`, 'success');
        }
        startFreshTenSongSet(targetPackId, settings.autoModeEnabled);
      }
    },
    [
      onNotify,
      onTikTokCancelVote,
      onTikTokCloseVote,
      settings.autoModeEnabled,
      settings.soundFxEnabled,
      startFreshTenSongSet,
      tiktokSnapshot.vote.options,
    ]
  );

  const handleCancelVote = useCallback(() => {
    setVoteSecondsLeft(null);
    onTikTokCancelVote?.();
  }, [onTikTokCancelVote]);

  // Trigger next-round vote when requested from Scoreboard
  const lastVoteSignalRef = useRef(autoOpenVoteSignal);
  useEffect(() => {
    if (autoOpenVoteSignal > 0 && autoOpenVoteSignal !== lastVoteSignalRef.current) {
      lastVoteSignalRef.current = autoOpenVoteSignal;
      openNextRoundVote();
    }
  }, [autoOpenVoteSignal, openNextRoundVote]);

  const handleNextTrack = useCallback(() => {
    if (currentTrack && !roundRecordedRef.current) {
      markTrackUsedInPack(pack.id, currentTrack, soloOnly);
    }
    if (trackIndex + 1 < roundTracks.length) {
      resetForTrack(trackIndex + 1);
    } else if (!soloOnly) {
      openSetFinale();
    } else {
      setIsPlayingFullClip(false);
      onStopAudio();
      onGoToScoreboard();
    }
  }, [
    currentTrack,
    onGoToScoreboard,
    onStopAudio,
    openSetFinale,
    pack.id,
    resetForTrack,
    roundTracks.length,
    soloOnly,
    trackIndex,
  ]);

  const isTikTokMode = !soloOnly && effectiveGameMode === 'tiktok_live';

  // Trigger 4-second lag delay window in Heardle mode as soon as the 1st player guesses correctly
  useEffect(() => {
    if (!isTikTokMode || !settings.heardleMode || isRevealed) {
      if (!settings.heardleMode && firstCorrectDelayLeft !== null) {
        setFirstCorrectDelayLeft(null);
      }
      return;
    }
    const round = tiktokSnapshot.round;
    if (!round.isOpen || !round.roundId || round.firstCorrectAt === null) return;
    if (lagStartedForRoundRef.current === round.roundId) return;
    lagStartedForRoundRef.current = round.roundId;
    setFirstCorrectDelayLeft(FIRST_CORRECT_LAG_SECONDS);
  }, [
    firstCorrectDelayLeft,
    isRevealed,
    isTikTokMode,
    settings.heardleMode,
    tiktokSnapshot.round.firstCorrectAt,
    tiktokSnapshot.round.isOpen,
    tiktokSnapshot.round.roundId,
  ]);

  // Tick 4-second lag delay timer in Heardle mode (allows lagged viewers to still score before reveal)
  useEffect(() => {
    if (!isTikTokMode || !settings.heardleMode || isRevealed || firstCorrectDelayLeft === null) return;
    if (isFullClipActive) return;
    if (firstCorrectDelayLeft <= 0) {
      setFirstCorrectDelayLeft(null);
      handleRevealRef.current(true);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = firstCorrectDelayLeft - 1;
      setFirstCorrectDelayLeft(next);
      if (next > 0) {
        playStudioFx('tick', settings.soundFxEnabled);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    firstCorrectDelayLeft,
    isFullClipActive,
    isRevealed,
    isTikTokMode,
    settings.heardleMode,
    settings.soundFxEnabled,
  ]);

  // Live Viewer Guess Countdown Timer effect (paused for full clip, overridden by 4s lag window, auto-extends in Heardle)
  useEffect(() => {
    if (liveTimerPhase !== 'counting' || isRevealed) return;
    if (isFullClipActive || firstCorrectDelayLeft !== null) return;
    if (liveGuessLeft === null) return;

    if (liveGuessLeft <= 0) {
      // Transition state FIRST so an early return from play/reveal can never loop at 0
      setLiveTimerPhase('ended');
      setLiveGuessLeft(null);
      if (
        isTikTokMode &&
        settings.heardleMode &&
        tiktokSnapshot.round.winners.length === 0 &&
        clipDuration < 30
      ) {
        const idx = CLIP_OPTIONS.indexOf(clipDuration);
        const nextDur = CLIP_OPTIONS[Math.min(CLIP_OPTIONS.length - 1, idx + 1)] ?? 30;
        setClipDuration(nextDur);
        void handlePlayCurrentRef.current(nextDur);
        return;
      }
      handleRevealRef.current(true);
      return;
    }

    const timer = window.setTimeout(() => {
      const next = liveGuessLeft - 1;
      setLiveGuessLeft(next);
      if (next > 0 && next <= 5) {
        playStudioFx('tick', settings.soundFxEnabled);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    clipDuration,
    firstCorrectDelayLeft,
    isFullClipActive,
    isRevealed,
    isTikTokMode,
    liveGuessLeft,
    liveTimerPhase,
    settings.heardleMode,
    settings.soundFxEnabled,
    tiktokSnapshot.round.winners.length,
  ]);

  // Automatic Mode: start next-track countdown after reveal
  useEffect(() => {
    const canAutoAdvance =
      !soloOnly &&
      settings.autoModeEnabled &&
      isRevealed &&
      !setFinale?.isActive &&
      !tiktokSnapshot.vote.isOpen;
    if (!canAutoAdvance) {
      if (autoAdvanceLeft !== null) setAutoAdvanceLeft(null);
      return;
    }
    if (autoAdvanceLeft === null) {
      setAutoAdvanceLeft(settings.autoNextTrackSeconds ?? 10);
    }
  }, [
    autoAdvanceLeft,
    isRevealed,
    setFinale?.isActive,
    settings.autoModeEnabled,
    settings.autoNextTrackSeconds,
    soloOnly,
    tiktokSnapshot.vote.isOpen,
  ]);

  // Automatic Mode: tick next-track countdown (paused while full clip is playing!)
  useEffect(() => {
    if (
      soloOnly ||
      !settings.autoModeEnabled ||
      !isRevealed ||
      setFinale?.isActive ||
      tiktokSnapshot.vote.isOpen ||
      autoAdvanceLeft === null
    ) {
      return;
    }
    if (isFullClipActive) return;

    if (autoAdvanceLeft <= 0) {
      setAutoAdvanceLeft(null);
      if (trackIndex + 1 < roundTracks.length) {
        autoPlayPendingRef.current = true;
        resetForTrack(trackIndex + 1);
      } else {
        openSetFinale();
      }
      return;
    }

    const timer = window.setTimeout(() => {
      const next = autoAdvanceLeft - 1;
      setAutoAdvanceLeft(next);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    autoAdvanceLeft,
    isFullClipActive,
    isRevealed,
    openSetFinale,
    resetForTrack,
    roundTracks.length,
    setFinale?.isActive,
    settings.autoModeEnabled,
    soloOnly,
    tiktokSnapshot.vote.isOpen,
    trackIndex,
  ]);

  // Automatic Mode: tick Set-of-10 Finale countdown before auto-starting next set or vote
  useEffect(() => {
    if (soloOnly || !settings.autoModeEnabled || !setFinale?.isActive || finaleSecondsLeft === null) {
      return;
    }
    if (isFullClipActive) return;
    if (finaleSecondsLeft <= 0) {
      setFinaleSecondsLeft(null);
      if (settings.nextRoundVotingEnabled && eligibleVotePacks.length > 0) {
        setSetFinale(null);
        openNextRoundVote();
      } else {
        startFreshTenSongSet(undefined, true);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setFinaleSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    eligibleVotePacks.length,
    finaleSecondsLeft,
    isFullClipActive,
    openNextRoundVote,
    setFinale?.isActive,
    settings.autoModeEnabled,
    settings.nextRoundVotingEnabled,
    soloOnly,
    startFreshTenSongSet,
  ]);

  // Automatic Mode: auto-play the newly queued track once ready
  useEffect(() => {
    if (
      soloOnly ||
      !settings.autoModeEnabled ||
      !autoPlayPendingRef.current ||
      !currentTrack ||
      !currentMatch?.previewUrl ||
      isRevealed ||
      audioState.isPlaying ||
      audioState.isLoading ||
      setFinale?.isActive ||
      tiktokSnapshot.vote.isOpen
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!autoPlayPendingRef.current) return;
      autoPlayPendingRef.current = false;
      void handlePlayCurrent();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    audioState.isLoading,
    audioState.isPlaying,
    currentMatch?.previewUrl,
    currentTrack,
    handlePlayCurrent,
    isRevealed,
    setFinale?.isActive,
    settings.autoModeEnabled,
    soloOnly,
    tiktokSnapshot.vote.isOpen,
  ]);

  const handleFinishVoteRef = useRef(handleFinishVote);
  handleFinishVoteRef.current = handleFinishVote;

  // Next-Round Vote Countdown Timer effect (paused/overridden while playing full clip!)
  useEffect(() => {
    if (soloOnly || !tiktokSnapshot.vote.isOpen || voteSecondsLeft === null) return;
    if (isFullClipActive) return;
    if (voteSecondsLeft <= 0) {
      setVoteSecondsLeft(null);
      handleFinishVoteRef.current();
      return;
    }
    const timer = window.setTimeout(() => {
      const next = voteSecondsLeft - 1;
      setVoteSecondsLeft(next);
      if (next > 0 && next <= 5) {
        playStudioFx('tick', settings.soundFxEnabled);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    isFullClipActive,
    settings.soundFxEnabled,
    soloOnly,
    tiktokSnapshot.vote.isOpen,
    voteSecondsLeft,
  ]);

  // Solo Mode Countdown Timer effect
  useEffect(() => {
    if (soloOnly || soloCountdownLeft === null || isRevealed) return;
    if (soloCountdownLeft <= 0) {
      playStudioFx('wrong', settings.soundFxEnabled);
      finalizeRound('missed', 0);
      return;
    }
    const id = window.setTimeout(() => {
      const next = soloCountdownLeft - 1;
      setSoloCountdownLeft(next);
      if (next > 0 && next <= 5) {
        playStudioFx('tick', settings.soundFxEnabled);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [finalizeRound, isRevealed, settings.soundFxEnabled, soloCountdownLeft, soloOnly]);

  // Multiple choice deterministic options
  const mcChoices = useMemo(() => {
    if (!currentTrack || !currentMatch) return [];
    const others = playableTracks
      .filter((t) => t.id !== currentTrack.id && t.selectedMatch)
      .map((t) => ({
        id: t.id,
        title: t.selectedMatch!.trackName,
        artist: t.selectedMatch!.artistName,
        isCorrect: false,
      }));
    const shuffledOthers = deterministicShuffle(others, `${pack.id}_${currentTrack.id}`);
    const distractors = shuffledOthers.slice(0, 3);
    let fallbackIdx = 0;
    while (distractors.length < 3 && fallbackIdx < FALLBACK_DISTRACTORS.length) {
      const fb = FALLBACK_DISTRACTORS[fallbackIdx++];
      if (fb.title.toLowerCase() !== currentMatch.trackName.toLowerCase()) {
        distractors.push({
          id: `fb_${fallbackIdx}`,
          title: fb.title,
          artist: fb.artist,
          isCorrect: false,
        });
      }
    }
    return deterministicShuffle(
      [
        {
          id: currentTrack.id,
          title: currentMatch.trackName,
          artist: currentMatch.artistName,
          isCorrect: true,
        },
        ...distractors,
      ],
      `${currentTrack.id}_opts`
    );
  }, [currentMatch, currentTrack, pack.id, playableTracks]);

  const computeSoloPoints = useCallback((): number => {
    const clipBonus: Record<ClipDurationOption, number> = {
      1: 200,
      2: 170,
      5: 140,
      10: 110,
      15: 90,
      30: 70,
    };
    const streakBonus = Math.min(80, sessionStreak * 15);
    return (clipBonus[clipDuration] ?? 100) + streakBonus;
  }, [clipDuration, sessionStreak]);

  const handleMultipleChoiceSelect = (choiceId: string, isCorrect: boolean, label: string) => {
    if (isRevealed) return;
    setSelectedChoice(choiceId);
    if (isCorrect) {
      playStudioFx('correct', settings.soundFxEnabled);
      finalizeRound('correct', computeSoloPoints(), label);
    } else {
      playStudioFx('wrong', settings.soundFxEnabled);
      finalizeRound('missed', 0, label);
    }
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedGuess.trim() || !currentMatch || isRevealed) return;
    const result = evaluateTypedGuess(typedGuess, currentMatch.trackName, currentMatch.artistName);
    if (result.isCorrect) {
      setCloseHint(null);
      playStudioFx('correct', settings.soundFxEnabled);
      finalizeRound('correct', computeSoloPoints(), typedGuess.trim());
    } else if (result.matchedPart === 'close') {
      setCloseHint('Super close! Check spelling or add the full song title.');
      playStudioFx('tick', settings.soundFxEnabled);
    } else {
      setCloseHint('Not quite — try again, extend the clip, or reveal.');
      playStudioFx('wrong', settings.soundFxEnabled);
    }
  };

  const hasCorrectAnswer =
    roundOutcome === 'correct' || (isTikTokMode && tiktokSnapshot.round.winners.length > 0);
  const showFullClipButton = hasCorrectAnswer || isRevealed;

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void handlePlayCurrent();
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (showFullClipButton) {
          void handleToggleFullClip();
        } else {
          handleExtendClip();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReveal(true);
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextTrack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleExtendClip,
    handleNextTrack,
    handlePlayCurrent,
    handleReveal,
    handleToggleFullClip,
    showFullClipButton,
  ]);

  // Publish live stage state up to App for LIVE Overlay sync
  useEffect(() => {
    const voteState: IntroDropOverlayVoteState | null = tiktokSnapshot.vote.isOpen
      ? {
          isOpen: true,
          options: tiktokSnapshot.vote.options,
          totalVotes: tiktokSnapshot.vote.totalVotes,
          secondsLeft: voteSecondsLeft,
          totalSeconds: settings.voteDurationSeconds ?? 20,
          pausedForFullClip: isFullClipActive,
          winnerPackName: tiktokSnapshot.vote.winnerPackName,
        }
      : null;

    const liveFinale: IntroDropOverlaySetFinale | null = setFinale?.isActive
      ? {
          ...setFinale,
          secondsLeft: finaleSecondsLeft,
          pausedForFullClip: isFullClipActive,
        }
      : null;

    onStageSync({
      trackNumber: Math.min(roundTracks.length || 1, trackIndex + 1),
      totalTracks: roundTracks.length,
      clipDuration: isFullClipActive ? 30 : clipDuration,
      isRevealed,
      roundOutcome,
      revealedTitle: isRevealed ? currentMatch?.trackName ?? '' : '',
      revealedArtist: isRevealed ? currentMatch?.artistName ?? '' : '',
      revealedAlbum: isRevealed ? currentMatch?.collectionName ?? '' : '',
      revealedYear: isRevealed ? currentMatch?.releaseYear ?? '' : '',
      artworkUrl: isRevealed ? currentMatch?.artworkUrl600 || currentMatch?.artworkUrl100 || '' : '',
      liveGuessLeft,
      liveTimerPhase: isFullClipActive && liveTimerPhase === 'counting' ? 'paused' : liveTimerPhase,
      firstCorrectDelayLeft,
      autoAdvanceLeft,
      nextRoundVote: voteState,
      setFinale: liveFinale,
    });
  }, [
    autoAdvanceLeft,
    clipDuration,
    currentMatch,
    finaleSecondsLeft,
    firstCorrectDelayLeft,
    isFullClipActive,
    isRevealed,
    liveGuessLeft,
    liveTimerPhase,
    onStageSync,
    roundOutcome,
    roundTracks.length,
    setFinale,
    settings.voteDurationSeconds,
    tiktokSnapshot.vote,
    trackIndex,
    voteSecondsLeft,
  ]);

  // Empty / loading tracks state
  if (playableTracks.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
        <div className="rounded-3xl bg-[#1B052E]/95 border border-[#D4A437]/35 p-6 sm:p-8 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2B0948] border border-[#F6C915]/50 flex items-center justify-center text-[#F6C915]">
            {isBatchFetching ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              <Disc3 className="w-8 h-8" />
            )}
          </div>
          <h2 className="text-2xl font-black text-white">
            {isBatchFetching
              ? `Loading Audio Previews for ${pack.name}…`
              : `No Audio Clips Ready in "${pack.name}"`}
          </h2>
          {isBatchFetching && batchProgress ? (
            <div className="max-w-md mx-auto space-y-2">
              <div className="h-2.5 w-full rounded-full bg-[#11031D] overflow-hidden border border-[#D4A437]/30">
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
              <p className="text-xs text-[#FFE47A] font-mono">
                {batchProgress.completed}/{batchProgress.total} · {batchProgress.label}
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-[#D6CBE2] max-w-lg mx-auto">
                {soloOnly
                  ? 'Pick a music pack below to fetch instant 30-second previews from iTunes and start guessing.'
                  : 'Pick a starter pack below to fetch instant 30-second previews from iTunes, or open Playlists to choose a site pack or import a temporary Spotify playlist.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onSelectPack(pack.id, true)}
                  className="px-5 py-2.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] font-black text-sm flex items-center gap-2 transition-colors cursor-pointer shadow-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Fetch Previews for This Pack</span>
                </button>
                {!soloOnly && (
                  <button
                    type="button"
                    onClick={onGoToBuilder}
                    className="px-5 py-2.5 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/40 text-[#FFE47A] font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <ListMusic className="w-4 h-4" />
                    <span>Open Playlists</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Available Pack Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(soloOnly ? allPacks : starterPacks).map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => onSelectPack(sp.id, true)}
              disabled={isBatchFetching}
              className="group text-left rounded-2xl overflow-hidden bg-[#1B052E] border border-[#D4A437]/30 hover:border-[#F6C915] transition-all cursor-pointer shadow-lg"
            >
              {sp.coverImage && (
                <div className="h-32 w-full overflow-hidden bg-[#11031D]">
                  <img
                    src={sp.coverImage}
                    alt={sp.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}
              <div className="p-3.5 space-y-1">
                <h3 className="text-sm font-black text-white group-hover:text-[#FFE47A] transition-colors">
                  {sp.name}
                </h3>
                <p className="text-xs text-[#C8B2DE] line-clamp-2">{sp.description}</p>
                <div className="pt-1 text-[11px] font-bold text-[#F6C915]">
                  {sp.tracks.length} tracks →
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const showTikTokDock = isTikTokMode && !effectivePortrait;
  const modeOptions: Array<{
    id: GameMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = soloOnly
    ? [
        { id: 'player_mc', label: '4-Choice', icon: Gamepad2 },
        { id: 'player_type', label: 'Type', icon: Keyboard },
      ]
    : [
        { id: 'tiktok_live', label: 'TikTok LIVE', icon: Radio },
        { id: 'host', label: 'Host', icon: Mic2 },
        { id: 'player_mc', label: '4-Choice', icon: Gamepad2 },
        { id: 'player_type', label: 'Type', icon: Keyboard },
      ];

  return (
    <div
      className={`w-full mx-auto ${
        soloOnly
          ? 'max-w-4xl px-2 sm:px-5 py-1.5 sm:py-4 flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-4'
          : `px-3 sm:px-5 py-4 space-y-4 ${effectivePortrait ? 'max-w-[460px]' : 'max-w-7xl'}`
      }`}
    >
      {/* Top Control Ribbon: Pack Selector, Mode Switcher & Quick Utilities */}
      <div
        className={`bg-[#1B052E]/90 border border-[#D4A437]/25 flex items-center justify-between ${
          soloOnly
            ? 'rounded-xl sm:rounded-2xl p-1.5 sm:p-3 flex-nowrap sm:flex-wrap gap-1.5 sm:gap-3 shrink-0'
            : 'rounded-2xl p-3 flex-wrap gap-3'
        }`}
      >
        <div
          className={`flex items-center min-w-0 ${
            soloOnly ? 'gap-1.5 flex-1 sm:flex-none' : 'flex-wrap gap-2'
          }`}
        >
          <select
            value={pack.id}
            onChange={(e) => onSelectPack(e.target.value, true)}
            aria-label="Select quiz pack"
            className={`bg-[#11031D] border border-[#D4A437]/35 font-bold text-[#FFE47A] focus:border-[#F6C915] focus:outline-none truncate ${
              soloOnly
                ? 'flex-1 min-w-0 sm:flex-none sm:max-w-[260px] px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs'
                : 'px-3 py-1.5 rounded-xl text-xs max-w-[260px]'
            }`}
          >
            {allPacks.map((p) => (
              <option key={p.id} value={p.id}>
                {!soloOnly && p.isTemporary ? '[Temp] ' : ''}
                {p.name} ({p.tracks.length})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onShufflePack}
            className={`bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/25 text-xs font-bold text-[#E5DBF0] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              soloOnly ? 'p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl' : 'px-2.5 py-1.5 rounded-xl'
            }`}
            title="Deal a fresh shuffled 10-song round"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#F6C915]" />
            <span className="hidden sm:inline">Shuffle</span>
          </button>

          {!soloOnly && (
            <>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ nextRoundVotingEnabled: !settings.nextRoundVotingEnabled })
                }
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  settings.nextRoundVotingEnabled
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/55'
                    : 'bg-[#2B0948] hover:bg-[#3A0E61] text-[#E5DBF0] border-[#D4A437]/25'
                }`}
                title="Toggle live chat voting for the next playlist after each 10-song round"
              >
                <Vote className="w-3.5 h-3.5" />
                <span>Vote: {settings.nextRoundVotingEnabled ? 'ON' : 'OFF'}</span>
              </button>

              {settings.nextRoundVotingEnabled &&
                eligibleVotePacks.length > 0 &&
                !tiktokSnapshot.vote.isOpen && (
                  <button
                    type="button"
                    onClick={openNextRoundVote}
                    className="px-2.5 py-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Open a next-round playlist vote in chat right now"
                  >
                    <Vote className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Vote Next</span>
                  </button>
                )}

              <div className="inline-flex items-center rounded-xl border border-[#D4A437]/25 bg-[#11031D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    const nextAuto = !settings.autoModeEnabled;
                    const patch: Partial<GameSettings> = { autoModeEnabled: nextAuto };
                    if (nextAuto && settings.liveGuessSeconds === 0) {
                      patch.liveGuessSeconds = 20;
                      onNotify?.('Automatic Mode ON — enabled 20s guess timer.', 'info');
                    }
                    onUpdateSettings(patch);
                    if (nextAuto && !isRevealed && !audioState.isPlaying && !setFinale?.isActive) {
                      void handlePlayCurrent();
                    }
                  }}
                  className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    settings.autoModeEnabled
                      ? 'bg-[#F6C915] text-[#1D0830]'
                      : 'bg-[#2B0948] hover:bg-[#3A0E61] text-[#E5DBF0]'
                  }`}
                  title="Automatically play the next track after a set delay"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Auto: {settings.autoModeEnabled ? 'ON' : 'OFF'}</span>
                </button>
                <select
                  value={settings.autoNextTrackSeconds ?? 10}
                  onChange={(e) =>
                    onUpdateSettings({
                      autoNextTrackSeconds: Number(e.target.value) as AutoNextTrackOption,
                    })
                  }
                  aria-label="Automatic mode delay before next track"
                  className="bg-[#11031D] text-[#FFE47A] font-mono font-bold text-xs px-1.5 py-1.5 focus:outline-none cursor-pointer"
                  title="Delay before playing the next track in Auto Mode"
                >
                  {AUTO_NEXT_OPTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}s
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center rounded-xl border border-[#D4A437]/25 bg-[#11031D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    const currentShield: VinylShieldMode = settings.vinylShieldMode ?? 'off';
                    const nextShield: VinylShieldMode = currentShield === 'off' ? 'drift' : 'off';
                    onUpdateSettings({ vinylShieldMode: nextShield });
                    onNotify?.(
                      nextShield === 'off'
                        ? 'Vinyl Shield OFF — studio original playback.'
                        : 'Vinyl Shield ON — subtle turntable drift & crackle active on intro clips to confuse Shazam/AI.',
                      'info'
                    );
                  }}
                  className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    (settings.vinylShieldMode ?? 'off') !== 'off'
                      ? 'bg-violet-500 text-white'
                      : 'bg-[#2B0948] hover:bg-[#3A0E61] text-[#E5DBF0]'
                  }`}
                  title="Anti-Shazam Vinyl Shield — subtly shifts pitch/tempo + light vinyl crackle during guessing (auto-clean on reveal)"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>
                    Vinyl Shield: {(settings.vinylShieldMode ?? 'off') === 'off' ? 'OFF' : 'ON'}
                  </span>
                </button>
                {(settings.vinylShieldMode ?? 'off') !== 'off' && (
                  <select
                    value={settings.vinylShieldMode ?? 'drift'}
                    onChange={(e) =>
                      onUpdateSettings({ vinylShieldMode: e.target.value as VinylShieldMode })
                    }
                    aria-label="Vinyl Shield strength"
                    className="bg-[#11031D] text-violet-200 font-bold text-xs px-1.5 py-1.5 focus:outline-none cursor-pointer"
                    title="Choose Vinyl Shield preset"
                  >
                    <option value="drift">Drift</option>
                    <option value="pitch">Strong</option>
                  </select>
                )}
              </div>

              <button
                type="button"
                onClick={() => onUpdateSettings({ portraitLayout: !settings.portraitLayout })}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  settings.portraitLayout
                    ? 'bg-[#F6C915] text-[#1D0830] border-[#F6C915]'
                    : 'bg-[#2B0948] hover:bg-[#3A0E61] text-[#E5DBF0] border-[#D4A437]/25'
                }`}
                title="Toggle 9:16 TikTok vertical frame"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">9:16</span>
              </button>
            </>
          )}
        </div>

        {/* Mode Switcher */}
        <div
          className={`flex items-center bg-[#11031D] border border-[#D4A437]/20 shrink-0 ${
            soloOnly
              ? 'flex-nowrap gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-lg sm:rounded-xl'
              : 'flex-wrap gap-1 p-1 rounded-xl'
          }`}
        >
          {modeOptions.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onUpdateSettings({ gameMode: id })}
              className={`font-bold flex items-center transition-colors cursor-pointer whitespace-nowrap ${
                soloOnly
                  ? 'px-2 sm:px-2.5 py-1 rounded-md sm:rounded-lg text-[11px] sm:text-xs gap-1 sm:gap-1.5'
                  : 'px-2.5 py-1 rounded-lg text-xs gap-1.5'
              } ${
                effectiveGameMode === id
                  ? 'bg-[#F6C915] text-[#1D0830] shadow'
                  : 'text-[#C8B2DE] hover:text-white hover:bg-[#23063A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Stage */}
      <div
        className={
          soloOnly
            ? 'flex-1 min-h-0 flex flex-col sm:grid sm:grid-cols-1 sm:gap-4'
            : `grid gap-4 items-start ${
                showTikTokDock ? 'grid-cols-1 lg:grid-cols-[1fr_370px]' : 'grid-cols-1'
              }`
        }
      >
        {/* Left: Broadcast Deck */}
        <div
          className={`bg-gradient-to-b from-[#23063A] via-[#1B052E] to-[#160524] border border-[#D4A437]/35 shadow-[0_18px_50px_rgba(0,0,0,0.5)] ${
            soloOnly
              ? 'flex-1 min-h-0 flex flex-col justify-between rounded-2xl sm:rounded-3xl p-3 sm:p-6 gap-2 sm:gap-5'
              : 'rounded-3xl p-4 sm:p-6 space-y-5'
          }`}
        >
          {/* HUD Row */}
          <div
            className={`flex items-center justify-between border-b border-[#D4A437]/20 shrink-0 ${
              soloOnly ? 'flex-nowrap gap-1.5 pb-2 sm:pb-3' : 'flex-wrap gap-2 pb-3'
            }`}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span
                className={`rounded-lg bg-[#2B0948] border border-[#F6C915]/40 font-black font-mono tabular-nums text-[#FFE47A] whitespace-nowrap ${
                  soloOnly ? 'px-2.5 py-1 text-xs' : 'px-2.5 py-1 text-xs'
                }`}
              >
                <span className={soloOnly ? 'hidden sm:inline' : ''}>TRACK </span>
                {soloOnly && <span className="sm:hidden">#</span>}
                {trackIndex + 1} / {roundTracks.length}
              </span>
              {settings.heardleMode && (
                <span className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-200 whitespace-nowrap">
                  <span className={soloOnly ? 'hidden sm:inline' : ''}>Heardle Progressive</span>
                  {soloOnly && <span className="sm:hidden">Heardle</span>}
                </span>
              )}
              {!soloOnly && settings.autoModeEnabled && (
                <span className="px-2 py-1 rounded-lg bg-[#F6C915]/20 border border-[#F6C915]/45 text-[11px] font-bold text-[#FFE47A] whitespace-nowrap">
                  Auto · {settings.autoNextTrackSeconds ?? 10}s
                </span>
              )}
              {(settings.vinylShieldMode ?? 'off') !== 'off' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-500/20 border border-violet-400/50 text-[11px] font-bold text-violet-200 whitespace-nowrap">
                  <Shield className="w-3 h-3" />
                  <span>
                    Vinyl Shield{settings.vinylShieldMode === 'pitch' ? ' (Strong)' : ''}
                  </span>
                </span>
              )}
              {isBatchFetching && batchProgress && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#11031D] text-[11px] text-[#FFE47A] font-mono tabular-nums whitespace-nowrap">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span className="hidden sm:inline">Syncing</span> {batchProgress.completed}/{batchProgress.total}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 text-xs font-mono tabular-nums shrink-0">
              {!isTikTokMode && effectiveGameMode !== 'host' && (
                <>
                  <div className="rounded-lg bg-[#11031D] border border-[#D4A437]/25 text-[#FFE47A] font-bold whitespace-nowrap px-2.5 py-1">
                    <span className={soloOnly ? 'hidden sm:inline' : ''}>Score: </span>
                    {sessionScore.toLocaleString()}
                    {soloOnly && <span className="sm:hidden"> pts</span>}
                  </div>
                  {sessionStreak >= 1 && (
                    <div className="rounded-lg bg-[#F6C915]/20 border border-[#F6C915]/40 text-[#FFE47A] font-bold flex items-center gap-1 px-2 py-1">
                      <Flame className="w-3.5 h-3.5 text-[#F6C915]" />
                      {sessionStreak}
                    </div>
                  )}
                </>
              )}
              {!soloOnly && soloCountdownLeft !== null && !isRevealed && (
                <div
                  className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg font-bold flex items-center gap-1 ${
                    soloCountdownLeft <= 5
                      ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                      : 'bg-[#2B0948] text-[#FFE47A]'
                  }`}
                >
                  <Timer className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  {soloCountdownLeft}s
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!soloOnly) {
                    startFreshTenSongSet(undefined, false);
                  } else {
                    onResetSession();
                    setLocalRoundSeed((s) => s + 1);
                  }
                }}
                className="p-1.5 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] text-[#C8B2DE] hover:text-white transition-colors cursor-pointer"
                title="Deal a fresh 10-song set (resets Session Board)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live Next-Round Chat Voting Card */}
          {!soloOnly && tiktokSnapshot.vote.isOpen && (
            <div className="rounded-2xl bg-gradient-to-br from-[#2B0948] via-[#1B052E] to-[#11031D] border-2 border-[#F6C915]/65 p-4 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Vote className="w-5 h-5 text-[#F6C915]" />
                  <div>
                    <div className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#FFE47A]">
                      Next Round Vote — Type 1–{tiktokSnapshot.vote.options.length} in Chat
                    </div>
                    <div className="text-[11px] text-[#C8B2DE]">
                      Excluding last {Math.min(VOTE_COOLDOWN_ROUNDS, Math.max(1, recentVotePackIds.length))} played ({VOTE_COOLDOWN_ROUNDS}-vote cooldown) ·{' '}
                      {tiktokSnapshot.vote.totalVotes} vote
                      {tiktokSnapshot.vote.totalVotes === 1 ? '' : 's'} cast
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isFullClipActive ? (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-[#F6C915]/55 text-[#FFE47A] text-xs font-black flex items-center gap-1.5">
                      <Headphones className="w-3.5 h-3.5" />
                      Timer paused for full clip
                    </span>
                  ) : voteSecondsLeft !== null ? (
                    <span
                      className={`px-3 py-1 rounded-lg font-mono text-sm font-black flex items-center gap-1 ${
                        voteSecondsLeft <= 5
                          ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                          : 'bg-emerald-500/20 text-emerald-200'
                      }`}
                    >
                      <Timer className="w-3.5 h-3.5" />
                      {voteSecondsLeft}s
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {tiktokSnapshot.vote.options.map((opt) => {
                  const pct =
                    tiktokSnapshot.vote.totalVotes > 0
                      ? Math.round((opt.votes / tiktokSnapshot.vote.totalVotes) * 100)
                      : 0;
                  return (
                    <button
                      key={opt.packId}
                      type="button"
                      onClick={() => handleFinishVote(opt.packId)}
                      className="relative overflow-hidden text-left p-3 rounded-xl bg-[#11031D]/90 hover:bg-[#23063A] border border-[#D4A437]/35 hover:border-[#F6C915] transition-colors cursor-pointer"
                      title="Click to start this playlist immediately"
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-[#F6C915]/15 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#F6C915] text-[#1D0830] font-black font-mono text-sm flex items-center justify-center shrink-0">
                            {opt.index}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white truncate">{opt.name}</div>
                            <div className="text-[11px] text-[#C8B2DE]">{opt.trackCount} tracks</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono">
                          <div className="text-sm font-black text-[#FFE47A]">{opt.votes}</div>
                          <div className="text-[10px] text-[#C8B2DE]">{pct}%</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleFinishVote()}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#11031D] text-xs font-black cursor-pointer"
                  >
                    Start Winner Now
                  </button>
                  <button
                    type="button"
                    onClick={openNextRoundVote}
                    className="px-3 py-1.5 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[#FFE47A] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Re-Roll
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleCancelVote}
                  className="px-3 py-1.5 rounded-xl bg-[#11031D] hover:bg-[#23063A] border border-[#D4A437]/25 text-[#C8B2DE] hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close Vote
                </button>
              </div>
            </div>
          )}

          {/* Set of 10 Complete — Final Scoreboard Card (syncs live to Overlay!) */}
          {!soloOnly && setFinale?.isActive && !tiktokSnapshot.vote.isOpen && (
            <div className="rounded-2xl bg-gradient-to-br from-[#2B0948] via-[#1B052E] to-[#11031D] border-2 border-[#F6C915]/70 p-4 sm:p-5 space-y-4 shadow-[0_14px_40px_rgba(0,0,0,0.6)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[#F6C915] text-[#1D0830] flex items-center justify-center shrink-0 shadow">
                    <Trophy className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#FFE47A]">
                      Set of {setFinale.tracksPlayed} Complete — Final Scoreboard Live on Overlay
                    </div>
                    <div className="text-[11px] text-[#C8B2DE]">
                      Overlay is alternating between Session Winner &amp; Overall Scoreboard · Session Leader resets next set
                    </div>
                  </div>
                </div>
                {settings.autoModeEnabled && finaleSecondsLeft !== null && (
                  <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-mono text-xs font-black flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5" />
                    {isFullClipActive ? 'Paused (Full Clip)' : `Next set in ${finaleSecondsLeft}s`}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Session Winner & Set Standings */}
                <div className="rounded-xl bg-[#11031D]/90 border border-[#F6C915]/45 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#FFE47A]">
                    <span className="flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-[#F6C915]" />
                      Session Winner (Set of 10)
                    </span>
                    <span className="text-emerald-300">+1 Set Win</span>
                  </div>
                  {setFinale.sessionWinner ? (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-gradient-to-r from-[#F6C915]/25 to-[#2B0948] border border-[#F6C915]/60">
                      <DecoratedAvatar
                        handle={setFinale.sessionWinner.uniqueId}
                        displayName={setFinale.sessionWinner.nickname}
                        src={setFinale.sessionWinner.avatarUrl}
                        sizeClass="w-10 h-10"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-white truncate">
                          {setFinale.sessionWinner.nickname}
                        </div>
                        <div className="text-xs font-mono text-[#FFE47A] font-bold">
                          {setFinale.sessionWinner.totalPoints.toLocaleString()} pts ·{' '}
                          {setFinale.sessionWinner.correctCount} right
                        </div>
                      </div>
                      <WinTallyBadge
                        gameId="introdrop"
                        winnerName={setFinale.sessionWinner.nickname}
                        wins={setFinale.sessionWinner.wins}
                        compact
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-[#B89FD4] py-3 text-center">
                      No correct guesses scored in this set.
                    </p>
                  )}
                  {setFinale.sessionStandings.slice(1, 5).map((st, idx) => (
                    <div
                      key={st.uniqueId}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#23063A]/60 text-xs"
                    >
                      <span className="font-mono font-bold text-[#C8B2DE]">#{idx + 2}</span>
                      <span className="font-bold text-white truncate flex-1">{st.nickname}</span>
                      <span className="font-mono font-bold text-[#FFE47A]">
                        {st.totalPoints.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Overall Scoreboard Top 5 */}
                <div className="rounded-xl bg-[#11031D]/90 border border-[#D4A437]/30 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#FFE47A]">
                    <span className="flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
                      Overall Scoreboard
                    </span>
                    <button
                      type="button"
                      onClick={onOpenAllTime}
                      className="text-[10px] underline text-[#C8B2DE] hover:text-white cursor-pointer"
                    >
                      Full Board
                    </button>
                  </div>
                  {setFinale.overallStandings.length === 0 ? (
                    <p className="text-xs text-[#B89FD4] py-4 text-center">
                      Overall standings will appear as players score.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {setFinale.overallStandings.slice(0, 5).map((st, idx) => (
                        <div
                          key={st.uniqueId}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                            idx === 0
                              ? 'bg-[#F6C915]/15 border border-[#F6C915]/40'
                              : 'bg-[#23063A]/60'
                          }`}
                        >
                          <span className="font-mono font-black text-[#F6C915] w-5">#{idx + 1}</span>
                          <span className="font-bold text-white truncate flex-1">{st.nickname}</span>
                          <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                            {st.wins ?? 0}W
                          </span>
                          <span className="font-mono font-black text-[#FFE47A] shrink-0">
                            {st.totalPoints.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startFreshTenSongSet(undefined, settings.autoModeEnabled)}
                    className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Start Next 10 Songs</span>
                  </button>
                  {eligibleVotePacks.length > 0 && (
                    <button
                      type="button"
                      onClick={openNextRoundVote}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#11031D] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Vote className="w-3.5 h-3.5" />
                      <span>Vote Next Round</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSetFinale(null);
                    setFinaleSecondsLeft(null);
                    onGoToScoreboard();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[#FFE47A] text-xs font-bold cursor-pointer"
                >
                  Open Full Recap Tab
                </button>
              </div>
            </div>
          )}

          {/* Vinyl & Track Reveal Centerpiece */}
          <div
            className={`flex flex-col items-center text-center ${
              soloOnly ? 'flex-1 justify-center gap-2.5 sm:gap-4 py-0.5 sm:py-1 min-h-0' : 'space-y-4 py-1'
            }`}
          >
            <div className="flex flex-col items-center text-center gap-2 sm:gap-3.5 w-full">
              <VinylDisc
                isPlaying={audioState.isPlaying}
                isRevealed={isRevealed}
                artworkUrl={currentMatch?.artworkUrl600 || currentMatch?.artworkUrl100}
                trackTitle={currentMatch?.trackName}
                artistName={currentMatch?.artistName}
                clipDuration={clipDuration}
                compact={effectivePortrait}
                soloMobileCompact={soloOnly}
                sizeClass={
                  soloOnly
                    ? effectiveGameMode === 'player_type'
                      ? 'w-40 h-40 min-[390px]:w-48 min-[390px]:h-48 sm:w-60 sm:h-60'
                      : 'w-28 h-28 min-[390px]:w-36 min-[390px]:h-36 sm:w-56 sm:h-56'
                    : undefined
                }
              />

              {isRevealed && currentMatch ? (
                <div className="space-y-0.5 sm:space-y-1 introdrop-stage-reveal max-w-xl w-full px-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 rounded-full bg-[#F6C915]/20 border border-[#F6C915]/50 text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-[#FFE47A]">
                    {roundOutcome === 'correct' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Correct!</span>
                      </>
                    ) : roundOutcome === 'missed' ? (
                      <>
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        <span>Missed</span>
                      </>
                    ) : (
                      <span>Answer Revealed</span>
                    )}
                  </div>
                  <h2
                    className={`${
                      soloOnly
                        ? 'text-lg min-[390px]:text-xl sm:text-3xl line-clamp-1 sm:line-clamp-2'
                        : 'text-2xl sm:text-3xl'
                    } font-black text-white leading-tight`}
                  >
                    {currentMatch.trackName}
                  </h2>
                  <p
                    className={`${
                      soloOnly ? 'text-sm min-[390px]:text-base sm:text-lg truncate' : 'text-base sm:text-lg'
                    } font-bold text-[#FFE47A]`}
                  >
                    {currentMatch.artistName}
                  </p>
                  <p
                    className={`${
                      soloOnly ? 'hidden sm:block text-xs truncate' : 'text-xs'
                    } text-[#C8B2DE]`}
                  >
                    {currentMatch.collectionName}
                    {currentMatch.releaseYear && currentMatch.releaseYear !== '—'
                      ? ` · ${currentMatch.releaseYear}`
                      : ''}
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5 sm:space-y-1 w-full px-1">
                  <h2
                    className={`${
                      soloOnly
                        ? 'text-xl min-[390px]:text-2xl sm:text-3xl tracking-tight'
                        : 'text-xl sm:text-2xl'
                    } font-black text-white leading-tight`}
                  >
                    {isTikTokMode
                      ? tiktokSnapshot.round.isOpen
                        ? 'Chat Guessing is LIVE!'
                        : 'Ready to Drop the Intro?'
                      : 'Name This Track'}
                  </h2>
                  <p
                    className={`${
                      soloOnly ? 'hidden sm:block text-sm' : 'text-xs sm:text-sm'
                    } text-[#C8B2DE]`}
                  >
                    {isTikTokMode
                      ? settings.heardleMode
                        ? 'Heardle Mode — unlimited guesses! 1st right wins the song & starts a 4s lag window so lagged guesses still count.'
                        : 'Unlimited guesses in chat — everyone who guesses before time runs out scores points!'
                      : effectiveGameMode === 'player_mc'
                        ? 'Listen to the intro clip and pick the matching track below.'
                        : effectiveGameMode === 'player_type'
                          ? 'Listen to the intro clip and type the song title below.'
                          : 'Listen to the intro clip and reveal when ready.'}
                  </p>
                </div>
              )}
            </div>

            {/* 4-Second Lag Delay Bar (Heardle Mode only — when 1st correct guess lands) */}
            {isTikTokMode && settings.heardleMode && !isRevealed && firstCorrectDelayLeft !== null && (
              <div className="w-full max-w-md rounded-xl bg-gradient-to-r from-[#F6C915]/20 via-[#2B0948] to-[#11031D] border-2 border-[#F6C915]/70 px-3.5 py-2.5 space-y-1.5 shadow-[0_0_24px_rgba(246,201,21,0.2)]">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-[#FFE47A] flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#F6C915]" />
                    {isFullClipActive
                      ? 'Lag window paused — full clip playing'
                      : 'Song Winner locked! 4s lag window for late guesses…'}
                  </span>
                  <span className="font-mono text-base font-black text-[#F6C915] animate-pulse">
                    {firstCorrectDelayLeft}s
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#23063A] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F6C915] via-amber-400 to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (firstCorrectDelayLeft / FIRST_CORRECT_LAG_SECONDS) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Live Guess Timer Progress Bar (TikTok LIVE Mode) */}
            {isTikTokMode &&
              settings.liveGuessSeconds > 0 &&
              !isRevealed &&
              firstCorrectDelayLeft === null &&
              liveGuessLeft !== null && (
                <div className="w-full max-w-md rounded-xl bg-[#11031D]/90 border border-[#D4A437]/30 px-3.5 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#FFE47A] flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-[#F6C915]" />
                      {isFullClipActive
                        ? 'Timer paused — playing full clip'
                        : liveTimerPhase === 'playing_intro'
                          ? 'Waiting for intro clip to finish…'
                          : liveTimerPhase === 'paused'
                            ? 'Guess Timer Paused'
                            : settings.heardleMode && clipDuration < 30
                              ? `Heardle ${clipDuration}s — auto-extends if unsolved`
                              : 'Live Viewer Guess Countdown'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono font-black ${
                          liveGuessLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-emerald-300'
                        }`}
                      >
                        {liveGuessLeft}s
                      </span>
                      {liveTimerPhase === 'counting' || liveTimerPhase === 'paused' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLiveTimerPhase((p) => (p === 'counting' ? 'paused' : 'counting'))
                          }
                          className="px-2 py-0.5 rounded bg-[#2B0948] hover:bg-[#3A0E61] text-[10px] text-[#FFE47A] cursor-pointer"
                        >
                          {liveTimerPhase === 'counting' ? 'Pause' : 'Resume'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#23063A] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        liveGuessLeft <= 5
                          ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                          : 'bg-gradient-to-r from-emerald-400 to-[#F6C915]'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, (liveGuessLeft / settings.liveGuessSeconds) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

            {/* Automatic Mode Next-Track Countdown Bar */}
            {!soloOnly &&
              settings.autoModeEnabled &&
              isRevealed &&
              !setFinale?.isActive &&
              !tiktokSnapshot.vote.isOpen &&
              autoAdvanceLeft !== null && (
                <div className="w-full max-w-md rounded-xl bg-emerald-950/50 border border-emerald-400/45 px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-emerald-200 flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-emerald-300" />
                    {isFullClipActive
                      ? 'Auto Mode paused while Full Clip plays'
                      : trackIndex + 1 < roundTracks.length
                        ? `Next track starts in ${autoAdvanceLeft}s`
                        : `Set of 10 Final Scoreboard in ${autoAdvanceLeft}s`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ autoModeEnabled: false })}
                    className="px-2 py-0.5 rounded bg-[#11031D] hover:bg-[#2B0948] text-[10px] text-[#FFE47A] cursor-pointer shrink-0"
                  >
                    Stop Auto
                  </button>
                </div>
              )}

            {/* Audio Waveform */}
            <div className="w-full max-w-lg">
              <AudioWaveform
                isPlaying={audioState.isPlaying}
                progress={audioState.progress}
                elapsed={audioState.elapsed}
                duration={audioState.clipDuration || clipDuration}
                soloMobileCompact={soloOnly}
              />
              {audioState.error && (
                <p className="mt-1.5 text-[11px] sm:text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-2.5 py-1">
                  {audioState.error}
                </p>
              )}
            </div>
          </div>

          {/* Primary Transport Deck */}
          <div
            className={`flex items-center justify-center shrink-0 ${
              soloOnly ? 'flex-nowrap sm:flex-wrap gap-2 sm:gap-3' : 'flex-wrap gap-2.5'
            }`}
          >
            <button
              type="button"
              onClick={() => void handlePlayCurrent()}
              disabled={audioState.isLoading}
              className={`bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-60 text-[#1D0830] font-black flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(246,201,21,0.35)] transition-all cursor-pointer whitespace-nowrap ${
                soloOnly
                  ? 'flex-1 sm:flex-none px-4 sm:px-7 py-2.5 min-[390px]:py-3 sm:py-3.5 rounded-2xl text-sm sm:text-base min-h-[44px] min-[390px]:min-h-[48px]'
                  : 'px-6 py-3 rounded-2xl text-sm'
              }`}
            >
              {audioState.isLoading ? (
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin shrink-0" />
              ) : audioState.isPlaying ? (
                <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
              ) : (
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
              )}
              <span>
                {audioState.isLoading ? (
                  'Loading…'
                ) : audioState.isPlaying ? (
                  'Pause'
                ) : soloOnly ? (
                  <>
                    Play {clipDuration}s<span className="hidden sm:inline"> Clip</span>
                  </>
                ) : (
                  `Play ${clipDuration}s Clip`
                )}
              </span>
            </button>

            {showFullClipButton ? (
              <button
                type="button"
                onClick={() => void handleToggleFullClip()}
                disabled={!currentMatch?.previewUrl}
                className={`${
                  isFullClipActive
                    ? 'bg-amber-500 hover:bg-amber-400 text-[#1D0830] border-[#FFE47A]'
                    : 'bg-[#2B0948] hover:bg-[#3A0E61] text-[#FFE47A] border-[#F6C915]/55'
                } disabled:opacity-40 border font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  soloOnly
                    ? 'px-3 sm:px-5 py-2.5 min-[390px]:py-3 sm:py-3.5 rounded-2xl text-xs min-[390px]:text-sm sm:text-base min-h-[44px] min-[390px]:min-h-[48px]'
                    : 'px-4 py-3 rounded-2xl text-sm'
                }`}
                title={
                  isFullClipActive
                    ? 'Stop full 30s clip (E)'
                    : 'Listen to the full 30s preview clip (E)'
                }
              >
                {isFullClipActive ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>Stop Full</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4 shrink-0" />
                    <span>Full Clip</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleExtendClip}
                disabled={clipDuration >= 30}
                className={`bg-[#2B0948] hover:bg-[#3A0E61] disabled:opacity-40 border border-[#D4A437]/35 text-[#FFE47A] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  soloOnly
                    ? 'px-3 sm:px-5 py-2.5 min-[390px]:py-3 sm:py-3.5 rounded-2xl text-xs min-[390px]:text-sm sm:text-base min-h-[44px] min-[390px]:min-h-[48px]'
                    : 'px-4 py-3 rounded-2xl text-sm'
                }`}
                title="Extend clip length (E)"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Extend</span>
              </button>
            )}

            {!isRevealed ? (
              <button
                type="button"
                onClick={() => handleReveal(true)}
                className={`bg-[#3A0E61] hover:bg-[#4B167A] border border-[#F6C915]/50 text-white font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  soloOnly
                    ? 'px-3.5 sm:px-6 py-2.5 min-[390px]:py-3 sm:py-3.5 rounded-2xl text-xs min-[390px]:text-sm sm:text-base min-h-[44px] min-[390px]:min-h-[48px]'
                    : 'px-5 py-3 rounded-2xl text-sm'
                }`}
                title="Reveal answer (R)"
              >
                <Eye className="w-4 h-4 text-[#F6C915] shrink-0" />
                <span>Reveal</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextTrack}
                className={`bg-emerald-500 hover:bg-emerald-400 text-[#11031D] font-black flex items-center justify-center gap-1.5 shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  soloOnly
                    ? 'px-4 sm:px-6 py-2.5 min-[390px]:py-3 sm:py-3.5 rounded-2xl text-xs min-[390px]:text-sm sm:text-base min-h-[44px] min-[390px]:min-h-[48px]'
                    : 'px-6 py-3 rounded-2xl text-sm'
                }`}
                title="Next track (N or →)"
              >
                <span>
                  {trackIndex + 1 < roundTracks.length ? (
                    soloOnly ? (
                      <>
                        Next<span className="hidden sm:inline"> Track</span>
                      </>
                    ) : (
                      'Next Track'
                    )
                  ) : !soloOnly ? (
                    'Final Scoreboard'
                  ) : (
                    <>
                      Recap<span className="hidden sm:inline"> &amp; Score</span>
                    </>
                  )}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            {!isRevealed && (
              <button
                type="button"
                onClick={handleNextTrack}
                className={`bg-[#11031D] hover:bg-[#23063A] border border-[#D4A437]/20 text-[#C8B2DE] hover:text-white font-bold flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  soloOnly
                    ? 'px-3 sm:px-4 py-2.5 min-[390px]:py-3 sm:py-3.5 rounded-2xl text-sm min-h-[44px] min-[390px]:min-h-[48px]'
                    : 'px-3.5 py-3 rounded-2xl text-sm gap-1'
                }`}
                title="Skip to next track"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Clip Duration Selector Pills + Heardle Toggle (Solo) / Volume */}
          <div
            className={`border-t border-[#D4A437]/15 shrink-0 ${
              soloOnly
                ? 'flex flex-col gap-1.5 sm:gap-2.5 pt-2 sm:pt-3'
                : 'flex flex-wrap items-center justify-between gap-3 pt-2'
            }`}
          >
            <div
              className={
                soloOnly
                  ? 'flex items-center justify-between gap-3 w-full'
                  : 'flex flex-wrap items-center gap-1.5'
              }
            >
              <div
                className={
                  soloOnly
                    ? 'grid grid-cols-6 gap-1.5 sm:gap-2 flex-1'
                    : 'flex flex-wrap items-center gap-1.5'
                }
              >
                <span
                  className={`${
                    soloOnly ? 'hidden' : ''
                  } text-[11px] font-bold uppercase tracking-wider text-[#B89FD4] mr-1`}
                >
                  Clip:
                </span>
                {CLIP_OPTIONS.map((sec) => {
                  const isActiveLength = !settings.heardleMode && clipDuration === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleSelectClipDuration(sec)}
                      className={`font-mono font-bold transition-colors cursor-pointer text-center ${
                        soloOnly
                          ? 'py-1.5 min-[390px]:py-2 sm:py-2.5 px-1 rounded-xl text-xs min-[390px]:text-sm'
                          : 'px-2.5 py-1 rounded-lg text-xs'
                      } ${
                        isActiveLength
                          ? 'bg-[#F6C915] text-[#1D0830] shadow-[0_0_12px_rgba(246,201,21,0.3)]'
                          : 'bg-[#11031D] text-[#C8B2DE] hover:text-white border border-[#D4A437]/25'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>

              {soloOnly && (
                <div className="hidden sm:flex items-center gap-2 shrink-0 pl-2">
                  <Volume2 className="w-4 h-4 text-[#F6C915] shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.volume}
                    onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                    aria-label="Master volume"
                    className="introdrop-slider w-24"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleHeardle}
              aria-pressed={settings.heardleMode}
              className={`${soloOnly ? 'w-full' : 'flex-1 min-w-[220px]'} flex items-center justify-between px-3 sm:px-4 py-1.5 min-[390px]:py-2 sm:py-2.5 rounded-xl border transition-all cursor-pointer ${
                settings.heardleMode
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.2)]'
                  : 'bg-[#11031D]/85 hover:bg-[#23063A] border-[#D4A437]/25 text-[#D6CBE2]'
              }`}
            >
              <span className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                <Sparkles
                  className={`w-4 h-4 shrink-0 ${
                    settings.heardleMode ? 'text-emerald-300' : 'text-[#F6C915]'
                  }`}
                />
                <span>Heardle Progressive</span>
                <span className="text-[11px] font-mono text-[#B89FD4] hidden min-[390px]:inline">
                  (1s → 30s)
                </span>
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase tracking-wider ${
                  settings.heardleMode
                    ? 'bg-emerald-400 text-[#0B1E17]'
                    : 'bg-[#2B0948] text-[#B89FD4] border border-[#D4A437]/25'
                }`}
              >
                {settings.heardleMode ? 'ON' : 'OFF'}
              </span>
            </button>

            {!soloOnly && (
              <div className="flex items-center gap-2 min-w-[140px]">
                <Volume2 className="w-4 h-4 text-[#F6C915] shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                  aria-label="Master volume"
                  className="introdrop-slider w-24"
                />
              </div>
            )}
          </div>

          {/* TikTok Song Winner Spotlight + All Correct Scorers (no top-5 cap) */}
          {isTikTokMode && tiktokSnapshot.round.winners.length > 0 && (() => {
            const songWinner = tiktokSnapshot.round.winners[0];
            const otherScorers = tiktokSnapshot.round.winners.slice(1);
            return (
              <div className="rounded-2xl bg-[#11031D]/90 border border-[#F6C915]/55 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[#FFE47A] flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#F6C915]" />
                    Song Winner
                  </span>
                  <span className="text-[11px] font-mono font-bold text-emerald-300">
                    {tiktokSnapshot.round.winners.length} player
                    {tiktokSnapshot.round.winners.length === 1 ? '' : 's'} scored
                  </span>
                </div>

                {/* Single Song Winner Highlight */}
                <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-[#F6C915]/25 via-[#2B0948] to-[#23063A] border border-[#F6C915]/65">
                  <span className="w-7 h-7 rounded-full bg-[#F6C915] text-[#1D0830] text-xs font-black flex items-center justify-center shrink-0 shadow">
                    #1
                  </span>
                  <DecoratedAvatar
                    handle={songWinner.uniqueId}
                    displayName={songWinner.nickname}
                    src={songWinner.avatarUrl}
                    sizeClass="w-10 h-10"
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black text-white truncate">
                      {songWinner.nickname}
                    </div>
                    <div className="text-xs font-mono text-[#C8B2DE]">
                      {(songWinner.elapsedMs / 1000).toFixed(2)}s ·{' '}
                      <span className="text-[#FFE47A] font-bold">
                        +{songWinner.totalPointsAwarded} pts
                      </span>
                    </div>
                  </div>
                  <WinTallyBadge
                    gameId="introdrop"
                    winnerName={songWinner.nickname}
                    wins={getInteractiveWinCount('introdrop', songWinner.nickname)}
                    compact
                  />
                </div>

                {/* All Other Players Who Also Scored (Unlimited) */}
                {otherScorers.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#B89FD4]">
                      Also Scored ({otherScorers.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                      {otherScorers.map((w) => (
                        <span
                          key={`${w.uniqueId}_${w.rank}`}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#23063A]/85 border border-[#D4A437]/25 text-[11px]"
                        >
                          <span className="font-mono font-bold text-[#C8B2DE]">#{w.rank}</span>
                          <span className="font-bold text-white truncate max-w-[120px]">
                            {w.nickname}
                          </span>
                          <span className="font-mono font-bold text-[#FFE47A]">
                            +{w.totalPointsAwarded}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Mode-Specific Interaction: Multiple Choice */}
          {effectiveGameMode === 'player_mc' && (
            <div
              className={`grid shrink-0 ${
                soloOnly ? 'grid-cols-2 gap-2 sm:gap-3' : 'grid-cols-1 sm:grid-cols-2 gap-2.5'
              }`}
            >
              {mcChoices.map((choice, idx) => {
                const isSelected = selectedChoice === choice.id;
                let style =
                  'bg-[#11031D]/85 hover:bg-[#2B0948] border-[#D4A437]/30 hover:border-[#F6C915]/65 text-white';
                if (isRevealed) {
                  if (choice.isCorrect) {
                    style = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                  } else if (isSelected) {
                    style = 'bg-rose-500/20 border-rose-400 text-rose-100';
                  } else {
                    style = 'bg-[#11031D]/50 border-[#D4A437]/10 text-[#9B82B8]';
                  }
                }
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={isRevealed}
                    onClick={() =>
                      handleMultipleChoiceSelect(
                        choice.id,
                        choice.isCorrect,
                        `${choice.artist} - ${choice.title}`
                      )
                    }
                    className={`${
                      soloOnly
                        ? 'p-2.5 min-[390px]:p-3 sm:p-3.5 min-h-[60px] min-[390px]:min-h-[68px] sm:min-h-[78px] rounded-xl sm:rounded-2xl flex items-center'
                        : 'p-3 rounded-xl'
                    } border text-left transition-all cursor-pointer disabled:cursor-default ${style}`}
                  >
                    <div
                      className={`flex ${
                        soloOnly ? 'items-center gap-2 sm:gap-3 w-full min-w-0' : 'items-start gap-2.5'
                      }`}
                    >
                      <span
                        className={`rounded-lg bg-[#2B0948] border border-[#D4A437]/35 font-black text-[#FFE47A] flex items-center justify-center shrink-0 ${
                          soloOnly ? 'w-6 h-6 sm:w-8 sm:h-8 text-[11px] sm:text-xs' : 'w-6 h-6 text-[11px] mt-0.5'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`${
                            soloOnly
                              ? 'text-xs min-[390px]:text-sm sm:text-base leading-snug line-clamp-2'
                              : 'text-sm leading-snug truncate'
                          } font-bold`}
                        >
                          {choice.title}
                        </div>
                        <div
                          className={`${
                            soloOnly
                              ? 'text-[11px] sm:text-xs leading-tight mt-0.5'
                              : 'text-xs'
                          } text-[#C8B2DE] truncate`}
                        >
                          {choice.artist}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mode-Specific Interaction: Type to Guess */}
          {effectiveGameMode === 'player_type' && !isRevealed && (
            <form onSubmit={handleTypedSubmit} className="space-y-2 shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={typedGuess}
                  onChange={(e) => {
                    setTypedGuess(e.target.value);
                    if (closeHint) setCloseHint(null);
                  }}
                  placeholder={soloOnly ? 'Type song title…' : 'Type song title (fuzzy matching enabled)…'}
                  className={`flex-1 min-w-0 bg-[#11031D] border border-[#D4A437]/35 focus:border-[#F6C915] focus:outline-none text-white placeholder-[#8D6EAE] ${
                    soloOnly
                      ? 'px-4 py-3 sm:py-3.5 min-h-[50px] sm:min-h-[54px] rounded-2xl text-base'
                      : 'px-4 py-3 rounded-xl text-sm'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!typedGuess.trim()}
                  className={`bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-45 text-[#1D0830] font-black cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    soloOnly
                      ? 'px-5 sm:px-7 py-3 sm:py-3.5 min-h-[50px] sm:min-h-[54px] rounded-2xl text-base'
                      : 'px-5 py-3 rounded-xl text-sm'
                  }`}
                >
                  Guess
                </button>
              </div>
              {closeHint && (
                <p className="text-xs font-semibold text-[#FFE47A] px-1">{closeHint}</p>
              )}
            </form>
          )}

          {soloOnly && effectiveGameMode === 'player_type' && isRevealed && (
            <div className="shrink-0 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/25 px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-semibold text-[#D6CBE2]">
                {roundOutcome === 'correct'
                  ? 'Nailed it! Ready for the next intro?'
                  : 'Clip unlocked — hit Next to keep going.'}
              </span>
              <button
                type="button"
                onClick={handleNextTrack}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#11031D] font-black text-xs sm:text-sm flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>{trackIndex + 1 < roundTracks.length ? 'Next' : 'Recap'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Subtle Keyboard Hint Footer */}
          <div className="hidden sm:flex items-center justify-between text-[11px] text-[#9E84BA] pt-1">
            <span>Shortcuts: Space Play/Pause · E Extend/Full Clip · R Reveal · N / → Next</span>
            <button
              type="button"
              onClick={onOpenAllTime}
              className="inline-flex items-center gap-1 text-[#FFE47A] hover:underline font-semibold cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              {soloOnly ? 'Solo Leaderboard' : 'Global All-Time Board'}
            </button>
          </div>
        </div>

        {/* Right: Docked TikTok LIVE Panel + Streamer Current Song Cue */}
        {isTikTokMode && (
          <div className="flex flex-col gap-3 min-w-0">
            <TikTokLivePanel
              snapshot={tiktokSnapshot}
              onConnect={onTikTokConnect}
              onDisconnect={onTikTokDisconnect}
              onReconnect={onTikTokReconnect}
              onSendLocalChat={onTikTokSendLocalChat}
              onUpdateConfig={onTikTokUpdateConfig}
              onResetLeaderboard={onTikTokResetLeaderboard}
              onOpenAllTime={onOpenAllTime}
              liveGuessSeconds={settings.liveGuessSeconds}
              liveGuessLeft={liveGuessLeft}
              liveTimerPhase={liveTimerPhase}
              firstCorrectDelayLeft={firstCorrectDelayLeft}
              compact={settings.portraitLayout}
            />

            {/* Streamer-Only Current Song Reference Card */}
            {currentTrack && (
              <div className="rounded-2xl bg-[#1B052E]/95 border border-[#F6C915]/35 shadow-[0_10px_28px_rgba(0,0,0,0.4)] overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[#D4A437]/20 bg-gradient-to-r from-[#23063A] via-[#1B052E] to-[#23063A] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Music2 className="w-4 h-4 text-[#F6C915] shrink-0" />
                    <span className="text-xs font-black uppercase tracking-wider text-[#FFE47A] truncate">
                      Current Song (Streamer View)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-[#11031D] border border-[#D4A437]/25 text-[10px] font-mono text-[#C8B2DE]">
                      #{trackIndex + 1}/{roundTracks.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowStreamerSongHint((v) => !v)}
                      className="px-2 py-1 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[11px] font-bold text-[#FFE47A] inline-flex items-center gap-1 transition-colors cursor-pointer"
                      title={showStreamerSongHint ? 'Hide song details' : 'Show song details'}
                    >
                      {showStreamerSongHint ? (
                        <>
                          <EyeOff className="w-3 h-3" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {showStreamerSongHint ? (
                  <div className="p-3.5 space-y-2">
                    <div className="rounded-xl bg-[#11031D]/85 border border-[#D4A437]/20 px-3 py-2.5 space-y-1.5">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A88FC4]">
                          Title
                        </span>
                        <div className="text-sm font-black text-white leading-snug break-words">
                          {currentMatch?.trackName || currentTrack.queryTitle}
                        </div>
                      </div>
                      <div className="pt-1 border-t border-[#D4A437]/15">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A88FC4]">
                          Artist
                        </span>
                        <div className="text-xs font-bold text-[#FFE47A] leading-snug break-words">
                          {currentMatch?.artistName || currentTrack.queryArtist || 'Unknown Artist'}
                        </div>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#9E84BA]">
                      Host reference only — stays hidden on your TikTok LIVE overlay until revealed.
                    </p>
                  </div>
                ) : (
                  <div className="px-3.5 py-2.5 text-[11px] text-[#A88FC4]">
                    Song details hidden. Click <strong className="text-[#FFE47A]">Show</strong> to view artist &amp; title.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
