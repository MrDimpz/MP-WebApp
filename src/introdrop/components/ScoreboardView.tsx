import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Trophy,
  Vote,
  XCircle,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { WinTallyBadge } from '@/components/interactive-games/win-tally-badge';
import {
  getInteractiveAllTimeLeaderboard,
  hydrateInteractiveAllTimeFromMysql,
  subscribeInteractiveAllTime,
} from '@/lib/interactive-all-time';
import type { AudioClipState, PlayClipOptions } from '../hooks/useAudioClipEngine';
import type { RoundResult } from '../types/quiz';
import type { TikTokViewerStanding } from '../types/tiktok';
import { ArtworkTile } from './ArtworkTile';

interface ScoreboardViewProps {
  packName: string;
  results: RoundResult[];
  sessionScore: number;
  bestStreak: number;
  tiktokLeaderboard: TikTokViewerStanding[];
  audioState: AudioClipState;
  onPlayClip: (opts: PlayClipOptions) => Promise<void>;
  onPauseAudio: () => void;
  onPlayAgain: () => void;
  onShuffleAndPlay: () => void;
  onOpenAllTime: () => void;
  onResetTikTokBoard: () => void;
  onStartNextRoundVote?: () => void;
  soloOnly?: boolean;
}

export const ScoreboardView: React.FC<ScoreboardViewProps> = ({
  packName,
  results,
  sessionScore,
  bestStreak,
  tiktokLeaderboard,
  audioState,
  onPlayClip,
  onPauseAudio,
  onPlayAgain,
  onShuffleAndPlay,
  onOpenAllTime,
  onResetTikTokBoard,
  onStartNextRoundVote,
  soloOnly = false,
}) => {
  const correctCount = results.filter((r) => r.outcome === 'correct').length;
  const accuracy = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;
  const [overallBoard, setOverallBoard] = useState<
    ReturnType<typeof getInteractiveAllTimeLeaderboard>
  >(() => (soloOnly ? [] : getInteractiveAllTimeLeaderboard('introdrop', 'points')));

  useEffect(() => {
    if (soloOnly) return;
    const refresh = () => setOverallBoard(getInteractiveAllTimeLeaderboard('introdrop', 'points'));
    refresh();
    void hydrateInteractiveAllTimeFromMysql('introdrop').then(refresh).catch(() => {});
    return subscribeInteractiveAllTime(refresh);
  }, [soloOnly]);

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-5 space-y-5">
      {/* Header & KPI Cards */}
      <div className="rounded-3xl bg-gradient-to-br from-[#23063A] via-[#1B052E] to-[#160524] border border-[#D4A437]/40 p-5 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-widest text-[#F6C915]">
              Session Recap
            </span>
            <h2 className="text-2xl font-black text-white">{packName}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAllTime}
              className="px-4 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#F6C915]/45 text-[#FFE47A] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#F6C915]" />
              <span>{soloOnly ? 'Solo Leaderboard' : 'Overall Scoreboard'}</span>
            </button>
            {!soloOnly && onStartNextRoundVote && (
              <button
                type="button"
                onClick={onStartNextRoundVote}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#11031D] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Vote className="w-4 h-4" />
                <span>Vote Next Round</span>
              </button>
            )}
            <button
              type="button"
              onClick={onShuffleAndPlay}
              className="px-4 py-2 rounded-xl bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-[#F6C915]" />
              <span>Shuffle &amp; Play</span>
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Next 10 Songs</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/25">
            <div className="text-[11px] font-semibold text-[#C8B2DE]">Tracks Played</div>
            <div className="text-2xl font-black font-mono text-white mt-0.5">{results.length}</div>
          </div>
          {soloOnly ? (
            <div className="p-3.5 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/25">
              <div className="text-[11px] font-semibold text-[#C8B2DE]">Correct Guesses</div>
              <div className="text-2xl font-black font-mono text-[#FFE47A] mt-0.5">
                {correctCount}
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/25">
              <div className="text-[11px] font-semibold text-[#C8B2DE]">LIVE Guessers</div>
              <div className="text-2xl font-black font-mono text-[#FFE47A] mt-0.5">
                {tiktokLeaderboard.length}
              </div>
            </div>
          )}
          <div className="p-3.5 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/25">
            <div className="text-[11px] font-semibold text-[#C8B2DE]">Solo Score</div>
            <div className="text-2xl font-black font-mono text-[#F6C915] mt-0.5">
              {sessionScore.toLocaleString()}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#11031D]/80 border border-[#D4A437]/25">
            <div className="text-[11px] font-semibold text-[#C8B2DE]">Best Streak / Acc</div>
            <div className="text-2xl font-black font-mono text-emerald-300 mt-0.5">
              {bestStreak} · {accuracy}%
            </div>
          </div>
        </div>
      </div>

      {/* Session Leader (Set of 10 — Resets Each Set) */}
      {!soloOnly && (
        <div className="rounded-3xl bg-[#1B052E]/95 border border-[#F6C915]/35 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#F6C915]" />
                Session Leader (Set of 10)
              </h3>
              <p className="text-[11px] text-[#B89FD4]">
                Resets automatically when starting the next 10 songs · #1 earns +1 Set Win
              </p>
            </div>
            {tiktokLeaderboard.length > 0 && (
              <button
                type="button"
                onClick={onResetTikTokBoard}
                className="text-xs font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
              >
                Reset Session Board
              </button>
            )}
          </div>

          {tiktokLeaderboard.length === 0 ? (
            <p className="text-xs text-[#B89FD4] py-6 text-center">
              No TikTok LIVE scorers recorded in this set of 10 yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tiktokLeaderboard.slice(0, 16).map((p, idx) => (
                <div
                  key={p.uniqueId}
                  className={`flex items-center gap-3 p-3 rounded-2xl border ${
                    idx === 0
                      ? 'bg-gradient-to-r from-[#F6C915]/20 to-[#2B0948] border-[#F6C915]/60'
                      : 'bg-[#23063A]/65 border-[#D4A437]/20'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : idx === 1
                          ? 'bg-slate-200 text-[#1D0830]'
                          : idx === 2
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#160524] text-[#C8B2DE]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <DecoratedAvatar
                    handle={p.uniqueId}
                    displayName={p.nickname}
                    src={p.avatarUrl}
                    sizeClass="w-9 h-9"
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black text-white truncate">{p.nickname}</span>
                      {p.bestStreak >= 2 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#F6C915]">
                          <Flame className="w-3 h-3" />
                          {p.bestStreak}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#C8B2DE] font-mono">
                      {p.correctCount} correct
                      {p.fastestMs != null ? ` · fastest ${(p.fastestMs / 1000).toFixed(2)}s` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <div className="text-base font-black font-mono text-[#FFE47A]">
                      {p.totalPoints.toLocaleString()}
                    </div>
                    {idx === 0 && <WinTallyBadge gameId="introdrop" winnerName={p.nickname} compact />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Overall Scoreboard */}
      {!soloOnly && (
        <div className="rounded-3xl bg-[#1B052E]/95 border border-[#D4A437]/30 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#F6C915]" />
              Overall Scoreboard
            </h3>
            <button
              type="button"
              onClick={onOpenAllTime}
              className="text-xs font-bold text-[#FFE47A] hover:underline cursor-pointer"
            >
              View Full Leaderboard →
            </button>
          </div>

          {overallBoard.length === 0 ? (
            <p className="text-xs text-[#B89FD4] py-6 text-center">
              Overall points and Set Wins accumulate here across all sessions.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {overallBoard.slice(0, 10).map((entry, idx) => (
                <div
                  key={entry.key}
                  className={`flex items-center gap-3 p-3 rounded-2xl border ${
                    idx === 0
                      ? 'bg-gradient-to-r from-[#F6C915]/20 to-[#2B0948] border-[#F6C915]/55'
                      : 'bg-[#23063A]/60 border-[#D4A437]/20'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : idx === 1
                          ? 'bg-slate-200 text-[#1D0830]'
                          : idx === 2
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#160524] text-[#C8B2DE]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <DecoratedAvatar
                    handle={entry.name}
                    displayName={entry.name}
                    src={entry.avatarUrl}
                    sizeClass="w-9 h-9"
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black text-white truncate">{entry.name}</div>
                    <div className="text-[11px] font-mono text-emerald-300 font-bold">
                      {entry.wins} Set Win{entry.wins === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div className="text-base font-black font-mono text-[#FFE47A] shrink-0">
                    {entry.points.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tracklist Recap with 15s Instant Replay */}
      <div className="rounded-3xl bg-[#1B052E]/95 border border-[#D4A437]/30 p-5 space-y-3">
        <h3 className="text-base font-black text-white">Played Tracks Recap</h3>
        {results.length === 0 ? (
          <p className="text-xs text-[#B89FD4] py-6 text-center">
            {soloOnly
              ? 'Play tracks on the Stage to populate your recap list here.'
              : 'Play tracks on the Live Stage to populate your recap list here.'}
          </p>
        ) : (
          <div className="space-y-2">
            {results.map((r, idx) => {
              const replayId = `recap_${r.trackId}_${idx}`;
              const isPlayingThis = audioState.isPlaying && audioState.activeTrackId === replayId;
              return (
                <div
                  key={replayId}
                  className="p-3 rounded-xl bg-[#23063A]/65 border border-[#D4A437]/20 flex items-center gap-3"
                >
                  <span className="w-5 text-xs font-mono font-bold text-[#B89FD4] text-center">
                    {idx + 1}
                  </span>
                  <ArtworkTile src={r.artworkUrl} alt={r.trackTitle} sizeClass="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">{r.trackTitle}</div>
                    <div className="text-xs text-[#FFE47A] truncate">{r.artistName}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.outcome === 'correct' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />+{r.pointsEarned}
                      </span>
                    ) : r.outcome === 'missed' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-xs font-bold">
                        <XCircle className="w-3.5 h-3.5" />
                        Missed
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-[#11031D] text-[#C8B2DE] text-xs font-mono">
                        {r.clipDurationUsed}s clip
                      </span>
                    )}
                    {r.previewUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlayingThis) {
                            onPauseAudio();
                          } else {
                            void onPlayClip({
                              url: r.previewUrl,
                              trackId: replayId,
                              startOffset: r.startOffset,
                              duration: 15,
                            });
                          }
                        }}
                        className="p-2 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] text-[#1D0830] cursor-pointer"
                        title="Replay 15s preview"
                      >
                        {isPlayingThis ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
