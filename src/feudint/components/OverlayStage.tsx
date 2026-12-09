import React from 'react';
import { Clock, Crown, Flame, Trophy } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type { FeudOverlaySnapshot } from '../types/game';
import { FeudBoard } from './FeudBoard';
import { RedXOverlay } from './RedXOverlay';
import { LeaderboardPopupModal } from './LeaderboardPopupModal';
import { FinalWinnerPopup } from './FinalWinnerPopup';
import { FinalScoreboardModal } from './FinalScoreboardModal';
import { FinalTransitionModal } from './FinalTransitionModal';
import { RoundReminderPopup } from './RoundReminderPopup';

interface OverlayStageProps {
  snapshot: FeudOverlaySnapshot;
  isTransparent: boolean;
}

const OverlayMiniAvatar: React.FC<{
  handle?: string;
  label: string;
  avatarUrl?: string;
  sizeClass?: string;
}> = ({ handle, label, avatarUrl, sizeClass = 'w-4 h-4' }) => (
  <DecoratedAvatar
    handle={handle}
    displayName={label}
    src={avatarUrl}
    alt={label}
    className={`${sizeClass} border border-[#F6C915]/55 bg-[#2B0944]`}
    fallbackClassName="bg-[#3D1260] text-[9px] font-black text-[#FFE47A]"
  />
);

export const OverlayStage: React.FC<OverlayStageProps> = ({
  snapshot,
  isTransparent,
}) => {
  const isFinalPhase =
    snapshot.phase === 'FINAL_TRANSITION' ||
    snapshot.phase === 'FINAL_GUESSING' ||
    snapshot.phase === 'FINAL_REVEALING' ||
    snapshot.phase === 'FINAL_WINNER_CELEBRATION' ||
    snapshot.phase === 'GAME_OVER';
  const hideFinalScores = snapshot.phase === 'FINAL_GUESSING';
  const isGuessing =
    snapshot.phase === 'MAIN_GUESSING' || snapshot.phase === 'FINAL_GUESSING';
  const timerPct =
    snapshot.maxTimer > 0
      ? Math.max(0, Math.min(100, (snapshot.timeLeft / snapshot.maxTimer) * 100))
      : 0;
  const isUrgent = isGuessing && snapshot.timeLeft <= 5 && snapshot.timeLeft > 0;

  const isFinalScoreboardActive =
    snapshot.phase === 'GAME_OVER' && !snapshot.leaderboardPopupPage;

  const hasFullModalOpen = Boolean(
    snapshot.leaderboardPopupPage ||
      snapshot.phase === 'GAME_OVER' ||
      snapshot.phase === 'FINAL_TRANSITION' ||
      (snapshot.phase === 'FINAL_WINNER_CELEBRATION' && snapshot.winnerCelebration)
  );

  const overlayFinalists = snapshot.topPlayers.filter((p) => p.isFinalist);
  const overlayRemainingChat = snapshot.topPlayers.filter((p) => !p.isFinalist);

  return (
    <div
      className={`feudint-root relative w-full h-dvh flex justify-center overflow-hidden ${
        isFinalScoreboardActive ? 'items-start pt-2 px-2 pb-2' : 'items-center p-2'
      } ${isTransparent ? 'bg-transparent' : 'feud-stage-dark'}`}
    >
      <div
        className={`relative w-full max-w-[695px] h-full max-h-[744px] rounded-2xl border border-[#F6C915]/45 bg-gradient-to-b from-[#23063B]/95 via-[#170428]/96 to-[#10021C]/98 p-2.5 flex flex-col gap-2 text-white shadow-[0_20px_50px_rgba(0,0,0,0.75)] overflow-hidden ${
          hasFullModalOpen ? 'min-h-[600px]' : ''
        }`}
      >
        {/* Top Broadcast Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2">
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
        <div className="shrink-0 rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 px-3 py-1.5 space-y-1">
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

          <h2 className="font-feud-display text-base sm:text-lg font-bold uppercase tracking-wide text-white leading-tight text-balance">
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
        <div className="shrink-0">
          <FeudBoard
            tiles={snapshot.tiles}
            isFinalRound={isFinalPhase}
            hideFinalScores={hideFinalScores}
            strikesCount={snapshot.strikesCount}
            finalistsRoundScore={snapshot.finalistsRoundScore}
            chatRoundScore={snapshot.chatRoundScore}
            compact
          />
        </div>

        {/* Full-Width & Full-Height Live Session Leaderboard (Top 10) */}
        <div className="flex-1 min-h-0 flex flex-col rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 p-2.5 gap-1.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#FFE47A] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Session Leaderboard</span>
            </span>
            <span className="text-[10px] text-[#C8B2DE] font-mono">
              {snapshot.topPlayers.length > 0
                ? `TOP ${Math.min(10, snapshot.topPlayers.length)} · TARGET ${snapshot.threshold} PTS`
                : `TARGET ${snapshot.threshold} PTS`}
            </span>
          </div>

          {snapshot.topPlayers.length === 0 ? (
            <div className="flex-1 min-h-0 flex items-center justify-center rounded-lg border border-white/5 bg-[#1B052D]/60">
              <p className="text-sm font-semibold text-[#B39AC9]">
                Waiting for chat guesses…
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-5 grid-flow-col gap-x-2.5 gap-y-1.5">
              {Array.from({ length: 10 }, (_, idx) => {
                const p = snapshot.topPlayers[idx];
                if (!p) {
                  return (
                    <div
                      key={`empty-rank-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 rounded-lg bg-[#1A052C]/45 border border-white/5 text-xs text-[#6E4D8E]"
                    >
                      <span className="font-black text-[11px] w-6 shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="flex-1 text-[11px] opacity-40">—</span>
                    </div>
                  );
                }
                const isTopThree = idx < 3;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 px-2.5 rounded-lg border min-w-0 ${
                      idx === 0
                        ? 'bg-[#360E57]/90 border-[#F6C915]/60 shadow-[inset_0_0_12px_rgba(246,201,21,0.12)]'
                        : isTopThree
                        ? 'bg-[#260840]/85 border-[#F6C915]/30'
                        : 'bg-[#1D0632]/80 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-black text-xs w-6 shrink-0 tabular-nums ${
                          idx === 0
                            ? 'text-[#F6C915]'
                            : idx === 1
                            ? 'text-slate-200'
                            : idx === 2
                            ? 'text-amber-400'
                            : 'text-[#B39AC9]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <OverlayMiniAvatar
                        handle={p.username || p.name}
                        label={p.name}
                        avatarUrl={p.avatarUrl}
                        sizeClass="w-5 h-5"
                      />
                      <span className="truncate text-xs font-bold text-white">
                        {p.name}
                      </span>
                    </div>
                    <span className="font-feud-mono text-xs font-extrabold text-emerald-300 tabular-nums shrink-0">
                      {p.score}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* All-Time Hall of Fame Leaderboard Strip (compact single-row bar) */}
        {snapshot.hofTop10.length > 0 && (
          <div className="shrink-0 rounded-xl bg-[#140322]/90 border border-[#F6C915]/25 px-2.5 py-1.5 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FFE47A] shrink-0">
              <Crown className="w-3 h-3 text-[#F6C915]" />
              <span>HOF</span>
            </span>
            <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-0">
              {snapshot.hofTop10.slice(0, 3).map((entry, idx) => (
                <div
                  key={`${entry.key || entry.name}_${idx}`}
                  className="flex items-center justify-between gap-1 px-2 py-0.5 rounded-lg bg-[#24073D]/85 border border-[#F6C915]/25 min-w-0"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[10px] font-black text-[#F6C915] shrink-0">
                      #{idx + 1}
                    </span>
                    <OverlayMiniAvatar
                      handle={entry.key || entry.name}
                      label={entry.name}
                      avatarUrl={entry.avatarUrl}
                    />
                    <span className="text-[10px] font-bold text-white truncate">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-feud-mono text-[10px] font-extrabold text-emerald-300 shrink-0 tabular-nums">
                    {entry.wins}W
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dramatic Red X Overlay */}
        <RedXOverlay count={snapshot.redXOverlay} contained />

        {/* 3-Second Pre-Round Reminder Popup */}
        <RoundReminderPopup
          secondsLeft={snapshot.roundReminderCountdown ?? null}
          roundNumber={snapshot.roundNumber}
          contained
        />

        {/* Synced Top 10 Finale Qualification Roster */}
        {snapshot.phase === 'FINAL_TRANSITION' && !snapshot.leaderboardPopupPage && (
          <FinalTransitionModal
            finalists={overlayFinalists}
            remainingChat={overlayRemainingChat}
            threshold={snapshot.threshold}
            finalTimer={snapshot.maxTimer}
            autoAdvanceCountdown={snapshot.autoAdvanceCountdown ?? null}
            compact
            readOnly
          />
        )}

        {/* Synced 8-Second Grand Champion Celebration Popup */}
        {snapshot.phase === 'FINAL_WINNER_CELEBRATION' && snapshot.winnerCelebration && (
          <FinalWinnerPopup
            data={snapshot.winnerCelebration}
            compact
            readOnly
          />
        )}

        {/* Synced Final Scoreboard & Finalist Leaderboard (GAME_OVER) */}
        {snapshot.phase === 'GAME_OVER' && !snapshot.leaderboardPopupPage && (
          <FinalScoreboardModal
            players={snapshot.topPlayers}
            finalistsRoundScore={snapshot.finalistsRoundScore}
            chatRoundScore={snapshot.chatRoundScore}
            autoAdvanceCountdown={snapshot.autoAdvanceCountdown ?? null}
            compact
            readOnly
          />
        )}

        {/* Synced Top 10 Session / All-Time Leaderboard Pop-Up (stacks above all modals) */}
        <LeaderboardPopupModal
          page={snapshot.leaderboardPopupPage}
          sessionPlayers={snapshot.topPlayers}
          allTimePlayers={snapshot.hofTop10}
          roundScoreboardTitle={snapshot.roundScoreboardTitle}
          autoAdvanceNote={snapshot.autoAdvanceNote ?? null}
          compact
          readOnly
        />
      </div>
    </div>
  );
};
