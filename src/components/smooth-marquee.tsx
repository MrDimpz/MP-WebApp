import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SmoothMarqueeProps<T> {
  items: T[];
  getItemKey: (item: T) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Scroll speed in pixels per second (default: 52) */
  speedPxPerSec?: number;
  /** Horizontal gap between adjacent items in pixels (default: 12) */
  gapPx?: number;
  /** Viewport height utility class (default: 'h-6') */
  heightClassName?: string;
  /** Additional classes for the outer viewport */
  className?: string;
  /** Pause smoothly on hover or touch (default: true) */
  pauseOnHover?: boolean;
  /** Apply soft left/right edge fade mask (default: true) */
  fadeMask?: boolean;
  /**
   * Order of incoming `items` array:
   * - 'newest-first': index 0 is the newest item (e.g. recentTicker / burnedWords / guessFeed)
   * - 'oldest-first': last index is the newest item
   */
  order?: 'newest-first' | 'oldest-first';
  /** Accessible label for the marquee region */
  ariaLabel?: string;
  /** Optional starting pixel offset to stagger multi-lane marquees */
  initialOffsetPx?: number;
}

/**
 * Smooth 60fps GPU-composited constant-speed pixel-offset marquee with
 * append-only chip ordering.
 *
 * - Incoming items append to the right end of the track without shifting or
 *   reordering existing chips or resetting the scroll position.
 * - Uses a single GPU `translate3d(-offsetPx, 0, 0)` transform on the track
 *   with two seamless `min-w-[100cqw]` copies.
 * - For bounded feeds (where older items drop off the front of `items`),
 *   expired leading chips remain smoothly in place until they exit completely
 *   off-screen left, then are pruned with synchronous sub-pixel offset
 *   compensation so visible chips never shift by even a fraction of a pixel.
 */
export function SmoothMarquee<T>({
  items,
  getItemKey,
  renderItem,
  speedPxPerSec = 52,
  gapPx = 12,
  heightClassName = 'h-6',
  className = '',
  pauseOnHover = true,
  fadeMask = true,
  order = 'newest-first',
  ariaLabel,
  initialOffsetPx = 0,
}: SmoothMarqueeProps<T>) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstCopyRef = useRef<HTMLDivElement | null>(null);
  const offsetPxRef = useRef<number>(Math.max(0, initialOffsetPx));
  const pendingOffsetAdjustRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);

  const reducedMotionRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  // Build latest active lookup map synchronously on render so in-place styling
  // updates apply immediately without remounting or shifting any chip.
  const activeMap = new Map<string, { item: T; index: number }>();
  for (let i = 0; i < items.length; i++) {
    const key = getItemKey(items[i]);
    if (!activeMap.has(key)) {
      activeMap.set(key, { item: items[i], index: i });
    }
  }

  const activeKeysRef = useRef<Set<string>>(new Set(activeMap.keys()));
  activeKeysRef.current = new Set(activeMap.keys());

  const cachedEntryMapRef = useRef<Map<string, { item: T; index: number }>>(new Map());
  for (const [k, v] of activeMap.entries()) {
    cachedEntryMapRef.current.set(k, v);
  }

  // Strictly append-only chip ordering per active cycle
  const [orderedKeys, setOrderedKeys] = useState<string[]>(() => {
    const initial: string[] = [];
    const seen = new Set<string>();
    if (order === 'newest-first') {
      for (let i = items.length - 1; i >= 0; i--) {
        const key = getItemKey(items[i]);
        if (!seen.has(key)) {
          seen.add(key);
          initial.push(key);
        }
      }
    } else {
      for (let i = 0; i < items.length; i++) {
        const key = getItemKey(items[i]);
        if (!seen.has(key)) {
          seen.add(key);
          initial.push(key);
        }
      }
    }
    return initial;
  });

  const seenKeysRef = useRef<Set<string>>(new Set(orderedKeys));
  const getItemKeyRef = useRef(getItemKey);
  getItemKeyRef.current = getItemKey;

  useEffect(() => {
    if (items.length === 0) {
      seenKeysRef.current.clear();
      cachedEntryMapRef.current.clear();
      pendingOffsetAdjustRef.current = 0;
      offsetPxRef.current = Math.max(0, initialOffsetPx);
      if (trackRef.current) {
        trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      setOrderedKeys((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    // Collect newly arrived keys in chronological order (oldest -> newest)
    const freshKeys: string[] = [];
    if (order === 'newest-first') {
      for (let i = items.length - 1; i >= 0; i--) {
        const key = getItemKeyRef.current(items[i]);
        if (!seenKeysRef.current.has(key)) {
          seenKeysRef.current.add(key);
          freshKeys.push(key);
        }
      }
    } else {
      for (let i = 0; i < items.length; i++) {
        const key = getItemKeyRef.current(items[i]);
        if (!seenKeysRef.current.has(key)) {
          seenKeysRef.current.add(key);
          freshKeys.push(key);
        }
      }
    }

    if (freshKeys.length > 0) {
      setOrderedKeys((prev) => [...prev, ...freshKeys]);
    }
  }, [items, order, initialOffsetPx]);

  // Synchronously compensate pixel offset right after an off-screen leading chip is pruned
  // so every visible chip on screen remains at the exact same sub-pixel coordinate.
  useLayoutEffect(() => {
    const adjust = pendingOffsetAdjustRef.current;
    if (adjust > 0) {
      pendingOffsetAdjustRef.current = 0;
      offsetPxRef.current = Math.max(0, offsetPxRef.current - adjust);
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-offsetPxRef.current}px, 0, 0)`;
      }
    }
  }, [orderedKeys]);

  const hasItems = orderedKeys.length > 0;

  // Constant-speed 60fps requestAnimationFrame pixel-offset scroll loop
  // Uses ResizeObserver-cached widths (zero per-frame layout reads) and pauses when offscreen/hidden.
  useEffect(() => {
    if (reducedMotionRef.current || !hasItems) {
      offsetPxRef.current = Math.max(0, initialOffsetPx);
      if (trackRef.current) {
        trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      return;
    }

    let rafId = 0;
    let lastTs: number | null = null;
    let pruningScheduled = false;
    let isVisible = true;
    let isDocVisible = typeof document === 'undefined' ? true : !document.hidden;
    let cachedCopyWidth = firstCopyRef.current?.offsetWidth ?? 0;
    let cachedViewportWidth = viewportRef.current?.clientWidth ?? 0;

    const measureWidths = () => {
      if (firstCopyRef.current) cachedCopyWidth = firstCopyRef.current.offsetWidth;
      if (viewportRef.current) cachedViewportWidth = viewportRef.current.clientWidth;
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measureWidths)
        : null;
    if (ro) {
      if (firstCopyRef.current) ro.observe(firstCopyRef.current);
      if (viewportRef.current) ro.observe(viewportRef.current);
    }

    const startLoop = () => {
      if (rafId || !isVisible || !isDocVisible) return;
      lastTs = null;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = null;
    };

    const io =
      typeof IntersectionObserver !== 'undefined' && viewportRef.current
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isVisible = Boolean(entry?.isIntersecting);
              if (isVisible && isDocVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0 }
          )
        : null;
    if (io && viewportRef.current) {
      io.observe(viewportRef.current);
    }

    const onVisibilityChange = () => {
      isDocVisible = !document.hidden;
      if (isVisible && isDocVisible) startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const tick = (ts: number) => {
      rafId = 0;
      if (!isVisible || !isDocVisible) return;

      if (lastTs === null) {
        lastTs = ts;
      }
      // Clamp dt to prevent sudden jumps after tab switches or frame stalls
      const dtSec = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const copyEl = firstCopyRef.current;
      const trackEl = trackRef.current;

      if (copyEl && trackEl && !pausedRef.current) {
        if (cachedCopyWidth <= 1) {
          cachedCopyWidth = copyEl.offsetWidth;
        }
        const copyWidth = cachedCopyWidth;
        if (copyWidth > 1) {
          offsetPxRef.current += speedPxPerSec * dtSec;
          if (offsetPxRef.current >= copyWidth) {
            offsetPxRef.current -= copyWidth;
          }
          trackEl.style.transform = `translate3d(${-offsetPxRef.current}px, 0, 0)`;

          // Zero-jump compensated pruning of expired leading chips (only when
          // safely off-screen left AND copy width exceeds viewport so copyB never shifts).
          if (!pruningScheduled) {
            const firstChild = copyEl.firstElementChild as HTMLElement | null;
            const leadingKey = firstChild?.dataset.mqKey;
            if (leadingKey && !activeKeysRef.current.has(leadingKey)) {
              const occupiedSpan = firstChild.offsetWidth + gapPx;
              const viewportWidth = cachedViewportWidth || viewportRef.current?.clientWidth || 0;
              if (
                occupiedSpan > 0 &&
                offsetPxRef.current >= occupiedSpan + 8 &&
                copyWidth > viewportWidth + occupiedSpan
              ) {
                pruningScheduled = true;
                pendingOffsetAdjustRef.current += occupiedSpan;
                seenKeysRef.current.delete(leadingKey);
                cachedEntryMapRef.current.delete(leadingKey);
                setOrderedKeys((prev) =>
                  prev.length > 0 && prev[0] === leadingKey ? prev.slice(1) : prev
                );
              }
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    startLoop();
    return () => {
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [hasItems, speedPxPerSec, gapPx, initialOffsetPx]);

  if (reducedMotionRef.current) {
    return (
      <div
        aria-label={ariaLabel}
        className={`flex items-center gap-3 overflow-x-auto whitespace-nowrap ${heightClassName} ${className}`}
      >
        {items.map((item, idx) => (
          <div key={getItemKey(item)} className="shrink-0 flex items-center">
            {renderItem(item, idx)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      aria-label={ariaLabel}
      onMouseEnter={
        pauseOnHover
          ? () => {
              pausedRef.current = true;
            }
          : undefined
      }
      onMouseLeave={
        pauseOnHover
          ? () => {
              pausedRef.current = false;
            }
          : undefined
      }
      onTouchStart={
        pauseOnHover
          ? () => {
              pausedRef.current = true;
            }
          : undefined
      }
      onTouchEnd={
        pauseOnHover
          ? () => {
              pausedRef.current = false;
            }
          : undefined
      }
      className={`relative w-full overflow-hidden select-none flex items-center [container-type:inline-size] ${heightClassName} ${
        fadeMask
          ? '[mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)]'
          : ''
      } ${className}`}
    >
      <div
        ref={trackRef}
        className="flex items-center w-max will-change-transform"
      >
        <div
          ref={firstCopyRef}
          style={{ gap: `${gapPx}px`, paddingRight: `${gapPx}px` }}
          className="flex items-center shrink-0 min-w-[100cqw]"
        >
          {orderedKeys.map((key) => {
            const entry = activeMap.get(key) ?? cachedEntryMapRef.current.get(key);
            if (!entry) return null;
            return (
              <div
                key={`a_${key}`}
                data-mq-key={key}
                className="shrink-0 flex items-center whitespace-nowrap"
              >
                {renderItem(entry.item, entry.index)}
              </div>
            );
          })}
        </div>
        <div
          style={{ gap: `${gapPx}px`, paddingRight: `${gapPx}px` }}
          className="flex items-center shrink-0 min-w-[100cqw]"
          aria-hidden="true"
        >
          {orderedKeys.map((key) => {
            const entry = activeMap.get(key) ?? cachedEntryMapRef.current.get(key);
            if (!entry) return null;
            return (
              <div
                key={`b_${key}`}
                className="shrink-0 flex items-center whitespace-nowrap"
              >
                {renderItem(entry.item, entry.index)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
