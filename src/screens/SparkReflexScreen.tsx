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

type Props = NativeStackScreenProps<RootStackParamList, 'SparkReflexPuzzle'>;

const ROUNDS_PER_STAGE = 4;

type CellPop = 'empty' | 'spark' | 'gold' | 'water';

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

function buildReflexConfig(level: number, stageId: number, roundIndex: number) {
  const globalStage = (level - 1) * 50 + stageId;
  const globalRound = (globalStage - 1) * 4 + roundIndex + 1;
  const seed = (Math.imul(globalRound, 2654435761) ^ 0x7e3b15) >>> 0;

  let gridSize = 3;
  if (globalStage >= 20) {
    gridSize = 6;
  } else if (globalStage >= 9) {
    gridSize = roundIndex >= 2 ? 6 : 5;
  } else if (globalStage >= 3) {
    gridSize = roundIndex >= 2 ? 5 : 4;
  } else {
    gridSize = roundIndex >= 2 ? 4 : 3;
  }

  const roundMode =
    roundIndex === 0
      ? 'CLASSIC'
      : roundIndex === 1
        ? 'MULTI-SPARK'
        : roundIndex === 2
          ? 'GOLD RUSH (+2)'
          : 'BLITZ TRAP';

  const targetSparks = Math.min(32, 7 + roundIndex * 3 + Math.floor((globalStage - 1) * 0.75));
  const timeSeconds = Math.max(12, 22 - Math.floor((globalStage - 1) / 4) - roundIndex);
  const spawnMs = Math.max(320, 680 - (globalStage - 1) * 10 - roundIndex * 50);
  const dwellMs = Math.max(720, 1280 - (globalStage - 1) * 12 - roundIndex * 70);
  const maxWater = Math.min(6, 1 + roundIndex + Math.floor((globalStage - 1) / 5));

  return {
    gridSize,
    roundMode,
    seed,
    targetSparks,
    timeSeconds,
    spawnMs,
    dwellMs,
    maxWater,
  };
}

interface ReflexBox3DProps {
  cellSize: number;
  state: CellPop;
  isDark: boolean;
  isTutorial?: boolean;
  sparkSkinId: MatchstickThemeId;
  onPress: () => void;
}

const ReflexBox3DInner: React.FC<ReflexBox3DProps> = ({
  cellSize,
  state,
  isDark,
  isTutorial = false,
  sparkSkinId,
  onPress,
}) => {
  const popScale = useSharedValue(state === 'empty' ? 0.6 : 1);
  const popY = useSharedValue(state === 'empty' ? 14 : 0);

  useEffect(() => {
    if (state !== 'empty') {
      popScale.value = 0.4;
      popY.value = 16;
      popScale.value = withSequence(
        withSpring(1.12, { damping: 8, stiffness: 280 }),
        withSpring(1, { damping: 12 })
      );
      popY.value = withSpring(-3, { damping: 10, stiffness: 240 });
    } else {
      popScale.value = withTiming(0.5, { duration: 100 });
      popY.value = withTiming(12, { duration: 100 });
    }
  }, [popScale, popY, state]);

  const popAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: popY.value }, { scale: popScale.value }],
  }));

  const topBg =
    state === 'gold'
      ? isDark
        ? '#5C4408'
        : '#FEF08A'
      : state === 'spark'
        ? isDark
          ? '#5C2B08'
          : '#FFF3D6'
        : state === 'water'
          ? isDark
            ? '#172E59'
            : '#DBEAFE'
          : isDark
            ? '#262C3A'
            : '#F7EFE2';

  const lipColor =
    state === 'gold'
      ? '#CA8A04'
      : state === 'spark'
        ? '#C2410C'
        : state === 'water'
          ? '#1D4ED8'
          : isDark
            ? '#141821'
            : '#D5C3AC';

  const borderColor =
    state === 'gold'
      ? '#EAB308'
      : state === 'spark'
        ? '#F59E0B'
        : state === 'water'
          ? '#3B82F6'
          : isDark
            ? '#374151'
            : '#E5D3BC';

  return (
    <Pressable
      onPressIn={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: cellSize,
          height: cellSize,
          borderRadius: 20,
          backgroundColor: topBg,
          borderWidth: 2,
          borderColor,
          borderBottomWidth: pressed ? 3 : 7,
          borderBottomColor: lipColor,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: state === 'spark' ? '#F59E0B' : '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: state === 'spark' ? 0.35 : 0.14,
          shadowRadius: 6,
          elevation: state === 'empty' ? 3 : 6,
          transform: [{ translateY: pressed ? 3 : 0 }],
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
          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)',
        }}
      />

      {/* 3D recessed hole */}
      <View
        style={{
          position: 'absolute',
          bottom: 10,
          width: cellSize * 0.62,
          height: cellSize * 0.2,
          borderRadius: 999,
          backgroundColor: isDark ? 'rgba(0,0,0,0.38)' : 'rgba(130,90,45,0.16)',
        }}
      />

      {state === 'spark' || state === 'gold' ? (
        <Animated.View style={popAnimStyle}>
          <ThemedSparkPersonSvg
            size={Math.max(32, cellSize * 0.7)}
            themeId={state === 'gold' ? 'gold' : sparkSkinId}
          />
          {state === 'gold' && (
            <View
              style={{
                position: 'absolute',
                bottom: -2,
                right: -4,
                backgroundColor: '#EAB308',
                paddingHorizontal: 4,
                borderRadius: 6,
              }}
            >
              <Text style={{ fontSize: 9, fontWeight: '900', color: '#1E1B18' }}>+2</Text>
            </View>
          )}
        </Animated.View>
      ) : state === 'water' ? (
        <Animated.View
          style={[
            popAnimStyle,
            {
              width: cellSize * 0.56,
              height: cellSize * 0.56,
              borderRadius: 999,
              backgroundColor: '#3B82F6',
              borderBottomWidth: 4,
              borderBottomColor: '#1E40AF',
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
        >
        <Ionicons name="water" size={Math.max(22, cellSize * 0.34)} color="#FFFFFF" />
        </Animated.View>
      ) : null}
      {isTutorial && state === 'spark' && (
        <View
          style={{
            position: 'absolute',
            top: 4,
            backgroundColor: '#FBBF24',
            paddingHorizontal: 6,
            paddingVertical: 1,
            borderRadius: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <Ionicons name="arrow-down" size={10} color="#1E1B18" />
          <Text style={{ fontSize: 9, fontWeight: '900', color: '#1E1B18' }}>TAP</Text>
        </View>
      )}
    </Pressable>
  );
};

const ReflexBox3D = React.memo(ReflexBox3DInner);

export const SparkReflexScreen: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  return (
    <SparkReflexContent
      key={`${level}_${stageId}`}
      navigation={navigation}
      route={route}
    />
  );
};

const SparkReflexContent: React.FC<Props> = ({ navigation, route }) => {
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
  const isDark = colors.background === '#12151C';
  const sparkSkinId = (equippedCosmetics.sparkperson ?? 'classic') as MatchstickThemeId;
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

  const [cfg, setCfg] = useState(() => buildReflexConfig(level, stageId, 0));
  const [cells, setCells] = useState<CellPop[]>(() =>
    Array.from({ length: cfg.gridSize * cfg.gridSize }, () => 'empty')
  );
  const [score, setScore] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(cfg.timeSeconds);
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
      const next = buildReflexConfig(level, stageId, targetRound);
      setCfg(next);
      setRoundIndex(targetRound);
      setCells(Array.from({ length: next.gridSize * next.gridSize }, () => 'empty'));
      setScore(0);
      setSecondsLeft(next.timeSeconds);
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
          clearInterval(t);
          setFailReason('Time ran out before catching enough Spark Persons!');
          setShowFailedModal(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [isPlaying]);

  // Smooth staggered spawner with deterministic round PRNG (zero abrupt full-board wipes)
  useEffect(() => {
    if (!isPlaying) return;
    const total = cfg.gridSize * cfg.gridSize;
    const rand = mulberry32(cfg.seed);
    const expiryMap = new Map<number, number>();

    const spawnTick = () => {
      const now = Date.now();
      setCells((prev) => {
        const next = prev.length === total ? [...prev] : Array.from({ length: total }, () => 'empty' as CellPop);
        for (let i = 0; i < total; i++) {
          const exp = expiryMap.get(i);
          if (exp !== undefined && now >= exp) {
            next[i] = 'empty';
            expiryMap.delete(i);
          }
        }

        const freeIndices: number[] = [];
        for (let i = 0; i < total; i++) {
          if (next[i] === 'empty') freeIndices.push(i);
        }

        const burst = roundIndex >= 1 ? (rand() < 0.65 ? 2 : 1) : 1;
        for (let b = 0; b < burst && freeIndices.length > 0; b++) {
          const pick = Math.floor(rand() * freeIndices.length);
          const idx = freeIndices.splice(pick, 1)[0];
          const isGold = roundIndex >= 2 && rand() < 0.25;
          next[idx] = isGold ? 'gold' : 'spark';
          expiryMap.set(idx, now + cfg.dwellMs);
        }

        const waterCount = next.filter((c) => c === 'water').length;
        if (waterCount < cfg.maxWater && freeIndices.length > 0 && rand() < 0.75) {
          const pick = Math.floor(rand() * freeIndices.length);
          const idx = freeIndices.splice(pick, 1)[0];
          next[idx] = 'water';
          expiryMap.set(idx, now + cfg.dwellMs * 1.15);
        }

        return next;
      });
    };

    spawnTick();
    const interval = setInterval(spawnTick, cfg.spawnMs);
    return () => clearInterval(interval);
  }, [cfg.dwellMs, cfg.gridSize, cfg.maxWater, cfg.seed, cfg.spawnMs, isPlaying, roundIndex]);

  const handleRoundWin = useCallback(() => {
    playSoundEffect('clear', soundEnabled);
    if (hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (roundIndex + 1 < ROUNDS_PER_STAGE) {
      setShowRoundComplete(true);
      const t = setTimeout(() => {
        setShowRoundComplete(false);
        loadRound(roundIndex + 1);
      }, 1000);
      timersRef.current.push(t);
    } else {
      const res = completeStage(level, stageId, 'sparkreflex');
      setEarnedCoins(res.earnedCoins);
      setShowClearStamp(true);
    }
  }, [completeStage, hapticsEnabled, level, loadRound, roundIndex, soundEnabled, stageId]);

  const handleCellPress = useCallback(
    (idx: number) => {
      if (!isPlaying) return;
      const type = cells[idx];
      if (type === 'empty') return;

      setCells((prev) => prev.map((v, i) => (i === idx ? 'empty' : v)));

      if (type === 'spark' || type === 'gold') {
        playSoundEffect(type === 'gold' ? 'blast' : 'coin', soundEnabled);
        if (hapticsEnabled) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        const pts = type === 'gold' ? 2 : 1;
        const nextScore = score + pts;
        setScore(nextScore);
        if (nextScore >= cfg.targetSparks) {
          handleRoundWin();
        }
      } else {
        playSoundEffect('pour', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        if (nextFailed >= MAX_ATTEMPTS) {
          setFailReason('Tapped Water 3 times!');
          setShowFailedModal(true);
        }
      }
    },
    [
      cells,
      cfg.targetSparks,
      failedAttempts,
      handleRoundWin,
      hapticsEnabled,
      isPlaying,
      score,
      soundEnabled,
    ]
  );

  const handleHint = useCallback(() => {
    if (!isPlaying || hintsRemaining <= 0) return;
    if (!consumeHint()) return;
    playSoundEffect('coin', soundEnabled);
    setSecondsLeft((prev) => prev + 4);
    const nextScore = score + 2;
    setScore(nextScore);
    if (nextScore >= cfg.targetSparks) {
      handleRoundWin();
    }
  }, [cfg.targetSparks, consumeHint, handleRoundWin, hintsRemaining, isPlaying, score, soundEnabled]);

  const navigateAfterClear = useCallback(() => {
    const isLast = stageId >= STAGES_PER_LEVEL;
    const nextLevel = isLast ? Math.min(TOTAL_LEVELS, level + 1) : level;
    const nextStage = isLast ? 1 : stageId + 1;
    navigation.replace('StageSelect', {
      mode: 'sparkreflex',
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
    ? Math.min(width - 64, height - 340, 540)
    : isCoverOrCompact
      ? Math.min(width - 28, height - 310, 340)
      : Math.min(width - 40, height - 360, 420);
  const cellSize = Math.max(42, Math.floor((maxBoard - gap * (cfg.gridSize - 1)) / cfg.gridSize));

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
              <Ionicons name="flash" size={15} color="#0EA5E9" />
              <Text style={styles.pillText}>
                R{roundIndex + 1}/{ROUNDS_PER_STAGE} • {cfg.gridSize}×{cfg.gridSize} • {cfg.roundMode}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="flame" size={15} color="#F59E0B" />
              <Text style={styles.pillText}>
                {score}/{cfg.targetSparks}
              </Text>
            </View>
            <TimerBadge secondsLeft={secondsLeft} />
          </View>

          <Text style={styles.instruction}>
            Catch Spark Person popping out! Avoid Water splashes!
          </Text>

          <FirstStageGuideBanner
            visible={level === 1 && stageId <= 2 && roundIndex === 0 && !guideSkipped}
            text="Tap Spark Person, avoid Water!"
            onSkip={() => setGuideSkipped(true)}
          />

          <View style={{ gap }}>
            {Array.from({ length: cfg.gridSize }, (_, r) => (
              <View key={r} style={{ flexDirection: 'row', gap }}>
                {Array.from({ length: cfg.gridSize }, (_, c) => {
                  const idx = r * cfg.gridSize + c;
                  return (
                    <ReflexBox3D
                      key={c}
                      cellSize={cellSize}
                      state={cells[idx] ?? 'empty'}
                      isDark={isDark}
                      isTutorial={level === 1 && stageId <= 2 && roundIndex === 0 && !guideSkipped}
                      sparkSkinId={sparkSkinId}
                      onPress={() => handleCellPress(idx)}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          <View style={styles.controlsRow}>
            <HintButton hintsRemaining={hintsRemaining} onPress={handleHint} />
            <Text style={styles.hintCaption}>Hint adds +4s & +2 Sparks!</Text>
          </View>
        </View>

        <AdBannerBar />

        <StageStartModal
          visible={showStartModal}
          modeName="Spark Reflex"
          level={level}
          stageId={stageId}
          timeSeconds={cfg.timeSeconds}
          roundsLabel="4 Rounds"
          movesLabel={`Catch ${cfg.targetSparks} Sparks`}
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
          adRewardLabel="+1 Heart & Retry"
          onWatchAdHeart={() => {
            setShowFailedModal(false);
            setFailedAttempts(MAX_ATTEMPTS - 1);
            loadRound(roundIndex);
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
      alignItems: 'center',
      gap: 10,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.cardBackground,
      borderWidth: 1,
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
    },
    hintCaption: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
  });
