import React from 'react';
import { Heart, Ticket, Trophy } from 'lucide-react';
import { SOLO_MAX_LIVES } from '../data/wheelConfig';

export interface Player {
  id: number;
  name: string;
  roundBank: number;
  totalScore: number;
  freeSpins: number;
}

interface ScoreboardProps {
  players: Player[];
  activePlayerIndex: number;
  isSoloMode: boolean;
  soloLives: number;
  soloHighScore: number;
  darkMode: boolean;
}

export function formatGBP(amount: number): string {
  return `£${amount.toLocaleString('en-GB')}`;
}

export const Scoreboard: React.FC<ScoreboardProps> = ({
  players,
  activePlayerIndex,
  isSoloMode,
  soloLives,
  soloHighScore,
  darkMode,
}) => {
  if (isSoloMode) {
    const player = players[0];
    return (
      <div
        className={`w-full rounded-xl border px-4 py-2.5 transition-colors ${
          darkMode
            ? 'bg-[#1F0634]/95 border-[#D4A437]/50 shadow-[0_8px_24px_rgba(10,1,20,0.4)]'
            : 'bg-white/95 border-[#D4A437]/65 shadow-[0_6px_20px_rgba(43,9,56,0.08)]'
        }`}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
          {/* Contestant & Round Bank */}
          <div className="min-w-0">
            <div
              className={`text-[11px] font-semibold truncate ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              {player.name} · Round Bank
            </div>
            <div
              className={`font-gw-display text-2xl sm:text-[1.7rem] font-bold tabular-nums leading-tight ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9A6700]'
              }`}
            >
              {formatGBP(player.roundBank)}
            </div>
          </div>

          {/* Total Banked */}
          <div className="min-w-0">
            <div
              className={`text-[11px] font-semibold ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              Total Score
            </div>
            <div
              className={`font-gw-display text-xl sm:text-2xl font-bold tabular-nums leading-tight ${
                darkMode ? 'text-[#FAF7FF]' : 'text-[#220636]'
              }`}
            >
              {formatGBP(player.totalScore)}
            </div>
          </div>

          {/* Lives Remaining */}
          <div className="min-w-0">
            <div
              className={`text-[11px] font-semibold mb-1 ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              Lives · {soloLives} / {SOLO_MAX_LIVES}
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: SOLO_MAX_LIVES }, (_, idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 transition-all duration-200 ${
                    idx < soloLives
                      ? 'text-[#F43F5E] fill-[#F43F5E]'
                      : darkMode
                        ? 'text-[#4B2866]'
                        : 'text-[#DECBE9]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* High Score + Free Spins */}
          <div className="min-w-0 flex flex-col sm:items-end">
            <div
              className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-[#D4A437] dark:text-[#F6C915]" />
              <span>Best: {formatGBP(soloHighScore)}</span>
            </div>
            {player.freeSpins > 0 && (
              <div
                className={`mt-0.5 flex items-center gap-1 text-xs font-bold ${
                  darkMode ? 'text-[#34D399]' : 'text-[#047857]'
                }`}
              >
                <Ticket className="w-3.5 h-3.5" />
                <span>
                  {player.freeSpins} Free Spin{player.freeSpins > 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full grid gap-2.5 ${
        players.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
      }`}
    >
      {players.map((player, idx) => {
        const isActive = idx === activePlayerIndex;
        return (
          <div
            key={player.id}
            className={`relative rounded-xl px-3.5 py-2.5 transition-all duration-200 border ${
              isActive
                ? darkMode
                  ? 'bg-gradient-to-b from-[#3A0E5E] to-[#23063B] border-[#F6C915] shadow-[0_0_22px_rgba(246,201,21,0.24)]'
                  : 'bg-gradient-to-b from-[#FFFDF2] to-[#FAF1D6] border-[#D4A437] shadow-[0_6px_20px_rgba(212,164,55,0.22)]'
                : darkMode
                  ? 'bg-[#1B052C]/85 border-[#4B216E]/70 opacity-80'
                  : 'bg-white/85 border-[#D9C6EC] opacity-85'
            }`}
          >
            {/* Header row: Name + Active Turn label */}
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span
                className={`text-xs sm:text-sm font-bold truncate ${
                  isActive
                    ? darkMode
                      ? 'text-white'
                      : 'text-[#220636]'
                    : darkMode
                      ? 'text-[#D6CBE2]'
                      : 'text-[#5E3A73]'
                }`}
              >
                {player.name}
              </span>
              {isActive && (
                <span
                  className={`text-[11px] font-extrabold whitespace-nowrap shrink-0 ${
                    darkMode ? 'text-[#F6C915]' : 'text-[#9A6700]'
                  }`}
                >
                  Active Turn
                </span>
              )}
            </div>

            {/* Round Bank */}
            <div
              className={`font-gw-display text-2xl sm:text-[1.7rem] font-bold tabular-nums leading-tight ${
                isActive
                  ? darkMode
                    ? 'text-[#F6C915]'
                    : 'text-[#9A6700]'
                  : darkMode
                    ? 'text-[#EFE8F6]'
                    : 'text-[#2B0938]'
              }`}
            >
              {formatGBP(player.roundBank)}
            </div>

            {/* Total Banked & Free Spins */}
            <div
              className={`mt-1 flex items-center justify-between gap-2 text-[11px] ${
                darkMode ? 'text-[#C6B4D9]' : 'text-[#5E3A73]'
              }`}
            >
              <span className="tabular-nums truncate">
                Total:{' '}
                <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                  {formatGBP(player.totalScore)}
                </strong>
              </span>
              {player.freeSpins > 0 && (
                <span
                  className={`inline-flex items-center gap-1 font-bold whitespace-nowrap shrink-0 ${
                    darkMode ? 'text-[#34D399]' : 'text-[#047857]'
                  }`}
                >
                  <Ticket className="w-3 h-3" />
                  {player.freeSpins}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
