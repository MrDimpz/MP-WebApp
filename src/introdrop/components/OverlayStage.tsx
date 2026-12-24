import React, { useEffect, useState } from 'react';
import {
  Crown,
  Disc3,
  Flame,
  Headphones,
  Music2,
  Radio,
  Repeat,
  Sparkles,
  Timer,
  Trophy,
  Vote,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { WinTallyBadge } from '@/components/interactive-games/win-tally-badge';
import { OverlayAllTimeScoreboard } from '@/components/interactive-games/overlay-all-time-scoreboard';
import {
  getInteractiveAllTimeLeaderboard,
  hydrateInteractiveAllTimeFromMysql,
  subscribeInteractiveAllTime,
} from '@/lib/interactive-all-time';
import type { OverlayConfig } from '@/lib/live-overlay';
import type { IntroDropOverlaySnapshot, IntroDropOverlayStanding } from '../types/quiz';
import { VinylDisc } from './VinylDisc';
import { AudioWaveform } from './AudioWaveform';

interface OverlayStageProps {
  snapshot: IntroDropOverlaySnapshot | null;
  overlayConfig: OverlayConfig;
}

const FINALE_SLIDE_MS = 6000;
const LAG_WINDOW_SECONDS = 4;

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
    heardleMode: false,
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
    firstCorrectDelayLeft: null,
    autoModeEnabled: false,
    autoAdvanceLeft: null,
    roundIsOpen: false,
    roundWinners: [],
    totalCorrectCount: 0,
    topStandings: [],
    recentChat: [],
    tiktokStatus: 'disconnected',
    channelUsername: '',
    hostScore: 0,
    hostStreak: 0,
    nextRoundVote: null,
    setFinale: null,
  };

  const [finaleSlide, setFinaleSlide] = useState<'session' | 'overall'>('session');
  const [localOverall, setLocalOverall] = useState<IntroDropOverlayStanding[]>(() =>
    getInteractiveAllTimeLeaderboard('introdrop', 'points')
      .slice(0, 10)
      .map((entry) => ({
        uniqueId: entry.key,
        nickname: entry.name,
        avatarUrl: entry.avatarUrl,
        totalPoints: entry.points,
        correctCount: entry.wins,
        currentStreak: 0,
        wins: entry.wins,
      }))
  );

  // Keep overall scoreboard hydrated even on remote OBS Browser Sources
  useEffect(() => {
    const refresh = () => {
      setLocalOverall(
        getInteractiveAllTimeLeaderboard('introdrop', 'points')
          .slice(0, 10)
          .map((entry) => ({
            uniqueId: entry.key,
            nickname: entry.name,
            avatarUrl: entry.avatarUrl,
            totalPoints: entry.points,
            correctCount: entry.wins,
            currentStreak: 0,
            wins: entry.wins,
          }))
      );
    };
    refresh();
    void hydrateInteractiveAllTimeFromMysql('introdrop').then(refresh).catch(() => {});
    return subscribeInteractiveAllTime(refresh);
  }, []);

  // Alternate between Session Winner and Overall Scoreboard at the end of each Set of 10
  const isFinaleActive = Boolean(s.setFinale?.isActive && !s.nextRoundVote?.isOpen);
  useEffect(() => {
    if (!isFinaleActive) {
      setFinaleSlide('session');
      return;
    }
    setFinaleSlide('session');
    const id = window.setInterval(() => {
      setFinaleSlide((prev) => (prev === 'session' ? 'overall' : 'session'));
    }, FINALE_SLIDE_MS);
    return () => window.clearInterval(id);
  }, [isFinaleActive]);

  const timerPct =
    s.liveGuessSeconds > 0 && s.liveGuessLeft !== null
      ? Math.max(0, Math.min(100, (s.liveGuessLeft / s.liveGuessSeconds) * 100))
      : 0;

  const lagActive =
    !s.isRevealed && s.firstCorrectDelayLeft !== null && s.firstCorrectDelayLeft !== undefined;
  const lagPct = lagActive
    ? Math.max(0, Math.min(100, ((s.firstCorrectDelayLeft ?? 0) / LAG_WINDOW_SECONDS) * 100))
    : 0;

  const songWinner = s.roundWinners[0] ?? null;
  const totalScored = Math.max(s.totalCorrectCount ?? 0, s.roundWinners.length);
  const podiumLeaders = s.topStandings.slice(0, 3);
  const runnerLeaders = s.topStandings.slice(3, 5);

  const finaleOverallStandings =
    s.setFinale && s.setFinale.overallStandings.length > 0
      ? s.setFinale.overallStandings
      : localOverall;

  return (
    <div
      className={`h-dvh w-full flex flex-col p-1.5 sm:p-2 gap-1.5 sm:gap-2 overflow-hidden select-none ${
        isTransparent
          ? 'bg-transparent'
          : 'bg-gradient-to-b from-[#071D14] via-[#0B2B1C] to-[#05140D]'
      }`}
    >
      {/* Full-Viewport Main Broadcast Card */}
      <div
        className={`relative flex-1 min-h-0 w-full flex flex-col rounded-2xl sm:rounded-3xl border-2 border-[#D4A437]/55 overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.65)] ${
          isTransparent
            ? 'bg-[#071A12]/94 backdrop-blur-md'
            : 'bg-gradient-to-b from-[#0E3121] via-[#092217] to-[#061710]'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 z-20 h-[3px] bg-gradient-to-r from-[#B91C1C] via-[#F6C915] to-[#15803D]"
        />
        {/* Branded Top Bar */}
        {showHeader && (
          <div className="shrink-0 px-4 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-[#0F3524] via-[#7F1D1D]/85 to-[#0F3524] border-b border-[#D4A437]/40 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-[0_0_8px_rgba(246,201,21,0.45)]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base sm:text-lg font-black uppercase tracking-wider text-[#FFE47A]">
                    INTRODROP LIVE ❄
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F6C915]/20 border border-[#F6C915]/45 text-[11px] sm:text-xs font-black text-[#FFE47A] font-mono">
                    {s.trackNumber}/{s.totalTracks || 10}
                  </span>
                  {s.heardleMode && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-emerald-200">
                      <Sparkles className="w-3 h-3" />
                      Heardle
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-semibold text-[#CBE3D4] truncate">
                  {s.packName || 'Music Intro Quiz'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {s.autoModeEnabled &&
                s.isRevealed &&
                s.autoAdvanceLeft !== null &&
                s.autoAdvanceLeft !== undefined &&
                !isFinaleActive &&
                !s.nextRoundVote?.isOpen && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-black font-mono text-emerald-200">
                    <Repeat className="w-3.5 h-3.5" />
                    NEXT {s.autoAdvanceLeft}s
                  </span>
                )}
              <span className="px-2.5 sm:px-3 py-1 rounded-lg bg-[#071A12]/88 border border-[#D4A437]/40 text-xs sm:text-sm font-black font-mono text-[#F6C915]">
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

        {/* SET OF 10 FINALE TAKEOVER: Alternates Session Winner <-> Overall Scoreboard */}
        {isFinaleActive && s.setFinale ? (
          <div className="flex-1 min-h-0 flex flex-col gap-3 p-3.5 sm:p-5 overflow-hidden">
            {/* Finale Header & Slide Indicator */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#D4A437]/30">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#F6C915] text-[#1D0830] flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(246,201,21,0.4)]">
                  {finaleSlide === 'session' ? (
                    <Crown className="w-5 h-5" />
                  ) : (
                    <Trophy className="w-5 h-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-lg sm:text-2xl font-black uppercase tracking-wide text-[#FFE47A] leading-tight">
                    {finaleSlide === 'session'
                      ? `Set of ${s.setFinale.tracksPlayed} Final — Session Winner`
                      : 'Overall Scoreboard'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-[#D6CBE2] truncate">
                    {s.setFinale.packName} · 1 Win awarded per set of 10
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center rounded-xl bg-[#11031D] border border-[#D4A437]/35 p-1 text-[11px] font-black uppercase tracking-wider">
                  <span
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      finaleSlide === 'session'
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : 'text-[#B89FD4]'
                    }`}
                  >
                    Session Winner
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      finaleSlide === 'overall'
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : 'text-[#B89FD4]'
                    }`}
                  >
                    Overall
                  </span>
                </div>

                {s.setFinale.pausedForFullClip ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-[#F6C915]/55 text-xs font-black text-[#FFE47A]">
                    <Headphones className="w-4 h-4" />
                    Full Clip
                  </span>
                ) : s.setFinale.secondsLeft !== null ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-mono text-sm font-black">
                    <Timer className="w-4 h-4" />
                    {s.setFinale.secondsLeft}s
                  </span>
                ) : null}
              </div>
            </div>

            {finaleSlide === 'session' ? (
              <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
                {/* Champion Spotlight */}
                {s.setFinale.sessionWinner ? (
                  <div className="shrink-0 rounded-2xl bg-gradient-to-r from-[#F6C915]/28 via-[#3A0E61] to-[#23063A] border-2 border-[#F6C915]/75 p-4 sm:p-5 flex items-center gap-4 shadow-[0_12px_36px_rgba(246,201,21,0.18)]">
                    <div className="relative shrink-0">
                      <DecoratedAvatar
                        handle={s.setFinale.sessionWinner.uniqueId}
                        displayName={s.setFinale.sessionWinner.nickname}
                        src={s.setFinale.sessionWinner.avatarUrl}
                        sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                      />
                      <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#F6C915] text-[#1D0830] flex items-center justify-center shadow-lg">
                        <Crown className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-[11px] font-black uppercase tracking-widest text-emerald-200 mb-1">
                        Set of 10 Champion · +1 Win
                      </div>
                      <div className="text-2xl sm:text-3xl font-black text-white truncate">
                        {s.setFinale.sessionWinner.nickname}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-sm sm:text-base font-mono font-black text-[#FFE47A]">
                        <span>
                          {(Number(s.setFinale.sessionWinner.totalPoints) || 0).toLocaleString()} pts
                        </span>
                        <span className="text-[#D6CBE2]">
                          {s.setFinale.sessionWinner.correctCount}/{s.setFinale.tracksPlayed} right
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <WinTallyBadge
                        gameId="introdrop"
                        winnerName={s.setFinale.sessionWinner.nickname}
                        wins={s.setFinale.sessionWinner.wins}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="shrink-0 rounded-2xl bg-[#11031D]/85 border border-[#D4A437]/30 p-6 text-center text-base font-bold text-[#C8B2DE]">
                    No players scored during this set of 10 tracks.
                  </div>
                )}

                {/* Rest of Set Standings (#2 - #8) */}
                <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start overflow-hidden">
                  {s.setFinale.sessionStandings.slice(1, 9).map((st, idx) => (
                    <div
                      key={st.uniqueId}
                      className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#11031D]/85 border border-[#D4A437]/30 min-w-0"
                    >
                      <span
                        className={`w-7 h-7 rounded-full text-xs font-black font-mono flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-slate-200 text-[#1D0830]'
                            : idx === 1
                              ? 'bg-amber-600 text-white'
                              : 'bg-[#23063A] text-[#C8B2DE]'
                        }`}
                      >
                        #{idx + 2}
                      </span>
                      <DecoratedAvatar
                        handle={st.uniqueId}
                        displayName={st.nickname}
                        src={st.avatarUrl}
                        sizeClass="w-9 h-9"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm sm:text-base font-extrabold text-white truncate">
                          {st.nickname}
                        </div>
                        <div className="text-[11px] font-mono text-[#C8B2DE]">
                          {st.correctCount} right
                        </div>
                      </div>
                      <span className="font-mono text-base sm:text-lg font-black text-[#FFE47A] shrink-0 tabular-nums">
                        {(Number(st.totalPoints) || 0).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Overall Scoreboard Slide */
              <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
                {finaleOverallStandings.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-[#11031D]/85 border border-[#D4A437]/30 text-base font-bold text-[#C8B2DE]">
                    Overall standings will populate as players score!
                  </div>
                ) : (
                  <>
                    {/* #1 Overall Leader */}
                    <div className="shrink-0 rounded-2xl bg-gradient-to-r from-[#F6C915]/25 via-[#2B0948] to-[#1B052E] border-2 border-[#F6C915]/70 p-4 sm:p-5 flex items-center gap-4">
                      <span className="w-10 h-10 rounded-full bg-[#F6C915] text-[#1D0830] text-lg font-black font-mono flex items-center justify-center shrink-0 shadow">
                        #1
                      </span>
                      <DecoratedAvatar
                        handle={finaleOverallStandings[0].uniqueId}
                        displayName={finaleOverallStandings[0].nickname}
                        src={finaleOverallStandings[0].avatarUrl}
                        sizeClass="w-16 h-16"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-black uppercase tracking-widest text-[#F6C915]">
                          Overall #1 Leader
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-white truncate">
                          {finaleOverallStandings[0].nickname}
                        </div>
                        <div className="text-sm sm:text-base font-mono font-bold text-emerald-300 mt-0.5">
                          {finaleOverallStandings[0].wins ?? 0} Set Win
                          {(finaleOverallStandings[0].wins ?? 0) === 1 ? '' : 's'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl sm:text-3xl font-black font-mono text-[#FFE47A] tabular-nums">
                          {(Number(finaleOverallStandings[0].totalPoints) || 0).toLocaleString()}
                        </div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#C8B2DE]">
                          Total Pts
                        </div>
                      </div>
                    </div>

                    {/* #2 - #9 Overall Standings */}
                    <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start overflow-hidden">
                      {finaleOverallStandings.slice(1, 9).map((st, idx) => (
                        <div
                          key={st.uniqueId}
                          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#11031D]/85 border border-[#D4A437]/25 min-w-0"
                        >
                          <span
                            className={`w-7 h-7 rounded-full text-xs font-black font-mono flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? 'bg-slate-200 text-[#1D0830]'
                                : idx === 1
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-[#23063A] text-[#C8B2DE]'
                            }`}
                          >
                            #{idx + 2}
                          </span>
                          <DecoratedAvatar
                            handle={st.uniqueId}
                            displayName={st.nickname}
                            src={st.avatarUrl}
                            sizeClass="w-8 h-8"
                            className="shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm sm:text-base font-extrabold text-white truncate">
                              {st.nickname}
                            </div>
                            <div className="text-[11px] font-mono text-emerald-300 font-bold">
                              {st.wins ?? 0}W
                            </div>
                          </div>
                          <span className="font-mono text-base sm:text-lg font-black text-[#FFE47A] shrink-0 tabular-nums">
                            {(Number(st.totalPoints) || 0).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          /* NORMAL LIVE GAMEPLAY: Top 2/3 Stage & Song Winner (or Next-Round Vote) + Bottom 1/3 Session Leaders */
          <div className="flex-1 min-h-0 flex flex-col gap-3 sm:gap-3.5 p-3 sm:p-4 overflow-hidden">
            {/* TOP TWO-THIRDS: Next-Round Vote OR Core Stage + Single Song Winner */}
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
                            Type 1–{s.nextRoundVote.options.length} in chat ·{' '}
                            {s.nextRoundVote.totalVotes} vote
                            {s.nextRoundVote.totalVotes === 1 ? '' : 's'}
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
                      ) : lagActive ? (
                        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#F6C915]/25 via-[#2B0948] to-[#11031D] border-2 border-[#F6C915]/75 space-y-2.5 sm:space-y-3 shadow-[0_10px_28px_rgba(246,201,21,0.25)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-black uppercase tracking-widest text-[#FFE47A] flex items-center gap-1.5">
                              <Crown className="w-4 h-4 text-[#F6C915]" />
                              Song Winner Found!
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F6C915] text-[#1D0830] font-mono text-sm sm:text-base font-black animate-pulse">
                              <Timer className="w-4 h-4" />
                              {s.firstCorrectDelayLeft}s
                            </span>
                          </div>
                          <p className="text-base sm:text-xl font-black text-white leading-snug tracking-tight">
                            4-SECOND LAG WINDOW — HURRY &amp; GET YOUR GUESS IN!
                          </p>
                          <div className="h-3 w-full rounded-full bg-[#23063A] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#F6C915] via-amber-400 to-emerald-400 transition-all duration-300"
                              style={{ width: `${lagPct}%` }}
                            />
                          </div>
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

                  {/* 1. SONG WINNER (Single spotlight in Heardle mode; top scorers in Standard mode) */}
                  {songWinner && (
                    s.heardleMode ? (
                      <div className="shrink-0 rounded-2xl bg-[#11031D]/88 border border-[#F6C915]/55 p-2.5 sm:p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F6C915] text-[#1D0830] text-xs font-black uppercase tracking-wider flex items-center gap-1 shrink-0 shadow">
                            <Crown className="w-3.5 h-3.5" />
                            Song Winner
                          </span>
                          <DecoratedAvatar
                            handle={songWinner.uniqueId}
                            displayName={songWinner.nickname}
                            src={songWinner.avatarUrl}
                            sizeClass="w-9 h-9"
                            className="shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-black text-white truncate">
                              {songWinner.nickname}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-mono text-[#FFE47A]">
                              <span className="font-black">+{songWinner.totalPointsAwarded} pts</span>
                              <span className="text-[#C8B2DE]">
                                {((Number(songWinner.elapsedMs) || 0) / 1000).toFixed(1)}s
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-mono text-xs font-black">
                            {totalScored === 1
                              ? '1 player scored'
                              : `${totalScored} players scored`}
                          </span>
                          <WinTallyBadge
                            gameId="introdrop"
                            winnerName={songWinner.nickname}
                            wins={songWinner.winTally}
                            compact
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="shrink-0 rounded-2xl bg-[#11031D]/85 border border-[#F6C915]/45 p-2.5 sm:p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-[#FFE47A]">
                          <span className="flex items-center gap-1.5">
                            <Crown className="w-4 h-4 text-[#F6C915]" />
                            Song Winner &amp; Fastest Scorers
                          </span>
                          <span className="text-emerald-300 font-mono text-[11px]">
                            {totalScored === 1
                              ? '1 player scored'
                              : `${totalScored} players scored`}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {s.roundWinners.slice(0, 3).map((w) => (
                            <div
                              key={`${w.uniqueId}_${w.rank}`}
                              className={`flex items-center gap-2.5 p-2 rounded-xl border ${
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
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </>
              )}
            </div>

            {/* 2. BOTTOM THIRD: SESSION LEADERS (SET OF 10 — RESETS AFTER EACH SET) */}
            <div className="flex-[1] min-h-0 flex flex-col rounded-2xl bg-[#11031D]/82 border border-[#D4A437]/30 p-3 sm:p-3.5 overflow-hidden">
              <div className="shrink-0 text-xs font-black uppercase tracking-wider text-[#FFE47A] flex items-center justify-between gap-2 pb-2 border-b border-[#D4A437]/20">
                <span className="flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#F6C915]" />
                  <span>Session Leaders · Set of {s.totalTracks || 10}</span>
                </span>
                <span className="text-[11px] font-mono text-[#C8B2DE]">
                  {s.topStandings.length > 0
                    ? `Resets after set · Top ${Math.min(5, s.topStandings.length)}`
                    : 'Resets after each set of 10'}
                </span>
              </div>

              {s.topStandings.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center px-4">
                  <p className="text-sm sm:text-base font-semibold text-[#C8B2DE]">
                    Guess tracks in chat to lead this set of 10 and win the Set Trophy!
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
        )}
      </div>

      {/* 3. OVERALL SCOREBOARD RIBBON */}
      <OverlayAllTimeScoreboard gameId="introdrop" variant="inline" />
    </div>
  );
};
