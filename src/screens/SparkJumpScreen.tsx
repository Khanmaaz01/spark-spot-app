import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar, InterstitialAdModal, useAdConfig } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  FirstStageGuideBanner,
  RoundCompleteOverlay,
  StageStartModal,
  TimerBadge,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { HintButton } from '../components/HintButton';
import { ThemedSparkPersonSvg } from '../components/ThemedSparkPersonSvg';
import { TopHUD } from '../components/TopHUD';
import { useGame } from '../context/GameContext';
import { MAX_ATTEMPTS, STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { MatchstickThemeId } from '../utils/playBilling';
import { playSoundEffect } from '../utils/soundEffects';
import { useResponsive } from '../utils/responsive';

type Props = NativeStackScreenProps<RootStackParamList, 'SparkJumpPuzzle'>;

const ROUNDS_PER_STAGE = 4;

type RoundMechanic = 'tilt_basic' | 'tilt_swap' | 'tilt_water' | 'tilt_blitz';

const SIMILAR_THEME_GROUPS: MatchstickThemeId[][] = [
  ['classic', 'sunset', 'gold'],
  ['obsidian', 'arctic', 'titanium'],
  ['violet', 'rose', 'emerald'],
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SpotterCellData {
  themeId: MatchstickThemeId;
  rotateDeg: number;
  scale: number;
  isWater: boolean;
}

interface SpotterRound {
  mechanic: RoundMechanic;
  gridSize: number;
  targetThemeId: MatchstickThemeId;
  targetIndices: number[];
  cells: SpotterCellData[];
  timeSeconds: number;
  shuffleMs: number;
  memoryHideMs: number;
}

function buildSpotterRound(level: number, stageId: number, roundIndex: number): SpotterRound {
  const globalStage = (level - 1) * 50 + stageId;
  const globalRound = (globalStage - 1) * 4 + roundIndex + 1;
  const seed = (Math.imul(globalRound, 2654435761) ^ 0x3c91a2) >>> 0;
  const rand = mulberry32(seed);

  // All 4 rounds use Tilted Spotter (same Spark color so nothing stands out by color!)
  const mechanics: RoundMechanic[] = ['tilt_basic', 'tilt_swap', 'tilt_water', 'tilt_blitz'];
  const mechanic = mechanics[roundIndex % mechanics.length];

  let gridSize = 4;
  if (globalStage >= 15) {
    gridSize = roundIndex >= 2 ? 7 : 6;
  } else if (globalStage >= 5) {
    gridSize = roundIndex >= 2 ? 6 : 5;
  } else if (globalStage >= 2) {
    gridSize = roundIndex === 0 ? 4 : roundIndex <= 2 ? 5 : 6;
  } else {
    gridSize = roundIndex === 0 ? 3 : roundIndex <= 2 ? 4 : 5;
  }

  const total = gridSize * gridSize;
  const group = SIMILAR_THEME_GROUPS[(globalStage + roundIndex) % SIMILAR_THEME_GROUPS.length];
  const targetThemeId = group[Math.floor(rand() * group.length)];

  const targetCount =
    mechanic === 'tilt_basic'
      ? Math.min(3, 1 + Math.floor(globalStage / 4))
      : mechanic === 'tilt_swap'
        ? Math.min(3, 1 + Math.floor(globalStage / 3))
        : Math.min(4, 2 + Math.floor(globalStage / 5));

  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const targetIndices = indices.slice(0, targetCount);
  const targetSet = new Set(targetIndices);

  const waterCount =
    mechanic === 'tilt_water' || mechanic === 'tilt_blitz'
      ? Math.min(Math.floor(total * 0.28), 2 + roundIndex + Math.floor(globalStage / 3))
      : 0;
  const waterSet = new Set(indices.slice(targetCount, targetCount + waterCount));

  // Tilt angle becomes subtler on higher stages and rounds (36° -> 10°)
  const tiltAngle = Math.max(10, 36 - Math.floor((globalStage - 1) * 1.2) - roundIndex * 3);
  const cells: SpotterCellData[] = [];

  for (let i = 0; i < total; i++) {
    const isTarget = targetSet.has(i);
    const isWater = waterSet.has(i);
    const decoyTilt =
      globalStage >= 5 || roundIndex >= 1 ? Math.round((rand() - 0.5) * 8) : 0;
    cells.push({
      themeId: targetThemeId,
      rotateDeg: isTarget ? (rand() < 0.5 ? tiltAngle : -tiltAngle) : decoyTilt,
      scale: isTarget && (globalStage >= 4 || roundIndex >= 2) ? 0.88 : 1,
      isWater,
    });
  }

  const timeSeconds = Math.max(8, 15 - Math.floor((globalStage - 1) / 5) - roundIndex);
  const shuffleMs =
    mechanic === 'tilt_blitz'
      ? Math.max(600, 1300 - (globalStage - 1) * 22)
      : mechanic === 'tilt_swap' || mechanic === 'tilt_water'
        ? Math.max(800, 1700 - (globalStage - 1) * 18)
        : 0;
  const memoryHideMs = 0;

  return {
    mechanic,
    gridSize,
    targetThemeId,
    targetIndices,
    cells,
    timeSeconds,
    shuffleMs,
    memoryHideMs,
  };
}

interface SpotterCell3DProps {
  cellSize: number;
  cell: SpotterCellData;
  isFound: boolean;
  isHinted: boolean;
  isWrong: boolean;
  isDark: boolean;
  onPress: () => void;
}

const SpotterCell3DInner: React.FC<SpotterCell3DProps> = ({
  cellSize,
  cell,
  isFound,
  isHinted,
  isWrong,
  isDark,
  onPress,
}) => {
  const popScale = useSharedValue(0.85);

  useEffect(() => {
    popScale.value = withSequence(
      withSpring(1.06, { damping: 9, stiffness: 260 }),
      withSpring(1, { damping: 12 })
    );
  }, [cell.themeId, cell.isWater, isFound, popScale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale.value }],
  }));

  const bg = cell.isWater
    ? isDark
      ? '#172E59'
      : '#DBEAFE'
    : isFound
      ? isDark
        ? '#14532D'
        : '#DCFCE7'
      : isWrong
        ? isDark
          ? '#4C1D1D'
          : '#FEE2E2'
        : isHinted
          ? isDark
            ? '#4A3808'
            : '#FEF3C7'
          : isDark
            ? '#262C3A'
            : '#FFF8EE';

  const borderCol = cell.isWater
    ? '#3B82F6'
    : isFound
      ? '#22C55E'
      : isWrong
        ? '#EF4444'
        : isHinted
          ? '#F59E0B'
          : isDark
            ? '#374151'
            : '#E6D6C1';

  const lipCol = cell.isWater
    ? '#1D4ED8'
    : isFound
      ? '#15803D'
      : isWrong
        ? '#991B1B'
        : isHinted
          ? '#B45309'
          : isDark
            ? '#141821'
            : '#D5C3AC';

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPressIn={onPress}
        disabled={isFound}
        style={({ pressed }) => [
          {
            width: cellSize,
            height: cellSize,
            borderRadius: cellSize < 52 ? 13 : 17,
            backgroundColor: bg,
            borderWidth: 2,
            borderColor: borderCol,
            borderBottomWidth: pressed ? 3 : 6,
            borderBottomColor: lipCol,
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 4,
            transform: [{ translateY: pressed ? 2 : 0 }],
          },
        ]}
      >
        {cell.isWater ? (
          <Ionicons name="water" size={Math.max(22, cellSize * 0.48)} color="#2563EB" />
        ) : (
          <View
            style={{
              transform: [{ rotate: `${cell.rotateDeg}deg` }, { scale: cell.scale }],
            }}
          >
            <ThemedSparkPersonSvg
              size={Math.max(28, cellSize * 0.72)}
              themeId={cell.themeId}
            />
          </View>
        )}
        {isHinted && !isFound && (
          <View
            style={{
              position: 'absolute',
              top: 2,
              backgroundColor: '#FBBF24',
              paddingHorizontal: 5,
              paddingVertical: 1,
              borderRadius: 7,
            }}
          >
            <Text style={{ fontSize: 8.5, fontWeight: '900', color: '#1E1B18' }}>TAP</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

const SpotterCell3D = React.memo(SpotterCell3DInner);

export const SparkJumpScreen: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  return (
    <SparkSpotterContent
      key={`${level}_${stageId}`}
      navigation={navigation}
      route={route}
    />
  );
};

const SparkSpotterContent: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const { width, height, isTabletOrUnfolded, isCoverOrCompact, maxContainerWidth } = useResponsive();
  const {
    colors,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    consumeHint,
    completeStage,
  } = useGame();
  const isDark = colors.background === '#12151C';
  const { adsEnabled, interstitialEveryN } = useAdConfig();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [showStartModal, setShowStartModal] = useState(true);
  const [roundIndex, setRoundIndex] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [failReason, setFailReason] = useState('Out of hearts!');
  const [showRoundComplete, setShowRoundComplete] = useState(false);
  const [showClearStamp, setShowClearStamp] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const [roundData, setRoundData] = useState(() => buildSpotterRound(level, stageId, 0));
  const [secondsLeft, setSecondsLeft] = useState(roundData.timeSeconds);
  const [foundCells, setFoundCells] = useState<Set<number>>(new Set());
  const [wrongCells, setWrongCells] = useState<Set<number>>(new Set());
  const [hintActive, setHintActive] = useState(false);
  const [guideSkipped, setGuideSkipped] = useState(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  usePreventSystemBack(!showClearStamp && !showFailedModal);

  const loadRound = useCallback(
    (targetRound: number) => {
      clearAllTimers();
      const next = buildSpotterRound(level, stageId, targetRound);
      setRoundData(next);
      setRoundIndex(targetRound);
      setSecondsLeft(next.timeSeconds);
      setFoundCells(new Set());
      setWrongCells(new Set());
      setHintActive(false);
    },
    [clearAllTimers, level, stageId]
  );

  const isPlaying =
    !showStartModal &&
    !showClearStamp &&
    !showFailedModal &&
    !showRoundComplete &&
    !showExitConfirm;

  // Countdown timer
  useEffect(() => {
    if (!isPlaying) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playSoundEffect('error', soundEnabled);
          setFailedAttempts((f) => {
            const nextF = f + 1;
            if (nextF >= MAX_ATTEMPTS) {
              setFailReason('Time ran out!');
              setShowFailedModal(true);
            }
            return nextF;
          });
          return roundData.timeSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [isPlaying, roundData.timeSeconds, soundEnabled]);

  // Live position swapper on Memory & Chaos rounds
  useEffect(() => {
    if (!isPlaying || roundData.shuffleMs <= 0) return;
    const interval = setInterval(() => {
      setRoundData((prev) => {
        const total = prev.cells.length;
        if (total < 4) return prev;
        const a = Math.floor(Math.random() * total);
        let b = Math.floor(Math.random() * total);
        while (b === a) b = Math.floor(Math.random() * total);
        if (foundCells.has(a) || foundCells.has(b)) return prev;

        const nextCells = [...prev.cells];
        const tmp = nextCells[a];
        nextCells[a] = nextCells[b];
        nextCells[b] = tmp;

        const nextTargets = prev.targetIndices.map((idx) =>
          idx === a ? b : idx === b ? a : idx
        );
        return { ...prev, cells: nextCells, targetIndices: nextTargets };
      });
      playSoundEffect('tap', soundEnabled);
    }, roundData.shuffleMs);
    return () => clearInterval(interval);
  }, [foundCells, isPlaying, roundData.shuffleMs, soundEnabled]);

  const handleCellPress = useCallback(
    (idx: number) => {
      if (!isPlaying || foundCells.has(idx)) return;
      const cell = roundData.cells[idx];

      if (roundData.targetIndices.includes(idx)) {
        playSoundEffect('coin', soundEnabled);
        if (hapticsEnabled) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        const nextFound = new Set(foundCells).add(idx);
        setFoundCells(nextFound);

        if (nextFound.size >= roundData.targetIndices.length) {
          playSoundEffect('clear', soundEnabled);
          if (hapticsEnabled) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          }
          if (roundIndex + 1 < ROUNDS_PER_STAGE) {
            setShowRoundComplete(true);
            const t = setTimeout(() => {
              setShowRoundComplete(false);
              loadRound(roundIndex + 1);
            }, 950);
            timersRef.current.push(t);
          } else {
            const res = completeStage(level, stageId, 'sparkjump');
            setEarnedCoins(res.earnedCoins);
            setShowClearStamp(true);
          }
        }
      } else {
        playSoundEffect(cell?.isWater ? 'pour' : 'error', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        setWrongCells((prev) => new Set(prev).add(idx));
        const nextF = failedAttempts + 1;
        setFailedAttempts(nextF);
        if (nextF >= MAX_ATTEMPTS) {
          setFailReason(cell?.isWater ? 'Tapped Water trap!' : 'Too many wrong picks!');
          setShowFailedModal(true);
        }
      }
    },
    [
      completeStage,
      failedAttempts,
      foundCells,
      hapticsEnabled,
      isPlaying,
      level,
      loadRound,
      roundData.cells,
      roundData.targetIndices,
      roundIndex,
      soundEnabled,
      stageId,
    ]
  );

  const handleHint = useCallback(() => {
    if (!isPlaying || hintsRemaining <= 0 || hintActive) return;
    if (!consumeHint()) return;
    playSoundEffect('blast', soundEnabled);
    setHintActive(true);
  }, [consumeHint, hintActive, hintsRemaining, isPlaying, soundEnabled]);

  const navigateAfterClear = useCallback(() => {
    const isLast = stageId >= STAGES_PER_LEVEL;
    const nextLevel = isLast ? Math.min(TOTAL_LEVELS, level + 1) : level;
    const nextStage = isLast ? 1 : stageId + 1;
    navigation.replace('StageSelect', {
      mode: 'sparkjump',
      level,
      autoAdvance: { fromStage: stageId, nextLevel, nextStage },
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

  const gap = roundData.gridSize >= 5 ? 6 : 9;
  const maxBoard = isTabletOrUnfolded
    ? Math.min(width - 64, height - 340, 540)
    : isCoverOrCompact
      ? Math.min(width - 28, height - 310, 340)
      : Math.min(width - 36, height - 370, 420);
  const cellSize = Math.max(38, Math.floor((maxBoard - gap * (roundData.gridSize - 1)) / roundData.gridSize));

  const mechanicLabel =
    roundData.mechanic === 'tilt_basic'
      ? 'TILT SPOT'
      : roundData.mechanic === 'tilt_swap'
        ? 'TILT SWAP'
        : roundData.mechanic === 'tilt_water'
          ? 'TILT + WATER'
          : 'TILT BLITZ';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AnimatedBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <TopHUD
          stageId={stageId}
          level={level}
          failedAttempts={failedAttempts}
          onBack={() => setShowExitConfirm(true)}
          onReset={() => loadRound(roundIndex)}
          onPause={() => setShowExitConfirm(true)}
        />

        <View style={[styles.content, { maxWidth: maxContainerWidth }]}>
          <View style={styles.infoRow}>
            <View style={styles.pill}>
              <Ionicons name="sparkles" size={15} color="#10B981" />
              <Text style={styles.pillText}>
                R{roundIndex + 1}/{ROUNDS_PER_STAGE} • {mechanicLabel}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="eye" size={15} color="#F59E0B" />
              <Text style={styles.pillText}>
                {foundCells.size}/{roundData.targetIndices.length}
              </Text>
            </View>
            <TimerBadge secondsLeft={secondsLeft} />
          </View>

          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>
              Spot {roundData.targetIndices.length > 1 ? `ALL ${roundData.targetIndices.length}` : 'the'}{' '}
              <Text style={{ color: '#7C3AED' }}>TILTED</Text> Spark
              {roundData.mechanic === 'tilt_water' || roundData.mechanic === 'tilt_blitz'
                ? ' (Avoid Water!)'
                : '!'}
            </Text>
          </View>

          <FirstStageGuideBanner
            visible={level === 1 && stageId <= 2 && roundIndex === 0 && !guideSkipped}
            text="Tap the TILTED Spark Person!"
            onSkip={() => setGuideSkipped(true)}
          />

          <View style={{ gap }}>
            {Array.from({ length: roundData.gridSize }, (_, r) => (
              <View key={r} style={{ flexDirection: 'row', gap }}>
                {Array.from({ length: roundData.gridSize }, (_, c) => {
                  const idx = r * roundData.gridSize + c;
                  const isTarget = roundData.targetIndices.includes(idx);
                  const isTutorial =
                    level === 1 && stageId <= 2 && roundIndex === 0 && !guideSkipped && isTarget;
                  return (
                    <SpotterCell3D
                      key={c}
                      cellSize={cellSize}
                      cell={roundData.cells[idx]}
                      isFound={foundCells.has(idx)}
                      isHinted={(hintActive || isTutorial) && isTarget}
                      isWrong={wrongCells.has(idx)}
                      isDark={isDark}
                      onPress={() => handleCellPress(idx)}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          <View style={styles.controlsRow}>
            <HintButton hintsRemaining={hintsRemaining} onPress={handleHint} />
            <Text style={styles.hintCaption}>
              {roundData.shuffleMs > 0
                ? 'Spot the tilted Spark while tiles swap!'
                : 'Hint highlights a tilted Spark!'}
            </Text>
          </View>
        </View>

        <AdBannerBar />

        <StageStartModal
          visible={showStartModal}
          modeName="Spark Spotter"
          level={level}
          stageId={stageId}
          timeSeconds={roundData.timeSeconds}
          roundsLabel="4 Unique Rounds"
          movesLabel={`${roundData.gridSize}×${roundData.gridSize} Brain Grid`}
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
          reason={failReason}
          resourceType="hearts"
          resourceLeft={0}
          maxResource={MAX_ATTEMPTS}
          heartsLeft={0}
          adRewardLabel="+1 Heart"
          onWatchAdHeart={() => {
            setShowFailedModal(false);
            setFailedAttempts(MAX_ATTEMPTS - 1);
            setSecondsLeft(roundData.timeSeconds);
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
    container: { flex: 1 },
    safe: { flex: 1 },
    content: {
      flex: 1,
      width: '100%',
      alignSelf: 'center',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: colors.unlockedBorder,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
    },
    pillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    promptCard: {
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: colors.unlockedBorder,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    promptTitle: {
      fontSize: 14.5,
      fontWeight: '900',
      color: colors.textPrimary,
    },
    matchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    mysteryBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: '#7C3AED',
      alignItems: 'center',
      justifyContent: 'center',
    },
    mysteryText: {
      color: '#FFFFFF',
      fontSize: 20,
      fontWeight: '900',
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    hintCaption: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
  });
