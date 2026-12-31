/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, Suspense, lazy, useEffect, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { CookieBanner } from '@/components/cookie-banner';
import { MobileHeaderDrawer } from '@/components/mobile-header-drawer';
import { ChristmasGarland, ChristmasSnowfall } from '@/components/christmas-atmosphere';
import { refreshRegisteredUserLoadouts } from '@/lib/shortfuse-cosmetics';
import HomePage from '@/routes/home';

function isDynamicImportError(err: unknown): boolean {
  const msg = String((err as { message?: unknown })?.message ?? err ?? '').toLowerCase();
  return (
    msg.includes('dynamically imported module') ||
    msg.includes('failed to fetch') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('load failed')
  );
}

function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const delays = [350, 900];
    let lastError: unknown;

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
        if (attempt < delays.length) {
          await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        }
      }
    }

    // If retries still failed due to a stale Vite dep/chunk hash, perform one guarded reload
    if (typeof window !== 'undefined' && isDynamicImportError(lastError)) {
      const storageKey = `mp_chunk_reload:${window.location.pathname}`;
      try {
        const lastReload = Number(window.sessionStorage.getItem(storageKey) || '0');
        if (!lastReload || Date.now() - lastReload > 15_000) {
          window.sessionStorage.setItem(storageKey, String(Date.now()));
          window.location.reload();
          // Keep Suspense pending while the browser reloads cleanly
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Ignore sessionStorage errors and fall through to ErrorBoundary
      }
    }

    throw lastError;
  });
}

const InteractiveGamesPage = lazyWithRetry(() => import('@/routes/interactive-games'));
const SoloGamesPage = lazyWithRetry(() => import('@/routes/solo-games'));
const RebusPage = lazyWithRetry(() => import('@/routes/rebus'));
const SquaredPage = lazyWithRetry(() => import('@/routes/squared'));
const ThematixPage = lazyWithRetry(() => import('@/routes/thematix'));
const DeStackPage = lazyWithRetry(() => import('@/routes/destack'));
const UnolingoPage = lazyWithRetry(() => import('@/routes/unolingo'));
const WikiRecSoloPage = lazyWithRetry(() => import('@/routes/wikirec-solo'));
const WikiConSoloPage = lazyWithRetry(() => import('@/routes/wikicon-solo'));
const MPSearchPage = lazyWithRetry(() => import('@/routes/mpsearch'));
const MPDifferencePage = lazyWithRetry(() => import('@/routes/mpdifference'));
const MPColossalPage = lazyWithRetry(() => import('@/routes/mpcolossal'));
const ColossalCoopPage = lazyWithRetry(() => import('@/routes/colossal-coop'));
const TekscodlePage = lazyWithRetry(() => import('@/routes/tekscodle'));
const WordHuntSoloPage = lazyWithRetry(() => import('@/routes/wordhunt'));
const GoingDeepPage = lazyWithRetry(() => import('@/routes/goingdeep'));
const WordlockPage = lazyWithRetry(() => import('@/routes/wordlock'));
const CrossJigPage = lazyWithRetry(() => import('@/routes/crossjig'));
const CrossJigDaymoPage = lazyWithRetry(() => import('@/routes/crossjig-daymo'));
const GrandWheelPage = lazyWithRetry(() => import('@/routes/grandwheel'));
const LexiCubePage = lazyWithRetry(() => import('@/routes/lexicube'));
const GrandTierPage = lazyWithRetry(() => import('@/routes/grandtier'));
const StrataPage = lazyWithRetry(() => import('@/routes/strata'));
const FeudSoloPage = lazyWithRetry(() => import('@/routes/feud-solo'));
const PointlessSoloPage = lazyWithRetry(() => import('@/routes/pointless-solo'));
const FlipGridSoloPage = lazyWithRetry(() => import('@/routes/flipgrid-solo'));
const IntroDropSoloPage = lazyWithRetry(() => import('@/routes/introdrop-solo'));
const ShortFuseSoloPage = lazyWithRetry(() => import('@/routes/short-fuse-solo'));
const SquaredIntGamePage = lazyWithRetry(() => import('@/routes/squaredint-game'));
const WikirecGamePage = lazyWithRetry(() => import('@/routes/wikirec-game'));
const WikiconGamePage = lazyWithRetry(() => import('@/routes/wikicon-game'));
const LexiGamePage = lazyWithRetry(() => import('@/routes/lexi-game'));
const DeStackIntGamePage = lazyWithRetry(() => import('@/routes/destackint-game'));
const CrowdleGamePage = lazyWithRetry(() =>
  import('@/routes/crowdle-game').then((m) => ({ default: m.CrowdleGamePage }))
);
const MPSearchIntGamePage = lazyWithRetry(() => import('@/routes/mpsearchint-game'));
const InkStreamGamePage = lazyWithRetry(() => import('@/routes/inkstream-game'));
const MpwhGamePage = lazyWithRetry(() => import('@/routes/mpwh-game'));
const WbrGamePage = lazyWithRetry(() => import('@/routes/wbr-game'));
const TowGamePage = lazyWithRetry(() => import('@/routes/tow-game'));
const GrandWheelGamePage = lazyWithRetry(() => import('@/routes/grandwheel-game'));
const FeudGamePage = lazyWithRetry(() => import('@/routes/feud-game'));
const PointlessGamePage = lazyWithRetry(() => import('@/routes/pointless-game'));
const FlipGridGamePage = lazyWithRetry(() => import('@/routes/flipgrid-game'));
const IntroDropGamePage = lazyWithRetry(() => import('@/routes/introdrop-game'));
const MultiWormGamePage = lazyWithRetry(() => import('@/routes/multiworm-game'));
const QuizCityGamePage = lazyWithRetry(() => import('@/routes/quizcity-game'));
const InteractiveOverlaysWallPage = lazyWithRetry(() => import('@/routes/interactive-overlays'));
const PopupPage = lazyWithRetry(() => import('@/routes/popup'));
const CakePingPage = lazyWithRetry(() => import('@/routes/cakeping'));
const TtluPage = lazyWithRetry(() => import('@/routes/ttlu'));
const ChatPage = lazyWithRetry(() => import('@/routes/chat'));
const AboutPage = lazyWithRetry(() => import('@/routes/about'));
const ContactPage = lazyWithRetry(() => import('@/routes/contact'));
const TermsPage = lazyWithRetry(() => import('@/routes/terms'));
const NotFoundPage = lazyWithRetry(() => import('@/routes/not-found'));

import {
  buildStructuredData,
  resolveSeoForPath,
  SITE_ORIGIN,
} from '@/lib/seo-catalog';

const STANDALONE_GAME_PATHS = new Set([
  '/solo-games/rebus',
  '/solo-games/squared',
  '/solo-games/thematix',
  '/solo-games/destack',
  '/solo-games/unolingo',
  '/solo-games/wikirec',
  '/solo-games/wikicon',
  '/solo-games/mpsearch',
  '/solo-games/mpdifference',
  '/solo-games/mpcolossal',
  '/solo-games/colossal-coop',
  '/solo-games/tekscodle',
  '/solo-games/wordhunt',
  '/solo-games/goingdeep',
  '/solo-games/wordlock',
  '/solo-games/crossjig',
  '/solo-games/crossjig/daymo',
  '/crossjig/daymo',
  '/solo-games/grandwheel',
  '/solo-games/lexicube',
  '/solo-games/grandtier',
  '/solo-games/strata',
  '/solo-games/feud',
  '/solo-games/pointless',
  '/solo-games/flipgrid',
  '/solo-games/introdrop',
  '/solo-games/short-fuse',
  '/interactive-games/overlays',
  '/interactive-games/wikirec',
  '/interactive-games/wikirec/overlay',
  '/interactive-games/wikicon',
  '/interactive-games/wikicon/overlay',
  '/interactive-games/squared',
  '/interactive-games/squared/overlay',
  '/interactive-games/squaredint',
  '/interactive-games/squaredint/overlay',
  '/interactive-games/lexi',
  '/interactive-games/lexi/overlay',
  '/interactive-games/destack',
  '/interactive-games/destack/overlay',
  '/interactive-games/destackint',
  '/interactive-games/destackint/overlay',
  '/interactive-games/crowdle',
  '/interactive-games/crowdle/overlay',
  '/interactive-games/mpsearch',
  '/interactive-games/mpsearch/overlay',
  '/interactive-games/mpsearchint',
  '/interactive-games/mpsearchint/overlay',
  '/interactive-games/inkstream',
  '/interactive-games/inkstream/overlay',
  '/interactive-games/mpwh',
  '/interactive-games/mpwh/overlay',
  '/interactive-games/short-fuse',
  '/interactive-games/short-fuse/overlay',
  '/interactive-games/wbr',
  '/interactive-games/wbr/overlay',
  '/interactive-games/tow',
  '/interactive-games/tow/overlay',
  '/interactive-games/grandwheel',
  '/interactive-games/grandwheel/overlay',
  '/interactive-games/grandwheelint',
  '/interactive-games/grandwheelint/overlay',
  '/interactive-games/feud',
  '/interactive-games/feud/overlay',
  '/interactive-games/feudint',
  '/interactive-games/feudint/overlay',
  '/interactive-games/pointless',
  '/interactive-games/pointless/overlay',
  '/interactive-games/pointlessint',
  '/interactive-games/pointlessint/overlay',
  '/interactive-games/flipgrid',
  '/interactive-games/flipgrid/overlay',
  '/interactive-games/flipgridint',
  '/interactive-games/flipgridint/overlay',
  '/interactive-games/introdrop',
  '/interactive-games/introdrop/overlay',
  '/interactive-games/multiworm',
  '/interactive-games/multiworm/overlay',
  '/interactive-games/quizcity',
  '/interactive-games/quizcity/overlay',
  '/popup',
  '/popup/overlay',
  '/chat',
]);

function RouteFallback({ transparent = false }: { transparent?: boolean }) {
  return (
    <div
      className={
        transparent
          ? 'min-h-screen w-full bg-transparent'
          : 'min-h-screen w-full flex items-center justify-center bg-[#071A12] text-[#F6C915] font-sans text-sm font-semibold'
      }
      aria-busy="true"
    >
      {!transparent && <span>Loading game...</span>}
    </div>
  );
}

function updateMetaTag(attrName: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector(`meta[${attrName}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertRouteJsonLd(data: Record<string, unknown>) {
  let script = document.getElementById('mp-route-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'mp-route-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

function AppShell() {
  const location = useLocation();
  const normalizedPathname = location.pathname.replace(/\/+$/, '') || '/';
  const isCakePingRoute =
    normalizedPathname === '/cakeping' || normalizedPathname.startsWith('/cakeping/');
  const isTtluRoute =
    normalizedPathname === '/ttlu' || normalizedPathname.startsWith('/ttlu/');
  const isStandaloneGame =
    STANDALONE_GAME_PATHS.has(normalizedPathname) || isCakePingRoute || isTtluRoute;
  const isPopupRoute = normalizedPathname === '/popup' || normalizedPathname === '/popup/overlay';
  const isChatRoute = normalizedPathname === '/chat';
  const isOverlayRoute =
    normalizedPathname.endsWith('/overlay') ||
    (isPopupRoute && new URLSearchParams(location.search).get('mode') === 'overlay');

  useEffect(() => {
    void refreshRegisteredUserLoadouts(false);
    const onUsersUpdated = () => {
      void refreshRegisteredUserLoadouts(false);
    };
    window.addEventListener('mp-registered-users-updated', onUsersUpdated);
    return () => {
      window.removeEventListener('mp-registered-users-updated', onUsersUpdated);
    };
  }, []);

  useEffect(() => {
    const origin =
      typeof window !== 'undefined' && window.location.hostname === 'missingpiecepuzzles.fun'
        ? SITE_ORIGIN
        : typeof window !== 'undefined'
          ? window.location.origin
          : SITE_ORIGIN;

    const meta = resolveSeoForPath(location.pathname, origin);
    const canonicalUrl = `${origin}${meta.canonicalPath}`;
    const ogImageUrl = `${origin}${meta.ogImagePath}`;

    document.title = meta.title;
    updateMetaTag('name', 'robots', meta.robots);
    updateMetaTag('name', 'description', meta.description);
    updateMetaTag('name', 'keywords', meta.keywords);
    updateMetaTag('property', 'og:title', meta.title);
    updateMetaTag('property', 'og:description', meta.description);
    updateMetaTag('property', 'og:url', canonicalUrl);
    updateMetaTag('property', 'og:image', ogImageUrl);
    updateMetaTag('property', 'og:image:alt', meta.ogImageAlt);
    updateMetaTag('name', 'twitter:title', meta.title);
    updateMetaTag('name', 'twitter:description', meta.description);
    updateMetaTag('name', 'twitter:image', ogImageUrl);

    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);

    upsertRouteJsonLd(buildStructuredData(meta, origin));

    if (location.hash) {
      const id = location.hash.slice(1);
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  const isEmbeddedOverlay =
    isOverlayRoute && new URLSearchParams(location.search).get('embed') === '1';
  const isInteractiveGameRoute = location.pathname.startsWith('/interactive-games');

  if (isStandaloneGame) {
    return (
      <>
        <ChristmasSnowfall
          disabled={isPopupRoute || isEmbeddedOverlay || isOverlayRoute || isInteractiveGameRoute}
        />
        {!isPopupRoute && !isCakePingRoute && !isTtluRoute && !isChatRoute && <MobileHeaderDrawer />}
        <Suspense fallback={<RouteFallback transparent={isOverlayRoute} />}>
          <Routes>
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/popup" element={<PopupPage />} />
          <Route path="/popup/overlay" element={<PopupPage />} />
          <Route path="/cakeping" element={<CakePingPage />} />
          <Route path="/cakeping/submit/:slug" element={<CakePingPage />} />
          <Route path="/cakeping/*" element={<CakePingPage />} />
          <Route path="/ttlu" element={<TtluPage />} />
          <Route path="/ttlu/*" element={<TtluPage />} />
          <Route path="/solo-games/rebus" element={<RebusPage />} />
          <Route path="/solo-games/squared" element={<SquaredPage />} />
          <Route path="/solo-games/thematix" element={<ThematixPage />} />
          <Route path="/solo-games/destack" element={<DeStackPage />} />
          <Route path="/solo-games/unolingo" element={<UnolingoPage />} />
          <Route path="/solo-games/wikirec" element={<WikiRecSoloPage />} />
          <Route path="/solo-games/wikicon" element={<WikiConSoloPage />} />
          <Route path="/solo-games/mpsearch" element={<MPSearchPage />} />
          <Route path="/solo-games/mpdifference" element={<MPDifferencePage />} />
          <Route path="/solo-games/mpcolossal" element={<MPColossalPage />} />
          <Route path="/solo-games/colossal-coop" element={<ColossalCoopPage />} />
          <Route path="/solo-games/tekscodle" element={<TekscodlePage />} />
          <Route path="/solo-games/wordhunt" element={<WordHuntSoloPage />} />
          <Route path="/solo-games/goingdeep" element={<GoingDeepPage />} />
          <Route path="/solo-games/wordlock" element={<WordlockPage />} />
          <Route path="/solo-games/crossjig" element={<CrossJigPage />} />
          <Route path="/solo-games/crossjig/daymo" element={<CrossJigDaymoPage />} />
          <Route path="/crossjig/daymo" element={<CrossJigDaymoPage />} />
          <Route path="/solo-games/grandwheel" element={<GrandWheelPage />} />
          <Route path="/solo-games/lexicube" element={<LexiCubePage />} />
          <Route path="/solo-games/grandtier" element={<GrandTierPage />} />
          <Route path="/solo-games/strata" element={<StrataPage />} />
          <Route path="/solo-games/feud" element={<FeudSoloPage />} />
          <Route path="/solo-games/pointless" element={<PointlessSoloPage />} />
          <Route path="/solo-games/flipgrid" element={<FlipGridSoloPage />} />
          <Route path="/solo-games/introdrop" element={<IntroDropSoloPage />} />
          <Route path="/solo-games/short-fuse" element={<ShortFuseSoloPage />} />
          <Route path="/interactive-games/overlays" element={<InteractiveOverlaysWallPage />} />
          <Route path="/interactive-games/wikirec" element={<WikirecGamePage />} />
          <Route path="/interactive-games/wikirec/overlay" element={<WikirecGamePage />} />
          <Route path="/interactive-games/wikicon" element={<WikiconGamePage />} />
          <Route path="/interactive-games/wikicon/overlay" element={<WikiconGamePage />} />
          <Route path="/interactive-games/squared" element={<SquaredIntGamePage />} />
          <Route path="/interactive-games/squared/overlay" element={<SquaredIntGamePage />} />
          <Route path="/interactive-games/squaredint" element={<SquaredIntGamePage />} />
          <Route path="/interactive-games/squaredint/overlay" element={<SquaredIntGamePage />} />
          <Route path="/interactive-games/lexi" element={<LexiGamePage />} />
          <Route path="/interactive-games/lexi/overlay" element={<LexiGamePage />} />
          <Route path="/interactive-games/destack" element={<DeStackIntGamePage />} />
          <Route path="/interactive-games/destack/overlay" element={<DeStackIntGamePage />} />
          <Route path="/interactive-games/destackint" element={<DeStackIntGamePage />} />
          <Route path="/interactive-games/destackint/overlay" element={<DeStackIntGamePage />} />
          <Route path="/interactive-games/crowdle" element={<CrowdleGamePage />} />
          <Route path="/interactive-games/crowdle/overlay" element={<CrowdleGamePage />} />
          <Route path="/interactive-games/mpsearch" element={<MPSearchIntGamePage />} />
          <Route path="/interactive-games/mpsearch/overlay" element={<MPSearchIntGamePage />} />
          <Route path="/interactive-games/mpsearchint" element={<MPSearchIntGamePage />} />
          <Route path="/interactive-games/mpsearchint/overlay" element={<MPSearchIntGamePage />} />
          <Route path="/interactive-games/inkstream" element={<InkStreamGamePage />} />
          <Route path="/interactive-games/inkstream/overlay" element={<InkStreamGamePage />} />
          <Route path="/interactive-games/mpwh" element={<MpwhGamePage />} />
          <Route path="/interactive-games/mpwh/overlay" element={<MpwhGamePage />} />
          <Route path="/interactive-games/short-fuse" element={<WbrGamePage />} />
          <Route path="/interactive-games/short-fuse/overlay" element={<WbrGamePage />} />
          <Route path="/interactive-games/wbr" element={<WbrGamePage />} />
          <Route path="/interactive-games/wbr/overlay" element={<WbrGamePage />} />
          <Route path="/interactive-games/tow" element={<TowGamePage />} />
          <Route path="/interactive-games/tow/overlay" element={<TowGamePage />} />
          <Route path="/interactive-games/grandwheel" element={<GrandWheelGamePage />} />
          <Route path="/interactive-games/grandwheel/overlay" element={<GrandWheelGamePage />} />
          <Route path="/interactive-games/grandwheelint" element={<GrandWheelGamePage />} />
          <Route path="/interactive-games/grandwheelint/overlay" element={<GrandWheelGamePage />} />
          <Route path="/interactive-games/feud" element={<FeudGamePage />} />
          <Route path="/interactive-games/feud/overlay" element={<FeudGamePage />} />
          <Route path="/interactive-games/feudint" element={<FeudGamePage />} />
          <Route path="/interactive-games/feudint/overlay" element={<FeudGamePage />} />
          <Route path="/interactive-games/pointless" element={<PointlessGamePage />} />
          <Route path="/interactive-games/pointless/overlay" element={<PointlessGamePage />} />
          <Route path="/interactive-games/pointlessint" element={<PointlessGamePage />} />
          <Route path="/interactive-games/pointlessint/overlay" element={<PointlessGamePage />} />
          <Route path="/interactive-games/flipgrid" element={<FlipGridGamePage />} />
          <Route path="/interactive-games/flipgrid/overlay" element={<FlipGridGamePage />} />
          <Route path="/interactive-games/flipgridint" element={<FlipGridGamePage />} />
          <Route path="/interactive-games/flipgridint/overlay" element={<FlipGridGamePage />} />
          <Route path="/interactive-games/introdrop" element={<IntroDropGamePage />} />
          <Route path="/interactive-games/introdrop/overlay" element={<IntroDropGamePage />} />
          <Route path="/interactive-games/multiworm" element={<MultiWormGamePage />} />
          <Route path="/interactive-games/multiworm/overlay" element={<MultiWormGamePage />} />
          <Route path="/interactive-games/quizcity" element={<QuizCityGamePage />} />
          <Route path="/interactive-games/quizcity/overlay" element={<QuizCityGamePage />} />
          </Routes>
        </Suspense>
      </>
    );
  }

  return (
    <div className="mp-site">
      <ChristmasSnowfall />
      <ChristmasGarland />
      <SiteHeader />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/interactive-games" element={<InteractiveGamesPage />} />
          <Route path="/interactive-games/wikirec" element={<WikirecGamePage />} />
          <Route path="/interactive-games/wikicon" element={<WikiconGamePage />} />
          <Route path="/interactive-games/squared" element={<SquaredIntGamePage />} />
          <Route path="/interactive-games/squaredint" element={<SquaredIntGamePage />} />
          <Route path="/interactive-games/lexi" element={<LexiGamePage />} />
          <Route path="/interactive-games/destack" element={<DeStackIntGamePage />} />
          <Route path="/interactive-games/destackint" element={<DeStackIntGamePage />} />
          <Route path="/interactive-games/crowdle" element={<CrowdleGamePage />} />
          <Route path="/interactive-games/mpsearch" element={<MPSearchIntGamePage />} />
          <Route path="/interactive-games/mpsearchint" element={<MPSearchIntGamePage />} />
          <Route path="/interactive-games/inkstream" element={<InkStreamGamePage />} />
          <Route path="/interactive-games/mpwh" element={<MpwhGamePage />} />
          <Route path="/interactive-games/short-fuse" element={<WbrGamePage />} />
          <Route path="/interactive-games/wbr" element={<WbrGamePage />} />
          <Route path="/interactive-games/tow" element={<TowGamePage />} />
          <Route path="/interactive-games/grandwheel" element={<GrandWheelGamePage />} />
          <Route path="/interactive-games/grandwheelint" element={<GrandWheelGamePage />} />
          <Route path="/interactive-games/feud" element={<FeudGamePage />} />
          <Route path="/interactive-games/feudint" element={<FeudGamePage />} />
          <Route path="/interactive-games/pointless" element={<PointlessGamePage />} />
          <Route path="/interactive-games/pointlessint" element={<PointlessGamePage />} />
          <Route path="/interactive-games/flipgrid" element={<FlipGridGamePage />} />
          <Route path="/interactive-games/flipgridint" element={<FlipGridGamePage />} />
          <Route path="/interactive-games/introdrop" element={<IntroDropGamePage />} />
          <Route path="/interactive-games/multiworm" element={<MultiWormGamePage />} />
          <Route path="/interactive-games/quizcity" element={<QuizCityGamePage />} />
          <Route path="/solo-games" element={<SoloGamesPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <SiteFooter />
      <CookieBanner />
    </div>
  );
}

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#071A12] text-[#F5F7F5] p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0D2B1E] border-2 border-[#D4A437] p-6 text-center space-y-4 shadow-2xl">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-12 h-12 rounded-full mx-auto object-contain"
            />
            <h1 className="text-lg font-extrabold text-[#F6C915]">
              Something went wrong
            </h1>
            <p className="text-xs text-[#CFE2D7] leading-relaxed">
              We ran into an unexpected issue loading your session or game state. Your saved
              progress remains safely stored.
            </p>
            {this.state.message && (
              <p className="text-[11px] font-mono text-rose-200 bg-black/40 border border-rose-400/30 rounded-xl p-2.5 break-words">
                {this.state.message}
              </p>
            )}
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.href = '/';
                }}
                className="px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#DC2626] text-white font-bold text-xs cursor-pointer"
              >
                Return Home
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
