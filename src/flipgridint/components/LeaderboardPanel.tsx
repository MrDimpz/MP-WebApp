import { useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import type { PlayerScore } from '@/flipgrid/shared/types';
import { DecoratedAvatar } from '@/components/decorated-avatar';

interface LeaderboardPanelProps {
  roundLeaderboard: PlayerScore[];
  sessionLeaderboard: PlayerScore[];
  roundNumber: number;
  isDark?: boolean;
}

export function LeaderboardPanel({
  roundLeaderboard,
  sessionLeaderboard,
  roundNumber,
  isDark = true,
}: LeaderboardPanelProps) {
  const [scope, setScope] = useState<'round' | 'session'>('round');
  const rows = scope === 'round' ? roundLeaderboard : sessionLeaderboard;

  return (
    <section
      aria-label="Live Leaderboard"
      className={`flex flex-col rounded-2xl border overflow-hidden ${
        isDark
          ? 'border-[#D4A437]/40 bg-[#210738]'
          : 'border-purple-200 bg-white'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 border-b ${
          isDark ? 'border-[#D4A437]/25 bg-[#1A052C]' : 'border-purple-100 bg-purple-50/60'
        }`}
      >
        <div className="min-w-0">
          <h2
            className={`text-sm sm:text-base font-extrabold leading-tight truncate ${
              isDark ? 'text-white' : 'text-[#23063A]'
            }`}
          >
            Live Leaderboard
          </h2>
          <p
            className={`text-xs mt-0.5 truncate ${
              isDark ? 'text-[#C4B5D6]' : 'text-purple-800/70'
            }`}
          >
            {scope === 'round' ? `Round ${roundNumber} standings` : 'Session records'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Leaderboard timeframe"
          className={`flex items-center gap-1 p-1 rounded-lg border shrink-0 ${
            isDark
              ? 'bg-[#12031F] border-white/10'
              : 'bg-purple-100/70 border-purple-200'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'round'}
            onClick={() => setScope('round')}
            className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scope === 'round'
                ? 'bg-[#F6C915] text-[#1D0830]'
                : isDark
                  ? 'text-[#D6CBE2] hover:text-white'
                  : 'text-purple-800 hover:text-purple-950'
            }`}
          >
            Round
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'session'}
            onClick={() => setScope('session')}
            className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              scope === 'session'
                ? 'bg-[#F6C915] text-[#1D0830]'
                : isDark
                  ? 'text-[#D6CBE2] hover:text-white'
                  : 'text-purple-800 hover:text-purple-950'
            }`}
          >
            Session
          </button>
        </div>
      </div>

      <div className="fg-scroll max-h-[260px] overflow-y-auto">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
            <Trophy
              className={`w-6 h-6 mb-2 ${isDark ? 'text-[#F6C915]/50' : 'text-purple-300'}`}
              aria-hidden="true"
            />
            <p className={`text-sm font-bold ${isDark ? 'text-[#E9DDF5]' : 'text-[#23063A]'}`}>
              No scores yet
            </p>
            <p className={`mt-1 text-xs max-w-[26ch] ${isDark ? 'text-[#B5A1CC]' : 'text-purple-700/70'}`}>
              Match a pair by typing two coordinates in chat to claim #1.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`border-b text-[11px] font-bold ${
                  isDark
                    ? 'border-white/10 text-[#C4B5D6]'
                    : 'border-purple-100 text-purple-800/70'
                }`}
              >
                <th className="py-2 pl-3.5 pr-1.5 w-9">#</th>
                <th className="py-2 px-1.5">Player</th>
                <th className="py-2 px-2 text-right">Pairs</th>
                <th className="py-2 pl-2 pr-3.5 text-right">Score</th>
              </tr>
            </thead>
            <tbody className={`divide-y text-sm ${isDark ? 'divide-white/8' : 'divide-purple-100'}`}>
              {rows.slice(0, 15).map((player, index) => {
                const accuracy =
                  player.attempts > 0
                    ? Math.round((player.matches / player.attempts) * 100)
                    : 0;
                const nickname = player.displayName || player.username;
                return (
                  <tr
                    key={player.username}
                    className={
                      index === 0
                        ? isDark
                          ? 'bg-gradient-to-r from-[#F6C915]/[0.14] via-[#F6C915]/[0.06] to-transparent'
                          : 'bg-amber-50'
                        : undefined
                    }
                  >
                    <td
                      className={`py-2.5 pl-3.5 pr-1.5 font-mono tabular-nums text-xs font-extrabold ${
                        index === 0
                          ? 'text-[#F6C915]'
                          : index === 1
                            ? isDark
                              ? 'text-slate-200'
                              : 'text-slate-700'
                            : index === 2
                              ? 'text-amber-500'
                              : isDark
                                ? 'text-[#9E8BB5]'
                                : 'text-purple-400'
                      }`}
                    >
                      {index === 0 ? (
                        <Crown className="w-4 h-4 text-[#F6C915]" aria-label="1st place" />
                      ) : (
                        index + 1
                      )}
                    </td>
                    <td className="py-2.5 px-1.5 min-w-0 max-w-[180px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <DecoratedAvatar
                          handle={player.username}
                          displayName={nickname}
                          src={player.avatar}
                          alt={nickname}
                          className={`w-7 h-7 shrink-0 ${
                            index === 0
                              ? 'border-2 border-[#F6C915] shadow-[0_0_10px_rgba(246,201,21,0.35)]'
                              : 'border border-[#F6C915]/45'
                          } bg-[#2B0944]`}
                          fallbackClassName="bg-gradient-to-br from-[#6D28D9] to-[#3B0764] text-[10px] font-black text-[#FFE47A]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-bold truncate ${
                                index === 0
                                  ? isDark
                                    ? 'text-[#FFE47A]'
                                    : 'text-[#23063A]'
                                  : isDark
                                    ? 'text-white'
                                    : 'text-[#23063A]'
                              }`}
                            >
                              {nickname}
                            </span>
                            {player.streak >= 2 && (
                              <span className="font-mono tabular-nums text-[11px] font-extrabold text-[#F6C915] shrink-0">
                                {player.streak}×
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[11px] font-mono tabular-nums leading-tight ${
                              isDark ? 'text-[#A793BE]' : 'text-purple-700/70'
                            }`}
                          >
                            {accuracy}% acc
                            {player.bestStreak >= 2 ? ` · best ${player.bestStreak}×` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums text-xs ${
                        isDark ? 'text-[#D6CBE2]' : 'text-purple-900'
                      }`}
                    >
                      {player.matches}
                    </td>
                    <td
                      className={`py-2.5 pl-2 pr-3.5 text-right font-mono tabular-nums font-extrabold ${
                        isDark ? 'text-[#FFE47A]' : 'text-[#23063A]'
                      }`}
                    >
                      {player.score.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
