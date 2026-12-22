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
  targetIndex: number;
  cellThemes: MatchstickThemeId[];
  timeSeconds: number;
}

function buildSpotterRound(level: number, stageId: number, roundIndex: number): SpotterRound {
  const globalStage = (level - 1) * 50 + stageId;
  const seed = ((level * 81911) ^ (stageId * 1777) ^ ((roundIndex + 1) * 439) ^ 0x3c91a2) >>> 0;
  const rand = mulberry32(seed);

  let gridSize = 2;
  if (globalStage >= 10) {
    gridSize = roundIndex >= 2 ? 5 : 4;
  } else if (globalStage >= 3) {
    gridSize = roundIndex === 0 ? 3 : roundIndex <= 2 ? 4 : 5;
  } else {
    gridSize = roundIndex === 0 ? 2 : roundIndex <= 2 ? 3 : 4;
  }

  const total = gridSize * gridSize;
  const themeIds = MATCHSTICK_THEMES.map((t) => t.id);
  const tIdx = Math.floor(rand() * themeIds.length);
  const targetThemeId = themeIds[tIdx];
  const otherThemes = themeIds.filter((id) => id !== targetThemeId);

  const mode: 'odd' | 'match' = roundIndex % 2 === 0 ? 'odd' : 'match';
  const targetIndex = Math.floor(rand() * total);

  const cellThemes: MatchstickThemeId[] = [];
  if (mode === 'odd') {
    const baseTheme = otherThemes[Math.floor(rand() * otherThemes.length)];
    for (let i = 0; i < total; i++) {
      cellThemes.push(i === targetIndex ? targetThemeId : baseTheme);
    }
  } else {
    for (let i = 0; i < total; i++) {
      cellThemes.push(
        i === targetIndex
          ? targetThemeId
          : otherThemes[Math.floor(rand() * otherThemes.length)]
      );
    }
  }

  const timeSeconds = Math.max(12, 22 - Math.floor((globalStage - 1) / 6) - roundIndex);
  return { gridSize, mode, targetThemeId, targetIndex, cellThemes, timeSeconds };
}

interface SpotterCell3DProps {
  cellSize: number;
  themeId: MatchstickThemeId;
  isHinted: boolean;
  isWrong: boolean;
  isDark: boolean;
  onPress: () => void;
}

const SpotterCell3DInner: React.FC<SpotterCell3DProps> = ({
  cellSize,
  themeId,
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
  }, [themeId, popScale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale.value }],
  }));

  const bg = isWrong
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

  const borderCol = isWrong
    ? '#EF4444'
    : isHinted
      ? '#F59E0B'
      : isDark
        ? '#374151'
        : '#E6D6C1';

  const lipCol = isWrong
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
        style={({ pressed }) => [
          {
            width: cellSize,
            height: cellSize,
            borderRadius: 18,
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
        <ThemedSparkPersonSvg size={Math.max(32, cellSize * 0.72)} themeId={themeId} />
        {isHinted && (
          <View
            style={{
              position: 'absolute',
              top: 3,
              backgroundColor: '#FBBF24',
              paddingHorizontal: 6,
              paddingVertical: 1,
              borderRadius: 8,
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: '900', color: '#1E1B18' }}>TAP</Text>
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

  const handleCellPress = useCallback(
    (idx: number) => {
      if (!isPlaying) return;

      if (idx === roundData.targetIndex) {
        playSoundEffect('coin', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        if (roundIndex + 1 < ROUNDS_PER_STAGE) {
          playSoundEffect('clear', soundEnabled);
          setShowRoundComplete(true);
          const t = setTimeout(() => {
            setShowRoundComplete(false);
            loadRound(roundIndex + 1);
          }, 950);
          timersRef.current.push(t);
        } else {
          playSoundEffect('clear', soundEnabled);
          const res = completeStage(level, stageId, 'sparkjump');
          setEarnedCoins(res.earnedCoins);
          setShowClearStamp(true);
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
      hapticsEnabled,
      isPlaying,
      level,
      loadRound,
      roundData.targetIndex,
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

  const gap = roundData.gridSize >= 5 ? 7 : 10;
  const maxBoard = Math.min(width - 40, height - 380, 420);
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
            <TimerBadge secondsLeft={secondsLeft} />
          </View>

          {/* Brain Prompt Banner */}
          <View style={styles.promptCard}>
            {roundData.mode === 'odd' ? (
              <Text style={styles.promptTitle}>
                Spot the <Text style={{ color: '#D93829' }}>DIFFERENT</Text> Spark Person!
              </Text>
            ) : (
              <View style={styles.matchRow}>
                <Text style={styles.promptTitle}>Find this EXACT Spark:</Text>
                <ThemedSparkPersonSvg size={38} themeId={roundData.targetThemeId} />
              </View>
            )}
          </View>

          {/* 3D Spark Grid */}
          <View style={{ gap }}>
            {Array.from({ length: roundData.gridSize }, (_, r) => (
              <View key={r} style={{ flexDirection: 'row', gap }}>
                {Array.from({ length: roundData.gridSize }, (_, c) => {
                  const idx = r * roundData.gridSize + c;
                  const isTutorial =
                    level === 1 &&
                    stageId === 1 &&
                    roundIndex === 0 &&
                    idx === roundData.targetIndex;
                  return (
                    <SpotterCell3D
                      key={c}
                      cellSize={cellSize}
                      themeId={roundData.cellThemes[idx]}
                      isHinted={(hintActive || isTutorial) && idx === roundData.targetIndex}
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
            <Text style={styles.hintCaption}>Hint highlights the target Spark!</Text>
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
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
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
    },
    pillText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    promptCard: {
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: colors.unlockedBorder,
      borderRadius: 18,
      paddingHorizontal: 18,
      paddingVertical: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    promptTitle: {
      fontSize: 15,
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
      gap: 14,
    },
    hintCaption: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
  });
