import React, { useEffect, useState, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { FREE_SPIN_COOLDOWN_MS, useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { playSoundEffect } from '../utils/soundEffects';

interface SpinWheelModalProps {
  visible: boolean;
  onClose: () => void;
}

interface WheelSlice {
  label: string;
  color: string;
  textColor: string;
  coins: number;
  hints: number;
}

const SLICES: WheelSlice[] = [
  { label: '+25 ★', color: '#FAF6F0', textColor: '#2C241E', coins: 25, hints: 0 },
  { label: '+1 💡', color: '#F7C948', textColor: '#2C241E', coins: 0, hints: 1 },
  { label: '+50 ★', color: '#D4A359', textColor: '#FFFFFF', coins: 50, hints: 0 },
  { label: '+100 ★', color: '#D93829', textColor: '#FFFFFF', coins: 100, hints: 0 },
  { label: '+30 ★', color: '#FAF6F0', textColor: '#2C241E', coins: 30, hints: 0 },
  { label: '+2 💡', color: '#6A1B4D', textColor: '#FFFFFF', coins: 0, hints: 2 },
  { label: '+75 ★', color: '#9E2A2B', textColor: '#FFFFFF', coins: 75, hints: 0 },
  { label: '+150 ★', color: '#1A1A1A', textColor: '#F7C948', coins: 150, hints: 0 },
];

const WIN_SPARKLES = [
  { dx: -115, dy: -85, color: '#D93829' },
  { dx: 115, dy: -80, color: '#F7C948' },
  { dx: -125, dy: 20, color: '#6A1B4D' },
  { dx: 125, dy: 25, color: '#D4A359' },
  { dx: -80, dy: 95, color: '#F7C948' },
  { dx: 85, dy: 90, color: '#D93829' },
];

const WHEEL_SIZE = 256;
const RADIUS = WHEEL_SIZE / 2;
const SLICE_ANGLE = 360 / SLICES.length;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

const WinSparkle: React.FC<{ dx: number; dy: number; color: string; burstKey: number }> = ({
  dx,
  dy,
  color,
  burstKey,
}) => {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (burstKey === 0) return;
    tx.value = 0;
    ty.value = 0;
    opacity.value = 1;
    tx.value = withSpring(dx, { damping: 12 });
    ty.value = withSpring(dy, { damping: 12 });
    opacity.value = withDelay(500, withTiming(0, { duration: 400 }));
  }, [burstKey, dx, dy, tx, ty, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
        { backgroundColor: color },
        style,
      ]}
    />
  );
};

export const SpinWheelModal: React.FC<SpinWheelModalProps> = ({ visible, onClose }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const {
    coins,
    hapticsEnabled,
    soundEnabled,
    lastFreeSpinAt,
    addCoins,
    grantReward,
    recordFreeSpin,
  } = useGame();

  const [isSpinning, setIsSpinning] = useState(false);
  const [wonText, setWonText] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [remainingMs, setRemainingMs] = useState(0);

  const rotation = useSharedValue(0);
  const rimPulse = useSharedValue(1);

  useEffect(() => {
    if (!visible) return;
    rimPulse.value = withRepeat(
      withSequence(withTiming(1.03, { duration: 700 }), withTiming(1, { duration: 700 })),
      -1,
      true
    );
  }, [visible, rimPulse]);

  useEffect(() => {
    if (!visible) return;
    const updateTimer = () => {
      if (!lastFreeSpinAt) {
        setRemainingMs(0);
        return;
      }
      const diff = FREE_SPIN_COOLDOWN_MS - (Date.now() - lastFreeSpinAt);
      setRemainingMs(Math.max(0, diff));
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [visible, lastFreeSpinAt]);

  const wheelAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const rimAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: rimPulse.value }],
  }));

  const isFreeSpinReady = remainingMs <= 0;

  const handlePrizeLanded = (sliceIndex: number) => {
    const prize = SLICES[sliceIndex];
    grantReward(prize.coins, prize.hints);
    if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    playSoundEffect('clear', soundEnabled);
    setTimeout(() => playSoundEffect('coin', soundEnabled), 240);
    setBurstKey((k) => k + 1);
    setWonText(
      prize.hints > 0
        ? `You won +${prize.hints} Hint${prize.hints > 1 ? 's' : ''}!`
        : `You won +${prize.coins} Coins!`
    );
    setIsSpinning(false);
  };

  const handleSpin = () => {
    if (isSpinning) return;
    if (!isFreeSpinReady && coins < 30) {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      playSoundEffect('error', soundEnabled);
      setWonText('Need 30 Coins for an extra spin!');
      return;
    }

    if (isFreeSpinReady) {
      recordFreeSpin();
    } else {
      addCoins(-30);
    }

    setWonText(null);
    setIsSpinning(true);
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('snap', soundEnabled);

    const targetIndex = Math.floor(Math.random() * SLICES.length);
    const sliceCenter = targetIndex * SLICE_ANGLE + SLICE_ANGLE / 2;
    const extraSpins = 360 * 6;
    const currentMod = rotation.value % 360;
    const targetRotation = rotation.value - currentMod + extraSpins + (360 - sliceCenter);

    rotation.value = withTiming(
      targetRotation,
      {
        duration: 3400,
        easing: Easing.out(Easing.cubic),
      },
      (finished) => {
        if (finished) {
          runOnJS(handlePrizeLanded)(targetIndex);
        }
      }
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>SPIN & WIN</Text>
          <Text style={styles.subtitle}>
            {isFreeSpinReady
              ? 'Your Daily Free Spin is Ready!'
              : `Next Free Spin in ${formatCountdown(remainingMs)}`}
          </Text>

          <View style={styles.pointerContainer}>
            <View style={styles.pointer} />
          </View>

          <View style={styles.wheelStage}>
            {WIN_SPARKLES.map((s, idx) => (
              <WinSparkle key={idx} dx={s.dx} dy={s.dy} color={s.color} burstKey={burstKey} />
            ))}

            <Animated.View style={[styles.wheelRim, rimAnimStyle]}>
              <Animated.View style={[styles.wheelWrapper, wheelAnimStyle]}>
                <Svg width={WHEEL_SIZE} height={WHEEL_SIZE} viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}>
                  <G>
                    {SLICES.map((slice, idx) => {
                      const startAngle = idx * SLICE_ANGLE;
                      const endAngle = startAngle + SLICE_ANGLE;
                      const midAngle = startAngle + SLICE_ANGLE / 2;
                      const labelPos = polarToCartesian(RADIUS, RADIUS, RADIUS * 0.64, midAngle);
                      return (
                        <G key={idx}>
                          <Path
                            d={describeSlice(RADIUS, RADIUS, RADIUS - 4, startAngle, endAngle)}
                            fill={slice.color}
                            stroke={_themeColors.textPrimary}
                            strokeWidth={1.5}
                          />
                          <SvgText
                            x={labelPos.x}
                            y={labelPos.y}
                            fill={slice.textColor}
                            fontSize={12}
                            fontWeight="800"
                            textAnchor="middle"
                            alignmentBaseline="middle"
                            transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                          >
                            {slice.label}
                          </SvgText>
                        </G>
                      );
                    })}
                    <Circle cx={RADIUS} cy={RADIUS} r={18} fill={_themeColors.textPrimary} />
                    <Circle cx={RADIUS} cy={RADIUS} r={10} fill={_themeColors.hintYellow} />
                  </G>
                </Svg>
              </Animated.View>
            </Animated.View>
          </View>

          {wonText && (
            <View style={styles.resultPill}>
              <Text style={styles.resultText}>{wonText}</Text>
            </View>
          )}

          <Pressable
            onPress={handleSpin}
            disabled={isSpinning}
            style={({ pressed }) => [
              styles.spinBtn,
              isSpinning && styles.spinBtnDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.spinBtnText}>
              {isSpinning
                ? 'SPINNING...'
                : isFreeSpinReady
                  ? 'FREE SPIN NOW!'
                  : 'EXTRA SPIN (30 COINS)'}
            </Text>
          </Pressable>

          <Pressable
            onPress={onClose}
            disabled={isSpinning}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <Text style={styles.closeBtnText}>CLOSE</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 334,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.unlockedBorder,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.5,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginTop: 3,
    marginBottom: 10,
  },
  pointerContainer: {
    zIndex: 10,
    marginBottom: -8,
  },
  pointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: COLORS.accentRed,
  },
  wheelStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelRim: {
    padding: 6,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: COLORS.hintYellow,
    backgroundColor: COLORS.cardBackground,
  },
  wheelWrapper: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    zIndex: 20,
  },
  resultPill: {
    marginTop: 12,
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1,
    borderColor: COLORS.hintYellowDark,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
  },
  resultText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  spinBtn: {
    width: '100%',
    marginTop: 16,
    backgroundColor: COLORS.hintYellow,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  spinBtnDisabled: {
    opacity: 0.6,
  },
  spinBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  closeBtn: {
    width: '100%',
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.8,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
