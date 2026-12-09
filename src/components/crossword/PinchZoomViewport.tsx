import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface PinchZoomViewportProps {
  children: React.ReactNode;
  minScale?: number;
  maxScale?: number;
  allowSingleFingerPan?: boolean;
  onPinchStart?: () => void;
  onPinchEnd?: () => void;
  resetKey?: string | number;
  className?: string;
}

interface ViewTransform {
  scale: number;
  x: number;
  y: number;
}

const DEFAULT_VIEW: ViewTransform = { scale: 1, x: 0, y: 0 };

export const PinchZoomViewport: React.FC<PinchZoomViewportProps> = ({
  children,
  minScale = 1,
  maxScale = 2.6,
  allowSingleFingerPan = true,
  onPinchStart,
  onPinchEnd,
  resetKey,
  className = '',
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<ViewTransform>(DEFAULT_VIEW);
  const viewRef = useRef<ViewTransform>(DEFAULT_VIEW);
  viewRef.current = view;

  const onPinchStartRef = useRef(onPinchStart);
  onPinchStartRef.current = onPinchStart;
  const onPinchEndRef = useRef(onPinchEnd);
  onPinchEndRef.current = onPinchEnd;

  const suppressClickUntilRef = useRef(0);

  const clampView = useCallback(
    (scale: number, x: number, y: number): ViewTransform => {
      const clampedScale = Math.max(minScale, Math.min(maxScale, scale));
      if (clampedScale <= 1.001) {
        return DEFAULT_VIEW;
      }
      const el = viewportRef.current;
      const vw = el?.clientWidth || 1;
      const vh = el?.clientHeight || 1;
      const minX = vw * (1 - clampedScale);
      const minY = vh * (1 - clampedScale);
      return {
        scale: clampedScale,
        x: Math.max(minX, Math.min(0, x)),
        y: Math.max(minY, Math.min(0, y)),
      };
    },
    [minScale, maxScale]
  );

  const resetView = useCallback(() => {
    viewRef.current = DEFAULT_VIEW;
    setView(DEFAULT_VIEW);
  }, []);

  // Reset zoom when switching puzzles
  useEffect(() => {
    if (resetKey !== undefined) {
      resetView();
    }
  }, [resetKey, resetView]);

  // Re-clamp if viewport resizes while zoomed
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const curr = viewRef.current;
      if (curr.scale <= 1.001) return;
      const next = clampView(curr.scale, curr.x, curr.y);
      if (next.scale !== curr.scale || next.x !== curr.x || next.y !== curr.y) {
        viewRef.current = next;
        setView(next);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [clampView]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    let pinchActive = false;
    let startDist = 0;
    let startScale = 1;
    let anchorX = 0;
    let anchorY = 0;

    let panActive = false;
    let panStartX = 0;
    let panStartY = 0;
    let panInitialX = 0;
    let panInitialY = 0;
    let panMoved = false;

    const getTouchMetrics = (t0: Touch, t1: Touch) => {
      const rect = el.getBoundingClientRect();
      const dx = t1.clientX - t0.clientX;
      const dy = t1.clientY - t0.clientY;
      const dist = Math.hypot(dx, dy);
      const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
      const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
      return { dist, midX, midY };
    };

    const startPinch = (t0: Touch, t1: Touch) => {
      const { dist, midX, midY } = getTouchMetrics(t0, t1);
      if (dist < 6) return;
      const curr = viewRef.current;
      pinchActive = true;
      panActive = false;
      panMoved = false;
      startDist = dist;
      startScale = curr.scale;
      anchorX = (midX - curr.x) / curr.scale;
      anchorY = (midY - curr.y) / curr.scale;
      suppressClickUntilRef.current = Date.now() + 350;
      onPinchStartRef.current?.();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        startPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (
        e.touches.length === 1 &&
        allowSingleFingerPan &&
        viewRef.current.scale > 1.02
      ) {
        const t = e.touches[0];
        panActive = true;
        panMoved = false;
        panStartX = t.clientX;
        panStartY = t.clientY;
        panInitialX = viewRef.current.x;
        panInitialY = viewRef.current.y;
      } else {
        panActive = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        if (!pinchActive) {
          startPinch(e.touches[0], e.touches[1]);
          return;
        }
        const { dist, midX, midY } = getTouchMetrics(e.touches[0], e.touches[1]);
        if (startDist < 6) return;
        const rawScale = startScale * (dist / startDist);
        const clampedScale = Math.max(minScale, Math.min(maxScale, rawScale));
        const rawX = midX - anchorX * clampedScale;
        const rawY = midY - anchorY * clampedScale;
        const next = clampView(clampedScale, rawX, rawY);
        viewRef.current = next;
        setView(next);
        suppressClickUntilRef.current = Date.now() + 300;
        return;
      }

      if (e.touches.length === 1 && panActive && allowSingleFingerPan && viewRef.current.scale > 1.02) {
        const t = e.touches[0];
        const dx = t.clientX - panStartX;
        const dy = t.clientY - panStartY;
        if (!panMoved && Math.hypot(dx, dy) > 8) {
          panMoved = true;
        }
        if (panMoved) {
          e.preventDefault();
          const next = clampView(viewRef.current.scale, panInitialX + dx, panInitialY + dy);
          viewRef.current = next;
          setView(next);
          suppressClickUntilRef.current = Date.now() + 260;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (pinchActive && e.touches.length < 2) {
        pinchActive = false;
        suppressClickUntilRef.current = Date.now() + 280;
        if (viewRef.current.scale < 1.03) {
          viewRef.current = DEFAULT_VIEW;
          setView(DEFAULT_VIEW);
        }
        onPinchEndRef.current?.();
      }
      if (e.touches.length === 0) {
        panActive = false;
        panMoved = false;
      } else if (
        e.touches.length === 1 &&
        allowSingleFingerPan &&
        viewRef.current.scale > 1.02
      ) {
        const t = e.touches[0];
        panActive = true;
        panMoved = false;
        panStartX = t.clientX;
        panStartY = t.clientY;
        panInitialX = viewRef.current.x;
        panInitialY = viewRef.current.y;
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [allowSingleFingerPan, clampView, maxScale, minScale]);

  const isZoomed = view.scale > 1.01 || Math.abs(view.x) > 1 || Math.abs(view.y) > 1;
  const zoomPercent = Math.round(view.scale * 100);

  return (
    <div className={`relative ${className}`}>
      <div
        ref={viewportRef}
        className="relative w-full overflow-hidden rounded-2xl"
        style={{
          touchAction: isZoomed ? 'none' : 'pan-x pan-y',
        }}
      >
        <div
          onClickCapture={(e) => {
            if (Date.now() < suppressClickUntilRef.current) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className="w-full will-change-transform"
          style={{
            transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
            transformOrigin: '0 0',
          }}
        >
          {children}
        </div>
      </div>

      {isZoomed && (
        <div
          className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5"
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="px-2 py-1 rounded-lg bg-[#1d062b]/90 text-[#F6C915] border border-[#D4A437]/70 text-[11px] font-mono font-bold shadow-lg select-none">
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              resetView();
            }}
            aria-label="Reset crossword zoom and position"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] border border-[#D4A437] text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap touch-manipulation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      )}
    </div>
  );
};
