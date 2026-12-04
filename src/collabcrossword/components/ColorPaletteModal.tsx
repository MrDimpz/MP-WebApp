import React, { useState } from 'react';
import { Check, Lock, LogIn, Palette, RefreshCw, UserMinus, X } from 'lucide-react';
import { COLLAB_COLOR_PALETTE, COLLAB_MAX_PLAYERS, type CollabPaletteColor } from '../data/colorPalette';
import type { CollabPlayerSeat } from '../lib/collabSync';

interface ColorPaletteModalProps {
  isOpen: boolean;
  canDismiss: boolean;
  isSignedIn: boolean;
  currentUserId: string | null;
  seats: CollabPlayerSeat[];
  mySeat: CollabPlayerSeat | null;
  onClaimColor: (colorId: string) => Promise<{ ok: boolean; message?: string }>;
  onReleaseSeat: () => Promise<void>;
  onOpenSignIn: () => void;
  onClose: () => void;
}

export const ColorPaletteModal: React.FC<ColorPaletteModalProps> = ({
  isOpen,
  canDismiss,
  isSignedIn,
  currentUserId,
  seats,
  mySeat,
  onClaimColor,
  onReleaseSeat,
  onOpenSignIn,
  onClose,
}) => {
  const [busyColorId, setBusyColorId] = useState<string | null>(null);
  const [releasing, setReleasing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const seatByColor = new Map<string, CollabPlayerSeat>();
  for (const s of seats) {
    seatByColor.set(s.colorId, s);
  }

  const seatedCount = seats.length;
  const isFull = seatedCount >= COLLAB_MAX_PLAYERS && !mySeat;

  const handleSelect = async (swatch: CollabPaletteColor) => {
    setErrorMsg(null);
    if (!isSignedIn) {
      onOpenSignIn();
      return;
    }
    const existing = seatByColor.get(swatch.id);
    if (existing && existing.userId !== currentUserId) {
      return;
    }
    if (mySeat?.colorId === swatch.id) {
      onClose();
      return;
    }
    setBusyColorId(swatch.id);
    try {
      const res = await onClaimColor(swatch.id);
      if (!res.ok) {
        setErrorMsg(res.message || 'Could not claim that ink color.');
      } else {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim color right now.');
    } finally {
      setBusyColorId(null);
    }
  };

  const handleRelease = async () => {
    if (!mySeat) return;
    setErrorMsg(null);
    setReleasing(true);
    try {
      await onReleaseSeat();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not release your seat.');
    } finally {
      setReleasing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5"
      onClick={() => {
        if (canDismiss) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="palette-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-2xl bg-white dark:bg-[#190529] border-2 border-[#D4A437] text-[#2B0938] dark:text-[#F5F3F7] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-purple-200 dark:border-purple-900/70 flex items-start justify-between gap-3 bg-purple-50/70 dark:bg-[#220735]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-700 dark:text-[#F6C915]">
              <Palette className="w-4 h-4 shrink-0" />
              <span>EXCLUSIVE INK PALETTE · {seatedCount} / {COLLAB_MAX_PLAYERS} PLAYERS SEATED</span>
            </div>
            <h2
              id="palette-modal-title"
              className="text-lg sm:text-xl font-extrabold tracking-tight text-[#2B0938] dark:text-white mt-0.5"
            >
              {mySeat ? 'Switch Your Ink Color' : 'Choose Your Font Color to Play'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-purple-200/85 mt-1">
              Every answer you type appears on the shared board in your chosen ink color. Once
              claimed, a color is locked and unusable by anyone else.
            </p>
          </div>

          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close color picker"
              className="p-2 rounded-lg text-[#4a1259] dark:text-purple-200 bg-white dark:bg-[#2d0b44] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sign-in / Error / Full Room Banners */}
        {!isSignedIn && (
          <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-xl bg-[#2B0938] text-white border border-[#D4A437]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <strong className="text-[#F6C915]">Sign in required to join the board.</strong>{' '}
              Sign in with your site account to claim one of the 30 exclusive ink colors and solve
              together in real time.
            </div>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          </div>
        )}

        {isFull && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400/60 text-xs sm:text-sm text-amber-900 dark:text-amber-200 font-medium">
            All 30 color seats are currently claimed. You can still follow the live board and chat
            while waiting for a seat to open!
          </div>
        )}

        {errorMsg && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-400/60 text-xs font-semibold text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* 30-Color Swatch Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            {COLLAB_COLOR_PALETTE.map((swatch) => {
              const owner = seatByColor.get(swatch.id);
              const isMine = !!owner && owner.userId === currentUserId;
              const isTakenByOther = !!owner && !isMine;
              const isBusy = busyColorId === swatch.id;

              return (
                <button
                  key={swatch.id}
                  type="button"
                  disabled={isTakenByOther || busyColorId !== null}
                  onClick={() => void handleSelect(swatch)}
                  className={`relative rounded-xl p-2.5 text-left border-2 transition-all flex flex-col gap-1.5 ${
                    isMine
                      ? 'border-[#F6C915] bg-amber-50/70 dark:bg-[#2c1147] shadow-md cursor-pointer'
                      : isTakenByOther
                      ? 'border-slate-200 dark:border-purple-900/50 bg-slate-100/80 dark:bg-[#140420]/70 opacity-60 cursor-not-allowed'
                      : 'border-purple-200/90 dark:border-purple-800/70 bg-white dark:bg-[#220735] hover:border-[#F6C915] hover:-translate-y-0.5 cursor-pointer'
                  }`}
                >
                  {/* Tile Letter Preview */}
                  <div className="w-full h-11 rounded-lg bg-[#FAF7F0] border border-[#2B0938]/20 flex items-center justify-center gap-1.5 relative overflow-hidden">
                    <span
                      style={{ color: swatch.inkHex }}
                      className="text-lg font-black tracking-widest select-none"
                    >
                      A B C
                    </span>
                    {isMine && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#F6C915] text-[#1D0830] flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    {isTakenByOther && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-slate-700/85 text-white flex items-center justify-center">
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {isBusy && (
                      <span className="absolute inset-0 bg-white/75 flex items-center justify-center">
                        <RefreshCw className="w-4 h-4 text-[#3b0d47] animate-spin" />
                      </span>
                    )}
                  </div>

                  {/* Swatch Name & Owner Status */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        style={{ backgroundColor: swatch.inkHex }}
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                      />
                      <span className="text-[11px] font-bold text-[#2B0938] dark:text-white truncate">
                        {swatch.name}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono truncate mt-0.5">
                      {isMine ? (
                        <span className="font-bold text-amber-700 dark:text-[#F6C915]">
                          Your Ink
                        </span>
                      ) : isTakenByOther ? (
                        <span className="text-slate-500 dark:text-purple-300/70">
                          Taken · {owner.displayName}
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Available
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-purple-200 dark:border-purple-900/70 bg-purple-50/70 dark:bg-[#140420] flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600 dark:text-purple-300">
            {mySeat ? (
              <span>
                Seated with{' '}
                <strong style={{ color: mySeat.colorHex }} className="bg-[#FAF7F0] px-1.5 py-0.5 rounded">
                  {mySeat.displayName}
                </strong>{' '}
                — click any available swatch to switch colors.
              </span>
            ) : (
              <span>Pick any available color above to start typing on the shared board.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {mySeat && (
              <button
                type="button"
                disabled={releasing}
                onClick={() => void handleRelease()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-800/70 cursor-pointer disabled:opacity-50"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>{releasing ? 'Releasing...' : 'Release Seat'}</span>
              </button>
            )}
            {canDismiss && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg text-xs font-extrabold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] cursor-pointer"
              >
                {mySeat ? 'Back to Board' : 'Spectate'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
