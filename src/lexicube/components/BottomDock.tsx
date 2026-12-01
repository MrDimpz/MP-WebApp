import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Lightbulb,
  Play,
  Redo2,
  Shuffle,
  SlidersHorizontal,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Axis, CubeSize, FaceId, MoveHint, SliceMove } from '../types/cube';

interface BottomDockProps {
  size: CubeSize;
  canUndo: boolean;
  canRedo: boolean;
  canHint: boolean;
  activeHint: MoveHint | null;
  stepsRemaining: number;
  solvedWords: number;
  totalWords: number;
  drawerOpen: boolean;
  disabled: boolean;
  soundEnabled: boolean;
  darkMode: boolean;
  onScramble: () => void;
  onToggleDrawer: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onRequestHint: () => void;
  onApplyHint: () => void;
  onDismissHint: () => void;
  onQuickMove: (move: SliceMove) => void;
  onResetCamera: () => void;
  onToggleSound: () => void;
}

interface FaceButtonDef {
  id: FaceId;
  label: string;
  axis: Axis;
  cwDir: 1 | -1;
  outerLayer: (size: CubeSize) => number;
}

const FACE_BUTTONS: FaceButtonDef[] = [
  { id: 'U', label: 'Top', axis: 'y', cwDir: -1, outerLayer: (s) => s - 1 },
  { id: 'D', label: 'Bottom', axis: 'y', cwDir: 1, outerLayer: () => 0 },
  { id: 'L', label: 'Left', axis: 'x', cwDir: 1, outerLayer: () => 0 },
  { id: 'R', label: 'Right', axis: 'x', cwDir: -1, outerLayer: (s) => s - 1 },
  { id: 'F', label: 'Front', axis: 'z', cwDir: -1, outerLayer: (s) => s - 1 },
  { id: 'B', label: 'Back', axis: 'z', cwDir: 1, outerLayer: () => 0 },
];

export function BottomDock({
  size,
  canUndo,
  canRedo,
  canHint,
  activeHint,
  stepsRemaining,
  solvedWords,
  totalWords,
  drawerOpen,
  disabled,
  soundEnabled,
  darkMode,
  onScramble,
  onToggleDrawer,
  onUndo,
  onRedo,
  onRequestHint,
  onApplyHint,
  onDismissHint,
  onQuickMove,
  onResetCamera,
  onToggleSound,
}: BottomDockProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [showTurns, setShowTurns] = useState(false);
  const [counterClockwise, setCounterClockwise] = useState(false);
  const [innerDepth, setInnerDepth] = useState(0);

  const maxDepth = size === 3 ? 1 : size === 4 ? 1 : 2;
  const effectiveDepth = Math.min(innerDepth, maxDepth);

  const triggerFaceTurn = (def: FaceButtonDef) => {
    const baseLayer = def.outerLayer(size);
    const layer = baseLayer === 0 ? effectiveDepth : baseLayer - effectiveDepth;
    const dir = (counterClockwise ? -def.cwDir : def.cwDir) as 1 | -1;
    onQuickMove({ axis: def.axis, layer, dir });
  };

  const dockSurface = darkMode
    ? 'border-[#D4A437]/45 bg-[#200735]/96 text-[#F5F1FA] shadow-[0_14px_36px_rgba(12,2,22,0.6),inset_0_1px_0_rgba(246,201,21,0.12)]'
    : 'border-[#D4A437]/65 bg-[#FFFDFA]/96 text-[#2B0938] shadow-[0_12px_30px_rgba(43,9,56,0.16)]';

  const btnBase = darkMode
    ? 'border-[#D4A437]/35 bg-[#310E4E]/90 text-[#F5F1FA] hover:bg-[#3F1364] hover:border-[#F6C915]/60'
    : 'border-[#D4A437]/50 bg-[#F6F0FA] text-[#2B0938] hover:bg-[#ECE1F7]';

  const trackSurface = darkMode
    ? 'border-[#D4A437]/35 bg-[#140423]'
    : 'border-[#D4A437]/45 bg-[#EFE6F7]';

  const mutedText = darkMode ? 'text-[#CBB9DF]' : 'text-[#6B4C80]';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center md:bottom-4 md:px-3">
      {/* Active Optimal Hint Guidance Banner */}
      {activeHint && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-auto mx-2.5 mb-2 flex w-[calc(100%-20px)] max-w-[640px] items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 md:mx-0 md:mb-2.5 md:w-auto md:px-4 ${
            darkMode
              ? 'border-[#F6C915]/70 bg-[#270A40]/98 text-[#F8F4FF] shadow-[0_12px_32px_rgba(12,2,22,0.7),inset_0_1px_0_rgba(246,201,21,0.28)]'
              : 'border-[#D4A437] bg-[#FFFDF5]/98 text-[#2B0938] shadow-[0_12px_28px_rgba(43,9,56,0.2)]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md px-2 font-mono text-xs font-extrabold ring-1 ${
                darkMode
                  ? 'bg-[#F6C915]/20 text-[#FFE47A] ring-[#F6C915]/55'
                  : 'bg-[#F6C915]/30 text-[#2B0938] ring-[#D4A437]'
              }`}
              style={{ fontFamily: 'var(--lc-font-mono)' }}
            >
              {activeHint.notation}
            </span>
            <div className="min-w-0 text-left">
              <p className="text-xs font-bold truncate">{activeHint.description}</p>
              <p
                className={`font-mono text-[11px] tabular-nums ${
                  darkMode ? 'text-[#FFE47A]/90' : 'text-[#8A6100]'
                }`}
                style={{ fontFamily: 'var(--lc-font-mono)' }}
              >
                {activeHint.stepsRemaining}{' '}
                {activeHint.stepsRemaining === 1 ? 'move' : 'moves'} to solve
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={disabled}
              onClick={onApplyHint}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#F6C915] px-3 text-xs font-extrabold text-[#1A052A] transition-colors hover:bg-[#FFE066] active:bg-[#E2B50F] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 md:min-h-0 md:h-8"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Apply</span>
            </button>
            <button
              type="button"
              onClick={onDismissHint}
              aria-label="Dismiss hint"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer md:h-8 md:w-8 ${
                darkMode
                  ? 'text-[#CBB9DF] hover:bg-[#3A125C] hover:text-white'
                  : 'text-[#6B4C80] hover:bg-[#EFE5F8] hover:text-[#2B0938]'
              }`}
            >
              <X className="h-4 w-4 md:h-3.5 md:w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Expandable Quick-Turns & Tools Tray (< md) */}
      {showTurns && (
        <div
          className={`pointer-events-auto mx-2.5 mb-2 w-[calc(100%-20px)] rounded-2xl border p-3 md:hidden ${dockSurface}`}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className={`flex items-center rounded-lg border p-0.5 text-xs ${trackSurface}`}>
              <button
                type="button"
                onClick={() => setInnerDepth(0)}
                className={`min-h-[34px] rounded-md px-2.5 font-bold transition-colors whitespace-nowrap ${
                  effectiveDepth === 0
                    ? 'bg-[#F6C915] text-[#1A052A]'
                    : mutedText
                }`}
              >
                Outer
              </button>
              <button
                type="button"
                onClick={() => setInnerDepth(1)}
                className={`min-h-[34px] rounded-md px-2.5 font-bold transition-colors whitespace-nowrap ${
                  effectiveDepth === 1
                    ? 'bg-[#F6C915] text-[#1A052A]'
                    : mutedText
                }`}
              >
                {size === 3 ? 'Mid' : 'Inner 1'}
              </button>
              {size === 5 && (
                <button
                  type="button"
                  onClick={() => setInnerDepth(2)}
                  className={`min-h-[34px] rounded-md px-2.5 font-bold transition-colors whitespace-nowrap ${
                    effectiveDepth === 2
                      ? 'bg-[#F6C915] text-[#1A052A]'
                      : mutedText
                  }`}
                >
                  Ctr
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCounterClockwise((v) => !v)}
                className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  counterClockwise
                    ? 'border-[#F6C915] bg-[#F6C915]/20 text-[#F6C915]'
                    : btnBase
                }`}
              >
                {counterClockwise ? "CCW (')" : 'CW'}
              </button>
              <button
                type="button"
                onClick={() => setShowTurns(false)}
                aria-label="Close quick turns"
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${mutedText}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {FACE_BUTTONS.map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={disabled}
                onClick={() => triggerFaceTurn(btn)}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold disabled:opacity-40 whitespace-nowrap ${btnBase}`}
              >
                <span>
                  {btn.id}
                  {counterClockwise ? "'" : ''}
                </span>
                <span className={`text-[11px] font-normal ${mutedText}`}>{btn.label}</span>
              </button>
            ))}
          </div>

          <div
            className={`mt-2.5 grid grid-cols-3 gap-2 border-t pt-2.5 ${
              darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/35'
            }`}
          >
            <button
              type="button"
              disabled={disabled || !canRedo}
              onClick={onRedo}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold disabled:opacity-35 ${btnBase}`}
            >
              <Redo2 className="h-4 w-4" />
              <span>Redo</span>
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${btnBase}`}
            >
              <Compass className="h-4 w-4" />
              <span>Center</span>
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${btnBase}`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-[#F6C915]" />
                  <span>Sound</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 opacity-55" />
                  <span className={mutedText}>Muted</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb Bar (< md): 5 evenly distributed 48px thumb targets */}
      <nav
        aria-label="Mobile cube controls"
        className={`pointer-events-auto w-full border-t px-1.5 pt-1.5 lc-pb-safe md:hidden ${
          darkMode
            ? 'border-[#D4A437]/40 bg-[#1B062E]/96 text-[#F5F1FA]'
            : 'border-[#D4A437]/60 bg-[#FFFDFA]/96 text-[#2B0938]'
        }`}
      >
        <div className="grid grid-cols-5 items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={onScramble}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors disabled:opacity-40 ${
              darkMode
                ? 'bg-[#F6C915]/20 text-[#F6C915] active:bg-[#F6C915]/30'
                : 'bg-[#F6C915]/30 text-[#2B0938] active:bg-[#F6C915]/45'
            }`}
          >
            <Shuffle className="h-5 w-5" />
            <span className="text-[10px] font-extrabold tracking-tight whitespace-nowrap">
              Scramble
            </span>
          </button>

          <button
            type="button"
            disabled={disabled || !canUndo}
            onClick={onUndo}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors disabled:opacity-35"
          >
            <Undo2 className="h-5 w-5" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">Undo</span>
          </button>

          <button
            type="button"
            disabled={disabled || !canHint}
            onClick={onRequestHint}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors disabled:opacity-35 ${
              activeHint
                ? 'bg-[#F6C915]/25 text-[#F6C915]'
                : darkMode
                  ? 'text-[#FFE47A]'
                  : 'text-[#9A6D00]'
            }`}
          >
            <Lightbulb className="h-5 w-5" />
            <span className="text-[10px] font-bold tracking-tight whitespace-nowrap tabular-nums">
              {canHint && stepsRemaining > 0 ? `Hint (${stepsRemaining})` : 'Hint'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowTurns((v) => !v)}
            aria-expanded={showTurns}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              showTurns
                ? darkMode
                  ? 'bg-[#3A125C] text-[#F6C915]'
                  : 'bg-[#ECE0F8] text-[#2B0938]'
                : ''
            }`}
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
              Turns
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDrawer}
            aria-expanded={drawerOpen}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              drawerOpen
                ? darkMode
                  ? 'bg-[#3A125C] text-[#F6C915]'
                  : 'bg-[#ECE0F8] text-[#2B0938]'
                : ''
            }`}
          >
            <BookOpen className="h-5 w-5" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap tabular-nums">
              {solvedWords}/{totalWords}
            </span>
          </button>
        </div>
      </nav>

      {/* Desktop Collapse Toggle Tab (>= md) */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className={`pointer-events-auto mb-1 hidden items-center gap-1 rounded-t-lg border border-b-0 px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer md:inline-flex ${
          darkMode
            ? 'border-[#D4A437]/40 bg-[#200735]/94 text-[#D6C6E8] hover:text-[#FFE47A]'
            : 'border-[#D4A437]/60 bg-[#FFFDFA]/94 text-[#5A3673] hover:text-[#2B0938]'
        }`}
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3 w-3" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3 w-3" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Desktop Collapsible Control Dock (>= md) */}
      <div
        className={`pointer-events-auto hidden w-full max-w-[min(700px,94vw)] transition-all duration-200 ease-out md:block ${
          collapsed
            ? 'translate-y-6 opacity-0 pointer-events-none h-0 overflow-hidden'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className={`rounded-2xl border px-3.5 py-2.5 ${dockSurface}`}>
          {showTurns && (
            <div
              className={`mb-2.5 border-b pb-2.5 ${
                darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/35'
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className={`text-[11px] font-medium ${mutedText}`}>
                  Quick Slice Turns (Keys: U D L R F B · Shift = CCW)
                </span>
                <div className="flex items-center gap-2">
                  <div
                    className={`flex items-center rounded-md border p-0.5 text-[11px] ${trackSurface}`}
                  >
                    <button
                      type="button"
                      onClick={() => setInnerDepth(0)}
                      className={`rounded px-2 py-0.5 font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        effectiveDepth === 0 ? 'bg-[#F6C915] text-[#1A052A]' : mutedText
                      }`}
                    >
                      Outer
                    </button>
                    <button
                      type="button"
                      onClick={() => setInnerDepth(1)}
                      className={`rounded px-2 py-0.5 font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        effectiveDepth === 1 ? 'bg-[#F6C915] text-[#1A052A]' : mutedText
                      }`}
                    >
                      {size === 3 ? 'Middle' : 'Inner 1'}
                    </button>
                    {size === 5 && (
                      <button
                        type="button"
                        onClick={() => setInnerDepth(2)}
                        className={`rounded px-2 py-0.5 font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          effectiveDepth === 2 ? 'bg-[#F6C915] text-[#1A052A]' : mutedText
                        }`}
                      >
                        Center
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCounterClockwise((v) => !v)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                      counterClockwise
                        ? 'border-[#F6C915] bg-[#F6C915]/20 text-[#F6C915]'
                        : btnBase
                    }`}
                  >
                    {counterClockwise ? "CCW (')" : 'CW'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {FACE_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => triggerFaceTurn(btn)}
                    className={`flex h-8 items-center justify-center rounded-lg border px-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${btnBase}`}
                  >
                    {btn.id}
                    {counterClockwise ? "'" : ''}
                    <span className={`ml-1 text-[10px] font-normal ${mutedText}`}>
                      {btn.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary Desktop Action Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={disabled || !canUndo}
                onClick={onUndo}
                title="Undo last move (Ctrl+Z)"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 ${btnBase}`}
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo</span>
              </button>

              <button
                type="button"
                disabled={disabled || !canRedo}
                onClick={onRedo}
                title="Redo move (Ctrl+Y)"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 ${btnBase}`}
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span>Redo</span>
              </button>

              <button
                type="button"
                disabled={disabled || !canHint}
                onClick={onRequestHint}
                title="Show next optimal move by reversing scramble history (Key: ?)"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 ${
                  activeHint
                    ? 'border-[#F6C915] bg-[#F6C915]/25 text-[#FFE47A]'
                    : darkMode
                      ? 'border-[#F6C915]/55 bg-[#F6C915]/14 text-[#FFE47A] hover:bg-[#F6C915]/24'
                      : 'border-[#D4A437] bg-[#F6C915]/20 text-[#2B0938] hover:bg-[#F6C915]/35'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 text-[#F6C915]" />
                <span>Hint</span>
                {canHint && stepsRemaining > 0 && (
                  <span
                    className="font-mono text-[11px] opacity-85 tabular-nums"
                    style={{ fontFamily: 'var(--lc-font-mono)' }}
                  >
                    ({stepsRemaining})
                  </span>
                )}
              </button>
            </div>

            <span className={`hidden text-[11px] lg:inline whitespace-nowrap ${mutedText}`}>
              Drag tiles to turn slices · Drag backdrop to orbit
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTurns((v) => !v)}
                aria-expanded={showTurns}
                title="Toggle quick-turn controls"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showTurns
                    ? darkMode
                      ? 'border-[#F6C915]/70 bg-[#F6C915]/18 text-[#FFE47A]'
                      : 'border-[#B8860B] bg-[#F6C915]/25 text-[#2B0938]'
                    : btnBase
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Turns</span>
              </button>

              <button
                type="button"
                onClick={onResetCamera}
                title="Center camera view"
                aria-label="Center camera view"
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${btnBase}`}
              >
                <Compass className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${btnBase}`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#F6C915]" />
                ) : (
                  <VolumeX className="h-4 w-4 opacity-50" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
