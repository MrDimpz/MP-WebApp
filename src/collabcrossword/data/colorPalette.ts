export interface CollabPaletteColor {
  id: string;
  name: string;
  /** High-contrast ink color for letters rendered on cream/amber/emerald crossword tiles */
  inkHex: string;
  /** Brightened accent color for dark-mode chat labels and cursor badges */
  darkHex: string;
  /** Subtle background tint for badges and player pills */
  tintHex: string;
}

/**
 * 30 curated, visually distinct, high-contrast ink colors for up to 30 concurrent players.
 * Each color is locked exclusively to one signed-in player at a time.
 */
export const COLLAB_COLOR_PALETTE: CollabPaletteColor[] = [
  { id: 'c01', name: 'Crimson Ink', inkHex: '#B91C1C', darkHex: '#F87171', tintHex: '#FEE2E2' },
  { id: 'c02', name: 'Royal Cobalt', inkHex: '#1D4ED8', darkHex: '#60A5FA', tintHex: '#DBEAFE' },
  { id: 'c03', name: 'Emerald Forest', inkHex: '#047857', darkHex: '#34D399', tintHex: '#D1FAE5' },
  { id: 'c04', name: 'Imperial Violet', inkHex: '#6D28D9', darkHex: '#A78BFA', tintHex: '#EDE9FE' },
  { id: 'c05', name: 'Burnt Tangerine', inkHex: '#C2410C', darkHex: '#FB923C', tintHex: '#FFEDD5' },
  { id: 'c06', name: 'Deep Magenta', inkHex: '#BE185D', darkHex: '#F472B6', tintHex: '#FCE7F3' },
  { id: 'c07', name: 'Ocean Teal', inkHex: '#0F766E', darkHex: '#2DD4BF', tintHex: '#CCFBF1' },
  { id: 'c08', name: 'Indigo Night', inkHex: '#3730A3', darkHex: '#818CF8', tintHex: '#E0E7FF' },
  { id: 'c09', name: 'Velvet Plum', inkHex: '#86198F', darkHex: '#E879F9', tintHex: '#FAE8FF' },
  { id: 'c10', name: 'Antique Bronze', inkHex: '#92400E', darkHex: '#FBBF24', tintHex: '#FEF3C7' },
  { id: 'c11', name: 'Cerulean Sky', inkHex: '#0369A1', darkHex: '#38BDF8', tintHex: '#E0F2FE' },
  { id: 'c12', name: 'Ruby Rose', inkHex: '#9F1239', darkHex: '#FB7185', tintHex: '#FFE4E6' },
  { id: 'c13', name: 'Moss Olive', inkHex: '#3F6212', darkHex: '#A3E635', tintHex: '#ECFCCB' },
  { id: 'c14', name: 'Sapphire Ink', inkHex: '#1E40AF', darkHex: '#93C5FD', tintHex: '#DBEAFE' },
  { id: 'c15', name: 'Terracotta Clay', inkHex: '#9A3412', darkHex: '#FDBA74', tintHex: '#FFEDD5' },
  { id: 'c16', name: 'Jade Pine', inkHex: '#166534', darkHex: '#4ADE80', tintHex: '#DCFCE7' },
  { id: 'c17', name: 'Amethyst Dusk', inkHex: '#5B21B6', darkHex: '#C4B5FD', tintHex: '#EDE9FE' },
  { id: 'c18', name: 'Slate Steel', inkHex: '#334155', darkHex: '#CBD5E1', tintHex: '#F1F5F9' },
  { id: 'c19', name: 'Copper Ochre', inkHex: '#B45309', darkHex: '#FCD34D', tintHex: '#FEF3C7' },
  { id: 'c20', name: 'Orchid Fuchsia', inkHex: '#A21CAF', darkHex: '#F0ABFC', tintHex: '#FAE8FF' },
  { id: 'c21', name: 'Midnight Navy', inkHex: '#1E3A8A', darkHex: '#60A5FA', tintHex: '#E0E7FF' },
  { id: 'c22', name: 'Cyan Lagoon', inkHex: '#0E7490', darkHex: '#22D3EE', tintHex: '#CFFAFE' },
  { id: 'c23', name: 'Garnet Wine', inkHex: '#881337', darkHex: '#FDA4AF', tintHex: '#FFE4E6' },
  { id: 'c24', name: 'Espresso Umber', inkHex: '#713F12', darkHex: '#FDE047', tintHex: '#FEF9C3' },
  { id: 'c25', name: 'Spruce Harbor', inkHex: '#115E59', darkHex: '#5EEAD4', tintHex: '#CCFBF1' },
  { id: 'c26', name: 'Berry Mulberry', inkHex: '#701A75', darkHex: '#D946EF', tintHex: '#F5D0FE' },
  { id: 'c27', name: 'Scarlet Flame', inkHex: '#DC2626', darkHex: '#FCA5A5', tintHex: '#FEE2E2' },
  { id: 'c28', name: 'Periwinkle Ink', inkHex: '#4338CA', darkHex: '#A5B4FC', tintHex: '#E0E7FF' },
  { id: 'c29', name: 'Clover Viridian', inkHex: '#15803D', darkHex: '#86EFAC', tintHex: '#DCFCE7' },
  { id: 'c30', name: 'Graphite Charcoal', inkHex: '#1F2937', darkHex: '#E5E7EB', tintHex: '#F3F4F6' },
];

export const COLLAB_MAX_PLAYERS = COLLAB_COLOR_PALETTE.length; // 30

export const COLLAB_COLOR_MAP: Record<string, CollabPaletteColor> = Object.fromEntries(
  COLLAB_COLOR_PALETTE.map((c) => [c.id, c])
);

export function getCollabColor(colorId?: string | null): CollabPaletteColor | null {
  if (!colorId) return null;
  return COLLAB_COLOR_MAP[colorId] || null;
}
