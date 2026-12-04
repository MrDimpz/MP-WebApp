import { Lock, Star, Unlock, X, Check } from 'lucide-react';
import {
  LEVELS,
  TIER_META,
  getTotalStars,
  isLevelUnlocked,
  isTierUnlocked,
  type DifficultyTierId,
  type LevelConfig,
  type ProgressionState,
} from '../game/levels';

interface ProgressionModalProps {
  open: boolean;
  darkMode: boolean;
  currentLevelId: number;
  progression: ProgressionState;
  onClose: () => void;
  onSelectLevel: (level: LevelConfig) => void;
  onToggleSandbox: () => void;
}

const TIERS: DifficultyTierId[] = [1, 2, 3];

export function ProgressionModal({
  open,
  darkMode,
  currentLevelId,
  progression,
  onClose,
  onSelectLevel,
  onToggleSandbox,
}: ProgressionModalProps) {
  if (!open) return null;

  const totalStars = getTotalStars(progression);
  const maxStars = LEVELS.length * 3;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F031A]/82 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Level Progression and Difficulty Tiers"
    >
      <div
        className={`w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden ${
          darkMode
            ? 'bg-[#1B062E] border-[#D4A437]/40 text-[#F5F1FA]'
            : 'bg-[#FFFDFA] border-[#D4A437]/60 text-[#2B0938]'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-4 px-5 py-4 border-b ${
            darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/30'
          }`}
        >
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight">
              Strata Progression
            </h2>
            <p
              className={`text-xs mt-0.5 font-mono-num ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
              }`}
            >
              {totalStars} / {maxStars} Stars Earned · 3 Difficulty Tiers
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSandbox}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0B46] text-[#F5F1FA] hover:bg-[#3A115C]'
                  : 'border-[#D4A437]/50 bg-[#F6F0FA] text-[#2B0938] hover:bg-[#ECE0F6]'
              }`}
            >
              {progression.sandboxUnlocked ? (
                <>
                  <Unlock className="w-3.5 h-3.5 text-[#F6C915]" />
                  <span>All Unlocked</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 opacity-70" />
                  <span>Unlock All</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close progression menu"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                darkMode
                  ? 'text-[#CBB9DF] hover:text-white hover:bg-white/10'
                  : 'text-[#6B4C80] hover:text-[#2B0938] hover:bg-[#2B0938]/8'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tier & Level List */}
        <div className="flex-1 overflow-y-auto strata-scroll px-5 py-4 space-y-6">
          {TIERS.map((tierId) => {
            const meta = TIER_META[tierId];
            const tierOpen = isTierUnlocked(tierId, progression);
            const tierLevels = LEVELS.filter((l) => l.tier === tierId);
            const tierHeadingColor = !tierOpen
              ? darkMode
                ? '#7E6896'
                : '#9A86AB'
              : tierId === 2 && !darkMode
              ? '#9E6E04'
              : meta.accentHex;

            return (
              <section key={tierId} className="space-y-3">
                {/* Tier Heading & Mechanics Spec */}
                <div
                  className={`flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 pb-2 border-b ${
                    darkMode ? 'border-white/[0.08]' : 'border-[#2B0938]/12'
                  }`}
                >
                  <div>
                    <h3
                      className="font-display text-sm font-bold tracking-tight"
                      style={{ color: tierHeadingColor }}
                    >
                      {meta.name}
                    </h3>
                    <p
                      className={`text-xs mt-0.5 ${
                        darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
                      }`}
                    >
                      {meta.subtitle}
                    </p>
                  </div>
                  <div
                    className={`text-[11px] font-mono-num shrink-0 ${
                      darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
                    }`}
                  >
                    {!tierOpen ? (
                      <span className="inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        Needs {meta.requiredStarsToUnlock} stars
                      </span>
                    ) : (
                      <span>
                        {meta.minWordLengthLabel} · {meta.timeRuleLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Physics rules line */}
                <p
                  className={`text-xs ${
                    darkMode ? 'text-[#9F88B8]' : 'text-[#6B4C80]'
                  }`}
                >
                  Physics:{' '}
                  <span
                    className={
                      darkMode
                        ? 'text-[#EFE6FA] font-medium'
                        : 'text-[#2B0938] font-medium'
                    }
                  >
                    {meta.physicsRuleLabel}
                  </span>
                </p>

                {/* 3 Levels Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {tierLevels.map((lvl) => {
                    const unlocked = isLevelUnlocked(lvl.id, progression);
                    const rec = progression.records[lvl.id];
                    const isCurrent = lvl.id === currentLevelId;
                    const obstacleLabels =
                      lvl.obstacles.length > 0
                        ? Array.from(new Set(lvl.obstacles.map((o) => o.label))).join(', ')
                        : 'Static plinth';

                    const cardClass = !unlocked
                      ? darkMode
                        ? 'bg-[#140423] border-white/[0.06] opacity-55 cursor-not-allowed'
                        : 'bg-[#F3EDF8] border-[#2B0938]/10 opacity-60 cursor-not-allowed'
                      : isCurrent
                      ? darkMode
                        ? 'bg-[#310E4E] border-[#F6C915] shadow-[0_0_0_1px_rgba(246,201,21,0.35)] cursor-pointer'
                        : 'bg-[#FFF9E6] border-[#D4A437] shadow-[0_0_0_1px_rgba(212,164,55,0.45)] cursor-pointer'
                      : darkMode
                      ? 'bg-[#24093B] border-[#D4A437]/25 hover:border-[#F6C915]/60 hover:bg-[#2F0D4C] cursor-pointer'
                      : 'bg-[#F9F4FD] border-[#2B0938]/14 hover:border-[#D4A437] hover:bg-[#F3E9FA] cursor-pointer';

                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          onSelectLevel(lvl);
                          onClose();
                        }}
                        className={`text-left p-3.5 rounded-xl border transition-colors min-h-[104px] flex flex-col justify-between ${cardClass}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-mono-num text-[11px] font-semibold ${
                                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
                              }`}
                            >
                              0{lvl.id}
                            </span>
                            {unlocked ? (
                              <div
                                className="flex items-center gap-0.5"
                                aria-label={`${rec?.stars ?? 0} of 3 stars`}
                              >
                                {[1, 2, 3].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3.5 h-3.5 ${
                                      (rec?.stars ?? 0) >= s
                                        ? 'fill-[#F6C915] text-[#D4A437]'
                                        : darkMode
                                        ? 'text-[#4B266B]'
                                        : 'text-[#D6C6E4]'
                                    }`}
                                  />
                                ))}
                              </div>
                            ) : (
                              <Lock className="w-3.5 h-3.5 opacity-60" />
                            )}
                          </div>
                          <div className="font-display text-sm font-bold mt-1 flex items-center gap-1.5">
                            <span className="truncate">{lvl.name}</span>
                            {rec?.completed && (
                              <Check className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                            )}
                          </div>
                          <p
                            className={`text-[11px] mt-1 line-clamp-2 leading-snug ${
                              darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
                            }`}
                          >
                            {obstacleLabels}
                          </p>
                        </div>

                        <div
                          className={`mt-2.5 pt-2 border-t flex items-center justify-between text-[11px] font-mono-num ${
                            darkMode
                              ? 'border-white/[0.08] text-[#CBB9DF]'
                              : 'border-[#2B0938]/10 text-[#6B4C80]'
                          }`}
                        >
                          <span>{lvl.timeLimitSec}s</span>
                          <span>Goal {lvl.targetScore}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
