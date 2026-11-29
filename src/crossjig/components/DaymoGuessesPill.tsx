import React from 'react';
import { ArrowLeftRight, CheckCircle2, Radio, RotateCcw } from 'lucide-react';

export interface DaymoGuessItem {
  id: string;
  playerName: string;
  tiktokHandle?: string;
  avatarUrl?: string;
  text: string;
  status: 'hit' | 'swap' | 'duplicate' | 'guess';
  timestamp: number;
}

interface DaymoGuessesPillProps {
  guesses: DaymoGuessItem[];
  connected: boolean;
  darkMode: boolean;
  onOpenTikTok: () => void;
}

function getInitials(name: string): string {
  const clean = name.replace(/^@+/, '').trim();
  if (!clean) return '?';
  const parts = clean.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

const GuessAvatar: React.FC<{ item: DaymoGuessItem }> = ({ item }) => {
  const [failed, setFailed] = React.useState(false);
  const handle = item.tiktokHandle?.replace(/^@+/, '').trim();
  const src =
    item.avatarUrl && item.avatarUrl.trim()
      ? item.avatarUrl.trim()
      : handle
        ? `/api/tiktok/avatar/${encodeURIComponent(handle)}`
        : '';

  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#F6C915]/70 bg-gradient-to-br from-[#F6C915] to-[#B57B10] text-[8px] font-black leading-none text-[#1D0830]"
      >
        {getInitials(item.playerName)}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={item.playerName}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-5 w-5 shrink-0 rounded-full border border-[#F6C915]/60 bg-[#140321] object-cover"
    />
  );
};

export const DaymoGuessesPill: React.FC<DaymoGuessesPillProps> = ({
  guesses,
  connected,
  darkMode,
  onOpenTikTok,
}) => {
  return (
    <div
      aria-label="Live TikTok chat guesses"
      className={`flex h-[52px] w-full items-center gap-2 rounded-full border-2 px-2.5 shadow-lg transition-colors ${
        darkMode
          ? 'border-[#D4A437]/75 bg-[#1C042E]/95 text-[#FAF7FF]'
          : 'border-[#D4A437] bg-[#FFFFFF]/95 text-[#1D0830]'
      }`}
    >
      {/* Left Live Pill Label */}
      <button
        type="button"
        onClick={onOpenTikTok}
        className={`flex h-8 shrink-0 items-center gap-1 rounded-full border px-2 text-[9px] font-mono font-black uppercase tracking-wider transition-colors cursor-pointer ${
          connected
            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
            : darkMode
              ? 'border-[#F6C915]/45 bg-[#2B0944] text-[#F6C915] hover:bg-[#3A0D5B]'
              : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:bg-[#EADBF6]'
        }`}
        title={connected ? 'TikTok Chat Connected' : 'Connect TikTok LIVE Chat'}
      >
        <Radio className={`h-3 w-3 shrink-0 ${connected ? 'animate-pulse text-emerald-400' : ''}`} />
        <span>{connected ? 'LIVE' : 'CHAT'}</span>
      </button>

      {/* Scrolling Live Guesses Track */}
      {guesses.length === 0 ? (
        <button
          type="button"
          onClick={onOpenTikTok}
          className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold opacity-80 hover:opacity-100 cursor-pointer"
        >
          {connected
            ? 'Drop word guesses in TikTok chat...'
            : 'Tap CHAT to connect TikTok LIVE guesses...'}
        </button>
      ) : (
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1">
          {guesses.slice(0, 14).map((item) => {
            const isHit = item.status === 'hit';
            const isSwap = item.status === 'swap';
            const isDup = item.status === 'duplicate';

            return (
              <div
                key={item.id}
                className={`animate-guess-in inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border pl-1 pr-2.5 text-[10px] font-bold ${
                  isHit
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                    : isSwap
                      ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                      : isDup
                        ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                        : darkMode
                          ? 'border-[#D4A437]/35 bg-[#2B0944] text-[#FAF7FF]'
                          : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#1D0830]'
                }`}
              >
                <GuessAvatar item={item} />
                <span
                  className={`max-w-[66px] truncate text-[10px] font-bold ${
                    isHit || isSwap || isDup
                      ? darkMode
                        ? 'text-white'
                        : 'text-[#1D0830]'
                      : ''
                  }`}
                >
                  {item.playerName}
                </span>
                <span
                  className={`rounded-full px-1.5 py-[1px] font-mono-tabular text-[10px] font-black uppercase tracking-wider leading-tight ${
                    isHit
                      ? 'bg-emerald-500 text-[#052E16]'
                      : isSwap
                        ? 'bg-sky-400 text-[#082F49]'
                        : isDup
                          ? 'bg-amber-400/30 text-amber-200 line-through'
                          : darkMode
                            ? 'bg-[#140321] text-[#F6C915]'
                            : 'bg-white text-[#2B0938]'
                  }`}
                >
                  {item.text}
                </span>
                {isHit && <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />}
                {isSwap && <ArrowLeftRight className="h-3 w-3 shrink-0 text-sky-300" />}
                {isDup && <RotateCcw className="h-3 w-3 shrink-0 text-amber-300" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
