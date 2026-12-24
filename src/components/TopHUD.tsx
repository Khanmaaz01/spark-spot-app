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
    <Animated.View style={[styles.heartWrap, animStyle]}>
      <Ionicons
        name={isLost ? 'heart-outline' : 'heart'}
        size={17}
        color={isLost ? _themeColors.lockedText : '#F43F5E'}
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
            <Ionicons name="chevron-back" size={19} color={_themeColors.textPrimary} />
          </Pressable>
        )}
        <View style={styles.leftBlock}>
          <Text style={styles.stageText} numberOfLines={1} adjustsFontSizeToFit>
            {t.stage} {stageId}
          </Text>
          <Text style={styles.levelText} numberOfLines={1} adjustsFontSizeToFit>
            LV.{level}
          </Text>
        </View>
      </View>

      {/* Center: Sleek single-row Hearts pill */}
      <View style={styles.centerPill}>
        {Array.from({ length: MAX_ATTEMPTS }).map((_, idx) => (
          <HeartBadge key={idx} isLost={idx >= heartsLeft} />
        ))}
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
            <Ionicons name="refresh" size={18} color={_themeColors.textPrimary} />
          </Animated.View>
        </Pressable>
        <Pressable
          onPress={onPause}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel="Pause game"
        >
          <Ionicons name="pause" size={18} color={_themeColors.textPrimary} />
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
    gap: 8,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  leftBlock: {
    minWidth: 50,
    flexShrink: 1,
  },
  stageText: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.4,
  },
  levelText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.6,
    marginTop: 1,
  },
  centerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    elevation: 3,
  },
  heartWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    justifyContent: 'flex-end',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 3,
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
