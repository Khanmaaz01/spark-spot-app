export interface ThemeColors {
  background: string;
  cardBackground: string;
  textPrimary: string;
  textSecondary: string;
  accentRed: string;
  matchWood: string;
  matchWoodShadow: string;
  matchTip: string;
  matchTipHighlight: string;
  ghostSlot: string;
  ghostSlotStroke: string;
  hintYellow: string;
  hintYellowDark: string;
  lockedTile: string;
  lockedText: string;
  unlockedTile: string;
  unlockedBorder: string;
  white: string;
  overlay: string;
  clearBannerBg: string;
  tintRed: string;
  tintYellow: string;
  tintGreen: string;
  tintPurple: string;
  tintWarm: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F5EFE6',
  cardBackground: '#FAF6F0',
  textPrimary: '#2C241E',
  textSecondary: '#7A6F66',
  accentRed: '#D93829',
  matchWood: '#D4A359',
  matchWoodShadow: '#B5843D',
  matchTip: '#D93829',
  matchTipHighlight: '#E85A4D',
  ghostSlot: '#E2D9CC',
  ghostSlotStroke: '#D5CBB8',
  hintYellow: '#F7C948',
  hintYellowDark: '#E0B232',
  lockedTile: '#8C8C8C',
  lockedText: '#C9C9C9',
  unlockedTile: '#FFFDF9',
  unlockedBorder: '#E5DCCD',
  white: '#FFFFFF',
  overlay: 'rgba(44, 36, 30, 0.55)',
  clearBannerBg: 'rgba(245, 239, 230, 0.88)',
  tintRed: '#FDECEB',
  tintYellow: '#FDF3D3',
  tintGreen: '#EAF5EA',
  tintPurple: '#EFE6F5',
  tintWarm: '#FAF5EC',
};

export const DARK_COLORS: ThemeColors = {
  background: '#12151C',
  cardBackground: '#1B202A',
  textPrimary: '#F4F6FB',
  textSecondary: '#9BA6B8',
  accentRed: '#E64833',
  matchWood: '#D4A359',
  matchWoodShadow: '#A6763C',
  matchTip: '#E64833',
  matchTipHighlight: '#FF7666',
  ghostSlot: '#2A3242',
  ghostSlotStroke: '#3A455A',
  hintYellow: '#F7C948',
  hintYellowDark: '#D4A017',
  lockedTile: '#3A4252',
  lockedText: '#6E7A8F',
  unlockedTile: '#1F2633',
  unlockedBorder: '#2E3748',
  white: '#FFFFFF',
  overlay: 'rgba(8, 10, 14, 0.78)',
  clearBannerBg: 'rgba(18, 21, 28, 0.92)',
  tintRed: '#2B1B1E',
  tintYellow: '#2B2518',
  tintGreen: '#182820',
  tintPurple: '#231B2E',
  tintWarm: '#222733',
};

export const COLORS: ThemeColors = LIGHT_COLORS;

export const COMPLETED_TILE_PALETTE = [
  '#F7C948', // yellow
  '#D4A359', // gold
  '#9E2A2B', // crimson
  '#6A1B4D', // purple
  '#1A1A1A', // black
] as const;

export const MILESTONE_HINT_STAGES = [20, 30, 40, 50] as const;
export const TOTAL_LEVELS = 100;
export const STAGES_PER_LEVEL = 50;
export const TOTAL_STAGES = STAGES_PER_LEVEL;
export const MAX_ATTEMPTS = 3;
export const INITIAL_HINTS = 3;
export const LEVEL_COMPLETION_COINS = 250;
export const LEVEL_COMPLETION_HINTS = 3;
