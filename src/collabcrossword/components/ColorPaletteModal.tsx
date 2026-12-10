import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Lock, LogIn, Palette, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  COLLAB_COLOR_PALETTE,
  COLLAB_MAX_PLAYERS,
  getCollabColor,
  type CollabPaletteColor,
} from '../data/colorPalette';
import type { CollabPlayerSeat } from '../lib/collabSync';

interface ColorPaletteModalProps {
  isOpen: boolean;
  canDismiss: boolean;
  isSignedIn: boolean;
  currentUserId: string | null;
  seats: CollabPlayerSeat[];
  mySeat: CollabPlayerSeat | null;
  onClaimColor: (colorId: string) => Promise<{ ok: boolean; message?: string }>;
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
  onOpenSignIn,
  onClose,
}) => {
  const [busyColorId, setBusyColorId] = useState<string | null>(null);
  const [pendingSwitchColor, setPendingSwitchColor] = useState<CollabPaletteColor | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingSwitchColor(null);
      setErrorMsg(null);
      setBusyColorId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const seatByColor = new Map<string, CollabPlayerSeat>();
  for (const s of seats) {
    seatByColor.set(s.colorId, s);
  }

  const seatedCount = seats.length;
  const isFull = seatedCount >= COLLAB_MAX_PLAYERS && !mySeat;
  const hasUsedOneTimeChange = Boolean(mySeat?.colorChanged);
  const canSwitchColor = Boolean(mySeat && !hasUsedOneTimeChange);
  const currentPalette = mySeat ? getCollabColor(mySeat.colorId) : null;

  const commitClaim = async (swatch: CollabPaletteColor) => {
    setErrorMsg(null);
    setBusyColorId(swatch.id);
    try {
      const res = await onClaimColor(swatch.id);
      if (!res.ok) {
        setErrorMsg(res.message || 'Could not claim that ink colour.');
      } else {
        setPendingSwitchColor(null);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim colour right now.');
    } finally {
      setBusyColorId(null);
    }
  };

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
    if (hasUsedOneTimeChange) {
      setErrorMsg('You have already used your one-time colour change.');
      return;
    }
    if (canSwitchColor) {
      setPendingSwitchColor(swatch);
      return;
    }
    await commitClaim(swatch);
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
        className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl bg-white dark:bg-[#190529] border-2 border-[#D4A437] text-[#2B0938] dark:text-[#F5F3F7] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-purple-200 dark:border-purple-900/70 flex items-start justify-between gap-3 bg-purple-50/70 dark:bg-[#220735]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-700 dark:text-[#F6C915]">
              <Palette className="w-4 h-4 shrink-0" />
              <span>
                EXCLUSIVE INK PALETTE · {seatedCount} / {COLLAB_MAX_PLAYERS} PLAYERS SEATED
              </span>
            </div>
            <h2
              id="palette-modal-title"
              className="text-lg sm:text-xl font-extrabold tracking-tight text-[#2B0938] dark:text-white mt-0.5"
            >
              {!mySeat
                ? 'Choose Your Font Colour to Play'
                : hasUsedOneTimeChange
                ? 'Ink Palette · Your Colour Is Locked'
                : 'One-Time Colour Change (1 Left)'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-purple-200/85 mt-1">
              {!mySeat
                ? `Pick any of the ${COLLAB_MAX_PLAYERS} distinct ink colours. Every answer you type appears in your colour, and you get one optional colour change later.`
                : hasUsedOneTimeChange
                ? 'Every player receives one colour change per puzzle. Your colour and all of your answers are now locked in.'
                : 'Select a new available colour below to move all of your existing answers on the board to your new ink colour.'}
            </p>
          </div>

          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close colour picker"
              className="p-2 rounded-lg text-[#4a1259] dark:text-purple-200 bg-white dark:bg-[#2d0b44] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sign-in / One-Time Change / Locked / Full Room / Error Banners */}
        {!isSignedIn && (
          <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-xl bg-[#2B0938] text-white border border-[#D4A437]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <strong className="text-[#F6C915]">Sign in required to join the board.</strong>{' '}
              Sign in with your site account to claim one of the {COLLAB_MAX_PLAYERS} exclusive ink
              colours and solve together in real time.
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

        {canSwitchColor && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-400/70 text-xs sm:text-sm text-amber-950 dark:text-amber-100 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0 mt-0.5" />
            <div>
              <strong className="font-extrabold">One-Time Colour Change Available:</strong>{' '}
              Switching will recolour <strong>all of your placed answers</strong> on the board to
              your new colour. Once confirmed, your new colour is permanent.
            </div>
          </div>
        )}

        {hasUsedOneTimeChange && mySeat && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-purple-100/80 dark:bg-purple-950/60 border border-purple-300 dark:border-purple-700/70 text-xs sm:text-sm text-[#2B0938] dark:text-purple-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0" />
            <span>
              Your ink colour is locked to{' '}
              <strong
                style={{ color: mySeat.colorHex }}
                className="bg-[#FAF7F0] px-1.5 py-0.5 rounded border border-black/10"
              >
                {currentPalette?.name || mySeat.colorId}
              </strong>{' '}
              (one-time colour change already used).
            </span>
          </div>
        )}

        {isFull && (
          <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400/60 text-xs sm:text-sm text-amber-900 dark:text-amber-200 font-medium">
            All {COLLAB_MAX_PLAYERS} colour seats are currently claimed. You can still follow the
            live board and chat while spectating!
          </div>
        )}

        {errorMsg && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-400/60 text-xs font-semibold text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* 48-Color Swatch Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {COLLAB_COLOR_PALETTE.map((swatch) => {
              const owner = seatByColor.get(swatch.id);
              const isMine = !!owner && owner.userId === currentUserId;
              const isTakenByOther = !!owner && !isMine;
              const isSelectedForSwitch = pendingSwitchColor?.id === swatch.id;
              const isBusy = busyColorId === swatch.id;
              const isDisabled =
                isTakenByOther ||
                busyColorId !== null ||
                (hasUsedOneTimeChange && !isMine);

              return (
                <button
                  key={swatch.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => void handleSelect(swatch)}
                  className={`relative rounded-xl p-2 text-left border-2 transition-all flex flex-col gap-1.5 ${
                    isSelectedForSwitch
                      ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 shadow-md ring-2 ring-emerald-400/50 cursor-pointer'
                      : isMine
                      ? 'border-[#F6C915] bg-amber-50/70 dark:bg-[#2c1147] shadow-md cursor-pointer'
                      : isTakenByOther
                      ? 'border-slate-200 dark:border-purple-900/50 bg-slate-100/80 dark:bg-[#140420]/70 opacity-55 cursor-not-allowed'
                      : hasUsedOneTimeChange
                      ? 'border-purple-200/60 dark:border-purple-900/50 bg-white/70 dark:bg-[#1e0630]/60 opacity-60 cursor-not-allowed'
                      : 'border-purple-200/90 dark:border-purple-800/70 bg-white dark:bg-[#220735] hover:border-[#F6C915] hover:-translate-y-0.5 cursor-pointer'
                  }`}
                >
                  {/* Tile Letter Preview */}
                  <div className="w-full h-10 rounded-lg bg-[#FAF7F0] border border-[#2B0938]/20 flex items-center justify-center relative overflow-hidden">
                    <span
                      style={{ color: swatch.inkHex }}
                      className="text-base font-black tracking-widest select-none"
                    >
                      A B C
                    </span>
                    {isMine && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#F6C915] text-[#1D0830] flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    {isSelectedForSwitch && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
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
                          {hasUsedOneTimeChange ? 'Your Ink · Locked' : 'Your Ink'}
                        </span>
                      ) : isSelectedForSwitch ? (
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          Selected
                        </span>
                      ) : isTakenByOther ? (
                        <span className="text-slate-500 dark:text-purple-300/70">
                          Taken · {owner.displayName}
                        </span>
                      ) : hasUsedOneTimeChange ? (
                        <span className="text-slate-400 dark:text-purple-400/60">
                          Available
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

        {/* Footer / One-Time Change Confirmation Bar */}
        <div className="px-4 sm:px-6 py-3 border-t border-purple-200 dark:border-purple-900/70 bg-purple-50/70 dark:bg-[#140420] flex flex-wrap items-center justify-between gap-2.5">
          {pendingSwitchColor && mySeat ? (
            <>
              <div className="flex items-center flex-wrap gap-1.5 text-xs font-semibold text-[#2B0938] dark:text-purple-100">
                <span>Switch</span>
                <span
                  style={{ color: mySeat.colorHex }}
                  className="bg-[#FAF7F0] px-1.5 py-0.5 rounded font-extrabold border border-black/15"
                >
                  {currentPalette?.name || mySeat.colorId}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915]" />
                <span
                  style={{ color: pendingSwitchColor.inkHex }}
                  className="bg-[#FAF7F0] px-1.5 py-0.5 rounded font-extrabold border border-black/15"
                >
                  {pendingSwitchColor.name}
                </span>
                <span className="text-slate-600 dark:text-purple-300">
                  &amp; recolour all of your answers? (1-time only)
                </span>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  disabled={busyColorId !== null}
                  onClick={() => setPendingSwitchColor(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#4a1259] dark:text-purple-200 bg-white dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyColorId !== null}
                  onClick={() => void commitClaim(pendingSwitchColor)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 cursor-pointer disabled:opacity-50"
                >
                  {busyColorId === pendingSwitchColor.id ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Recolouring...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Confirm Colour Change</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-600 dark:text-purple-300">
                {mySeat ? (
                  hasUsedOneTimeChange ? (
                    <span>
                      Seated as{' '}
                      <strong
                        style={{ color: mySeat.colorHex }}
                        className="bg-[#FAF7F0] px-1.5 py-0.5 rounded border border-black/10"
                      >
                        {mySeat.displayName}
                      </strong>{' '}
                      · One-time colour change used.
                    </span>
                  ) : (
                    <span>
                      Seated as{' '}
                      <strong
                        style={{ color: mySeat.colorHex }}
                        className="bg-[#FAF7F0] px-1.5 py-0.5 rounded border border-black/10"
                      >
                        {mySeat.displayName}
                      </strong>{' '}
                      — click any available swatch for your one-time colour change.
                    </span>
                  )
                ) : (
                  <span>Pick any available colour above to start typing on the shared board.</span>
                )}
              </div>

              <div className="flex items-center gap-2">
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
