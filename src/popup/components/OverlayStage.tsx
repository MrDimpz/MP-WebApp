import { AnimatePresence } from 'motion/react';
import type { ActivePopup, OverlaySettings } from '../types/overlay';
import { OverlayPopupItem } from './OverlayPopupItem';

interface OverlayStageProps {
  popups: ActivePopup[];
  settings: OverlaySettings;
  isPureOverlay?: boolean;
  showSafeGuides?: boolean;
}

export function OverlayStage({
  popups,
  settings,
  isPureOverlay = false,
  showSafeGuides = false,
}: OverlayStageProps) {
  if (isPureOverlay) {
    return (
      <div className="fixed inset-0 w-screen h-screen overflow-hidden pointer-events-none bg-transparent">
        <AnimatePresence mode="popLayout">
          {popups.map((popup) => (
            <OverlayPopupItem key={popup.id} popup={popup} settings={settings} />
          ))}
        </AnimatePresence>
      </div>
    );
  }

  const isPortrait = settings.orientation === 'portrait';

  const renderSafeGuides = () => {
    if (!showSafeGuides) return null;
    if (isPortrait) {
      return (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-3 left-3 right-3 h-10 border border-dashed border-white/25 bg-black/30 flex items-center justify-between px-3">
            <span className="font-mono text-[10px] text-white/65">TikTok LIVE Header</span>
            <span className="font-mono text-[10px] text-white/50">Viewers / Top</span>
          </div>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[72%] h-[22%] border border-dashed border-[#FE2C55]/75 bg-[#FE2C55]/5 flex items-end justify-center pb-1.5">
            <span className="font-mono text-[10px] text-white/85 bg-black/65 px-2 py-0.5">
              Center Screen Target (50%, 50%)
            </span>
          </div>
          <div className="absolute bottom-3 left-3 right-16 h-[27%] border border-dashed border-white/20 bg-black/25 flex items-end p-2.5">
            <span className="font-mono text-[10px] text-white/60">TikTok Mobile Chat Feed</span>
          </div>
          <div className="absolute bottom-3 right-3 w-11 h-[34%] border border-dashed border-white/20 bg-black/25 flex items-center justify-center">
            <span className="font-mono text-[9px] text-white/60 -rotate-90 whitespace-nowrap">
              Gift / Like
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[48%] h-[36%] border border-dashed border-[#FE2C55]/75 bg-[#FE2C55]/5 flex items-end justify-center pb-2">
          <span className="font-mono text-[11px] text-white/85 bg-black/65 px-2 py-0.5">
            Center Screen Target (50%, 50%)
          </span>
        </div>
      </div>
    );
  };

  if (isPortrait) {
    return (
      <div className="w-full py-4 px-4 bg-[#0D0F13] border border-[#23262E] flex items-center justify-center">
        <div className="relative aspect-[9/16] w-full max-w-[335px] sm:max-w-[355px] overflow-hidden border border-[#2D323E] stage-alpha-grid shadow-2xl">
          {renderSafeGuides()}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <AnimatePresence mode="popLayout">
              {popups.map((popup) => (
                <OverlayPopupItem key={popup.id} popup={popup} settings={settings} />
              ))}
            </AnimatePresence>
          </div>
          {popups.length === 0 && (
            <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
              <div className="px-3.5 py-2 bg-[#0B0C0E]/80 border border-white/15 text-xs text-zinc-200 text-center backdrop-blur-sm">
                Transparent 9:16 overlay · pop-ups appear dead center
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-video overflow-hidden border border-[#23262E] stage-alpha-grid">
      {renderSafeGuides()}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <AnimatePresence mode="popLayout">
          {popups.map((popup) => (
            <OverlayPopupItem key={popup.id} popup={popup} settings={settings} />
          ))}
        </AnimatePresence>
      </div>
      {popups.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="px-4 py-2 bg-[#0B0C0E]/75 border border-white/10 text-xs text-zinc-300 backdrop-blur-sm">
            Transparent 16:9 overlay · pop-ups appear dead center
          </div>
        </div>
      )}
    </div>
  );
}
