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

type Props = NativeStackScreenProps<RootStackParamList, 'SparkJumpPuzzle'>;

const ROUNDS_PER_STAGE = 4;
const COLS = 5;

interface LaneConfig {
  row: number;
  isSafeBank: boolean;
  safeCols: number[];
  moving: boolean;
  dir: 1 | -1;
  speedMs: number;
}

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

function buildJumpRound(level: number, stageId: number, roundIndex: number) {
  const globalStage = (level - 1) * 50 + stageId;
  const seed = ((level * 99991) ^ (stageId * 1307) ^ ((roundIndex + 1) * 541) ^ 0x91e5a3) >>> 0;
  const rand = mulberry32(seed);

  const baseLanes = globalStage >= 6 ? 6 : 5;
  const laneCount = Math.min(7, baseLanes + Math.floor(roundIndex / 2) + (roundIndex === 3 ? 1 : 0));
  const baseSpeed = Math.max(290, 780 - (globalStage - 1) * 10 - roundIndex * 75);

  const lanes: LaneConfig[] = [];
  for (let r = 0; r < laneCount; r++) {
    if (r === 0 || r === laneCount - 1) {
      lanes.push({
        row: r,
        isSafeBank: true,
        safeCols: [0, 1, 2, 3, 4],
        moving: false,
        dir: 1,
        speedMs: 0,
      });
    } else {
      const safeCount = r % 2 === 1 ? (level > 10 || roundIndex >= 2 ? 1 : 2) : 2;
      const startCol = Math.floor(rand() * COLS);
      const safeCols: number[] = [];
      for (let i = 0; i < safeCount; i++) {
        safeCols.push((startCol + i) % COLS);
      }
      const moving = stageId > 1 || level > 1 || roundIndex > 0;
      lanes.push({
        row: r,
        isSafeBank: false,
        safeCols,
        moving,
        dir: r % 2 === 0 ? 1 : -1,
        speedMs: Math.max(380, baseSpeed - (r % 3) * 65),
      });
    }
  }

  return {
    laneCount,
    goalCol: Math.floor(rand() * COLS),
    lanes,
  };
}

interface SparkPlayer3DProps {
  posKey: string;
  size: number;
  themeId: MatchstickThemeId;
}

const SparkPlayer3D: React.FC<SparkPlayer3DProps> = ({ posKey, size, themeId }) => {
  const hopScale = useSharedValue(1);
  const hopY = useSharedValue(0);

  useEffect(() => {
    hopScale.value = withSequence(
      withSpring(1.22, { damping: 8, stiffness: 280 }),
      withSpring(1, { damping: 12 })
    );
    hopY.value = withSequence(
      withSpring(-8, { damping: 8, stiffness: 280 }),
      withSpring(0, { damping: 12 })
    );
  }, [posKey, hopScale, hopY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hopY.value }, { scale: hopScale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <ThemedSparkPersonSvg size={size} themeId={themeId} />
    </Animated.View>
  );
};

export const SparkJumpScreen: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  return (
    <SparkJumpContent
      key={`${level}_${stageId}`}
      navigation={navigation}
      route={route}
    />
  );
};

const SparkJumpContent: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const { width, height } = useWindowDimensions();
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
  const [showRoundComplete, setShowRoundComplete] = useState(false);
  const [showClearStamp, setShowClearStamp] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [hintCol, setHintCol] = useState<{ row: number; col: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [roundData, setRoundData] = useState(() => buildJumpRound(level, stageId, 0));
  const [playerPos, setPlayerPos] = useState({ row: roundData.laneCount - 1, col: 2 });
  const [laneOffsets, setLaneOffsets] = useState<number[]>(() =>
    Array.from({ length: roundData.laneCount }, () => 0)
  );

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
      const next = buildJumpRound(level, stageId, targetRound);
      setRoundData(next);
      setRoundIndex(targetRound);
      setPlayerPos({ row: next.laneCount - 1, col: 2 });
      setLaneOffsets(Array.from({ length: next.laneCount }, () => 0));
      setHintCol(null);
      setStatusMsg(null);
    },
    [clearAllTimers, level, stageId]
  );

  // Moving platform ticker
  useEffect(() => {
    if (showStartModal || showClearStamp || showFailedModal || showRoundComplete || showExitConfirm) {
      return;
    }
    const tickMs = Math.max(320, 780 - level * 18 - stageId * 6 - roundIndex * 70);
    const interval = setInterval(() => {
      setLaneOffsets((prev) =>
        prev.map((off, idx) => {
          const lane = roundData.lanes[idx];
          if (!lane || !lane.moving) return off;
          return (off + lane.dir + COLS) % COLS;
        })
      );
      // Ride along with the moving raft so water never replaces the box under Spark Person
      setPlayerPos((prev) => {
        const lane = roundData.lanes[prev.row];
        if (!lane || !lane.moving) return prev;
        return { row: prev.row, col: (prev.col + lane.dir + COLS) % COLS };
      });
    }, tickMs);
    return () => clearInterval(interval);
  }, [
    level,
    roundData.lanes,
    roundIndex,
    showClearStamp,
    showExitConfirm,
    showFailedModal,
    showRoundComplete,
    showStartModal,
    stageId,
  ]);

  const isCellSafe = useCallback(
    (row: number, col: number, offsets: number[]) => {
      const lane = roundData.lanes[row];
      if (!lane) return false;
      if (lane.isSafeBank) return true;
      const offset = offsets[row] ?? 0;
      return lane.safeCols.some((sc) => (sc + offset) % COLS === col);
    },
    [roundData.lanes]
  );

  const handleMove = useCallback(
    (dr: number, dc: number) => {
      if (showStartModal || showClearStamp || showFailedModal || showRoundComplete) return;

      const nr = Math.max(0, Math.min(roundData.laneCount - 1, playerPos.row + dr));
      const nc = Math.max(0, Math.min(COLS - 1, playerPos.col + dc));
      if (nr === playerPos.row && nc === playerPos.col) return;

      setHintCol(null);

      // Check goal
      if (nr === 0) {
        if (nc === roundData.goalCol || Math.abs(nc - roundData.goalCol) <= 1) {
          playSoundEffect('clear', soundEnabled);
          if (hapticsEnabled) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          }
          setPlayerPos({ row: 0, col: roundData.goalCol });

          if (roundIndex + 1 < ROUNDS_PER_STAGE) {
            setShowRoundComplete(true);
            const t = setTimeout(() => {
              setShowRoundComplete(false);
              loadRound(roundIndex + 1);
            }, 1050);
            timersRef.current.push(t);
          } else {
            const res = completeStage(level, stageId, 'sparkjump');
            setEarnedCoins(res.earnedCoins);
            setShowClearStamp(true);
          }
          return;
        }
      }

      if (isCellSafe(nr, nc, laneOffsets)) {
        playSoundEffect('jump', soundEnabled);
        if (hapticsEnabled) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        setPlayerPos({ row: nr, col: nc });
        setStatusMsg(null);
      } else {
        playSoundEffect('pour', soundEnabled);
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        setPlayerPos({ row: roundData.laneCount - 1, col: 2 });
        setStatusMsg('Splash! Land on the wooden matchbox rafts!');
        if (nextFailed >= MAX_ATTEMPTS) {
          setShowFailedModal(true);
        }
      }
    },
    [
      completeStage,
      failedAttempts,
      hapticsEnabled,
      isCellSafe,
      laneOffsets,
      level,
      loadRound,
      playerPos.col,
      playerPos.row,
      roundData.goalCol,
      roundData.laneCount,
      roundIndex,
      showClearStamp,
      showFailedModal,
      showRoundComplete,
      showStartModal,
      soundEnabled,
      stageId,
    ]
  );

  const handleHint = useCallback(() => {
    if (hintsRemaining <= 0 || showStartModal || showClearStamp || showFailedModal) return;
    const targetRow = Math.max(0, playerPos.row - 1);
    const lane = roundData.lanes[targetRow];
    if (!lane) return;
    const safeCol =
      targetRow === 0
        ? roundData.goalCol
        : (lane.safeCols[0] + (laneOffsets[targetRow] ?? 0)) % COLS;

    if (!consumeHint()) return;
    playSoundEffect('coin', soundEnabled);
    setHintCol({ row: targetRow, col: safeCol });
    setStatusMsg('Golden beacon marks a safe platform ahead!');
  }, [
    consumeHint,
    hintsRemaining,
    laneOffsets,
    playerPos.row,
    roundData.goalCol,
    roundData.lanes,
    showClearStamp,
    showFailedModal,
    showStartModal,
    soundEnabled,
  ]);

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

  const boardW = Math.min(width - 36, 420);
  const cellSize = Math.floor(
    Math.min((boardW - 24) / COLS, (height - 390) / roundData.laneCount)
  );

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
              <Ionicons name="flame" size={15} color="#10B981" />
              <Text style={styles.pillText}>
                Round {roundIndex + 1}/{ROUNDS_PER_STAGE}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="layers" size={15} color="#F59E0B" />
              <Text style={styles.pillText}>{roundData.laneCount} Lanes</Text>
            </View>
          </View>

          <Text style={styles.instruction}>
            Hop across the wooden matchbox rafts to reach the Golden Flame!
          </Text>

          {/* Grid */}
          <View style={styles.gridWrap}>
            {roundData.lanes.map((lane, r) => (
              <View key={r} style={{ flexDirection: 'row', gap: 6 }}>
                {Array.from({ length: COLS }, (_, c) => {
                  const isPlayer = playerPos.row === r && playerPos.col === c;
                  const isGoal = r === 0 && c === roundData.goalCol;
                  const safe = isCellSafe(r, c, laneOffsets);
                  const isHint = hintCol?.row === r && hintCol?.col === c;

                  let bg = isDark ? '#0D3B66' : '#CFE9FF';
                  if (lane.isSafeBank) {
                    bg = isDark ? '#1F2937' : '#EFE7DA';
                  } else if (safe) {
                    bg = isDark ? '#92400E' : '#F5D08A';
                  }
                  if (isGoal) {
                    bg = isDark ? '#78350F' : '#FEF3C7';
                  }

                  const lipCol = isGoal
                    ? '#D97706'
                    : lane.isSafeBank
                      ? isDark
                        ? '#111827'
                        : '#D3C5B0'
                      : safe
                        ? '#9A3412'
                        : isDark
                          ? '#0A2847'
                          : '#93C5FD';

                  const tutorialCol =
                    level === 1 && stageId === 1 && roundIndex === 0 && r === Math.max(0, playerPos.row - 1)
                      ? r === 0
                        ? roundData.goalCol
                        : Array.from({ length: COLS }, (_, ci) => ci).find(
                            (ci) =>
                              Math.abs(ci - playerPos.col) <= 1 && isCellSafe(r, ci, laneOffsets)
                          )
                      : undefined;
                  const isTutorial = tutorialCol === c && !isPlayer;

                  return (
                    <Pressable
                      key={c}
                      onPressIn={() => {
                        const dr = r - playerPos.row;
                        const dc = c - playerPos.col;
                        if (Math.abs(dr) <= 1 && Math.abs(dc) <= 1 && (dr !== 0 || dc !== 0)) {
                          handleMove(dr, dc);
                        }
                      }}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        borderRadius: 14,
                        backgroundColor: bg,
                        borderWidth: isHint || isTutorial ? 2.5 : 1.5,
                        borderColor: isHint || isTutorial
                          ? '#FBBF24'
                          : safe || lane.isSafeBank
                            ? 'rgba(0,0,0,0.12)'
                            : 'rgba(30,136,229,0.35)',
                        borderBottomWidth: 5,
                        borderBottomColor: lipCol,
                        alignItems: 'center',
                        justifyContent: 'center',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.14,
                        shadowRadius: 4,
                        elevation: 3,
                      }}
                    >
                      {isPlayer ? (
                        <SparkPlayer3D
                          posKey={`${playerPos.row}-${playerPos.col}`}
                          size={Math.max(30, cellSize * 0.72)}
                          themeId={sparkSkinId}
                        />
                      ) : isGoal ? (
                        <Ionicons name="trophy" size={Math.max(20, cellSize * 0.48)} color="#F59E0B" />
                      ) : !lane.isSafeBank && !safe ? (
                        <Ionicons
                          name="water"
                          size={Math.max(16, cellSize * 0.36)}
                          color={isDark ? '#60A5FA' : '#2563EB'}
                        />
                      ) : null}
                      {isTutorial && !isPlayer && (
                        <View style={styles.tutorialPill}>
                          <Ionicons name="arrow-down" size={11} color="#1E1B18" />
                          <Text style={styles.tutorialPillText}>TAP</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          <Text style={styles.statusText}>
            {statusMsg ?? 'Tap any adjacent wooden raft to hop!'}
          </Text>

          {/* Touch-only Controls */}
          <View style={styles.controlsRow}>
            <HintButton hintsRemaining={hintsRemaining} onPress={handleHint} />
            <View style={styles.touchHintPill}>
              <Ionicons name="finger-print" size={18} color="#10B981" />
              <Text style={styles.touchHintText}>Tap rafts directly to hop!</Text>
            </View>
          </View>
        </View>

        <AdBannerBar />

        <StageStartModal
          visible={showStartModal}
          modeName="Spark Jump"
          level={level}
          stageId={stageId}
          roundsLabel="4 Rounds"
          movesLabel={`${roundData.laneCount} Lanes`}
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
          reason="Spark fell into the water 3 times!"
          resourceType="hearts"
          resourceLeft={0}
          maxResource={MAX_ATTEMPTS}
          heartsLeft={0}
          adRewardLabel="+1 Heart"
          onWatchAdHeart={() => {
            setShowFailedModal(false);
            setFailedAttempts(MAX_ATTEMPTS - 1);
            setPlayerPos({ row: roundData.laneCount - 1, col: 2 });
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
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    gridWrap: {
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sparkBadge: {
      width: '74%',
      height: '74%',
      borderRadius: 999,
      backgroundColor: '#EA580C',
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
      maxWidth: 420,
      paddingBottom: 4,
    },
    touchHintPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 50,
      borderRadius: 25,
      backgroundColor: colors.cardBackground,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: colors.unlockedBorder,
      paddingHorizontal: 14,
    },
    touchHintText: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    tutorialPill: {
      position: 'absolute',
      top: 2,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      backgroundColor: '#FBBF24',
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#B45309',
    },
    tutorialPillText: {
      fontSize: 9,
      fontWeight: '900',
      color: '#1E1B18',
    },
  });
