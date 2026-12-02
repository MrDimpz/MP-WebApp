import React from 'react';
import { RotateCcw, Trophy, X } from 'lucide-react';
import {
  computeTierDifficultyMetrics,
  DIFFICULTY_MODE_ORDER,
  DIFFICULTY_MODES,
  TIER_CONFIGS,
} from '../engine/difficultyEngine';
import {
  getTierSolvedCount,
  getTotalSegmentCount,
  getTotalSolvedSegments,
} from '../engine/gameLogic';
import { DifficultyMode, GameState, TierNumber } from '../engine/types';

interface PauseModalProps {
  state: GameState;
  darkMode: boolean;
  onResume: () => void;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onReshuffleTier: () => void;
  onReturnToTitle: () => void;
  onResetAll: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  state,
  darkMode,
  onResume,
  onSelectDifficulty,
  onReshuffleTier,
  onReturnToTitle,
  onResetAll,
}) => {
  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  const activeConfig = TIER_CONFIGS[state.activeTier];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D0317]/82 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle Paused and Difficulty Scaling Overview"
    >
      <div
        className={`w-full max-w-2xl rounded-2xl border p-4 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto ${
          darkMode
            ? 'bg-[#1D0632] border-[#D4A437]/45 text-[#F5F1FA]'
            : 'bg-[#FFFDFA] border-[#D4A437]/65 text-[#2B0938]'
        }`}
      >
        <div
          className={`flex items-start justify-between gap-3 pb-4 sm:pb-5 border-b ${
            darkMode ? 'border-[#D4A437]/20' : 'border-[#D4A437]/35'
          }`}
        >
          <div>
            <h2 className="gt-font-display text-xl sm:text-2xl font-bold">
              Puzzle Paused
            </h2>
            <p className={`text-xs sm:text-sm mt-1 ${darkMode ? 'text-[#CBB7DF]' : 'text-[#6A4A80]'}`}>
              {modeCfg.label} Mode (Up to {modeCfg.topSegments}) · Tier {state.activeTier} ·{' '}
              {activeConfig.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Close pause menu"
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center cursor-pointer shrink-0 border ${
              darkMode
                ? 'bg-[#2C0C4A] hover:bg-[#3B1161] text-[#F1E8FA] border-[#D4A437]/30'
                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/45'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Difficulty Mode Switcher */}
        <div
          className={`py-4 border-b ${darkMode ? 'border-[#D4A437]/20' : 'border-[#D4A437]/35'}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 mb-2.5">
            <h3
              className={`text-sm font-bold ${darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'}`}
            >
              Difficulty Mode
            </h3>
            <span className={`text-[11px] sm:text-xs ${darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'}`}>
              {modeCfg.summary}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {DIFFICULTY_MODE_ORDER.map((modeId) => {
              const cfg = DIFFICULTY_MODES[modeId];
              const isSelected = state.difficultyMode === modeId;
              return (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => onSelectDifficulty(modeId)}
                  className={`px-2.5 sm:px-3 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-between gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-[#F6C915] text-[#1D062E] font-extrabold'
                      : darkMode
                        ? 'bg-[#290B44] text-[#DFD1EE] hover:bg-[#38105C] border border-[#D4A437]/20'
                        : 'bg-[#F4ECFA] text-[#4A1259] hover:bg-[#E8D8F7] border border-[#D4A437]/40'
                  }`}
                >
                  <span className="whitespace-nowrap">{cfg.label}</span>
                  <span className="gt-font-mono-num whitespace-nowrap">{cfg.topSegments}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Scaling Engine Matrix */}
        <div
          className={`py-5 border-b ${darkMode ? 'border-[#D4A437]/20' : 'border-[#D4A437]/35'}`}
        >
          <div className="flex items-center justify-between mb-3">
            <h3
              className={`text-sm font-bold ${darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'}`}
            >
              Active Tier Scaling ({modeCfg.label})
            </h3>
            <span
              className={`text-xs gt-font-mono-num font-semibold ${
                darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'
              }`}
            >
              Progress: {getTotalSolvedSegments(state)} /{' '}
              {getTotalSegmentCount(state.difficultyMode)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr
                  className={`border-b ${
                    darkMode
                      ? 'text-[#A28AB9] border-[#D4A437]/20'
                      : 'text-[#6E4E86] border-[#D4A437]/35'
                  }`}
                >
                  <th className="py-2 pr-3 font-semibold">Tier</th>
                  <th className="py-2 px-3 font-semibold">Segments</th>
                  <th className="py-2 px-3 font-semibold">Clue Profile</th>
                  <th className="py-2 px-3 font-semibold">Scale</th>
                  <th className="py-2 pl-3 font-semibold text-right">Solved</th>
                </tr>
              </thead>
              <tbody
                className={darkMode ? 'divide-y divide-[#D4A437]/12' : 'divide-y divide-[#D4A437]/25'}
              >
                {modeCfg.tierChain.map((t) => {
                  const cfg = TIER_CONFIGS[t];
                  const m = computeTierDifficultyMetrics(t);
                  const solved = getTierSolvedCount(state.tiers[t]);
                  const active = t === state.activeTier;

                  return (
                    <tr
                      key={t}
                      className={
                        active
                          ? darkMode
                            ? 'bg-[#310E52]/80 text-white'
                            : 'bg-[#F3E9FA] text-[#2B0938] font-semibold'
                          : darkMode
                            ? 'text-[#D0BFE3]'
                            : 'text-[#4F2D69]'
                      }
                    >
                      <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                        {t}. {cfg.name}
                      </td>
                      <td
                        className={`py-2.5 px-3 gt-font-mono-num font-bold ${
                          darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
                        }`}
                      >
                        {cfg.segmentCount}
                      </td>
                      <td className="py-2.5 px-3">{cfg.clueProfile}</td>
                      <td className="py-2.5 px-3 gt-font-mono-num">
                        {m.estimatedDifficultyIndex}/100
                      </td>
                      <td className="py-2.5 pl-3 gt-font-mono-num text-right">
                        {solved}/{cfg.segmentCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 sm:pt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onReshuffleTier}
              className={`px-3.5 py-2.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#2A0B46] hover:bg-[#3A1160] text-[#EFE6FA] border-[#D4A437]/25'
                  : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/45'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#D4A437]" />
              <span>Shuffle Tier {state.activeTier}</span>
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className={`px-3.5 py-2.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-[#2A0B46] hover:bg-[#3A1160] text-[#EFE6FA] border-[#D4A437]/25'
                  : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/45'
              }`}
            >
              Title Screen
            </button>
            <button
              type="button"
              onClick={onResetAll}
              className={`px-3.5 py-2.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'bg-transparent hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300'
              }`}
            >
              Reset All
            </button>
          </div>

          <button
            type="button"
            onClick={onResume}
            className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
          >
            Resume
          </button>
        </div>
      </div>
    </div>
  );
};

interface TierCompleteModalProps {
  state: GameState;
  isGrandVictory: boolean;
  darkMode: boolean;
  onAdvanceTier: (nextTier: TierNumber) => void;
  onStepUpDifficulty: (nextMode: DifficultyMode) => void;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
  onOpenLeaderboard: () => void;
}

export const TierCompleteModal: React.FC<TierCompleteModalProps> = ({
  state,
  isGrandVictory,
  darkMode,
  onAdvanceTier,
  onStepUpDifficulty,
  onPlayAgain,
  onReturnToTitle,
  onOpenLeaderboard,
}) => {
  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  const cfg = TIER_CONFIGS[state.activeTier];
  const progress = state.tiers[state.activeTier];
  const nextTier =
    state.activeTier < modeCfg.maxTier ? ((state.activeTier + 1) as TierNumber) : null;
  const nextCfg = nextTier ? TIER_CONFIGS[nextTier] : null;
  const nextMode: DifficultyMode | null =
    state.difficultyMode === 'easy'
      ? 'medium'
      : state.difficultyMode === 'medium'
        ? 'hard'
        : null;
  const nextModeCfg = nextMode ? DIFFICULTY_MODES[nextMode] : null;

  const accuracy =
    state.totalAttempts > 0 ? Math.round((state.totalCorrect / state.totalAttempts) * 100) : 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D0317]/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isGrandVictory ? `${modeCfg.label} Mode Complete` : `Tier ${state.activeTier} Complete`
      }
    >
      <div
        className={`w-full max-w-lg rounded-2xl border-2 p-7 sm:p-8 shadow-2xl text-center ${
          darkMode
            ? 'bg-[#1D0632] border-[#D4A437]/70 text-[#F5F1FA]'
            : 'bg-[#FFFDFA] border-[#D4A437] text-[#2B0938]'
        }`}
      >
        <div
          className={`text-xs font-bold tracking-wider mb-2 ${
            darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
          }`}
        >
          {isGrandVictory
            ? `${modeCfg.label.toUpperCase()} MODE COMPLETE · ${modeCfg.totalSegments} SEGMENTS`
            : `TIER ${state.activeTier} RING LOCKED`}
        </div>
        <h2 className="gt-font-display text-3xl font-bold">
          {isGrandVictory
            ? state.difficultyMode === 'hard'
              ? 'Grand XXL Masterpiece'
              : `${modeCfg.label} Cake Complete`
            : `${cfg.name} Complete`}
        </h2>
        <p className={`text-sm mt-2 leading-relaxed ${darkMode ? 'text-[#CEBBE3]' : 'text-[#5C3475]'}`}>
          {isGrandVictory
            ? `Every segment across all ${modeCfg.tierChain.length} concentric tiers (up to the ${modeCfg.topSegments}-segment ring) is locked cleanly in place.`
            : `All ${cfg.segmentCount} segments of the ${cfg.name} tier have been integrated into the cake wheel.`}
        </p>

        {/* Quantitative Breakdown */}
        <div
          className={`grid grid-cols-3 gap-3 my-6 py-4 border-t border-b ${
            darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/40'
          }`}
        >
          <div>
            <div className={`text-xs ${darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'}`}>
              Pure Solves
            </div>
            <div
              className={`gt-font-mono-num text-xl font-bold mt-1 ${
                darkMode ? 'text-emerald-300' : 'text-emerald-700'
              }`}
            >
              {progress.pureSolves}/{cfg.segmentCount}
            </div>
          </div>
          <div>
            <div className={`text-xs ${darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'}`}>
              Total Score
            </div>
            <div
              className={`gt-font-mono-num text-xl font-bold mt-1 ${
                darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
              }`}
            >
              {state.totalScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className={`text-xs ${darkMode ? 'text-[#B29BC8]' : 'text-[#6E4E86]'}`}>
              Accuracy
            </div>
            <div className="gt-font-mono-num text-xl font-bold mt-1">{accuracy}%</div>
          </div>
        </div>

        {/* Next Tier or Next Difficulty Preview */}
        {!isGrandVictory && nextCfg && (
          <div
            className={`mb-6 px-4 py-3 rounded-xl border text-left ${
              darkMode
                ? 'bg-[#290B44] border-[#D4A437]/30'
                : 'bg-[#F5EEFA] border-[#D4A437]/45'
            }`}
          >
            <div
              className={`text-xs font-bold ${darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'}`}
            >
              Next Up: Tier {nextCfg.tier} · {nextCfg.name} ({nextCfg.segmentCount} Segments)
            </div>
            <div className={`text-xs mt-1 ${darkMode ? 'text-[#D0BFE3]' : 'text-[#5C3475]'}`}>
              {nextCfg.subtitle}
            </div>
          </div>
        )}

        {isGrandVictory && nextModeCfg && (
          <div
            className={`mb-6 px-4 py-3 rounded-xl border text-left ${
              darkMode
                ? 'bg-[#290B44] border-[#D4A437]/30'
                : 'bg-[#F5EEFA] border-[#D4A437]/45'
            }`}
          >
            <div
              className={`text-xs font-bold ${darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'}`}
            >
              Ready for More? {nextModeCfg.label} Mode ({nextModeCfg.topSegments} Segments)
            </div>
            <div className={`text-xs mt-1 ${darkMode ? 'text-[#D0BFE3]' : 'text-[#5C3475]'}`}>
              {nextModeCfg.summary}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          {!isGrandVictory && nextTier && nextCfg ? (
            <button
              type="button"
              onClick={() => onAdvanceTier(nextTier)}
              className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
            >
              Advance to Tier {nextTier} ({nextCfg.segmentCount})
            </button>
          ) : nextMode && nextModeCfg ? (
            <button
              type="button"
              onClick={() => onStepUpDifficulty(nextMode)}
              className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
            >
              Step Up to {nextModeCfg.label} ({nextModeCfg.topSegments})
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
            >
              Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className={`w-full sm:w-auto px-4 py-3 rounded-lg text-sm font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              darkMode
                ? 'bg-[#2C0C4A] hover:bg-[#3C1263] text-[#F6C915] border-[#D4A437]/40'
                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#4A1259] border-[#D4A437]/55'
            }`}
          >
            <Trophy className="w-4 h-4 text-[#D4A437]" />
            <span>Leaderboard</span>
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className={`w-full sm:w-auto px-4 py-3 rounded-lg text-sm font-semibold border cursor-pointer whitespace-nowrap ${
              darkMode
                ? 'bg-[#23083B] hover:bg-[#310D52] text-[#DFD1EE] border-[#D4A437]/25'
                : 'bg-white hover:bg-[#F5EEFA] text-[#4A1259] border-[#D4A437]/45'
            }`}
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
