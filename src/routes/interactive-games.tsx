import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ArrowUpRight, CheckCircle2, KeyRound, Lock, LogIn, LogOut, Mail, Trophy, UserPlus, Users } from 'lucide-react';
import {
  clearActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
  validateInteractiveStreamerKey,
} from '@/lib/interactive-key-auth';
import {
  INTERACTIVE_CONTACT_EMAIL,
  INTERACTIVE_CONTACT_TIKTOK_HANDLE,
  INTERACTIVE_CONTACT_TIKTOK_URL,
  InteractiveGameSlug,
  MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY,
  useAllInteractiveDailyLimits,
} from '@/lib/interactive-daily-limits';
import {
  isVerifiedRegisteredUser,
  normalizeTikTokHandle,
  setLinkedTikTokHandle,
  useInteractiveProfileScores,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { GorillaShackTile } from '@/components/gorilla-shack-tile';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { SeoGuideSection } from '@/components/seo-guide-section';
import {
  MobileGameSelector,
  type MobileGameSelectorItem,
} from '@/components/mobile-game-selector';

const AdminPortalModal = lazy(() =>
  import('@/components/interactive-games/admin-portal-modal').then((m) => ({
    default: m.AdminPortalModal,
  }))
);
const AdminPanelModal = lazy(() =>
  import('@/components/admin-panel-modal').then((m) => ({
    default: m.AdminPanelModal,
  }))
);
const UnifiedAuthModal = lazy(() =>
  import('@/components/solo-games/unified-auth-modal').then((m) => ({
    default: m.UnifiedAuthModal,
  }))
);
const InteractiveAllTimeModal = lazy(() =>
  import('@/components/interactive-games/all-time-scoreboard-modal').then((m) => ({
    default: m.InteractiveAllTimeModal,
  }))
);

const INTERACTIVE_MOBILE_GAMES: MobileGameSelectorItem[] = [
  {
    id: 'short-fuse',
    title: 'Short Fuse — Live Word Battle Royale',
    to: '/interactive-games/short-fuse',
    thumbnail: '/shortfuse-website-thumbnail.svg',
  },
  {
    id: 'wikirec',
    title: 'WiKirecTangled',
    to: '/interactive-games/wikirec',
    thumbnail: '/wikirecint-website-thumbnail.svg',
  },
  {
    id: 'wikicon',
    title: 'WikiContexto',
    to: '/interactive-games/wikicon',
    thumbnail: '/wikiconint-website-thumbnail.svg',
  },
  {
    id: 'squared',
    title: 'Squared Interactive',
    to: '/interactive-games/squared',
    thumbnail: '/squaredint-website-thumbnail.svg',
  },
  {
    id: 'destack',
    title: 'DeStack Interactive',
    to: '/interactive-games/destack',
    thumbnail: '/destackint-website-thumbnail.svg',
  },
  {
    id: 'crowdle',
    title: 'Crowdle',
    to: '/interactive-games/crowdle',
    thumbnail: '/crowdle-website-thumbnail.svg',
  },
  {
    id: 'mpsearch',
    title: 'MP Search Interactive',
    to: '/interactive-games/mpsearch',
    thumbnail: '/mpsearch-website-thumbnail.svg',
  },
  {
    id: 'inkstream',
    title: 'InkStream',
    to: '/interactive-games/inkstream',
    thumbnail: '/inkstream-website-thumbnail.svg',
  },
  {
    id: 'mpwh',
    title: 'Word Hunt Extreme',
    to: '/interactive-games/mpwh',
    thumbnail: '/mpwh-website-thumbnail.svg',
  },
  {
    id: 'tow',
    title: 'Tug of Words',
    to: '/interactive-games/tow',
    thumbnail: '/tow-website-thumbnail.svg',
  },
  {
    id: 'grandwheel',
    title: 'Grand Wheel Live',
    to: '/interactive-games/grandwheel',
    thumbnail: '/grandwheelint-website-thumbnail.svg',
  },
  {
    id: 'feud',
    title: 'Feud Live',
    to: '/interactive-games/feud',
    thumbnail: '/feudint-website-thumbnail.svg',
  },
  {
    id: 'pointless',
    title: 'Pointless Live',
    to: '/interactive-games/pointless',
    thumbnail: '/pointlessint-website-thumbnail.svg',
  },
  {
    id: 'flipgrid',
    title: 'FlipGrid Live',
    to: '/interactive-games/flipgrid',
    thumbnail: '/flipgrid-website-thumbnail.svg',
  },
  {
    id: 'introdrop',
    title: 'IntroDrop Live',
    to: '/interactive-games/introdrop',
    thumbnail: '/introdrop-website-thumbnail.svg',
  },
  {
    id: 'multiworm',
    title: 'MultiWorm Live',
    to: '/interactive-games/multiworm',
    thumbnail: '/multiworm-website-thumbnail.svg',
  },
  {
    id: 'cascade',
    title: 'Grand Cascade',
    href: 'https://cascade.missingpiecepuzzles.fun/',
    thumbnail: '/cascade-website-thumbnail.svg',
  },
  {
    id: 'quizcity',
    title: 'Quiz City',
    to: '/interactive-games/quizcity',
    thumbnail: '/quizcity-website-thumbnail.svg',
  },
];

export function InteractiveGamesPage() {
  const { activeStreamer } = useInteractiveAuthStore();
  const { user: siteUser, authReady } = useUnifiedAuth();
  const isRegisteredSignedIn = authReady && isVerifiedRegisteredUser(siteUser);
  const profileScores = useInteractiveProfileScores(isRegisteredSignedIn ? siteUser?.uid : undefined);
  const dailyLimits = useAllInteractiveDailyLimits();

  const [usernameInput, setUsernameInput] = useState('');
  const [streamKeyInput, setStreamKeyInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [allTimeModalScope, setAllTimeModalScope] = useState<InteractiveGameSlug | 'all' | null>(null);

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setShowProfileModal(true);
  };

  const renderAllTimeButton = (slug: InteractiveGameSlug, gameTitle: string) => (
    <button
      type="button"
      onClick={() => setAllTimeModalScope(slug)}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23063A] hover:bg-[#350B56] border border-[#D4A437]/70 text-[#F6C915] font-bold text-xs transition-all cursor-pointer shadow-xs whitespace-nowrap"
      title={`Open ${gameTitle} All-Time Scoreboard`}
    >
      <Trophy size={13} />
      <span>All-Time</span>
    </button>
  );

  const renderLimitBadge = (slug: InteractiveGameSlug) => {
    if (!isRegisteredSignedIn) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
          <Lock size={10} /> Sign in · {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY}/day
        </span>
      );
    }
    const info = dailyLimits[slug];
    if (info.isUnlimited) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
          ∞ Unlimited
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${
          info.remaining > 0
            ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
            : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
        }`}
      >
        {info.remaining > 0
          ? `${info.remaining}/${info.limit} free today`
          : `0/${info.limit} left today`}
      </span>
    );
  };

  const handleUnifiedKeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!isRegisteredSignedIn || !siteUser) {
      setAuthError('You must be registered and signed in before activating a Stream Key.');
      openAuthModal('login');
      return;
    }
    const res = validateInteractiveStreamerKey(usernameInput, streamKeyInput);
    if (!res.valid || !res.streamer) {
      setAuthError(
        res.error || 'Enter a registered @username and LIVE-xxxx-xxxx key.'
      );
      return;
    }
    if (!siteUser.linkedTikTokHandle) {
      setLinkedTikTokHandle(
        siteUser.uid,
        siteUser.displayName || 'Player',
        res.streamer.username
      );
    }
  };

  return (
    <main aria-label="Interactive live games">
      <section className="solo-page" aria-labelledby="interactive-title">
        <Link to="/" className="solo-back">
          <ArrowLeft size={15} /> Back to Home
        </Link>

        <div className="solo-hero">
          <p className="eyebrow">
            <span className="status-dot" /> TIKTOK INTERACTIVE GAMES
          </p>
          <h1 id="interactive-title">Interactive live games.</h1>
          <p>
            Built for chat, speed, and shared momentum. Jump in when the stream goes live or host
            interactive sessions directly with your TikTok Live chat community.
          </p>
        </div>

        {/* Open Access Explanation & Unified Interactive Streamer Key Banner */}
        <div className="mb-10 rounded-2xl bg-gradient-to-r from-[#23063A] via-[#340A54] to-[#23063A] border-2 border-[#D4A437] p-4 sm:p-6 text-[#F5F3F7] shadow-[0_14px_34px_rgba(35,6,58,0.22)] space-y-4 overflow-hidden">
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt="The Missing Piece Emblem"
                className="w-11 h-11 rounded-full object-contain shrink-0 drop-shadow mt-0.5"
              />
              <div className="min-w-0 flex-1 max-w-3xl">
                {!isRegisteredSignedIn ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-[#F6C915] font-bold">
                      <Lock size={13} className="shrink-0" />
                      <span>ACCOUNT REQUIRED · {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} FREE ROUNDS PER GAME DAILY</span>
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-white tracking-tight mt-1">
                      Sign in or register a free account to play all interactive games
                    </div>
                    <p className="text-xs sm:text-sm text-[#D6CBE2] mt-1.5 leading-relaxed">
                      A registered Missing Piece account unlocks{' '}
                      <strong className="text-white">
                        {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} free rounds per game daily
                      </strong>
                      . Pair your account with a{' '}
                      <code className="text-[#F6C915] font-mono">LIVE-xxxx-xxxx</code> Stream Key
                      for <strong className="text-emerald-300">unlimited rounds</strong>.
                    </p>
                  </>
                ) : activeStreamer ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-emerald-300 font-bold">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>UNIFIED STREAM KEY ACTIVE · UNLIMITED USAGE</span>
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-[#F6C915] tracking-tight mt-1">
                      Streamer {activeStreamer.displayHandle}
                    </div>
                    <p className="text-xs sm:text-sm text-[#D6CBE2] mt-1 leading-relaxed">
                      Unlimited rounds unlocked across all interactive games. Scores for linked
                      TikTok @ accounts sync automatically to their website profile.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-mono uppercase tracking-widest text-[#F6C915] font-bold">
                      SIGNED IN · {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} FREE ROUNDS PER GAME DAILY
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-white tracking-tight mt-1">
                      Play up to {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} rounds per game each day — or unlock unlimited with a Stream Key
                    </div>
                    <p className="text-xs sm:text-sm text-[#D6CBE2] mt-1.5 leading-relaxed">
                      Your account includes{' '}
                      <strong className="text-white">
                        {MAX_FREE_INTERACTIVE_ROUNDS_PER_DAY} free rounds per game daily
                      </strong>{' '}
                      across all interactive games. Enter a registered{' '}
                      <code className="text-[#F6C915] font-mono">LIVE-xxxx-xxxx</code> Stream Key
                      below for <strong className="text-emerald-300">unlimited usage</strong>.
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-white/10">
              {!isRegisteredSignedIn ? (
                <>
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-extrabold text-xs transition-all cursor-pointer shadow-md whitespace-nowrap"
                  >
                    <LogIn size={15} />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-[#F6C915]/50 text-[#F6C915] font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus size={15} />
                    <span>Create Free Account</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-[#F6C915]/40 text-[#F6C915] font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
                >
                  <UserProfileIcon user={siteUser} className="w-4 h-4 shrink-0" />
                  <span>
                    {siteUser.linkedTikTokHandle
                      ? `Linked ${normalizeTikTokHandle(siteUser.linkedTikTokHandle)}`
                      : 'Link TikTok @ in Profile'}
                    {profileScores && profileScores.totalPoints > 0
                      ? ` (${profileScores.totalPoints.toLocaleString()} pts)`
                      : ''}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAllTimeModalScope('all')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-extrabold text-xs transition-all cursor-pointer shadow-md whitespace-nowrap"
              >
                <Trophy size={15} />
                <span>All-Time Scoreboards</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAdminModal(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6C915]/20 hover:bg-[#F6C915]/30 border border-[#F6C915]/50 text-[#F6C915] font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
              >
                <KeyRound size={15} />
                <span>Admin Portal (Register Keys)</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAdminPanel(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
              >
                <Users size={15} />
                <span>Admin Panel</span>
              </button>

              {isRegisteredSignedIn && activeStreamer && (
                <button
                  type="button"
                  onClick={() => clearActiveInteractiveStreamerSession()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-rose-500/25 border border-white/15 text-[#D6CBE2] hover:text-rose-200 font-semibold text-xs transition-all cursor-pointer whitespace-nowrap"
                >
                  <LogOut size={15} />
                  <span>Switch Key</span>
                </button>
              )}
            </div>
          </div>

          {/* How to Arrange a Stream Key Info Box */}
          <div className="rounded-xl bg-black/30 border border-[#F6C915]/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-[#EAE2F3] leading-relaxed">
              <span className="font-extrabold text-[#F6C915]">Need a Stream Key for unlimited rounds?</span>{' '}
              Email{' '}
              <a
                href={`mailto:${INTERACTIVE_CONTACT_EMAIL}?subject=${encodeURIComponent('Interactive Stream Key Request')}`}
                className="font-bold text-[#F6C915] hover:text-[#FFE047] underline underline-offset-2"
              >
                {INTERACTIVE_CONTACT_EMAIL}
              </a>{' '}
              or contact{' '}
              <a
                href={INTERACTIVE_CONTACT_TIKTOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#F6C915] hover:text-[#FFE047] underline underline-offset-2"
              >
                {INTERACTIVE_CONTACT_TIKTOK_HANDLE}
              </a>{' '}
              on TikTok to arrange your stream key.
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`mailto:${INTERACTIVE_CONTACT_EMAIL}?subject=${encodeURIComponent('Interactive Stream Key Request')}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6C915]/15 hover:bg-[#F6C915]/25 border border-[#F6C915]/50 text-[#F6C915] font-bold text-xs transition-colors whitespace-nowrap"
              >
                <Mail size={14} />
                <span>Email Admin</span>
              </a>
              <a
                href={INTERACTIVE_CONTACT_TIKTOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs transition-colors whitespace-nowrap"
              >
                <span>TikTok {INTERACTIVE_CONTACT_TIKTOK_HANDLE}</span>
                <ArrowUpRight size={14} />
              </a>
            </div>
          </div>

          {isRegisteredSignedIn && !activeStreamer && (
            <form
              onSubmit={handleUnifiedKeySubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-white/10"
            >
              <input
                type="text"
                placeholder="TikTok @username (e.g. @mrdimpz)"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                required
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 text-xs sm:text-sm text-white placeholder-[#9E8BB5] focus:outline-none focus:border-[#F6C915]"
              />
              <input
                type="password"
                placeholder="LIVE-XXXX-XXXX"
                value={streamKeyInput}
                onChange={(e) => setStreamKeyInput(e.target.value.toUpperCase())}
                required
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 text-xs sm:text-sm font-mono uppercase text-white placeholder-[#9E8BB5] focus:outline-none focus:border-[#F6C915]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-extrabold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
              >
                Unlock Unlimited Access
              </button>
            </form>
          )}

          {authError && (
            <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-400/40 text-xs text-rose-200 font-semibold">
              {authError}
            </div>
          )}
        </div>

        <MobileGameSelector items={INTERACTIVE_MOBILE_GAMES} label="Select an Interactive Game" />

        <div className="game-list">
          <article className="game-card is-featured">
            <div className="card-top">
              <span className="category-label">
                FEATURED LIVE SHOW · 9:16 PHYSICS WORD BATTLE ROYALE
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('wbr')}
                <span className="card-number">01 /</span>
              </div>
            </div>
            <div className="featured-layout">
              <Link
                to="/interactive-games/short-fuse"
                className="game-art game-art-thumb"
                aria-label="Play Short Fuse interactive physics word elimination game"
              >
                <img
                  className="game-thumbnail"
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  src="/shortfuse-website-thumbnail.svg"
                  alt="Preview of Short Fuse 9:16 vertical physics arena, escalating fuse rules, and live TikTok chat elimination show"
                />
              </Link>
              <div className="featured-body">
                <h3 className="text-balance">
                  Short <span className="text-[#F6C915]">Fuse</span> — Live Word Battle Royale
                </h3>
                <p>
                  Our flagship 9:16 vertical TikTok LIVE word elimination arena powered by real-time
                  2D physics avatars. Viewers drop straight into the chamber and race to type unique
                  words matching escalating wave rules before the fuse detonates—complete with
                  unlockable hats, trails, KO blasts, Hall of Fame, bot simulator, and custom rules.
                </p>
                <div className="featured-meta">
                  <span>2D Physics Arena</span>
                  <span aria-hidden="true">·</span>
                  <span>27 Hats &amp; 12 Trails</span>
                  <span aria-hidden="true">·</span>
                  <span>Battle &amp; Race Modes</span>
                  <span aria-hidden="true">·</span>
                  <span>Synced 9:16 Overlay</span>
                </div>
                <div className="mt-auto pt-4 border-t border-[#F6C915]/30 flex flex-wrap items-center justify-between gap-3">
                  <Link className="hero-cta-btn" to="/interactive-games/short-fuse">
                    <span>Play Short Fuse</span>
                    <ArrowUpRight size={18} />
                  </Link>
                  <div className="flex items-center gap-2 flex-wrap">
                    {renderAllTimeButton('wbr', 'Short Fuse')}
                    <LiveOverlayButton
                      gameTitle="Short Fuse"
                      gameSlug="short-fuse"
                      streamerHandle={activeStreamer?.username}
                      recommendedSize="715 × 760 or 1430 × 1520"
                      label="LIVE Overlay"
                      onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                    />
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article className="game-card is-first">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('wikirec')}
                <span className="card-number">02 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/wikirec"
              className="game-art game-art-thumb"
              aria-label="Play WiKirecTangled interactive game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/wikirecint-website-thumbnail.svg"
                alt="Preview of the WiKirecTangled Interactive 8-connected Wikipedia word grid and TikTok Live chat bridge"
              />
            </Link>
            <h3>WiKirecTangled</h3>
            <p>
              Trace 8-connected word paths across a tactile 3D keycap board to unlock Common, Rare,
              and Ultra tiers while racing to uncover the hidden Wikipedia Article Title. Supports
              Solo Daily, Endless Practice, 4×4 Blitz, and TikTok Live Streamer mode.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/wikirec">
                Play WiKirecTangled{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('wikirec', 'WiKirecTangled')}
                <LiveOverlayButton
                  gameTitle="WiKirecTangled"
                  gameSlug="wikirec"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('wikicon')}
                <span className="card-number">03 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/wikicon"
              className="game-art game-art-thumb"
              aria-label="Play WikiContexto interactive game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/wikiconint-website-thumbnail.svg"
                alt="Preview of the WikiContexto Interactive redacted Wikipedia article discovery arena and TikTok Live chat stream"
              />
            </Link>
            <h3>WikiContexto</h3>
            <p>
              Uncover a redacted Wikipedia article word-by-word using semantic closeness rankings,
              swipe hidden target words on the 3D keycap matrix, or connect your TikTok Live chat so
              viewers can solve the article together in real time.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/wikicon">
                Play WikiContexto{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('wikicon', 'WikiContexto')}
                <LiveOverlayButton
                  gameTitle="WikiContexto"
                  gameSlug="wikicon"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('squaredint')}
                <span className="card-number">04 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/squared"
              className="game-art game-art-thumb"
              aria-label="Play Squared Interactive game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/squaredint-website-thumbnail.svg"
                alt="Preview of the Squared Interactive 4x4 grid, TikTok Live chat commands, and live leaderboard"
              />
            </Link>
            <h3>Squared Interactive</h3>
            <p>
              Host the 4×4 word grid live on TikTok. Viewers race in chat to claim 4+ letter words
              and bonus words, trigger <code>!rotate</code> and <code>!hint</code> commands, and
              climb the live stream leaderboard.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/squared">
                Play Squared Interactive{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('squaredint', 'Squared Interactive')}
                <LiveOverlayButton
                  gameTitle="Squared Interactive"
                  gameSlug="squaredint"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('destackint')}
                <span className="card-number">05 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/destack"
              className="game-art game-art-thumb"
              aria-label="Play DeStack Interactive game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/destackint-website-thumbnail.svg"
                alt="Preview of the DeStack Interactive 4-layer word pyramid, auto-reveal timer, and TikTok Live chat speed leaderboard"
              />
            </Link>
            <h3>DeStack Interactive</h3>
            <p>
              Unstack the 4-layer word pyramid live on TikTok. Viewers race in chat to spot valid
              5-letter words from exposed top-layer tiles before the auto-reveal timer expires,
              earning speed-bonus points on the running stream scoreboard.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/destack">
                Play DeStack Interactive{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('destackint', 'DeStack Interactive')}
                <LiveOverlayButton
                  gameTitle="DeStack Interactive"
                  gameSlug="destackint"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('crowdle')}
                <span className="card-number">06 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/crowdle"
              className="game-art game-art-thumb"
              aria-label="Play Crowdle interactive game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/crowdle-website-thumbnail.svg"
                alt="Preview of Crowdle live crowd-voted Wordle grid, Decision Sync timer, and streak progression"
              />
            </Link>
            <h3>Crowdle</h3>
            <p>
              Crowd-voted Wordle built for TikTok Live. Viewers cast votes in chat during the
              Decision Sync timer to lock in the #1 consensus word across 5- to 8-letter stages,
              Endless Chain mode, and First-to-Find bonuses.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/crowdle">
                Play Crowdle{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('crowdle', 'Crowdle')}
                <LiveOverlayButton
                  gameTitle="Crowdle"
                  gameSlug="crowdle"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('mpsearchint')}
                <span className="card-number">07 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/mpsearch"
              className="game-art game-art-thumb"
              aria-label="Play MP Search Interactive game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/mpsearch-website-thumbnail.svg"
                alt="Preview of MP Search Interactive 10×10 word search grid, word-length live scoreboard, and Top 1–5 podium overlay"
              />
            </Link>
            <h3>MP Search Interactive</h3>
            <p>
              Live 10×10 crowd word search with no target word bank. Viewers scan the board to spot
              8 to 12 hidden words per round, earning points by word length toward the Places 1–5
              podium popup across a 12-month (368-puzzle) random archive.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/mpsearch">
                Play MP Search{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('mpsearchint', 'MP Search Interactive')}
                <LiveOverlayButton
                  gameTitle="MP Search Interactive"
                  gameSlug="mpsearch"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('inkstream')}
                <span className="card-number">08 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/inkstream"
              className="game-art game-art-thumb"
              aria-label="Play InkStream interactive drawing game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/inkstream-website-thumbnail.svg"
                alt="Preview of InkStream live drawing canvas, private streamer word picker, and TikTok LIVE chat guessing scoreboard"
              />
            </Link>
            <h3>InkStream</h3>
            <p>
              Draw live while your TikTok chat races to guess the secret word. Host solo or up to
              20-player rooms with a private off-stream word picker popup, dedicated TikTok viewer
              scoreboard, TikFinity &amp; BetterTok webhook support, and downloadable artwork gallery.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/inkstream">
                Play InkStream{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('inkstream', 'InkStream')}
                <LiveOverlayButton
                  gameTitle="InkStream"
                  gameSlug="inkstream"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('mpwh')}
                <span className="card-number">09 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/mpwh"
              className="game-art game-art-thumb"
              aria-label="Play Word Hunt Extreme interactive alphabetical ladder game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/mpwh-website-thumbnail.svg"
                alt="Preview of Word Hunt Extreme alphabetical A to Z word ladder with auto-filled 3D gold tiles and 4-second TikTok LIVE lag window"
              />
            </Link>
            <h3>Word Hunt Extreme</h3>
            <p>
              Pinch hidden 4–8 letter words alphabetically between A and Z in Classic, Dual Ladder,
              or Quad Hunt modes. Features auto-filled shared prefix tiles, bisect &amp; letter clue
              hints, 7 language dictionaries, and a 4-second TikTok LIVE stream-lag winner buffer.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/mpwh">
                Play Word Hunt Extreme{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('mpwh', 'Word Hunt Extreme')}
                <LiveOverlayButton
                  gameTitle="Word Hunt Extreme"
                  gameSlug="mpwh"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('tow')}
                <span className="card-number">10 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/tow"
              className="game-art game-art-thumb"
              aria-label="Play Tug of Words interactive Red vs Blue territory word war"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/tow-website-thumbnail.svg"
                alt="Preview of Tug of Words 9:16 vertical Team Red vs Team Blue territory battlefield, horizon laser border, power-up orbs, and live TikTok chat show"
              />
            </Link>
            <h3>Tug of Words</h3>
            <p>
              9:16 vertical TikTok LIVE Team Red vs Team Blue territory tug-of-war. Viewers
              auto-balance onto squads and fire validated words to push the laser horizon border,
              claim 2X Push, Shield Break, and Invert Control orbs, trigger Golden Bounties, and
              dominate 60-second Overdrive matches.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/tow">
                Play Tug of Words{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('tow', 'Tug of Words')}
                <LiveOverlayButton
                  gameTitle="Tug of Words"
                  gameSlug="tow"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('grandwheelint')}
                <span className="card-number">11 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/grandwheel"
              className="game-art game-art-thumb"
              aria-label="Play Grand Wheel Live interactive TikTok democratic letter voting board show"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/grandwheelint-website-thumbnail.svg"
                alt="Preview of Grand Wheel Live democratic letter vote timer, 4x14 flipping puzzle board, live TikTok chat feed, and 9:16 broadcast overlay"
              />
            </Link>
            <h3>Grand Wheel Live</h3>
            <p>
              Vote together live with TikTok chat across 560 puzzles in 8 categories! Viewers
              type letters before the choice timer hits zero and the most popular letter flips
              onto the 4×14 board—or race to type the full phrase first, with Automatic Mode,
              Host Custom Puzzles, Hall of Fame, and a synced 9:16 LIVE Overlay.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/grandwheel">
                Play Grand Wheel Live{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('grandwheelint', 'Grand Wheel Live')}
                <LiveOverlayButton
                  gameTitle="Grand Wheel Live"
                  gameSlug="grandwheel"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('feudint')}
                <span className="card-number">12 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/feud"
              className="game-art game-art-thumb"
              aria-label="Play Feud Live interactive TikTok survey game show"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/feudint-website-thumbnail.svg"
                alt="Preview of Feud Live classic 2-column gold-bezel survey board, 85% fuzzy matching, Red X strike indicators, and 9:16 TikTok LIVE broadcast overlay"
              />
            </Link>
            <h3>Feud Live</h3>
            <p>
              Host classic TV survey battles live with TikTok chat, simulated bots, or local
              contestants across 20 classic surveys and custom questions! Features 3 timed tries
              with Red X strikes, 85% fuzzy &amp; synonym matching, Top 10 Finalists vs. The Chat
              showdowns, Hall of Fame pop-ups, and a synced 9:16 LIVE Overlay.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/feud">
                Play Feud Live{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('feudint', 'Feud Live')}
                <LiveOverlayButton
                  gameTitle="Feud Live"
                  gameSlug="feud"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('pointlessint')}
                <span className="card-number">13 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/pointless"
              className="game-art game-art-thumb"
              aria-label="Play Pointless Live 100-person obscure trivia game show"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/pointlessint-website-thumbnail.svg"
                alt="Preview of Pointless Live animated 100 to 0 countdown tower, royal plum and gold clue board, and 715 by 760 TikTok LIVE overlay"
              />
            </Link>
            <h3>Pointless Live</h3>
            <p>
              Play the iconic 100-person obscure trivia TV show where everyone in TikTok LIVE
              chat plays together on the live scoreboard, or practice solo vs AI pairs! Features
              a full-screen 100→0 Pointless Column reveal showing player avatars as it passes
              their scores, Open, Board, Head-to-Head &amp; Jackpot Final rounds, Auto-Play, and
              a synced LIVE Studio Overlay.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/pointless">
                Play Pointless Live{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('pointlessint', 'Pointless Live')}
                <LiveOverlayButton
                  gameTitle="Pointless Live"
                  gameSlug="pointless"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('flipgridint')}
                <span className="card-number">14 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/flipgrid"
              className="game-art game-art-thumb"
              aria-label="Play FlipGrid Live interactive TikTok LIVE coordinate memory match game"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/flipgrid-website-thumbnail.svg"
                alt="Preview of FlipGrid Live 4 by 4 and 6 by 6 royal plum and gold coordinate memory board with TikTok LIVE chat commands and overlay"
              />
            </Link>
            <h3>FlipGrid Live</h3>
            <p>
              Turn your TikTok LIVE chat into a high-energy coordinate memory arena! Viewers type
              tile pairs like <code>A1 B3</code> across 4×4 or 6×6 boards in Symbols or Numbers
              mode to build streak combos, check live rankings with <code>!score</code> and{' '}
              <code>!top</code>, and compete on a synced 715×760 LIVE Studio Overlay with Peek,
              Bot Simulator, and Auto-Next-Round controls.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/flipgrid">
                Play FlipGrid Live{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('flipgridint', 'FlipGrid Live')}
                <LiveOverlayButton
                  gameTitle="FlipGrid Live"
                  gameSlug="flipgrid"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('introdrop')}
                <span className="card-number">15 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/introdrop"
              className="game-art game-art-thumb"
              aria-label="Play IntroDrop Live interactive TikTok LIVE music intro quiz"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/introdrop-website-thumbnail.svg"
                alt="Preview of IntroDrop Live royal plum and gold spinning vinyl disc, audio waveform, and TikTok LIVE chat speed-guess winners"
              />
            </Link>
            <h3>IntroDrop Live</h3>
            <p>
              Drop 1s to 30s music intros live on stream and let your TikTok chat race to name the
              track! Built with starter playlists, Spotify/CSV bulk tracklist import, Heardle
              progressive clips, fuzzy chat matching with speed, podium &amp; streak bonuses,
              anti-spoiler chat masking, and a synced 715×760 LIVE Studio Overlay.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/introdrop">
                Play IntroDrop Live{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('introdrop', 'IntroDrop Live')}
                <LiveOverlayButton
                  gameTitle="IntroDrop Live"
                  gameSlug="introdrop"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('multiworm')}
                <span className="card-number">16 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/multiworm"
              className="game-art game-art-thumb"
              aria-label="Play MultiWorm Live interactive TikTok LIVE artillery battle royale"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/multiworm-website-thumbnail.svg"
                alt="Preview of MultiWorm Live destructible green hills, 60-player worms with bazookas, trajectory arcs, wind gauge, and 715x760 TikTok LIVE overlay"
              />
            </Link>
            <h3>MultiWorm Live</h3>
            <p>
              Launch a 60-player destructible-terrain artillery battle royale live in TikTok chat!
              Viewers type <code>!join</code> to parachute onto the island, switch aim with{' '}
              <code>left</code>/<code>right</code>, and fire bazookas with{' '}
              <code>angle power</code> (like <code>45 80</code>) across Simultaneous or Sequential
              rounds with live wind, scorched craters, roster tethers, bots, and a synced 715×760
              LIVE Studio Overlay.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/multiworm">
                Play MultiWorm Live{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('multiworm', 'MultiWorm Live')}
                <LiveOverlayButton
                  gameTitle="MultiWorm Live"
                  gameSlug="multiworm"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="715 × 760 or 1430 × 1520"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <span className="card-number">17 /</span>
            </div>
            <a
              href="https://cascade.missingpiecepuzzles.fun/"
              target="_blank"
              rel="noopener noreferrer"
              className="game-art game-art-thumb"
              aria-label="Play Grand Cascade Marble Run at cascade.missingpiecepuzzles.fun"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/cascade-website-thumbnail.svg"
                alt="Preview of Grand Cascade 2D/3D vertical marble run with racing marbles, golden track chutes, bumpers, live Top Racers leaderboard, progress rail, and chat power-ups"
              />
            </a>
            <h3>Grand Cascade Marble Run</h3>
            <p>
              Drop up to 100 TikTok LIVE viewers into a 2D/3D vertical marble run! Answer the
              pre-race quiz with <code>A</code>–<code>D</code> for grid perks, trigger live
              power-ups like <code>!boost</code>, <code>!shield</code>, and <code>!chaos</code>,
              and unlock custom marble skins on the dedicated Grand Cascade app.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <a
                className="game-link"
                href="https://cascade.missingpiecepuzzles.fun/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Play Grand Cascade{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </a>
            </div>
          </article>

          <article className="game-card">
            <div className="card-top">
              <span className="category-label">
                <span className="status-dot" /> NOW PLAYING
              </span>
              <div className="flex items-center gap-2">
                {renderLimitBadge('quizcity')}
                <span className="card-number">18 /</span>
              </div>
            </div>
            <Link
              to="/interactive-games/quizcity"
              className="game-art game-art-thumb"
              aria-label="Play Missing Piece: Quiz City 3D TikTok LIVE trivia city-builder"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/quizcity-website-thumbnail.svg"
                alt="Preview of Missing Piece: Quiz City 3D floating island skyline with interlocking puzzle-piece skyscrapers, golden fastest-answer crowns, blueprint grid, and A/B/C/D trivia overlay"
              />
            </Link>
            <h3>Missing Piece: Quiz City</h3>
            <p>
              Build a living 3D puzzle-piece skyline live in TikTok chat! Viewers type{' '}
              <code>!play</code> to join and claim a plot, then answer 520+ trivia questions (or
              your own custom packs) with <code>A</code>–<code>D</code> or the full answer to drop
              interlocking towers from cottages to golden megatall spires across 4 3D themes
              (Blueprint, Cyberpunk, Medieval, Space Colony), <code>16:9</code> /{' '}
              <code>9:16</code> / Chroma modes, and a synced LIVE Studio Overlay.
            </p>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 flex-wrap">
              <Link className="game-link" to="/interactive-games/quizcity">
                Play Quiz City{' '}
                <span>
                  <ArrowUpRight size={22} />
                </span>
              </Link>
              <div className="flex items-center gap-2 flex-wrap">
                {renderAllTimeButton('quizcity', 'Quiz City')}
                <LiveOverlayButton
                  gameTitle="Quiz City"
                  gameSlug="quizcity"
                  streamerHandle={activeStreamer?.username}
                  recommendedSize="1280 × 720 or 720 × 1280"
                  label="LIVE Overlay"
                  onRequireAuth={isRegisteredSignedIn ? undefined : () => openAuthModal('login')}
                />
              </div>
            </div>
          </article>
        </div>

        <GorillaShackTile />

        <SeoGuideSection variant="interactive" />

        <div className="collection-notice">
          <div>
            <h3>Live interactive stream schedule</h3>
            <p>
              Streaming live soon on TikTok: Follow <strong>@MissingPiecePuzzles</strong> to play
              along in chat with fellow solvers and join the interactive live community.
            </p>
          </div>
          <a
            className="button button-dark"
            style={{ marginLeft: 'auto', whiteSpace: 'nowrap' }}
            href="https://www.tiktok.com/@MissingPiecePuzzles"
            target="_blank"
            rel="noopener noreferrer"
          >
            Follow on TikTok <ArrowUpRight size={16} />
          </a>
        </div>

        <Suspense fallback={null}>
          {showAdminModal && (
            <AdminPortalModal
              open={showAdminModal}
              onClose={() => setShowAdminModal(false)}
            />
          )}
          {showAdminPanel && (
            <AdminPanelModal
              open={showAdminPanel}
              onClose={() => setShowAdminPanel(false)}
            />
          )}
          {showProfileModal && (
            <UnifiedAuthModal
              isOpen={showProfileModal}
              onClose={() => setShowProfileModal(false)}
              user={siteUser}
              initialTab="account"
              initialAuthMode={authModalMode}
            />
          )}
          {allTimeModalScope !== null && (
            <InteractiveAllTimeModal
              isOpen={allTimeModalScope !== null}
              onClose={() => setAllTimeModalScope(null)}
              initialScope={allTimeModalScope}
            />
          )}
        </Suspense>
      </section>
    </main>
  );
}

export default InteractiveGamesPage;
