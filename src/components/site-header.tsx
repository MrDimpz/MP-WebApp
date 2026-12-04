import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, LogIn, Mail, Menu, Moon, Sun, X } from 'lucide-react';
import { getCleanDisplayName, useUnifiedAuth } from '@/lib/unified-game-auth';
import { useSiteTheme } from '@/lib/site-theme';
import { LoggedInIndicator } from '@/components/logged-in-indicator';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { LanguageMenu } from '@/components/language-menu';

const UnifiedAuthModal = lazy(() =>
  import('@/components/solo-games/unified-auth-modal').then((m) => ({
    default: m.UnifiedAuthModal,
  }))
);
const AdminPortalModal = lazy(() =>
  import('@/components/interactive-games/admin-portal-modal').then((m) => ({
    default: m.AdminPortalModal,
  }))
);
const ContactUsModal = lazy(() =>
  import('@/components/contact-us-modal').then((m) => ({
    default: m.ContactUsModal,
  }))
);

export function SiteHeader() {
  const { user } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'store' | 'leaderboards'>('account');
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleOpenAuth = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: 'account' | 'store' | 'leaderboards' }>).detail;
      setAuthModalTab(detail?.tab || 'account');
      setAuthModalOpen(true);
    };
    window.addEventListener('open-site-auth-modal', handleOpenAuth);

    const params = new URLSearchParams(window.location.search);
    if (params.get('oobCode') || params.get('resetToken') || params.get('reset_token')) {
      setAuthModalTab('account');
      setAuthModalOpen(true);
    }
    return () => {
      window.removeEventListener('open-site-auth-modal', handleOpenAuth);
    };
  }, []);

  return (
    <>
      {/* Desktop / Tablet Header (hidden on mobile < 768px to maximise screen space) */}
      <header className="site-header" data-mobile-header-custom="true">
        <Link to="/" className="brand" aria-label="The Missing Piece home">
          <picture>
            <source srcSet="/brand-logo.webp" type="image/webp" />
            <img
              className="brand-logo"
              src="/brand-logo.png"
              width={76}
              height={76}
              decoding="async"
              alt="The Missing Piece — Find your space"
            />
          </picture>
          <span className="brand-name">
            THE MISSING
            <br />
            <span>PIECE</span>
          </span>
        </Link>

        <nav aria-label="Main navigation">
          <Link to="/interactive-games">
            TikTok interactive <ArrowUpRight size={15} />
          </Link>
          <Link to="/solo-games">
            Solo games <ArrowUpRight size={15} />
          </Link>
          <a
            href="https://wildgrove.missingpiecepuzzles.fun/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Wildgrove <ArrowUpRight size={15} />
          </a>
          <a
            href="https://thegorillashack.co.uk/"
            target="_blank"
            rel="noopener noreferrer"
          >
            The Gorilla Shack <ArrowUpRight size={15} />
          </a>
        </nav>

        <div className="header-actions">
          <LoggedInIndicator />
          <button
            type="button"
            className="header-auth-btn"
            onClick={() => {
              setAuthModalTab('account');
              setAuthModalOpen(true);
            }}
          >
            {user ? (
              <>
                <UserProfileIcon user={user} size={18} className="w-4 h-4 shrink-0" />
                <span>{getCleanDisplayName(user)}</span>
              </>
            ) : (
              <>
                <LogIn size={15} />
                <span>Sign in</span>
              </>
            )}
          </button>
          <LanguageMenu variant="header" />
          <button
            type="button"
            onClick={() => setContactModalOpen(true)}
            className="header-action"
            aria-label="Contact us by email"
          >
            <Mail size={15} />
            <span>Contact us</span>
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="header-action"
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Mobile Floating Menu Button (< 768px) */}
      <button
        type="button"
        onClick={() => setMobileMenuOpen(true)}
        aria-label="Open menu"
        className="md:hidden fixed top-2.5 right-2.5 z-50 inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#F6C915]/70 bg-[#2B0938]/90 text-[#F6C915] shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-transform"
      >
        <Menu size={20} />
      </button>

      {/* Mobile Slide-Over Header Menu Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-[70] flex justify-end bg-black/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Site Menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className={`w-[84vw] max-w-xs h-full border-l shadow-2xl flex flex-col overflow-hidden ${
              darkMode
                ? 'bg-[#160524] border-[#F6C915]/30 text-[#FAF7FF]'
                : 'bg-[#FAF7FF] border-[#D7C4EC] text-[#2B0938]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-4 py-3.5 border-b flex items-center justify-between gap-2 ${
                darkMode
                  ? 'bg-[#24083B] border-[#F6C915]/25'
                  : 'bg-[#F2E9FB] border-[#DFCEEE]'
              }`}
            >
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                <img
                  src="/brand-logo.png"
                  alt="The Missing Piece"
                  className="w-9 h-9 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/45 shrink-0"
                />
                <span className="font-extrabold text-xs tracking-wider uppercase leading-tight">
                  The Missing
                  <br />
                  Piece
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                  darkMode
                    ? 'bg-white/10 text-white hover:bg-white/20'
                    : 'bg-[#2B0938]/10 text-[#2B0938] hover:bg-[#2B0938]/20'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <nav aria-label="Mobile navigation" className="space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-65 px-1 pb-1">
                  Explore
                </div>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold border ${
                    darkMode
                      ? 'bg-[#220838] border-white/10 text-white'
                      : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                  }`}
                >
                  <span>Home</span>
                  <ArrowUpRight size={15} />
                </Link>
                <Link
                  to="/interactive-games"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold border ${
                    darkMode
                      ? 'bg-[#220838] border-white/10 text-white'
                      : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                  }`}
                >
                  <span>TikTok interactive</span>
                  <ArrowUpRight size={15} />
                </Link>
                <Link
                  to="/solo-games"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold border ${
                    darkMode
                      ? 'bg-[#220838] border-white/10 text-white'
                      : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                  }`}
                >
                  <span>Solo games</span>
                  <ArrowUpRight size={15} />
                </Link>
                <a
                  href="https://wildgrove.missingpiecepuzzles.fun/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold border ${
                    darkMode
                      ? 'bg-[#220838] border-white/10 text-white'
                      : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                  }`}
                >
                  <span>Wildgrove</span>
                  <ArrowUpRight size={15} />
                </a>
                <a
                  href="https://thegorillashack.co.uk/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold border ${
                    darkMode
                      ? 'bg-[#220838] border-white/10 text-white'
                      : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                  }`}
                >
                  <span>The Gorilla Shack</span>
                  <ArrowUpRight size={15} />
                </a>
              </nav>

              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-65 px-1">
                  Account & Settings
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalTab('account');
                    setAuthModalOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#F6C915] text-[#1D0830] font-extrabold text-xs shadow cursor-pointer"
                >
                  {user ? (
                    <>
                      <UserProfileIcon user={user} size={18} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{getCleanDisplayName(user)}</span>
                    </>
                  ) : (
                    <>
                      <LogIn size={15} />
                      <span>Sign in / Account</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setContactModalOpen(true);
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      darkMode
                        ? 'bg-[#220838] border-white/15 text-white'
                        : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                    }`}
                  >
                    <Mail size={14} />
                    <span>Contact us</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      darkMode
                        ? 'bg-[#220838] border-white/15 text-[#FFE47A]'
                        : 'bg-white border-[#DFCEEE] text-[#2B0938]'
                    }`}
                  >
                    {darkMode ? <Sun size={14} /> : <Moon size={14} />}
                    <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                  </button>
                </div>

                <div className="pt-1 flex items-center justify-between gap-2">
                  <LoggedInIndicator />
                  <LanguageMenu variant="header" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {authModalOpen && (
          <UnifiedAuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            user={user}
            initialTab={authModalTab}
          />
        )}
        {adminModalOpen && (
          <AdminPortalModal
            open={adminModalOpen}
            onClose={() => setAdminModalOpen(false)}
          />
        )}
        {contactModalOpen && (
          <ContactUsModal
            open={contactModalOpen}
            onClose={() => setContactModalOpen(false)}
          />
        )}
      </Suspense>
    </>
  );
}
