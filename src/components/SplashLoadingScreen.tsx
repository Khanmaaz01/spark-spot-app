import React, { useEffect, useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ThemeColors } from '../theme';
import { useGame } from '../context/GameContext';
import { AnimatedBackground } from './AnimatedBackground';
import { playSoundEffect } from '../utils/soundEffects';

interface SplashLoadingScreenProps {
  isReady: boolean;
  onFinish: () => void;
}

export const SplashLoadingScreen: React.FC<SplashLoadingScreenProps> = ({
  isReady,
  onFinish,
}) => {
  const { colors: _themeColors, soundEnabled } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const logoScale = useSharedValue(0.6);
  const logoOpacity = useSharedValue(0);
  const pulse = useSharedValue(1);
  const progressWidth = useSharedValue(0);
  const containerOpacity = useSharedValue(1);

  useEffect(() => {
    playSoundEffect('coin', soundEnabled);
    logoScale.value = withSpring(1, { damping: 11, stiffness: 150 });
    logoOpacity.value = withTiming(1, { duration: 350 });
    pulse.value = withRepeat(
      withSequence(withTiming(1.06, { duration: 650 }), withTiming(1, { duration: 650 })),
      -1,
      true
    );
    progressWidth.value = withTiming(100, {
      duration: 1500,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [logoScale, logoOpacity, pulse, progressWidth, soundEnabled]);

  useEffect(() => {
    if (!isReady) return;
    containerOpacity.value = withDelay(
      1450,
      withTiming(0, { duration: 350 }, (finished) => {
        if (finished) {
          runOnJS(onFinish)();
        }
      })
    );
  }, [isReady, containerOpacity, onFinish]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value * pulse.value }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  return (
    <Animated.View style={[styles.container, containerStyle]}>
      <AnimatedBackground />
      <Animated.View style={[styles.logoBox, logoStyle]}>
        <Image source={require('../../assets/sparkSpot.png')} style={styles.logo} />
      </Animated.View>

      <Text style={styles.brandSub}>BRAIN PUZZLE</Text>
      <Text style={[styles.brandTitle, { marginBottom: 24 }]}>SPARK SPOT</Text>

      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, barStyle]} />
      </View>
    </Animated.View>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    zIndex: 999,
  },
  logoBox: {
    width: 124,
    height: 124,
    borderRadius: 28,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 3,
    borderColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 6,
    marginBottom: 22,
    overflow: 'hidden',
  },
  logo: {
    width: 116,
    height: 116,
    borderRadius: 24,
  },
  brandSub: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 3,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.8,
    marginTop: 2,
  },
  progressTrack: {
    width: '72%',
    maxWidth: 240,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.ghostSlot,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accentRed,
    borderRadius: 4,
  },
});
