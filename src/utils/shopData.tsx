import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { GameMode } from '../types/puzzle';
import {
  MatchstickThemeDef,
  PLAY_PRODUCTS,
  PlayProductDef,
} from './playBilling';

export type ShopCategoryKey = 'avatars' | 'themes' | 'sparkpersons' | 'hints' | GameMode;

export const COSMETIC_STAR_COST = 2500;
export const THEME_STAR_COST = 3500;
export const SPARK_PERSON_SKIN_STAR_COST = 3500;

export function getProductStarCost(sku: string): number {
  if (sku === PLAY_PRODUCTS.HINTS_10.sku) return 7000;
  if (sku === PLAY_PRODUCTS.HINTS_30.sku) return 18000;
  if (sku === PLAY_PRODUCTS.HINTS_80.sku) return 40000;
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
  'block',
  'spark',
  'fireleap',
  'crush',
  'math',
  'word',
  'jigsaw',
  'memory',
  'riddle',
];

export const GAME_UPGRADES: GameUpgradeCardDef[] = [
  {
    mode: 'matchstick',
    game: 'Matchstick',
    product: PLAY_PRODUCTS.MATCHSTICK_PRO,
    icon: 'flame',
    accent: COLORS.accentRed,
    iconBg: '#FDECEB',
  },
  {
    mode: 'block',
    game: 'Block 8×8',
    product: PLAY_PRODUCTS.BLOCK_PRO,
    icon: 'apps',
    accent: '#2E7D32',
    iconBg: '#EAF5EA',
  },
  {
    mode: 'spark',
    game: 'Spark Focus',
    product: PLAY_PRODUCTS.SPARK_PRO,
    icon: 'scan',
    accent: '#EF4444',
    iconBg: '#FEF2F2',
  },
  {
    mode: 'fireleap',
    game: 'Spark Finder',
    product: PLAY_PRODUCTS.FIRELEAP_PRO,
    icon: 'eye',
    accent: '#EC4899',
    iconBg: '#FDF2F8',
  },
  {
    mode: 'crush',
    game: 'Color Flow',
    product: PLAY_PRODUCTS.CRUSH_PRO,
    icon: 'git-commit',
    accent: '#E11D48',
    iconBg: '#FFE4E6',
  },
  {
    mode: 'math',
    game: 'Color Sort',
    product: PLAY_PRODUCTS.MATH_PRO,
    icon: 'color-filter',
    accent: '#1E3A5F',
    iconBg: '#E6EEF8',
  },
  {
    mode: 'word',
    game: 'Word Scramble',
    product: PLAY_PRODUCTS.WORD_PRO,
    icon: 'text',
    accent: '#B55400',
    iconBg: '#FDF0E2',
  },
  {
    mode: 'jigsaw',
    game: 'Jigsaw Fit',
    product: PLAY_PRODUCTS.JIGSAW_PRO,
    icon: 'extension-puzzle',
    accent: '#0077B6',
    iconBg: '#E4F4FB',
  },
  {
    mode: 'memory',
    game: 'Memory Match',
    product: PLAY_PRODUCTS.MEMORY_PRO,
    icon: 'albums',
    accent: '#0077B6',
    iconBg: '#E4F4FB',
  },
  {
    mode: 'riddle',
    game: 'Riddle Quest',
    product: PLAY_PRODUCTS.RIDDLE_PASS,
    icon: 'help-buoy',
    accent: '#6A1B4D',
    iconBg: '#EFE6F5',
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
    id: 'sort_crystal_tube',
    mode: 'math',
    category: 'TUBE STYLE',
    title: 'Crystal Glass Tubes',
    desc: 'Ultra-clear bevelled crystal tubes with glossy rim highlights',
    icon: 'flask',
    accent: '#0284C7',
    iconBg: '#E0F2FE',
  },
  {
    id: 'sort_gold_cap',
    mode: 'math',
    category: 'TUBE CAP',
    title: 'Royal Gold Caps',
    desc: 'Polished gold crown stoppers when a tube is solved',
    icon: 'ribbon',
    accent: '#B45309',
    iconBg: '#FEF3C7',
  },
  {
    id: 'sort_bamboo_cap',
    mode: 'math',
    category: 'TUBE CAP',
    title: 'Bamboo Cork Caps',
    desc: 'Handcrafted natural bamboo corks with warm wood grain',
    icon: 'leaf',
    accent: '#15803D',
    iconBg: '#DCFCE7',
  },
  {
    id: 'sort_neon_flask',
    mode: 'math',
    category: 'TUBE STYLE',
    title: 'Neon Cyber Flasks',
    desc: 'Glowing neon tube rims paired with metallic cyber caps',
    icon: 'color-wand',
    accent: '#9333EA',
    iconBg: '#F3E8FF',
  },
  {
    id: 'riddle_scroll',
    mode: 'riddle',
    category: 'BOARD SKIN',
    title: 'Vintage Parchment Scroll',
    desc: 'Classic gold-edged parchment cards for every riddle',
    icon: 'document-text',
    accent: '#6A1B4D',
    iconBg: '#EFE6F5',
  },
  {
    id: 'riddle_lantern',
    mode: 'riddle',
    category: 'CLUE EFFECT',
    title: 'Detective Lantern Glow',
    desc: 'Warm lantern highlight effect when revealing riddle clues',
    icon: 'search',
    accent: '#B45309',
    iconBg: '#FEF3C7',
  },
  {
    id: 'block_gem',
    mode: 'block',
    category: 'BLOCK SKIN',
    title: 'Gemstone 8×8 Blocks',
    desc: 'Faceted ruby, emerald & sapphire crystal blocks',
    icon: 'diamond',
    accent: '#2E7D32',
    iconBg: '#EAF5EA',
  },
  {
    id: 'block_walnut',
    mode: 'block',
    category: 'BOARD SKIN',
    title: 'Walnut Craft Grid',
    desc: 'Rich walnut wood blocks & carved oak 8×8 grid',
    icon: 'grid',
    accent: '#92400E',
    iconBg: '#FEF3C7',
  },
  {
    id: 'memory_royal',
    mode: 'memory',
    category: 'CARD BACK',
    title: 'Royal Crest Card Backs',
    desc: 'Gold-foiled royal crest card backs for Memory Match',
    icon: 'shield',
    accent: '#0077B6',
    iconBg: '#E4F4FB',
  },
  {
    id: 'memory_galaxy',
    mode: 'memory',
    category: 'CARD BACK',
    title: 'Starlight Nebula Backs',
    desc: 'Deep space nebula card backs with cosmic shimmer',
    icon: 'sparkles',
    accent: '#4338CA',
    iconBg: '#E0E7FF',
  },
  {
    id: 'word_brass',
    mode: 'word',
    category: 'TILE SKIN',
    title: 'Engraved Brass Tiles',
    desc: 'Polished brass & ivory letter tiles with crisp serif type',
    icon: 'text',
    accent: '#B55400',
    iconBg: '#FDF0E2',
  },
  {
    id: 'word_neon',
    mode: 'word',
    category: 'TILE SKIN',
    title: 'Neon Cyber Tiles',
    desc: 'Glowing cyan & magenta letter tiles on dark slate',
    icon: 'flash',
    accent: '#0891B2',
    iconBg: '#CFFAFE',
  },
  {
    id: 'crush_laser',
    mode: 'crush',
    category: 'PIPE SKIN',
    title: 'Laser Beam Pipes',
    desc: 'Bright neon laser flow pipes with glowing trail edges',
    icon: 'git-commit',
    accent: '#E11D48',
    iconBg: '#FFE4E6',
  },
  {
    id: 'crush_orb',
    mode: 'crush',
    category: 'DOT SKIN',
    title: 'Crystal Orb Dots',
    desc: '3D glossy crystal endpoint orbs with pulse rings',
    icon: 'radio-button-on',
    accent: '#7C3AED',
    iconBg: '#F3E8FF',
  },
  {
    id: 'jigsaw_museum',
    mode: 'jigsaw',
    category: 'FRAME SKIN',
    title: 'Gilded Museum Frame',
    desc: 'Ornate gold picture frame around every Jigsaw puzzle',
    icon: 'easel',
    accent: '#B45309',
    iconBg: '#FEF3C7',
  },
  {
    id: 'jigsaw_velvet',
    mode: 'jigsaw',
    category: 'TRAY SKIN',
    title: 'Velvet Tray & Snap Glow',
    desc: 'Soft velvet piece tray with golden snap sparkles',
    icon: 'extension-puzzle',
    accent: '#0077B6',
    iconBg: '#E4F4FB',
  },
  {
    id: 'spark_golden_boots',
    mode: 'spark',
    category: 'TRAIL SKIN',
    title: 'Golden Fire Trail',
    desc: 'Bright golden sparks on every tile your Fire Hero lights',
    icon: 'flame',
    accent: '#F97316',
    iconBg: '#FFF7ED',
  },
  {
    id: 'fireleap_rocket',
    mode: 'fireleap',
    category: 'BOX SKIN',
    title: 'Golden Matchbox',
    desc: 'Glowing golden matchbox aura in Spark Finder',
    icon: 'eye',
    accent: '#EC4899',
    iconBg: '#FDF2F8',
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
