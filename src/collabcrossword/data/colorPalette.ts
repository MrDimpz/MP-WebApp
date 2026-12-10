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
 * 48 perceptually optimized (CIEDE2000 maximin, min pairwise ΔE00 ≥ 11.6) high-contrast
 * ink colors for up to 48 concurrent players. Every color passes ≥ 3.6:1 contrast on
 * cream crossword tiles (#FAF7F0) and is maximally distinct from every other swatch.
 */
export const COLLAB_COLOR_PALETTE: CollabPaletteColor[] = [
  // Reds & Scarlets
  { id: 'c01', name: 'Signal Scarlet', inkHex: '#FF1E00', darkHex: '#FF8575', tintHex: '#FFE4E0' },
  { id: 'c02', name: 'Crimson Ink', inkHex: '#D20F1E', darkHex: '#FF707C', tintHex: '#FDE2E4' },
  { id: 'c03', name: 'Oxblood Garnet', inkHex: '#96001E', darkHex: '#F86B86', tintHex: '#FCE1E6' },
  { id: 'c04', name: 'Mahogany Rust', inkHex: '#691E00', darkHex: '#F59670', tintHex: '#FAE8E1' },
  { id: 'c05', name: 'Rosewood Clay', inkHex: '#874B4B', darkHex: '#E59C9C', tintHex: '#F3E7E7' },
  { id: 'c06', name: 'Dusty Terracotta', inkHex: '#967869', darkHex: '#E8BEA8', tintHex: '#F3EBE7' },

  // Oranges, Ambers & Golds
  { id: 'c07', name: 'Burnt Tangerine', inkHex: '#C35A00', darkHex: '#FFAB61', tintHex: '#FAECE1' },
  { id: 'c08', name: 'Chestnut Copper', inkHex: '#875A2D', darkHex: '#E2B382', tintHex: '#F3EDE7' },
  { id: 'c09', name: 'Marigold Ochre', inkHex: '#A57800', darkHex: '#FCD059', tintHex: '#FAF3E1' },
  { id: 'c10', name: 'Espresso Umber', inkHex: '#694B3C', darkHex: '#D9A084', tintHex: '#F2EAE6' },
  { id: 'c11', name: 'Antique Bronze', inkHex: '#4B3C0F', darkHex: '#E5C66B', tintHex: '#F5F1E5' },
  { id: 'c12', name: 'Chartreuse Gold', inkHex: '#696900', darkHex: '#E8E85A', tintHex: '#FAFAE1' },

  // Olives & Greens
  { id: 'c13', name: 'Sage Meadow', inkHex: '#78874B', darkHex: '#CFE58E', tintHex: '#F0F3E7' },
  { id: 'c14', name: 'Moss Olive', inkHex: '#4B692D', darkHex: '#A6DB72', tintHex: '#EDF3E7' },
  { id: 'c15', name: 'Clover Leaf', inkHex: '#009600', darkHex: '#66F566', tintHex: '#E1FAE1' },
  { id: 'c16', name: 'Deep Pine', inkHex: '#004B00', darkHex: '#52D152', tintHex: '#E1F5E1' },
  { id: 'c17', name: 'Dark Juniper', inkHex: '#2D3C2D', darkHex: '#8EC28E', tintHex: '#E7F0E7' },
  { id: 'c18', name: 'Eucalyptus Mist', inkHex: '#4B695A', darkHex: '#8AD9B2', tintHex: '#E7F3ED' },
  { id: 'c19', name: 'Lichen Seafoam', inkHex: '#698778', darkHex: '#B3D6C5', tintHex: '#EBF2EE' },
  { id: 'c20', name: 'Emerald Jade', inkHex: '#00784B', darkHex: '#5CEAB4', tintHex: '#E1FAF0' },

  // Teals & Cyans
  { id: 'c21', name: 'Turquoise Lagoon', inkHex: '#008778', darkHex: '#5EF2E2', tintHex: '#E1FAF7' },
  { id: 'c22', name: 'Spruce Harbor', inkHex: '#004B4B', darkHex: '#52D6D6', tintHex: '#E1F6F6' },
  { id: 'c23', name: 'Ocean Teal', inkHex: '#007887', darkHex: '#5CE0F2', tintHex: '#E1F7FA' },
  { id: 'c24', name: 'Cerulean Sky', inkHex: '#0087C3', darkHex: '#6ED1FA', tintHex: '#E1F2FA' },
  { id: 'c25', name: 'Abyssal Slate', inkHex: '#1E3C4B', darkHex: '#7CB8D6', tintHex: '#E7EFF3' },

  // Blues & Indigos
  { id: 'c26', name: 'Electric Azure', inkHex: '#0069F0', darkHex: '#7EB9FF', tintHex: '#E1ECFA' },
  { id: 'c27', name: 'Sapphire Navy', inkHex: '#0F4B87', darkHex: '#6CB2F7', tintHex: '#E3EDF7' },
  { id: 'c28', name: 'Harbor Steel', inkHex: '#4B5A69', darkHex: '#92B8DE', tintHex: '#E7EDF3' },
  { id: 'c29', name: 'Periwinkle Mist', inkHex: '#6978A5', darkHex: '#A7B8EB', tintHex: '#E7EAF3' },
  { id: 'c30', name: 'Midnight Dusk', inkHex: '#3C3C5A', darkHex: '#9494DE', tintHex: '#E7E7F3' },
  { id: 'c31', name: 'Cobalt Ultra', inkHex: '#2D0FFF', darkHex: '#998CFF', tintHex: '#E4E1FA' },
  { id: 'c32', name: 'Iris Violet', inkHex: '#785AFF', darkHex: '#B2A1FF', tintHex: '#E8E4FA' },
  { id: 'c33', name: 'Twilight Indigo', inkHex: '#5A4B96', darkHex: '#B3A4E8', tintHex: '#E9E7F3' },

  // Purples & Orchids
  { id: 'c34', name: 'Royal Amethyst', inkHex: '#4B0087', darkHex: '#BA75F5', tintHex: '#EFE1FA' },
  { id: 'c35', name: 'Wisteria Lilac', inkHex: '#9669A5', darkHex: '#D8A4EA', tintHex: '#F0E7F3' },
  { id: 'c36', name: 'Electric Orchid', inkHex: '#D21EFF', darkHex: '#E98CFF', tintHex: '#F5E1FA' },
  { id: 'c37', name: 'Imperial Purple', inkHex: '#A500C3', darkHex: '#E478F8', tintHex: '#F6E1FA' },
  { id: 'c38', name: 'Velvet Plum', inkHex: '#5A2D5A', darkHex: '#D689D6', tintHex: '#F3E7F3' },

  // Magentas, Pinks & Berries
  { id: 'c39', name: 'Neon Fuchsia', inkHex: '#F000B4', darkHex: '#FF85E0', tintHex: '#FAE1F3' },
  { id: 'c40', name: 'Heather Berry', inkHex: '#963C78', darkHex: '#E695CB', tintHex: '#F3E7EF' },
  { id: 'c41', name: 'Deep Mulberry', inkHex: '#69002D', darkHex: '#F26B9E', tintHex: '#FAE1EB' },
  { id: 'c42', name: 'Ruby Magenta', inkHex: '#C30F5A', darkHex: '#FA7FB2', tintHex: '#F8E2EB' },
  { id: 'c43', name: 'Hot Flamingo', inkHex: '#FF005A', darkHex: '#FF85B0', tintHex: '#FAE1E9' },
  { id: 'c44', name: 'Blush Peony', inkHex: '#B46978', darkHex: '#ECA6B4', tintHex: '#F3E7E9' },

  // Refined Neutrals & Charcoals
  { id: 'c45', name: 'Cocoa Bean', inkHex: '#3C2D2D', darkHex: '#CFA6A6', tintHex: '#EFEAEA' },
  { id: 'c46', name: 'Olive Charcoal', inkHex: '#5A5A4B', darkHex: '#BFBFAC', tintHex: '#EFEFEB' },
  { id: 'c47', name: 'Smoky Aubergine', inkHex: '#695A69', darkHex: '#C7B5C7', tintHex: '#EFEBEF' },
  { id: 'c48', name: 'Graphite Pewter', inkHex: '#787878', darkHex: '#D1D1D1', tintHex: '#EFEFEF' },
];

export const COLLAB_MAX_PLAYERS = COLLAB_COLOR_PALETTE.length; // 48

export const COLLAB_COLOR_MAP: Record<string, CollabPaletteColor> = Object.fromEntries(
  COLLAB_COLOR_PALETTE.map((c) => [c.id, c])
);

export function getCollabColor(colorId?: string | null): CollabPaletteColor | null {
  if (!colorId) return null;
  return COLLAB_COLOR_MAP[colorId] || null;
}
