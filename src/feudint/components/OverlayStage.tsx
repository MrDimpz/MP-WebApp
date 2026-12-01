import React from 'react';
import { Clock, Crown, Flame, MessageSquare, Trophy } from 'lucide-react';
import type { FeudOverlaySnapshot } from '../types/game';
import { FeudBoard } from './FeudBoard';
import { RedXOverlay } from './RedXOverlay';
import { LeaderboardPopupModal } from './LeaderboardPopupModal';

interface OverlayStageProps {
  snapshot: FeudOverlaySnapshot;
  isTransparent: boolean;
}

export const OverlayStage: React.FC<OverlayStageProps> = ({
  snapshot,
  isTransparent,
}) => {
  const isFinalPhase =
    snapshot.phase === 'FINAL_GUESSING' ||
    snapshot.phase === 'FINAL_REVEALING' ||
    snapshot.phase === 'GAME_OVER';
  const isGuessing =
    snapshot.phase === 'MAIN_GUESSING' || snapshot.phase === 'FINAL_GUESSING';
  const timerPct =
    snapshot.maxTimer > 0
      ? Math.max(0, Math.min(100, (snapshot.timeLeft / snapshot.maxTimer) * 100))
      : 0;
  const isUrgent = isGuessing && snapshot.timeLeft <= 5 && snapshot.timeLeft > 0;

  return (
    <div
      className={`feudint-root relative w-full min-h-screen flex items-center justify-center p-2.5 ${
        isTransparent ? 'bg-transparent' : 'feud-stage-dark'
      }`}
    >
      <div className="relative w-full max-w-[540px] rounded-2xl border border-[#F6C915]/45 bg-gradient-to-b from-[#23063B]/95 via-[#170428]/96 to-[#10021C]/98 p-3.5 flex flex-col gap-3 text-white shadow-[0_20px_50px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Top Broadcast Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/50 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="font-feud-display text-base font-bold uppercase tracking-wider text-white truncate">
                FEUD <span className="text-[#F6C915]">LIVE</span>
              </div>
              <div className="text-[10px] font-semibold text-[#C8B2DE] truncate">
                {snapshot.isLiveConnected && snapshot.liveHandle
                  ? `@${snapshot.liveHandle} · Target ${snapshot.threshold} pts`
                  : `The Missing Piece · Target ${snapshot.threshold} pts`}
              </div>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-feud-mono text-sm font-bold tabular-nums shrink-0 ${
              isUrgent
                ? 'bg-red-950/80 border-red-400 text-red-200 animate-pulse'
                : isGuessing
                ? 'bg-[#2B0944] border-[#F6C915]/60 text-[#FFE47A]'
                : 'bg-[#1D0630] border-white/15 text-[#C8B2DE]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{String(snapshot.timeLeft).padStart(2, '0')}s</span>
          </div>
        </div>

        {/* Survey Prompt Banner */}
        <div className="rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 px-3.5 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#FFE47A]">
            <span className="inline-flex items-center gap-1.5 truncate">
              {isFinalPhase ? (
                <Flame className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              ) : (
                <Crown className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              )}
              <span className="truncate">
                {isFinalPhase
                  ? 'Top 10 Final Round'
                  : `Round ${snapshot.roundNumber} · Try ${snapshot.tryNumber} of 3`}
              </span>
            </span>
            <span className="text-[#C8B2DE] shrink-0">{snapshot.category}</span>
          </div>

          <h2 className="font-feud-display text-lg sm:text-xl font-bold uppercase tracking-wide text-white leading-snug text-balance">
            {snapshot.prompt || 'Type your survey guess in TikTok chat!'}
          </h2>

          <div className="w-full h-1.5 rounded-full bg-black/55 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-linear ${
                isUrgent
                  ? 'bg-red-500'
                  : isFinalPhase
                  ? 'bg-gradient-to-r from-emerald-400 to-[#F6C915]'
                  : 'bg-gradient-to-r from-[#D4A437] to-[#FFE47A]'
              }`}
              style={{ width: isGuessing ? `${timerPct}%` : '0%' }}
            />
          </div>
        </div>

        {/* Centerpiece Feud Board */}
        <FeudBoard
          tiles={snapshot.tiles}
          isFinalRound={isFinalPhase}
          strikesCount={snapshot.strikesCount}
          finalistsRoundScore={snapshot.finalistsRoundScore}
          chatRoundScore={snapshot.chatRoundScore}
          compact
        />

        {/* Status Note */}
        {snapshot.roundBannerNote && (
          <div className="rounded-xl bg-[#260740]/90 border border-[#F6C915]/30 px-3 py-1.5 text-xs font-semibold text-[#FFE47A] text-center">
            {snapshot.roundBannerNote}
          </div>
        )}

        {/* Compact Top 3 Leaders + Latest Guesses */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#140322]/90 border border-white/12 p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFE47A]">
              <Trophy className="w-3 h-3 text-[#F6C915]" />
              <span>Top Leaders</span>
            </div>
            {snapshot.topPlayers.length === 0 ? (
              <p className="text-[11px] text-[#B39AC9]">Waiting for chat guesses…</p>
            ) : (
              <div className="space-y-1">
                {snapshot.topPlayers.slice(0, 3).map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-1.5 text-[11px]"
                  >
                    <span className="truncate font-semibold text-white">
                      <span className="text-[#F6C915] font-black mr-1">#{idx + 1}</span>
                      {p.name}
                    </span>
                    <span className="font-feud-mono font-bold text-emerald-300 tabular-nums shrink-0">
                      {p.score}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#140322]/90 border border-white/12 p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
              <MessageSquare className="w-3 h-3" />
              <span>Live Chat</span>
            </div>
            {snapshot.recentSubmissions.length === 0 ? (
              <p className="text-[11px] text-[#B39AC9]">Type your answer in chat!</p>
            ) : (
              <div className="space-y-1">
                {snapshot.recentSubmissions.slice(-3).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-1 text-[11px]"
                  >
                    <span className="truncate text-[#E5D8F5]">
                      <strong className="text-[#FFE47A]">{s.playerName}:</strong> {s.guess}
                    </span>
                    {s.status === 'hit' && s.pointsAwarded ? (
                      <span className="font-feud-mono font-bold text-emerald-300 shrink-0 tabular-nums">
                        +{s.pointsAwarded}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Dramatic Red X Overlay */}
        <RedXOverlay count={snapshot.redXOverlay} contained />

        {/* Synced Top 10 Session / All-Time Leaderboard Pop-Up */}
        <LeaderboardPopupModal
          page={snapshot.leaderboardPopupPage}
          sessionPlayers={snapshot.topPlayers}
          allTimePlayers={snapshot.hofTop10}
          compact
          readOnly
        />
      </div>
    </div>
  );
};
