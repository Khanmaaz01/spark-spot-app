import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
import { MATCHSTICK_THEMES, MatchstickThemeId } from '../utils/playBilling';
import { playSoundEffect } from '../utils/soundEffects';

type Props = NativeStackScreenProps<RootStackParamList, 'SparkJumpPuzzle'>;

const ROUNDS_PER_STAGE = 4;

const SIMILAR_THEME_GROUPS: MatchstickThemeId[][] = [
  ['classic', 'sunset', 'crimson'],
  ['royal', 'midnight', 'ocean'],
  ['emerald', 'ocean', 'classic'],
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

interface SpotterRound {
  gridSize: number;
  mode: 'odd' | 'match';
  targetThemeId: MatchstickThemeId;
  targetIndices: number[];
  cellThemes: MatchstickThemeId[];
  timeSeconds: number;
  shuffleMs: number;
}

function buildSpotterRound(level: number, stageId: number, roundIndex: number): SpotterRound {
  const globalStage = (level - 1) * 50 + stageId;
  const seed = ((level * 81911) ^ (stageId * 1777) ^ ((roundIndex + 1) * 439) ^ 0x3c91a2) >>> 0;
  const rand = mulberry32(seed);

  let gridSize = 3;
  if (globalStage >= 12) {
    gridSize = roundIndex >= 2 ? 6 : 5;
  } else if (globalStage >= 4) {
    gridSize = roundIndex === 0 ? 4 : roundIndex <= 2 ? 5 : 6;
  } else {
    gridSize = roundIndex === 0 ? 3 : roundIndex <= 2 ? 4 : 5;
  }

  const total = gridSize * gridSize;
  const group = SIMILAR_THEME_GROUPS[Math.floor(rand() * SIMILAR_THEME_GROUPS.length)];
  const allIds = MATCHSTICK_THEMES.map((t) => t.id);
  const targetThemeId = group[Math.floor(rand() * group.length)];
  const closeOthers = group.filter((id) => id !== targetThemeId);
  const fallbackOthers = allIds.filter((id) => id !== targetThemeId);
  const decoyPool = closeOthers.length > 0 ? closeOthers : fallbackOthers;

  const mode: 'odd' | 'match' = roundIndex % 2 === 0 ? 'odd' : 'match';
  const targetCount =
    roundIndex >= 2 || globalStage >= 6 ? Math.min(3, 1 + Math.floor((roundIndex + 1) / 2)) : 1;

  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const targetIndices = indices.slice(0, targetCount);
  const targetSet = new Set(targetIndices);

  const cellThemes: MatchstickThemeId[] = [];
  if (mode === 'odd') {
    const baseTheme = decoyPool[Math.floor(rand() * decoyPool.length)];
    for (let i = 0; i < total; i++) {
      cellThemes.push(targetSet.has(i) ? targetThemeId : baseTheme);
    }
  } else {
    for (let i = 0; i < total; i++) {
      cellThemes.push(
        targetSet.has(i)
          ? targetThemeId
          : decoyPool[Math.floor(rand() * decoyPool.length)]
      );
    }
  }

  const timeSeconds = Math.max(10, 17 - Math.floor((globalStage - 1) / 6) - roundIndex);
  const shuffleMs =
    roundIndex >= 2 || globalStage >= 5
      ? Math.max(1100, 2100 - (globalStage - 1) * 20 - roundIndex * 180)
      : 0;

  return { gridSize, mode, targetThemeId, targetIndices, cellThemes, timeSeconds, shuffleMs };
}

interface SpotterCell3DProps {
  cellSize: number;
  themeId: MatchstickThemeId;
  isFound: boolean;
  isHinted: boolean;
  isWrong: boolean;
  isDark: boolean;
  onPress: () => void;
}

const SpotterCell3DInner: React.FC<SpotterCell3DProps> = ({
  cellSize,
  themeId,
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
  }, [themeId, isFound, popScale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale.value }],
  }));

  const bg = isFound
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

  const borderCol = isFound
    ? '#22C55E'
    : isWrong
      ? '#EF4444'
      : isHinted
        ? '#F59E0B'
        : isDark
          ? '#374151'
          : '#E6D6C1';

  const lipCol = isFound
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
        <ThemedSparkPersonSvg size={Math.max(28, cellSize * 0.72)} themeId={themeId} />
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
  const { width, height } = useWindowDimensions();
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

  // Live position swapper on harder rounds so the board stays dynamic
  useEffect(() => {
    if (!isPlaying || roundData.shuffleMs <= 0) return;
    const interval = setInterval(() => {
      setRoundData((prev) => {
        const total = prev.cellThemes.length;
        if (total < 4) return prev;
        const a = Math.floor(Math.random() * total);
        let b = Math.floor(Math.random() * total);
        while (b === a) b = Math.floor(Math.random() * total);
        if (foundCells.has(a) || foundCells.has(b)) return prev;

        const nextThemes = [...prev.cellThemes];
        const tmp = nextThemes[a];
        nextThemes[a] = nextThemes[b];
        nextThemes[b] = tmp;

        const nextTargets = prev.targetIndices.map((idx) =>
          idx === a ? b : idx === b ? a : idx
        );
        return { ...prev, cellThemes: nextThemes, targetIndices: nextTargets };
      });
      playSoundEffect('tap', soundEnabled);
    }, roundData.shuffleMs);
    return () => clearInterval(interval);
  }, [foundCells, isPlaying, roundData.shuffleMs, soundEnabled]);

  const handleCellPress = useCallback(
    (idx: number) => {
      if (!isPlaying || foundCells.has(idx)) return;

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
        playSoundEffect('error', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        setWrongCells((prev) => new Set(prev).add(idx));
        const nextF = failedAttempts + 1;
        setFailedAttempts(nextF);
        if (nextF >= MAX_ATTEMPTS) {
          setFailReason('Too many wrong picks!');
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
  const maxBoard = Math.min(width - 36, height - 370, 420);
  const cellSize = Math.floor((maxBoard - gap * (roundData.gridSize - 1)) / roundData.gridSize);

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

        <View style={styles.content}>
          <View style={styles.infoRow}>
            <View style={styles.pill}>
              <Ionicons name="sparkles" size={15} color="#10B981" />
              <Text style={styles.pillText}>
                Round {roundIndex + 1}/{ROUNDS_PER_STAGE} • {roundData.gridSize}×{roundData.gridSize}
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
            {roundData.mode === 'odd' ? (
              <Text style={styles.promptTitle}>
                Spot {roundData.targetIndices.length > 1 ? `ALL ${roundData.targetIndices.length}` : 'the'}{' '}
                <Text style={{ color: '#D93829' }}>DIFFERENT</Text> Spark!
              </Text>
            ) : (
              <View style={styles.matchRow}>
                <Text style={styles.promptTitle}>
                  Find {roundData.targetIndices.length > 1 ? `${roundData.targetIndices.length}×` : 'this'} Spark:
                </Text>
                <ThemedSparkPersonSvg size={36} themeId={roundData.targetThemeId} />
              </View>
            )}
          </View>

          <View style={{ gap }}>
            {Array.from({ length: roundData.gridSize }, (_, r) => (
              <View key={r} style={{ flexDirection: 'row', gap }}>
                {Array.from({ length: roundData.gridSize }, (_, c) => {
                  const idx = r * roundData.gridSize + c;
                  const isTarget = roundData.targetIndices.includes(idx);
                  const isTutorial =
                    level === 1 && stageId === 1 && roundIndex === 0 && isTarget;
                  return (
                    <SpotterCell3D
                      key={c}
                      cellSize={cellSize}
                      themeId={roundData.cellThemes[idx]}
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
                ? 'Watch out — Spark Persons swap spots!'
                : 'Hint highlights the target Spark!'}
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
          roundsLabel="4 Rounds"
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
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
    },
    pillText: {
      fontSize: 12.5,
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
