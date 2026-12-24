import { NativeModules, Platform } from 'react-native';

export type MatchstickThemeId =
  | 'classic'
  | 'obsidian'
  | 'emerald'
  | 'gold'
  | 'arctic'
  | 'violet'
  | 'sunset'
  | 'rose'
  | 'titanium'
  | 'nova';

export interface MatchstickThemeDef {
  id: MatchstickThemeId;
  name: string;
  desc: string;
  wood: string;
  woodShadow: string;
  tip: string;
  tipHighlight: string;
  /** Shared accent colors applied across all 8 games */
  accent: string;
  cardBorder: string;
  cardBack: string;
  displayPrice: string;
  sku?: string;
}

export const MATCHSTICK_THEMES: MatchstickThemeDef[] = [
  {
    id: 'classic',
    name: 'Classic Wood',
    desc: 'Warm pine sticks & classic boards across all 8 games',
    wood: '#D4A359',
    woodShadow: '#B5843D',
    tip: '#D93829',
    tipHighlight: '#E85A4D',
    accent: '#D93829',
    cardBorder: '#E5DCCD',
    cardBack: '#D93829',
    displayPrice: 'FREE',
  },
  {
    id: 'obsidian',
    name: 'Royal Obsidian',
    desc: 'Ebony sticks, crimson tiles & dark card backs (All 8 Games)',
    wood: '#3D3532',
    woodShadow: '#1F1A18',
    tip: '#E63946',
    tipHighlight: '#FF758F',
    accent: '#9E2A2B',
    cardBorder: '#5C4B47',
    cardBack: '#2C241E',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_obsidian',
  },
  {
    id: 'emerald',
    name: 'Emerald Neon',
    desc: 'Bamboo sticks & emerald accents across all 8 games',
    wood: '#A3B18A',
    woodShadow: '#588157',
    tip: '#2D6A4F',
    tipHighlight: '#52B788',
    accent: '#2E7D32',
    cardBorder: '#81C784',
    cardBack: '#1B5E20',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_emerald',
  },
  {
    id: 'gold',
    name: 'Midnight Gold',
    desc: 'Brushed gold sticks & sapphire accents (All 8 Games)',
    wood: '#F7C948',
    woodShadow: '#C7921E',
    tip: '#1D3557',
    tipHighlight: '#457B9D',
    accent: '#1E3A5F',
    cardBorder: '#E0B232',
    cardBack: '#1E3A5F',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_gold',
  },
  {
    id: 'arctic',
    name: 'Arctic Crystal',
    desc: 'Frosted silver sticks & glacial cyan accents (All 8 Games)',
    wood: '#CBD5E1',
    woodShadow: '#94A3B8',
    tip: '#0284C7',
    tipHighlight: '#38BDF8',
    accent: '#0077B6',
    cardBorder: '#7DD3FC',
    cardBack: '#0369A1',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_arctic',
  },
  {
    id: 'violet',
    name: 'Cyber Violet',
    desc: 'Electric violet sticks & neon magenta accents (All 8 Games)',
    wood: '#C084FC',
    woodShadow: '#7E22CE',
    tip: '#DB2777',
    tipHighlight: '#F472B6',
    accent: '#9333EA',
    cardBorder: '#D8B4FE',
    cardBack: '#581C87',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_violet',
  },
  {
    id: 'sunset',
    name: 'Sunset Amber',
    desc: 'Warm copper sticks & blazing ember accents (All 8 Games)',
    wood: '#FDBA74',
    woodShadow: '#C2410C',
    tip: '#DC2626',
    tipHighlight: '#F87171',
    accent: '#EA580C',
    cardBorder: '#FED7AA',
    cardBack: '#9A3412',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_sunset',
  },
  {
    id: 'rose',
    name: 'Rose Quartz',
    desc: 'Blush rose sticks & deep garnet accents (All 8 Games)',
    wood: '#F9A8D4',
    woodShadow: '#BE185D',
    tip: '#881337',
    tipHighlight: '#FB7185',
    accent: '#BE185D',
    cardBorder: '#FBCFE8',
    cardBack: '#831843',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_rose',
  },
  {
    id: 'titanium',
    name: 'Stealth Titanium',
    desc: 'Brushed titanium sticks & solar amber tips (All 8 Games)',
    wood: '#94A3B8',
    woodShadow: '#475569',
    tip: '#D97706',
    tipHighlight: '#FBBF24',
    accent: '#334155',
    cardBorder: '#94A3B8',
    cardBack: '#1E293B',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_titanium',
  },
  {
    id: 'nova',
    name: 'Cosmic Nova',
    desc: 'Starlight indigo & blazing supernova flame tips (All 6 Games)',
    wood: '#818CF8',
    woodShadow: '#4338CA',
    tip: '#E11D48',
    tipHighlight: '#FB7185',
    accent: '#6366F1',
    cardBorder: '#A5B4FC',
    cardBack: '#312E81',
    displayPrice: '$0.99',
    sku: 'com.matchstickmindpuzzle.theme_nova',
  },
];

export function getMatchstickTheme(id?: string): MatchstickThemeDef {
  return MATCHSTICK_THEMES.find((t) => t.id === id) ?? MATCHSTICK_THEMES[0];
}

export interface PlayProductDef {
  sku: string;
  title: string;
  subtitle: string;
  displayPrice: string;
  type: 'non_consumable' | 'consumable';
  hintsAmount?: number;
  badge?: string;
}

export const PLAY_PRODUCTS: Record<string, PlayProductDef> = {
  AD_FREE: {
    sku: 'com.matchstickmindpuzzle.adfree',
    title: 'Ad-Free Upgrade',
    subtitle: 'Remove all banner & interstitial ads across all 8 games',
    displayPrice: '$2.99',
    type: 'non_consumable',
    badge: 'POPULAR',
  },
  HINTS_10: {
    sku: 'com.matchstickmindpuzzle.hints_10',
    title: '10 Hints Pack',
    subtitle: 'Use hints in any of the 8 puzzle games',
    displayPrice: '$0.99',
    type: 'consumable',
    hintsAmount: 10,
  },
  HINTS_30: {
    sku: 'com.matchstickmindpuzzle.hints_30',
    title: '30 Hints Pack',
    subtitle: 'Great value for all 8 puzzle modes',
    displayPrice: '$1.99',
    type: 'consumable',
    hintsAmount: 30,
    badge: 'SAVE 33%',
  },
  HINTS_80: {
    sku: 'com.matchstickmindpuzzle.hints_80',
    title: '80 Hints Mega Pack',
    subtitle: 'Maximum hint reserve across all 8 games',
    displayPrice: '$3.99',
    type: 'consumable',
    hintsAmount: 80,
    badge: 'BEST VALUE',
  },
  THEME_BUNDLE: {
    sku: 'com.matchstickmindpuzzle.theme_bundle',
    title: 'All 8-Game Themes Bundle',
    subtitle: 'Unlock every custom visual theme for all 8 games',
    displayPrice: '$1.99',
    type: 'non_consumable',
    badge: 'BUNDLE',
  },
  MATCHSTICK_PRO: {
    sku: 'com.matchstickmindpuzzle.matchstick_pro',
    title: 'Matchstick Spark Pack',
    subtitle: 'Extra undo moves & instant equation hints in Matchstick',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'MATCH',
  },
  MATH_PRO: {
    sku: 'com.matchstickmindpuzzle.math_pro',
    title: 'Color Sort Extra Tube',
    subtitle: 'Extra helper tube & unlimited undo boosts in Color Sort',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'SORT',
  },
  RIDDLE_PASS: {
    sku: 'com.matchstickmindpuzzle.riddle_pass',
    title: 'Riddle Clue Pass',
    subtitle: 'Reveal keyword clues & 3 tries in Riddle Quest',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'RIDDLE',
  },
  BLOCK_PRO: {
    sku: 'com.matchstickmindpuzzle.block_pro',
    title: 'Block 8×8 Pro (+4 Moves)',
    subtitle: '+4 extra moves per stage & Golden Grid border in Block 8×8',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'BLOCK',
  },
  MEMORY_PRO: {
    sku: 'com.matchstickmindpuzzle.memory_pro',
    title: 'Memory Master (+5 Flips)',
    subtitle: '+5 extra flips per stage & Royal Card Backs in Memory Match',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'MEMORY',
  },
  WORD_PRO: {
    sku: 'com.matchstickmindpuzzle.word_pro',
    title: 'Word Gold Pack (4 Tries)',
    subtitle: '4 tries instead of 3 + Golden Tiles in Word Scramble',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'WORD',
  },
  CRUSH_PRO: {
    sku: 'com.matchstickmindpuzzle.crush_pro',
    title: 'Color Flow Pro Pack',
    subtitle: 'Extra hint glow & path highlight in Color Flow',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'FLOW',
  },
  JIGSAW_PRO: {
    sku: 'com.matchstickmindpuzzle.jigsaw_pro',
    title: 'Jigsaw Auto-Fit Pack',
    subtitle: 'Auto-snap edge pieces & extra tries in Jigsaw Fit',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'JIGSAW',
  },
  SPARK_PRO: {
    sku: 'com.matchstickmindpuzzle.spark_pro',
    title: 'Spark Focus Pro Pack',
    subtitle: 'Extra Heart (+1) in Spark Focus attention rounds',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'IQ',
  },
  FIRELEAP_PRO: {
    sku: 'com.matchstickmindpuzzle.fireleap_pro',
    title: 'Spark Finder Pro Pack',
    subtitle: 'Extra Heart (+1) & golden matchbox glow in Spark Finder',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'FIND',
  },
  SPARKSPOTTER_PRO: {
    sku: 'com.matchstickmindpuzzle.sparkspotter_pro',
    title: 'Spark Spotter Pro Pack',
    subtitle: 'Extra Heart (+1) & +3s bonus time in Spark Spotter',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'SPOT',
  },
  SPARKPATTERN_PRO: {
    sku: 'com.matchstickmindpuzzle.sparkpattern_pro',
    title: 'Spark Pattern Pro Pack',
    subtitle: 'Extra Heart (+1) & slower watch speed in Spark Pattern',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'MEM',
  },
  SPARKREFLEX_PRO: {
    sku: 'com.matchstickmindpuzzle.sparkreflex_pro',
    title: 'Spark Reflex Pro Pack',
    subtitle: 'Extra Heart (+1) & +4s timer boost in Spark Reflex',
    displayPrice: '$0.99',
    type: 'non_consumable',
    badge: 'FAST',
  },
  MASTER_PASS: {
    sku: 'com.matchstickmindpuzzle.master_pass',
    title: 'All-6-Games Master Pass',
    subtitle: 'Unlock ALL 6 Spark game boosts + ALL visual themes forever',
    displayPrice: '$2.99',
    type: 'non_consumable',
    badge: 'BEST DEAL',
  },
};

export interface BillingActionResult {
  ok: boolean;
  purchasedSkus?: string[];
  message: string;
}

function getNativePlayBillingModule(): {
  initConnection?: () => Promise<boolean>;
  requestPurchase?: (params: { sku?: string; skus?: string[] }) => Promise<unknown>;
  getAvailablePurchases?: () => Promise<{ productId?: string }[]>;
} | null {
  if (Platform.OS !== 'android') return null;
  const mod =
    (NativeModules as Record<string, unknown>).RNIapModule ||
    (NativeModules as Record<string, unknown>).ExpoIap;
  return (mod as ReturnType<typeof getNativePlayBillingModule>) ?? null;
}

export function isPlayBillingAvailable(): boolean {
  return Boolean(getNativePlayBillingModule());
}

/**
 * Initiates an exclusive Google Play Billing purchase (no external payment gateways).
 */
export async function purchasePlayProduct(sku: string): Promise<BillingActionResult> {
  if (Platform.OS !== 'android') {
    return {
      ok: false,
      message: 'Google Play Billing is available on Android devices via Google Play Store.',
    };
  }

  const nativeIap = getNativePlayBillingModule();
  if (!nativeIap || !nativeIap.requestPurchase) {
    return {
      ok: false,
      message:
        'Google Play Billing requires an Android Play Store / EAS production build (not available in Expo Go).',
    };
  }

  try {
    if (nativeIap.initConnection) {
      await nativeIap.initConnection();
    }
    await nativeIap.requestPurchase({ sku, skus: [sku] });
    return {
      ok: true,
      purchasedSkus: [sku],
      message: 'Purchase completed via Google Play Billing!',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Purchase cancelled or failed.';
    return { ok: false, message: msg };
  }
}

/**
 * Restores non-consumable purchases (Ad-Free & Themes) from Google Play Billing.
 */
export async function restorePlayPurchases(): Promise<BillingActionResult> {
  if (Platform.OS !== 'android') {
    return {
      ok: false,
      message: 'Restore Purchases via Google Play Billing is available on Android devices.',
    };
  }

  const nativeIap = getNativePlayBillingModule();
  if (!nativeIap || !nativeIap.getAvailablePurchases) {
    return {
      ok: false,
      message:
        'Restore Purchases connects to Google Play Billing in your signed Android Play Store build.',
    };
  }

  try {
    if (nativeIap.initConnection) {
      await nativeIap.initConnection();
    }
    const items = await nativeIap.getAvailablePurchases();
    const skus = items.map((i) => i.productId).filter((s): s is string => Boolean(s));
    if (skus.length === 0) {
      return { ok: true, purchasedSkus: [], message: 'No previous Google Play purchases found.' };
    }
    return {
      ok: true,
      purchasedSkus: skus,
      message: `Restored ${skus.length} purchase${skus.length > 1 ? 's' : ''} from Google Play!`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not restore purchases.';
    return { ok: false, message: msg };
  }
}
