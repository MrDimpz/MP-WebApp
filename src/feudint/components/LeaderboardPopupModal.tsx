import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Crown, Flame, Trophy, X } from 'lucide-react';
import type { FeudHofEntry, FeudLeaderboardPopupPage } from '../types/game';

export interface FeudPopupSessionPlayer {
  id: string;
  username?: string;
  name: string;
  avatarUrl?: string;
  score: number;
  lastRoundDelta: number;
  isFinalist: boolean;
  finalRoundScore: number;
}

interface LeaderboardPopupModalProps {
  page: FeudLeaderboardPopupPage | null;
  sessionPlayers: FeudPopupSessionPlayer[];
  allTimePlayers: FeudHofEntry[];
  roundScoreboardTitle?: string | null;
  primaryActionLabel?: string | null;
  primaryActionIsFinale?: boolean;
  compact?: boolean;
  readOnly?: boolean;
  onPrimaryAction?: () => void;
  onChangePage?: (page: FeudLeaderboardPopupPage) => void;
  onClose?: () => void;
}

const PlayerAvatar: React.FC<{
  handle?: string;
  label: string;
  avatarUrl?: string;
  rank: number;
  compact?: boolean;
}> = ({ handle, label, avatarUrl, rank, compact = false }) => {
  const cleanHandle = (handle || '').trim().replace(/^@+/, '').toLowerCase();
  const proxyUrl = cleanHandle
    ? `/api/tiktok/avatar/${encodeURIComponent(cleanHandle)}`
    : '';
  const initialSrc = avatarUrl || proxyUrl;
  const [src, setSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(!initialSrc);

  useEffect(() => {
    const next = avatarUrl || proxyUrl;
    setSrc(next);
    setFailed(!next);
  }, [avatarUrl, proxyUrl]);

  const handleError = () => {
    if (proxyUrl && src !== proxyUrl) {
      setSrc(proxyUrl);
      return;
    }
    setFailed(true);
  };

  const sizeClass = compact ? 'w-7 h-7' : 'w-8 h-8';
  const borderClass =
    rank === 1
      ? 'border-2 border-[#F6C915]'
      : rank === 2
      ? 'border-2 border-slate-300'
      : rank === 3
      ? 'border-2 border-amber-500'
      : 'border border-[#F6C915]/40';

  if (!failed && src) {
    return (
      <img
        src={src}
        alt={label}
        referrerPolicy="no-referrer"
        onError={handleError}
        className={`${sizeClass} rounded-full object-cover ${borderClass} bg-[#2B0944] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#6D28D9] to-[#3B0764] ${borderClass} flex items-center justify-center font-feud-display text-xs font-extrabold text-[#FFE47A] shrink-0`}
    >
      {(label || '?').slice(0, 1).toUpperCase()}
    </div>
  );
};

const RankBadge: React.FC<{ rank: number; compact?: boolean }> = ({
  rank,
  compact = false,
}) => {
  const base = compact ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs';
  if (rank === 1) {
    return (
      <span
        className={`${base} rounded-lg bg-gradient-to-b from-[#FFE47A] to-[#D4A437] text-[#1D0830] font-black flex items-center justify-center shadow shrink-0`}
      >
        <Crown className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        className={`${base} rounded-lg bg-gradient-to-b from-slate-200 to-slate-400 text-[#1D0830] font-black flex items-center justify-center shadow shrink-0`}
      >
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        className={`${base} rounded-lg bg-gradient-to-b from-amber-400 to-amber-600 text-[#1D0830] font-black flex items-center justify-center shadow shrink-0`}
      >
        #3
      </span>
    );
  }
  return (
    <span
      className={`${base} rounded-lg bg-[#340A54] border border-[#F6C915]/30 text-[#FFE47A] font-black flex items-center justify-center shrink-0 tabular-nums`}
    >
      #{rank}
    </span>
  );
};

export const LeaderboardPopupModal: React.FC<LeaderboardPopupModalProps> = ({
  page,
  sessionPlayers,
  allTimePlayers,
  roundScoreboardTitle = null,
  primaryActionLabel = null,
  primaryActionIsFinale = false,
  compact = false,
  readOnly = false,
  onPrimaryAction,
  onChangePage,
  onClose,
}) => {
  useEffect(() => {
    if (!page || readOnly || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, readOnly, onClose]);

  if (!page) return null;

  const isSession = page === 'session';
  const top10Session = sessionPlayers.slice(0, 10);
  const top10AllTime = allTimePlayers.slice(0, 10);

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#12031E]/80 backdrop-blur-xs rounded-2xl"
      role="dialog"
      aria-modal="true"
      aria-label={isSession ? 'Top 10 Session Leaderboard' : 'Top 10 All-Time Champions'}
      onClick={!readOnly && onClose ? onClose : undefined}
    >
      <div
        className={`feud-pop-in relative w-full max-h-full flex flex-col ${
          compact ? 'max-w-[460px]' : 'max-w-[680px]'
        } rounded-2xl p-[3px] feud-gold-bezel shadow-[0_24px_70px_rgba(0,0,0,0.9)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`relative rounded-[13px] bg-gradient-to-b from-[#2E0B4A] via-[#1C0530] to-[#140322] text-white flex flex-col max-h-full overflow-hidden ${
            compact ? 'p-3.5 gap-2.5' : 'p-4 sm:p-5 gap-3'
          }`}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`${
                  compact ? 'w-9 h-9' : 'w-10 h-10'
                } rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] flex items-center justify-center shadow-md shrink-0`}
              >
                {isSession ? (
                  <Trophy className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
                ) : (
                  <Crown className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#FFE47A]/90 tracking-wide">
                  {isSession
                    ? roundScoreboardTitle
                      ? `Current Round Scoreboard · Page 1 of 2`
                      : 'Page 1 of 2 · Live Session'
                    : 'Page 2 of 2 · All-Time Hall of Fame'}
                </div>
                <h2
                  className={`font-feud-display font-bold uppercase tracking-wider text-white truncate ${
                    compact ? 'text-lg' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {isSession
                    ? roundScoreboardTitle || 'Top 10 · Session Standings'
                    : 'Top 10 · All-Time Champions'}
                </h2>
              </div>
            </div>

            {!readOnly && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Leaderboard Popup"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5D8F5] flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Ranked Top 10 List */}
          <div className="flex-1 min-h-0 overflow-y-auto feud-scroll pr-0.5">
            {isSession ? (
              top10Session.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl bg-black/30 border border-[#F6C915]/25 space-y-1.5">
                  <Trophy className="w-8 h-8 text-[#F6C915]/70 mx-auto" />
                  <p className="text-sm font-bold text-white">No session scores yet</p>
                  <p className="text-xs text-[#C8B2DE]">
                    Scores will appear here as soon as viewers hit survey answers on the board.
                  </p>
                </div>
              ) : (
                <div
                  className={
                    compact
                      ? 'space-y-1.5'
                      : 'grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2'
                  }
                >
                  {top10Session.map((player, idx) => {
                    const rank = idx + 1;
                    return (
                      <div
                        key={player.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border ${
                          compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
                        } ${
                          rank === 1
                            ? 'bg-gradient-to-r from-[#3D1260] to-[#260840] border-[#F6C915]/75'
                            : rank <= 3
                            ? 'bg-[#260840]/95 border-[#F6C915]/40'
                            : 'bg-[#1E0633]/90 border-white/12'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <RankBadge rank={rank} compact={compact} />
                          <PlayerAvatar
                            handle={player.username || player.name}
                            label={player.name}
                            avatarUrl={player.avatarUrl}
                            rank={rank}
                            compact={compact}
                          />
                          <div className="min-w-0 leading-tight">
                            <div
                              className={`font-bold text-white truncate ${
                                compact ? 'text-xs' : 'text-[13px]'
                              }`}
                            >
                              {player.name}
                            </div>
                            <div className="text-[10px] font-semibold text-[#C8B2DE] truncate">
                              {player.isFinalist ? 'Finalist' : 'Contestant'}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex flex-col items-end leading-tight">
                          <div
                            className={`font-feud-mono font-bold text-[#FFE47A] tabular-nums ${
                              compact ? 'text-xs' : 'text-sm'
                            }`}
                          >
                            {player.score.toLocaleString()} pts
                          </div>
                          {player.lastRoundDelta > 0 ? (
                            <span className="font-feud-mono text-[10px] font-extrabold text-emerald-300 tabular-nums">
                              +{player.lastRoundDelta} this round
                            </span>
                          ) : (
                            <span className="font-feud-mono text-[10px] text-[#9E85B8] tabular-nums">
                              +0 this round
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : top10AllTime.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl bg-black/30 border border-[#F6C915]/25 space-y-1.5">
                <Crown className="w-8 h-8 text-[#F6C915]/70 mx-auto" />
                <p className="text-sm font-bold text-white">No All-Time Champions yet</p>
                <p className="text-xs text-[#C8B2DE]">
                  Complete a Top 10 Final Round to crown the first Feud Live Champion!
                </p>
              </div>
            ) : (
              <div
                className={
                  compact
                    ? 'space-y-1.5'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2'
                }
              >
                {top10AllTime.map((entry, idx) => {
                  const rank = idx + 1;
                  return (
                    <div
                      key={`${entry.key || entry.name}_${idx}`}
                      className={`flex items-center justify-between gap-2 rounded-xl border ${
                        compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
                      } ${
                        rank === 1
                          ? 'bg-gradient-to-r from-[#3D1260] to-[#260840] border-[#F6C915]/75'
                          : rank <= 3
                          ? 'bg-[#260840]/95 border-[#F6C915]/40'
                          : 'bg-[#1E0633]/90 border-white/12'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <RankBadge rank={rank} compact={compact} />
                        <PlayerAvatar
                          handle={entry.key || entry.name}
                          label={entry.name}
                          avatarUrl={entry.avatarUrl}
                          rank={rank}
                          compact={compact}
                        />
                        <div className="min-w-0 leading-tight">
                          <div
                            className={`font-bold text-white truncate ${
                              compact ? 'text-xs' : 'text-[13px]'
                            }`}
                          >
                            {entry.name}
                          </div>
                          <div className="text-[10px] font-semibold text-[#FFE47A]/80">
                            Feud Live Hall of Fame
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-feud-display font-bold text-emerald-300 tabular-nums ${
                            compact ? 'text-sm' : 'text-base'
                          }`}
                        >
                          {entry.wins} {entry.wins === 1 ? 'Win' : 'Wins'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Controls */}
          {!readOnly ? (
            <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {isSession ? (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#E5D8F5] text-xs font-bold cursor-pointer transition-colors"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangePage?.('alltime')}
                      className="px-3.5 py-2 rounded-xl bg-[#2B0944] hover:bg-[#3A0F5C] border border-[#F6C915]/40 text-[#FFE47A] text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>Top 10 All Time</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {primaryActionLabel && onPrimaryAction ? (
                    <button
                      type="button"
                      onClick={onPrimaryAction}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] hover:brightness-105 text-[#1D0830] text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer shadow-lg inline-flex items-center gap-1.5"
                    >
                      {primaryActionIsFinale && <Flame className="w-4 h-4" />}
                      <span>{primaryActionLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : null}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onChangePage?.('session')}
                    className="px-3.5 py-2 rounded-xl bg-[#2B0944] hover:bg-[#3A0F5C] border border-[#F6C915]/40 text-[#FFE47A] text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Top 10 Session</span>
                  </button>
                  {primaryActionLabel && onPrimaryAction ? (
                    <button
                      type="button"
                      onClick={onPrimaryAction}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] hover:brightness-105 text-[#1D0830] text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer shadow-lg inline-flex items-center gap-1.5"
                    >
                      {primaryActionIsFinale && <Flame className="w-4 h-4" />}
                      <span>{primaryActionLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] hover:brightness-105 text-[#1D0830] text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer shadow-lg"
                    >
                      Done
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="pt-1.5 border-t border-white/15 text-center text-[10px] font-bold uppercase tracking-widest text-[#FFE47A]/90 shrink-0">
              {isSession
                ? roundScoreboardTitle || 'Feud Live · Session Top 10'
                : 'Feud Live · All-Time Top 10'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
