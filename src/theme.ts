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
  background: '#0E0821',
  cardBackground: '#181036',
  textPrimary: '#FFFFFF',
  textSecondary: '#C4B5FD',
  accentRed: '#F43F5E',
  matchWood: '#E2AC5C',
  matchWoodShadow: '#A6763C',
  matchTip: '#F43F5E',
  matchTipHighlight: '#FDA4AF',
  ghostSlot: '#2A1B54',
  ghostSlotStroke: '#4C2889',
  hintYellow: '#FACC15',
  hintYellowDark: '#CA8A04',
  lockedTile: '#261848',
  lockedText: '#7C69A8',
  unlockedTile: '#1E1442',
  unlockedBorder: '#4C2889',
  white: '#FFFFFF',
  overlay: 'rgba(10, 5, 24, 0.84)',
  clearBannerBg: 'rgba(14, 8, 33, 0.94)',
  tintRed: '#2D0E1B',
  tintYellow: '#2D1D0B',
  tintGreen: '#0B281E',
  tintPurple: '#1F1042',
  tintWarm: '#1E1442',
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
