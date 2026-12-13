import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Trophy,
  Ticket,
  ArrowRight,
  RotateCcw,
  SlidersHorizontal,
  HelpCircle,
} from 'lucide-react';
import {
  PUZZLE_CATEGORIES,
  layoutPuzzleToGrid,
  sanitizePhrase,
} from '../data/puzzles';
import { VOWEL_COST, SOLO_MAX_LIVES } from '../data/wheelConfig';
import { PuzzleBoard } from './PuzzleBoard';
import { Player, formatGBP } from './Scoreboard';

/* -------------------------------------------------------------------------- */
/* Solve Puzzle Modal                                                          */
/* -------------------------------------------------------------------------- */
interface SolveModalProps {
  isOpen: boolean;
  category: string;
  playerName: string;
  darkMode: boolean;
  onClose: () => void;
  onSubmitSolve: (guess: string) => void;
}

export const SolveModal: React.FC<SolveModalProps> = ({
  isOpen,
  category,
  playerName,
  darkMode,
  onClose,
  onSubmitSolve,
}) => {
  const [guess, setGuess] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGuess('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim()) return;
    onSubmitSolve(guess);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0216]/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="solve-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl p-[2px] gw-gold-bezel shadow-[0_24px_60px_rgba(10,1,20,0.75)]">
        <div
          className={`rounded-[14px] p-5 sm:p-6 ${
            darkMode ? 'bg-[#1D0630] text-[#FAF7FF]' : 'bg-white text-[#220636]'
          }`}
        >
          <div className="flex items-center justify-between gap-4 mb-3">
            <div>
              <h2
                id="solve-modal-title"
                className="font-gw-display text-xl font-bold uppercase tracking-wide"
              >
                Solve the Puzzle
              </h2>
              <p
                className={`text-xs ${
                  darkMode ? 'text-[#C6B4D9]' : 'text-[#5E3A73]'
                }`}
              >
                {playerName} · Category: {category}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close solve dialog"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                darkMode
                  ? 'text-[#C6B4D9] hover:text-white hover:bg-[#340A54]'
                  : 'text-[#5E3A73] hover:text-[#220636] hover:bg-[#F3ECF9]'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              ref={inputRef}
              type="text"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Type the complete phrase..."
              autoComplete="off"
              className={`w-full rounded-xl border px-4 py-3 text-base font-semibold tracking-wide uppercase focus:outline-none focus:border-[#F6C915] focus:ring-1 focus:ring-[#F6C915] ${
                darkMode
                  ? 'bg-[#140322] border-[#5B2C82] text-white placeholder-[#8B6FA3]'
                  : 'bg-[#FAF7FF] border-[#D9C6EC] text-[#220636] placeholder-[#8E6DA8]'
              }`}
            />

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  darkMode
                    ? 'text-[#C6B4D9] hover:text-white hover:bg-[#340A54]'
                    : 'text-[#5E3A73] hover:text-[#220636] hover:bg-[#F3ECF9]'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!guess.trim()}
                className="px-5 py-2.5 rounded-lg text-sm font-extrabold bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] disabled:opacity-45 hover:brightness-105 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                Submit Answer
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Host / Custom Puzzle Modal                                                  */
/* -------------------------------------------------------------------------- */
interface CustomPuzzleModalProps {
  isOpen: boolean;
  darkMode: boolean;
  onClose: () => void;
  onLoadCustomPuzzle: (category: string, phrase: string) => void;
}

export const CustomPuzzleModal: React.FC<CustomPuzzleModalProps> = ({
  isOpen,
  darkMode,
  onClose,
  onLoadCustomPuzzle,
}) => {
  const [category, setCategory] = useState<string>('Phrases');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [hidePhrase, setHidePhrase] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPhrase('');
      setHidePhrase(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeCategory = useCustomCategory
    ? customCategory.trim() || 'Custom'
    : category;
  const sanitized = sanitizePhrase(phrase);
  const layout = layoutPuzzleToGrid(sanitized);
  const hasLetters = /[A-Z]/.test(sanitized);
  const canLoad = layout.fits && hasLetters;

  const previewRevealed = new Set<string>();
  if (!hidePhrase) {
    layout.grid.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell.char) previewRevealed.add(`${r}-${c}`);
      })
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canLoad) return;
    onLoadCustomPuzzle(activeCategory, sanitized);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0216]/80 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-puzzle-title"
    >
      <div className="w-full max-w-xl rounded-2xl p-[2px] gw-gold-bezel shadow-[0_24px_60px_rgba(10,1,20,0.8)] my-auto">
        <div
          className={`rounded-[14px] p-5 sm:p-6 ${
            darkMode ? 'bg-[#1D0630] text-[#FAF7FF]' : 'bg-white text-[#220636]'
          }`}
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-5 h-5 text-[#10B981]" />
              <div>
                <h2
                  id="custom-puzzle-title"
                  className="font-gw-display text-xl font-bold uppercase tracking-wide leading-tight"
                >
                  Host Custom Puzzle
                </h2>
                <p
                  className={`text-xs ${
                    darkMode ? 'text-[#C6B4D9]' : 'text-[#5E3A73]'
                  }`}
                >
                  Type your own category and phrase to load immediately onto the board.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close custom puzzle modal"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                darkMode
                  ? 'text-[#C6B4D9] hover:text-white hover:bg-[#340A54]'
                  : 'text-[#5E3A73] hover:text-[#220636] hover:bg-[#F3ECF9]'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Category Selection */}
            <div>
              <label
                className={`block text-xs font-bold mb-1.5 ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
                }`}
              >
                Category
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {PUZZLE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setUseCustomCategory(false);
                      setCategory(cat);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      !useCustomCategory && category === cat
                        ? 'bg-[#F6C915] text-[#1D0830]'
                        : darkMode
                          ? 'bg-[#2B0944] text-[#D6CBE2] border border-[#4B216E] hover:text-white'
                          : 'bg-[#F5EFFA] text-[#4A1C63] border border-[#D9C6EC] hover:text-[#220636]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setUseCustomCategory(true)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                    useCustomCategory
                      ? 'bg-[#10B981] text-[#041F17]'
                      : darkMode
                        ? 'bg-[#2B0944] text-[#D6CBE2] border border-[#4B216E] hover:text-white'
                        : 'bg-[#F5EFFA] text-[#4A1C63] border border-[#D9C6EC] hover:text-[#220636]'
                  }`}
                >
                  Custom...
                </button>
              </div>
              {useCustomCategory && (
                <input
                  type="text"
                  maxLength={28}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Family Inside Joke, Song Lyric, Famous Quote"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm focus:outline-none focus:border-[#10B981] ${
                    darkMode
                      ? 'bg-[#140322] border-[#5B2C82] text-white placeholder-[#8B6FA3]'
                      : 'bg-[#FAF7FF] border-[#D9C6EC] text-[#220636] placeholder-[#8E6DA8]'
                  }`}
                />
              )}
            </div>

            {/* Phrase Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  className={`text-xs font-bold ${
                    darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
                  }`}
                >
                  Puzzle Phrase
                </label>
                <button
                  type="button"
                  onClick={() => setHidePhrase((v) => !v)}
                  className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                    darkMode
                      ? 'text-[#C6B4D9] hover:text-white'
                      : 'text-[#5E3A73] hover:text-[#220636]'
                  }`}
                >
                  {hidePhrase ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Show letters</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide while typing</span>
                    </>
                  )}
                </button>
              </div>
              <input
                type={hidePhrase ? 'password' : 'text'}
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                placeholder="e.g. TEA AND SCONES BY THE FIRE"
                maxLength={54}
                autoComplete="off"
                className={`w-full rounded-xl border px-4 py-2.5 text-base font-semibold tracking-wide uppercase focus:outline-none focus:border-[#F6C915] ${
                  darkMode
                    ? 'bg-[#140322] border-[#5B2C82] text-white placeholder-[#8B6FA3]'
                    : 'bg-[#FAF7FF] border-[#D9C6EC] text-[#220636] placeholder-[#8E6DA8]'
                }`}
              />
              {phrase.trim().length > 0 && !canLoad && (
                <p className="mt-1.5 text-xs font-medium text-[#E11D48] dark:text-[#FB7185]">
                  {!hasLetters
                    ? 'Include at least one A–Z letter.'
                    : layout.reason}
                </p>
              )}
            </div>

            {/* Live Board Layout Preview */}
            <div>
              <div
                className={`text-xs font-bold mb-1.5 ${
                  darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
                }`}
              >
                Board Fit Preview {hidePhrase ? '(Letters hidden for players)' : ''}
              </div>
              <PuzzleBoard
                grid={layout.grid}
                category={activeCategory}
                revealedPositions={previewRevealed}
                highlightedPositions={new Set()}
                compact
                darkMode={darkMode}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  darkMode
                    ? 'text-[#C6B4D9] hover:text-white hover:bg-[#340A54]'
                    : 'text-[#5E3A73] hover:text-[#220636] hover:bg-[#F3ECF9]'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canLoad}
                className="px-5 py-2.5 rounded-lg text-sm font-extrabold bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] disabled:opacity-40 hover:brightness-105 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                Load onto Board
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Free Spin Decision Modal                                                    */
/* -------------------------------------------------------------------------- */
interface FreeSpinModalProps {
  isOpen: boolean;
  playerName: string;
  reason: string;
  remainingTokens: number;
  darkMode: boolean;
  onUseFreeSpin: () => void;
  onDecline: () => void;
}

export const FreeSpinModal: React.FC<FreeSpinModalProps> = ({
  isOpen,
  playerName,
  reason,
  remainingTokens,
  darkMode,
  onUseFreeSpin,
  onDecline,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0216]/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl p-[2px] bg-gradient-to-br from-[#34D399] to-[#059669] shadow-[0_24px_60px_rgba(10,1,20,0.8)]">
        <div
          className={`rounded-[14px] p-6 text-center ${
            darkMode ? 'bg-[#1D0630] text-[#FAF7FF]' : 'bg-white text-[#220636]'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-xl border flex items-center justify-center mx-auto mb-3 ${
              darkMode
                ? 'bg-[#0F332B] border-[#10B981]/50'
                : 'bg-[#ECFDF5] border-[#10B981]/50'
            }`}
          >
            <Ticket className="w-6 h-6 text-[#10B981]" />
          </div>
          <h2 className="font-gw-display text-2xl font-bold uppercase tracking-wide">
            Use Your Free Spin?
          </h2>
          <p
            className={`mt-2 text-sm ${
              darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
            }`}
          >
            {reason} {playerName}, you have{' '}
            <strong className={darkMode ? 'text-[#34D399]' : 'text-[#047857]'}>
              {remainingTokens} Free Spin{remainingTokens > 1 ? 's' : ''}
            </strong>
            . Spend one to keep your turn?
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onDecline}
              className={`py-2.5 px-4 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-[#2B0944] border-[#4B216E] text-[#D6CBE2] hover:text-white'
                  : 'bg-[#F5EFFA] border-[#D9C6EC] text-[#4A1C63] hover:text-[#220636]'
              }`}
            >
              Pass Turn
            </button>
            <button
              type="button"
              onClick={onUseFreeSpin}
              className="py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] text-[#052018] text-sm font-extrabold hover:brightness-105 transition-all cursor-pointer"
            >
              Use Free Spin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Round Won / Solo Game Over Modal                                            */
/* -------------------------------------------------------------------------- */
interface RoundEndModalProps {
  mode: 'ROUND_WON' | 'SOLO_GAME_OVER' | null;
  winner: Player | null;
  bankedAmount: number;
  phrase: string;
  category: string;
  players: Player[];
  isSoloMode: boolean;
  soloHighScore: number;
  isNewHighScore: boolean;
  darkMode: boolean;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onOpenCustom: () => void;
  onOpenLeaderboard: () => void;
}

export const RoundEndModal: React.FC<RoundEndModalProps> = ({
  mode,
  winner,
  bankedAmount,
  phrase,
  category,
  players,
  isSoloMode,
  soloHighScore,
  isNewHighScore,
  darkMode,
  onNextRound,
  onPlayAgain,
  onOpenCustom,
  onOpenLeaderboard,
}) => {
  if (!mode) return null;

  const isWin = mode === 'ROUND_WON';
  const sortedStandings = [...players].sort(
    (a, b) => b.totalScore - a.totalScore
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D0216]/72 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-auto w-full max-w-lg rounded-2xl p-[2px] gw-gold-bezel shadow-[0_24px_64px_rgba(10,1,20,0.8)]">
        <div
          className={`rounded-[14px] p-5 sm:p-6 text-center max-h-[90dvh] overflow-y-auto ${
            darkMode
              ? 'bg-gradient-to-b from-[#2B0944] to-[#160524] text-[#FAF7FF]'
              : 'bg-gradient-to-b from-[#FFFFFF] to-[#F7F0FC] text-[#220636]'
          }`}
        >
          <div
            className={`inline-flex items-center justify-center w-12 h-12 rounded-xl border mb-3 ${
              darkMode
                ? 'bg-[#3E0F63] border-[#F6C915]/60'
                : 'bg-[#FAF1D6] border-[#D4A437]'
            }`}
          >
            <Trophy
              className={`w-6 h-6 ${
                isWin
                  ? darkMode
                    ? 'text-[#F6C915]'
                    : 'text-[#9A6700]'
                  : 'text-[#F43F5E]'
              }`}
            />
          </div>

          <h2 className="font-gw-display text-3xl font-bold uppercase tracking-wide">
            {isWin
              ? `${winner?.name ?? 'Contestant'} Solved It!`
              : 'Out of Lives'}
          </h2>

          {isWin ? (
            <p
              className={`mt-1 text-sm font-bold tabular-nums ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9A6700]'
              }`}
            >
              Banked {formatGBP(bankedAmount)} into total score
              {isNewHighScore ? ' · New Personal Best!' : ''}
            </p>
          ) : (
            <p
              className={`mt-1 text-sm tabular-nums ${
                darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
              }`}
            >
              Final Score:{' '}
              <strong className={darkMode ? 'text-white' : 'text-[#220636]'}>
                {formatGBP(players[0]?.totalScore ?? 0)}
              </strong>{' '}
              · Best: {formatGBP(soloHighScore)}
            </p>
          )}

          {/* Solved Phrase Box */}
          <div
            className={`mt-4 rounded-xl border px-4 py-3 ${
              darkMode
                ? 'bg-[#140322] border-[#4B216E]'
                : 'bg-[#2B0938] border-[#D4A437]'
            }`}
          >
            <div className="text-[11px] font-semibold text-[#D6CBE2] mb-1 uppercase tracking-wider">
              {category}
            </div>
            <div className="font-gw-display text-lg sm:text-2xl font-bold tracking-wider text-[#FFE47A] break-words">
              {phrase}
            </div>
          </div>

          {/* Standings for 2-3 players */}
          {!isSoloMode && (
            <div
              className={`mt-4 divide-y rounded-xl border px-4 ${
                darkMode
                  ? 'divide-[#3E1B5C] bg-[#160524] border-[#4B216E]'
                  : 'divide-[#E5D8F2] bg-white border-[#D9C6EC]'
              }`}
            >
              {sortedStandings.map((p, idx) => (
                <div
                  key={p.id}
                  className="py-2 flex items-center justify-between text-sm"
                >
                  <span className="font-semibold">
                    {idx + 1}. {p.name}
                  </span>
                  <span
                    className={`font-gw-display font-bold tabular-nums ${
                      darkMode ? 'text-[#F6C915]' : 'text-[#9A6700]'
                    }`}
                  >
                    {formatGBP(p.totalScore)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            {isWin ? (
              <>
                <button
                  type="button"
                  onClick={onNextRound}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] font-extrabold text-sm hover:brightness-105 transition-all cursor-pointer"
                >
                  <span>Next Round</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenCustom}
                  className={`py-3 px-4 rounded-xl border text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    darkMode
                      ? 'bg-[#2B0944] border-[#5B2C82] text-[#FAF7FF] hover:bg-[#3A0E5E]'
                      : 'bg-[#2B0938] border-[#D4A437]/70 text-[#FAF7FF] hover:bg-[#3E0F54]'
                  }`}
                >
                  Custom Puzzle
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] font-extrabold text-sm hover:brightness-105 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className={`py-3 px-4 rounded-xl border text-sm font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                    darkMode
                      ? 'bg-[#2B0944] border-[#D4A437]/60 text-[#F6C915] hover:bg-[#3A0E5E]'
                      : 'bg-[#2B0938] border-[#D4A437] text-[#F6C915] hover:bg-[#3E0F54]'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  <span>Leaderboard</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* How to Play Modal                                                           */
/* -------------------------------------------------------------------------- */
interface HowToPlayModalProps {
  isOpen: boolean;
  darkMode: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  isOpen,
  darkMode,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0216]/75 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gw-how-to-play-title"
    >
      <div className="w-full max-w-lg rounded-2xl p-[2px] gw-gold-bezel shadow-[0_24px_60px_rgba(10,1,20,0.75)] my-auto">
        <div
          className={`rounded-[14px] p-5 sm:p-6 ${
            darkMode ? 'bg-[#1D0630] text-[#FAF7FF]' : 'bg-white text-[#220636]'
          }`}
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="w-5 h-5 text-[#F6C915]" />
              <h2
                id="gw-how-to-play-title"
                className="font-gw-display text-xl font-bold uppercase tracking-wide"
              >
                How to Play Grand Wheel
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close instructions"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                darkMode
                  ? 'text-[#C6B4D9] hover:text-white hover:bg-[#340A54]'
                  : 'text-[#5E3A73] hover:text-[#220636] hover:bg-[#F3ECF9]'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className={`space-y-3 text-sm leading-relaxed ${
              darkMode ? 'text-[#D6CBE2]' : 'text-[#4A1C63]'
            }`}
          >
            <div>
              <strong className={darkMode ? 'text-[#FFE47A]' : 'text-[#220636]'}>
                1. Spin the Wheel:
              </strong>{' '}
              Click <strong>Spin Wheel</strong>, press <strong>Spacebar</strong>, or grab and flick the wheel directly to land on cash wedges up to <strong>£2,500</strong>.
            </div>
            <div>
              <strong className={darkMode ? 'text-[#FFE47A]' : 'text-[#220636]'}>
                2. Call Consonants &amp; Buy Vowels:
              </strong>{' '}
              After landing on cash, click or type a consonant to earn the wedge value multiplied by every match. Once you have £{VOWEL_COST}, buy a vowel (A, E, I, O, U) without spinning.
            </div>
            <div>
              <strong className={darkMode ? 'text-[#FFE47A]' : 'text-[#220636]'}>
                3. Watch the Hazards &amp; Free Spins:
              </strong>{' '}
              <strong>BANKRUPT</strong> wipes your current round bank. <strong>LOSE A TURN</strong> passes play (or costs 1 life in Solo). Collect <strong>FREE SPIN</strong> tokens to save yourself from misses!
            </div>
            <div>
              <strong className={darkMode ? 'text-[#FFE47A]' : 'text-[#220636]'}>
                4. Solo Mode, Pass &amp; Play &amp; Host Mode:
              </strong>{' '}
              Solo contestants start with {SOLO_MAX_LIVES} lives, restore +1 life per solved round, and post high scores to The Missing Piece Leaderboard. Or play 2–3 players pass-and-play or load your own custom phrase in <strong>Host Puzzle</strong>.
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#FFE066] to-[#E5A910] text-[#1D0830] text-sm font-extrabold hover:brightness-105 cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
