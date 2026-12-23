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
  background: '#F8F5FF',
  cardBackground: '#FFFFFF',
  textPrimary: '#1E103C',
  textSecondary: '#6D28D9',
  accentRed: '#7C3AED',
  matchWood: '#D4A359',
  matchWoodShadow: '#B5843D',
  matchTip: '#7C3AED',
  matchTipHighlight: '#A78BFA',
  ghostSlot: '#EDE9FE',
  ghostSlotStroke: '#C4B5FD',
  hintYellow: '#FACC15',
  hintYellowDark: '#CA8A04',
  lockedTile: '#EDE9FE',
  lockedText: '#8B5CF6',
  unlockedTile: '#FFFFFF',
  unlockedBorder: '#DDD6FE',
  white: '#FFFFFF',
  overlay: 'rgba(30, 16, 60, 0.55)',
  clearBannerBg: 'rgba(248, 245, 255, 0.94)',
  tintRed: '#FDF2F8',
  tintYellow: '#FEFCE8',
  tintGreen: '#ECFDF5',
  tintPurple: '#F3E8FF',
  tintWarm: '#F5F3FF',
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

export const COLORS: ThemeColors = DARK_COLORS;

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
