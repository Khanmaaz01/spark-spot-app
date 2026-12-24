import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { CardSparkParticles } from '../components/CardSparkParticles';
import { SHOP_AVATARS, useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { MATCHSTICK_THEMES } from '../utils/playBilling';
import {
  GAME_COSMETICS,
  GAME_UPGRADES,
  ShopCategoryKey,
} from '../utils/shopData';
import { useResponsive } from '../utils/responsive';

export const ShopScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { user } = useAuth();
  const {
    coins,
    hintsRemaining,
    canClaimDaily,
    hapticsEnabled,
    unlockedGameUpgrades,
    unlockedCosmetics,
    claimDailyReward,
  } = useGame();

  const { isTabletOrUnfolded, pagePadding } = useResponsive();
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const handleDailyClaim = () => {
    if (!canClaimDaily) return;
    const res = claimDailyReward();
    if (res.claimed) {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(`Claimed +${res.hintsAdded} Hint & +${res.coinsAdded} Stars!`);
    }
  };

  const unlockedAvatarsCount = SHOP_AVATARS.filter((a) =>
    unlockedCosmetics.includes(`avatar_${a.id}`)
  ).length;
  const unlockedSparkSkinsCount =
    1 +
    MATCHSTICK_THEMES.filter(
      (t) => t.id !== 'classic' && unlockedCosmetics.includes(`sparkskin_${t.id}`)
    ).length;

  const isDark = _themeColors.background === '#0E0821';
  const generalCards: {
    key: ShopCategoryKey;
    title: string;
    subtitle: string;
    badge: string;
    icon: keyof typeof Ionicons.glyphMap;
    accent: string;
    bg: string;
  }[] = [
    {
      key: 'avatars',
      title: 'PREMIUM AVATARS',
      subtitle: 'Unlock exclusive profile & League badges with Stars',
      badge: `${unlockedAvatarsCount}/${SHOP_AVATARS.length} OWNED • ★ 3,000+`,
      icon: 'person-circle',
      accent: isDark ? '#A855F7' : '#7C3AED',
      bg: _themeColors.tintPurple,
    },
    {
      key: 'sparkpersons',
      title: 'SPARK PERSON SKINS',
      subtitle: 'Sunset Amber, Midnight Gold, Emerald Neon & more hero styles',
      badge: `${unlockedSparkSkinsCount}/${MATCHSTICK_THEMES.length} OWNED • ★ 1,500 – 7,500`,
      icon: 'flame',
      accent: isDark ? '#FB923C' : '#EA580C',
      bg: _themeColors.tintWarm,
    },
    {
      key: 'hints',
      title: 'HINT PACKS',
      subtitle: 'Stock up on Hints usable across all 6 Spark modes',
      badge: `6 PACKS • ★ 100 – 4,000`,
      icon: 'bulb',
      accent: isDark ? '#FACC15' : '#D97706',
      bg: _themeColors.tintYellow,
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      <View style={[styles.header, { paddingHorizontal: pagePadding }]}>
        <View style={styles.headerTitleRow}>
          <View style={styles.headerShopBadge}>
            <Ionicons name="cart" size={16} color="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            HERO SHOP
          </Text>
        </View>
        <View style={styles.walletRow}>
          <View style={[styles.walletPill, { borderColor: '#F59E0B' }]}>
            <Ionicons name="star" size={13} color="#F59E0B" />
            <Text style={styles.walletText} numberOfLines={1}>{coins.toLocaleString()}</Text>
          </View>
          <View style={[styles.walletPill, { backgroundColor: _themeColors.hintYellow, borderColor: '#E0A800' }]}>
            <Ionicons name="bulb" size={13} color="#2C241E" />
            <Text style={[styles.walletText, { color: '#2C241E' }]} numberOfLines={1}>{hintsRemaining}</Text>
          </View>
        </View>
      </View>

      {feedback && (
        <View style={[styles.toast, { marginHorizontal: pagePadding }]}>
          <Text style={styles.toastText}>{feedback}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: pagePadding,
            paddingBottom: 92,
            ...(isTabletOrUnfolded
              ? { maxWidth: 820, width: '100%', alignSelf: 'center' as const }
              : {}),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Daily Free Gift */}
        <Pressable
          onPress={handleDailyClaim}
          disabled={!canClaimDaily}
          style={({ pressed }) => [
            styles.dailyCard,
            !canClaimDaily && styles.dailyCardDisabled,
            pressed && canClaimDaily && styles.pressed,
          ]}
        >
          <CardSparkParticles color="#F59E0B" isDark={isDark} />
          <View style={styles.dailyLeft}>
            <View style={styles.iconCircle}>
              <Ionicons name="gift" size={24} color="#FFFFFF" />
            </View>
            <View style={styles.flexText}>
              <View style={styles.freeTagPill}>
                <Text style={styles.freeTagText} numberOfLines={1}>DAILY TREASURE</Text>
              </View>
              <Text style={styles.cardTitle}>Free Daily Gift</Text>
              <Text style={styles.cardSub}>+1 Hint &amp; +30 Stars (All 6 Games)</Text>
            </View>
          </View>
          <View style={[styles.claimBtn, !canClaimDaily && styles.claimBtnDisabled]}>
            <Text style={styles.claimBtnText}>{canClaimDaily ? 'CLAIM!' : 'CLAIMED'}</Text>
          </View>
        </Pressable>

        {/* Collections: Avatars, Themes, Hints */}
        <Text style={styles.sectionTitle}>COOL COLLECTIONS &amp; BOOSTS</Text>
        {generalCards.map((c) => (
          <Pressable
            key={c.key}
            onPress={() => navigation.navigate('ShopDetail', { category: c.key })}
            style={({ pressed }) => [
              styles.catCard,
              { borderColor: c.accent, shadowColor: c.accent },
              pressed && styles.pressed,
            ]}
          >
            <CardSparkParticles color={c.accent} isDark={isDark} />
            <View style={[styles.catIconBox, { backgroundColor: c.accent }]}>
              <Ionicons name={c.icon} size={26} color="#FFFFFF" />
            </View>
            <View style={styles.flexText}>
              <Text style={styles.cardTitle}>{c.title}</Text>
              <Text style={styles.cardSub} numberOfLines={2}>
                {c.subtitle}
              </Text>
              <View style={[styles.badgePill, { backgroundColor: `${c.accent}1A` }]}>
                <Text style={[styles.badgePillText, { color: c.accent }]}>{c.badge}</Text>
              </View>
            </View>
            <View style={[styles.catArrowCircle, { backgroundColor: `${c.accent}1A` }]}>
              <Ionicons name="chevron-forward" size={18} color={c.accent} />
            </View>
          </Pressable>
        ))}

        {/* 6 Game Stores */}
        <Text style={[styles.sectionTitle, { marginTop: 6 }]}>6 GAME TOY STORES</Text>
        <Text style={styles.helperSub}>
          Tap any game to unlock Pro Boosts &amp; Skins with Stars!
          {user?.name ? ` • ${user.name}` : ''}
        </Text>

        <View style={styles.gamesGrid}>
          {GAME_UPGRADES.map((g) => {
            const proOwned = unlockedGameUpgrades.includes(g.mode);
            const skins = GAME_COSMETICS.filter((c) => c.mode === g.mode);
            const skinsOwned = skins.filter((s) => unlockedCosmetics.includes(s.id)).length;
            return (
              <Pressable
                key={g.mode}
                onPress={() => navigation.navigate('ShopDetail', { category: g.mode })}
                style={({ pressed }) => [
                  styles.gameTileCard,
                  { borderColor: proOwned ? '#10B981' : g.accent, shadowColor: proOwned ? '#10B981' : g.accent },
                  pressed && styles.pressed,
                ]}
              >
                <CardSparkParticles color={proOwned ? '#10B981' : g.accent} isDark={isDark} />
                <View style={[styles.gameIconCircle, { backgroundColor: g.accent }]}>
                  <Ionicons name={g.icon} size={24} color="#FFFFFF" />
                </View>
                <Text style={styles.gameTileTitle} numberOfLines={1}>
                  {g.game}
                </Text>
                <Text style={styles.gameTileMeta} numberOfLines={1}>
                  {skinsOwned}/{skins.length} Skins {proOwned ? '• PRO ★' : ''}
                </Text>
                <View style={[styles.openPill, { backgroundColor: g.accent }]}>
                  <Text style={styles.openPillText}>OPEN →</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
      gap: 10,
    },
    headerTitleRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerShopBadge: {
      width: 32,
      height: 32,
      borderRadius: 11,
      backgroundColor: '#7C3AED',
      borderBottomWidth: 3,
      borderBottomColor: '#5B21B6',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    headerTitle: {
      flexShrink: 1,
      fontSize: 18,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.8,
    },
    walletRow: { flexDirection: 'row', gap: 6, flexShrink: 0 },
    walletPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: COLORS.unlockedTile,
      borderWidth: 2,
      borderBottomWidth: 4,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 999,
    },
    walletText: { fontSize: 12.5, fontWeight: '900', color: COLORS.textPrimary },
    toast: {
      marginTop: 8,
      backgroundColor: COLORS.tintGreen,
      borderWidth: 1.5,
      borderColor: '#4ADE80',
      borderRadius: 14,
      padding: 10,
      alignItems: 'center',
    },
    toastText: { fontSize: 12.5, fontWeight: '800', color: COLORS.textPrimary },
    scrollContent: { paddingVertical: 14, paddingBottom: 36, gap: 12 },
    dailyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: COLORS.tintYellow,
      borderWidth: 2,
      borderBottomWidth: 6,
      borderColor: '#F59E0B',
      borderRadius: 22,
      padding: 14,
      gap: 10,
      overflow: 'hidden',
      shadowColor: '#F59E0B',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.28,
      shadowRadius: 10,
      elevation: 6,
    },
    dailyCardDisabled: { opacity: 0.65 },
    dailyLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: '#F59E0B',
      alignItems: 'center',
      justifyContent: 'center',
    },
    freeTagPill: {
      alignSelf: 'flex-start',
      backgroundColor: '#F59E0B',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
    },
    freeTagText: { fontSize: 9, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.7 },
    claimBtn: {
      backgroundColor: '#FF4D6D',
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderRadius: 14,
      borderBottomWidth: 3,
      borderColor: '#C9184A',
    },
    claimBtnDisabled: { backgroundColor: COLORS.textSecondary, borderColor: 'rgba(0,0,0,0.2)' },
    claimBtnText: { fontSize: 12, fontWeight: '900', color: COLORS.white, letterSpacing: 0.7 },
    sectionTitle: {
      fontSize: 11.5,
      fontWeight: '900',
      color: COLORS.textSecondary,
      letterSpacing: 0.9,
      marginTop: 4,
    },
    helperSub: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
    catCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 6,
      borderColor: COLORS.unlockedBorder,
      padding: 14,
      gap: 12,
      overflow: 'hidden',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.26,
      shadowRadius: 10,
      elevation: 6,
    },
    catIconBox: {
      width: 52,
      height: 52,
      borderRadius: 16,
      borderBottomWidth: 4,
      borderBottomColor: 'rgba(0,0,0,0.28)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    catArrowCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flexText: { flex: 1, gap: 3 },
    cardTitle: { fontSize: 14.5, fontWeight: '900', color: COLORS.textPrimary },
    cardSub: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
    badgePill: {
      alignSelf: 'flex-start',
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 999,
      marginTop: 2,
    },
    badgePillText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
    gamesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
      marginTop: 2,
    },
    gameTileCard: {
      width: '48.2%',
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 6,
      borderColor: COLORS.unlockedBorder,
      padding: 14,
      alignItems: 'center',
      gap: 6,
      overflow: 'hidden',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.26,
      shadowRadius: 10,
      elevation: 6,
    },
    gameIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 17,
      borderBottomWidth: 4,
      borderBottomColor: 'rgba(0,0,0,0.28)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    gameTileTitle: { fontSize: 14, fontWeight: '900', color: COLORS.textPrimary },
    gameTileMeta: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
    openPill: {
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 999,
      borderBottomWidth: 3,
      borderBottomColor: 'rgba(0,0,0,0.32)',
      marginTop: 2,
    },
    openPillText: { fontSize: 10.5, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.6 },
    pressed: { opacity: 0.84, transform: [{ scale: 0.98 }] },
  });
