import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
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
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar, InterstitialAdModal, useAdConfig } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  FirstStageGuideBanner,
  GameAudioControls,
  GameStatsBar,
  StageStartModal,
  TutorialHandSvg,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { HintButton } from '../components/HintButton';
import { ThemedSparkPersonSvg } from '../components/ThemedSparkPersonSvg';
import { useGame } from '../context/GameContext';
import { generateSparkFocusRound, SparkFocusFormation } from '../data/sparkPuzzles';
import { LEVEL_COMPLETION_COINS, STAGES_PER_LEVEL, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { MatchstickThemeId } from '../utils/playBilling';
import { playSoundEffect } from '../utils/soundEffects';

type Props = NativeStackScreenProps<RootStackParamList, 'SparkPuzzle'>;

const ROUNDS_PER_STAGE = 4;
const MAX_TRIES = 3;

type RoundPhase = 'highlight' | 'disguise' | 'shuffling' | 'pick';

interface SlotPoint {
  x: number;
  y: number;
}

function computeFormationSlots(
  count: number,
  arenaW: number,
  arenaH: number,
  tileSize: number,
  formation: SparkFocusFormation
): SlotPoint[] {
  const cx = arenaW / 2;
  const cy = arenaH / 2;
  const points: SlotPoint[] = [];

  if (formation === 'grid') {
    const cols = count <= 4 ? 2 : count <= 9 ? 3 : 4;
    const rows = Math.ceil(count / cols);
    const cellW = Math.min(tileSize + 22, (arenaW - 24) / cols);
    const cellH = Math.min(tileSize + 22, (arenaH - 24) / rows);
    const startX = cx - (cols * cellW) / 2 + (cellW - tileSize) / 2;
    const startY = cy - (rows * cellH) / 2 + (cellH - tileSize) / 2;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      points.push({ x: startX + c * cellW, y: startY + r * cellH });
    }
    return points;
  }

  if (formation === 'diamond' || formation === 'rows') {
    const radiusX = Math.max(44, arenaW * 0.48 - tileSize * 0.56);
    const radiusY = Math.max(44, arenaH * 0.46 - tileSize * 0.56);
    for (let i = 0; i < count; i++) {
      if (formation === 'diamond') {
        const t = (i / count) * 4;
        const side = Math.floor(t);
        const f = t - side;
        let nx = 0;
        let ny = 0;
        if (side === 0) {
          nx = f;
          ny = -1 + f;
        } else if (side === 1) {
          nx = 1 - f;
          ny = f;
        } else if (side === 2) {
          nx = -f;
          ny = 1 - f;
        } else {
          nx = -1 + f;
          ny = -f;
        }
        points.push({ x: cx + nx * radiusX - tileSize / 2, y: cy + ny * radiusY - tileSize / 2 });
      } else {
        // Two staggered zig-zag rows
        const half = Math.ceil(count / 2);
        const isTop = i < half;
        const idxInRow = isTop ? i : i - half;
        const rowLen = isTop ? half : count - half;
        const spanW = Math.min(arenaW - tileSize - 16, rowLen * (tileSize + 14));
        const stepX = rowLen > 1 ? spanW / (rowLen - 1) : 0;
        const x = cx - spanW / 2 + idxInRow * stepX - tileSize / 2;
        const y = cy + (isTop ? -radiusY * 0.48 : radiusY * 0.48) - tileSize / 2;
        points.push({ x, y });
      }
    }
    return points;
  }

  if (count <= 8) {
    const radius = Math.max(40, Math.min(arenaW, arenaH) * 0.5 - tileSize * 0.58);
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
      points.push({
        x: cx + Math.cos(angle) * radius - tileSize / 2,
        y: cy + Math.sin(angle) * radius - tileSize / 2,
      });
    }
    return points;
  }

  // 2 concentric rings for 9..12 Spark Persons
  const outerCount = 8;
  const innerCount = count - outerCount;
  const outerR = Math.max(60, Math.min(arenaW, arenaH) * 0.5 - tileSize * 0.55);
  const innerR = Math.max(28, outerR * 0.45);

  for (let i = 0; i < outerCount; i++) {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / outerCount;
    points.push({
      x: cx + Math.cos(angle) * outerR - tileSize / 2,
      y: cy + Math.sin(angle) * outerR - tileSize / 2,
    });
  }
  for (let i = 0; i < innerCount; i++) {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / innerCount + Math.PI / innerCount;
    points.push({
      x: cx + Math.cos(angle) * innerR - tileSize / 2,
      y: cy + Math.sin(angle) * innerR - tileSize / 2,
    });
  }
  return points;
}

interface SparkPersonNodeProps {
  slotPoint: SlotPoint;
  tileSize: number;
  isTarget: boolean;
  isFound: boolean;
  isWrong: boolean;
  isHinted: boolean;
  phase: RoundPhase;
  swapDurationMs: number;
  shuffleFadeMs: number;
  themeId: MatchstickThemeId;
  onPress: () => void;
}

const SparkPersonNode: React.FC<SparkPersonNodeProps> = ({
  slotPoint,
  tileSize,
  isTarget,
  isFound,
  isWrong,
  isHinted,
  phase,
  swapDurationMs,
  shuffleFadeMs,
  themeId,
  onPress,
}) => {
  const posX = useSharedValue(slotPoint.x);
  const posY = useSharedValue(slotPoint.y);
  const popScale = useSharedValue(1);
  const shakeX = useSharedValue(0);
  const pulse = useSharedValue(1);
  const overlayOpacity = useSharedValue(1);
  const uniformOpacity = useSharedValue(0);

  useEffect(() => {
    const moved =
      Math.abs(posX.value - slotPoint.x) > 1 || Math.abs(posY.value - slotPoint.y) > 1;
    posX.value = withTiming(slotPoint.x, {
      duration: swapDurationMs,
      easing: Easing.inOut(Easing.cubic),
    });
    posY.value = withTiming(slotPoint.y, {
      duration: swapDurationMs,
      easing: Easing.inOut(Easing.cubic),
    });
    if (moved) {
      popScale.value = withSequence(
        withTiming(1.16, { duration: Math.round(swapDurationMs * 0.45) }),
        withTiming(1, { duration: Math.round(swapDurationMs * 0.55) })
      );
    }
  }, [slotPoint.x, slotPoint.y, swapDurationMs, posX, posY, popScale]);

  useEffect(() => {
    if (phase === 'highlight' && isTarget) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.12, { duration: 420 }),
          withTiming(0.96, { duration: 420 })
        ),
        -1,
        true
      );
    } else if (phase === 'disguise') {
      pulse.value = withSequence(
        withTiming(0.82, { duration: 150 }),
        withTiming(1.08, { duration: 180 }),
        withTiming(1, { duration: 150 })
      );
    } else {
      pulse.value = withTiming(1, { duration: 180 });
    }
  }, [phase, isTarget, pulse]);

  useEffect(() => {
    if (isWrong) {
      shakeX.value = withSequence(
        withTiming(-8, { duration: 55 }),
        withTiming(8, { duration: 55 }),
        withTiming(-6, { duration: 55 }),
        withTiming(6, { duration: 55 }),
        withTiming(0, { duration: 55 })
      );
    }
  }, [isWrong, shakeX]);

  useEffect(() => {
    if (isFound) {
      overlayOpacity.value = withTiming(1, { duration: 240 });
      uniformOpacity.value = withTiming(0, { duration: 240 });
    } else if (phase === 'highlight' || phase === 'disguise') {
      overlayOpacity.value = withTiming(1, { duration: 150 });
      uniformOpacity.value = withTiming(0, { duration: 150 });
    } else if (phase === 'shuffling') {
      overlayOpacity.value = withTiming(0, {
        duration: shuffleFadeMs,
        easing: Easing.inOut(Easing.ease),
      });
      uniformOpacity.value = withTiming(1, {
        duration: shuffleFadeMs,
        easing: Easing.inOut(Easing.ease),
      });
    } else {
      overlayOpacity.value = withTiming(0, { duration: 180 });
      uniformOpacity.value = withTiming(1, { duration: 180 });
    }
  }, [phase, isFound, shuffleFadeMs, overlayOpacity, uniformOpacity]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: posX.value + shakeX.value },
      { translateY: posY.value },
      { scale: popScale.value * pulse.value },
    ],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const uniformStyle = useAnimatedStyle(() => ({
    opacity: uniformOpacity.value,
  }));

  const personSize = Math.round(tileSize * 0.78);

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 0,
          width: tileSize,
          height: tileSize,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: (phase === 'highlight' && isTarget) || isFound || isHinted ? 25 : 10,
        },
        animStyle,
      ]}
    >
      <Pressable
        onPress={onPress}
        style={{
          width: tileSize,
          height: tileSize,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >

        {isHinted && !isFound && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: tileSize * 0.96,
              height: tileSize * 0.96,
              borderRadius: 999,
              borderWidth: 3,
              borderColor: '#FACC15',
              backgroundColor: 'rgba(250, 204, 21, 0.18)',
              alignItems: 'flex-end',
              justifyContent: 'flex-end',
            }}
          >
            <TutorialHandSvg size={28} />
          </View>
        )}

        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={isTarget ? uniformStyle : undefined}>
            <ThemedSparkPersonSvg size={personSize} themeId={themeId} />
          </Animated.View>
          {isTarget && (
            <Animated.View style={[{ position: 'absolute' }, overlayStyle]}>
              <ThemedSparkPersonSvg size={personSize} forceRedTarget />
            </Animated.View>
          )}
        </View>

        {isFound && (
          <View style={badgeStyles.foundBadge}>
            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
          </View>
        )}

        {isWrong && (
          <View style={badgeStyles.wrongBadge}>
            <Ionicons name="close" size={14} color="#FFFFFF" />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

const badgeStyles = StyleSheet.create({
  foundBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  wrongBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});

export const SparkPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width, height } = useWindowDimensions();
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;

  const {
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    equippedCosmetics,
    unlockedGameUpgrades,
    consumeHint,
    completeStage,
    getLevelStats,
  } = useGame();

  const { adsEnabled, interstitialEveryN } = useAdConfig();
  const maxTries = unlockedGameUpgrades.includes('spark') ? MAX_TRIES + 1 : MAX_TRIES;

  const [roundIndex, setRoundIndex] = useState(0);
  const config = useMemo(
    () => generateSparkFocusRound(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );

  // personSlotMap[personId] = current slotIndex on the circle
  const [personSlots, setPersonSlots] = useState<number[]>(() =>
    Array.from({ length: config.personCount }, (_, i) => i)
  );
  const [phase, setPhase] = useState<RoundPhase>('highlight');
  const [foundTargets, setFoundTargets] = useState<Set<number>>(new Set());
  const [wrongPicks, setWrongPicks] = useState<Set<number>>(new Set());
  const [triesLeft, setTriesLeft] = useState(maxTries);
  const [hintPersonId, setHintPersonId] = useState<number | null>(null);
  const [guideSkipped, setGuideSkipped] = useState(false);
  const [statusTip, setStatusTip] = useState<string>(
    'FOLLOW THE RED SPARK PERSON!'
  );
  const [hasStarted, setHasStarted] = useState(false);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [failReason, setFailReason] = useState<string | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const pendingAdvanceRef = useRef<(() => void) | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  usePreventSystemBack(hasStarted && !isCleared && !failReason);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startRoundSequence = useCallback(
    (cfg: ReturnType<typeof generateSparkFocusRound>) => {
      clearTimers();
      const initialSlots = Array.from({ length: cfg.personCount }, (_, i) => i);
      setPersonSlots(initialSlots);
      setPhase('highlight');
      setFoundTargets(new Set());
      setWrongPicks(new Set());
      setHintPersonId(null);
      setStatusTip(
        `FOLLOW THE ${cfg.targetCount > 1 ? `${cfg.targetCount} RED SPARKS` : 'RED SPARK PERSON'}!`
      );

      // Step 2: Disguise all Spark Persons to look identical
      const tDisguise = setTimeout(() => {
        setPhase('disguise');
        playSoundEffect('blast', soundEnabled);
        setStatusTip('GET READY! KEEP YOUR EYES LOCKED!');

        // Step 3: Shuffle around the circle
        const tShuffle = setTimeout(() => {
          setPhase('shuffling');
          setStatusTip('WATCH CLOSELY... SHUFFLING!');

          const currentMap = [...initialSlots];
          cfg.swapPairs.forEach(([slotA, slotB], stepIdx) => {
            const tSwap = setTimeout(() => {
              const pA = currentMap.findIndex((s) => s === slotA);
              const pB = currentMap.findIndex((s) => s === slotB);
              if (pA >= 0 && pB >= 0) {
                currentMap[pA] = slotB;
                currentMap[pB] = slotA;
                setPersonSlots([...currentMap]);
                playSoundEffect('tap', soundEnabled);
              }
            }, 160 + stepIdx * (cfg.swapDurationMs + 55));
            timersRef.current.push(tSwap);
          });

          const endShuffleAt = 160 + cfg.swapPairs.length * (cfg.swapDurationMs + 55) + 180;
          const tPick = setTimeout(() => {
            setPhase('pick');
            setStatusTip(
              `TAP THE ${cfg.targetCount > 1 ? `${cfg.targetCount} SPECIAL SPARKS` : 'SPECIAL SPARK PERSON'}!`
            );
          }, endShuffleAt);
          timersRef.current.push(tPick);
        }, 560);

        timersRef.current.push(tShuffle);
      }, 1350);

      timersRef.current.push(tDisguise);
    },
    [clearTimers, soundEnabled]
  );

  useEffect(() => {
    if (!hasStarted || isCleared || failReason) return;
    const t = setTimeout(() => {
      startRoundSequence(config);
    }, 40);
    return () => {
      clearTimeout(t);
      clearTimers();
    };
  }, [hasStarted, roundIndex, isCleared, failReason, config, startRoundSequence, clearTimers]);

  const handlePersonPress = (personId: number) => {
    if (!hasStarted || phase !== 'pick' || isCleared || failReason) return;
    if (foundTargets.has(personId) || wrongPicks.has(personId)) return;

    const isTarget = config.initialTargetIndices.includes(personId);
    setHintPersonId(null);

    if (isTarget) {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSoundEffect('coin', soundEnabled);
      const nextFound = new Set(foundTargets).add(personId);
      setFoundTargets(nextFound);

      if (nextFound.size >= config.targetCount) {
        if (roundIndex + 1 < ROUNDS_PER_STAGE) {
          setStatusTip('SHARP EYES! Next round starting...');
          const tNext = setTimeout(() => {
            setRoundIndex((r) => r + 1);
          }, 850);
          timersRef.current.push(tNext);
        } else {
          const isFirstClear = !getLevelStats(level, 'spark').completedStages[stageId];
          const stageReward = 25 + (stageId === STAGES_PER_LEVEL ? LEVEL_COMPLETION_COINS : 0);
          setEarnedCoinsCount(isFirstClear ? stageReward : 0);
          playSoundEffect('clear', soundEnabled);
          const tClear = setTimeout(() => setIsCleared(true), 550);
          timersRef.current.push(tClear);
        }
      } else {
        setStatusTip(`NICE! ${config.targetCount - nextFound.size} more to find!`);
      }
    } else {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      playSoundEffect('error', soundEnabled);
      setWrongPicks((prev) => new Set(prev).add(personId));
      const nextTries = triesLeft - 1;
      setTriesLeft(nextTries);
      if (nextTries <= 0) {
        setTimeout(() => setFailReason('OUT OF HEARTS!'), 420);
      } else {
        setStatusTip('Not that one! Keep focusing!');
      }
    }
  };

  const handleUseHint = () => {
    if (!hasStarted || phase !== 'pick' || isCleared || failReason || hintsRemaining <= 0) return;
    if (hintPersonId !== null) {
      playSoundEffect('tap', soundEnabled);
      return;
    }
    const target = config.initialTargetIndices.find((id) => !foundTargets.has(id));
    if (target === undefined) return;
    if (!consumeHint()) return;
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('snap', soundEnabled);
    setHintPersonId(target);
    setStatusTip('HINT: Tap the glowing yellow Spark Person!');
  };

  const handleRetry = () => {
    clearTimers();
    setTriesLeft(maxTries);
    setFailReason(null);
    if (roundIndex !== 0) {
      setRoundIndex(0);
    } else {
      startRoundSequence(config);
    }
  };

  const arenaSize = Math.min(width - 24, height * 0.52, 400);
  const tileSize = Math.max(
    54,
    Math.min(82, Math.floor(arenaSize / (config.personCount >= 9 ? 4.4 : 3.7)))
  );
  const slotPoints = useMemo(
    () =>
      computeFormationSlots(
        config.personCount,
        arenaSize,
        arenaSize,
        tileSize,
        config.formation
      ),
    [config.personCount, config.formation, arenaSize, tileSize]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AnimatedBackground />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setExitConfirmOpen(true)}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={styles.modeTitle}>SPARK FOCUS</Text>
          <Text style={styles.stageSub}>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>

        <View style={styles.topRight}>
          <GameAudioControls />
          <Pressable
            onPress={() => startRoundSequence(config)}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          >
            <Ionicons name="refresh" size={20} color={_themeColors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <GameStatsBar
        items={[
          { label: 'ROUND', value: `${roundIndex + 1} / ${ROUNDS_PER_STAGE}`, tone: 'default' },
          { label: 'TARGETS', value: `${foundTargets.size} / ${config.targetCount}`, tone: 'gold' },
          {
            label: 'HEARTS',
            value: `${triesLeft} / ${maxTries}`,
            tone: triesLeft <= 1 ? 'urgent' : 'success',
          },
        ]}
      />

      {/* Attention Prompt Banner */}
      <View style={styles.promptWrap}>
        <Text style={styles.promptHeadline}>TEST YOUR ATTENTION!</Text>
        <View style={styles.tipBanner}>
          <Text style={styles.tipText}>{statusTip}</Text>
        </View>
      </View>

      <FirstStageGuideBanner
        visible={level === 1 && stageId <= 2 && roundIndex === 0 && !guideSkipped}
        text={
          phase === 'pick'
            ? 'Tap the glowing Spark Person!'
            : 'Keep your eyes on the RED Spark!'
        }
        onSkip={() => setGuideSkipped(true)}
      />

      {/* Circular Attention Arena */}
      <View style={styles.boardOuter}>
        <View
          style={[
            styles.arenaCircle,
            {
              width: arenaSize,
              height: arenaSize,
            },
          ]}
        >
          {personSlots.map((slotIdx, personId) => {
            const point = slotPoints[slotIdx] ?? { x: 0, y: 0 };
            return (
              <SparkPersonNode
                key={`${stageId}_${roundIndex}_${personId}`}
                slotPoint={point}
                tileSize={tileSize}
                isTarget={config.initialTargetIndices.includes(personId)}
                isFound={foundTargets.has(personId)}
                isWrong={wrongPicks.has(personId)}
                isHinted={
                  hintPersonId === personId ||
                  (level === 1 &&
                    stageId <= 2 &&
                    roundIndex === 0 &&
                    !guideSkipped &&
                    phase === 'pick' &&
                    config.initialTargetIndices.includes(personId) &&
                    !foundTargets.has(personId))
                }
                phase={phase}
                swapDurationMs={config.swapDurationMs}
                shuffleFadeMs={Math.max(
                  1500,
                  Math.round(config.swapPairs.length * (config.swapDurationMs + 55) * 0.72)
                )}
                themeId={(equippedCosmetics.sparkperson ?? 'classic') as MatchstickThemeId}
                onPress={() => handlePersonPress(personId)}
              />
            );
          })}
        </View>
      </View>

      {/* Bottom Controls */}
      <View style={styles.bottomBar}>
        <Text style={styles.slideText}>
          {phase === 'pick'
            ? 'Tap the Spark Person you followed!'
            : 'Keep your eyes locked on the Red Spark!'}
        </Text>
        <HintButton hintsRemaining={hintsRemaining} onPress={handleUseHint} />
      </View>

      <AdBannerBar />

      <StageStartModal
        visible={!hasStarted}
        modeName="Spark Focus"
        level={level}
        stageId={stageId}
        roundsLabel={`${ROUNDS_PER_STAGE} Rounds`}
        movesLabel={`${config.personCount} Sparks • ${maxTries} ♥`}
        rewardCoins={25 + (stageId === STAGES_PER_LEVEL ? LEVEL_COMPLETION_COINS : 0)}
        onStart={() => setHasStarted(true)}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failReason)}
        reason={failReason ?? 'TRY AGAIN!'}
        resourceType="hearts"
        resourceLeft={triesLeft}
        maxResource={maxTries}
        adRewardLabel="WATCH AD FOR +1 HEART"
        onRetry={handleRetry}
        onWatchAdHeart={() => {
          setTriesLeft(1);
          setFailReason(null);
        }}
        onExit={() => navigation.goBack()}
      />

      <ExitConfirmModal
        visible={exitConfirmOpen}
        onStay={() => setExitConfirmOpen(false)}
        onLeave={() => {
          setExitConfirmOpen(false);
          navigation.goBack();
        }}
      />

      <ClearStamp
        visible={isCleared}
        coinsEarned={earnedCoinsCount}
        level={level}
        stageId={stageId}
        onClaim={() => {
          const res = completeStage(level, stageId, 'spark');
          if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
          setIsCleared(false);
          const goNext = () => {
            if (stageId < STAGES_PER_LEVEL) {
              navigation.replace('StageSelect', {
                mode: 'spark',
                level,
                autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
              });
            } else {
              navigation.replace('StageSelect', {
                mode: 'spark',
                level: Math.min(100, level + 1),
                autoAdvance: {
                  fromStage: stageId,
                  nextLevel: Math.min(100, level + 1),
                  nextStage: 1,
                },
              });
            }
          };
          if (adsEnabled && stageId % interstitialEveryN === 0) {
            pendingAdvanceRef.current = goNext;
            setShowInterstitial(true);
          } else {
            goNext();
          }
        }}
        onBack={() => {
          completeStage(level, stageId, 'spark');
          setIsCleared(false);
          navigation.goBack();
        }}
      />

      <InterstitialAdModal
        visible={showInterstitial}
        onClose={() => {
          setShowInterstitial(false);
          const fn = pendingAdvanceRef.current;
          pendingAdvanceRef.current = null;
          fn?.();
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingTop: 6,
      paddingBottom: 6,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: COLORS.unlockedTile,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 3,
    },
    pressed: {
      opacity: 0.75,
      transform: [{ scale: 0.96 }],
    },
    titleWrap: {
      alignItems: 'center',
    },
    modeTitle: {
      fontSize: 16,
      fontWeight: '900',
      color: COLORS.accentRed,
      letterSpacing: 1,
    },
    stageSub: {
      fontSize: 11,
      fontWeight: '800',
      color: COLORS.textSecondary,
    },
    topRight: {
      flexDirection: 'row',
      gap: 8,
    },
    promptWrap: {
      alignItems: 'center',
      marginTop: 4,
      gap: 4,
    },
    promptHeadline: {
      fontSize: 15,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.8,
    },
    tipBanner: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: COLORS.tintRed,
      borderWidth: 1.5,
      borderColor: '#EF4444',
    },
    tipText: {
      fontSize: 12,
      fontWeight: '800',
      color: COLORS.accentRed,
      textAlign: 'center',
    },
    boardOuter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    arenaCircle: {
      position: 'relative',
      backgroundColor: 'transparent',
    },
    bottomBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingBottom: 6,
    },
    slideText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: COLORS.textSecondary,
      marginRight: 10,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.55)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    soundCard: {
      width: '100%',
      maxWidth: 320,
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 20,
      padding: 20,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      gap: 14,
    },
    soundTitle: {
      fontSize: 17,
      fontWeight: '900',
      color: COLORS.textPrimary,
      textAlign: 'center',
    },
    soundRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    soundLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: COLORS.textPrimary,
    },
    closeBtn: {
      backgroundColor: COLORS.accentRed,
      borderRadius: 12,
      paddingVertical: 10,
      alignItems: 'center',
    },
    closeBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '900',
      letterSpacing: 0.8,
    },
  });
