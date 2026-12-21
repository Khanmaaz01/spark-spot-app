import React, { useEffect, useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { playSoundEffect } from '../utils/soundEffects';
import { SpinWheelModal } from './SpinWheelModal';

/**
 * Sticky floating Spin & Win button visible across all screens.
 */
export const FloatingSpinButton: React.FC = () => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { canFreeSpin, hapticsEnabled, soundEnabled } = useGame();
  const [visible, setVisible] = useState(false);

  const pulse = useSharedValue(1);
  const spin = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1.08, { duration: 850 }), withTiming(1, { duration: 850 })),
      -1,
      true
    );
    spin.value = withRepeat(withTiming(360, { duration: 5000 }), -1, false);
  }, [pulse, spin]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: canFreeSpin ? pulse.value : 1 }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const handleOpen = () => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    setVisible(true);
  };

  return (
    <>
      <Animated.View style={[styles.floatingWrapper, containerStyle]}>
        <Pressable
          onPress={handleOpen}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          accessibilityLabel="Open Spin and Win"
        >
          <Animated.View style={iconStyle}>
            <Ionicons name="aperture" size={24} color="#2C241E" />
          </Animated.View>
          {canFreeSpin && (
            <View style={styles.freeBadge}>
              <Text style={styles.freeBadgeText}>FREE</Text>
            </View>
          )}
        </Pressable>
      </Animated.View>

      <SpinWheelModal visible={visible} onClose={() => setVisible(false)} />
    </>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  floatingWrapper: {
    position: 'absolute',
    right: 16,
    bottom: 78,
    zIndex: 100,
  },
  button: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.hintYellow,
    borderWidth: 2,
    borderColor: COLORS.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 5,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
  freeBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.background,
  },
  freeBadgeText: {
    color: COLORS.white,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
