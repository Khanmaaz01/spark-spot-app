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
import Svg, { Circle, Path } from 'react-native-svg';
import { useGame } from '../context/GameContext';
import { MAX_ATTEMPTS, ThemeColors } from '../theme';
import { playSoundEffect } from '../utils/soundEffects';
import { AnimatedBackground } from './AnimatedBackground';
import { RewardedAdModal, useAdConfig } from './AdManager';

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

const MODE_GUIDES: Record<string, string[]> = {
  'Spark Match': [
    'Tap any matchstick tile to rotate it 90° and form a connected path.',
    'Connect the Starter Flame to every green Target Lantern (avoid Water tiles!).',
    'Tap LIGHT MATCH! to ignite the chain — clear all 4 rounds using your 3 hearts (♥)!',
  ],
  'Spark Spotter': [
    'All Spark Persons share the same look — spot the TILTED Spark Person(s)!',
    'On higher rounds, tiles swap positions and Water traps appear (do not tap Water!).',
    'Clear all 4 increasingly larger grids before time runs out using your 3 hearts (♥)!',
  ],
  'Spark Pattern': [
    'Watch closely as the Spark lanterns flash in a specific order.',
    'Tap the exact same lanterns in order once the watch phase ends.',
    'Clear all 4 rounds with increasingly longer patterns using your 3 hearts (♥)!',
  ],
  'Spark Reflex': [
    'Tap Golden Sparks as fast as you can before the timer runs out.',
    'Avoid tapping Water splashes — each mistake costs 1 heart (♥)!',
    'Catch the target number of Sparks across all 4 rounds to win!',
  ],
  'Color Sort': [
    'Tap a tube to lift & tilt it, then tap another tube to pour colored water.',
    'You can pour into an empty tube or onto the same top water color.',
    'Sort every color into its own glass tube within your move budget to win!',
  ],
  'Riddle Quest': [
    'Read the riddle carefully and think laterally.',
    'Pick the right answer from the 4 choices.',
    'Complete all 5 unique riddles within your try budget to clear the stage!',
  ],
  'Block 8×8': [
    'Drag or tap a block piece from the bottom tray.',
    'Drop or tap an open spot on the 8×8 grid & clear full lines for bonus blasts.',
    'Place all target shapes before the countdown timer & moves run out!',
  ],
  'Memory Match': [
    'Tap hidden cards to flip and reveal their icons.',
    'Remember card locations and match every pair or triplet.',
    'Clear all 5 shuffled rounds within your flip budget!',
  ],
  'Word Scramble': [
    'Swipe (or tap start & end letter) in any straight line: horizontal, vertical, or diagonal.',
    'Find every word shown in the Word Bank below the grid.',
    'Higher stages add more words & larger grids — clear them all within your try budget!',
  ],
  'Color Flow': [
    'Drag from any colored dot to its matching twin dot to draw a glowing pipe.',
    'Pipes cannot cross each other — fill the grid and connect every color pair!',
    'Use Undo or Hint anytime — built for kids, parents, and grandparents alike!',
  ],
  'Jigsaw Fit': [
    'Check the Reference Preview at the top to see the picture you are building.',
    'Drag & drop (or tap) a jigsaw piece from the 3-slot tray onto the matching board spot.',
    'Complete all 5 interlocking SVG picture boards within your try budget!',
  ],
  'Spark Focus': [
    'Watch the glowing RED Spark Person closely among the other Spark Persons!',
    'All Spark Persons turn identical and shuffle around the circle — keep your eyes locked!',
    'Tap the special Spark Person(s) you tracked to pass all 3 rounds!',
  ],
  'Spark Finder': [
    'Watch closely as the Matchstick Boxes lift up to show the glowing Fire Spark(s)!',
    'Keep your eyes locked while the Matchstick Boxes swap and shuffle across the board.',
    'Tap the Matchstick Box hiding each Fire Spark to clear all 3 rounds!',
  ],
};

const MODE_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Matchstick: 'flame',
  'Color Sort': 'color-filter',
  'Riddle Quest': 'help-buoy',
  'Block 8×8': 'apps',
  'Memory Match': 'albums',
  'Word Scramble': 'text',
  'Color Flow': 'git-commit',
  'Jigsaw Fit': 'extension-puzzle',
  'Spark Focus': 'scan',
  'Spark Finder': 'flame',
};

const MODE_ACCENTS: Record<string, string> = {
  Matchstick: '#EA580C',
  'Color Sort': '#0891B2',
  'Riddle Quest': '#7C3AED',
  'Block 8×8': '#2563EB',
  'Memory Match': '#0D9488',
  'Word Scramble': '#D97706',
  'Color Flow': '#E11D48',
  'Jigsaw Fit': '#4F46E5',
  'Spark Focus': '#EF4444',
  'Spark Finder': '#F59E0B',
};

const STEP_COLORS = ['#FF5A36', '#3B82F6', '#10B981'];

export const StageStartModal: React.FC<StageStartModalProps> = ({
  visible,
  modeName,
  level,
  stageId,
  difficultyLabel,
  roundsLabel = '5 Rounds',
  movesLabel,
  rewardCoins,
  steps,
  onStart,
  onBack,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width } = useWindowDimensions();
  if (!visible) return null;
  const isCompact = width < 360;
  const guideSteps = steps ?? MODE_GUIDES[modeName] ?? MODE_GUIDES.Matchstick;
  const modeIcon = MODE_ICONS[modeName] ?? 'flame';
  const modeAccent = MODE_ACCENTS[modeName] ?? '#EA580C';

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
          <View style={[styles.modeBadge, { backgroundColor: `${modeAccent}1E`, borderColor: modeAccent }]}>
            <Text style={[styles.modeTag, { color: modeAccent }]}>{modeName.toUpperCase()}</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.fullScrollContent, isCompact && { paddingHorizontal: 16 }]}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.heroIconWrap,
              {
                backgroundColor: modeAccent,
                borderColor: '#FBBF24',
                borderWidth: 3,
                borderRadius: 28,
              },
            ]}
          >
            <Ionicons name={modeIcon} size={40} color="#FFFFFF" />
          </View>

          <Text style={[styles.fullStartTitle, { color: modeAccent }, isCompact && { fontSize: 22 }]}>
            LEVEL {level} • STAGE {stageId}
          </Text>
          <Text style={styles.fullStartSub}>
            Ready for fun? Check the 3 easy steps below and let&apos;s play!
          </Text>

          <View style={styles.briefGrid}>
            <View style={[styles.briefItem, { borderColor: '#8B5CF6', backgroundColor: '#8B5CF614' }]}>
              <Ionicons name="layers" size={isCompact ? 20 : 23} color="#7C3AED" />
              <Text style={[styles.briefVal, { color: '#7C3AED' }, isCompact && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                {roundsLabel}
              </Text>
              <Text style={styles.briefLbl}>{modeName === 'Block 8×8' ? 'GOAL' : 'ROUNDS'}</Text>
            </View>
            <View style={[styles.briefItem, { borderColor: '#3B82F6', backgroundColor: '#3B82F614' }]}>
              <Ionicons name="footsteps" size={isCompact ? 20 : 23} color="#2563EB" />
              <Text style={[styles.briefVal, { color: '#2563EB' }, isCompact && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                {movesLabel}
              </Text>
              <Text style={styles.briefLbl}>BUDGET</Text>
            </View>
            <View style={[styles.briefItem, { borderColor: '#F59E0B', backgroundColor: '#F59E0B18' }]}>
              <Ionicons name="star" size={isCompact ? 20 : 23} color="#D97706" />
              <Text style={[styles.briefVal, { color: '#B45309' }, isCompact && { fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit>
                +{rewardCoins}
              </Text>
              <Text style={styles.briefLbl}>STARS</Text>
            </View>
          </View>

          {/* Step-by-Step How to Play Guide */}
          <View style={[styles.guideBox, { borderColor: modeAccent }]}>
            <View style={styles.guideHeader}>
              <Ionicons name="sparkles" size={15} color={modeAccent} />
              <Text style={[styles.guideTitle, { color: modeAccent }]}>HOW TO PLAY</Text>
            </View>
            {guideSteps.map((stepText, idx) => (
              <View key={idx} style={styles.guideStepRow}>
                <View style={[styles.stepNumBadge, { backgroundColor: STEP_COLORS[idx % STEP_COLORS.length] }]}>
                  <Text style={[styles.stepNumText, { color: '#FFFFFF' }]}>{idx + 1}</Text>
                </View>
                <Text style={styles.guideStepText}>{stepText}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={styles.fullBottomActions}>
          <Pressable
            onPress={onStart}
            style={({ pressed }) => [styles.btn, styles.btnStartGreen, pressed && styles.pressed]}
          >
            <Ionicons name="play" size={19} color="#FFFFFF" />
            <Text style={[styles.btnText, { color: '#FFFFFF', fontSize: 14.5 }]} numberOfLines={1} adjustsFontSizeToFit>
              LET&apos;S PLAY!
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
