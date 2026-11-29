import React from 'react';
import { Sparkles } from 'lucide-react';

export type HostMood = 'idle' | 'talking' | 'excited' | 'thinking' | 'celebrating';

interface DaymoHostPillProps {
  mood: HostMood;
  message: string;
  hostLabel?: string;
  isLiveConnected: boolean;
  darkMode: boolean;
  onClick?: () => void;
}

const AnimatedHostAvatarSvg: React.FC<{ mood: HostMood }> = ({ mood }) => {
  const isSpeaking = mood === 'talking' || mood === 'excited' || mood === 'celebrating';
  const isCelebrating = mood === 'celebrating' || mood === 'excited';
  const isThinking = mood === 'thinking';

  return (
    <div
      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 shadow-md transition-colors ${
        isCelebrating
          ? 'border-[#10B981] bg-gradient-to-b from-[#34105B] to-[#1A0530] shadow-[#10B981]/30'
          : 'border-[#F6C915] bg-gradient-to-b from-[#3B1063] to-[#19042B] shadow-[#F6C915]/25'
      }`}
    >
      {/* Animated studio glow ring when speaking */}
      {isSpeaking && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 rounded-full border animate-ping opacity-35 ${
            isCelebrating ? 'border-[#10B981]' : 'border-[#F6C915]'
          }`}
        />
      )}

      <svg
        viewBox="0 0 64 64"
        className={`h-10 w-10 overflow-visible ${
          isCelebrating ? 'animate-host-bounce' : 'animate-host-bob'
        }`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="daymo-skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE1C4" />
            <stop offset="100%" stopColor="#F4BE94" />
          </linearGradient>
          <linearGradient id="daymo-hair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3B1D5A" />
            <stop offset="100%" stopColor="#1B0A2E" />
          </linearGradient>
          <linearGradient id="daymo-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE566" />
            <stop offset="100%" stopColor="#D4A437" />
          </linearGradient>
        </defs>

        {/* Hoodie / Shoulders */}
        <path
          d="M12 61 C14 48, 22 44, 32 44 C42 44, 50 48, 52 61 Z"
          fill="#2B0944"
          stroke="#F6C915"
          strokeWidth="1.6"
        />
        <path d="M26 45 L32 52 L38 45" fill="none" stroke="#F6C915" strokeWidth="1.5" strokeLinecap="round" />

        {/* Headphone Band */}
        <path
          d="M12 31 C12 13, 52 13, 52 31"
          fill="none"
          stroke="url(#daymo-gold)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Neck */}
        <rect x="27.5" y="39" width="9" height="8" rx="4" fill="#E8AE82" />

        {/* Head */}
        <ellipse cx="32" cy="30" rx="16.5" ry="17.5" fill="url(#daymo-skin)" />

        {/* Styled Hair Swept Cap */}
        <path
          d="M15.5 27 C15.5 16, 23 11, 33 11.5 C43.5 12, 48.5 18, 48.5 27 C45 22.5, 40 20.5, 34 21 C27 21.5, 22 20, 15.5 27 Z"
          fill="url(#daymo-hair)"
        />
        {/* Golden Hair Accent Swirl */}
        <path
          d="M23 14.5 C29 12.5, 37 13, 42 16"
          fill="none"
          stroke="#F6C915"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Headphone Ear Cups */}
        <rect x="9.5" y="25" width="6.5" height="13" rx="3.2" fill="#1E0530" stroke="#F6C915" strokeWidth="1.8" />
        <rect x="48" y="25" width="6.5" height="13" rx="3.2" fill="#1E0530" stroke="#F6C915" strokeWidth="1.8" />
        <circle cx="12.75" cy="31.5" r="1.7" fill="#F6C915" />
        <circle cx="51.25" cy="31.5" r="1.7" fill="#F6C915" />

        {/* Studio Boom Microphone */}
        <path
          d="M14 36 C16 42, 21 43.5, 27 42.5"
          fill="none"
          stroke="#1D0830"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <ellipse cx="27.5" cy="42.4" rx="2.7" ry="1.9" fill="#F6C915" stroke="#1D0830" strokeWidth="0.9" />

        {/* Soft Cheek Blush */}
        <ellipse cx="21.5" cy="34.5" rx="2.6" ry="1.4" fill="#F472B6" opacity={isCelebrating ? '0.45' : '0.22'} />
        <ellipse cx="42.5" cy="34.5" rx="2.6" ry="1.4" fill="#F472B6" opacity={isCelebrating ? '0.45' : '0.22'} />

        {/* Eyebrows */}
        <path
          d={isThinking ? 'M21 24.5 Q24.5 22 28 24' : 'M21 24 Q24.5 22.5 28 24'}
          fill="none"
          stroke="#2B0938"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d={isThinking ? 'M36 22.8 Q39.5 21.2 43 23.8' : 'M36 24 Q39.5 22.5 43 24'}
          fill="none"
          stroke="#2B0938"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Eyes */}
        {isCelebrating ? (
          <>
            <path d="M21.5 30 Q25 26 28.5 30" fill="none" stroke="#1D0830" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M35.5 30 Q39 26 42.5 30" fill="none" stroke="#1D0830" strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : (
          <g className="animate-host-blink">
            <circle cx="25" cy="29.5" r="2.7" fill="#1D0830" />
            <circle cx="39" cy="29.5" r="2.7" fill="#1D0830" />
            <circle cx="25.9" cy="28.6" r="0.95" fill="#FFFFFF" />
            <circle cx="39.9" cy="28.6" r="0.95" fill="#FFFFFF" />
          </g>
        )}

        {/* Mouth */}
        {isSpeaking ? (
          <g className="animate-host-talk">
            <ellipse
              cx="32"
              cy="37.8"
              rx={isCelebrating ? 4.8 : 3.8}
              ry={isCelebrating ? 3.5 : 2.7}
              fill="#7F1D1D"
              stroke="#1D0830"
              strokeWidth="1.3"
            />
            <path d="M29.2 36.2 L34.8 36.2" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          </g>
        ) : isThinking ? (
          <path d="M29 37.8 Q32 36.6 35.5 38" fill="none" stroke="#1D0830" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M27.5 36.8 Q32 40.6 36.5 36.8" fill="none" stroke="#1D0830" strokeWidth="2.1" strokeLinecap="round" />
        )}

        {/* Celebratory Star Sparkles */}
        {isCelebrating && (
          <>
            <path d="M55 12 L56.5 15 L59.5 16.5 L56.5 18 L55 21 L53.5 18 L50.5 16.5 L53.5 15 Z" fill="#F6C915" />
            <path d="M8 14 L9 16 L11 17 L9 18 L8 20 L7 18 L5 17 L7 16 Z" fill="#10B981" />
          </>
        )}
      </svg>
    </div>
  );
};

export const DaymoHostPill: React.FC<DaymoHostPillProps> = ({
  mood,
  message,
  hostLabel = 'DAYMO HOST',
  isLiveConnected,
  darkMode,
  onClick,
}) => {
  const isCelebrating = mood === 'celebrating' || mood === 'excited';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex h-[56px] w-full items-center gap-2 rounded-full border-2 pl-1.5 pr-3 text-left shadow-lg transition-all active:scale-[0.99] cursor-pointer ${
        isCelebrating
          ? darkMode
            ? 'border-[#10B981] bg-gradient-to-r from-[#1A0630] via-[#240B40] to-[#122626] text-[#FAF7FF]'
            : 'border-[#10B981] bg-gradient-to-r from-[#FFFFFF] via-[#FBF7EE] to-[#ECFDF5] text-[#1D0830]'
          : darkMode
            ? 'border-[#F6C915]/80 bg-gradient-to-r from-[#220638] via-[#2B0946] to-[#1B042E] text-[#FAF7FF]'
            : 'border-[#D4A437] bg-gradient-to-r from-[#FFFFFF] via-[#FBF7EE] to-[#F5EFFA] text-[#1D0830]'
      }`}
      title="Daymo Live Avatar Host"
    >
      <AnimatedHostAvatarSvg mood={mood} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className={`truncate text-[9px] font-mono font-black uppercase tracking-wider leading-none ${
              isCelebrating
                ? 'text-[#10B981]'
                : darkMode
                  ? 'text-[#F6C915]'
                  : 'text-[#8F6500]'
            }`}
          >
            {hostLabel}
          </span>
          {isLiveConnected ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-[1px] text-[8px] font-black uppercase tracking-wider text-emerald-400 leading-none shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              ON AIR
            </span>
          ) : (
            <Sparkles className="h-2.5 w-2.5 shrink-0 text-[#F6C915]" />
          )}
        </div>

        <p
          className={`mt-0.5 line-clamp-2 text-[10px] sm:text-[11px] font-extrabold leading-[1.2] ${
            darkMode ? 'text-[#FAF7FF]' : 'text-[#1D0830]'
          }`}
        >
          {message}
        </p>
      </div>
    </button>
  );
};
