import { Check, ChevronRight, Eye, RefreshCw, X } from 'lucide-react';
import { FACE_ORDER, FACE_PALETTES } from '../data/wordDictionaries';
import { CubeStatusSnapshot, FaceId } from '../types/cube';

interface WordsDrawerProps {
  open: boolean;
  puzzleTitle: string;
  status: CubeStatusSnapshot | null;
  darkMode: boolean;
  onClose: () => void;
  onFocusFace: (normal: [number, number, number]) => void;
  onCyclePuzzleSet: () => void;
  disabled: boolean;
}

export function WordsDrawer({
  open,
  puzzleTitle,
  status,
  darkMode,
  onClose,
  onFocusFace,
  onCyclePuzzleSet,
  disabled,
}: WordsDrawerProps) {
  const handleSelectFace = (normal: [number, number, number], closeOnMobile: boolean) => {
    onFocusFace(normal);
    if (closeOnMobile && typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose();
    }
  };

  const mutedText = darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]';

  return (
    <>
      {/* Mobile Backdrop Scrim (< md) */}
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-[#10031C]/65 md:hidden"
        />
      )}

      {/* Slide-Up Bottom Sheet on mobile (< md), Right Drawer on desktop (>= md) */}
      <aside
        aria-label="Target words panel"
        className={`fixed z-40 flex flex-col border transition-transform duration-200 ease-out
          inset-x-0 bottom-0 max-h-[76dvh] rounded-t-3xl border-b-0 lc-pb-safe
          md:inset-x-auto md:top-[76px] md:right-5 md:bottom-24 md:max-h-none md:w-[282px] md:rounded-2xl md:border-b md:pb-0 md:z-20
          ${
            darkMode
              ? 'border-[#D4A437]/45 bg-[#200735]/96 text-[#F5F1FA] shadow-[0_18px_42px_rgba(12,2,22,0.7),inset_0_1px_0_rgba(246,201,21,0.12)]'
              : 'border-[#D4A437]/65 bg-[#FFFDFA]/96 text-[#2B0938] shadow-[0_16px_36px_rgba(43,9,56,0.18)]'
          }
          ${
            open
              ? 'translate-y-0 md:translate-x-0 pointer-events-auto'
              : 'translate-y-full md:translate-y-0 md:translate-x-[calc(100%+28px)] pointer-events-none'
          }`}
      >
        {/* Mobile Sheet Grab Handle */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-[#D4A437]/60" />
        </div>

        {/* Header */}
        <div
          className={`flex items-center justify-between gap-2 border-b px-4 py-2.5 md:py-3 ${
            darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/35'
          }`}
        >
          <div className="min-w-0">
            <h2
              className="text-sm font-extrabold truncate"
              style={{ fontFamily: 'var(--lc-font-display)' }}
            >
              Target Words
            </h2>
            <p className={`text-xs truncate ${mutedText}`}>
              {puzzleTitle} · {status ? `${status.solvedRowCount}/${status.totalRows}` : '0/0'}{' '}
              complete
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={disabled}
              onClick={onCyclePuzzleSet}
              title="Switch word set"
              aria-label="Switch to another curated word set"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-40 md:h-8 md:w-8 ${
                darkMode
                  ? 'text-[#FFE47A] hover:bg-[#361057]'
                  : 'text-[#6B4C80] hover:bg-[#EFE5F8]'
              }`}
            >
              <RefreshCw className="h-4 w-4 md:h-3.5 md:w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close target words panel"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer md:h-8 md:w-8 ${
                darkMode
                  ? 'text-[#CBB9DF] hover:bg-[#361057] hover:text-white'
                  : 'text-[#6B4C80] hover:bg-[#EFE5F8] hover:text-[#2B0938]'
              }`}
            >
              <X className="h-4 w-4 md:hidden" />
              <ChevronRight className="hidden h-4 w-4 md:block" />
            </button>
          </div>
        </div>

        {/* Six Color-Coded Faces */}
        <div className="lc-drawer-scroll flex-1 overflow-y-auto px-3.5 py-3">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-1 md:gap-3">
            {FACE_ORDER.map((faceId: FaceId) => {
              const pal = FACE_PALETTES[faceId];
              const progress = status?.faces[faceId];
              const words = progress?.words ?? [];
              const solvedRows = progress?.solvedRows ?? [];
              const faceSolved = progress?.faceSolved ?? false;

              return (
                <div
                  key={faceId}
                  className={`rounded-xl border px-3 py-2.5 transition-colors md:rounded-lg ${
                    faceSolved
                      ? darkMode
                        ? 'border-emerald-400/50 bg-emerald-500/12'
                        : 'border-emerald-600/50 bg-emerald-500/10'
                      : darkMode
                        ? 'border-[#D4A437]/25 bg-[#150424]/75'
                        : 'border-[#D4A437]/40 bg-[#F8F3FC]'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px] ring-1 ring-white/25"
                        style={{ backgroundColor: pal.swatchHex }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-bold truncate">{pal.name}</span>
                      <span className={`hidden text-[11px] whitespace-nowrap md:inline ${mutedText}`}>
                        {pal.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectFace(progress?.currentWorldNormal ?? pal.normal, true)
                      }
                      title={`Focus camera on ${pal.name} face`}
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        darkMode
                          ? 'text-[#FFE47A] hover:bg-[#361057]'
                          : 'text-[#6B21A8] hover:bg-[#EBDDF8]'
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      <span>View</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    {words.map((word, idx) => {
                      const solved = Boolean(solvedRows[idx]);
                      return (
                        <div
                          key={`${faceId}-${idx}`}
                          className={`flex items-center justify-between rounded-md px-2 py-1 transition-colors ${
                            solved
                              ? darkMode
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-emerald-500/15 text-emerald-800'
                              : ''
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-mono text-[10px] tabular-nums ${mutedText}`}
                              style={{ fontFamily: 'var(--lc-font-mono)' }}
                            >
                              {idx + 1}
                            </span>
                            <span
                              className={`font-mono text-xs font-bold tracking-[0.16em] md:tracking-[0.22em] ${
                                solved
                                  ? darkMode
                                    ? 'text-emerald-200'
                                    : 'text-emerald-800'
                                  : ''
                              }`}
                              style={{ fontFamily: 'var(--lc-font-mono)' }}
                            >
                              {word}
                            </span>
                          </div>
                          {solved ? (
                            <span
                              className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                                darkMode
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-emerald-600/20 text-emerald-700'
                              }`}
                              aria-label={`${word} completed`}
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          ) : (
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                darkMode ? 'bg-[#5A2D7C]' : 'bg-[#D6C2E8]'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Tip */}
        <div
          className={`border-t px-4 py-2.5 text-[11px] leading-relaxed ${
            darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/35'
          } ${mutedText}`}
        >
          Tap View on any face to rotate the cube directly to it. Underlines mark the bottom of
          every letter.
        </div>
      </aside>
    </>
  );
}
