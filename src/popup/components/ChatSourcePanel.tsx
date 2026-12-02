import { useState } from 'react';
import { Gift, Radio, Send, Unplug } from 'lucide-react';
import type {
  ChatConnectionConfig,
  ChatConnectionStatus,
  ChatMessage,
} from '../types/overlay';

interface ChatSourcePanelProps {
  config: ChatConnectionConfig;
  status: ChatConnectionStatus;
  statusDetail: string;
  viewerCount: number;
  signKeyConfigured: boolean;
  messages: ChatMessage[];
  onConfigChange: (patch: Partial<ChatConnectionConfig>) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onSendTestMessage: (username: string, text: string, source?: 'test' | 'gift') => void;
}

export function ChatSourcePanel({
  config,
  status,
  statusDetail,
  viewerCount,
  signKeyConfigured,
  messages,
  onConfigChange,
  onConnect,
  onDisconnect,
  onSendTestMessage,
}: ChatSourcePanelProps) {
  const [manualText, setManualText] = useState('');
  const [manualUser, setManualUser] = useState('tiktok_fan');

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualText.trim();
    if (!cleaned) return;
    onSendTestMessage(manualUser.trim() || 'tiktok_fan', cleaned, 'test');
    setManualText('');
  };

  const statusText =
    status === 'connected'
      ? viewerCount > 0
        ? `Live · ${viewerCount.toLocaleString()} watching`
        : 'Connected'
      : status === 'connecting'
        ? 'Connecting'
        : status === 'error'
          ? 'Error'
          : 'Disconnected';

  const statusColorClass =
    status === 'connected'
      ? 'text-emerald-400'
      : status === 'connecting'
        ? 'text-amber-400'
        : status === 'error'
          ? 'text-rose-400'
          : 'text-zinc-400';

  const statusDotClass =
    status === 'connected'
      ? 'bg-emerald-500'
      : status === 'connecting'
        ? 'bg-amber-400'
        : status === 'error'
          ? 'bg-rose-500'
          : 'bg-zinc-600';

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#23262E]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-100">TikTok LIVE Connection</h2>
          <div className="flex items-center gap-2 text-xs">
            <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
            <span className={`font-medium tabular-nums ${statusColorClass}`}>{statusText}</span>
          </div>
        </div>
        <p className="text-xs text-zinc-400 mt-0.5 truncate">
          {statusDetail || 'Connect the backend directly to any active TikTok LIVE room.'}
        </p>
      </div>

      <div className="px-5 py-4 border-b border-[#23262E] space-y-3.5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-medium text-zinc-300">
              TikTok Creator @username
            </label>
            <span className="text-[11px] text-zinc-500">
              {signKeyConfigured ? 'Sign key active' : 'Direct room connect'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 font-mono">
                @
              </span>
              <input
                type="text"
                value={config.tiktokUsername}
                onChange={(e) => onConfigChange({ tiktokUsername: e.target.value })}
                placeholder="creator_handle"
                className="w-full pl-7 pr-3 py-2 text-xs font-mono bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
              />
            </div>
            {status === 'connected' || status === 'connecting' ? (
              <button
                type="button"
                onClick={onDisconnect}
                className="px-3.5 py-2 text-xs font-semibold text-zinc-200 bg-[#22252F] hover:bg-[#2C303D] border border-[#323746] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unplug className="w-3.5 h-3.5" />
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={onConnect}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#FE2C55] hover:bg-[#E52249] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                Connect LIVE
              </button>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Enter the handle of a creator currently LIVE on TikTok (or paste a{' '}
            <span className="font-mono text-zinc-400">tiktok.com/@user/live</span> URL).
          </p>
        </div>

        <div className="pt-3 border-t border-[#1F222A] flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-zinc-200">Monitor TikTok LIVE Gifts</div>
            <div className="text-[11px] text-zinc-500">
              Match gift names (Rose, Galaxy, Lion) against your keyword rules
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.includeGifts}
            onChange={(e) => onConfigChange({ includeGifts: e.target.checked })}
            aria-label="Monitor TikTok LIVE Gifts"
            className="accent-[#FE2C55] w-4 h-4 rounded shrink-0 cursor-pointer"
          />
        </div>

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSendTestMessage('vip_gifter', 'sent Rose', 'gift')}
            className="flex-1 py-1.5 px-2.5 text-xs font-medium text-zinc-200 bg-[#181B23] hover:bg-[#222631] border border-[#282D3A] rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 text-[#FE2C55]" />
            Test Rose Gift
          </button>
          <button
            type="button"
            onClick={() => onSendTestMessage('top_supporter', 'sent Galaxy', 'gift')}
            className="flex-1 py-1.5 px-2.5 text-xs font-medium text-zinc-200 bg-[#181B23] hover:bg-[#222631] border border-[#282D3A] rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 text-[#FFC700]" />
            Test Galaxy Gift
          </button>
        </div>
      </div>

      <div className="px-5 py-2.5 border-b border-[#1E2129] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Live Chat Feed
        </span>
        <span className="text-[11px] font-mono tabular-nums text-zinc-500">
          {messages.length} events
        </span>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-3 space-y-2">
        {messages.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            Waiting for TikTok LIVE comments or gifts. Connect a live @username above or send a test
            comment below.
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`text-xs leading-relaxed py-1.5 px-2.5 rounded ${
                msg.matchedRuleId
                  ? 'bg-[#1D161A] border border-[#FE2C55]/35'
                  : 'bg-transparent'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0 break-words">
                  <span className="font-semibold mr-1.5" style={{ color: msg.color }}>
                    @{msg.username}
                  </span>
                  <span className="text-zinc-200">{msg.text}</span>
                </div>
                {msg.matchedLabel && (
                  <span className="font-mono text-[10px] font-semibold text-[#FE2C55] shrink-0 uppercase">
                    → {msg.matchedLabel}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={handleManualSubmit}
        className="p-4 border-t border-[#23262E] bg-[#0F1115] space-y-2"
      >
        <div className="text-[11px] text-zinc-500">
          Send a comment through the backend TikTok keyword filter
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={manualUser}
            onChange={(e) => setManualUser(e.target.value)}
            aria-label="Test TikTok username"
            placeholder="username"
            className="w-28 px-2.5 py-2 text-xs font-mono bg-[#16181F] border border-[#2A2E38] focus:border-zinc-500 focus:outline-none rounded-md text-zinc-300"
          />
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            aria-label="Send test TikTok comment"
            placeholder="Try: snipe now! or w live"
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
          />
          <button
            type="submit"
            aria-label="Send test comment"
            className="p-2 text-white bg-[#FE2C55] hover:bg-[#E52249] rounded-md transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
