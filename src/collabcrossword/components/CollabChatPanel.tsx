import React, { useEffect, useRef, useState } from 'react';
import { Hash, LogIn, MessageSquare, Send, X } from 'lucide-react';
import { COLLAB_MAX_PLAYERS, getCollabColor } from '../data/colorPalette';
import { isBareClueNumberMessage, type CollabChatMessage } from '../lib/collabSync';
import type { PlacedWord } from '../../mpcolossal/utils/crosswordGenerator';
import { UserProfileIcon } from '../../components/user-profile-icon';

interface CollabChatPanelProps {
  messages: CollabChatMessage[];
  darkMode: boolean;
  isSignedIn: boolean;
  currentUserId: string | null;
  activeWord: PlacedWord | null;
  onlineCount: number;
  seatedCount: number;
  compact?: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onJumpToClueRef: (clueNumber: number, dir?: 'across' | 'down') => void;
  onOpenSignIn: () => void;
  onClose?: () => void;
  readOnlyArchive?: boolean;
}

const CLUE_REF_RE = /(\b\d{1,4}\s*[AD]\b|\b\d{1,4}\s*(?:across|down)\b)/gi;

function formatChatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const CollabChatPanel: React.FC<CollabChatPanelProps> = ({
  messages,
  darkMode,
  isSignedIn,
  currentUserId,
  activeWord,
  onlineCount,
  seatedCount,
  compact = false,
  onSendMessage,
  onJumpToClueRef,
  onOpenSignIn,
  onClose,
  readOnlyArchive = false,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const stickToBottomRef = useRef(true);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 48;
  };

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || !isSignedIn || readOnlyArchive) return;
    if (isBareClueNumberMessage(trimmed)) {
      setSendError("Add a short message with the clue number (e.g. 'Check 42A').");
      inputRef.current?.focus();
      return;
    }
    setSendError(null);
    setSending(true);
    try {
      await onSendMessage(trimmed);
      setDraft('');
      stickToBottomRef.current = true;
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
    }
  };

  const insertActiveClueRef = () => {
    if (!activeWord) return;
    const tag = `${activeWord.number}${activeWord.direction === 'across' ? 'A' : 'D'}`;
    setSendError(null);
    setDraft((prev) => (prev ? `${prev} ${tag} ` : `${tag} `));
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const renderMessageText = (text: string) => {
    const parts = text.split(CLUE_REF_RE);
    return parts.map((part, idx) => {
      const m = /^(\d{1,4})\s*(A|D|across|down)$/i.exec(part.trim());
      if (!m) return <React.Fragment key={idx}>{part}</React.Fragment>;
      const num = Number(m[1]);
      const dirChar = m[2].toLowerCase();
      const dir: 'across' | 'down' = dirChar.startsWith('d') ? 'down' : 'across';
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onJumpToClueRef(num, dir)}
          title={`Jump to ${num} ${dir.toUpperCase()}`}
          className="inline font-mono font-bold text-amber-700 dark:text-[#F6C915] underline decoration-dotted underline-offset-2 hover:text-amber-500 cursor-pointer"
        >
          {part}
        </button>
      );
    });
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-white/95 dark:bg-[#190529] text-[#2B0938] dark:text-[#F5F3F7]">
      {/* Chat Header */}
      <div className="px-3.5 py-2.5 border-b border-purple-200/80 dark:border-purple-900/60 bg-purple-50/70 dark:bg-[#220735]/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-amber-600 dark:text-[#F6C915] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#2B0938] dark:text-white truncate">
              Team Chat
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-purple-300/85 truncate">
              {onlineCount} online · {seatedCount}/{COLLAB_MAX_PLAYERS} seated · Persistent
            </div>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Chat"
            className="p-1.5 rounded-lg text-[#4a1259] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Persistent Real-Time Message Stream */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3 py-2.5 space-y-2.5 ${
          compact ? 'text-xs' : 'text-xs'
        }`}
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 text-slate-500 dark:text-purple-300/75 space-y-1.5">
            <MessageSquare className="w-6 h-6 opacity-50" />
            <p className="font-semibold text-xs text-[#3b0d47] dark:text-purple-100">
              No messages yet
            </p>
            <p className="text-[11px] leading-relaxed">
              Say hello or mention a clue like <strong className="font-mono">142A</strong> to help
              teammates jump right to your spot.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const palette = getCollabColor(msg.colorId);
            const nameColor = darkMode
              ? palette?.darkHex || '#F6C915'
              : palette?.inkHex || msg.colorHex || '#4a1259';
            const isMine = currentUserId !== null && msg.userId === currentUserId;

            return (
              <div
                key={msg.messageId}
                className={`rounded-xl px-2.5 py-2 border transition-colors ${
                  isMine
                    ? 'bg-amber-50/70 dark:bg-[#2a0c42] border-amber-300/60 dark:border-[#D4A437]/40'
                    : 'bg-purple-50/60 dark:bg-[#220735]/75 border-purple-200/70 dark:border-purple-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <UserProfileIcon
                      user={{
                        uid: msg.userId,
                        displayName: msg.displayName,
                        photoURL: msg.avatarUrl || null,
                      }}
                      className="w-4 h-4 shrink-0"
                    />
                    <span
                      style={{ backgroundColor: msg.colorHex }}
                      className="w-2 h-2 rounded-full shrink-0 border border-black/15"
                    />
                    <span
                      style={{ color: nameColor }}
                      className="font-extrabold text-[11px] truncate"
                    >
                      {msg.displayName}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 dark:text-purple-300/65 shrink-0">
                    {formatChatTime(msg.createdAtMs)}
                  </span>
                </div>
                <p className="text-xs leading-snug text-[#2B0938] dark:text-purple-50 break-words whitespace-pre-wrap">
                  {renderMessageText(msg.text)}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <div className="p-2.5 border-t border-purple-200/80 dark:border-purple-900/60 bg-purple-50/60 dark:bg-[#140420] shrink-0">
        {readOnlyArchive ? (
          <div className="w-full px-3 py-2 rounded-lg bg-amber-50/80 dark:bg-[#240938] border border-amber-300/60 dark:border-[#D4A437]/40 text-[11px] font-semibold text-[#4a1259] dark:text-amber-200 text-center">
            Volume 1 Archive · Read-Only History (Click any clue tag to inspect)
          </div>
        ) : (
          <>
            {sendError && (
              <div className="mb-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                {sendError}
              </div>
            )}

            {isSignedIn ? (
              <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-1.5">
                {activeWord && (
                  <button
                    type="button"
                    onClick={insertActiveClueRef}
                    title={`Insert ${activeWord.number}${activeWord.direction === 'across' ? 'A' : 'D'} link into message`}
                    className="p-2 rounded-lg text-amber-700 dark:text-[#F6C915] bg-white dark:bg-[#240938] hover:bg-amber-50 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 cursor-pointer shrink-0"
                  >
                    <Hash className="w-3.5 h-3.5" />
                  </button>
                )}
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  maxLength={400}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (sendError) setSendError(null);
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Chat with solvers (e.g. 'Check 42A')..."
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-[#1f0633] border border-purple-300 dark:border-purple-700/70 text-[#2B0938] dark:text-white placeholder-slate-400 dark:placeholder-purple-400/70 focus:outline-none focus:border-[#F6C915]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim() || isBareClueNumberMessage(draft)}
                  aria-label="Send chat message"
                  className="p-2 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] disabled:opacity-45 cursor-pointer shrink-0 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] hover:bg-[#3e0e4d] text-[#F6C915] border border-[#D4A437]/60 text-xs font-bold cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in to join Team Chat</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
