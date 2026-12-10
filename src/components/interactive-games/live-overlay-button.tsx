import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MonitorPlay, Copy, Check, ExternalLink, X, Globe } from 'lucide-react';
import {
  buildLiveOverlayUrl,
  DEFAULT_PUBLIC_STUDIO_ORIGIN,
  getPublicStudioOrigin,
  isAiStudioProxyHost,
  setPublicStudioOrigin,
  type OverlayBackgroundMode,
} from '@/lib/live-overlay';

export const STANDARD_OVERLAY_SIZE = '715 × 760 or 1430 × 1520';

interface LiveOverlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  gameSlug: string;
  streamerHandle?: string | null;
  recommendedSize?: string;
}

export const LiveOverlayModal: React.FC<LiveOverlayModalProps> = ({
  isOpen,
  onClose,
  gameTitle,
  gameSlug,
  streamerHandle,
  recommendedSize = STANDARD_OVERLAY_SIZE,
}) => {
  const [bgMode, setBgMode] = useState<OverlayBackgroundMode>('transparent');
  const [copied, setCopied] = useState(false);
  const [studioOrigin, setStudioOrigin] = useState<string>(() => getPublicStudioOrigin());
  const [originDraft, setOriginDraft] = useState<string>(() => getPublicStudioOrigin());
  const [originSaved, setOriginSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const current = getPublicStudioOrigin();
      setStudioOrigin(current);
      setOriginDraft(current);
      setOriginSaved(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isProxyHost = isAiStudioProxyHost();
  const overlayUrl = buildLiveOverlayUrl(gameSlug, streamerHandle, bgMode, {
    preferPublicOrigin: true,
    publicOriginOverride: studioOrigin,
  });
  const previewUrl = buildLiveOverlayUrl(gameSlug, streamerHandle, 'dark', {
    preferPublicOrigin: false,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(overlayUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyOrigin = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = setPublicStudioOrigin(originDraft);
    setStudioOrigin(updated);
    setOriginDraft(updated);
    setOriginSaved(true);
    setTimeout(() => setOriginSaved(false), 1800);
  };

  const handleResetOrigin = () => {
    const updated = setPublicStudioOrigin(DEFAULT_PUBLIC_STUDIO_ORIGIN);
    setStudioOrigin(updated);
    setOriginDraft(updated);
    setOriginSaved(true);
    setTimeout(() => setOriginSaved(false), 1800);
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${gameTitle} LIVE Studio Overlay`}
      className="fixed inset-0 z-[99999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0e1222] border border-amber-400/45 shadow-2xl p-5 text-slate-100 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <MonitorPlay className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-white leading-snug">
                {gameTitle} — TikTok LIVE Studio Overlay
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                Shows essential live gameplay only — synced automatically with your host session.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close overlay modal"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBgMode('transparent')}
            className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              bgMode === 'transparent'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Transparent Background
          </button>
          <button
            type="button"
            onClick={() => setBgMode('dark')}
            className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              bgMode === 'dark'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Dark Studio Backdrop
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Browser Source URL
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={overlayUrl}
              onClick={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/50 border border-slate-700 font-mono text-xs text-amber-300 focus:outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>
        </div>

        {isProxyHost && (
          <form
            onSubmit={handleApplyOrigin}
            className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                <span>Public Studio Domain</span>
              </label>
              <button
                type="button"
                onClick={handleResetOrigin}
                className="text-[11px] text-slate-400 hover:text-amber-300 underline cursor-pointer"
              >
                Reset default
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={originDraft}
                onChange={(e) => setOriginDraft(e.target.value)}
                placeholder={DEFAULT_PUBLIC_STUDIO_ORIGIN}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/50 border border-slate-700 font-mono text-xs text-slate-200 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 shrink-0 cursor-pointer"
              >
                {originSaved ? 'Saved' : 'Set Domain'}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Uses your public site domain instead of preview links so TikTok LIVE Studio avoids reCAPTCHA and 403 login errors while syncing live via your Hostinger database.
            </p>
          </form>
        )}

        <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-xs text-slate-300 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="font-bold text-amber-300">TikTok LIVE Studio Setup</div>
            <span className="text-[11px] font-mono font-bold text-amber-200 bg-amber-400/10 border border-amber-400/30 rounded-md px-2 py-0.5">
              {recommendedSize}
            </span>
          </div>
          <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-slate-300">
            <li>In TikTok LIVE Studio, click <strong>Add Source → Browser</strong>.</li>
            <li>Paste the URL above and set size to <strong>{recommendedSize}</strong>.</li>
            <li>
              {isProxyHost
                ? 'Keep this host game open — moves sync live across your deployed domain and Studio without extra sign-in.'
                : 'Keep this host game open — all word reveals, timers, and rounds sync automatically across tabs and Studio.'}
            </li>
          </ol>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 text-xs font-bold cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Overlay</span>
          </a>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

interface LiveOverlayButtonProps {
  gameTitle: string;
  gameSlug: string;
  streamerHandle?: string | null;
  recommendedSize?: string;
  className?: string;
  label?: string;
  onRequireAuth?: () => void;
}

export const LiveOverlayButton: React.FC<LiveOverlayButtonProps> = ({
  gameTitle,
  gameSlug,
  streamerHandle,
  recommendedSize,
  className = '',
  label = 'LIVE Overlay',
  onRequireAuth,
}) => {
  const [open, setOpen] = useState(false);

  const handleOpenClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (onRequireAuth) {
      onRequireAuth();
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenClick}
        title={
          onRequireAuth
            ? 'Sign in or create a free account to access LIVE Studio Overlay URLs'
            : 'Get TikTok LIVE Studio Browser Source Overlay URL'
        }
        className={
          className ||
          'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-amber-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <MonitorPlay className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>
      {!onRequireAuth && (
        <LiveOverlayModal
          isOpen={open}
          onClose={() => setOpen(false)}
          gameTitle={gameTitle}
          gameSlug={gameSlug}
          streamerHandle={streamerHandle}
          recommendedSize={recommendedSize}
        />
      )}
    </>
  );
};
