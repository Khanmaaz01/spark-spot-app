import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar, InterstitialAdModal, useAdConfig } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  FirstStageGuideBanner,
  RoundCompleteOverlay,
  StageStartModal,
  TimerBadge,
  TutorialHandSvg,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { HintButton } from '../components/HintButton';
import { TopHUD } from '../components/TopHUD';
import { useGame } from '../context/GameContext';
import {
  IgniteCell,
  generateMatchIgniteRound,
  rotateDirs,
  simulateFireSpread,
} from '../data/matchIgnitePuzzles';
import { MAX_ATTEMPTS, STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';
import { useResponsive } from '../utils/responsive';

type Props = NativeStackScreenProps<RootStackParamList, 'Gameplay'>;

const ROUNDS_PER_STAGE = 4;

function getRoundSeconds(size: number, level: number, roundIndex: number): number {
  const base = size <= 3 ? 28 : size === 4 ? 35 : size === 5 ? 42 : 48;
  return Math.max(20, base - Math.floor(level / 8) - roundIndex * 2);
}

const ARM_COORDS: { x2: number; y2: number; tipX: number; tipY: number }[] = [
  { x2: 50, y2: 0, tipX: 50, tipY: 14 }, // 0: UP
  { x2: 100, y2: 50, tipX: 86, tipY: 50 }, // 1: RIGHT
  { x2: 50, y2: 100, tipX: 50, tipY: 86 }, // 2: DOWN
  { x2: 0, y2: 50, tipX: 14, tipY: 50 }, // 3: LEFT
];

interface MatchTileProps {
  cell: IgniteCell;
  rowIndex: number;
  colIndex: number;
  cellSize: number;
  isLit: boolean;
  isHinted: boolean;
  isDark: boolean;
  onPress: () => void;
}

const AnimatedTornadoTile: React.FC<{
  cellSize: number;
  isDark: boolean;
}> = ({ cellSize, isDark }) => {
  const twist = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    twist.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 480, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 480, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
    spin.value = withRepeat(
      withTiming(360, { duration: 950, easing: Easing.linear }),
      -1,
      false
    );
  }, [twist, spin]);

  const funnelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -2.5 + twist.value * 5 },
      { skewX: `${-5 + twist.value * 10}deg` },
      { scaleY: 0.96 + twist.value * 0.06 },
    ],
  }));

  const vortexSpinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const size = Math.round(cellSize * 0.78);
  const c1 = isDark ? '#BAE6FD' : '#0284C7';
  const c2 = isDark ? '#7DD3FC' : '#0EA5E9';
  const c3 = isDark ? '#38BDF8' : '#0369A1';

  return (
    <View
      style={{
        width: cellSize,
        height: cellSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Spinning outer wind orbit */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: size,
            height: size,
            alignItems: 'center',
            justifyContent: 'center',
          },
          vortexSpinStyle,
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Path
            d="M14 22 A20 20 0 0 1 48 16"
            stroke={c2}
            strokeWidth={2.2}
            strokeLinecap="round"
            fill="none"
            opacity={0.7}
          />
          <Path
            d="M50 42 A20 20 0 0 1 16 48"
            stroke={c1}
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
            opacity={0.65}
          />
          <Circle cx={12} cy={30} r={2.2} fill={c1} opacity={0.85} />
          <Circle cx={52} cy={34} r={2} fill={c2} opacity={0.85} />
        </Svg>
      </Animated.View>

      {/* Twisting 3D Tornado Funnel */}
      <Animated.View style={funnelStyle}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {/* Ground dust shadow */}
          <Ellipse cx={32} cy={56} rx={12} ry={3.5} fill={c3} opacity={0.35} />
          {/* Top storm cloud swirl */}
          <Ellipse cx={32} cy={14} rx={21} ry={6.5} fill={c3} opacity={0.55} />
          <Ellipse cx={32} cy={13.5} rx={18} ry={5} fill="none" stroke={c1} strokeWidth={3} />
          {/* Funnel Ring 2 */}
          <Path
            d="M16 22 Q32 27 48 22"
            stroke={c2}
            strokeWidth={4.2}
            strokeLinecap="round"
            fill="none"
          />
          {/* Funnel Ring 3 */}
          <Path
            d="M20 30 Q32 35 44 30"
            stroke={c1}
            strokeWidth={3.8}
            strokeLinecap="round"
            fill="none"
          />
          {/* Funnel Ring 4 */}
          <Path
            d="M24 38 Q32 42 40 38"
            stroke={c2}
            strokeWidth={3.4}
            strokeLinecap="round"
            fill="none"
          />
          {/* Funnel Ring 5 */}
          <Path
            d="M27 45 Q32 48.5 37 45"
            stroke={c1}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
          {/* Tail tip */}
          <Path
            d="M30 51 Q32 54.5 34 51"
            stroke={c2}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
};

const MatchTileInner: React.FC<MatchTileProps> = ({
  cell,
  rowIndex,
  colIndex,
  cellSize,
  isLit,
  isHinted,
  isDark,
  onPress,
}) => {
  const dirs = useMemo(
    () => rotateDirs(cell.baseDirs, cell.rotation),
    [cell.baseDirs, cell.rotation]
  );
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (cell.kind === 'start' || (cell.kind === 'target' && isLit)) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.07, { duration: 750, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.97, { duration: 750, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      pulse.value = 1;
    }
  }, [cell.kind, isLit, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  if (cell.kind === 'water') {
    return <AnimatedTornadoTile cellSize={cellSize} isDark={isDark} />;
  }

  const woodColor = isLit ? '#FFB74D' : isDark ? '#D7A86E' : '#C98E4B';
  const woodShadow = isLit ? '#E65100' : isDark ? '#8D5B2B' : '#8D5B2B';
  const headColor = isLit ? '#FFAB00' : '#E53935';

  return (
    <Pressable
      onPressIn={onPress}
      hitSlop={6}
      disabled={!cell.rotatable}
      style={({ pressed }) => [
        {
          width: cellSize,
          height: cellSize,
          backgroundColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed && cell.rotatable ? 0.92 : 1 }],
        },
      ]}
    >
      <Animated.View style={pulseStyle}>
      <Svg width={cellSize} height={cellSize} viewBox="0 0 100 100">
        {isHinted && (
          <Circle cx="50" cy="50" r="36" fill="rgba(255, 193, 7, 0.26)" />
        )}
        {isLit && cell.kind === 'stick' && (
          <Circle cx="50" cy="50" r="24" fill="rgba(255, 109, 0, 0.20)" />
        )}
        {/* Matchstick arms */}
        {dirs.map((active, d) => {
          if (!active) return null;
          const arm = ARM_COORDS[d];
          return (
            <React.Fragment key={d}>
              {/* 3D shadow */}
              <Line
                x1="50"
                y1="53"
                x2={arm.x2}
                y2={arm.y2 + 3}
                stroke={woodShadow}
                strokeWidth="12"
                strokeLinecap="round"
                opacity={0.45}
              />
              {/* Wooden shaft */}
              <Line
                x1="50"
                y1="50"
                x2={arm.x2}
                y2={arm.y2}
                stroke={woodColor}
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* Match tip */}
              {cell.kind === 'stick' && (
                <Circle cx={arm.tipX} cy={arm.tipY} r="7.5" fill={headColor} />
              )}
            </React.Fragment>
          );
        })}

        {/* Center hub */}
        {cell.kind === 'stick' && (
          <>
            <Circle cx="50" cy="50" r="11" fill={woodColor} />
            <Circle
              cx="50"
              cy="50"
              r="6"
              fill={isLit ? '#FF6D00' : isDark ? '#5C3A1E' : '#A66E38'}
            />
          </>
        )}

        {/* Starter Flame Matchbox Hub */}
        {cell.kind === 'start' && (
          <>
            <Circle cx="50" cy="50" r="24" fill="#FF6D00" opacity={0.22} />
            <Circle cx="50" cy="50" r="17" fill="#E65100" />
            <Path
              d="M50 28 C58 38 62 46 58 55 C55 61 45 61 42 55 C38 46 42 38 50 28 Z"
              fill="#FFCA28"
            />
            <Path
              d="M50 38 C54 44 55 49 53 54 C51 57 49 57 47 54 C45 49 46 44 50 38 Z"
              fill="#FFF8E1"
            />
          </>
        )}

        {/* Target White Candle (Large 3D) */}
        {cell.kind === 'target' && (
          <>
            <Circle
              cx="50"
              cy="52"
              r="34"
              fill={isLit ? '#FFB300' : '#FFFFFF'}
              opacity={isLit ? 0.36 : 0.15}
            />
            {/* Candle base shadow */}
            <Rect
              x="26"
              y="76"
              width="48"
              height="8"
              rx="4"
              fill="#94A3B8"
              opacity={0.78}
            />
            {/* White candle body */}
            <Rect
              x="30"
              y="34"
              width="40"
              height="44"
              rx="7"
              fill="#FFFFFF"
              stroke={isLit ? '#FDE047' : '#CBD5E1'}
              strokeWidth="2.6"
            />
            {/* 3D shading strip */}
            <Rect
              x="59"
              y="37"
              width="8"
              height="38"
              rx="3"
              fill="#E2E8F0"
            />
            {/* Melted wax drip */}
            <Path
              d="M32 37 Q39 43 43 36 Q48 46 53 37 Q59 42 68 37"
              stroke="#E2E8F0"
              strokeWidth="3.2"
              fill="none"
              strokeLinecap="round"
            />
            {/* Candle wick */}
            <Line
              x1="50"
              y1="34"
              x2="50"
              y2="24"
              stroke={isLit ? '#F59E0B' : '#334155'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Flame when lit */}
            {isLit && (
              <>
                <Path
                  d="M50 4 C59 14 62 22 57 29 C54 33 46 33 43 29 C38 22 41 14 50 4 Z"
                  fill="#FF8F00"
                />
                <Path
                  d="M50 11 C55 17 56 23 53 27 C51 29 49 29 47 27 C44 23 45 17 50 11 Z"
                  fill="#FFF59D"
                />
              </>
            )}
          </>
        )}
      </Svg>
      </Animated.View>
      {isHinted && cell.rotatable && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: '46%',
            left: '40%',
          }}
        >
          <TutorialHandSvg size={32} />
        </View>
      )}
    </Pressable>
  );
};

const MatchTile = React.memo(MatchTileInner);

export const GameplayScreen: React.FC<Props> = ({ navigation, route }) => {
  return (
    <GameplayContent
      key={`${route.params.level}_${route.params.stageId}`}
      navigation={navigation}
      route={route}
    />
  );
};

const GameplayContent: React.FC<Props> = ({ navigation, route }) => {
  const { level, stageId } = route.params;
  const { width, height, isTabletOrUnfolded, isCoverOrCompact, maxContainerWidth } = useResponsive();
  const {
    colors,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    consumeHint,
    completeStage,
  } = useGame();
  const isDark = colors.background === '#0E0821';
  const { adsEnabled, interstitialEveryN } = useAdConfig();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [showStartModal, setShowStartModal] = useState(true);
  const [roundIndex, setRoundIndex] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [rotationsUsed, setRotationsUsed] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [showRoundComplete, setShowRoundComplete] = useState(false);
  const [showClearStamp, setShowClearStamp] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [hintedCoord, setHintedCoord] = useState<string | null>(null);
  const [guideSkipped, setGuideSkipped] = useState(false);

  const [grid, setGrid] = useState<IgniteCell[][]>(
    () => generateMatchIgniteRound(level, stageId, 0).grid
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    getRoundSeconds(generateMatchIgniteRound(level, stageId, 0).size, level, 0)
  );
  const [isIgniting, setIsIgniting] = useState(false);
  const [litWave, setLitWave] = useState<number[][] | null>(null);
  const [visibleWave, setVisibleWave] = useState<number>(-1);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const isPlayingRound =
    !showStartModal &&
    !showClearStamp &&
    !showFailedModal &&
    !showRoundComplete &&
    !showExitConfirm &&
    !isIgniting;

  useEffect(() => {
    if (!isPlayingRound) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playSoundEffect('error', soundEnabled);
          setFailedAttempts((f) => {
            const nextF = f + 1;
            if (nextF >= MAX_ATTEMPTS) {
              setShowFailedModal(true);
            } else {
              setStatusMessage('Time up! Lost 1 Heart — hurry!');
            }
            return nextF;
          });
          return getRoundSeconds(grid.length || 4, level, roundIndex);
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [grid.length, isPlayingRound, level, roundIndex, soundEnabled]);

  usePreventSystemBack(!showClearStamp && !showFailedModal);

  const loadRound = useCallback(
    (targetRound: number) => {
      clearTimers();
      const generated = generateMatchIgniteRound(level, stageId, targetRound);
      setGrid(generated.grid);
      setSecondsLeft(getRoundSeconds(generated.size, level, targetRound));
      setRoundIndex(targetRound);
      setRotationsUsed(0);
      setIsIgniting(false);
      setLitWave(null);
      setVisibleWave(-1);
      setStatusMessage(null);
      setHintedCoord(null);
    },
    [clearTimers, level, stageId]
  );

  const handleTilePress = useCallback(
    (r: number, c: number) => {
      if (isIgniting || showStartModal || showClearStamp || showFailedModal || showRoundComplete) {
        return;
      }
      const target = grid[r]?.[c];
      if (!target || !target.rotatable) return;

      playSoundEffect('snap', soundEnabled);
      if (hapticsEnabled) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
      }

      setLitWave(null);
      setVisibleWave(-1);
      setStatusMessage(null);
      setHintedCoord(null);
      setRotationsUsed((prev) => prev + 1);
      setGrid((prev) =>
        prev.map((row, ri) =>
          row.map((cell, ci) =>
            ri === r && ci === c ? { ...cell, rotation: (cell.rotation + 1) % 4 } : cell
          )
        )
      );
    },
    [grid, hapticsEnabled, isIgniting, showClearStamp, showFailedModal, showRoundComplete, showStartModal, soundEnabled]
  );

  const handleResetRound = useCallback(() => {
    if (isIgniting) return;
    playSoundEffect('tap', soundEnabled);
    loadRound(roundIndex);
  }, [isIgniting, loadRound, roundIndex, soundEnabled]);

  const handleHint = useCallback(() => {
    if (isIgniting || showStartModal || showClearStamp || showFailedModal) return;
    if (hintsRemaining <= 0) return;

    const flat = grid.flat();
    const candidate = flat.find((cell) => {
      if (!cell.onSolutionPath || !cell.rotatable) return false;
      if (cell.shape === 'straight') {
        return cell.rotation % 2 !== cell.solvedRotation % 2;
      }
      return cell.rotation !== cell.solvedRotation;
    });

    if (!candidate) {
      setStatusMessage('All path matchsticks are aligned! Tap LIGHT CANDLE!');
      return;
    }

    const ok = consumeHint();
    if (!ok) return;

    playSoundEffect('coin', soundEnabled);
    if (hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    }

    setLitWave(null);
    setVisibleWave(-1);
    setHintedCoord(`${candidate.row},${candidate.col}`);
    setGrid((prev) =>
      prev.map((row, ri) =>
        row.map((cell, ci) =>
          ri === candidate.row && ci === candidate.col
            ? { ...cell, rotation: candidate.solvedRotation }
            : cell
        )
      )
    );
    setStatusMessage('Hint aligned a matchstick on the fire path!');
  }, [
    consumeHint,
    grid,
    hapticsEnabled,
    hintsRemaining,
    isIgniting,
    showClearStamp,
    showFailedModal,
    showStartModal,
    soundEnabled,
  ]);

  const handleIgnite = useCallback(() => {
    if (isIgniting || showStartModal || showClearStamp || showFailedModal || showRoundComplete) {
      return;
    }
    clearTimers();
    setIsIgniting(true);
    setStatusMessage(null);
    setHintedCoord(null);

    const sim = simulateFireSpread(grid);
    setLitWave(sim.litWave);
    setVisibleWave(0);
    playSoundEffect('blast', soundEnabled);

    const stepMs = 135;
    for (let w = 1; w <= sim.maxWave; w++) {
      const t = setTimeout(() => {
        setVisibleWave(w);
        if (w % 2 === 1) {
          playSoundEffect('snap', soundEnabled);
        }
      }, w * stepMs);
      timersRef.current.push(t);
    }

    const finishDelay = (sim.maxWave + 1) * stepMs + 220;
    const finishTimer = setTimeout(() => {
      setIsIgniting(false);
      if (sim.allLit) {
        playSoundEffect('clear', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
        }
        if (roundIndex + 1 < ROUNDS_PER_STAGE) {
          setShowRoundComplete(true);
          const nextTimer = setTimeout(() => {
            setShowRoundComplete(false);
            loadRound(roundIndex + 1);
          }, 1100);
          timersRef.current.push(nextTimer);
        } else {
          const result = completeStage(level, stageId, 'matchstick');
          setEarnedCoins(result.earnedCoins);
          setShowClearStamp(true);
        }
      } else {
        playSoundEffect('error', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => { });
        }
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        setStatusMessage(
          `Fire stopped! ${sim.litTargets}/${sim.totalTargets} candles lit. Rotate sticks & retry!`
        );
        if (nextFailed >= MAX_ATTEMPTS) {
          setShowFailedModal(true);
        }
      }
    }, finishDelay);
    timersRef.current.push(finishTimer);
  }, [
    clearTimers,
    completeStage,
    failedAttempts,
    grid,
    hapticsEnabled,
    isIgniting,
    level,
    loadRound,
    roundIndex,
    showClearStamp,
    showFailedModal,
    showRoundComplete,
    showStartModal,
    soundEnabled,
    stageId,
  ]);

  const navigateAfterClear = useCallback(() => {
    const isLastStageInLevel = stageId >= STAGES_PER_LEVEL;
    const nextLevel = isLastStageInLevel ? Math.min(TOTAL_LEVELS, level + 1) : level;
    const nextStage = isLastStageInLevel ? 1 : stageId + 1;
    navigation.replace('StageSelect', {
      mode: 'matchstick',
      level,
      autoAdvance: {
        fromStage: stageId,
        nextLevel,
        nextStage,
      },
    });
  }, [level, navigation, stageId]);

  const handleClaim = useCallback(() => {
    if (adsEnabled && stageId % interstitialEveryN === 0) {
      setShowClearStamp(false);
      setShowInterstitial(true);
      return;
    }
    navigateAfterClear();
  }, [adsEnabled, interstitialEveryN, navigateAfterClear, stageId]);

  const showStageGuide = level === 1 && stageId <= 3 && !guideSkipped;

  const tutorialTargetCoord = useMemo(() => {
    if (!showStageGuide || isIgniting) return null;
    const unaligned = grid.flat().find((cell) => {
      if (!cell.onSolutionPath || !cell.rotatable) return false;
      if (cell.shape === 'straight') return cell.rotation % 2 !== cell.solvedRotation % 2;
      return cell.rotation !== cell.solvedRotation;
    });
    return unaligned ? `${unaligned.row},${unaligned.col}` : 'IGNITE';
  }, [grid, isIgniting, showStageGuide]);

  const gridSize = grid.length || 3;
  const targetCount = useMemo(
    () => grid.flat().filter((c) => c.kind === 'target').length,
    [grid]
  );
  const gap = 0;
  const maxBoardWidth = isTabletOrUnfolded
    ? Math.min(width - 64, height - 380, 520)
    : isCoverOrCompact
      ? Math.min(width - 32, height - 360, 310)
      : Math.min(width - 40, height - 410, 420);
  const cellSize = Math.max(40, Math.floor((maxBoardWidth - gap * (gridSize - 1)) / gridSize));
  const boardActualSize = cellSize * gridSize + gap * (gridSize - 1);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AnimatedBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <TopHUD
          stageId={stageId}
          level={level}
          failedAttempts={failedAttempts}
          onBack={() => setShowExitConfirm(true)}
          onReset={handleResetRound}
          onPause={() => setShowExitConfirm(true)}
        />

        <View style={[styles.content, { maxWidth: maxContainerWidth }]}>
          {/* Round & Info Strip */}
          <View style={styles.infoRow}>
            <View style={styles.pill}>
              <Ionicons name="flame" size={15} color="#FF6D00" />
              <Text style={styles.pillText}>
                Round {roundIndex + 1}/{ROUNDS_PER_STAGE}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="flag" size={15} color="#43A047" />
              <Text style={styles.pillText}>
                Candles: {targetCount}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="refresh" size={15} color={colors.accentRed} />
              <Text style={styles.pillText}>Taps: {rotationsUsed}</Text>
            </View>
            <TimerBadge secondsLeft={secondsLeft} />
          </View>

          <Text style={styles.instruction}>
            Tap matchsticks to rotate and connect the Flame to every Candle!
          </Text>

          <FirstStageGuideBanner
            visible={showStageGuide}
            text={
              tutorialTargetCoord === 'IGNITE'
                ? 'Step 2: Now tap LIGHT CANDLE!'
                : 'Step 1: Tap the glowing matchstick!'
            }
            onSkip={stageId > 1 ? () => setGuideSkipped(true) : undefined}
          />

          {/* Matchstick Grid Board */}
          <View
            style={[
              styles.boardFrame,
              {
                width: boardActualSize + 20,
                height: boardActualSize + 20,
              },
            ]}
          >
            <View style={{ gap }}>
              {grid.map((row, r) => (
                <View key={r} style={{ flexDirection: 'row', gap }}>
                  {row.map((cell, c) => {
                    const waveVal = litWave ? litWave[r][c] : -1;
                    const isLit =
                      cell.kind === 'start' ||
                      (waveVal !== -1 && waveVal <= visibleWave);
                    return (
                      <MatchTile
                        key={`${r}-${c}`}
                        cell={cell}
                        rowIndex={r}
                        colIndex={c}
                        cellSize={cellSize}
                        isLit={isLit}
                        isHinted={
                          hintedCoord === `${r},${c}` || tutorialTargetCoord === `${r},${c}`
                        }
                        isDark={isDark}
                        onPress={() => handleTilePress(r, c)}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>

          {/* Status Feedback */}
          <View style={styles.statusBox}>
            {statusMessage ? (
              <Text style={styles.statusText}>{statusMessage}</Text>
            ) : (
              <Text style={styles.statusSubText} numberOfLines={1} adjustsFontSizeToFit>
                Align sticks from Flame to Candle, then tap LIGHT CANDLE!
              </Text>
            )}
          </View>

          {/* Bottom Action Controls */}
          <View style={styles.controlsRow}>
            <HintButton
              hintsRemaining={hintsRemaining}
              onPress={handleHint}
              disabled={isIgniting}
            />

            <Pressable
              onPress={handleIgnite}
              disabled={isIgniting}
              style={({ pressed }) => [
                styles.igniteBtn,
                isIgniting && styles.igniteBtnDisabled,
                pressed && !isIgniting && styles.igniteBtnPressed,
              ]}
            >
              <Ionicons name="flame" size={20} color="#FFFFFF" />
              <Text
                style={styles.igniteBtnText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {isIgniting ? 'IGNITING...' : 'LIGHT CANDLE!'}
              </Text>
              {tutorialTargetCoord === 'IGNITE' && !isIgniting && (
                <View pointerEvents="none" style={{ position: 'absolute', right: 16, bottom: -10 }}>
                  <TutorialHandSvg size={32} />
                </View>
              )}
            </Pressable>

            <Pressable
              onPress={handleResetRound}
              disabled={isIgniting}
              style={({ pressed }) => [
                styles.resetRoundBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityLabel="Reset round"
            >
              <Ionicons name="refresh" size={24} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>

        <AdBannerBar />

        <StageStartModal
          visible={showStartModal}
          modeName="Spark Match"
          level={level}
          stageId={stageId}
          timeSeconds={secondsLeft}
          roundsLabel="4 Rounds"
          movesLabel={`${gridSize}×${gridSize} Grid`}
          rewardCoins={10 + level * 2}
          onStart={() => setShowStartModal(false)}
          onBack={() => navigation.goBack()}
        />

        <RoundCompleteOverlay
          visible={showRoundComplete}
          completedRound={roundIndex + 1}
          totalRounds={ROUNDS_PER_STAGE}
        />

        <ChallengeFailedModal
          visible={showFailedModal}
          reason="All 3 hearts were used on failed ignitions."
          resourceType="hearts"
          resourceLeft={0}
          maxResource={MAX_ATTEMPTS}
          heartsLeft={0}
          adRewardLabel="+1 Heart"
          onWatchAdHeart={() => {
            setShowFailedModal(false);
            setFailedAttempts(MAX_ATTEMPTS - 1);
            setSecondsLeft(getRoundSeconds(grid.length || 4, level, roundIndex));
            setLitWave(null);
            setVisibleWave(-1);
          }}
          onRetry={() => {
            setShowFailedModal(false);
            setFailedAttempts(0);
            loadRound(0);
          }}
          onExit={() => {
            setShowFailedModal(false);
            navigation.goBack();
          }}
        />

        <ExitConfirmModal
          visible={showExitConfirm}
          onStay={() => setShowExitConfirm(false)}
          onLeave={() => {
            setShowExitConfirm(false);
            navigation.goBack();
          }}
        />

        <ClearStamp
          visible={showClearStamp}
          coinsEarned={earnedCoins}
          level={level}
          stageId={stageId}
          onClaim={handleClaim}
          onBack={() => {
            setShowClearStamp(false);
            navigation.goBack();
          }}
        />

        <InterstitialAdModal
          visible={showInterstitial}
          onClose={() => {
            setShowInterstitial(false);
            navigateAfterClear();
          }}
        />
      </SafeAreaView>
    </View>
  );
};

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    safe: {
      flex: 1,
    },
    content: {
      flex: 1,
      width: '100%',
      alignSelf: 'center',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      flexWrap: 'wrap',
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: colors.unlockedBorder,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      elevation: 2,
    },
    pillText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    instruction: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: 12,
    },
    boardFrame: {
      backgroundColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 6,
    },
    statusBox: {
      minHeight: 28,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 14,
      marginVertical: 4,
    },
    statusText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#FF6D00',
      textAlign: 'center',
    },
    statusSubText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      width: '100%',
      maxWidth: 420,
      paddingTop: 4,
      paddingBottom: 8,
    },
    igniteBtn: {
      flex: 1,
      height: 52,
      borderRadius: 26,
      backgroundColor: '#E65100',
      borderBottomWidth: 6,
      borderBottomColor: '#9A3412',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 12,
      position: 'relative',
      shadowColor: '#E65100',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.38,
      shadowRadius: 8,
      elevation: 6,
    },
    igniteBtnDisabled: {
      opacity: 0.7,
    },
    igniteBtnPressed: {
      transform: [{ scale: 0.97 }],
    },
    igniteBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '800',
      letterSpacing: 0.6,
      flexShrink: 1,
    },
    resetRoundBtn: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 5,
      borderColor: colors.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 3,
    },
  });
