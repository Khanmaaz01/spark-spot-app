import React, { useEffect, useState, useMemo } from 'react';
import { BackHandler, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useGame } from '../context/GameContext';
import { MAX_ATTEMPTS, ThemeColors } from '../theme';
import { MatchstickThemeId } from '../utils/playBilling';
import { playSoundEffect } from '../utils/soundEffects';
import { AnimatedBackground } from './AnimatedBackground';
import { CardSparkParticles } from './CardSparkParticles';
import { RewardedAdModal, useAdConfig } from './AdManager';
import { ThemedSparkPersonSvg } from './ThemedSparkPersonSvg';

interface TimerBadgeProps {
  secondsLeft: number;
}

export const TimerBadge: React.FC<TimerBadgeProps> = ({ secondsLeft }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const isUrgent = secondsLeft <= 10;
  return (
    <View style={[styles.badge, isUrgent && styles.badgeUrgent]}>
      <Ionicons
        name="time-outline"
        size={14}
        color={isUrgent ? _themeColors.white : _themeColors.textPrimary}
      />
      <Text style={[styles.badgeText, isUrgent && { color: _themeColors.white }]}>
        {secondsLeft}s
      </Text>
    </View>
  );
};

export interface StatPillItem {
  label: string;
  value: string;
  tone?: 'default' | 'gold' | 'urgent' | 'success';
}

export const GameStatsBar: React.FC<{ items: StatPillItem[] }> = ({ items }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const visibleItems = items.filter((it) => it.label !== 'STARS').slice(0, 3);
  return (
    <View style={styles.statsBar}>
      {visibleItems.map((item) => {
        const isGold = item.tone === 'gold';
        const isUrgent = item.tone === 'urgent';
        const isSuccess = item.tone === 'success';
        return (
          <View
            key={item.label}
            style={[
              styles.statPill,
              isGold && styles.statPillGold,
              isUrgent && styles.statPillUrgent,
              isSuccess && styles.statPillSuccess,
            ]}
          >
            <Text
              style={[
                styles.statPillLabel,
                isUrgent && { color: _themeColors.white },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {item.label}
            </Text>
            <Text
              style={[
                styles.statPillValue,
                isGold && { color: '#8A5600' },
                isUrgent && { color: _themeColors.white },
                isSuccess && { color: '#1B5E20' },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {item.value}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

interface StageStartModalProps {
  visible: boolean;
  modeName: string;
  level: number;
  stageId: number;
  timeSeconds?: number;
  difficultyLabel?: string;
  roundsLabel?: string;
  movesLabel: string;
  rewardCoins: number;
  steps?: string[];
  onStart: () => void;
  onBack: () => void;
}

const MODE_ACCENTS: Record<string, string> = {
  'Spark Match': '#EF4444',
  Matchstick: '#EF4444',
  'Spark Focus': '#8B5CF6',
  'Spark Finder': '#F59E0B',
  'Spark Spotter': '#10B981',
  'Spark Pattern': '#EC4899',
  'Spark Reflex': '#0EA5E9',
};

export const StageGameArtwork: React.FC<{ modeName: string; accent: string; size?: number }> = ({
  modeName,
  accent,
  size = 68,
}) => {
  const key = modeName.trim().toUpperCase();
  if (key === 'SPARK FOCUS') {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Circle cx={40} cy={40} r={30} fill={`${accent}26`} stroke={accent} strokeWidth={2.5} strokeDasharray="7 5" />
        <Circle cx={40} cy={40} r={18} fill={`${accent}44`} stroke="#DDD6FE" strokeWidth={2} />
        <Circle cx={40} cy={40} r={7} fill="#FACC15" />
      </Svg>
    );
  }
  if (key === 'SPARK FINDER') {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Rect x={14} y={24} width={52} height={38} rx={10} fill="#92400E" stroke="#F59E0B" strokeWidth={2.5} />
        <Rect x={19} y={16} width={42} height={18} rx={7} fill="#F59E0B" />
        <Path d="M40 28 C46 35 47 43 40 48 C33 43 34 35 40 28 Z" fill="#FEF08A" />
      </Svg>
    );
  }
  if (key === 'SPARK SPOTTER') {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Rect x={12} y={12} width={25} height={25} rx={7} fill="#065F46" stroke="#34D399" strokeWidth={2} />
        <Rect x={43} y={12} width={25} height={25} rx={7} fill="#065F46" stroke="#34D399" strokeWidth={2} />
        <Rect x={12} y={43} width={25} height={25} rx={7} fill="#065F46" stroke="#34D399" strokeWidth={2} />
        <G rotation={24} origin="55.5, 55.5">
          <Rect x={43} y={43} width={25} height={25} rx={7} fill="#10B981" stroke="#FACC15" strokeWidth={2.5} />
        </G>
      </Svg>
    );
  }
  if (key === 'SPARK PATTERN') {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Rect x={12} y={12} width={25} height={25} rx={7} fill="#EC4899" stroke="#FBCFE8" strokeWidth={2} />
        <Rect x={43} y={12} width={25} height={25} rx={7} fill="#831843" stroke="#F472B6" strokeWidth={1.8} />
        <Rect x={12} y={43} width={25} height={25} rx={7} fill="#831843" stroke="#F472B6" strokeWidth={1.8} />
        <Rect x={43} y={43} width={25} height={25} rx={7} fill="#FACC15" stroke="#FEF08A" strokeWidth={2} />
      </Svg>
    );
  }
  if (key === 'SPARK REFLEX') {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Circle cx={40} cy={40} r={30} fill="#0EA5E928" stroke="#38BDF8" strokeWidth={2.5} />
        <Path d="M44 14 L24 44 H39 L35 66 L56 36 H41 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth={1.8} />
      </Svg>
    );
  }
  // Spark Match (default)
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Line x1={18} y1={56} x2={42} y2={42} stroke="#F59E0B" strokeWidth={7} strokeLinecap="round" />
      <Line x1={42} y1={42} x2={60} y2={20} stroke="#F59E0B" strokeWidth={7} strokeLinecap="round" />
      <Circle cx={18} cy={56} r={9} fill="#EF4444" stroke="#FCA5A5" strokeWidth={2} />
      <Rect x={52} y={17} width={16} height={18} rx={4} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.8} />
      <Rect x={62} y={18} width={4} height={16} rx={1.5} fill="#E2E8F0" />
      <Path d="M60 6 C63.5 10.5 64.5 14 60 16.5 C55.5 14 56.5 10.5 60 6 Z" fill="#FACC15" />
    </Svg>
  );
};

const MODE_SUBTITLES: Record<string, string> = {
  'Spark Match': 'Rotate & ignite the chain!',
  Matchstick: 'Rotate & ignite the chain!',
  'Spark Focus': 'Keep your eyes locked!',
  'Spark Finder': 'Track the hidden flame!',
  'Spark Spotter': 'Spot the odd Spark!',
  'Spark Pattern': 'Remember the sequence!',
  'Spark Reflex': 'Catch Sparks, dodge water!',
};

export const StageStartModal: React.FC<StageStartModalProps> = ({
  visible,
  modeName,
  level,
  stageId,
  roundsLabel = '4 Rounds',
  movesLabel,
  rewardCoins,
  onStart,
  onBack,
}) => {
  const { colors: _themeColors, darkModeEnabled, equippedCosmetics } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width } = useWindowDimensions();

  const heroFloatY = useSharedValue(0);
  const artScale = useSharedValue(1);
  const artTilt = useSharedValue(-4);
  const cardEnter = useSharedValue(0.92);

  useEffect(() => {
    if (!visible) return;
    cardEnter.value = 0.92;
    cardEnter.value = withSpring(1, { damping: 12, stiffness: 170 });
    heroFloatY.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1050, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    artScale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    artTilt.value = withRepeat(
      withSequence(
        withTiming(4, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        withTiming(-4, { duration: 1300, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [visible, heroFloatY, artScale, artTilt, cardEnter]);

  const heroFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: heroFloatY.value }],
  }));
  const artAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: artScale.value }, { rotate: `${artTilt.value}deg` }],
  }));
  const cardEnterStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardEnter.value }],
  }));

  if (!visible) return null;
  const isCompact = width < 360;
  const modeAccent = MODE_ACCENTS[modeName] ?? '#7C3AED';
  const modeSubtitle = MODE_SUBTITLES[modeName] ?? `${modeName} Challenge`;
  const equippedThemeId = (equippedCosmetics.sparkperson ?? 'classic') as MatchstickThemeId;
  const isDark = darkModeEnabled || _themeColors.background === '#0E0821';

  return (
    <Modal visible animationType="fade" onRequestClose={onBack}>
      <SafeAreaView style={styles.fullScreenRoot} edges={['top', 'bottom']}>
        <AnimatedBackground />
        <View style={styles.fullTopBar}>
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [styles.fullBackBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
          </Pressable>
          <View style={[styles.modeBadge, { backgroundColor: `${modeAccent}24`, borderColor: modeAccent }]}>
            <Text style={[styles.modeTag, { color: isDark ? '#FFFFFF' : modeAccent }]}>
              {modeName.toUpperCase()}
            </Text>
          </View>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.fullScrollContent,
            { justifyContent: 'center', flexGrow: 1 },
            isCompact && { paddingHorizontal: 16 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* 3D Hero Card showing Animated Equipped Spark Person + Active Game Artwork */}
          <Animated.View
            style={[
              styles.startHeroCard,
              {
                borderColor: modeAccent,
                shadowColor: modeAccent,
                backgroundColor: isDark ? '#1B1040' : '#FFFFFF',
              },
              cardEnterStyle,
            ]}
          >
            <CardSparkParticles color={modeAccent} isDark={isDark} />
            <View style={styles.startHeroVisualRow}>
              <Animated.View
                style={[
                  styles.startAvatarRing,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F5F3FF',
                    borderColor: modeAccent,
                  },
                  heroFloatStyle,
                ]}
              >
                <ThemedSparkPersonSvg size={72} themeId={equippedThemeId} />
              </Animated.View>
              <Ionicons name="flash" size={20} color="#FACC15" />
              <Animated.View
                style={[
                  styles.startAvatarRing,
                  {
                    backgroundColor: isDark ? `${modeAccent}24` : `${modeAccent}14`,
                    borderColor: modeAccent,
                  },
                  artAnimStyle,
                ]}
              >
                <StageGameArtwork modeName={modeName} accent={modeAccent} />
              </Animated.View>
            </View>

            <Text style={[styles.fullStartTitle, { color: _themeColors.textPrimary }, isCompact && { fontSize: 22 }]}>
              LEVEL {level} • STAGE {stageId}
            </Text>
            <Text style={[styles.fullStartSub, { color: isDark ? '#D8B4FE' : '#6D28D9', marginBottom: 0 }]}>
              {modeSubtitle}
            </Text>
          </Animated.View>

          {/* Clean 3-Card Stage Summary */}
          <View style={styles.briefGrid}>
            <View
              style={[
                styles.briefItem,
                {
                  borderColor: '#A855F7',
                  backgroundColor: isDark ? '#211047' : '#FFFFFF',
                  overflow: 'hidden',
                },
              ]}
            >
              <CardSparkParticles color="#A855F7" isDark={isDark} />
              <Ionicons name="layers" size={isCompact ? 19 : 22} color={isDark ? '#C084FC' : '#7C3AED'} />
              <Text
                style={[styles.briefVal, { color: isDark ? '#FFFFFF' : '#1E103C' }, isCompact && { fontSize: 13 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {roundsLabel}
              </Text>
              <Text style={[styles.briefLbl, { color: isDark ? '#D8B4FE' : '#6D28D9' }]}>
                ROUNDS
              </Text>
            </View>

            <View
              style={[
                styles.briefItem,
                {
                  borderColor: '#38BDF8',
                  backgroundColor: isDark ? '#0B2240' : '#FFFFFF',
                  overflow: 'hidden',
                },
              ]}
            >
              <CardSparkParticles color="#38BDF8" isDark={isDark} />
              <Ionicons name="trophy" size={isCompact ? 19 : 22} color="#38BDF8" />
              <Text
                style={[styles.briefVal, { color: isDark ? '#FFFFFF' : '#1E103C' }, isCompact && { fontSize: 13 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {movesLabel}
              </Text>
              <Text style={[styles.briefLbl, { color: isDark ? '#BAE6FD' : '#0284C7' }]}>
                TARGET
              </Text>
            </View>

            <View
              style={[
                styles.briefItem,
                {
                  borderColor: '#FACC15',
                  backgroundColor: isDark ? '#2D1D0B' : '#FFFFFF',
                  overflow: 'hidden',
                },
              ]}
            >
              <CardSparkParticles color="#FACC15" isDark={isDark} />
              <Ionicons name="star" size={isCompact ? 19 : 22} color="#FACC15" />
              <Text
                style={[styles.briefVal, { color: isDark ? '#FDE047' : '#B45309' }, isCompact && { fontSize: 13 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                +{rewardCoins}
              </Text>
              <Text style={[styles.briefLbl, { color: isDark ? '#FDE047' : '#D97706' }]}>
                STARS
              </Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.fullBottomActions}>
          <Pressable
            onPress={onStart}
            style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && styles.pressed]}
          >
            <Ionicons name="play-circle" size={21} color="#1E103C" />
            <Text style={[styles.btnText, { color: '#1E103C', fontSize: 15 }]} numberOfLines={1} adjustsFontSizeToFit>
              PLAY STAGE {stageId}!
            </Text>
          </Pressable>

          <Pressable onPress={onBack} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
            <Text style={styles.btnText} numberOfLines={1} adjustsFontSizeToFit>
              BACK TO STAGES
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

export type FailResourceType = 'hearts' | 'tries' | 'moves' | 'time';

interface ChallengeFailedModalProps {
  visible: boolean;
  reason: string;
  resourceType?: FailResourceType;
  resourceLeft?: number;
  maxResource?: number;
  heartsLeft?: number;
  adRewardLabel?: string;
  onRetry: () => void;
  onWatchAdHeart?: () => void;
  onExit: () => void;
}

export const ChallengeFailedModal: React.FC<ChallengeFailedModalProps> = ({
  visible,
  reason,
  resourceType,
  resourceLeft,
  maxResource,
  heartsLeft = 0,
  adRewardLabel,
  onRetry,
  onWatchAdHeart,
  onExit,
}) => {
  const { colors: _themeColors, grantReward, soundEnabled, hapticsEnabled } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width } = useWindowDimensions();
  const [adVisible, setAdVisible] = useState(false);
  const { rewardedEnabled } = useAdConfig();

  const failShakeX = useSharedValue(0);
  const failPulse = useSharedValue(1);
  const failCardScale = useSharedValue(0.86);
  const failCardOpacity = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    playSoundEffect('error', soundEnabled);
    if (hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
    failCardOpacity.value = 0;
    failCardScale.value = 0.86;
    failShakeX.value = 0;

    failCardOpacity.value = withTiming(1, { duration: 240 });
    failCardScale.value = withSpring(1, { damping: 12, stiffness: 160 });
    failShakeX.value = withSequence(
      withTiming(-12, { duration: 65 }),
      withTiming(12, { duration: 65 }),
      withTiming(-9, { duration: 65 }),
      withTiming(9, { duration: 65 }),
      withTiming(-5, { duration: 55 }),
      withTiming(0, { duration: 55 })
    );
    failPulse.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [visible, soundEnabled, hapticsEnabled, failCardOpacity, failCardScale, failShakeX, failPulse]);

  const failHeroAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: failShakeX.value }, { scale: failPulse.value }],
  }));

  const failCardAnimStyle = useAnimatedStyle(() => ({
    opacity: failCardOpacity.value,
    transform: [{ scale: failCardScale.value }],
  }));

  if (!visible) return null;
  const isCompact = width < 360;

  const isTimeUp = reason.toUpperCase().includes('TIME');
  const effectiveType: FailResourceType = isTimeUp ? 'time' : (resourceType ?? 'tries');

  const maxCount = maxResource ?? (effectiveType === 'hearts' ? MAX_ATTEMPTS : 3);
  const leftCount = resourceLeft ?? (effectiveType === 'hearts' ? heartsLeft : 0);

  const heroIcon: keyof typeof Ionicons.glyphMap =
    effectiveType === 'time'
      ? 'time'
      : effectiveType === 'hearts'
        ? 'heart-dislike'
        : effectiveType === 'moves'
          ? 'footsteps'
          : 'alert-circle';

  const statusTitle =
    effectiveType === 'time'
      ? 'TIME STATUS'
      : effectiveType === 'hearts'
        ? 'HEARTS STATUS'
        : effectiveType === 'moves'
          ? 'MOVES STATUS'
          : 'TRIES STATUS';

  const defaultAdLabel =
    effectiveType === 'time'
      ? 'WATCH AD FOR +15s TIME'
      : effectiveType === 'hearts'
        ? 'WATCH AD FOR +1 HEART'
        : effectiveType === 'moves'
          ? 'WATCH AD FOR +3 MOVES'
          : 'WATCH AD FOR +1 TRY';

  const finalAdLabel = adRewardLabel ?? defaultAdLabel;

  const statusDesc =
    effectiveType === 'time'
      ? 'Watch a quick rewarded ad to continue playing!'
      : effectiveType === 'hearts'
        ? 'Watch a quick rewarded ad to restore +1 Heart and keep playing!'
        : effectiveType === 'moves'
          ? 'Watch a quick rewarded ad to get extra moves and continue!'
          : 'Watch a quick rewarded ad to restore +1 Try and continue!';

  const adBtnIcon: keyof typeof Ionicons.glyphMap =
    effectiveType === 'time'
      ? 'time'
      : effectiveType === 'hearts'
        ? 'heart'
        : effectiveType === 'moves'
          ? 'footsteps'
          : 'shield-checkmark';

  const handleAdEarned = () => {
    setAdVisible(false);
    grantReward(0, 1); // Also grant +1 bonus hint as ad thank-you
    if (onWatchAdHeart) {
      onWatchAdHeart();
    } else {
      onRetry();
    }
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onRetry}>
      <SafeAreaView style={styles.fullScreenRoot} edges={['top', 'bottom']}>
        <AnimatedBackground />
        <View style={styles.fullTopBar}>
          <Pressable
            onPress={onExit}
            style={({ pressed }) => [styles.fullBackBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
          </Pressable>
          <View style={styles.modeBadge}>
            <Text style={styles.modeTag}>STAGE FAILED</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.fullScrollContent, isCompact && { paddingHorizontal: 16 }]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.failHeroCircle, failHeroAnimStyle]}>
            <Ionicons name={heroIcon} size={46} color="#FFFFFF" />
          </Animated.View>

          <Animated.View style={[{ width: '100%', alignItems: 'center' }, failCardAnimStyle]}>
            <Text style={[styles.failTitle, isCompact && { fontSize: 24 }]}>{reason}</Text>
            <Text style={styles.failSub}>
              Almost had it! Try again for free or watch a short ad to keep playing!
            </Text>

            {/* Context-aware Status Card */}
            <View style={[styles.heartsCard, { borderColor: '#EF4444', borderWidth: 2, borderBottomWidth: 5 }]}>
              <Text style={styles.heartsCardTitle}>{statusTitle}</Text>

            {effectiveType === 'time' ? (
              <View style={styles.timeStatusPill}>
                <Ionicons name="hourglass-outline" size={24} color={_themeColors.accentRed} />
                <Text style={styles.timeStatusText}>0s LEFT</Text>
              </View>
            ) : effectiveType === 'moves' ? (
              <View style={styles.timeStatusPill}>
                <Ionicons name="footsteps" size={22} color={_themeColors.accentRed} />
                <Text style={styles.timeStatusText}>
                  {leftCount} / {maxCount} MOVES
                </Text>
              </View>
            ) : (
              <View style={[styles.heartsRow, maxCount >= 5 && { gap: 8 }]}>
                {Array.from({ length: maxCount }).map((_, idx) => {
                  const active = idx < leftCount;
                  const iconName: keyof typeof Ionicons.glyphMap =
                    effectiveType === 'hearts'
                      ? active
                        ? 'heart'
                        : 'heart-outline'
                      : active
                        ? 'shield-checkmark'
                        : 'shield-outline';
                  const pillSize = maxCount >= 5 || isCompact ? 40 : 48;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.heartPill,
                        { width: pillSize, height: pillSize, borderRadius: maxCount >= 5 || isCompact ? 11 : 14 },
                        !active && styles.heartPillEmpty,
                      ]}
                    >
                      <Ionicons
                        name={iconName}
                        size={maxCount >= 5 || isCompact ? 22 : 26}
                        color={active ? _themeColors.accentRed : '#E05246'}
                      />
                    </View>
                  );
                })}
              </View>
            )}

            <Text style={styles.heartsCardDesc}>{statusDesc}</Text>
            </View>
          </Animated.View>
        </ScrollView>

        <View style={styles.fullBottomActions}>
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && styles.pressed]}
          >
            <Ionicons name="refresh" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.btnText} numberOfLines={1} adjustsFontSizeToFit>
              RETRY FOR FREE
            </Text>
          </Pressable>

          {rewardedEnabled && (
            <Pressable
              onPress={() => setAdVisible(true)}
              style={({ pressed }) => [styles.btn, styles.btnAdHeart, pressed && styles.pressed]}
            >
              <Ionicons name="play-circle" size={19} color={_themeColors.white} />
              <Text
                style={[styles.btnText, { color: _themeColors.white, flexShrink: 1 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {finalAdLabel}
              </Text>
              <Ionicons name={adBtnIcon} size={16} color="#FFD166" />
            </Pressable>
          )}

          <Pressable
            onPress={onExit}
            style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
          >
            <Text style={styles.btnText} numberOfLines={1} adjustsFontSizeToFit>
              BACK TO STAGES
            </Text>
          </Pressable>
        </View>

        <RewardedAdModal
          visible={adVisible}
          onRewardEarned={handleAdEarned}
          onCancel={() => setAdVisible(false)}
        />
      </SafeAreaView>
    </Modal>
  );
};

/**
 * Disables Android hardware back button & iOS/Android swipe-back gesture while a stage is active.
 * Players can only leave via the header back arrow (with confirmation).
 */
export function usePreventSystemBack(active: boolean): void {
  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !active });
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      sub.remove();
    };
  }, [active, navigation]);
}

interface ExitConfirmModalProps {
  visible: boolean;
  onStay: () => void;
  onLeave: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  visible,
  onStay,
  onLeave,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onStay}>
      <View style={styles.exitBackdrop}>
        <View style={styles.exitCard}>
          <View style={styles.exitIconCircle}>
            <Ionicons name="help" size={36} color="#FFFFFF" />
          </View>
          <View style={styles.exitTagPill}>
            <Text style={styles.exitTagText}>PAUSE GAME</Text>
          </View>
          <Text style={styles.exitTitle}>LEAVE STAGE?</Text>
          <Text style={styles.exitSub}>
            Wait! If you go back now, your current round progress will be lost.
          </Text>
          <Pressable
            onPress={onStay}
            style={({ pressed }) => [styles.btn, styles.btnStartGreen, pressed && styles.pressed]}
          >
            <Ionicons name="play" size={18} color="#FFFFFF" />
            <Text style={[styles.btnText, { color: '#FFFFFF' }]}>STAY &amp; PLAY</Text>
          </Pressable>
          <Pressable
            onPress={onLeave}
            style={({ pressed }) => [styles.btn, styles.exitLeaveBtn, pressed && styles.pressed]}
          >
            <Ionicons name="exit-outline" size={17} color="#EF4444" />
            <Text style={[styles.btnText, { color: '#EF4444' }]}>YES, LEAVE STAGE</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1,
    borderColor: COLORS.hintYellowDark,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeUrgent: {
    backgroundColor: COLORS.accentRed,
    borderColor: COLORS.accentRed,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 2,
  },
  statPill: {
    flex: 1,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statPillGold: {
    backgroundColor: COLORS.tintYellow,
    borderColor: '#E8B838',
  },
  statPillUrgent: {
    backgroundColor: COLORS.accentRed,
    borderColor: '#9E2A2B',
  },
  statPillSuccess: {
    backgroundColor: COLORS.tintGreen,
    borderColor: '#4CAF50',
  },
  statPillLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.6,
  },
  statPillValue: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  fullScreenRoot: {
    flex: 1,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: COLORS.background,
  },
  fullTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  fullBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 16,
  },
  heroIconWrap: {
    width: 78,
    height: 78,
    borderRadius: 24,
    backgroundColor: COLORS.tintRed,
    borderWidth: 2,
    borderColor: '#F5C2BE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  fullStartTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  fullStartSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
    maxWidth: 320,
    lineHeight: 19,
  },
  fullBottomActions: {
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 18,
    gap: 2,
  },
  failHeroCircle: {
    width: 88,
    height: 88,
    borderRadius: 30,
    backgroundColor: '#EF4444',
    borderWidth: 3,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  failTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1,
    textAlign: 'center',
  },
  failSub: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
    maxWidth: 320,
    lineHeight: 20,
  },
  heartsCard: {
    width: '100%',
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    padding: 18,
    alignItems: 'center',
    gap: 12,
  },
  heartsCardTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textSecondary,
    letterSpacing: 1.2,
  },
  heartsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    width: '100%',
  },
  heartPill: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.tintRed,
    borderWidth: 1.5,
    borderColor: '#F5C2BE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartPillEmpty: {
    backgroundColor: COLORS.tintRed,
    borderColor: '#F5C2BE',
    opacity: 0.88,
  },
  timeStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.tintRed,
    borderWidth: 1.5,
    borderColor: '#F5C2BE',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
  },
  timeStatusText: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.8,
  },
  heartsCardDesc: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  btnAdHeart: {
    backgroundColor: '#2E7D32',
    borderColor: '#1B5E20',
  },
  exitBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 10, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  exitCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 26,
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: '#F59E0B',
    padding: 22,
    alignItems: 'center',
  },
  exitIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 24,
    backgroundColor: '#FF5A36',
    borderWidth: 3,
    borderColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  exitTagPill: {
    backgroundColor: '#FF5A361E',
    borderWidth: 1,
    borderColor: '#FF5A36',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 999,
    marginBottom: 6,
  },
  exitTagText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FF5A36',
    letterSpacing: 1,
  },
  exitTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  exitSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 19,
  },
  exitLeaveBtn: {
    borderColor: '#EF4444',
    borderWidth: 2,
    borderBottomWidth: 4,
    backgroundColor: COLORS.tintRed,
    marginBottom: 0,
  },
  modeBadge: {
    backgroundColor: COLORS.tintRed,
    borderWidth: 1,
    borderColor: '#F5C2BE',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  modeTag: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.4,
  },
  startHeroCard: {
    width: '100%',
    borderRadius: 26,
    borderWidth: 2,
    borderBottomWidth: 6,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 7,
  },
  startHeroVisualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 14,
  },
  startAvatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 6,
    marginBottom: 14,
  },
  briefGrid: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginBottom: 12,
  },
  briefItem: {
    flex: 1,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  briefVal: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  briefLbl: {
    fontSize: 8,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  guideBox: {
    width: '100%',
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 22,
    padding: 15,
    marginBottom: 14,
    gap: 10,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  guideTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.1,
  },
  guideStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  stepNumBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  guideStepText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.tintRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1,
    textAlign: 'center',
  },
  sub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
  },
  btn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: COLORS.unlockedBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  btnPrimary: {
    backgroundColor: COLORS.hintYellow,
    borderColor: COLORS.hintYellowDark,
    borderBottomWidth: 5,
  },
  btnStartGreen: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
    borderBottomWidth: 5,
  },
  btnText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  roundToastWrap: {
    position: 'absolute',
    top: 96,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 60,
  },
  roundToastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#15803D',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 6,
  },
  roundToastText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  audioControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  audioIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioIconBtnOff: {
    opacity: 0.55,
  },
  audioModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  audioModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: COLORS.unlockedBorder,
    padding: 18,
    gap: 12,
  },
  audioModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  audioModalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  audioSettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  audioSettingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  audioSettingLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  audioDoneBtn: {
    backgroundColor: COLORS.accentRed,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  audioDoneText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});

export const GameAudioControls: React.FC = () => {
  const {
    colors: _themeColors,
    soundEnabled,
    musicEnabled,
    hapticsEnabled,
    darkModeEnabled,
    toggleSound,
    toggleMusic,
    toggleHaptics,
    toggleDarkMode,
  } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setModalOpen(true)}
        style={({ pressed }) => [styles.audioIconBtn, pressed && styles.pressed]}
        accessibilityLabel="Sound, music and game settings"
      >
        <Ionicons name="options-outline" size={18} color={_themeColors.textPrimary} />
      </Pressable>

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.audioModalOverlay}>
          <View style={styles.audioModalCard}>
            <View style={styles.audioModalHeader}>
              <Text style={styles.audioModalTitle}>GAME SETTINGS</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={_themeColors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.audioSettingRow}>
              <View style={styles.audioSettingLeft}>
                <Ionicons name="volume-high" size={20} color={_themeColors.accentRed} />
                <Text style={styles.audioSettingLabel}>Sound Effects</Text>
              </View>
              <Switch value={soundEnabled} onValueChange={toggleSound} />
            </View>

            <View style={styles.audioSettingRow}>
              <View style={styles.audioSettingLeft}>
                <Ionicons name="musical-notes" size={20} color={_themeColors.accentRed} />
                <Text style={styles.audioSettingLabel}>Background Music</Text>
              </View>
              <Switch value={musicEnabled} onValueChange={toggleMusic} />
            </View>

            <View style={styles.audioSettingRow}>
              <View style={styles.audioSettingLeft}>
                <Ionicons name="phone-portrait" size={20} color={_themeColors.textPrimary} />
                <Text style={styles.audioSettingLabel}>Haptic Feedback</Text>
              </View>
              <Switch value={hapticsEnabled} onValueChange={toggleHaptics} />
            </View>

            <View style={styles.audioSettingRow}>
              <View style={styles.audioSettingLeft}>
                <Ionicons name="moon" size={20} color={_themeColors.textPrimary} />
                <Text style={styles.audioSettingLabel}>Dark Mode</Text>
              </View>
              <Switch value={darkModeEnabled} onValueChange={toggleDarkMode} />
            </View>

            <Pressable onPress={() => setModalOpen(false)} style={styles.audioDoneBtn}>
              <Text style={styles.audioDoneText}>DONE</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
};

interface RoundCompleteOverlayProps {
  visible: boolean;
  completedRound: number;
  totalRounds: number;
}

export const RoundCompleteOverlay: React.FC<RoundCompleteOverlayProps> = ({
  visible,
  completedRound,
  totalRounds,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  if (!visible) return null;

  const remaining = Math.max(0, totalRounds - completedRound);

  return (
    <View pointerEvents="none" style={styles.roundToastWrap}>
      <Animated.View
        entering={FadeInUp.duration(180)}
        exiting={FadeOutUp.duration(180)}
        style={styles.roundToastPill}
      >
        <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" />
        <Text style={styles.roundToastText}>
          Round {completedRound} Complete • {remaining} more round{remaining === 1 ? '' : 's'} left
        </Text>
      </Animated.View>
    </View>
  );
};

interface TutorialHandSvgProps {
  size?: number;
}

export const TutorialHandSvg: React.FC<TutorialHandSvgProps> = ({ size = 34 }) => {
  const tap = useSharedValue(0);

  useEffect(() => {
    tap.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 360, easing: Easing.inOut(Easing.ease) }),
        withTiming(2, { duration: 300, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [tap]);

  const handStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: tap.value }, { rotate: '-15deg' }],
  }));

  return (
    <Animated.View pointerEvents="none" style={handStyle}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        {/* Tap ripple ring centered on index fingertip */}
        <Circle
          cx="22"
          cy="9"
          r="7"
          fill="rgba(251, 191, 36, 0.38)"
          stroke="#F59E0B"
          strokeWidth="2"
        />
        {/* White-gloved pointer hand pointing upward-left toward center */}
        <Path
          d="M22 7 C23.8 7 25.2 8.4 25.2 10.2 L25.2 21.5 C26.2 20.8 27.6 20.8 28.8 21.4 C29.7 21.9 30.3 22.6 30.6 23.4 C31.6 22.8 33 22.8 34.1 23.4 C35 23.9 35.6 24.7 35.9 25.6 C36.9 25.2 38.1 25.3 39.1 26 C40.2 26.8 40.8 28.1 40.8 29.6 L40.8 35.2 C40.8 40.4 36.6 44 31.2 44 L26.5 44 C22.8 44 19.6 41.9 17.7 38.6 L13.6 31.2 C12.7 29.6 13.3 27.6 14.9 26.7 C16.4 25.9 18.3 26.4 19.2 27.9 L19.2 10.2 C19.2 8.4 20.4 7 22 7 Z"
          fill="#FFFFFF"
          stroke="#1E1B18"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <Path
          d="M25.2 22 L25.2 27 M30.6 23.8 L30.6 28.5 M35.8 25.8 L35.8 30"
          stroke="#1E1B18"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
};

interface FirstStageGuideBannerProps {
  visible: boolean;
  text: string;
  arrowDirection?: 'down' | 'up';
  onSkip?: () => void;
}

export const FirstStageGuideBanner: React.FC<FirstStageGuideBannerProps> = ({
  visible,
  text,
  arrowDirection = 'down',
  onSkip,
}) => {
  const bounce = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    bounce.value = withRepeat(
      withSequence(
        withTiming(4, { duration: 420, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 420, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [visible, bounce]);

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounce.value }],
  }));

  if (!visible) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#FDE047',
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: '#B45309',
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 6,
        marginVertical: 2,
        elevation: 4,
      }}
    >
      <View
        style={{
          backgroundColor: '#B45309',
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 6,
        }}
      >
        <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#FFFFFF' }}>HOW TO PLAY</Text>
      </View>
      <Text style={{ fontSize: 12, fontWeight: '900', color: '#1E1B18', flexShrink: 1 }}>
        {text}
      </Text>
      <Animated.View style={arrowStyle}>
        <Ionicons
          name={arrowDirection === 'up' ? 'arrow-up' : 'arrow-down'}
          size={16}
          color="#B45309"
        />
      </Animated.View>
      {onSkip && (
        <Pressable
          onPress={onSkip}
          style={{
            backgroundColor: '#1E1B18',
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            marginLeft: 2,
          }}
        >
          <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#FFFFFF' }}>SKIP</Text>
        </Pressable>
      )}
    </View>
  );
};
