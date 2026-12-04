import { X, Sparkles } from 'lucide-react';
import { TIER_META, type LevelConfig } from '../game/levels';
import type { WordEntry } from '../game/StrataEngine';

interface WordsDrawerProps {
  open: boolean;
  darkMode: boolean;
  level: LevelConfig;
  wordsFound: WordEntry[];
  onClose: () => void;
}

export function WordsDrawer({
  open,
  darkMode,
  level,
  wordsFound,
  onClose,
}: WordsDrawerProps) {
  if (!open) return null;

  const tier = TIER_META[level.tier];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F031A]/80 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Level Brief and Words Found"
    >
      <div
        className={`w-full sm:max-w-md max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden ${
          darkMode
            ? 'bg-[#1B062E] border-[#D4A437]/40 text-[#F5F1FA]'
            : 'bg-[#FFFDFA] border-[#D4A437]/60 text-[#2B0938]'
        }`}
      >
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/30'
          }`}
        >
          <div>
            <h2 className="font-display text-base font-bold">
              0{level.id}. {level.name}
            </h2>
            <p
              className={`text-xs mt-0.5 ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
              }`}
            >
              {tier.name} · Min {level.minWordLength} letters
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level details"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg cursor-pointer transition-colors ${
              darkMode
                ? 'text-[#CBB9DF] hover:text-white hover:bg-white/10'
                : 'text-[#6B4C80] hover:text-[#2B0938] hover:bg-[#2B0938]/8'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto strata-scroll px-5 py-4 space-y-5">
          {/* Level Brief */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4A437]">
              Stage Mechanics
            </h3>
            <p
              className={`text-xs leading-relaxed ${
                darkMode ? 'text-[#D7C6EA]' : 'text-[#55386B]'
              }`}
            >
              {level.description}
            </p>
            <div
              className={`text-xs pt-1 font-mono-num ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
              }`}
            >
              Goal: {level.targetScore} pts · {level.timeLimitSec}s ·{' '}
              {level.obstacles.length > 0
                ? Array.from(new Set(level.obstacles.map((o) => o.label))).join(', ')
                : 'Static architectural plinth'}
            </div>
          </div>

          {/* Touch & Physics Controls Guide */}
          <div
            className={`space-y-1.5 pt-3 border-t ${
              darkMode ? 'border-white/[0.08]' : 'border-[#2B0938]/10'
            }`}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4A437]">
              Controls
            </h3>
            <ul
              className={`text-xs space-y-1.5 leading-relaxed ${
                darkMode ? 'text-[#CBB9DF]' : 'text-[#55386B]'
              }`}
            >
              <li>
                <span className="font-semibold">Tap a tile:</span> Snap into or out of the 3D magnetic word tray.
              </li>
              <li>
                <span className="font-semibold">Drag a tile or iron weight:</span> Physically collide, push blockers aside, or drop directly onto the front tray.
              </li>
              <li>
                <span className="font-semibold">Drag empty table / pinch:</span> Orbit and zoom around the 3D layers.
              </li>
              <li>
                <span className="font-semibold">Keyboard:</span> Type letters, Backspace, Enter to submit, Space to jostle, Tab to separate layers.
              </li>
            </ul>
          </div>

          {/* Discovered Words */}
          <div
            className={`space-y-2 pt-3 border-t ${
              darkMode ? 'border-white/[0.08]' : 'border-[#2B0938]/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4A437]">
                Discovered Anagrams ({wordsFound.length})
              </h3>
              <span
                className={`text-[11px] font-mono-num ${
                  darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]'
                }`}
              >
                Target {level.targetWordsCount}+ words
              </span>
            </div>

            {wordsFound.length === 0 ? (
              <p
                className={`text-xs py-3 ${
                  darkMode ? 'text-[#9F88B8]' : 'text-[#7A618D]'
                }`}
              >
                No words submitted yet. Tap or drag tiles to build your first anagram.
              </p>
            ) : (
              <div
                className={`divide-y rounded-xl px-3.5 border ${
                  darkMode
                    ? 'divide-white/[0.07] bg-[#24093B] border-[#D4A437]/20'
                    : 'divide-[#2B0938]/10 bg-[#F6F0FA] border-[#D4A437]/35'
                }`}
              >
                {wordsFound.map((entry, idx) => (
                  <div
                    key={`${entry.word}-${idx}`}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold tracking-wide">
                        {entry.word}
                      </span>
                      {entry.isAnchor && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            darkMode ? 'text-[#F6C915]' : 'text-[#9E6E04]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          Anchor
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono-num font-bold ${
                        darkMode ? 'text-[#34D399]' : 'text-[#059669]'
                      }`}
                    >
                      +{entry.score}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
