import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  Radio,
  RefreshCw,
  Send,
  Unplug,
  Webhook,
  X,
} from 'lucide-react';

export interface DaymoTikTokStatus {
  connected: boolean;
  mode: 'live' | 'test';
  username: string;
  chatEventsProcessed: number;
  guessesAccepted: number;
  lastError: string | null;
}

interface DaymoTikTokModalProps {
  isOpen: boolean;
  status: DaymoTikTokStatus;
  sessionId: string;
  autoMoveFromChat: boolean;
  onToggleAutoMove: () => void;
  onConnect: (
    username: string,
    isTestMode: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onDisconnect: () => void;
  onSendTestChat: (nickname: string, text: string) => void;
  onClose: () => void;
}

export const DaymoTikTokModal: React.FC<DaymoTikTokModalProps> = ({
  isOpen,
  status,
  sessionId,
  autoMoveFromChat,
  onToggleAutoMove,
  onConnect,
  onDisconnect,
  onSendTestChat,
  onClose,
}) => {
  const [mode, setMode] = useState<'live' | 'test'>(
    status.mode === 'test' ? 'test' : 'live'
  );
  const [username, setUsername] = useState(status.username || 'daymo');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testViewerName, setTestViewerName] = useState('tiktok_solver');
  const [testGuessText, setTestGuessText] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (status.username) setUsername(status.username);
  }, [status.username]);

  useEffect(() => {
    if (status.lastError) setError(status.lastError);
  }, [status.lastError]);

  if (!isOpen) return null;

  const siteOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://missingpiecepuzzles.fun';
  const webhookParams = new URLSearchParams({
    gameId: 'crossjig_daymo',
    sessionId,
  });
  const cleanHandle = (status.username || username || '').trim().replace(/^@+/, '');
  if (cleanHandle) webhookParams.set('streamer', cleanHandle);
  const query = webhookParams.toString();
  const tikfinityUrl = `${siteOrigin}/api/tikfinity/event?${query}`;
  const bettertokUrl = `${siteOrigin}/api/bettertok/event?${query}`;

  const handleCopyWebhook = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWebhook(label);
      setTimeout(() => setCopiedWebhook(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = username.trim().replace(/^@+/, '');
    if (!clean && mode === 'live') {
      setError('Enter your TikTok @username.');
      return;
    }
    setError(null);
    setConnecting(true);
    try {
      const res = await onConnect(clean || 'daymo', mode === 'test');
      if (!res.ok && res.error) {
        setError(res.error);
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testGuessText.trim()) return;
    onSendTestChat(testViewerName.trim() || 'tiktok_solver', testGuessText.trim());
    setTestGuessText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2.5 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="CrossJig Daymo TikTok LIVE Connection"
      onClick={onClose}
    >
      <div
        className="animate-modal-sheet-in flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border-2 border-[#F6C915]/60 bg-[#210736] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6C915] text-[#1D0830]">
              <Radio className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-extrabold text-white">
                TikTok LIVE Chat
              </h2>
              <p className="truncate text-[11px] text-[#D4C0EC]">
                Viewers guess words or swap tiles (e.g. 2 7)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close TikTok connection modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 text-[#D4C0EC] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
          {/* Active Connection Banner */}
          {status.connected && (
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-400/45 bg-emerald-950/55 p-3">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-white">
                    {status.mode === 'test'
                      ? `Simulator Active (@${status.username})`
                      : `Connected to @${status.username} LIVE`}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-emerald-200">
                    {status.chatEventsProcessed} msgs · {status.guessesAccepted} guesses
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {status.mode === 'live' && status.username && (
                  <button
                    type="button"
                    onClick={() => void onConnect(status.username, false)}
                    title="Reconnect"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/40 bg-white/10 text-emerald-200 hover:bg-white/20 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-950/60 px-2.5 text-[11px] font-bold text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            </div>
          )}

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#140321] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('live');
                setError(null);
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'live'
                  ? 'bg-[#F6C915] text-[#1D0830]'
                  : 'text-[#D4C0EC] hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>TikTok LIVE</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('test');
                setError(null);
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'test'
                  ? 'bg-[#F6C915] text-[#1D0830]'
                  : 'text-[#D4C0EC] hover:text-white'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Test Simulator</span>
            </button>
          </div>

          {/* Connect Form */}
          <form onSubmit={handleConnectSubmit} className="space-y-2.5">
            <label
              htmlFor="daymo-tiktok-handle"
              className="block text-xs font-bold text-[#E5D7F7]"
            >
              {mode === 'live'
                ? 'TikTok Creator @username (must be LIVE)'
                : 'Simulated Channel @username'}
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#B8A0D6]">
                  @
                </span>
                <input
                  id="daymo-tiktok-handle"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={mode === 'live' ? 'daymo' : 'test_streamer'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D4A437]/40 bg-[#140321] pl-7 pr-3 py-2 text-sm text-white placeholder:text-[#8E73B2] focus:border-[#F6C915] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={connecting}
                className="min-h-[42px] shrink-0 rounded-xl bg-[#F6C915] px-4 py-2 text-xs font-extrabold text-[#1D0830] hover:bg-[#FFE047] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {connecting
                  ? 'Connecting...'
                  : mode === 'live'
                    ? 'Connect LIVE'
                    : 'Start Test'}
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
                {error}
              </div>
            )}
          </form>

          {/* Auto-Move Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#140321] px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-white">
                Auto-place tiles on chat hits &amp; swaps
              </div>
              <p className="text-[11px] text-[#C2B2D4]">
                Correct words snap into place; &ldquo;2 7&rdquo; swaps tiles live
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoMoveFromChat}
              onClick={onToggleAutoMove}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                autoMoveFromChat ? 'bg-[#F6C915]' : 'bg-[#3C1357]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                  autoMoveFromChat
                    ? 'translate-x-6 bg-[#1D0830]'
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </div>

          {/* Simulate Chat Guess / Swap */}
          <div className="space-y-2 rounded-xl border border-white/12 bg-[#140321] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Test Guess or Tile Swap</span>
            </div>
            <form onSubmit={handleTestSubmit} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={testViewerName}
                onChange={(e) => setTestViewerName(e.target.value)}
                placeholder="@viewer"
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#210736] px-2.5 py-1.5 text-xs text-white placeholder:text-[#967BB8] focus:border-[#F6C915] focus:outline-none sm:w-28"
              />
              <input
                type="text"
                value={testGuessText}
                onChange={(e) => setTestGuessText(e.target.value)}
                placeholder="Word (e.g. PLANET) or swap (e.g. 2 7)"
                className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-[#210736] px-2.5 py-1.5 text-xs text-white placeholder:text-[#967BB8] focus:border-[#F6C915] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#F6C915]/50 bg-[#F6C915]/20 px-3 py-1.5 text-xs font-extrabold text-[#F6C915] hover:bg-[#F6C915] hover:text-[#1D0830] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>

          {/* TikFinity / BetterTok Webhooks */}
          <div className="space-y-2 rounded-xl border border-[#D4A437]/30 bg-[#140321] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
              <Webhook className="h-3.5 w-3.5" />
              <span>TikFinity &amp; BetterTok Webhooks</span>
            </div>
            {[
              { label: 'TikFinity', url: tikfinityUrl },
              { label: 'BetterTok', url: bettertokUrl },
            ].map((hook) => (
              <div
                key={hook.label}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#210736] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <span className="block text-[9px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                    {hook.label}
                  </span>
                  <code className="block truncate font-mono text-[10px] text-[#E9DCF8]">
                    {hook.url}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyWebhook(hook.url, hook.label)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-[#D4A437]/40 bg-[#140321] px-2 text-[10px] font-bold text-[#F6C915] hover:bg-[#F6C915] hover:text-[#1D0830] cursor-pointer"
                >
                  {copiedWebhook === hook.label ? (
                    <>
                      <Check className="h-3 w-3" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
