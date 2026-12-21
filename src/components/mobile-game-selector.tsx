import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, ChevronDown, LayoutGrid } from 'lucide-react';

export interface MobileGameSelectorItem {
  id: string;
  title: string;
  thumbnail: string;
  to?: string;
  href?: string;
}

interface MobileGameSelectorProps {
  items: MobileGameSelectorItem[];
  label?: string;
}

export const MobileGameSelector: React.FC<MobileGameSelectorProps> = ({
  items,
  label = 'Select a Game',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="md:hidden mb-5 relative z-20">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#23063A] via-[#310A4F] to-[#23063A] border-2 border-[#D4A437] text-[#F5F3F7] shadow-[0_10px_26px_rgba(35,6,58,0.22)] flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#F6C915]/15 border border-[#F6C915]/45 text-[#F6C915] flex items-center justify-center shrink-0">
            <LayoutGrid size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0 text-left">
            <div className="text-sm font-extrabold text-white leading-tight truncate">
              {label}
            </div>
            <div className="text-xs text-[#D6CBE2] leading-tight mt-0.5 tabular-nums">
              {items.length} games · Jump straight in
            </div>
          </div>
        </div>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={`text-[#F6C915] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="mt-2 rounded-2xl bg-[#1B052E] border-2 border-[#D4A437]/80 shadow-[0_20px_48px_rgba(17,3,29,0.55)] overflow-hidden"
        >
          <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#D4A437]/15">
            {items.map((item) => {
              const rowClass =
                'w-full min-h-[56px] px-3 py-2.5 flex items-center gap-3 text-left text-[#F5F3F7] hover:bg-[#2C0848] active:bg-[#3A0D5E] transition-colors focus-visible:outline-none focus-visible:bg-[#2C0848]';

              const rowContent = (
                <>
                  <div className="w-14 h-9 rounded-lg overflow-hidden shrink-0 border border-[#D4A437]/45 bg-[#12031F]">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-sm font-bold text-[#F5F3F7] leading-snug truncate flex-1">
                    {item.title}
                  </span>
                  <ArrowUpRight
                    size={16}
                    aria-hidden="true"
                    className="text-[#F6C915] shrink-0 opacity-85"
                  />
                </>
              );

              if (item.href) {
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="option"
                    onClick={() => setIsOpen(false)}
                    className={rowClass}
                  >
                    {rowContent}
                  </a>
                );
              }

              return (
                <Link
                  key={item.id}
                  to={item.to || '/'}
                  role="option"
                  onClick={() => setIsOpen(false)}
                  className={rowClass}
                >
                  {rowContent}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
