import {
  Anchor,
  Bell,
  Clover,
  Compass,
  Crown,
  Feather,
  Flame,
  Gem,
  Hourglass,
  KeyRound,
  Moon,
  Pyramid,
  Shield,
  Star,
  Sun,
  Target,
  Waves,
  Zap,
} from 'lucide-react';
import { TILE_SYMBOLS } from './tiles';

interface TileSymbolProps {
  pairId: number;
  compact?: boolean;
  hideLabel?: boolean;
}

const ICON_MAP = [
  Crown,
  Zap,
  Flame,
  Gem,
  Anchor,
  Clover,
  Moon,
  Compass,
  Star,
  Shield,
  Hourglass,
  KeyRound,
  Feather,
  Sun,
  Bell,
  Waves,
  Pyramid,
  Target,
] as const;

export function TileSymbol({ pairId, compact = false, hideLabel = false }: TileSymbolProps) {
  const index = ((pairId % TILE_SYMBOLS.length) + TILE_SYMBOLS.length) % TILE_SYMBOLS.length;
  const meta = TILE_SYMBOLS[index];
  const Icon = ICON_MAP[index];

  return (
    <div className="flex flex-col items-center justify-center gap-0.5 sm:gap-1 select-none">
      <div
        className={`flex items-center justify-center rounded-lg sm:rounded-xl shadow-xs ${
          compact
            ? 'w-7 h-7 sm:w-9 sm:h-9'
            : 'w-10 h-10 sm:w-14 sm:h-14'
        }`}
        style={{ backgroundColor: meta.tintBg, color: meta.accent }}
      >
        <Icon
          className={compact ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-6 h-6 sm:w-8 sm:h-8'}
          strokeWidth={2.25}
          aria-hidden="true"
        />
      </div>
      {!hideLabel && (
        <span
          className={`font-bold tracking-tight text-[#23063A] leading-none ${
            compact ? 'text-[8px] sm:text-[10px]' : 'text-[10px] sm:text-xs'
          }`}
        >
          {meta.label}
        </span>
      )}
    </div>
  );
}
