import { useEffect, useRef, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import type { BoardSize, ChatFeedItem } from '@/flipgrid/shared/types';
import { CHAT_COMMANDS } from '@/flipgrid/shared/tiles';
import { DecoratedAvatar } from '@/components/decorated-avatar';

interface ChatCommandsPanelProps {
  chatFeed: ChatFeedItem[];
  boardSize: BoardSize;
  activeTab: 'chat' | 'commands';
  onTabChange: (tab: 'chat' | 'commands') => void;
  playerHandle: string;
  onPlayerHandleChange: (next: string) => void;
  draftMessage: string;
  onDraftMessageChange: (next: string) => void;
  onSendChat: (message: string) => void;
  isDark?: boolean;
}

export function ChatCommandsPanel({
  chatFeed,
  boardSize,
  activeTab,
  onTabChange,
  playerHandle,
  onPlayerHandleChange,
  draftMessage,
  onDraftMessageChange,
  onSendChat,
  isDark = true,
}: ChatCommandsPanelProps) {
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = feedRef.current;
    if (el && activeTab === 'chat') {
      el.scrollTop = el.scrollHeight;
    }
  }, [chatFeed, activeTab]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftMessage.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    onDraftMessageChange('');
  };

  const coordHint = boardSize === 16 ? 'A1 B3' : 'A1 E5';

  return (
    <section
      aria-label="Live Chat and Commands"
      className={`flex flex-col rounded-2xl border overflow-hidden flex-1 min-h-[300px] ${
        isDark
          ? 'border-[#D4A437]/40 bg-[#210738]'
          : 'border-purple-200 bg-white'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 border-b ${
          isDark ? 'border-[#D4A437]/25 bg-[#1A052C]' : 'border-purple-100 bg-purple-50/60'
        }`}
      >
        <div className="min-w-0">
          <h2
            className={`text-sm sm:text-base font-extrabold leading-tight truncate ${
              isDark ? 'text-white' : 'text-[#23063A]'
            }`}
          >
            {activeTab === 'chat' ? 'Live Chat Feed' : 'Chat Commands'}
          </h2>
          <p
            className={`text-xs mt-0.5 truncate ${
              isDark ? 'text-[#C4B5D6]' : 'text-purple-800/70'
            }`}
          >
            {activeTab === 'chat'
              ? `Type "${coordHint}" to flip or "!help"`
              : 'Tap Run to test any command'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chat panel tabs"
          className={`flex items-center gap-1 p-1 rounded-lg border shrink-0 ${
            isDark
              ? 'bg-[#12031F] border-white/10'
              : 'bg-purple-100/70 border-purple-200'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chat'}
            onClick={() => onTabChange('chat')}
            className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-[#F6C915] text-[#1D0830]'
                : isDark
                  ? 'text-[#D6CBE2] hover:text-white'
                  : 'text-purple-800 hover:text-purple-950'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'commands'}
            onClick={() => onTabChange('commands')}
            className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'commands'
                ? 'bg-[#F6C915] text-[#1D0830]'
                : isDark
                  ? 'text-[#D6CBE2] hover:text-white'
                  : 'text-purple-800 hover:text-purple-950'
            }`}
          >
            Commands
          </button>
        </div>
      </div>

      {activeTab === 'chat' ? (
        <>
          <div
            ref={feedRef}
            className="fg-scroll flex-1 overflow-y-auto px-3.5 py-3 space-y-2 max-h-[280px] sm:max-h-[320px]"
          >
            {chatFeed.map((item) => {
              const isSystem = item.source === 'system';
              const isMatch = item.kind === 'match';
              const isCommandResp = item.kind === 'command';
              const nickname = item.displayName || item.username;
              return (
                <div
                  key={item.id}
                  className={`text-xs sm:text-sm leading-snug ${
                    isMatch
                      ? 'rounded-lg bg-emerald-500/15 px-3 py-2 border border-emerald-400/30'
                      : isCommandResp
                        ? isDark
                          ? 'rounded-lg bg-[#2E0C4D] px-3 py-2 border border-[#D4A437]/30'
                          : 'rounded-lg bg-purple-50 px-3 py-2 border border-purple-200'
                        : ''
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {!isSystem && (
                      <DecoratedAvatar
                        handle={item.username}
                        displayName={nickname}
                        src={item.avatar}
                        alt={nickname}
                        className="w-6 h-6 mt-0.5 border border-[#F6C915]/45 bg-[#2B0944] shrink-0"
                        fallbackClassName="bg-gradient-to-br from-[#6D28D9] to-[#3B0764] text-[9px] font-black text-[#FFE47A]"
                      />
                    )}
                    <div className="flex items-baseline gap-1.5 flex-wrap min-w-0 flex-1">
                      {!isSystem ? (
                        <>
                          <span
                            className={`font-bold ${isDark ? 'text-white' : 'text-[#23063A]'}`}
                          >
                            {nickname}
                          </span>
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wide ${
                              item.source === 'tiktok'
                                ? 'text-emerald-400'
                                : item.source === 'bot'
                                  ? 'text-amber-400'
                                  : isDark
                                    ? 'text-[#A793BE]'
                                    : 'text-purple-500'
                            }`}
                          >
                            {item.source === 'tiktok'
                              ? 'TikTok'
                              : item.source === 'bot'
                                ? 'Bot'
                                : 'Web'}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs font-extrabold text-[#F6C915]">
                          {nickname}
                        </span>
                      )}
                      <span
                        className={
                          isMatch
                            ? isDark
                              ? 'text-emerald-300 font-semibold'
                              : 'text-emerald-800 font-semibold'
                            : isSystem
                              ? isDark
                                ? 'text-[#D6CBE2] text-xs'
                                : 'text-purple-900/80 text-xs'
                              : item.kind === 'guess_queued'
                                ? isDark
                                  ? 'font-mono font-bold text-[#FFE47A]'
                                  : 'font-mono font-bold text-purple-800'
                                : isDark
                                  ? 'text-[#E9DDF5]'
                                  : 'text-slate-700'
                        }
                      >
                        {item.message}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSubmit}
            className={`p-3 border-t space-y-2 ${
              isDark
                ? 'border-[#D4A437]/25 bg-[#180429]'
                : 'border-purple-100 bg-purple-50/50'
            }`}
          >
            <div className="flex items-center gap-2 text-xs">
              <label
                htmlFor="fg-player-handle"
                className={`shrink-0 font-semibold ${
                  isDark ? 'text-[#C4B5D6]' : 'text-purple-900/70'
                }`}
              >
                Nickname
              </label>
              <div
                className={`flex items-center flex-1 min-w-0 rounded-lg border px-2.5 py-1 focus-within:border-[#F6C915] ${
                  isDark
                    ? 'bg-[#25083E] border-white/15'
                    : 'bg-white border-purple-200'
                }`}
              >
                <input
                  id="fg-player-handle"
                  type="text"
                  value={playerHandle}
                  onChange={(e) => onPlayerHandleChange(e.target.value)}
                  maxLength={24}
                  placeholder="Your nickname"
                  className={`w-full bg-transparent text-xs font-bold focus:outline-none ${
                    isDark ? 'text-white' : 'text-[#23063A]'
                  }`}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draftMessage}
                onChange={(e) => onDraftMessageChange(e.target.value)}
                placeholder={`Type "${coordHint}" or "!top"...`}
                aria-label="Send coordinate guess or chat command"
                className={`flex-1 min-w-0 h-11 rounded-xl border px-3 text-sm focus:outline-none focus:border-[#F6C915] ${
                  isDark
                    ? 'bg-[#25083E] border-white/15 text-white placeholder:text-[#9E8BB5]'
                    : 'bg-white border-purple-200 text-[#23063A] placeholder:text-purple-400'
                }`}
              />
              <button
                type="submit"
                aria-label="Send message"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] px-4 text-sm font-extrabold text-[#1D0830] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                Send
              </button>
            </div>
          </form>
        </>
      ) : (
        <div
          className={`fg-scroll flex-1 overflow-y-auto divide-y ${
            isDark ? 'divide-white/10' : 'divide-purple-100'
          }`}
        >
          {CHAT_COMMANDS.map((item) => {
            const sample =
              item.command === 'A1 B3'
                ? boardSize === 16
                  ? 'A1 B3'
                  : 'A1 E5'
                : item.example;
            return (
              <div
                key={item.command}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p
                    className={`font-mono text-sm font-extrabold ${
                      isDark ? 'text-[#F6C915]' : 'text-purple-900'
                    }`}
                  >
                    {item.command === 'A1 B3' ? sample : item.command}
                  </p>
                  <p
                    className={`mt-0.5 text-xs leading-relaxed ${
                      isDark ? 'text-[#D6CBE2]' : 'text-purple-800/80'
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSendChat(sample);
                    onTabChange('chat');
                  }}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-bold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Run
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
