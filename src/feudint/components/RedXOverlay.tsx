import React from 'react';
import { X } from 'lucide-react';

interface RedXOverlayProps {
  count: 1 | 2 | 3 | null;
  contained?: boolean;
}

export const RedXOverlay: React.FC<RedXOverlayProps> = ({ count, contained = false }) => {
  if (!count) return null;

  const items = Array.from({ length: count }, (_, idx) => idx);

  return (
    <div
      className={`${
        contained ? 'absolute inset-0 rounded-2xl' : 'fixed inset-0'
      } z-50 pointer-events-none flex items-center justify-center bg-[#12031E]/65 backdrop-blur-[2px]`}
      role="status"
      aria-live="assertive"
      aria-label={`${count} ${count === 1 ? 'Strike' : 'Strikes'}`}
    >
      <div className="flex flex-col items-center gap-3.5 px-4 text-center">
        <div className="flex items-center justify-center gap-3 sm:gap-6">
          {items.map((idx) => (
            <div
              key={idx}
              style={{ animationDelay: `${idx * 90}ms` }}
              className={`animate-feud-strike opacity-0 ${
                contained ? 'w-20 h-20 sm:w-24 sm:h-24' : 'w-24 h-24 sm:w-36 sm:h-36'
              } rounded-2xl bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] border-4 border-[#FECACA] shadow-[0_0_55px_rgba(239,68,68,0.85),inset_0_3px_8px_rgba(255,255,255,0.35)] flex items-center justify-center`}
            >
              <X
                className={`${
                  contained ? 'w-12 h-12 sm:w-16 sm:h-16' : 'w-16 h-16 sm:w-24 sm:h-24'
                } text-white stroke-[3.8] drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]`}
              />
            </div>
          ))}
        </div>
        <p
          className={`font-feud-display font-bold uppercase tracking-widest text-[#FFE47A] drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)] ${
            contained ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
          }`}
        >
          {count === 1
            ? 'End of Try 1'
            : count === 2
            ? 'End of Try 2'
            : 'Strike Three — Board Reveal'}
        </p>
      </div>
    </div>
  );
};
