import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Menu, X } from 'lucide-react';

const MANAGED_HEADER_SELECTOR =
  'header:not([data-mobile-header-keep="true"]):not([data-mobile-header-custom="true"])';

/**
 * Universal mobile (< 768px) header menu manager.
 *
 * On mobile viewports, every page/game `<header>` that isn't marked
 * `data-mobile-header-keep="true"` (in-canvas HUD / modal header) or
 * `data-mobile-header-custom="true"` (headers with their own bespoke mobile
 * drawer) is hidden by CSS so game boards start immediately at the top of the
 * viewport. Tapping the floating top-right Menu button slides that header's
 * full native React controls into a right-hand drawer.
 */
export function MobileHeaderDrawer() {
  const location = useLocation();
  const isOverlayRoute = location.pathname.endsWith('/overlay');
  const [hasManagedHeader, setHasManagedHeader] = useState(false);
  const [open, setOpen] = useState(false);

  // Close drawer on route navigation
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Detect whether the active view renders any managed <header>
  useEffect(() => {
    if (isOverlayRoute) {
      setHasManagedHeader(false);
      setOpen(false);
      document.documentElement.removeAttribute('data-has-managed-mobile-header');
      document.documentElement.removeAttribute('data-mobile-header-drawer');
      return;
    }

    let rafId = 0;
    const scan = () => {
      rafId = 0;
      const found = document.querySelector(MANAGED_HEADER_SELECTOR) !== null;
      setHasManagedHeader((prev) => (prev === found ? prev : found));
      if (found) {
        document.documentElement.setAttribute('data-has-managed-mobile-header', 'true');
      } else {
        document.documentElement.removeAttribute('data-has-managed-mobile-header');
      }
    };

    const scheduleScan = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(scan);
      }
    };

    scan();

    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, { childList: true, subtree: true });

    const onResize = () => {
      if (window.innerWidth >= 768) {
        setOpen(false);
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      document.documentElement.removeAttribute('data-has-managed-mobile-header');
    };
  }, [isOverlayRoute, location.pathname]);

  // Sync open attribute on <html> + notify listeners (e.g. InteractiveStreamGate)
  useEffect(() => {
    if (open && hasManagedHeader && !isOverlayRoute) {
      document.documentElement.setAttribute('data-mobile-header-drawer', 'open');
    } else {
      document.documentElement.removeAttribute('data-mobile-header-drawer');
    }
    window.dispatchEvent(
      new CustomEvent('mp-mobile-header-drawer-change', {
        detail: { open: open && hasManagedHeader && !isOverlayRoute },
      })
    );
    return () => {
      document.documentElement.removeAttribute('data-mobile-header-drawer');
    };
  }, [open, hasManagedHeader, isOverlayRoute]);

  // Allow external controls (like docked stream-gate buttons) to close the drawer
  useEffect(() => {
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
  }, []);

  if (isOverlayRoute || !hasManagedHeader) {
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
          className="md:hidden fixed top-2 right-2 z-[42] inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#F6C915]/65 bg-[#1B052C]/90 text-[#F6C915] shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-transform"
        >
          <Menu className="w-4 h-4" />
        </button>
      )}

      {open && (
        <>
          <div
            className="md:hidden fixed inset-0 z-[44] bg-black/65 backdrop-blur-xs"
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
