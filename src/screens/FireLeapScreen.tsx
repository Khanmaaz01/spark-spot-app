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
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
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
import { generateSparkFinderRound } from '../data/fireLeapPuzzles';
import { LEVEL_COMPLETION_COINS, STAGES_PER_LEVEL, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { MatchstickThemeId } from '../utils/playBilling';
import { playSoundEffect } from '../utils/soundEffects';

type Props = NativeStackScreenProps<RootStackParamList, 'FireLeapPuzzle'>;

const ROUNDS_PER_STAGE = 4;
const MAX_TRIES = 3;

const MatchboxSvg: React.FC<{ width: number; height: number }> = ({ width, height }) => (
  <Svg width={width} height={height} viewBox="0 0 68 80">
    <Defs>
      <LinearGradient id="boxTop" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#F5D08A" />
        <Stop offset="100%" stopColor="#C98D3B" />
      </LinearGradient>
      <LinearGradient id="boxFront" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0%" stopColor="#B91C1C" />
        <Stop offset="100%" stopColor="#7F1D1D" />
      </LinearGradient>
    </Defs>
    {/* Subtle floor shadow */}
    <Rect x={10} y={68} width={48} height={8} rx={4} fill="rgba(0,0,0,0.45)" />
    {/* Wooden inner drawer bottom */}
    <Rect x={10} y={18} width={48} height={54} rx={7} fill="#9A6B2F" stroke="#5C3A14" strokeWidth={1.6} />
    {/* Red striker side strip */}
    <Rect x={10} y={56} width={48} height={16} rx={5} fill="url(#boxFront)" stroke="#450A0A" strokeWidth={1.4} />
    {/* Striker texture dots */}
    <Circle cx={20} cy={64} r={1.6} fill="#FCA5A5" opacity={0.65} />
    <Circle cx={28} cy={64} r={1.6} fill="#FCA5A5" opacity={0.65} />
    <Circle cx={36} cy={64} r={1.6} fill="#FCA5A5" opacity={0.65} />
    <Circle cx={44} cy={64} r={1.6} fill="#FCA5A5" opacity={0.65} />
    {/* Outer sleeve top */}
    <Rect x={12} y={10} width={44} height={48} rx={7} fill="url(#boxTop)" stroke="#8A5A1E" strokeWidth={1.8} />
    {/* Label frame */}
    <Rect x={18} y={16} width={32} height={36} rx={5} fill="#FFFBEB" stroke="#D97706" strokeWidth={1.4} />
    {/* Flame emblem on box */}
    <Path
      d="M34 21 C38 26, 42 29, 40 35 C39 39, 36.5 41, 34 41 C31.5 41, 29 39, 28 35 C26 29, 30 26, 34 21 Z"
      fill="#F97316"
    />
    <Path
      d="M34 27 C36 30, 38 33, 37 36 C36.5 38, 35.2 39, 34 39 C32.8 39, 31.5 38, 31 36 C30 33, 32 30, 34 27 Z"
      fill="#FDE047"
    />
  </Svg>
);

type RoundPhase = 'show_person' | 'hide_in_box' | 'shuffling' | 'pick';

interface MatchboxTileProps {
  slotIndex: number;
  cols: number;
  cellW: number;
  cellH: number;
  hasSpark: boolean;
  isLifted: boolean;
  isHinted: boolean;
  isShaking: boolean;
  phase: RoundPhase;
  swapDurationMs: number;
  themeId: MatchstickThemeId;
  onPress: () => void;
}

const MatchboxTile: React.FC<MatchboxTileProps> = ({
  slotIndex,
  cols,
  cellW,
  cellH,
  hasSpark,
  isLifted,
  isHinted,
  isShaking,
  phase,
  swapDurationMs,
  themeId,
  onPress,
}) => {
  const r = Math.floor(slotIndex / cols);
  const c = slotIndex % cols;
  const targetX = c * cellW;
  const targetY = r * cellH;

  const posX = useSharedValue(targetX);
  const posY = useSharedValue(targetY);
  const liftY = useSharedValue(0);
  const tiltDeg = useSharedValue(0);
  const shakeDeg = useSharedValue(0);
  const hintScale = useSharedValue(1);
  const personY = useSharedValue(0);
  const personScale = useSharedValue(1);
  const personOpacity = useSharedValue(1);

  useEffect(() => {
    posX.set(withTiming(targetX, { duration: swapDurationMs, easing: Easing.inOut(Easing.quad) }));
    posY.set(withTiming(targetY, { duration: swapDurationMs, easing: Easing.inOut(Easing.quad) }));
  }, [targetX, targetY, swapDurationMs, posX, posY]);

  useEffect(() => {
    liftY.set(withTiming(isLifted ? -32 : 0, { duration: 240, easing: Easing.out(Easing.back(1.4)) }));
    tiltDeg.set(withTiming(isLifted ? -16 : 0, { duration: 240 }));
  }, [isLifted, liftY, tiltDeg]);

  useEffect(() => {
    if (!hasSpark) return;
    if (phase === 'show_person') {
      personY.set(0);
      personScale.set(
        withSequence(withTiming(1.14, { duration: 240 }), withTiming(1, { duration: 240 }))
      );
      personOpacity.set(1);
    } else if (phase === 'hide_in_box') {
      personY.set(withTiming(-24, { duration: 340, easing: Easing.in(Easing.quad) }));
      personScale.set(withTiming(0.25, { duration: 340 }));
      personOpacity.set(withTiming(0, { duration: 340 }));
    } else if (phase === 'pick' && isLifted) {
      personY.set(0);
      personScale.set(
        withSequence(withTiming(0.4, { duration: 10 }), withTiming(1.18, { duration: 180 }), withTiming(1, { duration: 120 }))
      );
      personOpacity.set(withTiming(1, { duration: 140 }));
    }
  }, [phase, hasSpark, isLifted, personY, personScale, personOpacity]);

  useEffect(() => {
    if (!isShaking) {
      shakeDeg.set(0);
      return;
    }
    shakeDeg.set(
      withSequence(
        withTiming(-11, { duration: 65 }),
        withTiming(11, { duration: 65 }),
        withTiming(-9, { duration: 65 }),
        withTiming(9, { duration: 65 }),
        withTiming(-5, { duration: 55 }),
        withTiming(0, { duration: 55 })
      )
    );
  }, [isShaking, shakeDeg]);

  useEffect(() => {
    if (!isHinted) {
      hintScale.set(1);
      return;
    }
    hintScale.set(
      withSequence(
        withTiming(1.12, { duration: 180 }),
        withTiming(0.96, { duration: 180 }),
        withTiming(1.08, { duration: 180 }),
        withTiming(1, { duration: 180 })
      )
    );
  }, [isHinted, hintScale]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: posX.value }, { translateY: posY.value }, { scale: hintScale.value }],
  }));

  const boxLiftStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: liftY.value },
      { rotate: `${tiltDeg.value + shakeDeg.value}deg` },
    ],
  }));

  const personAnimStyle = useAnimatedStyle(() => ({
    opacity: personOpacity.value,
    transform: [{ translateY: personY.value }, { scale: personScale.value }],
  }));

  const boxW = Math.round(cellW * 0.74);
  const boxH = Math.round(boxW * 1.16);
  const personSize = Math.max(24, Math.round(cellW * 0.54));

  const showPersonNow =
    hasSpark && (phase === 'show_person' || phase === 'hide_in_box' || (phase === 'pick' && isLifted));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 0,
          width: cellW,
          height: cellH,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: isLifted || showPersonNow ? 30 : 10,
        },
        containerStyle,
      ]}
    >
      <Pressable
        onPress={onPress}
        style={{
          width: cellW,
          height: cellH,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Empty shadow when wrong box lifted */}
        {isLifted && !hasSpark && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              bottom: Math.max(6, Math.round(cellH * 0.12)),
              width: Math.round(boxW * 0.45),
              height: 10,
              borderRadius: 999,
              backgroundColor: 'rgba(148,163,184,0.22)',
            }}
          />
        )}

        {/* Hint Golden Ring */}
        {isHinted && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: boxW + 10,
              height: boxH + 8,
              borderRadius: 14,
              borderWidth: 2.5,
              borderColor: '#FACC15',
              alignItems: 'flex-end',
              justifyContent: 'flex-end',
              zIndex: 5,
            }}
          >
            <TutorialHandSvg size={28} />
          </View>
        )}

        {/* Lifted 3D Matchstick Box */}
        <Animated.View style={boxLiftStyle}>
          <MatchboxSvg width={boxW} height={boxH} />
        </Animated.View>

        {/* Proper Matchstick Fire Person going into / popping out of box */}
        {showPersonNow && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                bottom: Math.max(4, Math.round(cellH * 0.08)),
                zIndex: 40,
              },
              personAnimStyle,
            ]}
          >
            <ThemedSparkPersonSvg size={personSize} themeId={themeId} />
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
};

export const FireLeapScreen: React.FC<Props> = ({ navigation, route }) => {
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
  const maxTries = unlockedGameUpgrades.includes('fireleap') ? MAX_TRIES + 1 : MAX_TRIES;

  const [roundIndex, setRoundIndex] = useState(0);
  const config = useMemo(
    () => generateSparkFinderRound(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );

  const totalBoxes = config.rows * config.cols;
  // boxSlotMap[boxId] = current slotIndex on grid
  const [boxSlots, setBoxSlots] = useState<number[]>(() =>
    Array.from({ length: totalBoxes }, (_, i) => i)
  );
  const [phase, setPhase] = useState<RoundPhase>('show_person');
  const [shakingBoxes, setShakingBoxes] = useState<Set<number>>(new Set());
  const [liftedBoxes, setLiftedBoxes] = useState<Set<number>>(
    () => new Set(config.initialSparkIndices)
  );
  const [foundSparks, setFoundSparks] = useState<Set<number>>(new Set());
  const [triesLeft, setTriesLeft] = useState(maxTries);
  const [hintBoxId, setHintBoxId] = useState<number | null>(null);
  const [guideSkipped, setGuideSkipped] = useState(false);
  const [statusTip, setStatusTip] = useState<string | null>(null);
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
    (cfg: ReturnType<typeof generateSparkFinderRound>) => {
      clearTimers();
      const n = cfg.rows * cfg.cols;
      const initialSlots = Array.from({ length: n }, (_, i) => i);
      setBoxSlots(initialSlots);
      setPhase('show_person');
      setShakingBoxes(new Set());
      setLiftedBoxes(new Set(cfg.initialSparkIndices));
      setFoundSparks(new Set());
      setHintBoxId(null);
      setStatusTip('WATCH! Fire Person is hiding in the Matchbox!');

      // Step 2: Animate Fire Person going into Matchstick Box + slam & shake
      const tHide = setTimeout(() => {
        setPhase('hide_in_box');
        playSoundEffect('snap', soundEnabled);

        const tCloseShake = setTimeout(() => {
          setLiftedBoxes(new Set());
          setShakingBoxes(new Set(cfg.initialSparkIndices));
          playSoundEffect('blast', soundEnabled);
          setStatusTip('SHAKE & SHUFFLE! Keep your eyes locked!');
        }, 340);

        const tShuffle = setTimeout(() => {
          setShakingBoxes(new Set());
          setPhase('shuffling');
          setStatusTip('SHUFFLING MATCHBOXES...');

          const currentMap = [...initialSlots];
          cfg.swapPairs.forEach(([slotA, slotB], stepIdx) => {
            const tSwap = setTimeout(() => {
              const boxA = currentMap.findIndex((s) => s === slotA);
              const boxB = currentMap.findIndex((s) => s === slotB);
              if (boxA >= 0 && boxB >= 0) {
                currentMap[boxA] = slotB;
                currentMap[boxB] = slotA;
                setBoxSlots([...currentMap]);
                playSoundEffect('tap', soundEnabled);
              }
            }, 180 + stepIdx * (cfg.swapDurationMs + 50));
            timersRef.current.push(tSwap);
          });

          const endShuffleAt = 180 + cfg.swapPairs.length * (cfg.swapDurationMs + 50) + 180;
          const tPick = setTimeout(() => {
            setPhase('pick');
            setStatusTip(`FIND ${cfg.sparkCount} FIRE PERSON${cfg.sparkCount > 1 ? 'S' : ''}!`);
          }, endShuffleAt);
          timersRef.current.push(tPick);
        }, 820);

        timersRef.current.push(tCloseShake, tShuffle);
      }, 1150);

      timersRef.current.push(tHide);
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

  const showTip = useCallback((msg: string) => {
    setStatusTip(msg);
  }, []);

  const handleBoxPress = (boxId: number) => {
    if (!hasStarted || phase !== 'pick' || isCleared || failReason) return;
    if (liftedBoxes.has(boxId)) return;

    const isSpark = config.initialSparkIndices.includes(boxId);
    setLiftedBoxes((prev) => new Set(prev).add(boxId));
    setHintBoxId(null);

    if (isSpark) {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSoundEffect('coin', soundEnabled);
      const nextFound = new Set(foundSparks).add(boxId);
      setFoundSparks(nextFound);

      if (nextFound.size >= config.sparkCount) {
        if (roundIndex + 1 < ROUNDS_PER_STAGE) {
          showTip('FOUND! Next round starting...');
          const tNext = setTimeout(() => {
            setRoundIndex((r) => r + 1);
          }, 850);
          timersRef.current.push(tNext);
        } else {
          const isFirstClear = !getLevelStats(level, 'fireleap').completedStages[stageId];
          const stageReward = 25 + (stageId === STAGES_PER_LEVEL ? LEVEL_COMPLETION_COINS : 0);
          setEarnedCoinsCount(isFirstClear ? stageReward : 0);
          playSoundEffect('clear', soundEnabled);
          const tClear = setTimeout(() => setIsCleared(true), 550);
          timersRef.current.push(tClear);
        }
      } else {
        showTip(`NICE! ${config.sparkCount - nextFound.size} more Spark to find!`);
      }
    } else {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      playSoundEffect('error', soundEnabled);
      const nextTries = triesLeft - 1;
      setTriesLeft(nextTries);
      if (nextTries <= 0) {
        setTimeout(() => setFailReason('OUT OF HEARTS!'), 420);
      } else {
        showTip('Empty Matchbox! Try another one!');
      }
    }
  };

  const handleUseHint = () => {
    if (!hasStarted || phase !== 'pick' || isCleared || failReason || hintsRemaining <= 0) return;
    if (hintBoxId !== null) {
      playSoundEffect('tap', soundEnabled);
      return;
    }
    const target = config.initialSparkIndices.find((id) => !foundSparks.has(id));
    if (target === undefined) return;
    if (!consumeHint()) return;
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('snap', soundEnabled);
    setHintBoxId(target);
    showTip('HINT: Tap the glowing yellow Matchstick Box!');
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

  const boardAvailW = Math.min(width - 20, 420);
  const boardAvailH = Math.min(height * 0.56, 480);
  const cellSize = Math.floor(Math.min(boardAvailW / config.cols, boardAvailH / config.rows));
  const gridW = config.cols * cellSize;
  const gridH = config.rows * cellSize;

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
          <Text style={styles.modeTitle}>SPARK FINDER</Text>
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
          { label: 'SPARKS', value: `${foundSparks.size} / ${config.sparkCount}`, tone: 'gold' },
          {
            label: 'HEARTS',
            value: `${triesLeft} / ${maxTries}`,
            tone: triesLeft <= 1 ? 'urgent' : 'success',
          },
        ]}
      />

      {statusTip && (
        <View style={styles.tipBanner}>
          <Text style={styles.tipText}>{statusTip}</Text>
        </View>
      )}

      <FirstStageGuideBanner
        visible={level === 1 && stageId <= 2 && roundIndex === 0 && !guideSkipped}
        text={
          phase === 'pick'
            ? 'Tap the glowing Matchbox!'
            : 'Watch which box Spark hides in!'
        }
        onSkip={() => setGuideSkipped(true)}
      />

      {/* Spotlight Arena with 3D Matchstick Boxes */}
      <View style={styles.boardOuter}>
        <View style={{ width: gridW, height: gridH, position: 'relative' }}>
          {boxSlots.map((slotIdx, boxId) => (
            <MatchboxTile
              key={`${stageId}_${roundIndex}_${boxId}`}
              slotIndex={slotIdx}
              cols={config.cols}
              cellW={cellSize}
              cellH={cellSize}
              hasSpark={config.initialSparkIndices.includes(boxId)}
              isLifted={liftedBoxes.has(boxId)}
              isHinted={
                hintBoxId === boxId ||
                (level === 1 &&
                  stageId <= 2 &&
                  roundIndex === 0 &&
                  !guideSkipped &&
                  phase === 'pick' &&
                  config.initialSparkIndices.includes(boxId) &&
                  !foundSparks.has(boxId))
              }
              isShaking={shakingBoxes.has(boxId)}
              phase={phase}
              swapDurationMs={config.swapDurationMs}
              themeId={(equippedCosmetics.sparkperson ?? 'classic') as MatchstickThemeId}
              onPress={() => handleBoxPress(boxId)}
            />
          ))}
        </View>
      </View>

      {/* Bottom Controls */}
      <View style={styles.bottomBar}>
        <Text style={styles.slideText}>
          {phase === 'pick'
            ? 'Tap the Matchstick Box hiding the Fire Spark!'
            : 'Keep your eyes on the Matchstick Boxes!'}
        </Text>
        <HintButton hintsRemaining={hintsRemaining} onPress={handleUseHint} />
      </View>

      <AdBannerBar />

      <StageStartModal
        visible={!hasStarted}
        modeName="Spark Finder"
        level={level}
        stageId={stageId}
        roundsLabel={`${ROUNDS_PER_STAGE} Rounds`}
        movesLabel={`${totalBoxes} Boxes • ${maxTries} ♥`}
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

      <ClearStamp
        visible={isCleared}
        coinsEarned={earnedCoinsCount}
        level={level}
        stageId={stageId}
        onClaim={() => {
          const res = completeStage(level, stageId, 'fireleap');
          if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
          setIsCleared(false);
          const goNext = () => {
            if (stageId < STAGES_PER_LEVEL) {
              navigation.replace('StageSelect', {
                mode: 'fireleap',
                level,
                autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
              });
            } else {
              navigation.replace('StageSelect', {
                mode: 'fireleap',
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
          completeStage(level, stageId, 'fireleap');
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

      <ExitConfirmModal
        visible={exitConfirmOpen}
        onStay={() => setExitConfirmOpen(false)}
        onLeave={() => {
          setExitConfirmOpen(false);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.background },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: COLORS.unlockedTile,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 3,
    },
    titleWrap: { alignItems: 'center', flex: 1 },
    modeTitle: { fontSize: 15, fontWeight: '900', color: '#D97706', letterSpacing: 1 },
    stageSub: { fontSize: 10, fontWeight: '800', color: COLORS.textSecondary },
    topRight: { flexDirection: 'row', gap: 5, alignItems: 'center' },
    tipBanner: {
      alignSelf: 'center',
      marginTop: 8,
      backgroundColor: COLORS.tintYellow,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: COLORS.hintYellowDark,
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 999,
      elevation: 2,
    },
    tipText: { fontSize: 11.5, fontWeight: '900', color: '#8A5600', textAlign: 'center' },
    boardOuter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
    bottomBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 8,
      gap: 10,
    },
    slideText: { fontSize: 11.5, fontWeight: '800', color: COLORS.textSecondary, flex: 1 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    soundCard: {
      width: '100%',
      maxWidth: 320,
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 7,
      borderColor: '#F59E0B',
      padding: 18,
      gap: 12,
      elevation: 8,
    },
    soundTitle: { fontSize: 16, fontWeight: '900', color: COLORS.textPrimary, textAlign: 'center' },
    soundRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    soundLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    soundDoneBtn: {
      backgroundColor: '#F59E0B',
      borderRadius: 14,
      borderBottomWidth: 4,
      borderBottomColor: '#B45309',
      paddingVertical: 10,
      alignItems: 'center',
      marginTop: 4,
    },
    soundDoneText: { fontSize: 13, fontWeight: '900', color: '#1E1B18' },
    pressed: { opacity: 0.85, transform: [{ scale: 0.96 }] },
  });
