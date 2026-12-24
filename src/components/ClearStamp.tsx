import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useGame } from '../context/GameContext';
import { COLORS, ThemeColors } from '../theme';
import { MatchstickThemeId } from '../utils/playBilling';
import { AnimatedBackground } from './AnimatedBackground';
import { CardSparkParticles } from './CardSparkParticles';
import { RewardedAdModal, useAdConfig } from './AdManager';
import { ThemedSparkPersonSvg } from './ThemedSparkPersonSvg';
import { playSoundEffect } from '../utils/soundEffects';

interface ClearStampProps {
  visible: boolean;
  coinsEarned?: number;
  rewardText?: string;
  level?: number;
  stageId?: number;
  onClaim?: () => void;
  onBack?: () => void;
}

const PAPER_PIECES = [
  { dx: -135, dy: -120, rot: 220, color: '#D93829', w: 14, h: 7, delay: 0 },
  { dx: 130, dy: -115, rot: -200, color: '#F7C948', w: 12, h: 8, delay: 40 },
  { dx: -155, dy: -35, rot: 310, color: '#D4A359', w: 15, h: 6, delay: 80 },
  { dx: 158, dy: -30, rot: -280, color: '#6A1B4D', w: 12, h: 7, delay: 60 },
  { dx: -120, dy: 85, rot: 190, color: '#F7C948', w: 14, h: 7, delay: 110 },
  { dx: 122, dy: 90, rot: -240, color: '#D93829', w: 13, h: 8, delay: 90 },
  { dx: -70, dy: -155, rot: 260, color: '#2E7D32', w: 11, h: 6, delay: 30 },
  { dx: 75, dy: -150, rot: -210, color: '#D4A359', w: 14, h: 7, delay: 70 },
  { dx: 0, dy: -165, rot: 340, color: '#D93829', w: 12, h: 8, delay: 20 },
  { dx: -85, dy: 125, rot: -170, color: '#2C241E', w: 13, h: 6, delay: 120 },
  { dx: 88, dy: 120, rot: 250, color: '#F7C948', w: 14, h: 7, delay: 100 },
  { dx: -165, dy: 40, rot: 290, color: '#9E2A2B', w: 11, h: 7, delay: 50 },
  { dx: 165, dy: 42, rot: -310, color: '#2E7D32', w: 12, h: 6, delay: 130 },
  { dx: -40, dy: -130, rot: 180, color: '#F7C948', w: 10, h: 6, delay: 150 },
  { dx: 42, dy: -135, rot: -195, color: '#6A1B4D', w: 11, h: 6, delay: 140 },
];

const COLLECT_STARS = [
  { startX: -52, startY: 42, arcX: -95, delay: 0 },
  { startX: 48, startY: 38, arcX: 90, delay: 75 },
  { startX: -30, startY: 68, arcX: -70, delay: 150 },
  { startX: 32, startY: 64, arcX: 75, delay: 225 },
  { startX: 0, startY: 26, arcX: -35, delay: 300 },
  { startX: -58, startY: 18, arcX: -100, delay: 375 },
  { startX: 56, startY: 16, arcX: 85, delay: 450 },
  { startX: 0, startY: 74, arcX: 45, delay: 525 },
  { startX: -42, startY: 54, arcX: -80, delay: 600 },
  { startX: 40, startY: 50, arcX: 65, delay: 675 },
  { startX: -18, startY: 34, arcX: -55, delay: 750 },
  { startX: 20, startY: 32, arcX: 55, delay: 825 },
  { startX: -62, startY: 46, arcX: -90, delay: 900 },
  { startX: 0, startY: 58, arcX: 30, delay: 975 },
];

const PaperBlastPiece: React.FC<{
  dx: number;
  dy: number;
  rot: number;
  color: string;
  w: number;
  h: number;
  delay: number;
  visible: boolean;
}> = ({ dx, dy, rot, color, w, h, delay, visible }) => {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      tx.value = 0;
      ty.value = 0;
      rotate.value = 0;
      opacity.value = 0;

      opacity.value = withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: 120 }),
          withDelay(1100, withTiming(0, { duration: 600 }))
        )
      );
      tx.value = withDelay(
        delay,
        withTiming(dx, { duration: 1250, easing: Easing.out(Easing.cubic) })
      );
      ty.value = withDelay(
        delay,
        withSequence(
          withTiming(dy, { duration: 750, easing: Easing.out(Easing.cubic) }),
          withTiming(dy + 70, { duration: 950, easing: Easing.in(Easing.quad) })
        )
      );
      rotate.value = withDelay(delay, withTiming(rot, { duration: 1550 }));
    } else {
      opacity.value = 0;
    }
  }, [visible, dx, dy, rot, delay, tx, ty, rotate, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', borderRadius: 2 },
        { width: w, height: h, backgroundColor: color },
        style,
      ]}
    />
  );
};

const StarToBoxParticle: React.FC<{
  startX: number;
  startY: number;
  arcX: number;
  targetX: number;
  targetY: number;
  delay: number;
  active: boolean;
}> = ({ startX, startY, arcX, targetX, targetY, delay, active }) => {
  const tx = useSharedValue(startX);
  const ty = useSharedValue(startY);
  const scale = useSharedValue(0.3);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (active) {
      tx.value = startX;
      ty.value = startY;
      scale.value = 0.35;
      rotate.value = 0;
      opacity.value = 0;

      opacity.value = withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: 140 }),
          withDelay(740, withTiming(0, { duration: 160 }))
        )
      );
      scale.value = withDelay(
        delay,
        withSequence(
          withSpring(1.35, { damping: 8, stiffness: 150 }),
          withTiming(0.55, { duration: 650, easing: Easing.inOut(Easing.ease) })
        )
      );
      rotate.value = withDelay(
        delay,
        withTiming(540, { duration: 980, easing: Easing.out(Easing.cubic) })
      );
      tx.value = withDelay(
        delay,
        withSequence(
          withTiming(arcX, { duration: 320, easing: Easing.out(Easing.quad) }),
          withTiming(targetX, { duration: 660, easing: Easing.inOut(Easing.cubic) })
        )
      );
      ty.value = withDelay(
        delay,
        withSequence(
          withTiming(startY - 28, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(targetY, { duration: 700, easing: Easing.in(Easing.cubic) })
        )
      );
    } else {
      opacity.value = 0;
    }
  }, [active, startX, startY, arcX, targetX, targetY, delay, tx, ty, scale, rotate, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: COLORS.hintYellow,
          borderWidth: 2,
          borderColor: COLORS.white,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 60,
        },
        style,
      ]}
    >
      <Ionicons name="star" size={16} color={COLORS.white} />
    </Animated.View>
  );
};

export const ClearStamp: React.FC<ClearStampProps> = (props) => {
  if (!props.visible) return null;
  return <ClearStampContent {...props} />;
};

const ClearStampContent: React.FC<ClearStampProps> = ({
  visible,
  coinsEarned = 0,
  rewardText,
  level,
  stageId,
  onClaim,
  onBack,
}) => {
  const { colors: _themeColors, coins, addCoins, soundEnabled, equippedCosmetics, darkModeEnabled } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360;
  const spreadScale = isCompact ? 0.72 : 1;

  const cardScale = useSharedValue(0.8);
  const cardOpacity = useSharedValue(0);
  const haloPulse = useSharedValue(1);
  const haloRotate = useSharedValue(0);
  const star1Scale = useSharedValue(0);
  const star2Scale = useSharedValue(0);
  const star3Scale = useSharedValue(0);
  const rewardCardScale = useSharedValue(1);
  const boxScale = useSharedValue(1);
  const bonusPopY = useSharedValue(10);
  const bonusPopOpacity = useSharedValue(0);

  const [isCollecting, setIsCollecting] = useState(false);
  const [collectedAmount, setCollectedAmount] = useState(coinsEarned);
  const [adVisible, setAdVisible] = useState(false);
  const [boxBalance, setBoxBalance] = useState(coins);
  const { rewardedEnabled } = useAdConfig();
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const timers = timersRef.current;
    playSoundEffect('clear', soundEnabled);
    return () => {
      timers.forEach(clearTimeout);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [soundEnabled]);

  useEffect(() => {
    cardScale.value = 0.8;
    cardOpacity.value = 0;
    star1Scale.value = 0;
    star2Scale.value = 0;
    star3Scale.value = 0;
    haloRotate.value = 0;

    cardOpacity.value = withTiming(1, { duration: 320 });
    cardScale.value = withSpring(1, { damping: 13, stiffness: 140 });

    star1Scale.value = withDelay(220, withSpring(1, { damping: 8, stiffness: 160 }));
    star2Scale.value = withDelay(400, withSpring(1, { damping: 8, stiffness: 160 }));
    star3Scale.value = withDelay(580, withSpring(1, { damping: 8, stiffness: 160 }));

    haloPulse.value = withRepeat(
      withSequence(
        withTiming(1.09, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    haloRotate.value = withRepeat(
      withTiming(360, { duration: 14000, easing: Easing.linear }),
      -1,
      false
    );
  }, [cardScale, cardOpacity, haloPulse, haloRotate, star1Scale, star2Scale, star3Scale]);

  useEffect(() => {
    if (!isCollecting) return;
    boxScale.value = withDelay(
      650,
      withSequence(
        withSpring(1.18, { damping: 8, stiffness: 200 }),
        withSpring(1.05, { damping: 10 }),
        withSpring(1.22, { damping: 7, stiffness: 220 }),
        withSpring(1.06, { damping: 10 }),
        withSpring(1.16, { damping: 8 }),
        withSpring(1, { damping: 12 })
      )
    );
    rewardCardScale.value = withSequence(
      withSpring(1.06, { damping: 10 }),
      withTiming(0.95, { duration: 900, easing: Easing.inOut(Easing.ease) })
    );
    bonusPopY.value = 12;
    bonusPopOpacity.value = 0;
    bonusPopOpacity.value = withDelay(
      780,
      withSequence(
        withTiming(1, { duration: 220 }),
        withDelay(850, withTiming(0, { duration: 350 }))
      )
    );
    bonusPopY.value = withDelay(
      780,
      withTiming(-22, { duration: 1300, easing: Easing.out(Easing.cubic) })
    );
  }, [isCollecting, boxScale, rewardCardScale, bonusPopY, bonusPopOpacity]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloPulse.value }, { rotate: `${haloRotate.value}deg` }],
  }));

  const star1Style = useAnimatedStyle(() => ({ transform: [{ scale: star1Scale.value }] }));
  const star2Style = useAnimatedStyle(() => ({ transform: [{ scale: star2Scale.value }] }));
  const star3Style = useAnimatedStyle(() => ({ transform: [{ scale: star3Scale.value }] }));

  const rewardCardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: rewardCardScale.value }],
  }));

  const starBoxStyle = useAnimatedStyle(() => ({
    transform: [{ scale: boxScale.value }],
  }));

  const bonusPopStyle = useAnimatedStyle(() => ({
    opacity: bonusPopOpacity.value,
    transform: [{ translateY: bonusPopY.value }],
  }));

  const runCollectAnimation = (amountToAdd: number, afterCollect: () => void) => {
    if (isCollecting) return;
    setCollectedAmount(amountToAdd);
    setIsCollecting(true);
    playSoundEffect('tap', soundEnabled);

    const startVal = coins;
    const targetVal = coins + amountToAdd;
    let tick = 0;
    const totalTicks = 20;

    const countDelay = setTimeout(() => {
      playSoundEffect('coin', soundEnabled);
      intervalRef.current = setInterval(() => {
        tick += 1;
        setBoxBalance(Math.round(startVal + ((targetVal - startVal) * tick) / totalTicks));
        if (tick % 5 === 0 && tick < totalTicks) {
          playSoundEffect('snap', soundEnabled);
        }
        if (tick >= totalTicks && intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          playSoundEffect('coin', soundEnabled);
        }
      }, 55);
    }, 680);

    const doneTimer = setTimeout(() => {
      afterCollect();
    }, 2150);

    timersRef.current.push(countDelay, doneTimer);
  };

  const handleCollectPress = () => {
    if (!onClaim) return;
    runCollectAnimation(coinsEarned, onClaim);
  };

  const handleWatchDoubleEarned = () => {
    setAdVisible(false);
    if (!onClaim) return;
    // Grant the bonus 2x stars, then run the Star Box animation & claim
    addCoins(coinsEarned);
    runCollectAnimation(coinsEarned * 2, onClaim);
  };

  // Approximate Star Box target relative to centerStage
  const boxTargetX = Math.min(120, width * 0.28);
  const boxTargetY = -Math.max(210, height * 0.31);

  return (
    <Modal visible animationType="fade" onRequestClose={handleCollectPress}>
      <SafeAreaView style={styles.fullRoot} edges={['top', 'bottom']}>
        <AnimatedBackground />

        {/* Top Bar with Level Pill & Animated Star Box */}
        <View style={styles.topBar}>
          <View style={styles.stageBadge}>
            <Ionicons name="trophy" size={14} color="#8A5600" />
            <Text style={styles.stageBadgeText}>
              {level && stageId ? `LEVEL ${level} • STAGE ${stageId}` : 'STAGE COMPLETE'}
            </Text>
          </View>

          <View style={{ position: 'relative' }}>
            <Animated.View style={[styles.starBox, starBoxStyle]}>
              <View style={styles.starBoxIconWrap}>
                <Ionicons name="star" size={16} color={_themeColors.white} />
              </View>
              <View>
                <Text style={styles.starBoxLabel}>STAR BOX</Text>
                <Text style={styles.starBoxValue}>{boxBalance}</Text>
              </View>
            </Animated.View>
            {collectedAmount > 0 && (
              <Animated.View style={[styles.bonusPopBadge, bonusPopStyle]} pointerEvents="none">
                <Text style={styles.bonusPopText}>+{collectedAmount} ★</Text>
              </Animated.View>
            )}
          </View>
        </View>

        <View style={styles.centerStage}>
          {PAPER_PIECES.map((p, idx) => (
            <PaperBlastPiece
              key={`paper_${idx}`}
              dx={Math.round(p.dx * spreadScale)}
              dy={Math.round(p.dy * spreadScale)}
              rot={p.rot}
              color={p.color}
              w={p.w}
              h={p.h}
              delay={p.delay}
              visible={visible}
            />
          ))}

          {/* Stars flying from reward card to Star Box on click */}
          {COLLECT_STARS.map((s, idx) => (
            <StarToBoxParticle
              key={`fly_star_${idx}`}
              startX={s.startX}
              startY={s.startY}
              arcX={Math.round(s.arcX * spreadScale)}
              targetX={boxTargetX}
              targetY={boxTargetY}
              delay={s.delay}
              active={isCollecting}
            />
          ))}

          <Animated.View style={[styles.heroCard, cardStyle]}>
            <CardSparkParticles color="#A855F7" isDark={darkModeEnabled || _themeColors.background === '#0E0821'} />
            <View style={styles.victoryRibbon}>
              <Ionicons name="sparkles" size={12} color="#FFFFFF" />
              <Text style={styles.victoryRibbonText}>AWESOME JOB!</Text>
              <Ionicons name="sparkles" size={12} color="#FFFFFF" />
            </View>

            <View style={styles.emblemWrap}>
              <Animated.View style={[styles.haloOuter, haloStyle]} />
              <View style={styles.haloInner}>
                <ThemedSparkPersonSvg
                  size={58}
                  themeId={(equippedCosmetics?.sparkperson ?? 'classic') as MatchstickThemeId}
                />
              </View>
            </View>

            <View style={styles.threeStarsRow}>
              <Animated.View style={star1Style}>
                <Ionicons name="star" size={20} color={_themeColors.hintYellowDark} />
              </Animated.View>
              <Animated.View style={star2Style}>
                <Ionicons name="star" size={28} color={_themeColors.hintYellow} />
              </Animated.View>
              <Animated.View style={star3Style}>
                <Ionicons name="star" size={20} color={_themeColors.hintYellowDark} />
              </Animated.View>
            </View>

            <Text style={[styles.clearTitle, isCompact && { fontSize: 22 }]}>
              {rewardText ?? 'STAGE CLEARED!'}
            </Text>

            {coinsEarned > 0 && (
              <Animated.View style={[styles.starRewardCard, rewardCardAnimStyle]}>
                <View style={styles.starRewardRow}>
                  <View style={styles.rewardStarBadge}>
                    <Ionicons name="star" size={18} color={_themeColors.white} />
                  </View>
                  <Text style={styles.starRewardAmount}>
                    +{isCollecting ? collectedAmount : coinsEarned} STARS
                  </Text>
                </View>
                <View style={styles.rewardStatusPill}>
                  <Text style={styles.starRewardSub}>
                    {isCollecting
                      ? 'Sending stars into your Star Box...'
                      : 'Ready to collect into your Star Box'}
                  </Text>
                </View>
              </Animated.View>
            )}

            <Text style={styles.claimHintText}>
              {isCollecting
                ? 'Hold on, saving your stars...'
                : 'Collect your stars or watch a quick ad for 2× bonus!'}
            </Text>
          </Animated.View>
        </View>

        <View style={styles.bottomActions}>
          {onClaim && (
            <Pressable
              disabled={isCollecting}
              onPress={handleCollectPress}
              style={({ pressed }) => [
                styles.btn,
                styles.btnClaim,
                isCollecting && { opacity: 0.8 },
                pressed && !isCollecting && styles.pressed,
              ]}
            >
              <Ionicons name="star" size={19} color="#1E103C" />
              <Text style={[styles.btnText, { color: '#1E103C', flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit>
                {isCollecting
                  ? 'COLLECTING STARS...'
                  : coinsEarned > 0
                    ? `COLLECT +${coinsEarned} STARS & NEXT`
                    : 'CONTINUE TO NEXT STAGE'}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#1E103C" />
            </Pressable>
          )}
          {rewardedEnabled && onClaim && coinsEarned > 0 && (
            <Pressable
              disabled={isCollecting}
              onPress={() => setAdVisible(true)}
              style={({ pressed }) => [
                styles.btn,
                styles.btnDoubleAd,
                isCollecting && { opacity: 0.7 },
                pressed && !isCollecting && styles.pressed,
              ]}
            >
              <Ionicons name="play-circle" size={20} color={_themeColors.white} />
              <Text style={[styles.btnText, { color: _themeColors.white, flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit>
                WATCH AD FOR +{coinsEarned * 2} ★
              </Text>
              <View style={styles.doubleBadge}>
                <Text style={styles.doubleBadgeText}>2× BONUS</Text>
              </View>
            </Pressable>
          )}
          {onBack && !isCollecting && (
            <Pressable
              onPress={onBack}
              style={({ pressed }) => [styles.btnBackLink, pressed && styles.pressed]}
            >
              <Ionicons name="grid-outline" size={15} color={_themeColors.textSecondary} />
              <Text style={styles.btnBackLinkText}>BACK TO STAGES</Text>
            </Pressable>
          )}
        </View>

        <RewardedAdModal
          visible={adVisible}
          onRewardEarned={handleWatchDoubleEarned}
          onCancel={() => setAdVisible(false)}
        />
      </SafeAreaView>
    </Modal>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  fullRoot: {
    flex: 1,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 6,
  },
  stageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1.5,
    borderColor: COLORS.hintYellowDark,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1,
  },
  starBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: COLORS.hintYellowDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  starBoxIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: COLORS.hintYellowDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBoxLabel: {
    fontSize: 8.5,
    fontWeight: '900',
    color: COLORS.textSecondary,
    letterSpacing: 0.9,
  },
  starBoxValue: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  paperPiece: {
    position: 'absolute',
    borderRadius: 2,
  },
  flyingStar: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.hintYellowDark,
    borderWidth: 2,
    borderColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 60,
  },
  heroCard: {
    width: '100%',
    maxWidth: 356,
    alignItems: 'center',
    backgroundColor: COLORS.unlockedTile,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
    borderRadius: 28,
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: '#A855F7',
    overflow: 'hidden',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 7,
  },
  victoryRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#7C3AED',
    borderWidth: 1.5,
    borderColor: '#C084FC',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 12,
  },
  victoryRibbonText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1.4,
  },
  emblemWrap: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  haloOuter: {
    position: 'absolute',
    width: 94,
    height: 94,
    borderRadius: 47,
    backgroundColor: COLORS.tintYellow,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: COLORS.hintYellow,
  },
  haloInner: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderColor: '#FACC15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bonusPopBadge: {
    position: 'absolute',
    right: 6,
    top: -12,
    backgroundColor: '#2E7D32',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bonusPopText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  threeStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  clearTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  starRewardCard: {
    width: '100%',
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1.5,
    borderColor: COLORS.hintYellowDark,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  starRewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rewardStarBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.hintYellowDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starRewardAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  rewardStatusPill: {
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  starRewardSub: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  claimHintText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  bottomActions: {
    paddingHorizontal: 22,
    paddingTop: 6,
    paddingBottom: 14,
    gap: 2,
  },
  btn: {
    width: '100%',
    paddingVertical: 13,
    paddingHorizontal: 14,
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
  btnClaim: {
    backgroundColor: '#FBBF24',
    borderColor: '#D97706',
    borderBottomWidth: 5,
  },
  btnDoubleAd: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
    borderBottomWidth: 5,
  },
  doubleBadge: {
    backgroundColor: '#FFE066',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  doubleBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#1B5E20',
    letterSpacing: 0.5,
  },
  btnBackLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  btnBackLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.8,
  },
  btnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
