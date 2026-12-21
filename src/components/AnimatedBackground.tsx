import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { MatchstickSegment } from './MatchstickSVG';

interface FloatingItemProps {
  left: string;
  top: string;
  angle: number;
  duration: number;
  driftY: number;
  scale?: number;
  lit?: boolean;
}

interface FloatingEmberProps {
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
  color: string;
}

const FloatingStick: React.FC<FloatingItemProps> = ({
  left,
  top,
  angle,
  duration,
  driftY,
  scale = 1,
  lit = false,
}) => {
  const ty = useSharedValue(0);
  const rot = useSharedValue(angle);
  const flamePulse = useSharedValue(1);

  useEffect(() => {
    ty.value = withRepeat(
      withSequence(withTiming(driftY, { duration }), withTiming(0, { duration })),
      -1,
      true
    );
    rot.value = withRepeat(
      withSequence(
        withTiming(angle + 8, { duration: duration * 1.2 }),
        withTiming(angle, { duration: duration * 1.2 })
      ),
      -1,
      true
    );
    if (lit) {
      flamePulse.value = withRepeat(
        withSequence(
          withTiming(1.18, { duration: 380, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.9, { duration: 320, easing: Easing.inOut(Easing.ease) }),
          withTiming(1.1, { duration: 360, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    }
  }, [ty, rot, flamePulse, angle, duration, driftY, lit]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }, { rotate: `${rot.value}deg` }, { scale }],
  }));

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: flamePulse.value }, { scaleX: 2 - flamePulse.value * 0.9 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.floatingItem, { left: left as `${number}%`, top: top as `${number}%` }, animStyle]}
    >
      <View style={styles.stickWrap}>
        {lit && (
          <Animated.View style={[styles.flameWrap, flameStyle]}>
            <Svg width={24} height={28} viewBox="0 0 24 28">
              <Circle cx={12} cy={17} r={10} fill="#FF7A00" opacity={0.28} />
              <Path
                d="M12 2 C15 8, 19 12, 19 17.5 C19 22, 15.8 25, 12 25 C8.2 25, 5 22, 5 17.5 C5 12, 9 8, 12 2 Z"
                fill="#FF5A00"
              />
              <Path
                d="M12 8 C14 12, 16 14.5, 16 18 C16 20.8, 14.2 22.8, 12 22.8 C9.8 22.8, 8 20.8, 8 18 C8 14.5, 10 12, 12 8 Z"
                fill="#FFD600"
              />
            </Svg>
          </Animated.View>
        )}
        <Svg width={72} height={26} viewBox="0 0 72 26">
          <MatchstickSegment x1={12} y1={13} x2={64} y2={13} active={true} thickness={5.5} />
        </Svg>
      </View>
    </Animated.View>
  );
};

const FloatingEmber: React.FC<FloatingEmberProps> = ({
  left,
  top,
  size,
  duration,
  delay,
  color,
}) => {
  const ty = useSharedValue(0);
  const tx = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    ty.value = withDelay(
      delay,
      withRepeat(withTiming(-55, { duration, easing: Easing.out(Easing.quad) }), -1, false)
    );
    tx.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(8, { duration: duration * 0.5 }),
          withTiming(-6, { duration: duration * 0.5 })
        ),
        -1,
        true
      )
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(0.85, { duration: duration * 0.35 }),
          withTiming(0, { duration: duration * 0.65 })
        ),
        -1,
        false
      )
    );
  }, [ty, tx, opacity, duration, delay]);

  const emberStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: ty.value }, { translateX: tx.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ember,
        {
          left: left as `${number}%`,
          top: top as `${number}%`,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        emberStyle,
      ]}
    />
  );
};

export const AnimatedBackground: React.FC = () => {
  return (
    <View pointerEvents="none" style={styles.container}>
      <FloatingStick left="4%" top="9%" angle={-20} duration={3200} driftY={-14} scale={0.95} lit />
      <FloatingStick left="74%" top="11%" angle={26} duration={3800} driftY={16} scale={1.05} lit />
      <FloatingStick left="38%" top="22%" angle={-10} duration={4200} driftY={-12} scale={0.82} />
      <FloatingStick left="8%" top="36%" angle={34} duration={3600} driftY={14} scale={0.9} />
      <FloatingStick left="78%" top="41%" angle={-32} duration={3400} driftY={-15} scale={1} lit />
      <FloatingStick left="14%" top="58%" angle={22} duration={4100} driftY={-12} scale={1.08} lit />
      <FloatingStick left="66%" top="64%" angle={-24} duration={3500} driftY={14} scale={0.92} />
      <FloatingStick left="34%" top="74%" angle={16} duration={4400} driftY={-10} scale={0.88} lit />
      <FloatingStick left="6%" top="83%" angle={-14} duration={3900} driftY={12} scale={0.96} />
      <FloatingStick left="72%" top="86%" angle={28} duration={3700} driftY={-14} scale={1.02} lit />

      <FloatingEmber left="12%" top="18%" size={5} duration={2600} delay={0} color="#FF6D00" />
      <FloatingEmber left="82%" top="25%" size={6} duration={3000} delay={400} color="#FFB300" />
      <FloatingEmber left="24%" top="48%" size={4} duration={2800} delay={700} color="#FF3D00" />
      <FloatingEmber left="70%" top="54%" size={5} duration={3100} delay={200} color="#FF9100" />
      <FloatingEmber left="48%" top="68%" size={6} duration={2900} delay={900} color="#FFD600" />
      <FloatingEmber left="18%" top="78%" size={5} duration={2700} delay={500} color="#FF6D00" />
      <FloatingEmber left="84%" top="80%" size={4} duration={3200} delay={1100} color="#FFB300" />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    opacity: 0.28,
  },
  floatingItem: {
    position: 'absolute',
  },
  stickWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  flameWrap: {
    position: 'absolute',
    left: -2,
    top: -14,
    zIndex: 2,
  },
  ember: {
    position: 'absolute',
  },
});
