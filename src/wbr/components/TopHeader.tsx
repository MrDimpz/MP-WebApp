import { Bomb, Crown, Flag, HelpCircle, Radio, Users, Volume2, VolumeX } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { generateProfilePicture } from '../data/avatarGenerator';
import { GameMode, GamePhase, HallOfFameEntry } from '../types/game';

interface TopHeaderProps {
  phase: GamePhase;
  gameMode: GameMode;
  wave: number;
  aliveCount: number;
  totalJoinedCount: number;
  safeCount: number;
  hallOfFame: HallOfFameEntry[];
  muted: boolean;
  onToggleMute: () => void;
  onOpenRuleGuide?: () => void;
  isLiveConnected?: boolean;
  liveHandle?: string;
  isOverlay?: boolean;
}

export function TopHeader({
  phase,
  gameMode,
  wave,
  aliveCount,
  totalJoinedCount,
  safeCount,
  hallOfFame,
  muted,
  onToggleMute,
  onOpenRuleGuide,
  isLiveConnected = false,
  liveHandle,
  isOverlay = false,
}: TopHeaderProps) {
  const isRace = gameMode === 'RACE';
  const phaseSubtitle = isRace
    ? phase === 'LOBBY'
      ? 'RACE · STARTING GRID'
      : phase === 'VICTORY'
        ? `RACE WINNER · ROUND ${wave}`
        : phase === 'LAG_GRACE'
          ? `ROUND ${wave} · FINAL SPRINT`
          : phase === 'ELIMINATION'
            ? `ROUND ${wave} · REAR CUTOFF`
            : phase === 'MEMORIAL'
              ? `ROUND ${wave} · DROPPED`
              : `RACE · ROUND ${wave}`
    : phase === 'LOBBY'
      ? 'LOBBY · OPEN ENTRY'
      : phase === 'VICTORY'
        ? `ROUND COMPLETE · WAVE ${wave}`
        : phase === 'LAG_GRACE'
          ? `WAVE ${wave} · STREAM LAG GRACE`
          : phase === 'ELIMINATION'
            ? `WAVE ${wave} · BATTLE`
            : phase === 'MEMORIAL'
              ? `WAVE ${wave} · IN MEMORIAM`
              : wave >= 5
                ? `WAVE ${wave} · SUDDEN DEATH`
                : wave >= 3
                  ? `WAVE ${wave} · ESCALATION`
                  : `WAVE ${wave} · WARMUP`;

  const subtitleColor =
    phase === 'VICTORY'
      ? 'text-[#F6C915]'
      : phase === 'LAG_GRACE'
        ? 'text-amber-300'
        : wave >= 5 && phase !== 'LOBBY'
          ? 'text-[#FF2A6D]'
          : 'text-[#F6C915]';

  const topThree = hallOfFame.slice(0, 3);
  const rankColors = ['text-[#F6C915]', 'text-purple-200', 'text-amber-400'];

  return (
    <header
      data-mobile-header-keep="true"
      className="sm:h-[12%] sm:min-h-[78px] w-full shrink-0 px-2.5 sm:px-3 py-1 sm:pt-2 sm:pb-1.5 flex flex-col justify-between gap-1 sm:gap-0 border-b border-[#F6C915]/25 bg-[#180424]/95 relative z-20"
    >
      {/* Row 1: Logo + Wave Info | Alive Counter + Mute */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-[#F6C915] via-[#F59E0B] to-[#D4A437] flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(246,201,21,0.45)] border border-amber-200/50">
            {isRace ? (
              <Flag className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 text-[#1B042A] stroke-[2.5]" />
            ) : (
              <Bomb className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 text-[#1B042A] stroke-[2.5]" />
            )}
          </div>
          <div className="min-w-0 leading-none">
            <h1 className="font-display font-black text-[15px] sm:text-[18px] tracking-tight text-white uppercase leading-none truncate">
              SHORT <span className="text-[#F6C915]">FUSE</span>
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <p className={`text-[9px] sm:text-[10px] font-bold tracking-wider uppercase truncate ${subtitleColor}`}>
                {phaseSubtitle}
              </p>
              {isLiveConnected && (
                <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold uppercase text-emerald-300 shrink-0">
                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                  <span>{liveHandle ? `@${liveHandle.replace(/^@+/, '')}` : 'LIVE'}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Alive Counter & Audio Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="text-right leading-none">
            <div className="flex items-center justify-end gap-1 font-mono tabular-nums font-extrabold text-[13px] sm:text-[14px] text-white">
              <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F6C915] shrink-0" />
              <span>{aliveCount}</span>
              <span className="text-purple-300/60 text-[10px] sm:text-[11px]">/ {Math.max(totalJoinedCount, aliveCount)}</span>
            </div>
            <div className="text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider text-purple-200/75 mt-0.5 tabular-nums">
              {phase === 'ACTIVE_WAVE' || phase === 'LAG_GRACE' ? (
                <span className="text-emerald-300">
                  {isRace ? `${safeCount} ADVANCING` : `${safeCount} SAFE`}
                </span>
              ) : (
                <span>{isRace ? 'RACERS' : 'ALIVE'}</span>
              )}
            </div>
          </div>

          {!isOverlay && onOpenRuleGuide && (
            <button
              type="button"
              onClick={onOpenRuleGuide}
              aria-label="Open Special Rule Guide"
              title="Rule Guide (Alternating Letters, A–M, N–Z)"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-[#F6C915]/35 bg-[#2B0938] hover:bg-[#3A0E4D] text-[#F6C915] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#F6C915]"
            >
              <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F6C915]" />
            </button>
          )}

          {!isOverlay && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-[#F6C915]/35 bg-[#2B0938] hover:bg-[#3A0E4D] text-[#F6C915] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#F6C915]"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF2A6D]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F6C915]" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Compact Live Hall of Fame Strip */}
      <div className="flex items-center justify-between gap-2 pt-0.5 sm:pt-1 border-t border-[#F6C915]/15 min-h-[18px] sm:min-h-[22px]">
        {isOverlay ? (
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#F6C915] shrink-0">
            <Crown className="w-3 h-3 shrink-0" />
            <span>HOF</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('open-interactive-all-time-scoreboard', {
                  detail: { scope: 'wbr' },
                })
              )
            }
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F6C915]/15 hover:bg-[#F6C915]/30 border border-[#F6C915]/40 text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#F6C915] shrink-0 cursor-pointer transition-colors"
            title="Open Short Fuse All-Time Scoreboard"
          >
            <Crown className="w-3 h-3 shrink-0" />
            <span>All-Time HOF</span>
          </button>
        )}

        {topThree.length === 0 ? (
          <div className="text-[10.5px] text-purple-200/65 truncate flex-1 text-right">
            Awaiting first champion...
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2.5 overflow-hidden flex-1">
            {topThree.map((entry, idx) => (
              <div
                key={entry.username}
                className="flex items-center gap-1 min-w-0 shrink-0 max-w-[33%]"
              >
                <span className={`font-mono text-[10px] font-extrabold ${rankColors[idx]}`}>
                  #{idx + 1}
                </span>
                <DecoratedAvatar
                  handle={entry.username}
                  displayName={entry.username}
                  src={entry.avatarUrl || generateProfilePicture(entry.username)}
                  fallbackSrc={generateProfilePicture(entry.username)}
                  alt={entry.username}
                  className="w-4.5 h-4.5 border border-[#F6C915]/40 bg-[#2B0938]"
                />
                <span className="text-[10.5px] font-semibold text-purple-100 truncate max-w-[66px]">
                  {entry.username.replace(/^@/, '')}
                </span>
                <span className="font-mono text-[10px] font-bold text-[#F6C915] tabular-nums shrink-0">
                  {entry.wins}W
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
