import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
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
const PLAYER_SIZE = 50;
const PLAYER_X = 52;
const GRAVITY = -1650; // px/s^2 (y is height above ground)
const JUMP_VELOCITY = 630;

interface WorldEntity {
  id: number;
  kind: 'water' | 'airWater' | 'spark' | 'platform';
  x: number;
  y: number; // height above ground
  w: number;
  h: number;
  collected?: boolean;
}

function buildJumpConfig(level: number, stageId: number, roundIndex: number) {
  const globalStage = (level - 1) * 50 + stageId;
  const targetSparks = Math.min(14, 4 + roundIndex * 2 + Math.floor((globalStage - 1) / 4));
  const speed = Math.min(340, 175 + (globalStage - 1) * 5 + roundIndex * 24);
  const spawnIntervalMs = Math.max(760, 1320 - (globalStage - 1) * 14 - roundIndex * 85);
  return { targetSparks, speed, spawnIntervalMs, globalStage };
}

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

  const arenaW = Math.min(width - 28, 460);
  const arenaH = Math.max(250, Math.min(height - 340, 380));
  const groundH = 44;

  const [showStartModal, setShowStartModal] = useState(true);
  const [roundIndex, setRoundIndex] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [showRoundComplete, setShowRoundComplete] = useState(false);
  const [showClearStamp, setShowClearStamp] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [hasJumpedOnce, setHasJumpedOnce] = useState(false);

  const cfg = useMemo(
    () => buildJumpConfig(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );

  // Render state driven by 60fps ref simulation
  const [playerY, setPlayerY] = useState(0);
  const [entities, setEntities] = useState<WorldEntity[]>([]);
  const [sparksCollected, setSparksCollected] = useState(0);
  const [shieldMs, setShieldMs] = useState(0);
  const [groundScroll, setGroundScroll] = useState(0);

  const simRef = useRef({
    py: 0,
    vy: 0,
    jumpsUsed: 0,
    entities: [] as WorldEntity[],
    nextId: 1,
    spawnTimerMs: 600,
    sparks: 0,
    invincibleMs: 0,
    shieldMs: 0,
    scroll: 0,
    roundWon: false,
  });

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  usePreventSystemBack(!showClearStamp && !showFailedModal);

  const resetSimForRound = useCallback(() => {
    simRef.current = {
      py: 0,
      vy: 0,
      jumpsUsed: 0,
      entities: [
        {
          id: 9001,
          kind: 'spark',
          x: arenaW * 0.62,
          y: 64,
          w: 36,
          h: 36,
        },
        {
          id: 9002,
          kind: 'water',
          x: arenaW * 0.88,
          y: 0,
          w: 42,
          h: 34,
        },
      ],
      nextId: 1,
      spawnTimerMs: 400,
      sparks: 0,
      invincibleMs: 0,
      shieldMs: 0,
      scroll: 0,
      roundWon: false,
    };
    setPlayerY(0);
    setEntities(simRef.current.entities);
    setSparksCollected(0);
    setShieldMs(0);
  }, [arenaW]);

  const loadRound = useCallback(
    (targetRound: number) => {
      clearAllTimers();
      setRoundIndex(targetRound);
      resetSimForRound();
    },
    [clearAllTimers, resetSimForRound]
  );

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
      }, 1050);
      timersRef.current.push(t);
    } else {
      const res = completeStage(level, stageId, 'sparkjump');
      setEarnedCoins(res.earnedCoins);
      setShowClearStamp(true);
    }
  }, [completeStage, hapticsEnabled, level, loadRound, roundIndex, soundEnabled, stageId]);

  const handleTapJump = useCallback(() => {
    if (showStartModal || showClearStamp || showFailedModal || showRoundComplete || showExitConfirm) {
      return;
    }
    const sim = simRef.current;
    if (sim.roundWon || sim.jumpsUsed >= 2) return;

    sim.vy = sim.jumpsUsed === 0 ? JUMP_VELOCITY : JUMP_VELOCITY * 0.88;
    sim.jumpsUsed += 1;
    setHasJumpedOnce(true);

    playSoundEffect(sim.jumpsUsed === 1 ? 'jump' : 'blast', soundEnabled);
    if (hapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [
    hapticsEnabled,
    showClearStamp,
    showExitConfirm,
    showFailedModal,
    showRoundComplete,
    showStartModal,
    soundEnabled,
  ]);

  const handleHint = useCallback(() => {
    if (hintsRemaining <= 0 || showStartModal || showClearStamp || showFailedModal) return;
    if (!consumeHint()) return;
    playSoundEffect('coin', soundEnabled);
    const sim = simRef.current;
    sim.shieldMs = 3500;
    sim.sparks += 2;
    setShieldMs(3500);
    setSparksCollected(sim.sparks);
    if (sim.sparks >= cfg.targetSparks && !sim.roundWon) {
      sim.roundWon = true;
      handleRoundWin();
    }
  }, [
    cfg.targetSparks,
    consumeHint,
    handleRoundWin,
    hintsRemaining,
    showClearStamp,
    showFailedModal,
    showStartModal,
    soundEnabled,
  ]);

  const isPlaying =
    !showStartModal &&
    !showClearStamp &&
    !showFailedModal &&
    !showRoundComplete &&
    !showExitConfirm;

  // Main 60fps runner loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = Date.now();

    const step = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      if (sim.roundWon) return;

      // Update timers
      if (sim.invincibleMs > 0) sim.invincibleMs = Math.max(0, sim.invincibleMs - dt * 1000);
      if (sim.shieldMs > 0) sim.shieldMs = Math.max(0, sim.shieldMs - dt * 1000);

      // Physics
      sim.vy += GRAVITY * dt;
      let nextPy = sim.py + sim.vy * dt;
      if (nextPy <= 0) {
        nextPy = 0;
        sim.vy = 0;
        sim.jumpsUsed = 0;
      }

      // Move entities
      sim.scroll = (sim.scroll + cfg.speed * dt) % 44;
      const moved: WorldEntity[] = [];
      for (const ent of sim.entities) {
        const nx = ent.x - cfg.speed * dt;
        if (nx + ent.w < -20 || ent.collected) continue;

        // Platform landing
        if (ent.kind === 'platform') {
          const pRight = PLAYER_X + PLAYER_SIZE * 0.78;
          const pLeft = PLAYER_X + PLAYER_SIZE * 0.22;
          const overlapsX = pRight > nx && pLeft < nx + ent.w;
          const platTop = ent.y + ent.h;
          if (overlapsX && sim.vy <= 0 && sim.py >= platTop - 10 && nextPy <= platTop) {
            nextPy = platTop;
            sim.vy = 0;
            sim.jumpsUsed = 0;
          }
        }

        // Collision box
        const pL = PLAYER_X + 8;
        const pR = PLAYER_X + PLAYER_SIZE - 8;
        const pB = nextPy + 4;
        const pT = nextPy + PLAYER_SIZE - 6;

        const eL = nx + 4;
        const eR = nx + ent.w - 4;
        const eB = ent.y + 2;
        const eT = ent.y + ent.h - 2;

        const hit = pR > eL && pL < eR && pT > eB && pB < eT;

        if (hit && ent.kind === 'spark') {
          ent.collected = true;
          sim.sparks += 1;
          playSoundEffect('coin', soundEnabled);
          if (hapticsEnabled) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          if (sim.sparks >= cfg.targetSparks && !sim.roundWon) {
            sim.roundWon = true;
            setSparksCollected(sim.sparks);
            handleRoundWin();
            return;
          }
          continue;
        }

        if (hit && (ent.kind === 'water' || ent.kind === 'airWater')) {
          if (sim.invincibleMs <= 0 && sim.shieldMs <= 0) {
            sim.invincibleMs = 1200;
            playSoundEffect('pour', soundEnabled);
            if (hapticsEnabled) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            }
            setFailedAttempts((prev) => {
              const nextF = prev + 1;
              if (nextF >= MAX_ATTEMPTS) {
                setShowFailedModal(true);
              }
              return nextF;
            });
          }
        }

        moved.push({ ...ent, x: nx });
      }

      // Spawn new entities
      sim.spawnTimerMs -= dt * 1000;
      if (sim.spawnTimerMs <= 0) {
        sim.spawnTimerMs = cfg.spawnIntervalMs * (0.85 + Math.random() * 0.35);
        const roll = Math.random();
        const idBase = sim.nextId++;

        if (roll < 0.36) {
          // Ground water + high spark above it
          moved.push({ id: idBase * 10 + 1, kind: 'water', x: arenaW + 10, y: 0, w: 42, h: 34 });
          moved.push({ id: idBase * 10 + 2, kind: 'spark', x: arenaW + 14, y: 92, w: 34, h: 34 });
        } else if (roll < 0.68) {
          // Elevated 3D matchbox platform + spark on top
          const platY = 64 + Math.floor(Math.random() * 34);
          moved.push({ id: idBase * 10 + 1, kind: 'platform', x: arenaW + 10, y: platY, w: 84, h: 18 });
          moved.push({
            id: idBase * 10 + 2,
            kind: 'spark',
            x: arenaW + 34,
            y: platY + 26,
            w: 34,
            h: 34,
          });
        } else if (roll < 0.85 && (roundIndex >= 1 || cfg.globalStage >= 2)) {
          // Mid-air floating water drop + ground spark
          moved.push({ id: idBase * 10 + 1, kind: 'airWater', x: arenaW + 12, y: 88, w: 36, h: 36 });
          moved.push({ id: idBase * 10 + 2, kind: 'spark', x: arenaW + 14, y: 10, w: 34, h: 34 });
        } else {
          // Pair of sparks!
          moved.push({ id: idBase * 10 + 1, kind: 'spark', x: arenaW + 10, y: 14, w: 34, h: 34 });
          moved.push({ id: idBase * 10 + 2, kind: 'spark', x: arenaW + 64, y: 74, w: 34, h: 34 });
        }
      }

      sim.py = nextPy;
      sim.entities = moved;
      setPlayerY(nextPy);
      setEntities(moved);
      setSparksCollected(sim.sparks);
      setShieldMs(sim.shieldMs);
      setGroundScroll(sim.scroll);

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    arenaW,
    cfg.globalStage,
    cfg.spawnIntervalMs,
    cfg.speed,
    cfg.targetSparks,
    handleRoundWin,
    hapticsEnabled,
    isPlaying,
    roundIndex,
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

  const showTutorial = level === 1 && stageId === 1 && roundIndex === 0 && !hasJumpedOnce;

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
              <Ionicons name="rocket" size={15} color="#10B981" />
              <Text style={styles.pillText}>
                Round {roundIndex + 1}/{ROUNDS_PER_STAGE}
              </Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="sparkles" size={15} color="#F59E0B" />
              <Text style={styles.pillText}>
                {sparksCollected}/{cfg.targetSparks} Sparks
              </Text>
            </View>
          </View>

          {/* 3D Side-Scrolling Runner Arena */}
          <Pressable
            onPressIn={handleTapJump}
            style={[
              styles.arena,
              {
                width: arenaW,
                height: arenaH,
                backgroundColor: isDark ? '#182234' : '#FFF8EC',
                borderColor: shieldMs > 0 ? '#FBBF24' : colors.unlockedBorder,
              },
            ]}
          >
            {/* Background decorative clouds/embers */}
            <View style={[styles.skyGlow, { opacity: isDark ? 0.14 : 0.35 }]} />

            {showTutorial && (
              <View style={styles.tutorialBanner}>
                <Ionicons name="arrow-up" size={16} color="#1E1B18" />
                <Text style={styles.tutorialBannerText}>TAP ANYWHERE TO JUMP &amp; DOUBLE-JUMP!</Text>
              </View>
            )}

            {/* Entities */}
            {entities.map((ent) => {
              const bottom = groundH + ent.y;
              if (ent.kind === 'platform') {
                return (
                  <View
                    key={ent.id}
                    style={{
                      position: 'absolute',
                      left: ent.x,
                      bottom,
                      width: ent.w,
                      height: ent.h,
                      borderRadius: 8,
                      backgroundColor: '#D97706',
                      borderWidth: 1.5,
                      borderColor: '#F59E0B',
                      borderBottomWidth: 5,
                      borderBottomColor: '#78350F',
                    }}
                  />
                );
              }
              if (ent.kind === 'spark') {
                return (
                  <View
                    key={ent.id}
                    style={{
                      position: 'absolute',
                      left: ent.x,
                      bottom,
                      width: ent.w,
                      height: ent.h,
                      borderRadius: ent.w / 2,
                      backgroundColor: '#F59E0B',
                      borderWidth: 2,
                      borderColor: '#FDE68A',
                      borderBottomWidth: 4,
                      borderBottomColor: '#B45309',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="sparkles" size={18} color="#FFFFFF" />
                  </View>
                );
              }
              return (
                <View
                  key={ent.id}
                  style={{
                    position: 'absolute',
                    left: ent.x,
                    bottom,
                    width: ent.w,
                    height: ent.h,
                    borderRadius: 12,
                    backgroundColor: '#3B82F6',
                    borderWidth: 1.5,
                    borderColor: '#93C5FD',
                    borderBottomWidth: 5,
                    borderBottomColor: '#1E40AF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="water" size={20} color="#FFFFFF" />
                </View>
              );
            })}

            {/* 3D Spark Person Runner */}
            <View
              style={{
                position: 'absolute',
                left: PLAYER_X,
                bottom: groundH + playerY,
                width: PLAYER_SIZE,
                height: PLAYER_SIZE,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: PLAYER_SIZE / 2,
                backgroundColor: shieldMs > 0 ? 'rgba(251, 191, 36, 0.28)' : 'transparent',
                borderWidth: shieldMs > 0 ? 2 : 0,
                borderColor: '#FBBF24',
              }}
            >
              <ThemedSparkPersonSvg size={PLAYER_SIZE} themeId={sparkSkinId} />
            </View>

            {/* 3D Scrolling Wooden Ground Track */}
            <View
              style={[
                styles.groundTrack,
                {
                  height: groundH,
                  backgroundColor: isDark ? '#3F2712' : '#C98D3B',
                  borderTopColor: '#F5D08A',
                },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  gap: 24,
                  transform: [{ translateX: -groundScroll }],
                }}
              >
                {Array.from({ length: 14 }, (_, i) => (
                  <View
                    key={i}
                    style={{
                      width: 20,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: isDark ? '#78350F' : '#8A5A1E',
                    }}
                  />
                ))}
              </View>
            </View>
          </Pressable>

          <View style={styles.controlsRow}>
            <HintButton hintsRemaining={hintsRemaining} onPress={handleHint} />
            <View style={styles.touchHintPill}>
              <Ionicons name="hand-left" size={18} color="#10B981" />
              <Text style={styles.touchHintText}>Tap screen to Jump &amp; Double-Jump!</Text>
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
          movesLabel={`Collect ${cfg.targetSparks} Sparks`}
          rewardCoins={10 + level * 2}
          onStart={() => {
            resetSimForRound();
            setShowStartModal(false);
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
          reason="Spark Person hit Water 3 times!"
          resourceType="hearts"
          resourceLeft={0}
          maxResource={MAX_ATTEMPTS}
          heartsLeft={0}
          adRewardLabel="+1 Heart"
          onWatchAdHeart={() => {
            setShowFailedModal(false);
            setFailedAttempts(MAX_ATTEMPTS - 1);
            simRef.current.invincibleMs = 1500;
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
    arena: {
      borderRadius: 24,
      borderWidth: 2,
      borderBottomWidth: 8,
      overflow: 'hidden',
      position: 'relative',
      elevation: 6,
    },
    skyGlow: {
      position: 'absolute',
      top: -40,
      right: -30,
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: '#FDE68A',
    },
    tutorialBanner: {
      position: 'absolute',
      top: 16,
      alignSelf: 'center',
      backgroundColor: '#FBBF24',
      borderWidth: 1.5,
      borderColor: '#B45309',
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      zIndex: 10,
    },
    tutorialBannerText: {
      fontSize: 11.5,
      fontWeight: '900',
      color: '#1E1B18',
    },
    groundTrack: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      borderTopWidth: 4,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      maxWidth: 440,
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
  });
