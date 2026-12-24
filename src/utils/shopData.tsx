import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { GameMode } from '../types/puzzle';
import {
  MatchstickThemeDef,
  MatchstickThemeId,
  PLAY_PRODUCTS,
  PlayProductDef,
} from './playBilling';

export type ShopCategoryKey = 'avatars' | 'themes' | 'sparkpersons' | 'hints' | GameMode;

export const COSMETIC_STAR_COST = 2500;
export const THEME_STAR_COST = 3500;
export const SPARK_PERSON_SKIN_STAR_COST = 3500;

export function getSparkSkinStarCost(themeId: MatchstickThemeId): number {
  switch (themeId) {
    case 'classic':
      return 0;
    case 'obsidian':
      return 1500;
    case 'emerald':
      return 2000;
    case 'sunset':
      return 2500;
    case 'arctic':
      return 3000;
    case 'rose':
      return 3500;
    case 'violet':
      return 4000;
    case 'gold':
      return 5000;
    case 'titanium':
      return 6000;
    case 'nova':
      return 7500;
    default:
      return 3500;
  }
}

export function getProductStarCost(sku: string): number {
  if (sku === PLAY_PRODUCTS.HINTS_10.sku) return 700;
  if (sku === PLAY_PRODUCTS.HINTS_30.sku) return 1800;
  if (sku === PLAY_PRODUCTS.HINTS_80.sku) return 4000;
  if (sku === PLAY_PRODUCTS.THEME_BUNDLE.sku) return 12000;
  if (sku === PLAY_PRODUCTS.MASTER_PASS.sku) return 25000;
  return 5000;
}

export interface StarHintPack {
  id: string;
  hints: number;
  cost: number;
  title: string;
  badge?: string;
}

export const STAR_HINT_PACKS: StarHintPack[] = [
  { id: 'h1', hints: 1, cost: 100, title: '1 Hint' },
  { id: 'h5', hints: 5, cost: 400, title: '5 Hints Pack', badge: 'SAVE 20%' },
  { id: 'h15', hints: 15, cost: 1000, title: '15 Hints Mega Pack', badge: 'BEST VALUE' },
];

export const IAP_HINT_PACKS: PlayProductDef[] = [
  PLAY_PRODUCTS.HINTS_10,
  PLAY_PRODUCTS.HINTS_30,
  PLAY_PRODUCTS.HINTS_80,
];

export interface GameUpgradeCardDef {
  mode: GameMode;
  game: string;
  product: PlayProductDef;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  iconBg: string;
}

export const ALL_GAME_MODES: GameMode[] = [
  'matchstick',
  'spark',
  'fireleap',
  'sparkjump',
  'sparkpattern',
  'sparkreflex',
];

export const GAME_UPGRADES: GameUpgradeCardDef[] = [
  {
    mode: 'matchstick',
    game: 'Spark Match',
    product: PLAY_PRODUCTS.MATCHSTICK_PRO,
    icon: 'flame',
    accent: COLORS.accentRed,
    iconBg: '#FDECEB',
  },
  {
    mode: 'spark',
    game: 'Spark Focus',
    product: PLAY_PRODUCTS.SPARK_PRO,
    icon: 'scan',
    accent: '#7C3AED',
    iconBg: '#F3E8FF',
  },
  {
    mode: 'fireleap',
    game: 'Spark Finder',
    product: PLAY_PRODUCTS.FIRELEAP_PRO,
    icon: 'eye',
    accent: '#D97706',
    iconBg: '#FEF3C7',
  },
  {
    mode: 'sparkjump',
    game: 'Spark Spotter',
    product: PLAY_PRODUCTS.SPARKSPOTTER_PRO,
    icon: 'sparkles',
    accent: '#10B981',
    iconBg: '#D1FAE5',
  },
  {
    mode: 'sparkpattern',
    game: 'Spark Pattern',
    product: PLAY_PRODUCTS.SPARKPATTERN_PRO,
    icon: 'apps',
    accent: '#EC4899',
    iconBg: '#FCE7F3',
  },
  {
    mode: 'sparkreflex',
    game: 'Spark Reflex',
    product: PLAY_PRODUCTS.SPARKREFLEX_PRO,
    icon: 'flash',
    accent: '#0EA5E9',
    iconBg: '#E0F2FE',
  },
];

export interface GameCosmeticDef {
  id: string;
  mode: GameMode;
  category: string;
  title: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  iconBg: string;
}

export const GAME_COSMETICS: GameCosmeticDef[] = [
  {
    id: 'match_plasma',
    mode: 'matchstick',
    category: 'FLAME SKIN',
    title: 'Plasma Flame Tips',
    desc: 'Blue & violet plasma matchstick tips with bright spark glow',
    icon: 'flame',
    accent: '#7C3AED',
    iconBg: '#F3E8FF',
  },
  {
    id: 'match_carbon',
    mode: 'matchstick',
    category: 'STICK SKIN',
    title: 'Carbon Matte Sticks',
    desc: 'Sleek matte-black carbon sticks with crimson ignition heads',
    icon: 'bonfire',
    accent: '#1E293B',
    iconBg: '#E2E8F0',
  },
  {
    id: 'spark_golden_boots',
    mode: 'spark',
    category: 'TRAIL SKIN',
    title: 'Golden Fire Trail',
    desc: 'Bright golden aura on your Spark Persons in Spark Focus',
    icon: 'flame',
    accent: '#7C3AED',
    iconBg: '#F3E8FF',
  },
  {
    id: 'fireleap_rocket',
    mode: 'fireleap',
    category: 'BOX SKIN',
    title: 'Golden Matchbox',
    desc: 'Glowing golden matchbox aura in Spark Finder',
    icon: 'eye',
    accent: '#D97706',
    iconBg: '#FEF3C7',
  },
  {
    id: 'spotter_neon_frame',
    mode: 'sparkjump',
    category: 'GRID SKIN',
    title: 'Emerald Neon Pads',
    desc: 'Glowing emerald 3D pads in Spark Spotter',
    icon: 'sparkles',
    accent: '#10B981',
    iconBg: '#D1FAE5',
  },
  {
    id: 'pattern_ruby_pads',
    mode: 'sparkpattern',
    category: 'PAD SKIN',
    title: 'Ruby Glow Pads',
    desc: 'Rich ruby flash aura on Spark Pattern pads',
    icon: 'apps',
    accent: '#EC4899',
    iconBg: '#FCE7F3',
  },
  {
    id: 'reflex_lightning',
    mode: 'sparkreflex',
    category: 'SPARK SKIN',
    title: 'Electric Bolt Aura',
    desc: 'High-voltage cyan glow when catching Sparks in Spark Reflex',
    icon: 'flash',
    accent: '#0EA5E9',
    iconBg: '#E0F2FE',
  },
];

export const ColorSortCosmeticPreview: React.FC<{ id: string }> = ({ id }) => {
  if (id === 'sort_crystal_tube') {
    return (
      <Svg width={28} height={32} viewBox="0 0 28 32">
        <Rect x={8} y={2} width={12} height={3} rx={1.5} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.3} />
        <Path
          d="M 10 5 L 10 10 L 3 25 L 6 29 L 22 29 L 25 25 L 18 10 L 18 5 Z"
          fill="rgba(56,189,248,0.22)"
          stroke="#0284C7"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path d="M 6.5 21 L 21.5 21 L 23.5 25 L 21 28 L 7 28 L 4.5 25 Z" fill="#0284C7" opacity={0.85} />
      </Svg>
    );
  }
  if (id === 'sort_neon_flask') {
    return (
      <Svg width={28} height={32} viewBox="0 0 28 32">
        <Rect x={7} y={2} width={14} height={3} rx={1.5} fill="#22D3EE" stroke="#6366F1" strokeWidth={1.3} />
        <Path
          d="M 9 5 L 9 9 L 4 14 L 4 25 L 8 29 L 20 29 L 24 25 L 24 14 L 19 9 L 19 5 Z"
          fill="#1E1B4B"
          stroke="#A855F7"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path d="M 5.5 20 L 22.5 20 L 22.5 25 L 19.5 28 L 8.5 28 L 5.5 25 Z" fill="#A855F7" opacity={0.85} />
      </Svg>
    );
  }
  if (id === 'sort_gold_cap' || id === 'sort_bamboo_cap') {
    const topFill = id === 'sort_gold_cap' ? '#FACC15' : '#86EFAC';
    const neckFill = id === 'sort_gold_cap' ? '#CA8A04' : '#22C55E';
    const border = id === 'sort_gold_cap' ? '#854D0E' : '#166534';
    return (
      <Svg width={28} height={32} viewBox="0 0 28 32">
        <Rect x={7} y={4} width={14} height={5} rx={2} fill={topFill} stroke={border} strokeWidth={1.4} />
        <Rect x={9} y={9} width={10} height={4} rx={1.5} fill={neckFill} stroke={border} strokeWidth={1.4} />
        <Rect x={6} y={13} width={16} height={3} rx={1.5} fill="#FAF6F0" stroke={border} strokeWidth={1.2} />
        <Path d="M 8 16 L 8 25 A 6 6 0 0 0 20 25 L 20 16 Z" fill={topFill} opacity={0.35} stroke={border} strokeWidth={1.4} />
      </Svg>
    );
  }
  return null;
};

export const ThemeMultiGamePreview: React.FC<{ theme: MatchstickThemeDef }> = ({ theme }) => (
  <Svg width={48} height={32} viewBox="0 0 48 32">
    <Rect x={10} y={5.5} width={28} height={5} rx={2.5} fill={theme.woodShadow} />
    <Rect x={10} y={4} width={28} height={4.4} rx={2.2} fill={theme.wood} />
    <Ellipse cx={10} cy={6.5} rx={5.2} ry={4.2} fill={theme.tip} />
    <Circle cx={8.5} cy={5.5} r={1.4} fill={theme.tipHighlight} />
    <Rect x={6} y={16} width={12} height={12} rx={3.5} fill={theme.accent} stroke={theme.cardBorder} strokeWidth={1.2} />
    <Rect x={21} y={16} width={12} height={12} rx={3.5} fill={theme.wood} stroke={theme.cardBorder} strokeWidth={1.2} />
    <Circle cx={40} cy={22} r={5.5} fill={theme.tip} stroke={theme.cardBorder} strokeWidth={1.2} />
  </Svg>
);
