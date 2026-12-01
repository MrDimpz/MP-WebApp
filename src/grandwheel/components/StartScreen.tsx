import React, { useEffect, useState } from 'react';
import { Play, Users, User, Trophy, SlidersHorizontal } from 'lucide-react';
import { PUZZLE_CATEGORIES, PuzzleCategory } from '../data/puzzles';
import { formatGBP } from './Scoreboard';

export interface GameStartConfig {
  playerCount: 1 | 2 | 3;
  playerNames: string[];
  selectedCategory: PuzzleCategory | 'ALL';
}

interface StartScreenProps {
  soloHighScore: number;
  roundsSolved: number;
  defaultPlayerName?: string;
  darkMode: boolean;
  onStartGame: (config: GameStartConfig) => void;
  onOpenCustomPuzzle: (config: GameStartConfig) => void;
  onOpenLeaderboard: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  soloHighScore,
  roundsSolved,
  defaultPlayerName,
  darkMode,
  onStartGame,
  onOpenCustomPuzzle,
  onOpenLeaderboard,
}) => {
  const [playerCount, setPlayerCount] = useState<1 | 2 | 3>(1);
  const [names, setNames] = useState<string[]>([
    defaultPlayerName || 'Player 1',
    'Player 2',
    'Player 3',
  ]);
  const [hasEditedFirst, setHasEditedFirst] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<
    PuzzleCategory | 'ALL'
  >('ALL');

  useEffect(() => {
    if (defaultPlayerName && !hasEditedFirst) {
      setNames((prev) => [defaultPlayerName, prev[1], prev[2]]);
    }
  }, [defaultPlayerName, hasEditedFirst]);

  const handleNameChange = (index: number, value: string) => {
    if (index === 0) setHasEditedFirst(true);
    setNames((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const buildConfig = (): GameStartConfig => {
    const finalNames = Array.from({ length: playerCount }, (_, idx) => {
      const trimmed = names[idx]?.trim();
      if (trimmed) return trimmed;
      return playerCount === 1 ? 'Solo Contestant' : `Player ${idx + 1}`;
    });
    return {
      playerCount,
      playerNames: finalNames,
      selectedCategory,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame(buildConfig());
  };

  return (
    <div className="flex-1 w-full flex items-center justify-center px-4 py-6 sm:py-8">
      <div
        className={`w-full max-w-2xl rounded-2xl p-[2px] gw-gold-bezel ${
          darkMode
            ? 'shadow-[0_24px_64px_rgba(10,1,20,0.7)]'
            : 'shadow-[0_18px_48px_rgba(43,9,56,0.16)]'
        }`}
      >
        <div
          className={`rounded-[14px] p-6 sm:p-8 ${
            darkMode
              ? 'bg-gradient-to-b from-[#2B0944] to-[#160524]'
              : 'bg-gradient-to-b from-[#FFFFFF] to-[#F7F0FC]'
          }`}
        >
          {/* Show Marquee Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 mb-2.5">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-[#F6C915] bg-[#1D0830] object-contain shadow-xs"
              />
              <span
                className={`text-[11px] font-extrabold tracking-[0.18em] uppercase ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#8C5E00]'
                }`}
              >
                The Missing Piece Studio
              </span>
            </div>

            <h1
              className={`font-gw-display text-4xl sm:text-5xl font-bold tracking-[0.08em] uppercase text-balance ${
                darkMode
                  ? 'text-transparent bg-clip-text bg-gradient-to-b from-[#FFF3C4] via-[#F6C915] to-[#C88E14]'
                  : 'text-[#2B0938]'
              }`}
            >
              Grand Wheel
            </h1>
            <p
              className={`mt-2 text-sm sm:text-base max-w-lg mx-auto ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#55316B]'
              }`}
            >
              Spin the 24-wedge studio wheel, reveal letters on the board, buy vowels, and solve the puzzle to bank your prize cash.
            </p>

            {(soloHighScore > 0 || roundsSolved > 0) && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
                {soloHighScore > 0 && (
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className={`inline-flex items-center gap-1.5 cursor-pointer hover:underline ${
                      darkMode ? 'text-[#FFE47A]' : 'text-[#8C5E00]'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Solo Best: {formatGBP(soloHighScore)}</span>
                  </button>
                )}
                {roundsSolved > 0 && (
                  <span className={darkMode ? 'text-[#C6B4D9]' : 'text-[#5E3A73]'}>
                    {roundsSolved} {roundsSolved === 1 ? 'Round' : 'Rounds'} Solved
                  </span>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Player Count Segmented Selector */}
            <div>
              <label
                className={`block text-xs font-bold mb-2 ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
                }`}
              >
                Select Contestants
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((count) => {
                  const active = playerCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPlayerCount(count)}
                      className={`flex flex-col items-center justify-center py-3 px-3 rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] ${
                        active
                          ? darkMode
                            ? 'bg-[#3E0F63] border-[#F6C915] text-white shadow-[0_0_20px_rgba(246,201,21,0.22)]'
                            : 'bg-[#2B0938] border-[#D4A437] text-white shadow-[0_6px_16px_rgba(43,9,56,0.2)]'
                          : darkMode
                            ? 'bg-[#1D0630] border-[#4B216E] text-[#D6CBE2] hover:border-[#7B3EB0] hover:text-white'
                            : 'bg-white border-[#D9C6EC] text-[#4A1C63] hover:border-[#2B0938] hover:text-[#220636]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-sm">
                        {count === 1 ? (
                          <User className="w-4 h-4 text-[#F6C915]" />
                        ) : (
                          <Users className="w-4 h-4 text-[#F6C915]" />
                        )}
                        <span>{count === 1 ? 'Solo Mode' : `${count} Players`}</span>
                      </div>
                      <span
                        className={`text-[11px] mt-0.5 ${
                          active
                            ? darkMode
                              ? 'text-[#FFE47A]'
                              : 'text-[#FFE47A]'
                            : darkMode
                              ? 'text-[#B59ECF]'
                              : 'text-[#6B4882]'
                        }`}
                      >
                        {count === 1 ? '5 Lives · High Score' : 'Pass & Play'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contestant Names */}
            <div>
              <label
                className={`block text-xs font-bold mb-2 ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
                }`}
              >
                Contestant {playerCount === 1 ? 'Name' : 'Names'}
              </label>
              <div
                className={`grid gap-2.5 ${
                  playerCount === 1
                    ? 'grid-cols-1'
                    : playerCount === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {Array.from({ length: playerCount }, (_, idx) => (
                  <input
                    key={idx}
                    type="text"
                    maxLength={18}
                    value={names[idx]}
                    onChange={(e) => handleNameChange(idx, e.target.value)}
                    placeholder={
                      playerCount === 1 ? 'Solo Contestant' : `Player ${idx + 1}`
                    }
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#F6C915] focus:ring-1 focus:ring-[#F6C915] ${
                      darkMode
                        ? 'bg-[#160524] border-[#4B216E] text-white placeholder-[#8B6FA3]'
                        : 'bg-white border-[#D9C6EC] text-[#220636] placeholder-[#8E6DA8]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Category Preference */}
            <div>
              <label
                className={`block text-xs font-bold mb-2 ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
                }`}
              >
                Puzzle Category
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', ...PUZZLE_CATEGORIES] as const).map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] ${
                        active
                          ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                          : darkMode
                            ? 'bg-[#1D0630] text-[#D6CBE2] border border-[#4B216E] hover:text-white hover:border-[#7B3EB0]'
                            : 'bg-white text-[#4A1C63] border border-[#D9C6EC] hover:text-[#220636] hover:border-[#2B0938]'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Categories' : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] font-extrabold text-base shadow-[0_6px_24px_rgba(246,201,21,0.35)] hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Game</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenCustomPuzzle(buildConfig())}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border font-bold text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
                  darkMode
                    ? 'bg-[#2B0944] text-[#FAF7FF] border-[#5B2C82] hover:bg-[#3A0E5E]'
                    : 'bg-[#2B0938] text-[#FAF7FF] border-[#D4A437]/70 hover:bg-[#3E0F54]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 text-[#34D399]" />
                <span>Host Custom Puzzle</span>
              </button>
            </div>
          </form>

          {/* Compact Rules Summary */}
          <div
            className={`mt-6 pt-4 border-t grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs ${
              darkMode
                ? 'border-[#4B216E]/70 text-[#C6B4D9]'
                : 'border-[#E5D8F2] text-[#5E3A73]'
            }`}
          >
            <div>
              <strong
                className={`block mb-0.5 ${
                  darkMode ? 'text-[#FAF7FF]' : 'text-[#220636]'
                }`}
              >
                Spin &amp; Earn
              </strong>
              Land on cash up to £2,500, guess a consonant, and collect value × matches.
            </div>
            <div>
              <strong
                className={`block mb-0.5 ${
                  darkMode ? 'text-[#FAF7FF]' : 'text-[#220636]'
                }`}
              >
                Vowels &amp; Free Spins
              </strong>
              Buy vowels for £250 each. Land on Free Spin to save yourself from a miss.
            </div>
            <div>
              <strong
                className={`block mb-0.5 ${
                  darkMode ? 'text-[#FAF7FF]' : 'text-[#220636]'
                }`}
              >
                Solve to Bank
              </strong>
              Solve the phrase to lock your round bank into your total score.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
