import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useGame } from '../context/GameContext';
import { TRANSLATIONS } from '../i18n/translations';
import { MAX_ATTEMPTS, ThemeColors } from '../theme';
import { GameAudioControls } from './ChallengeModal';

interface TopHUDProps {
  stageId: number;
  level: number;
  failedAttempts: number;
  onBack?: () => void;
  onReset: () => void;
  onPause: () => void;
}

const HeartBadge: React.FC<{ isLost: boolean }> = ({ isLost }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (isLost) {
      scale.value = withSequence(
        withSpring(1.35, { damping: 8, stiffness: 240 }),
        withSpring(1, { damping: 12 })
      );
    }
  }, [isLost, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.heartBadge, isLost && styles.heartBadgeLost, animStyle]}>
      <Ionicons
        name={isLost ? 'heart-outline' : 'heart'}
        size={15}
        color={isLost ? '#C5B6A2' : _themeColors.accentRed}
      />
    </Animated.View>
  );
};

export const TopHUD: React.FC<TopHUDProps> = ({
  stageId,
  level,
  failedAttempts,
  onBack,
  onReset,
  onPause,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { language } = useGame();
  const t = TRANSLATIONS[language];
  const spin = useSharedValue(0);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const handleResetPress = () => {
    spin.value = withTiming(spin.value + 360, { duration: 350 });
    onReset();
  };

  const heartsLeft = Math.max(0, MAX_ATTEMPTS - failedAttempts);

  return (
    <View style={styles.container}>
      {/* Left: Back arrow + Stage & Level */}
      <View style={styles.leftRow}>
        {onBack && (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityLabel="Back to stages"
          >
            <Ionicons name="chevron-back" size={20} color={_themeColors.textPrimary} />
          </Pressable>
        )}
        <View style={styles.leftBlock}>
          <Text style={styles.stageText} numberOfLines={1} adjustsFontSizeToFit>
            {t.stage} {stageId}
          </Text>
          <Text style={styles.levelText} numberOfLines={1} adjustsFontSizeToFit>
            {t.level} {level}
          </Text>
        </View>
      </View>

      {/* Center: Hearts remaining */}
      <View style={styles.centerPill}>
        <View style={styles.progressHeader}>
          <Ionicons name="heart" size={12} color={_themeColors.accentRed} />
          <Text style={styles.progressLabel} numberOfLines={1} adjustsFontSizeToFit>
            HEARTS {heartsLeft}/{MAX_ATTEMPTS}
          </Text>
        </View>
        <View style={styles.dotsRow}>
          {Array.from({ length: MAX_ATTEMPTS }).map((_, idx) => (
            <HeartBadge key={idx} isLost={idx >= heartsLeft} />
          ))}
        </View>
      </View>

      {/* Right: Audio, Reset & Pause buttons */}
      <View style={styles.rightBlock}>
        <GameAudioControls />
        <Pressable
          onPress={handleResetPress}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel="Reset stage"
        >
          <Animated.View style={spinStyle}>
            <Ionicons name="refresh" size={20} color={_themeColors.textPrimary} />
          </Animated.View>
        </Pressable>
        <Pressable
          onPress={onPause}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel="Pause game"
        >
          <Ionicons name="pause" size={20} color={_themeColors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 6,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  leftBlock: {
    minWidth: 54,
    flexShrink: 1,
  },
  stageText: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.4,
  },
  levelText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.6,
    marginTop: 1,
  },
  centerPill: {
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 1,
    elevation: 3,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  heartBadge: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#F5C2BE',
    backgroundColor: COLORS.tintRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBadgeLost: {
    backgroundColor: COLORS.tintWarm,
    borderColor: '#D6CBB8',
  },
  rightBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 68,
    justifyContent: 'flex-end',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  iconBtnPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
});
