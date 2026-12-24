import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { CardSparkParticles } from '../components/CardSparkParticles';
import { ThemedSparkPersonSvg } from '../components/ThemedSparkPersonSvg';
import { AvatarOption, SHOP_AVATARS, useAuth } from '../context/AuthContext';
import { RemoteShopItem, useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { getApiBaseUrl } from '../utils/apiConfig';
import {
  MATCHSTICK_THEMES,
  MatchstickThemeDef,
  PLAY_PRODUCTS,
  PlayProductDef,
} from '../utils/playBilling';
import {
  ALL_GAME_MODES,
  COSMETIC_STAR_COST,
  GAME_COSMETICS,
  GAME_UPGRADES,
  GameCosmeticDef,
  IAP_HINT_PACKS,
  SPARK_PERSON_SKIN_STAR_COST,
  STAR_HINT_PACKS,
  StarHintPack,
  THEME_STAR_COST,
  ThemeMultiGamePreview,
  getProductStarCost,
} from '../utils/shopData';
import { useResponsive } from '../utils/responsive';

type Props = NativeStackScreenProps<RootStackParamList, 'ShopDetail'>;

type SelectedShopItem =
  | {
      kind: 'product';
      product: PlayProductDef;
      cost: number;
      accent?: string;
      iconBg?: string;
      icon?: keyof typeof Ionicons.glyphMap;
    }
  | { kind: 'theme'; theme: MatchstickThemeDef; cost: number }
  | { kind: 'sparkSkin'; theme: MatchstickThemeDef; cost: number }
  | { kind: 'cosmetic'; cosmetic: GameCosmeticDef; cost: number }
  | { kind: 'avatar'; avatar: AvatarOption & { starCost: number; desc: string } }
  | { kind: 'starHint'; pack: StarHintPack };

export const ShopDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const category = route.params?.category ?? 'avatars';
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { user, saveProfile } = useAuth();
  const {
    coins,
    hintsRemaining,
    hapticsEnabled,
    unlockedThemes,
    activeThemeId,
    unlockedGameUpgrades,
    unlockedCosmetics,
    equippedCosmetics,
    remoteConfig,
    buyHintsWithCoins,
    spendCoins,
    grantReward,
    unlockThemesFromBilling,
    selectMatchstickTheme,
    unlockGameUpgrades,
    unlockCosmetic,
    equipCosmetic,
    unequipCosmetic,
  } = useGame();

  const { pagePadding } = useResponsive();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<SelectedShopItem | null>(null);

  const gameDef = GAME_UPGRADES.find((g) => g.mode === category);
  const pageTitle =
    category === 'avatars'
      ? 'PREMIUM AVATARS'
      : category === 'themes'
        ? '8-GAME THEMES'
        : category === 'sparkpersons'
          ? 'SPARK PERSON SKINS'
          : category === 'hints'
            ? 'HINT PACKS'
            : `${gameDef?.game.toUpperCase() ?? 'GAME'} SHOP`;

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const remoteMap = useMemo(() => {
    const map = new Map<string, RemoteShopItem>();
    (remoteConfig.shopCatalog ?? []).forEach((it) => map.set(it.id, it));
    return map;
  }, [remoteConfig.shopCatalog]);

  const reportShopEvent = (itemId: string, action: 'buy' | 'equip' | 'unequip') => {
    const apiBase = getApiBaseUrl();
    if (!apiBase) return;
    fetch(`${apiBase}/shop-event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, action }),
    }).catch(() => {});
  };

  const applySkuGrant = (sku: string) => {
    if (sku === PLAY_PRODUCTS.THEME_BUNDLE.sku) {
      unlockThemesFromBilling(MATCHSTICK_THEMES.map((t) => t.id));
    } else if (sku === PLAY_PRODUCTS.MASTER_PASS.sku) {
      unlockThemesFromBilling(MATCHSTICK_THEMES.map((t) => t.id));
      unlockGameUpgrades(ALL_GAME_MODES);
    } else if (sku === PLAY_PRODUCTS.MATCHSTICK_PRO.sku) {
      unlockGameUpgrades(['matchstick']);
    } else if (sku === PLAY_PRODUCTS.SPARK_PRO.sku) {
      unlockGameUpgrades(['spark']);
    } else if (sku === PLAY_PRODUCTS.FIRELEAP_PRO.sku) {
      unlockGameUpgrades(['fireleap']);
    } else if (sku === PLAY_PRODUCTS.SPARKSPOTTER_PRO.sku) {
      unlockGameUpgrades(['sparkjump']);
    } else if (sku === PLAY_PRODUCTS.SPARKPATTERN_PRO.sku) {
      unlockGameUpgrades(['sparkpattern']);
    } else if (sku === PLAY_PRODUCTS.SPARKREFLEX_PRO.sku) {
      unlockGameUpgrades(['sparkreflex']);
    }
  };

  const handleConfirmSelected = async () => {
    if (!selectedItem) return;

    if (selectedItem.kind === 'starHint') {
      const { pack } = selectedItem;
      if (buyHintsWithCoins(pack.hints, pack.cost)) {
        reportShopEvent(pack.id, 'buy');
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showToast(`Purchased +${pack.hints} Hint${pack.hints > 1 ? 's' : ''}!`);
        setSelectedItem(null);
      } else {
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showToast(`Not enough stars (need ${pack.cost} ★).`);
      }
      return;
    }

    if (selectedItem.kind === 'product') {
      const { product, cost } = selectedItem;
      if (!spendCoins(cost)) {
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showToast(`Not enough stars (need ${cost} ★).`);
        return;
      }
      applySkuGrant(product.sku);
      if (product.hintsAmount) grantReward(0, product.hintsAmount);
      reportShopEvent(product.sku, 'buy');
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(`Unlocked ${product.title}!`);
      setSelectedItem(null);
      return;
    }

    if (selectedItem.kind === 'theme') {
      const { theme, cost } = selectedItem;
      if (unlockedThemes.includes(theme.id)) {
        if (hapticsEnabled) Haptics.selectionAsync();
        selectMatchstickTheme(theme.id);
        reportShopEvent(`theme_${theme.id}`, 'equip');
        showToast(`Equipped "${theme.name}" across all 8 games!`);
        setSelectedItem(null);
        return;
      }
      if (!spendCoins(cost)) {
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showToast(`Not enough stars (need ${cost} ★).`);
        return;
      }
      unlockThemesFromBilling([theme.id]);
      reportShopEvent(`theme_${theme.id}`, 'buy');
      reportShopEvent(`theme_${theme.id}`, 'equip');
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(`Unlocked & equipped "${theme.name}"!`);
      setSelectedItem(null);
      return;
    }

    if (selectedItem.kind === 'sparkSkin') {
      const { theme, cost } = selectedItem;
      const cosmeticId = `sparkskin_${theme.id}`;
      const isOwned = theme.id === 'classic' || unlockedCosmetics.includes(cosmeticId);
      const currentSkin = equippedCosmetics.sparkperson ?? 'classic';
      if (isOwned) {
        if (currentSkin === theme.id) {
          unequipCosmetic('sparkperson');
          reportShopEvent(cosmeticId, 'unequip');
          showToast('Reset Spark Person to Classic Flame!');
        } else {
          equipCosmetic('sparkperson', theme.id);
          reportShopEvent(cosmeticId, 'equip');
          showToast(`Equipped "${theme.name}" Spark Person!`);
        }
        if (hapticsEnabled) Haptics.selectionAsync();
        setSelectedItem(null);
        return;
      }
      if (!spendCoins(cost)) {
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showToast(`Not enough stars (need ${cost} ★).`);
        return;
      }
      unlockCosmetic(cosmeticId);
      equipCosmetic('sparkperson', theme.id);
      reportShopEvent(cosmeticId, 'buy');
      reportShopEvent(cosmeticId, 'equip');
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(`Unlocked & equipped "${theme.name}" Spark Person!`);
      setSelectedItem(null);
      return;
    }

    if (selectedItem.kind === 'cosmetic') {
      const { cosmetic, cost } = selectedItem;
      const slotKey = `${cosmetic.mode}:${cosmetic.category}`;
      if (!unlockedCosmetics.includes(cosmetic.id)) {
        if (!spendCoins(cost)) {
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          showToast(`Not enough stars (need ${cost} ★).`);
          return;
        }
        unlockCosmetic(cosmetic.id);
        equipCosmetic(slotKey, cosmetic.id);
        reportShopEvent(cosmetic.id, 'buy');
        reportShopEvent(cosmetic.id, 'equip');
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showToast(`Unlocked & equipped "${cosmetic.title}"!`);
        setSelectedItem(null);
        return;
      }
      if (equippedCosmetics[slotKey] === cosmetic.id) {
        unequipCosmetic(slotKey);
        reportShopEvent(cosmetic.id, 'unequip');
        if (hapticsEnabled) Haptics.selectionAsync();
        showToast(`Unequipped "${cosmetic.title}".`);
        setSelectedItem(null);
        return;
      }
      equipCosmetic(slotKey, cosmetic.id);
      reportShopEvent(cosmetic.id, 'equip');
      if (hapticsEnabled) Haptics.selectionAsync();
      showToast(`Equipped "${cosmetic.title}"!`);
      setSelectedItem(null);
      return;
    }

    if (selectedItem.kind === 'avatar') {
      const { avatar } = selectedItem;
      const unlockKey = `avatar_${avatar.id}`;
      const isUnlocked = unlockedCosmetics.includes(unlockKey);
      if (!isUnlocked) {
        if (!spendCoins(avatar.starCost)) {
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          showToast(`Not enough stars (need ${avatar.starCost} ★).`);
          return;
        }
        unlockCosmetic(unlockKey);
        reportShopEvent(unlockKey, 'buy');
      }
      reportShopEvent(unlockKey, 'equip');
      await saveProfile({
        name: user?.name || 'Player',
        avatarId: avatar.id,
        savedStagesCount: user?.savedStagesCount,
        savedMaxLevel: user?.savedMaxLevel,
      });
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(
        isUnlocked
          ? `Equipped "${avatar.label}" avatar!`
          : `Unlocked & equipped "${avatar.label}" avatar!`
      );
      setSelectedItem(null);
    }
  };

  const gameCosmetics = GAME_COSMETICS.filter((c) => c.mode === category);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      <View style={[styles.header, { paddingHorizontal: pagePadding }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
          {pageTitle}
        </Text>
        <View style={styles.walletRow}>
          <View style={[styles.walletPill, { borderColor: '#F59E0B' }]}>
            <Ionicons name="star" size={13} color="#F59E0B" />
            <Text style={styles.walletText} numberOfLines={1}>{coins}</Text>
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
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: pagePadding }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatars Detail */}
        {category === 'avatars' && (
          <>
            <Text style={styles.sectionSub}>
              Unlock exclusive avatars with Stars and show them on your Profile &amp; League rank!
            </Text>
            <View style={styles.gridTwo}>
              {SHOP_AVATARS.map((baseAv) => {
                const remote = remoteMap.get(`avatar_${baseAv.id}`);
                if (remote && remote.enabled === false) return null;
                const av = remote
                  ? {
                      ...baseAv,
                      starCost: remote.starCost,
                      desc: remote.desc || baseAv.desc,
                    }
                  : baseAv;
                const isUnlocked = unlockedCosmetics.includes(`avatar_${av.id}`);
                const isEquipped = user?.avatarId === av.id;
                return (
                  <Pressable
                    key={av.id}
                    onPress={() => setSelectedItem({ kind: 'avatar', avatar: av })}
                    style={({ pressed }) => [
                      styles.gridCard,
                      isEquipped && styles.equippedBorder,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.avatarCircle, { backgroundColor: av.bg }]}>
                      <Ionicons name={av.icon} size={28} color="#FFFFFF" />
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {av.label}
                    </Text>
                    <Text style={styles.cardSubCenter} numberOfLines={2}>
                      {av.desc}
                    </Text>
                    <View
                      style={[
                        styles.starPillBtn,
                        isEquipped && styles.equippedPill,
                        isUnlocked && !isEquipped && styles.equipPill,
                      ]}
                    >
                      <Text
                        style={[
                          styles.starPillText,
                          isEquipped && { color: '#FFFFFF' },
                          isUnlocked && !isEquipped && { color: _themeColors.textPrimary },
                        ]}
                      >
                        {isEquipped
                          ? 'EQUIPPED'
                          : isUnlocked
                            ? 'EQUIP'
                            : `★ ${av.starCost.toLocaleString()}`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Themes Detail */}
        {category === 'themes' && (
          <>
            <View style={styles.topActionRow}>
              <Text style={[styles.sectionSub, { flex: 1 }]}>
                Changes matchsticks, tiles &amp; accents across all 6 games.
              </Text>
              <Pressable
                onPress={() =>
                  setSelectedItem({
                    kind: 'product',
                    product: PLAY_PRODUCTS.THEME_BUNDLE,
                    cost: getProductStarCost(PLAY_PRODUCTS.THEME_BUNDLE.sku),
                    icon: 'color-palette',
                    accent: '#FFFFFF',
                    iconBg: _themeColors.accentRed,
                  })
                }
                style={({ pressed }) => [styles.bundleBtn, pressed && styles.pressed]}
              >
                <Text style={styles.bundleBtnText}>
                  ALL {MATCHSTICK_THEMES.length} (★ {getProductStarCost(PLAY_PRODUCTS.THEME_BUNDLE.sku).toLocaleString()})
                </Text>
              </Pressable>
            </View>

            {MATCHSTICK_THEMES.map((theme) => {
              const remote = remoteMap.get(`theme_${theme.id}`);
              if (remote && remote.enabled === false) return null;
              const effectiveCost = remote ? remote.starCost : THEME_STAR_COST;
              const isUnlocked = unlockedThemes.includes(theme.id);
              const isEquipped = activeThemeId === theme.id;
              return (
                <Pressable
                  key={theme.id}
                  onPress={() =>
                    setSelectedItem({ kind: 'theme', theme, cost: effectiveCost })
                  }
                  style={({ pressed }) => [
                    styles.listCard,
                    isEquipped && styles.equippedBorder,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.previewBox}>
                    <ThemeMultiGamePreview theme={theme} />
                  </View>
                  <View style={styles.flexCol}>
                    <Text style={styles.cardTitle}>{theme.name}</Text>
                    <Text style={styles.cardSub}>{theme.desc}</Text>
                  </View>
                  <View
                    style={[
                      styles.starPillBtn,
                      isEquipped && styles.equippedPill,
                      isUnlocked && !isEquipped && styles.equipPill,
                    ]}
                  >
                    <Text
                      style={[
                        styles.starPillText,
                        isEquipped && { color: '#FFFFFF' },
                        isUnlocked && !isEquipped && { color: _themeColors.textPrimary },
                      ]}
                    >
                      {isEquipped ? 'EQUIPPED' : isUnlocked ? 'EQUIP' : `★ ${effectiveCost.toLocaleString()}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        )}

        {/* Spark Person Skins Detail */}
        {category === 'sparkpersons' && (
          <>
            <Text style={styles.sectionTitle}>SPARK PERSON HERO SKINS</Text>
            <Text style={styles.sectionSub}>
              Tap any skin to preview &amp; equip across Stage Maps, Spark Finder &amp; Spark Focus!
            </Text>
            <View style={styles.gridTwo}>
              {MATCHSTICK_THEMES.map((theme) => {
                const cosmeticId = `sparkskin_${theme.id}`;
                const remote = remoteMap.get(cosmeticId);
                if (remote && remote.enabled === false) return null;
                const effectiveCost =
                  theme.id === 'classic'
                    ? 0
                    : remote
                      ? remote.starCost
                      : SPARK_PERSON_SKIN_STAR_COST;
                const isUnlocked =
                  theme.id === 'classic' || unlockedCosmetics.includes(cosmeticId);
                const isEquipped = (equippedCosmetics.sparkperson ?? 'classic') === theme.id;
                const isDark = _themeColors.background === '#0E0821';
                const accent = theme.tipHighlight || theme.tip || '#F59E0B';
                return (
                  <Pressable
                    key={theme.id}
                    onPress={() =>
                      setSelectedItem({ kind: 'sparkSkin', theme, cost: effectiveCost })
                    }
                    style={({ pressed }) => [
                      styles.gridCard,
                      {
                        borderColor: isEquipped ? '#10B981' : accent,
                        shadowColor: isEquipped ? '#10B981' : accent,
                        overflow: 'hidden',
                      },
                      isEquipped && styles.equippedBorder,
                      pressed && styles.pressed,
                    ]}
                  >
                    <CardSparkParticles color={accent} isDark={isDark} />
                    <View
                      style={{
                        width: 82,
                        height: 82,
                        borderRadius: 41,
                        backgroundColor: isDark ? `${accent}26` : `${accent}18`,
                        borderWidth: 2,
                        borderColor: `${accent}66`,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 4,
                      }}
                    >
                      <ThemedSparkPersonSvg size={64} theme={theme} />
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {theme.id === 'classic' ? 'Classic Flame' : theme.name}
                    </Text>
                    <Text style={styles.cardSubCenter} numberOfLines={1}>
                      {isEquipped ? 'Active Hero' : isUnlocked ? 'Unlocked' : 'Hero Skin'}
                    </Text>
                    <View
                      style={[
                        styles.starPillBtn,
                        isEquipped && styles.equippedPill,
                        isUnlocked && !isEquipped && styles.equipPill,
                      ]}
                    >
                      <Text
                        style={[
                          styles.starPillText,
                          isEquipped && { color: '#FFFFFF' },
                          isUnlocked && !isEquipped && { color: _themeColors.textPrimary },
                        ]}
                      >
                        {isEquipped
                          ? 'EQUIPPED'
                          : isUnlocked
                            ? 'EQUIP'
                            : `★ ${effectiveCost.toLocaleString()}`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Hints Detail */}
        {category === 'hints' && (
          <>
            <Text style={styles.sectionTitle}>QUICK HINT PACKS</Text>
            {STAR_HINT_PACKS.map((basePack) => {
              const remote = remoteMap.get(basePack.id);
              if (remote && remote.enabled === false) return null;
              const pack = remote ? { ...basePack, cost: remote.starCost, title: remote.title || basePack.title } : basePack;
              const isDark = _themeColors.background === '#0E0821';
              return (
              <Pressable
                key={pack.id}
                onPress={() => setSelectedItem({ kind: 'starHint', pack })}
                style={({ pressed }) => [styles.listCard, { borderColor: '#F59E0B' }, pressed && styles.pressed]}
              >
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: isDark ? '#3B230A' : '#FEF3C7',
                      borderWidth: 1.5,
                      borderColor: '#F59E0B',
                    },
                  ]}
                >
                  <Ionicons name="bulb" size={24} color={isDark ? '#FACC15' : '#D97706'} />
                </View>
                <View style={styles.flexCol}>
                  <Text style={styles.cardTitle}>{pack.title}</Text>
                  <Text style={styles.cardSub}>Usable across all 6 puzzle games</Text>
                </View>
                <View style={styles.starPillBtn}>
                  <Text style={styles.starPillText}>★ {pack.cost.toLocaleString()}</Text>
                </View>
              </Pressable>
              );
            })}

            <Text style={[styles.sectionTitle, { marginTop: 10 }]}>MEGA HINT PACKS</Text>
            {IAP_HINT_PACKS.map((pack) => {
              const cost = getProductStarCost(pack.sku);
              const isDark = _themeColors.background === '#0E0821';
              return (
                <Pressable
                  key={pack.sku}
                  onPress={() =>
                    setSelectedItem({
                      kind: 'product',
                      product: pack,
                      cost,
                      icon: 'bulb',
                      accent: '#F59E0B',
                      iconBg: isDark ? '#3B230A' : '#FEF3C7',
                    })
                  }
                  style={({ pressed }) => [styles.listCard, { borderColor: '#F59E0B' }, pressed && styles.pressed]}
                >
                  <View
                    style={[
                      styles.iconBox,
                      {
                        backgroundColor: isDark ? '#3B230A' : '#FEF3C7',
                        borderWidth: 1.5,
                        borderColor: '#F59E0B',
                      },
                    ]}
                  >
                    <Ionicons name="bulb" size={24} color={isDark ? '#FACC15' : '#D97706'} />
                  </View>
                  <View style={styles.flexCol}>
                    <Text style={styles.cardTitle}>{pack.title}</Text>
                    <Text style={styles.cardSub}>{pack.subtitle}</Text>
                  </View>
                  <View style={styles.starPillBtn}>
                    <Text style={styles.starPillText}>★ {cost.toLocaleString()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        )}

        {/* Individual Game Shop Detail */}
        {gameDef && (
          <>
            <Text style={styles.sectionTitle}>{gameDef.game.toUpperCase()} PRO BOOST</Text>
            {(() => {
              const isOwned = unlockedGameUpgrades.includes(gameDef.mode);
              const cost = getProductStarCost(gameDef.product.sku);
              return (
                <Pressable
                  disabled={isOwned}
                  onPress={() =>
                    setSelectedItem({
                      kind: 'product',
                      product: gameDef.product,
                      cost,
                      icon: gameDef.icon,
                      accent: gameDef.accent,
                      iconBg: gameDef.iconBg,
                    })
                  }
                  style={({ pressed }) => [
                    styles.listCard,
                    isOwned && styles.equippedBorder,
                    pressed && !isOwned && styles.pressed,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: gameDef.iconBg }]}>
                    <Ionicons name={gameDef.icon} size={22} color={gameDef.accent} />
                  </View>
                  <View style={styles.flexCol}>
                    <Text style={styles.cardTitle}>{gameDef.product.title}</Text>
                    <Text style={styles.cardSub}>{gameDef.product.subtitle}</Text>
                  </View>
                  <View style={[styles.starPillBtn, isOwned && styles.equippedPill]}>
                    <Text style={[styles.starPillText, isOwned && { color: '#FFFFFF' }]}>
                      {isOwned ? 'ACTIVE' : `★ ${cost.toLocaleString()}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })()}

            <Text style={[styles.sectionTitle, { marginTop: 10 }]}>
              {gameDef.game.toUpperCase()} SKINS &amp; STYLES
            </Text>
            {gameCosmetics.map((baseCosmetic) => {
              const remote = remoteMap.get(baseCosmetic.id);
              if (remote && remote.enabled === false) return null;
              const cosmetic = remote
                ? { ...baseCosmetic, title: remote.title || baseCosmetic.title, desc: remote.desc || baseCosmetic.desc }
                : baseCosmetic;
              const effectiveCost = remote ? remote.starCost : COSMETIC_STAR_COST;
              const isUnlocked = unlockedCosmetics.includes(cosmetic.id);
              const slotKey = `${cosmetic.mode}:${cosmetic.category}`;
              const isEquipped = equippedCosmetics[slotKey] === cosmetic.id;
              return (
                <Pressable
                  key={cosmetic.id}
                  onPress={() =>
                    setSelectedItem({ kind: 'cosmetic', cosmetic, cost: effectiveCost })
                  }
                  style={({ pressed }) => [
                    styles.listCard,
                    isEquipped && styles.equippedBorder,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: cosmetic.iconBg }]}>
                    <Ionicons name={cosmetic.icon} size={22} color={cosmetic.accent} />
                  </View>
                  <View style={styles.flexCol}>
                    <Text style={styles.cardTitle}>{cosmetic.title}</Text>
                    <Text style={styles.cardSub}>{cosmetic.desc}</Text>
                  </View>
                  <View
                    style={[
                      styles.starPillBtn,
                      isEquipped && styles.equippedPill,
                      isUnlocked && !isEquipped && styles.equipPill,
                    ]}
                  >
                    <Text
                      style={[
                        styles.starPillText,
                        isEquipped && { color: '#FFFFFF' },
                        isUnlocked && !isEquipped && { color: _themeColors.textPrimary },
                      ]}
                    >
                      {isEquipped ? 'EQUIPPED' : isUnlocked ? 'EQUIP' : `★ ${effectiveCost.toLocaleString()}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}

            {category === 'matchstick' && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
                  MATCHSTICK COLOR THEMES
                </Text>
                {MATCHSTICK_THEMES.map((theme) => {
                  const remote = remoteMap.get(`theme_${theme.id}`);
                  if (remote && remote.enabled === false) return null;
                  const effectiveCost = remote ? remote.starCost : THEME_STAR_COST;
                  const isUnlocked = unlockedThemes.includes(theme.id);
                  const isEquipped = activeThemeId === theme.id;
                  return (
                    <Pressable
                      key={theme.id}
                      onPress={() =>
                        setSelectedItem({ kind: 'theme', theme, cost: effectiveCost })
                      }
                      style={({ pressed }) => [
                        styles.listCard,
                        isEquipped && styles.equippedBorder,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.previewBox}>
                        <ThemeMultiGamePreview theme={theme} />
                      </View>
                      <View style={styles.flexCol}>
                        <Text style={styles.cardTitle}>{theme.name}</Text>
                        <Text style={styles.cardSub}>{theme.desc}</Text>
                      </View>
                      <View
                        style={[
                          styles.starPillBtn,
                          isEquipped && styles.equippedPill,
                          isUnlocked && !isEquipped && styles.equipPill,
                        ]}
                      >
                        <Text
                          style={[
                            styles.starPillText,
                            isEquipped && { color: '#FFFFFF' },
                            isUnlocked && !isEquipped && { color: _themeColors.textPrimary },
                          ]}
                        >
                          {isEquipped
                            ? 'EQUIPPED'
                            : isUnlocked
                              ? 'EQUIP'
                              : `★ ${effectiveCost.toLocaleString()}`}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Item Detail & Purchase Modal */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          {selectedItem &&
            (() => {
              let title = '';
              let subtitle = '';
              let cost = 0;
              let isUnlocked = false;
              let isEquipped = false;
              let iconName: keyof typeof Ionicons.glyphMap = 'star';
              let iconColor = _themeColors.textPrimary;
              let iconBg = _themeColors.tintYellow;

              if (selectedItem.kind === 'starHint') {
                const isDark = _themeColors.background === '#0E0821';
                title = selectedItem.pack.title;
                subtitle = `Adds +${selectedItem.pack.hints} Hint${selectedItem.pack.hints > 1 ? 's' : ''} usable across all 6 puzzle games.`;
                cost = selectedItem.pack.cost;
                iconName = 'bulb';
                iconColor = isDark ? '#FACC15' : '#D97706';
                iconBg = isDark ? '#3B230A' : '#FEF3C7';
              } else if (selectedItem.kind === 'product') {
                title = selectedItem.product.title;
                subtitle = selectedItem.product.subtitle;
                cost = selectedItem.cost;
                iconName = selectedItem.icon ?? 'sparkles';
                iconColor = selectedItem.accent ?? _themeColors.accentRed;
                iconBg = selectedItem.iconBg ?? _themeColors.tintRed;
              } else if (selectedItem.kind === 'theme') {
                title = selectedItem.theme.name;
                subtitle = `${selectedItem.theme.desc} Changes matchsticks, tiles & board accents across all 8 games.`;
                cost = selectedItem.cost;
                isUnlocked = unlockedThemes.includes(selectedItem.theme.id);
                isEquipped = activeThemeId === selectedItem.theme.id;
                iconName = 'color-palette';
                iconColor = '#FFFFFF';
                iconBg = _themeColors.accentRed;
              } else if (selectedItem.kind === 'sparkSkin') {
                const isDark = _themeColors.background === '#0E0821';
                const accent = selectedItem.theme.tipHighlight || selectedItem.theme.tip || '#F59E0B';
                title =
                  selectedItem.theme.id === 'classic'
                    ? 'Classic Flame Hero'
                    : `${selectedItem.theme.name} Hero`;
                subtitle =
                  'Applies this custom Spark Person style on Stage Maps, Spark Finder & Spark Focus.';
                cost = selectedItem.cost;
                isUnlocked =
                  selectedItem.theme.id === 'classic' ||
                  unlockedCosmetics.includes(`sparkskin_${selectedItem.theme.id}`);
                isEquipped = (equippedCosmetics.sparkperson ?? 'classic') === selectedItem.theme.id;
                iconName = 'flame';
                iconColor = '#FFFFFF';
                iconBg = isDark ? `${accent}26` : `${accent}18`;
              } else if (selectedItem.kind === 'cosmetic') {
                title = selectedItem.cosmetic.title;
                subtitle = selectedItem.cosmetic.desc;
                cost = selectedItem.cost;
                const slotKey = `${selectedItem.cosmetic.mode}:${selectedItem.cosmetic.category}`;
                isUnlocked = unlockedCosmetics.includes(selectedItem.cosmetic.id);
                isEquipped = equippedCosmetics[slotKey] === selectedItem.cosmetic.id;
                iconName = selectedItem.cosmetic.icon;
                iconColor = selectedItem.cosmetic.accent;
                iconBg = selectedItem.cosmetic.iconBg;
              } else if (selectedItem.kind === 'avatar') {
                title = `${selectedItem.avatar.label} Avatar`;
                subtitle = `${selectedItem.avatar.desc}. Displays on your Profile, Settings & League leaderboard.`;
                cost = selectedItem.avatar.starCost;
                isUnlocked = unlockedCosmetics.includes(`avatar_${selectedItem.avatar.id}`);
                isEquipped = user?.avatarId === selectedItem.avatar.id;
                iconName = selectedItem.avatar.icon;
                iconColor = '#FFFFFF';
                iconBg = selectedItem.avatar.bg;
              }

              const canAfford = coins >= cost;
              const actionLabel = isEquipped
                ? 'UNEQUIP (USE DEFAULT)'
                : isUnlocked
                  ? 'EQUIP NOW'
                  : `UNLOCK FOR ★ ${cost.toLocaleString()}`;

              return (
                <View style={styles.modalCard}>
                  <View style={styles.modalHeader}>
                    <View
                      style={[
                        styles.modalIconCircle,
                        { backgroundColor: iconBg },
                        selectedItem.kind === 'sparkSkin' && {
                          width: 80,
                          height: 80,
                          borderRadius: 40,
                          borderWidth: 2,
                          borderColor: selectedItem.theme.tipHighlight || selectedItem.theme.tip || '#F59E0B',
                        },
                      ]}
                    >
                      {selectedItem.kind === 'sparkSkin' ? (
                        <ThemedSparkPersonSvg size={60} theme={selectedItem.theme} />
                      ) : (
                        <Ionicons name={iconName} size={28} color={iconColor} />
                      )}
                    </View>
                    <Pressable onPress={() => setSelectedItem(null)} hitSlop={10}>
                      <Ionicons name="close" size={22} color={_themeColors.textSecondary} />
                    </Pressable>
                  </View>

                  <Text style={styles.modalTitle}>{title}</Text>
                  <Text style={styles.modalSub}>{subtitle}</Text>

                  <View style={styles.modalBalanceRow}>
                    <Text style={styles.modalBalanceLabel}>Your Stars:</Text>
                    <View style={styles.modalStarPill}>
                      <Ionicons name="star" size={14} color="#8A5600" />
                      <Text style={styles.modalStarText}>{coins.toLocaleString()}</Text>
                    </View>
                  </View>

                  {!isUnlocked && !canAfford && (
                    <Text style={styles.modalWarnText}>
                      You need {(cost - coins).toLocaleString()} more stars to unlock this item.
                    </Text>
                  )}

                  <Pressable
                    disabled={!isUnlocked && !canAfford}
                    onPress={handleConfirmSelected}
                    style={({ pressed }) => [
                      styles.modalActionBtn,
                      isEquipped && { backgroundColor: _themeColors.textSecondary },
                      !isUnlocked && !canAfford && { opacity: 0.45 },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.modalActionText}>{actionLabel}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setSelectedItem(null)}
                    style={({ pressed }) => [styles.modalCancelBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.modalCancelText}>CANCEL</Text>
                  </Pressable>
                </View>
              );
            })()}
        </View>
      </Modal>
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
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
      gap: 8,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: 16,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.6,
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
      borderWidth: 1,
      borderColor: '#A5D6A7',
      borderRadius: 12,
      padding: 10,
      alignItems: 'center',
    },
    toastText: { fontSize: 12.5, fontWeight: '800', color: COLORS.textPrimary },
    scrollContent: { paddingVertical: 14, paddingBottom: 36, gap: 10 },
    sectionTitle: {
      fontSize: 11,
      fontWeight: '900',
      color: COLORS.textSecondary,
      letterSpacing: 1,
    },
    sectionSub: {
      fontSize: 12.5,
      fontWeight: '600',
      color: COLORS.textSecondary,
      lineHeight: 18,
    },
    topActionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    bundleBtn: {
      backgroundColor: COLORS.accentRed,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
    },
    bundleBtnText: { fontSize: 11, fontWeight: '900', color: COLORS.white },
    gridTwo: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
    },
    gridCard: {
      width: '48.2%',
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 5,
      borderColor: '#8B5CF6',
      padding: 14,
      alignItems: 'center',
      gap: 6,
    },
    avatarCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: '#FBBF24',
      marginBottom: 2,
    },
    listCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 20,
      borderWidth: 2,
      borderBottomWidth: 5,
      borderColor: '#3B82F6',
      padding: 12,
      gap: 10,
    },
    equippedBorder: { borderColor: '#10B981', borderWidth: 2.5 },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewBox: {
      width: 54,
      height: 38,
      borderRadius: 10,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flexCol: { flex: 1, gap: 2 },
    cardTitle: { fontSize: 14, fontWeight: '900', color: COLORS.textPrimary },
    cardSub: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary },
    cardSubCenter: {
      fontSize: 11,
      fontWeight: '600',
      color: COLORS.textSecondary,
      textAlign: 'center',
    },
    starPillBtn: {
      backgroundColor: '#FACC15',
      borderWidth: 1.5,
      borderBottomWidth: 3,
      borderColor: '#CA8A04',
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    equipPill: {
      backgroundColor: COLORS.cardBackground,
      borderColor: COLORS.unlockedBorder,
    },
    equippedPill: {
      backgroundColor: '#2E7D32',
      borderColor: '#1B5E20',
    },
    starPillText: { fontSize: 11.5, fontWeight: '900', color: '#1E103C' },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.58)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 24,
      borderWidth: 2.5,
      borderBottomWidth: 6,
      borderColor: '#F59E0B',
      padding: 20,
      gap: 10,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    modalIconCircle: {
      width: 54,
      height: 54,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalTitle: { fontSize: 19, fontWeight: '900', color: COLORS.textPrimary, marginTop: 2 },
    modalSub: {
      fontSize: 13,
      fontWeight: '600',
      color: COLORS.textSecondary,
      lineHeight: 19,
    },
    modalBalanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: COLORS.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginTop: 4,
    },
    modalBalanceLabel: { fontSize: 12.5, fontWeight: '800', color: COLORS.textSecondary },
    modalStarPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: COLORS.tintYellow,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    modalStarText: { fontSize: 13, fontWeight: '900', color: '#8A5600' },
    modalWarnText: {
      fontSize: 12,
      fontWeight: '700',
      color: COLORS.accentRed,
      textAlign: 'center',
    },
    modalActionBtn: {
      backgroundColor: COLORS.accentRed,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
      marginTop: 4,
    },
    modalActionText: {
      fontSize: 13.5,
      fontWeight: '900',
      color: COLORS.white,
      letterSpacing: 0.7,
    },
    modalCancelBtn: { paddingVertical: 9, alignItems: 'center' },
    modalCancelText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: COLORS.textSecondary,
      letterSpacing: 0.6,
    },
    pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  });
