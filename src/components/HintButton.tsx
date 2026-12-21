import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeColors } from '../theme';
import { useGame } from '../context/GameContext';

interface HintButtonProps {
  hintsRemaining: number;
  onPress: () => void;
  disabled?: boolean;
}

export const HintButton: React.FC<HintButtonProps> = ({
  hintsRemaining,
  onPress,
  disabled = false,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || hintsRemaining <= 0}
      style={({ pressed }) => [
        styles.button,
        (disabled || hintsRemaining <= 0) && styles.buttonDisabled,
        pressed && styles.buttonPressed,
      ]}
      accessibilityLabel={`Use hint (${hintsRemaining} remaining)`}
    >
      <Ionicons name="bulb" size={26} color="#2C241E" />
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{hintsRemaining}</Text>
      </View>
    </Pressable>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  button: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 3,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    transform: [{ scale: 0.94 }],
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.accentRed,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
});
