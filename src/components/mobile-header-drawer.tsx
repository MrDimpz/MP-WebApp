import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Menu, X } from 'lucide-react';

const MANAGED_HEADER_SELECTOR =
  'header:not([data-mobile-header-keep="true"]):not([data-mobile-header-custom="true"])';

function mutationMayAffectHeader(mutations: MutationRecord[]): boolean {
  for (let i = 0; i < mutations.length; i++) {
    const m = mutations[i];
    for (let j = 0; j < m.addedNodes.length; j++) {
      const node = m.addedNodes[j];
      if (node.nodeType === 1) {
        const el = node as Element;
        if (el.tagName === 'HEADER' || el.querySelector?.('header')) return true;
      }
    }
    for (let j = 0; j < m.removedNodes.length; j++) {
      const node = m.removedNodes[j];
      if (node.nodeType === 1) {
        const el = node as Element;
        if (el.tagName === 'HEADER' || el.querySelector?.('header')) return true;
      }
    }
  }
  return false;
}

/**
 * Universal mobile (< 768px) header menu manager.
 *
 * On mobile viewports, every page/game `<header>` that isn't marked
 * `data-mobile-header-keep="true"` (in-canvas HUD / modal header) or
 * `data-mobile-header-custom="true"` (headers with their own bespoke mobile
 * drawer) is hidden by CSS so game boards start immediately at the top of the
 * viewport. Tapping the floating top-right Menu button slides that header's
 * full native React controls into a right-hand drawer.
 *
 * Performance: Only attaches its MutationObserver on mobile (< 768px) viewports
 * and ignores non-header DOM mutations so desktop and high-frequency game ticks
 * incur zero overhead.
 */
export function MobileHeaderDrawer() {
  const location = useLocation();
  const isOverlayRoute = location.pathname.endsWith('/overlay');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [hasManagedHeader, setHasManagedHeader] = useState(false);
  const [open, setOpen] = useState(false);

  // Track mobile (< 768px) breakpoint via matchMedia instead of per-resize polling
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      const matches = mq.matches;
      setIsMobileViewport(matches);
      if (!matches) setOpen(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Close drawer on route navigation
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Detect whether the active view renders any managed <header> (mobile only)
  useEffect(() => {
    if (isOverlayRoute || !isMobileViewport) {
      setHasManagedHeader(false);
      setOpen(false);
      document.documentElement.removeAttribute('data-has-managed-mobile-header');
      document.documentElement.removeAttribute('data-mobile-header-drawer');
      return;
    }

    let timerId = 0;
    const scan = () => {
      timerId = 0;
      const found = document.querySelector(MANAGED_HEADER_SELECTOR) !== null;
      setHasManagedHeader((prev) => (prev === found ? prev : found));
      if (found) {
        document.documentElement.setAttribute('data-has-managed-mobile-header', 'true');
      } else {
        document.documentElement.removeAttribute('data-has-managed-mobile-header');
      }
    };

    const scheduleScan = (mutations: MutationRecord[]) => {
      if (timerId || !mutationMayAffectHeader(mutations)) return;
      timerId = window.setTimeout(scan, 120);
    };

    scan();
    // Follow-up scan after lazy route mounts settle
    const settleTimer = window.setTimeout(scan, 250);

    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (timerId) window.clearTimeout(timerId);
      window.clearTimeout(settleTimer);
      observer.disconnect();
      document.documentElement.removeAttribute('data-has-managed-mobile-header');
    };
  }, [isOverlayRoute, isMobileViewport, location.pathname]);

  // Sync open attribute on <html> + notify listeners (e.g. InteractiveStreamGate)
  useEffect(() => {
    if (!isMobileViewport) return;
    const isActiveOpen = open && hasManagedHeader && !isOverlayRoute;
    if (isActiveOpen) {
      document.documentElement.setAttribute('data-mobile-header-drawer', 'open');
    } else {
      document.documentElement.removeAttribute('data-mobile-header-drawer');
    }
    window.dispatchEvent(
      new CustomEvent('mp-mobile-header-drawer-change', {
        detail: { open: isActiveOpen },
      })
    );
    return () => {
      document.documentElement.removeAttribute('data-mobile-header-drawer');
    };
  }, [open, hasManagedHeader, isOverlayRoute, isMobileViewport]);

  // Allow external controls (like docked stream-gate buttons) to close the drawer
  useEffect(() => {
    if (!open) return;
    const onClose = () => setOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('close-mp-mobile-header-drawer', onClose);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('close-mp-mobile-header-drawer', onClose);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!isMobileViewport || isOverlayRoute || !hasManagedHeader) {
    return null;
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          title="Menu"
          className="md:hidden fixed top-2 right-2 z-[42] inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#F6C915]/65 bg-[#1B052C]/95 text-[#F6C915] shadow-lg cursor-pointer active:scale-95 transition-transform"
        >
          <Menu className="w-4 h-4" />
        </button>
      )}

      {open && (
        <>
          <div
            className="md:hidden fixed inset-0 z-[44] bg-black/70"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            className="md:hidden fixed top-0 right-0 bottom-0 w-[min(340px,88vw)] z-[44] bg-[#faf7ff] dark:bg-[#12041e] border-l border-[#D4A437]/40 shadow-2xl pointer-events-none"
            aria-hidden="true"
          />
          <div className="md:hidden fixed top-0 right-0 w-[min(340px,88vw)] h-[52px] z-[46] flex items-center justify-between gap-2 px-4 border-b border-[#D4A437]/30 bg-[#faf7ff] dark:bg-[#160524] text-[#2b0938] dark:text-[#F5F3F7]">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-6 h-6 rounded-md object-contain shrink-0"
              />
              <span className="text-sm font-extrabold tracking-tight truncate">
                Menu
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="w-8 h-8 rounded-lg bg-[#efe7fb] dark:bg-white/10 text-[#2b0938] dark:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </>
  );
}
