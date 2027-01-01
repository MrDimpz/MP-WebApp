import React, { useEffect, useRef } from 'react';
import {
  MessageSquare,
  Radio,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { ChatMessage } from '../types/game';

interface ChatSimulatorDrawerProps {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  autoChatEnabled: boolean;
  onToggleAutoChat: () => void;
  onTriggerBurst: () => void;
  compact?: boolean;
  // Built-in TikTok LIVE bridge controls
  liveHandle: string;
  onLiveHandleChange: (handle: string) => void;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onForceReconnectLive: () => void;
}

export const ChatSimulatorDrawer: React.FC<ChatSimulatorDrawerProps> = ({
  open,
  onClose,
  messages,
  autoChatEnabled,
  onToggleAutoChat,
  onTriggerBurst,
  compact = false,
  liveHandle,
  onLiveHandleChange,
  isLiveConnected,
  isLiveConnecting,
  liveError,
  onConnectLive,
  onDisconnectLive,
  onForceReconnectLive,
}) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, open]);

  if (!open) return null;

  const handleLiveFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLiveConnected) {
      onDisconnectLive();
    } else {
      onConnectLive();
    }
  };

  return (
    <aside
      aria-label="Live chat panel"
      className={`animate-hud-pop absolute z-30 flex flex-col bg-white/95 border border-slate-200/90 shadow-[0_14px_38px_-12px_rgba(15,23,42,0.22)] rounded-2xl overflow-hidden ${
        compact
          ? 'right-3 left-3 top-[68px] max-h-[48%]'
          : 'right-4 top-[72px] bottom-[124px] w-[328px]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200/80 bg-slate-50/80">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-indigo-600 shrink-0" />
          <h2 className="font-display text-sm font-bold text-slate-900 truncate">
            Live Chat & Simulator
          </h2>
          {isLiveConnected && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wide shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              LIVE
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
          aria-label="Close live chat panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* TikTok LIVE Stream Bridge Strip */}
      <form
        onSubmit={handleLiveFormSubmit}
        className="px-3.5 py-2.5 border-b border-slate-200/80 bg-indigo-50/55 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-900">
            <Radio
              className={`w-3.5 h-3.5 ${
                isLiveConnected
                  ? 'text-emerald-600'
                  : isLiveConnecting
                    ? 'text-amber-600 animate-pulse'
                    : 'text-indigo-500'
              }`}
            />
            TikTok LIVE Bridge
          </span>
          {isLiveConnected && (
            <button
              type="button"
              onClick={onForceReconnectLive}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer"
              title="Reconnect TikTok LIVE chat stream"
            >
              <RefreshCw className="w-3 h-3" />
              Reconnect
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={liveHandle}
            onChange={(e) => onLiveHandleChange(e.target.value)}
            placeholder="@tiktok_username"
            aria-label="TikTok LIVE streamer handle"
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
          />
          {isLiveConnected ? (
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <WifiOff className="w-3.5 h-3.5" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={isLiveConnecting || !liveHandle.trim()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Radio className="w-3.5 h-3.5" />
              {isLiveConnecting ? 'Linking...' : 'Connect'}
            </button>
          )}
        </div>
        {liveError && (
          <p className="text-[11px] font-medium text-rose-700 leading-tight">
            {liveError}
          </p>
        )}
      </form>

      {/* Simulator Controls Strip (disabled automatically when TikTok LIVE is connected) */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-100 bg-white">
        {isLiveConnected ? (
          <div className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-2.5 py-1.5">
            <span>LIVE Connected · Simulated bots removed</span>
            <span className="font-mono text-[10px] text-emerald-700">REAL CHAT</span>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleAutoChat}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoChatEnabled
                  ? 'bg-teal-600 text-white hover:bg-teal-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {autoChatEnabled ? 'Auto-Chat On' : 'Auto-Chat Off'}
            </button>

            <button
              type="button"
              onClick={onTriggerBurst}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Trigger Chat Burst
            </button>
          </>
        )}
      </div>

      {/* Live Feed */}
      <div className="flex-1 overflow-y-auto thin-scroll px-3.5 py-3 space-y-2 text-[13px]">
        {messages.length === 0 ? (
          <div className="py-10 text-center text-slate-500 text-xs leading-relaxed">
            {isLiveConnected ? (
              <>
                Waiting for TikTok LIVE chat — viewers type{' '}
                <code className="px-1 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-bold">
                  !play
                </code>{' '}
                to claim a plot, then answer{' '}
                <span className="font-semibold text-slate-700">A–D</span> or text.
              </>
            ) : (
              <>
                Connect your TikTok LIVE stream above — viewers type{' '}
                <code className="px-1 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-bold">
                  !play
                </code>{' '}
                to join, then answer{' '}
                <span className="font-semibold text-slate-700">A–D</span> or text.
                Or click{' '}
                <span className="font-semibold text-slate-700">
                  Trigger Chat Burst
                </span>{' '}
                to test right away.
              </>
            )}
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.status === 'system') {
              return (
                <div
                  key={msg.id}
                  className="py-1 text-[11px] font-medium text-slate-500 border-y border-slate-100 text-center"
                >
                  {msg.text}
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className="flex items-start justify-between gap-2 leading-snug"
              >
                <div className="min-w-0 break-words">
                  <span
                    className="font-bold mr-1.5"
                    style={{ color: msg.colorHex }}
                  >
                    {msg.username}
                    {msg.isHuman ? ' (You)' : ''}
                  </span>
                  <span className="text-slate-700">{msg.text}</span>
                </div>
                {msg.status === 'fastest' && (
                  <span className="text-[11px] font-mono font-bold text-amber-600 shrink-0">
                    ★ +2
                  </span>
                )}
                {msg.status === 'correct' && (
                  <span className="text-[11px] font-mono font-bold text-teal-600 shrink-0">
                    ✓ +1
                  </span>
                )}
                {msg.status === 'wrong' && (
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">
                    ×
                  </span>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
    </aside>
  );
};
