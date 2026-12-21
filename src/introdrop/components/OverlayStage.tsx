import React from 'react';
import { Crown, Disc3, Flame, Headphones, Music2, Radio, Timer, Trophy, Vote } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { WinTallyBadge } from '@/components/interactive-games/win-tally-badge';
import { OverlayAllTimeScoreboard } from '@/components/interactive-games/overlay-all-time-scoreboard';
import type { OverlayConfig } from '@/lib/live-overlay';
import type { IntroDropOverlaySnapshot } from '../types/quiz';
import { VinylDisc } from './VinylDisc';
import { AudioWaveform } from './AudioWaveform';

interface OverlayStageProps {
  snapshot: IntroDropOverlaySnapshot | null;
  overlayConfig: OverlayConfig;
}

export const OverlayStage: React.FC<OverlayStageProps> = ({ snapshot, overlayConfig }) => {
  const isTransparent = overlayConfig.bg === 'transparent';
  const showHeader =
    typeof window === 'undefined'
      ? true
      : new URLSearchParams(window.location.search).get('header') !== '0';

  const s: IntroDropOverlaySnapshot = snapshot ?? {
    packName: 'IntroDrop Live',
    trackNumber: 1,
    totalTracks: 10,
    gameMode: 'tiktok_live',
    clipDuration: 5,
    isPlaying: false,
    isLoadingAudio: false,
    audioProgress: 0,
    audioElapsed: 0,
    isRevealed: false,
    roundOutcome: 'idle',
    revealedTitle: '',
    revealedArtist: '',
    revealedAlbum: '',
    revealedYear: '',
    artworkUrl: '',
    liveGuessSeconds: 20,
    liveGuessLeft: null,
    liveTimerPhase: 'idle',
    roundIsOpen: false,
    roundWinners: [],
    topStandings: [],
    recentChat: [],
    tiktokStatus: 'disconnected',
    channelUsername: '',
    hostScore: 0,
    hostStreak: 0,
    nextRoundVote: null,
  };

  const timerPct =
    s.liveGuessSeconds > 0 && s.liveGuessLeft !== null
      ? Math.max(0, Math.min(100, (s.liveGuessLeft / s.liveGuessSeconds) * 100))
      : 0;

  const podiumLeaders = s.topStandings.slice(0, 3);
  const runnerLeaders = s.topStandings.slice(3, 5);

  return (
    <div
      className={`h-dvh w-full flex flex-col p-1.5 sm:p-2 gap-1.5 sm:gap-2 overflow-hidden select-none ${
        isTransparent
          ? 'bg-transparent'
          : 'bg-gradient-to-b from-[#160524] via-[#1B052E] to-[#11031D]'
      }`}
    >
      {/* Full-Viewport Main Broadcast Card */}
      <div
        className={`flex-1 min-h-0 w-full flex flex-col rounded-2xl sm:rounded-3xl border-2 border-[#D4A437]/55 overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.65)] ${
          isTransparent
            ? 'bg-[#160524]/92 backdrop-blur-md'
            : 'bg-gradient-to-b from-[#23063A] via-[#1B052E] to-[#160524]'
        }`}
      >
        {/* Branded Top Bar */}
        {showHeader && (
          <div className="shrink-0 px-4 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-[#2B0948] via-[#3A0E61] to-[#2B0948] border-b border-[#D4A437]/40 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-[0_0_8px_rgba(246,201,21,0.45)]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-black uppercase tracking-wider text-[#FFE47A]">
                    INTRODROP LIVE
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F6C915]/20 border border-[#F6C915]/45 text-[11px] sm:text-xs font-black text-[#FFE47A] font-mono">
                    {s.trackNumber}/{s.totalTracks || 10}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-[#D6CBE2] truncate">
                  {s.packName || 'Music Intro Quiz'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 sm:px-3 py-1 rounded-lg bg-[#160524]/85 border border-[#D4A437]/40 text-xs sm:text-sm font-black font-mono text-[#F6C915]">
                {s.clipDuration}s CLIP
              </span>
              {s.tiktokStatus === 'connected' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-extrabold text-emerald-200">
                  <Radio className="w-3.5 h-3.5 animate-pulse" />
                  LIVE
                </span>
              )}
            </div>
          </div>
        )}

        {/* Full-Height Body: Top 2/3 Stage & Winners (or Next-Round Vote) + Bottom 1/3 Session Leaders */}
        <div className="flex-1 min-h-0 flex flex-col gap-3 sm:gap-3.5 p-3 sm:p-4 overflow-hidden">
          {/* TOP TWO-THIRDS: Next-Round Vote OR Enlarged Core Stage + Round Winners */}
          <div className="flex-[2] min-h-0 flex flex-col justify-between gap-3 overflow-hidden">
            {s.nextRoundVote?.isOpen ? (
              <div className="flex-1 min-h-0 flex flex-col justify-between rounded-2xl bg-[#11031D]/90 border-2 border-[#F6C915]/65 p-4 sm:p-5 gap-3 shadow-[0_12px_34px_rgba(0,0,0,0.5)]">
                <div className="shrink-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#F6C915]/20 border border-[#F6C915]/55 flex items-center justify-center text-[#F6C915] shrink-0">
                        <Vote className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-lg sm:text-2xl font-black uppercase tracking-wide text-[#FFE47A] leading-tight">
                          Vote For Next Round!
                        </h2>
                        <p className="text-xs sm:text-sm font-bold text-[#D6CBE2]">
                          Type 1–{s.nextRoundVote.options.length} in chat · {s.nextRoundVote.totalVotes}{' '}
                          vote{s.nextRoundVote.totalVotes === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    {s.nextRoundVote.pausedForFullClip ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-[#F6C915]/55 text-xs sm:text-sm font-black text-[#FFE47A] shrink-0">
                        <Headphones className="w-4 h-4" />
                        Full Clip Playing
                      </span>
                    ) : s.nextRoundVote.secondsLeft !== null ? (
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-base sm:text-lg font-black shrink-0 ${
                          s.nextRoundVote.secondsLeft <= 5
                            ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                            : 'bg-emerald-500/20 text-emerald-200'
                        }`}
                      >
                        <Timer className="w-4 h-4" />
                        {s.nextRoundVote.secondsLeft}s
                      </span>
                    ) : null}
                  </div>

                  {s.nextRoundVote.totalSeconds > 0 && s.nextRoundVote.secondsLeft !== null && (
                    <div className="h-2.5 w-full rounded-full bg-[#23063A] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          s.nextRoundVote.secondsLeft <= 5
                            ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                            : 'bg-gradient-to-r from-emerald-400 to-[#F6C915]'
                        }`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(
                              100,
                              (s.nextRoundVote.secondsLeft / s.nextRoundVote.totalSeconds) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 content-center">
                  {s.nextRoundVote.options.map((opt) => {
                    const pct =
                      s.nextRoundVote && s.nextRoundVote.totalVotes > 0
                        ? Math.round((opt.votes / s.nextRoundVote.totalVotes) * 100)
                        : 0;
                    return (
                      <div
                        key={opt.packId}
                        className="relative overflow-hidden rounded-xl sm:rounded-2xl bg-[#1B052E]/95 border border-[#D4A437]/45 px-3.5 py-3 flex items-center justify-between gap-3"
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#F6C915]/28 to-[#F6C915]/10 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F6C915] text-[#1D0830] font-black font-mono text-lg sm:text-xl flex items-center justify-center shrink-0 shadow">
                            {opt.index}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-black text-white leading-tight line-clamp-2">
                              {opt.name}
                            </div>
                            <div className="text-[11px] font-semibold text-[#C8B2DE]">
                              {opt.trackCount} tracks
                            </div>
                          </div>
                        </div>
                        <div className="relative text-right shrink-0 font-mono">
                          <div className="text-lg sm:text-xl font-black text-[#FFE47A] tabular-nums">
                            {opt.votes}
                          </div>
                          <div className="text-[11px] font-bold text-[#C8B2DE] tabular-nums">
                            {pct}%
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
            <>
            {/* Hero Stage: Vinyl + Prompt/Reveal + Full-Size Audio Waveform */}
            <div className="flex-1 min-h-0 grid grid-cols-[165px_1fr] sm:grid-cols-[220px_1fr] md:grid-cols-[248px_1fr] gap-4 sm:gap-6 items-center">
              <div className="flex items-center justify-center">
                <VinylDisc
                  isPlaying={s.isPlaying}
                  isRevealed={s.isRevealed}
                  artworkUrl={s.artworkUrl}
                  trackTitle={s.revealedTitle}
                  artistName={s.revealedArtist}
                  clipDuration={s.clipDuration}
                  sizeClass="w-36 h-36 sm:w-48 sm:h-48 md:w-56 md:h-56"
                />
              </div>

              <div className="min-w-0 flex flex-col justify-center gap-3 sm:gap-4">
                {s.isRevealed ? (
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#F6C915]/22 via-[#2B0948] to-[#1B052E] border-2 border-[#F6C915]/65 introdrop-stage-reveal shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
                    <div className="text-[11px] sm:text-xs font-black uppercase tracking-widest text-[#F6C915] mb-1 flex items-center gap-1.5">
                      <Music2 className="w-4 h-4" />
                      <span>Track Revealed</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight line-clamp-2">
                      {s.revealedTitle || 'Song Title'}
                    </h2>
                    <p className="text-base sm:text-xl font-bold text-[#FFE47A] truncate mt-1">
                      {s.revealedArtist || 'Artist'}
                    </p>
                    {(s.revealedAlbum || s.revealedYear) && (
                      <p className="text-xs sm:text-sm text-[#D6CBE2] truncate mt-1.5">
                        {s.revealedAlbum}
                        {s.revealedYear && s.revealedYear !== '—' ? ` · ${s.revealedYear}` : ''}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#11031D]/88 border border-[#D4A437]/35 space-y-2.5 sm:space-y-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-black uppercase tracking-widest text-[#F6C915] flex items-center gap-1.5">
                        <Disc3 className={`w-4 h-4 ${s.isPlaying ? 'animate-spin' : ''}`} />
                        {s.roundIsOpen ? 'Guessing Open!' : 'Get Ready'}
                      </span>
                      {s.liveGuessLeft !== null && s.liveGuessSeconds > 0 && (
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-mono text-sm sm:text-base font-black ${
                            s.liveGuessLeft <= 5
                              ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                              : 'bg-emerald-500/20 text-emerald-200'
                          }`}
                        >
                          <Timer className="w-4 h-4" />
                          {s.liveGuessLeft}s
                        </span>
                      )}
                    </div>
                    <p className="text-lg sm:text-2xl font-black text-white leading-snug tracking-tight">
                      LISTEN &amp; TYPE THE SONG TITLE IN CHAT!
                    </p>
                    {s.liveGuessSeconds > 0 && s.liveGuessLeft !== null && (
                      <div className="h-3 w-full rounded-full bg-[#23063A] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            s.liveGuessLeft <= 5
                              ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                              : 'bg-gradient-to-r from-emerald-400 to-[#F6C915]'
                          }`}
                          style={{ width: `${timerPct}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}

                <AudioWaveform
                  isPlaying={s.isPlaying}
                  progress={s.audioProgress}
                  elapsed={s.audioElapsed}
                  duration={s.clipDuration}
                />
              </div>
            </div>

            {/* Round Podium Winners Spotlight */}
            {s.roundWinners.length > 0 && (
              <div className="shrink-0 rounded-2xl bg-[#11031D]/85 border border-[#F6C915]/45 p-2.5 sm:p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-[#FFE47A]">
                  <span className="flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#F6C915]" />
                    Round Winners
                  </span>
                  <span className="text-[#C8B2DE] font-mono text-[11px]">
                    {s.roundWinners.length} locked in
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {s.roundWinners.slice(0, 3).map((w) => (
                    <div
                      key={`${w.uniqueId}_${w.rank}`}
                      className={`flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl border ${
                        w.rank === 1
                          ? 'bg-gradient-to-r from-[#F6C915]/25 to-[#2B0948] border-[#F6C915]/60'
                          : 'bg-[#23063A]/80 border-[#D4A437]/25'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                          w.rank === 1
                            ? 'bg-[#F6C915] text-[#1D0830]'
                            : w.rank === 2
                              ? 'bg-slate-200 text-[#1D0830]'
                              : 'bg-amber-600 text-white'
                        }`}
                      >
                        {w.rank}
                      </span>
                      <DecoratedAvatar
                        handle={w.uniqueId}
                        displayName={w.nickname}
                        src={w.avatarUrl}
                        sizeClass="w-8 h-8"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                          {w.nickname}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#FFE47A]">
                          <span>+{w.totalPointsAwarded}</span>
                          <span className="text-[#C8B2DE]">
                            {((Number(w.elapsedMs) || 0) / 1000).toFixed(1)}s
                          </span>
                        </div>
                      </div>
                      {w.rank === 1 && (
                        <WinTallyBadge
                          gameId="introdrop"
                          winnerName={w.nickname}
                          wins={w.winTally}
                          compact
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            </>
            )}
          </div>

          {/* BOTTOM THIRD: Full-Width Session Leaders */}
          <div className="flex-[1] min-h-0 flex flex-col rounded-2xl bg-[#11031D]/82 border border-[#D4A437]/30 p-3 sm:p-3.5 overflow-hidden">
            <div className="shrink-0 text-xs font-black uppercase tracking-wider text-[#FFE47A] flex items-center justify-between gap-2 pb-2 border-b border-[#D4A437]/20">
              <span className="flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#F6C915]" />
                <span>Session Leaders</span>
              </span>
              <span className="text-[11px] font-mono text-[#C8B2DE]">
                {s.topStandings.length > 0
                  ? `Top ${Math.min(5, s.topStandings.length)}`
                  : 'Waiting for guesses'}
              </span>
            </div>

            {s.topStandings.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center px-4">
                <p className="text-sm sm:text-base font-semibold text-[#C8B2DE]">
                  Be the first to nail a song intro and claim #1 on the Session Board!
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col justify-center gap-2 pt-2 overflow-hidden">
                {/* Top 3 Podium Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {podiumLeaders.map((st, idx) => (
                    <div
                      key={st.uniqueId}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border min-w-0 ${
                        idx === 0
                          ? 'bg-gradient-to-r from-[#F6C915]/22 via-[#2E0A4C]/90 to-[#23063A] border-[#F6C915]/60 shadow-[0_0_18px_rgba(246,201,21,0.16)]'
                          : idx === 1
                            ? 'bg-[#23063A]/85 border-slate-300/35'
                            : 'bg-[#23063A]/85 border-amber-500/35'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-black font-mono flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-[#F6C915] text-[#1D0830]'
                            : idx === 1
                              ? 'bg-slate-200 text-[#1D0830]'
                              : 'bg-amber-600 text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <DecoratedAvatar
                        handle={st.uniqueId}
                        displayName={st.nickname}
                        src={st.avatarUrl}
                        sizeClass="w-8 h-8"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                          {st.nickname}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className="font-black text-[#FFE47A] tabular-nums">
                            {(Number(st.totalPoints) || 0).toLocaleString()} pts
                          </span>
                          {st.currentStreak >= 2 && (
                            <span className="inline-flex items-center text-[10px] font-bold text-[#F6C915]">
                              <Flame className="w-3 h-3" />
                              {st.currentStreak}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* #4 and #5 Row (when present) */}
                {runnerLeaders.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {runnerLeaders.map((st, idx) => {
                      const rank = idx + 4;
                      return (
                        <div
                          key={st.uniqueId}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1B052E]/80 border border-[#D4A437]/20 text-xs sm:text-sm min-w-0"
                        >
                          <span className="w-6 text-center font-black font-mono text-[#C8B2DE] shrink-0">
                            #{rank}
                          </span>
                          <DecoratedAvatar
                            handle={st.uniqueId}
                            displayName={st.nickname}
                            src={st.avatarUrl}
                            sizeClass="w-6 h-6"
                            className="shrink-0"
                          />
                          <span className="font-bold text-white truncate flex-1">
                            {st.nickname}
                          </span>
                          {st.currentStreak >= 2 && (
                            <span className="inline-flex items-center text-[10px] font-bold text-[#F6C915] shrink-0">
                              <Flame className="w-3 h-3" />
                              {st.currentStreak}
                            </span>
                          )}
                          <span className="font-mono font-black text-[#FFE47A] shrink-0 tabular-nums">
                            {(Number(st.totalPoints) || 0).toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Native Missing Piece All-Time Scoreboard Ribbon */}
      <OverlayAllTimeScoreboard gameId="introdrop" variant="inline" />
    </div>
  );
};
