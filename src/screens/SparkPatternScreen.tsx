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
  withTiming,
} from 'react-native-reanimated';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar, InterstitialAdModal, useAdConfig } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  FirstStageGuideBanner,
  RoundCompleteOverlay,
  StageStartModal,
  TutorialHandSvg,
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

type Props = NativeStackScreenProps<RootStackParamList, 'SparkPatternPuzzle'>;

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

function buildPatternRound(level: number, stageId: number, roundIndex: number) {
  const globalStage = (level - 1) * 50 + stageId;
  const globalRound = (globalStage - 1) * 4 + roundIndex + 1;
  const seed = (Math.imul(globalRound, 2654435761) ^ 0x4b2f19) >>> 0;
  const rand = mulberry32(seed);

  let gridSize = 3;
  if (globalStage >= 15) {
    gridSize = roundIndex >= 1 ? 5 : 4;
  } else if (globalStage >= 5) {
    gridSize = roundIndex === 0 ? 3 : 4;
  } else {
    gridSize = 3;
  }

  const totalCells = gridSize * gridSize;
  const seqLength = Math.min(
    totalCells,
    3 + roundIndex + Math.floor((globalStage - 1) / 2)
  );

  const indices = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  return {
    gridSize,
    sequence: indices.slice(0, seqLength),
    stepMs: Math.max(240, 760 - (globalStage - 1) * 14 - roundIndex * 45),
  };
}

interface PatternCell3DProps {
  cellSize: number;
  isFlashing: boolean;
  isHint: boolean;
  disabled: boolean;
  isDark: boolean;
  sparkSkinId: MatchstickThemeId;
  colors: ThemeColors;
  onPress: () => void;
}

const PatternCell3DInner: React.FC<PatternCell3DProps> = ({
  cellSize,
  isFlashing,
  isHint,
  disabled,
  isDark,
  sparkSkinId,
  colors,
  onPress,
}) => {
  const popScale = useSharedValue(1);
  const sparkLift = useSharedValue(0);

  useEffect(() => {
    if (isFlashing) {
      popScale.value = withSequence(
        withSpring(1.09, { damping: 9, stiffness: 260 }),
        withSpring(1, { damping: 12 })
      );
      sparkLift.value = withSpring(-4, { damping: 10, stiffness: 220 });
    } else {
      sparkLift.value = withTiming(0, { duration: 150 });
    }
  }, [isFlashing, popScale, sparkLift]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale.value }],
  }));

  const sparkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sparkLift.value }],
  }));

  const topBg = isFlashing
    ? '#F59E0B'
    : isHint
      ? isDark
        ? '#4A3808'
        : '#FEF3C7'
      : isDark
        ? '#262C3A'
        : '#FFF8EE';

  const lipColor = isFlashing
    ? '#B45309'
    : isHint
      ? '#D97706'
      : isDark
        ? '#141821'
        : '#D8C7B2';

  const borderCol = isFlashing
    ? '#FBBF24'
    : isHint
      ? '#F59E0B'
      : isDark
        ? '#374151'
        : '#E6D6C1';

  return (
    <Animated.View style={cardAnimStyle}>
      <Pressable
        onPressIn={onPress}
        disabled={disabled}
        style={({ pressed }) => [
          {
            width: cellSize,
            height: cellSize,
            borderRadius: 20,
            backgroundColor: topBg,
            borderWidth: 2,
            borderColor: borderCol,
            borderBottomWidth: pressed && !disabled ? 3 : 7,
            borderBottomColor: lipColor,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: isFlashing ? '#F59E0B' : '#000',
            shadowOffset: { width: 0, height: isFlashing ? 6 : 4 },
            shadowOpacity: isFlashing ? 0.45 : 0.16,
            shadowRadius: isFlashing ? 10 : 5,
            elevation: isFlashing ? 7 : 4,
            transform: [{ translateY: pressed && !disabled ? 3 : 0 }],
            overflow: 'hidden',
          },
        ]}
      >
        {/* 3D top specular highlight */}
        <View
          style={{
            position: 'absolute',
            top: 4,
            left: 10,
            right: 10,
            height: 5,
            borderRadius: 3,
            backgroundColor: isFlashing
              ? 'rgba(255,255,255,0.45)'
              : isDark
                ? 'rgba(255,255,255,0.08)'
                : 'rgba(255,255,255,0.75)',
          }}
        />

        {isFlashing ? (
          <Animated.View style={sparkAnimStyle}>
            <ThemedSparkPersonSvg size={Math.max(36, cellSize * 0.68)} themeId={sparkSkinId} />
          </Animated.View>
        ) : isHint ? (
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <ThemedSparkPersonSvg size={Math.max(30, cellSize * 0.56)} themeId={sparkSkinId} />
            <View pointerEvents="none" style={{ position: 'absolute', top: '46%', left: '40%' }}>
              <TutorialHandSvg size={28} />
            </View>
          </View>
        ) : (
          <View
            style={{
              width: cellSize * 0.36,
              height: cellSize * 0.36,
              borderRadius: 999,
              backgroundColor: isDark ? 'rgba(0,0,0,0.28)' : 'rgba(180,140,95,0.16)',
              borderWidth: 1,
              borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(180,140,95,0.22)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="sparkles"
              size={Math.max(14, cellSize * 0.18)}
              color={colors.textSecondary}
            />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

const PatternCell3D = React.memo(PatternCell3DInner);

export const SparkPatternScreen: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  return (
    <SparkPatternContent
      key={`${level}_${stageId}`}
      navigation={navigation}
      route={route}
    />
  );
};

const SparkPatternContent: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const { width, height, isTabletOrUnfolded, isCoverOrCompact, maxContainerWidth } = useResponsive();
  const {
    colors,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    equippedCosmetics,
    consumeHint,
    completeStage,
  } = useGame();
  const isDark = colors.background === '#0E0821';
  const sparkSkinId = (equippedCosmetics.sparkperson ?? 'classic') as MatchstickThemeId;
  const { adsEnabled, interstitialEveryN } = useAdConfig();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [showStartModal, setShowStartModal] = useState(true);
  const [roundIndex, setRoundIndex] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [showRoundComplete, setShowRoundComplete] = useState(false);
  const [showClearStamp, setShowClearStamp] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const [roundData, setRoundData] = useState(() => buildPatternRound(level, stageId, 0));
  const [phase, setPhase] = useState<'watch' | 'recall'>('watch');
  const [activeFlashCell, setActiveFlashCell] = useState<number | null>(null);
  const [hintFlashCell, setHintFlashCell] = useState<number | null>(null);
  const [userStep, setUserStep] = useState(0);
  const [guideSkipped, setGuideSkipped] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Watch Spark Person jump across the pads!');

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  usePreventSystemBack(!showClearStamp && !showFailedModal);

  const playWatchSequence = useCallback(
    (seq: number[], stepMs: number) => {
      clearAllTimers();
      setPhase('watch');
      setUserStep(0);
      setHintFlashCell(null);
      setStatusMsg('Watch closely where Spark Person pops up!');

      seq.forEach((cellIdx, idx) => {
        const onT = setTimeout(() => {
          setActiveFlashCell(cellIdx);
          playSoundEffect('snap', soundEnabled);
        }, idx * (stepMs + 190) + 300);
        const offT = setTimeout(() => {
          setActiveFlashCell(null);
        }, idx * (stepMs + 190) + 300 + stepMs);
        timersRef.current.push(onT, offT);
      });

      const doneT = setTimeout(() => {
        setActiveFlashCell(null);
        setPhase('recall');
        setStatusMsg(`Tap ${seq.length} pads in Spark Person's exact order!`);
      }, seq.length * (stepMs + 190) + 380);
      timersRef.current.push(doneT);
    },
    [clearAllTimers, soundEnabled]
  );

  const loadRound = useCallback(
    (targetRound: number) => {
      clearAllTimers();
      const next = buildPatternRound(level, stageId, targetRound);
      setRoundData(next);
      setRoundIndex(targetRound);
      setUserStep(0);
      setActiveFlashCell(null);
      setHintFlashCell(null);
      playWatchSequence(next.sequence, next.stepMs);
    },
    [clearAllTimers, level, playWatchSequence, stageId]
  );

  const handleCellPress = useCallback(
    (cellIdx: number) => {
      if (phase !== 'recall' || showStartModal || showClearStamp || showFailedModal || showRoundComplete) {
        return;
      }

      const expected = roundData.sequence[userStep];
      setHintFlashCell(null);

      if (cellIdx === expected) {
        playSoundEffect('coin', soundEnabled);
        if (hapticsEnabled) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        setActiveFlashCell(cellIdx);
        const offT = setTimeout(() => setActiveFlashCell(null), 200);
        timersRef.current.push(offT);

        const nextStep = userStep + 1;
        setUserStep(nextStep);

        if (nextStep >= roundData.sequence.length) {
          playSoundEffect('clear', soundEnabled);
          if (hapticsEnabled) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          }
          if (roundIndex + 1 < ROUNDS_PER_STAGE) {
            setShowRoundComplete(true);
            const t = setTimeout(() => {
              setShowRoundComplete(false);
              loadRound(roundIndex + 1);
            }, 1050);
            timersRef.current.push(t);
          } else {
            const res = completeStage(level, stageId, 'sparkpattern');
            setEarnedCoins(res.earnedCoins);
            setShowClearStamp(true);
          }
        }
      } else {
        playSoundEffect('error', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        if (nextFailed >= MAX_ATTEMPTS) {
          setShowFailedModal(true);
        } else {
          setStatusMsg('Wrong pad! Watch Spark Person again...');
          const replayT = setTimeout(() => {
            playWatchSequence(roundData.sequence, roundData.stepMs);
          }, 600);
          timersRef.current.push(replayT);
        }
      }
    },
    [
      completeStage,
      failedAttempts,
      hapticsEnabled,
      level,
      loadRound,
      phase,
      playWatchSequence,
      roundData.sequence,
      roundData.stepMs,
      roundIndex,
      showClearStamp,
      showFailedModal,
      showRoundComplete,
      showStartModal,
      soundEnabled,
      stageId,
      userStep,
    ]
  );

  const handleHint = useCallback(() => {
    if (phase !== 'recall' || hintsRemaining <= 0) return;
    const expected = roundData.sequence[userStep];
    if (expected === undefined) return;
    if (!consumeHint()) return;
    playSoundEffect('coin', soundEnabled);
    setHintFlashCell(expected);
    setStatusMsg('Spark Person peeks at the next pad!');
  }, [consumeHint, hintsRemaining, phase, roundData.sequence, soundEnabled, userStep]);

  const navigateAfterClear = useCallback(() => {
    const isLast = stageId >= STAGES_PER_LEVEL;
    const nextLevel = isLast ? Math.min(TOTAL_LEVELS, level + 1) : level;
    const nextStage = isLast ? 1 : stageId + 1;
    navigation.replace('StageSelect', {
      mode: 'sparkpattern',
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

  const gap = 10;
  const maxBoard = isTabletOrUnfolded
    ? Math.min(width - 64, height - 380, 520)
    : isCoverOrCompact
      ? Math.min(width - 32, height - 360, 310)
      : Math.min(width - 40, height - 400, 410);
  const cellSize = Math.max(42, Math.floor((maxBoard - gap * (roundData.gridSize - 1)) / roundData.gridSize));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AnimatedBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <TopHUD
          stageId={stageId}
          level={level}
          failedAttempts={failedAttempts}
          onBack={() => setShowExitConfirm(true)}
          onReset={() => playWatchSequence(roundData.sequence, roundData.stepMs)}
          onPause={() => setShowExitConfirm(true)}
        />

        <View style={[styles.content, { maxWidth: maxContainerWidth }]}>
          <View style={styles.infoRow}>
            <View style={styles.pill}>
              <Ionicons name="apps" size={15} color="#EC4899" />
              <Text style={styles.pillText}>
                Round {roundIndex + 1}/{ROUNDS_PER_STAGE}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="sparkles" size={15} color="#F59E0B" />
              <Text style={styles.pillText}>
                Step {userStep}/{roundData.sequence.length}
              </Text>
            </View>
          </View>

          <Text style={styles.instruction}>{statusMsg}</Text>

          <FirstStageGuideBanner
            visible={level === 1 && stageId <= 3 && !guideSkipped}
            text={
              phase === 'watch'
                ? 'Watch the order Spark pops up!'
                : 'Tap the glowing pad in exact order!'
            }
            onSkip={stageId > 1 ? () => setGuideSkipped(true) : undefined}
          />

          <View style={{ gap }}>
            {Array.from({ length: roundData.gridSize }, (_, r) => (
              <View key={r} style={{ flexDirection: 'row', gap }}>
                {Array.from({ length: roundData.gridSize }, (_, c) => {
                  const idx = r * roundData.gridSize + c;
                  const isTutorial =
                    level === 1 &&
                    stageId <= 3 &&
                    !guideSkipped &&
                    phase === 'recall' &&
                    roundData.sequence[userStep] === idx;
                  return (
                    <PatternCell3D
                      key={c}
                      cellSize={cellSize}
                      isFlashing={activeFlashCell === idx}
                      isHint={hintFlashCell === idx || isTutorial}
                      disabled={phase !== 'recall'}
                      isDark={isDark}
                      sparkSkinId={sparkSkinId}
                      colors={colors}
                      onPress={() => handleCellPress(idx)}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          <View style={styles.controlsRow}>
            <HintButton
              hintsRemaining={hintsRemaining}
              onPress={handleHint}
              disabled={phase !== 'recall'}
            />
            <Pressable
              onPress={() => playWatchSequence(roundData.sequence, roundData.stepMs)}
              disabled={phase === 'watch'}
              style={[styles.replayBtn, phase === 'watch' && { opacity: 0.6 }]}
            >
              <Ionicons name="eye" size={20} color="#FFFFFF" />
              <Text style={styles.replayText}>
                {phase === 'watch' ? 'WATCHING...' : 'REPLAY PATTERN'}
              </Text>
            </Pressable>
          </View>
        </View>

        <AdBannerBar />

        <StageStartModal
          visible={showStartModal}
          modeName="Spark Pattern"
          level={level}
          stageId={stageId}
          roundsLabel="4 Rounds"
          movesLabel={`${roundData.gridSize}×${roundData.gridSize} Grid`}
          rewardCoins={10 + level * 2}
          onStart={() => {
            setShowStartModal(false);
            playWatchSequence(roundData.sequence, roundData.stepMs);
          }}
          onBack={() => navigation.goBack()}
        />

        <RoundCompleteOverlay
          visible={showRoundComplete}
          completedRound={roundIndex + 1}
          totalRounds={ROUNDS_PER_STAGE}
        />

        <ChallengeFailedModal
          visible={showFailedModal}
          reason="All 3 hearts were lost on pattern recall."
          resourceType="hearts"
          resourceLeft={0}
          maxResource={MAX_ATTEMPTS}
          heartsLeft={0}
          adRewardLabel="+1 Heart"
          onWatchAdHeart={() => {
            setShowFailedModal(false);
            setFailedAttempts(MAX_ATTEMPTS - 1);
            playWatchSequence(roundData.sequence, roundData.stepMs);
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
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    infoRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 7,
      width: '100%',
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 3,
      borderColor: colors.unlockedBorder,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    pillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    instruction: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
      textAlign: 'center',
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      width: '100%',
      maxWidth: 400,
    },
    replayBtn: {
      flex: 1,
      height: 52,
      borderRadius: 26,
      backgroundColor: '#EC4899',
      borderBottomWidth: 5,
      borderBottomColor: '#9D174D',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    replayText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
    },
  });
