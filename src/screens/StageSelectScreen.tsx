import React, { useCallback, useEffect, useRef, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { CardSparkParticles } from '../components/CardSparkParticles';
import { StageGameArtwork } from '../components/ChallengeModal';
import { ThemedSparkPersonSvg } from '../components/ThemedSparkPersonSvg';
import { useGame } from '../context/GameContext';
import { getStage } from '../data/stages';
import { TRANSLATIONS } from '../i18n/translations';
import { MILESTONE_HINT_STAGES, STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { GameMode, RootStackParamList } from '../types/puzzle';
import { MatchstickThemeId } from '../utils/playBilling';
import { playSoundEffect } from '../utils/soundEffects';

type Props = NativeStackScreenProps<RootStackParamList, 'StageSelect'>;

interface ModeTheme {
  label: string;
  tagline: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  pathColor: string;
  bgTint: string;
  darkBg: string;
  nodeRadius: number;
}

const MODE_THEMES: Record<GameMode, ModeTheme> = {
  matchstick: {
    label: 'SPARK MATCH',
    tagline: 'Rotate sticks & ignite!',
    icon: 'flame',
    accent: '#EF4444',
    pathColor: '#FCA5A5',
    bgTint: '#FFF1F2',
    darkBg: '#220710',
    nodeRadius: 33,
  },
  spark: {
    label: 'SPARK FOCUS',
    tagline: 'Track the glowing Spark!',
    icon: 'scan',
    accent: '#8B5CF6',
    pathColor: '#C4B5FD',
    bgTint: '#F5F3FF',
    darkBg: '#14092E',
    nodeRadius: 24,
  },
  fireleap: {
    label: 'SPARK FINDER',
    tagline: 'Find the hidden box!',
    icon: 'eye',
    accent: '#F59E0B',
    pathColor: '#FDE68A',
    bgTint: '#FFFBEB',
    darkBg: '#211005',
    nodeRadius: 26,
  },
  sparkjump: {
    label: 'SPARK SPOTTER',
    tagline: 'Spot the odd tilted Spark!',
    icon: 'sparkles',
    accent: '#10B981',
    pathColor: '#6EE7B7',
    bgTint: '#ECFDF5',
    darkBg: '#041C13',
    nodeRadius: 26,
  },
  sparkpattern: {
    label: 'SPARK PATTERN',
    tagline: 'Remember the flash order!',
    icon: 'apps',
    accent: '#EC4899',
    pathColor: '#F9A8D4',
    bgTint: '#FDF2F8',
    darkBg: '#23071B',
    nodeRadius: 26,
  },
  sparkreflex: {
    label: 'SPARK REFLEX',
    tagline: 'Catch Sparks, dodge water!',
    icon: 'flash',
    accent: '#0EA5E9',
    pathColor: '#7DD3FC',
    bgTint: '#EFF6FF',
    darkBg: '#05172E',
    nodeRadius: 26,
  },
};

const STAGE_NUMBERS = Array.from({ length: STAGES_PER_LEVEL }, (_, i) => i + 1);
const ALL_LEVEL_NUMBERS = Array.from({ length: TOTAL_LEVELS }, (_, i) => i + 1);

// Candy Crush-style smooth S-curve offsets
const SAGA_OFFSETS = [-72, -36, 36, 72, 36, -36];

function getSagaOffset(stageId: number): number {
  return SAGA_OFFSETS[(stageId - 1) % SAGA_OFFSETS.length];
}

function getZoneHeader(stageId: number): { title: string; color: string } | null {
  if (stageId === 1) return { title: 'CHAPTER 1 • SPARK MEADOW', color: '#D4A359' };
  if (stageId === 11) return { title: 'CHAPTER 2 • EMBER RIDGE', color: '#D93829' };
  if (stageId === 21) return { title: 'CHAPTER 3 • GOLDEN FORGE', color: '#E0B232' };
  if (stageId === 31) return { title: 'CHAPTER 4 • CRIMSON PEAK', color: '#9E2A2B' };
  if (stageId === 41) return { title: 'CHAPTER 5 • MASTER SUMMIT', color: '#6A1B4D' };
  return null;
}

const MatchstickFireMascot: React.FC = () => {
  const { equippedCosmetics } = useGame();
  const sparkSkinId = (equippedCosmetics.sparkperson ?? 'classic') as MatchstickThemeId;
  if (sparkSkinId !== 'classic') {
    return <ThemedSparkPersonSvg size={76} themeId={sparkSkinId} />;
  }
  return (
  <Svg width={76} height={92} viewBox="0 0 84 100">
    {/* Soft warm glow behind flame */}
    <Circle cx={42} cy={28} r={24} fill="#FF7A00" opacity={0.18} />
    {/* Floating fire sparks */}
    <Circle cx={17} cy={20} r={2.3} fill="#FFD600" />
    <Circle cx={67} cy={17} r={2} fill="#FF7A00" />
    <Circle cx={62} cy={31} r={1.6} fill="#FFE66D" />

    {/* Outer wavy 3-tip flame */}
    <Path
      d="M42 3 C48 11, 56 14, 54 22 C58 20, 62 24, 59 32 C57 39, 50 43, 42 43 C34 43, 27 39, 25 32 C22 24, 26 20, 30 22 C28 14, 36 11, 42 3 Z"
      fill="#FF4D00"
    />
    {/* Mid golden flame */}
    <Path
      d="M42 10 C47 17, 53 21, 51 29 C50 36, 46 39, 42 39 C38 39, 34 36, 33 29 C31 21, 37 17, 42 10 Z"
      fill="#FF9E00"
    />
    {/* Bright yellow core */}
    <Path
      d="M42 17 C45 22, 48 26, 47 32 C46 36, 44 37, 42 37 C40 37, 38 36, 37 32 C36 26, 39 22, 42 17 Z"
      fill="#FFE600"
    />

    {/* Big glossy red matchstick head */}
    <Ellipse cx={42} cy={41} rx={15.5} ry={14} fill="#E63928" stroke="#9E1B10" strokeWidth={2} />
    {/* Head glossy shine */}
    <Path
      d="M31 35 Q34 30 40 30"
      stroke="#FF9E8A"
      strokeWidth={2.5}
      strokeLinecap="round"
      fill="none"
    />

    {/* Big expressive cartoon eyes */}
    <Circle cx={35.5} cy={40} r={4.2} fill="#FFFFFF" />
    <Circle cx={48.5} cy={40} r={4.2} fill="#FFFFFF" />
    <Circle cx={36.2} cy={40.2} r={2.3} fill="#1E1B18" />
    <Circle cx={49.2} cy={40.2} r={2.3} fill="#1E1B18" />
    <Circle cx={37.1} cy={39.1} r={0.9} fill="#FFFFFF" />
    <Circle cx={50.1} cy={39.1} r={0.9} fill="#FFFFFF" />

    {/* Rosy cheeks */}
    <Ellipse cx={29.5} cy={44.5} rx={2.6} ry={1.6} fill="#FF8FA3" opacity={0.8} />
    <Ellipse cx={54.5} cy={44.5} rx={2.6} ry={1.6} fill="#FF8FA3" opacity={0.8} />

    {/* Happy open smile */}
    <Path
      d="M36.5 46 Q42 52.5 47.5 46 Z"
      fill="#7A0E07"
      stroke="#FFFFFF"
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
    <Ellipse cx={42} cy={49} rx={2.6} ry={1.4} fill="#FF6B8B" />

    {/* Chubby golden wooden torso */}
    <Rect x={27} y={53} width={30} height={27} rx={13} fill="#E5B363" stroke="#9A6622" strokeWidth={2} />
    <Ellipse cx={42} cy={65} rx={9.5} ry={9} fill="#FCE3AC" />

    {/* Hero belt + golden star buckle */}
    <Rect x={27.5} y={69} width={29} height={5.5} rx={2.5} fill="#D93829" />
    <Circle cx={42} cy={71.8} r={3.6} fill="#FFD600" stroke="#9E1B10" strokeWidth={1} />

    {/* Cheerful raised arms + mittens */}
    <Path d="M28 60 Q18 55 15 47" stroke="#E5B363" strokeWidth={6} strokeLinecap="round" fill="none" />
    <Path d="M28 60 Q18 55 15 47" stroke="#9A6622" strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.35} />
    <Circle cx={14.5} cy={46} r={4.2} fill="#FFE2B3" stroke="#9A6622" strokeWidth={1.6} />

    <Path d="M56 60 Q66 55 69 47" stroke="#E5B363" strokeWidth={6} strokeLinecap="round" fill="none" />
    <Path d="M56 60 Q66 55 69 47" stroke="#9A6622" strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.35} />
    <Circle cx={69.5} cy={46} r={4.2} fill="#FFE2B3" stroke="#9A6622" strokeWidth={1.6} />

    {/* Legs & bright hero sneakers */}
    <Path d="M35 79 L32 89" stroke="#C89342" strokeWidth={5.5} strokeLinecap="round" />
    <Path d="M49 79 L52 89" stroke="#C89342" strokeWidth={5.5} strokeLinecap="round" />
    {/* Left sneaker */}
    <Rect x={22} y={87} width={14} height={7.5} rx={3.8} fill="#D93829" stroke="#8C1D13" strokeWidth={1.4} />
    <Rect x={22.5} y={92.5} width={13} height={2.5} rx={1.2} fill="#FFFFFF" />
    {/* Right sneaker */}
    <Rect x={48} y={87} width={14} height={7.5} rx={3.8} fill="#D93829" stroke="#8C1D13" strokeWidth={1.4} />
    <Rect x={48.5} y={92.5} width={13} height={2.5} rx={1.2} fill="#FFFFFF" />
  </Svg>
  );
};

const StageBoxBounce: React.FC<{
  bounceSeq: number;
  isCurrent: boolean;
  pulseStyle: ReturnType<typeof useAnimatedStyle>;
  children: React.ReactNode;
}> = ({ bounceSeq, isCurrent, pulseStyle, children }) => {
  const boxScale = useSharedValue(1);
  const boxY = useSharedValue(0);

  useEffect(() => {
    if (bounceSeq <= 0) return;
    boxScale.set(
      withSequence(
        withTiming(1.24, { duration: 90 }),
        withTiming(0.9, { duration: 90 }),
        withTiming(1.08, { duration: 80 }),
        withTiming(1, { duration: 80 })
      )
    );
    boxY.set(
      withSequence(
        withTiming(7, { duration: 90 }),
        withTiming(-5, { duration: 110 }),
        withTiming(0, { duration: 100 })
      )
    );
  }, [bounceSeq, boxScale, boxY]);

  const bounceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: boxY.value }, { scale: boxScale.value }],
  }));

  if (bounceSeq > 0) {
    return <Animated.View style={bounceStyle}>{children}</Animated.View>;
  }
  if (isCurrent) {
    return <Animated.View style={pulseStyle}>{children}</Animated.View>;
  }
  return <View>{children}</View>;
};

export const StageSelectScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors: _themeColors, darkModeEnabled } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { level, mode = 'matchstick', autoAdvance } = route.params;
  const {
    hintsRemaining,
    coins,
    hapticsEnabled,
    soundEnabled,
    language,
    getLevelStats,
    getModeUnlockedLevel,
    setCurrentLevel,
  } = useGame();

  const t = TRANSLATIONS[language];
  const theme = MODE_THEMES[mode];
  const unlockedLevel = getModeUnlockedLevel(mode);
  const { unlockedStage, completedStages, completedCount } = getLevelStats(level, mode);
  const levelPoints = completedCount * 25 + (completedCount >= STAGES_PER_LEVEL ? 250 : 0);

  const mapFade = useSharedValue(1);
  const mascotX = useSharedValue(0);
  const mascotY = useSharedValue(0);
  const mascotBobY = useSharedValue(0);
  const mascotScale = useSharedValue(1);
  const mascotRot = useSharedValue(0);
  const levelStripRef = useRef<FlatList<number>>(null);
  const sagaScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const rowYRef = useRef<Record<number, number>>({});
  const nodeAreaYRef = useRef<Record<number, number>>({});
  const boxOffsetYRef = useRef<Record<number, number>>({});
  const autoAdvanceHandledRef = useRef(false);
  const isJumpingRef = useRef(false);
  const jumpTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [bouncingStage, setBouncingStage] = useState<{ stageId: number; seq: number } | null>(null);
  const mapReady = true;

  const idleStage = Math.min(unlockedStage, STAGES_PER_LEVEL);
  const initialMascotStage = autoAdvance ? autoAdvance.fromStage : idleStage;
  const [mascotStage, setMascotStage] = useState<number>(initialMascotStage);
  const mascotStageRef = useRef<number>(initialMascotStage);
  const prevLevelRef = useRef<number>(level);
  const prevUnlockedRef = useRef<number>(unlockedStage);

  useEffect(() => {
    if (autoAdvance) return;
    if (prevLevelRef.current !== level || prevUnlockedRef.current !== unlockedStage) {
      prevLevelRef.current = level;
      prevUnlockedRef.current = unlockedStage;
      mascotStageRef.current = idleStage;
      setMascotStage(idleStage);
    }
  }, [autoAdvance, level, unlockedStage, idleStage]);

  const getStageCoords = useCallback((stageId: number) => {
    const x = getSagaOffset(stageId);
    const rowY = rowYRef.current[stageId];
    if (rowY !== undefined) {
      const nodeY = nodeAreaYRef.current[stageId] ?? 0;
      const boxY = boxOffsetYRef.current[stageId] ?? 0;
      return { x, y: rowY + nodeY + boxY - 76 };
    }
    let banners = 0;
    for (let s = 1; s <= stageId; s++) {
      if (getZoneHeader(s)) banners += 1;
    }
    return { x, y: (stageId - 1) * 108 + banners * 46 - 48 };
  }, []);

  const syncMascotIfIdle = useCallback(
    (stageId: number) => {
      if (stageId !== mascotStageRef.current || isJumpingRef.current || autoAdvance) return;
      const coords = getStageCoords(stageId);
      mascotX.set(coords.x);
      mascotY.set(coords.y);
    },
    [autoAdvance, getStageCoords, mascotX, mascotY]
  );

  useEffect(() => {
    return () => {
      jumpTimersRef.current.forEach((id) => clearTimeout(id));
      jumpTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (isJumpingRef.current || autoAdvance) return;
    const coords = getStageCoords(mascotStage);
    mascotX.set(coords.x);
    mascotY.set(coords.y);
    mascotBobY.set(
      withRepeat(
        withSequence(
          withTiming(-6, { duration: 650, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 650, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, [mascotStage, autoAdvance, getStageCoords, mascotX, mascotY, mascotBobY]);

  useEffect(() => {
    if (!mapReady) return;
    const timer = setTimeout(() => {
      if (level <= 1) {
        levelStripRef.current?.scrollToOffset({ offset: 0, animated: true });
      } else {
        levelStripRef.current?.scrollToIndex({
          index: Math.max(0, level - 1),
          animated: true,
          viewPosition: 0.5,
        });
      }

      const focusStage = autoAdvance
        ? autoAdvance.nextLevel === level
          ? autoAdvance.nextStage
          : autoAdvance.fromStage
        : mascotStage;
      if (focusStage <= 1) {
        sagaScrollRef.current?.scrollTo({ y: 0, animated: true });
      } else {
        const target = getStageCoords(focusStage);
        sagaScrollRef.current?.scrollTo({ y: Math.max(0, target.y - 180), animated: true });
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [mapReady, level, mascotStage, autoAdvance, getStageCoords]);

  const mapFadeStyle = useAnimatedStyle(() => ({
    flex: 1,
    opacity: mapFade.value,
  }));

  const switchLevel = (targetLevel: number) => {
    if (targetLevel < 1 || targetLevel > TOTAL_LEVELS) return;
    if (targetLevel > unlockedLevel) {
      if (hapticsEnabled) Haptics.selectionAsync();
      playSoundEffect('error', soundEnabled);
      return;
    }
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    setCurrentLevel(targetLevel, mode);
    navigation.setParams({ mode, level: targetLevel });
  };

  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1.1, { duration: 750 }), withTiming(1, { duration: 750 })),
      -1,
      true
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const mascotAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: mascotX.value },
      { translateY: mascotY.value + mascotBobY.value },
      { scale: mascotScale.value },
      { rotate: `${mascotRot.value}deg` },
    ],
  }));

  const launchStage = useCallback(
    (targetLevel: number, targetStage: number, useReplace = false) => {
      const go = useReplace ? navigation.replace : navigation.navigate;
      if (mode === 'matchstick') {
        go('Gameplay', { level: targetLevel, stageId: targetStage });
      } else if (mode === 'spark') {
        go('SparkPuzzle', { level: targetLevel, stageId: targetStage });
      } else if (mode === 'fireleap') {
        go('FireLeapPuzzle', { level: targetLevel, stageId: targetStage });
      } else if (mode === 'sparkjump') {
        go('SparkJumpPuzzle', { level: targetLevel, stageId: targetStage });
      } else if (mode === 'sparkpattern') {
        go('SparkPatternPuzzle', { level: targetLevel, stageId: targetStage });
      } else {
        go('SparkReflexPuzzle', { level: targetLevel, stageId: targetStage });
      }
    },
    [mode, navigation]
  );

  useEffect(() => {
    if (!mapReady || !autoAdvance || autoAdvanceHandledRef.current) return;
    autoAdvanceHandledRef.current = true;
    mascotBobY.set(0);

    const sameLevelStep =
      autoAdvance.nextLevel === level && autoAdvance.nextStage === autoAdvance.fromStage + 1;

    const initTimer = setTimeout(() => {
      const fromCoords = getStageCoords(autoAdvance.fromStage);
      const toCoords = sameLevelStep
        ? getStageCoords(autoAdvance.nextStage)
        : { x: fromCoords.x, y: fromCoords.y - 54 };

      const peakY = Math.min(fromCoords.y, toCoords.y) - 58;
      const tilt = toCoords.x > fromCoords.x ? 14 : toCoords.x < fromCoords.x ? -14 : 0;

      mascotX.set(fromCoords.x);
      mascotY.set(fromCoords.y);
      mascotScale.set(1);
      mascotRot.set(0);

      playSoundEffect('jump', soundEnabled);
      mascotX.set(withTiming(toCoords.x, { duration: 1150, easing: Easing.inOut(Easing.quad) }));
      mascotY.set(
        withSequence(
          withTiming(peakY, { duration: 480, easing: Easing.out(Easing.quad) }),
          withTiming(toCoords.y, { duration: 670, easing: Easing.in(Easing.quad) }),
          withTiming(toCoords.y - 12, { duration: 160 }),
          withTiming(toCoords.y, { duration: 160 })
        )
      );
      mascotScale.set(
        withSequence(
          withTiming(1.26, { duration: 480 }),
          withTiming(0.86, { duration: 670 }),
          withTiming(1.08, { duration: 160 }),
          withTiming(1, { duration: 160 })
        )
      );
      mascotRot.set(
        withSequence(
          withTiming(tilt, { duration: 420 }),
          withTiming(0, { duration: 730 })
        )
      );
    }, 150);

    const landSoundTimer = setTimeout(() => {
      playSoundEffect('coin', soundEnabled);
      if (sameLevelStep) {
        mascotStageRef.current = autoAdvance.nextStage;
        setMascotStage(autoAdvance.nextStage);
        setBouncingStage({ stageId: autoAdvance.nextStage, seq: 1 });
      }
    }, 1300);

    const timer = setTimeout(() => {
      launchStage(autoAdvance.nextLevel, autoAdvance.nextStage, true);
    }, 1950);

    return () => {
      clearTimeout(initTimer);
      clearTimeout(landSoundTimer);
      clearTimeout(timer);
    };
  }, [mapReady, autoAdvance, level, soundEnabled, launchStage, getStageCoords, mascotX, mascotY, mascotBobY, mascotScale, mascotRot]);

  const handleStagePress = (stageId: number) => {
    if (autoAdvance || isJumpingRef.current) return;
    const isMatchstick = mode === 'matchstick';
    const playableStage = isMatchstick ? getStage(level, stageId) : true;
    const isUnlocked = stageId <= unlockedStage && Boolean(playableStage);

    if (!isUnlocked) {
      if (hapticsEnabled) Haptics.selectionAsync();
      playSoundEffect('error', soundEnabled);
      return;
    }

    const fromStage = mascotStageRef.current;
    const hops: number[] = [];
    if (stageId === fromStage) {
      hops.push(fromStage, fromStage);
    } else {
      const dir = stageId > fromStage ? 1 : -1;
      for (let s = fromStage; s !== stageId + dir; s += dir) {
        hops.push(s);
      }
    }

    isJumpingRef.current = true;
    mascotBobY.set(0);
    jumpTimersRef.current.forEach((id) => clearTimeout(id));
    jumpTimersRef.current = [];

    const totalHops = hops.length - 1;
    const hopDuration = 440;
    const pauseDuration = 80;
    const hopInterval = hopDuration + pauseDuration;
    const upDur = Math.round(hopDuration * 0.45);
    const downDur = hopDuration - upDur;

    const startCoords = getStageCoords(hops[0]);
    mascotX.set(startCoords.x);
    mascotY.set(startCoords.y);
    mascotScale.set(1);
    mascotRot.set(0);

    const xAnims: number[] = [];
    const yAnims: number[] = [];
    const scaleAnims: number[] = [];
    const rotAnims: number[] = [];

    for (let i = 0; i < totalHops; i++) {
      const fromS = hops[i];
      const toS = hops[i + 1];
      const cFrom = getStageCoords(fromS);
      const cTo = getStageCoords(toS);
      const peakY = Math.min(cFrom.y, cTo.y) - 56;
      const tilt = cTo.x > cFrom.x ? 14 : cTo.x < cFrom.x ? -14 : 0;

      xAnims.push(
        withTiming(cTo.x, { duration: hopDuration, easing: Easing.inOut(Easing.quad) }),
        withTiming(cTo.x, { duration: pauseDuration })
      );
      yAnims.push(
        withTiming(peakY, { duration: upDur, easing: Easing.out(Easing.quad) }),
        withTiming(cTo.y, { duration: downDur, easing: Easing.in(Easing.quad) }),
        withTiming(cTo.y, { duration: pauseDuration })
      );
      scaleAnims.push(
        withTiming(1.24, { duration: upDur }),
        withTiming(0.84, { duration: downDur }),
        withTiming(1, { duration: pauseDuration })
      );
      rotAnims.push(
        withTiming(tilt, { duration: upDur }),
        withTiming(0, { duration: downDur }),
        withTiming(0, { duration: pauseDuration })
      );

      const startAt = i * hopInterval;
      const tSound = setTimeout(() => {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        playSoundEffect('jump', soundEnabled);
        sagaScrollRef.current?.scrollTo({
          y: Math.max(0, cTo.y - 220),
          animated: true,
        });
      }, startAt);

      const tBounce = setTimeout(() => {
        setBouncingStage({ stageId: toS, seq: i + 1 });
      }, startAt + hopDuration);

      jumpTimersRef.current.push(tSound, tBounce);
    }

    mascotX.set(xAnims.length === 1 ? xAnims[0] : withSequence(...xAnims));
    mascotY.set(yAnims.length === 1 ? yAnims[0] : withSequence(...yAnims));
    mascotScale.set(scaleAnims.length === 1 ? scaleAnims[0] : withSequence(...scaleAnims));
    mascotRot.set(rotAnims.length === 1 ? rotAnims[0] : withSequence(...rotAnims));

    const endAt = (totalHops - 1) * hopInterval + hopDuration;
    const tCoin = setTimeout(() => {
      playSoundEffect('coin', soundEnabled);
      mascotStageRef.current = stageId;
      setMascotStage(stageId);
    }, endAt);

    const tLaunch = setTimeout(() => {
      isJumpingRef.current = false;
      launchStage(level, stageId, false);
    }, endAt + 480);

    jumpTimersRef.current.push(tCoin, tLaunch);
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: darkModeEnabled ? theme.darkBg : theme.bgTint },
      ]}
      edges={['top', 'bottom']}
    >
      <AnimatedBackground />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            playSoundEffect('tap', soundEnabled);
            navigation.goBack();
          }}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={24} color={_themeColors.textPrimary} />
        </Pressable>

        <View style={styles.titleBlock}>
          <View style={[styles.modeBadgeRow, { backgroundColor: theme.accent }]}>
            <Ionicons name={theme.icon} size={11} color={_themeColors.white} />
            <Text style={styles.modeCaption}>{theme.label}</Text>
          </View>
          <Text style={[styles.levelTitle, { color: theme.accent }]}>
            {t.level} {level}/{TOTAL_LEVELS}
          </Text>
          <Text style={styles.progressCounter}>
            {completedCount}/{STAGES_PER_LEVEL} Stages • ★ {levelPoints} Pts
          </Text>
        </View>

        <View style={styles.statusBadges}>
          <View style={styles.coinPill}>
            <Ionicons name="star" size={13} color={_themeColors.matchWoodShadow} />
            <Text style={styles.badgePillText}>{coins}</Text>
          </View>
          <View style={styles.badgePill}>
            <Ionicons name="bulb" size={14} color="#2C241E" />
            <Text style={[styles.badgePillText, { color: '#2C241E' }]}>{hintsRemaining}</Text>
          </View>
        </View>
      </View>

      {/* Inline Horizontal 1–100 Level Strip (No Modal) */}
      <View style={styles.levelStripWrapper}>
        <FlatList
          ref={levelStripRef}
          horizontal
          data={ALL_LEVEL_NUMBERS}
          keyExtractor={(item) => String(item)}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.levelStripContent}
          onScrollToIndexFailed={(info) => {
            levelStripRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: false,
            });
            setTimeout(() => {
              levelStripRef.current?.scrollToIndex({
                index: info.index,
                animated: true,
                viewPosition: 0.5,
              });
            }, 80);
          }}
          renderItem={({ item: lvl }) => {
            const lvlStats = getLevelStats(lvl, mode);
            const lvlPoints =
              lvlStats.completedCount * 25 + (lvlStats.completedCount >= STAGES_PER_LEVEL ? 250 : 0);
            const isLvlUnlocked = lvl <= unlockedLevel;
            const isLvlSelected = lvl === level;
            return (
              <Pressable
                onPress={() => switchLevel(lvl)}
                style={({ pressed }) => [
                  styles.levelPill,
                  isLvlSelected && {
                    backgroundColor: theme.accent,
                    borderColor: theme.accent,
                    transform: [{ scale: 1.06 }],
                  },
                  !isLvlUnlocked && styles.levelPillLocked,
                  pressed && isLvlUnlocked && styles.nodePressed,
                ]}
              >
                <View style={styles.levelPillTop}>
                  <Text
                    style={[
                      styles.levelPillNum,
                      isLvlSelected && { color: _themeColors.white },
                      !isLvlUnlocked && { color: _themeColors.lockedText },
                    ]}
                  >
                    L{lvl}
                  </Text>
                  {!isLvlUnlocked && (
                    <Ionicons name="lock-closed" size={10} color={_themeColors.lockedText} />
                  )}
                </View>
                <Text
                  style={[
                    styles.levelPillSub,
                    isLvlSelected && { color: 'rgba(255,255,255,0.9)' },
                    !isLvlUnlocked && { color: _themeColors.lockedText },
                  ]}
                >
                  {lvlStats.completedCount}/50 • ★{lvlPoints}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {autoAdvance && (
        <View
          style={{
            marginHorizontal: 14,
            marginTop: 8,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 14,
            backgroundColor: theme.accent,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Ionicons name="sparkles" size={16} color="#FFFFFF" />
          <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.6 }}>
            {autoAdvance.nextStage === 1
              ? `LEVEL ${autoAdvance.nextLevel} UNLOCKED! STARTING STAGE 1...`
              : `STAGE ${autoAdvance.fromStage} CLEARED! STARTING STAGE ${autoAdvance.nextStage}...`}
          </Text>
        </View>
      )}

      {/* Candy Crush-style Winding Saga Map */}
      <View
        style={{
          marginHorizontal: 14,
          marginTop: 4,
          marginBottom: 4,
          borderRadius: 16,
          borderWidth: 1.5,
          borderBottomWidth: 4,
          borderColor: theme.accent,
          backgroundColor: darkModeEnabled ? 'rgba(20, 12, 46, 0.78)' : '#FFFFFF',
          paddingHorizontal: 12,
          paddingVertical: 9,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          overflow: 'hidden',
        }}
      >
        <CardSparkParticles color={theme.accent} isDark={darkModeEnabled} />
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: darkModeEnabled ? `${theme.accent}22` : `${theme.accent}14`,
            borderWidth: 1.5,
            borderColor: theme.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <StageGameArtwork modeName={theme.label} accent={theme.accent} size={44} />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '900',
              color: darkModeEnabled ? '#FFFFFF' : '#1E103C',
              letterSpacing: 0.5,
            }}
            numberOfLines={1}
          >
            {theme.label}
          </Text>
          <Text
            style={{
              fontSize: 11,
              fontWeight: '600',
              color: darkModeEnabled ? theme.pathColor : theme.accent,
            }}
            numberOfLines={1}
          >
            {theme.tagline}
          </Text>
        </View>
        <Pressable
          onPress={() => launchStage(level, unlockedStage, false)}
          style={({ pressed }) => [
            {
              backgroundColor: theme.accent,
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 999,
              borderBottomWidth: 3,
              borderBottomColor: 'rgba(0,0,0,0.3)',
            },
            pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
          ]}
        >
          <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#FFFFFF' }}>
            PLAY #{unlockedStage}
          </Text>
        </Pressable>
      </View>

      <Animated.View style={mapFadeStyle}>
        <ScrollView
          ref={sagaScrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.sagaContent, { position: 'relative' }]}
        >
          {STAGE_NUMBERS.map((stageId) => {
          const completedColor = completedStages[stageId];
          const isCompleted = Boolean(completedColor);
          const isUnlocked = stageId <= unlockedStage;
          const isCurrent = stageId === unlockedStage && !isCompleted;
          const isMilestone = (MILESTONE_HINT_STAGES as readonly number[]).includes(stageId);
          const zone = getZoneHeader(stageId);

          const offset = getSagaOffset(stageId);
          const nextOffset = stageId < STAGES_PER_LEVEL ? getSagaOffset(stageId + 1) : offset;

          const nodeBg = isCompleted
            ? completedColor
            : isCurrent
              ? theme.accent
              : isUnlocked
                ? _themeColors.unlockedTile
                : _themeColors.lockedTile;

          const nodeBorder = isCompleted
            ? 'rgba(0,0,0,0.22)'
            : isCurrent
              ? _themeColors.hintYellow
              : isUnlocked
                ? theme.pathColor
                : '#737373';

          const textColor =
            isCompleted || isCurrent
              ? _themeColors.white
              : isUnlocked
                ? _themeColors.textPrimary
                : _themeColors.lockedText;

          const bounceSeq = bouncingStage && bouncingStage.stageId === stageId ? bouncingStage.seq : 0;

          return (
            <View
              key={stageId}
              style={styles.sagaRow}
              onLayout={(e) => {
                rowYRef.current[stageId] = e.nativeEvent.layout.y;
                syncMascotIfIdle(stageId);
              }}
            >
              {zone && (
                <View style={[styles.zoneBanner, { borderColor: zone.color }]}>
                  <View style={[styles.zoneDot, { backgroundColor: zone.color }]} />
                  <Text style={styles.zoneText}>{zone.title}</Text>
                </View>
              )}

              <View
                style={styles.nodeStageArea}
                onLayout={(e) => {
                  nodeAreaYRef.current[stageId] = e.nativeEvent.layout.y;
                  syncMascotIfIdle(stageId);
                }}
              >
                {/* 3D Stairs & Stepping Stones to Next Stage (pure Views for instant mount) */}
                {stageId < STAGES_PER_LEVEL && (
                  <View pointerEvents="none" style={[styles.pathSvgBox, { width: 240, height: 56 }]}>
                    {[0.18, 0.42, 0.66, 0.88].map((tStep, idx) => {
                      const sx = offset + (nextOffset - offset) * tStep;
                      const sy = tStep * 44;
                      const stepW = idx % 2 === 0 ? 28 : 22;
                      return (
                        <View
                          key={idx}
                          style={{
                            position: 'absolute',
                            left: 120 + sx - stepW / 2,
                            top: sy,
                            width: stepW,
                            height: 11,
                            borderRadius: 5,
                            backgroundColor: isCompleted ? theme.pathColor : _themeColors.ghostSlot,
                            borderBottomWidth: 3,
                            borderBottomColor: isCompleted ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.16)',
                            borderTopWidth: 1.5,
                            borderTopColor: 'rgba(255,255,255,0.45)',
                          }}
                        />
                      );
                    })}
                  </View>
                )}

                <View style={{ transform: [{ translateX: offset }], position: 'relative' }}>
                  {isCurrent && (
                    <View style={styles.playTag}>
                      <Text style={styles.playTagText}>PLAY</Text>
                    </View>
                  )}

                  <View
                    onLayout={(e) => {
                      boxOffsetYRef.current[stageId] = e.nativeEvent.layout.y;
                      syncMascotIfIdle(stageId);
                    }}
                  >
                    <StageBoxBounce bounceSeq={bounceSeq} isCurrent={isCurrent} pulseStyle={pulseStyle}>
                    <Pressable
                      onPress={() => handleStagePress(stageId)}
                      style={({ pressed }) => [
                        styles.sagaNode,
                        {
                          backgroundColor: nodeBg,
                          borderColor: nodeBorder,
                          borderRadius: theme.nodeRadius,
                        },
                        isCurrent && styles.sagaNodeCurrent,
                        pressed && isUnlocked && styles.nodePressed,
                      ]}
                    >
                      <Text style={[styles.nodeNumber, { color: textColor }]}>{stageId}</Text>

                      {isCompleted && (
                        <>
                          <View style={styles.starsRow}>
                            <Ionicons name="star" size={9} color="#FFE066" />
                            <Ionicons name="star" size={11} color="#FFE066" />
                            <Ionicons name="star" size={9} color="#FFE066" />
                          </View>
                          <Text style={styles.nodePtsText}>+25 ★</Text>
                        </>
                      )}

                      {!isUnlocked && (
                        <Ionicons
                          name="lock-closed"
                          size={11}
                          color={_themeColors.lockedText}
                          style={styles.lockSmall}
                        />
                      )}
                    </Pressable>
                    </StageBoxBounce>
                  </View>

                  {isMilestone && (
                    <View style={styles.giftBadge}>
                      <Ionicons name="gift" size={11} color={_themeColors.white} />
                      <Text style={styles.giftBadgeText}>HINT</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          );
          })}

          {/* Single Continuous Fire Mascot Overlay */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                alignSelf: 'center',
                zIndex: 100,
              },
              mascotAnimStyle,
            ]}
          >
            <MatchstickFireMascot />
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
    gap: 6,
  },
  backBtn: {
    width: 36,
    height: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  titleBlock: {
    alignItems: 'center',
    flexShrink: 1,
  },
  modeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginBottom: 3,
  },
  modeCaption: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: 1,
  },
  levelTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.8,
  },
  levelStripWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
    paddingVertical: 10,
  },
  levelStripContent: {
    paddingHorizontal: 14,
    gap: 8,
  },
  levelPill: {
    minWidth: 60,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  levelPillLocked: {
    backgroundColor: COLORS.lockedTile,
    borderColor: '#737373',
  },
  levelPillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  levelPillNum: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  levelPillSub: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  progressCounter: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  nodePtsText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.28)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 2,
  },
  statusBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.unlockedBorder,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.hintYellow,
    borderBottomWidth: 4,
    borderBottomColor: COLORS.hintYellowDark,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  badgePillText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sagaContent: {
    paddingTop: 14,
    paddingBottom: 46,
    paddingHorizontal: 18,
  },
  sagaRow: {
    alignItems: 'center',
  },
  zoneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    marginTop: 10,
    marginBottom: 18,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 4,
  },
  zoneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  zoneText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1,
  },
  nodeStageArea: {
    alignItems: 'center',
    marginBottom: 42,
  },
  pathSvgBox: {
    position: 'absolute',
    top: 58,
    alignItems: 'center',
  },
  playTag: {
    alignSelf: 'center',
    backgroundColor: COLORS.hintYellow,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  playTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  sagaNode: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderBottomWidth: 9,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 7,
  },
  sagaNodeCurrent: {
    shadowColor: COLORS.accentRed,
    shadowOpacity: 0.42,
    shadowRadius: 10,
    elevation: 9,
  },
  nodePressed: {
    transform: [{ scale: 0.93 }],
    opacity: 0.88,
  },
  nodeNumber: {
    fontSize: 21,
    fontWeight: '900',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0,0,0,0.28)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    marginTop: 2,
  },
  lockSmall: {
    marginTop: 1,
  },
  giftBadge: {
    position: 'absolute',
    right: -28,
    top: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  giftBadgeText: {
    color: COLORS.white,
    fontSize: 8,
    fontWeight: '900',
  },
});
