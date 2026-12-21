import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar, InterstitialAdModal, useAdConfig } from '../components/AdManager';
import { Board } from '../components/Board';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  RoundCompleteOverlay,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { HintButton } from '../components/HintButton';
import { InventoryMatchstick } from '../components/MatchstickSVG';
import { TopHUD } from '../components/TopHUD';
import { useGame } from '../context/GameContext';
import { getStageForRound } from '../data/stages';
import { localizeInstruction, TRANSLATIONS } from '../i18n/translations';
import { MAX_ATTEMPTS, STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import {
  getActionsUsed,
  getHintSuggestion,
  getInitialActiveSet,
  isSolved,
} from '../utils/puzzleEngine';
import { playSoundEffect } from '../utils/soundEffects';

type Props = NativeStackScreenProps<RootStackParamList, 'Gameplay'>;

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
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { level, stageId } = route.params;
  const ROUNDS_PER_STAGE = 5;
  const [roundIndex, setRoundIndex] = useState(0);
  const stage = useMemo(
    () => getStageForRound(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );
  const {
    coins,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    language,
    getLevelStats,
    completeStage,
    consumeHint,
    setCurrentLevel,
  } = useGame();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 680;

  const t = TRANSLATIONS[language];

  const [activeIds, setActiveIds] = useState<Set<string>>(() =>
    stage ? getInitialActiveSet(stage) : new Set()
  );
  const [history, setHistory] = useState<Set<string>[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [hintSlotId, setHintSlotId] = useState<string | null>(null);
  const [hintActive, setHintActive] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState<string | undefined>(undefined);
  const [isPaused, setIsPaused] = useState(false);
  const [isLockedBoard, setIsLockedBoard] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const pendingAdvanceRef = useRef<(() => void) | null>(null);
  const { adsEnabled, interstitialEveryN } = useAdConfig();

  const [hasStarted] = useState(true);
  const [failReason, setFailReason] = useState<string | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [completedRoundOverlay, setCompletedRoundOverlay] = useState<number | null>(null);
  usePreventSystemBack(hasStarted && !isCleared && !failReason);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPendingTimer();
  }, []);

  const handleReset = useCallback(() => {
    if (!stage || isCleared) return;
    clearPendingTimer();
    setCompletedRoundOverlay(null);
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    const firstStage = getStageForRound(level, stageId, 0);
    setRoundIndex(0);
    setActiveIds(firstStage ? getInitialActiveSet(firstStage) : getInitialActiveSet(stage));
    setHistory([]);
    setSelectedSlotId(null);
    setHintSlotId(null);
    setHintActive(false);
    setFailedAttempts(0);
    setIsLockedBoard(false);
    setFailReason(null);
    setResetTrigger((prev) => prev + 1);
  }, [stage, isCleared, hapticsEnabled, soundEnabled, level, stageId]);

  const evaluateBoard = useCallback(
    (nextActive: Set<string>) => {
      if (!stage) return;
      const used = getActionsUsed(stage, nextActive);
      if (used < stage.actionLimit) return;

      if (isSolved(stage, nextActive)) {
        clearPendingTimer();
    setCompletedRoundOverlay(null);
        setHintSlotId(null);
        setHintActive(false);
        setSelectedSlotId(null);

        if (roundIndex + 1 < ROUNDS_PER_STAGE) {
          const nextRound = roundIndex + 1;
          const nextStage = getStageForRound(level, stageId, nextRound);
          if (nextStage) {
            if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            playSoundEffect('snap', soundEnabled);
            setCompletedRoundOverlay(roundIndex + 1);
            setRoundIndex(nextRound);
            setActiveIds(getInitialActiveSet(nextStage));
            setHistory([]);
            setIsLockedBoard(false);
            setResetTrigger((prev) => prev + 1);
            timeoutRef.current = setTimeout(() => {
              setCompletedRoundOverlay(null);
            }, 1400);
            return;
          }
        }

        setIsLockedBoard(true);
        setIsCleared(true);
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSoundEffect('clear', soundEnabled);

        const stats = getLevelStats(level, 'matchstick');
        const isFirstClear = !stats.completedStages[stage.id];
        const previewCoins = isFirstClear ? 25 : 5;
        setEarnedCoinsCount(previewCoins);
        setRewardText('STAGE CLEARED!');
      } else {
        setIsLockedBoard(true);
        setShakeTrigger((prev) => prev + 1);
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        playSoundEffect('error', soundEnabled);

        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);

        clearPendingTimer();
    setCompletedRoundOverlay(null);
        if (nextAttempts >= MAX_ATTEMPTS) {
          timeoutRef.current = setTimeout(() => {
            setFailReason('3 MISTAKES! TRY AGAIN');
          }, 450);
        } else {
          timeoutRef.current = setTimeout(() => {
            setActiveIds(getInitialActiveSet(stage));
    setHistory([]);
            setSelectedSlotId(null);
            setHintSlotId(null);
            setIsLockedBoard(false);
          }, 550);
        }
      }
    },
    [
      stage,
      level,
      stageId,
      roundIndex,
      failedAttempts,
      hapticsEnabled,
      soundEnabled,
      getLevelStats,
    ]
  );

  const handleTapSlot = useCallback(
    (slotId: string) => {
      if (!stage || isLockedBoard || isCleared) return;
      const initial = getInitialActiveSet(stage);
      const isActive = activeIds.has(slotId);

      if (stage.type === 'add') {
        if (!isActive) {
          const used = getActionsUsed(stage, activeIds);
          if (used >= stage.actionLimit) return;
          if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          playSoundEffect('snap', soundEnabled);
          const next = new Set(activeIds);
          next.add(slotId);
          setHistory((prev) => [...prev, new Set(activeIds)]);
          setActiveIds(next);
          if (hintSlotId === slotId) setHintSlotId(null);
          setHintActive(false);
          evaluateBoard(next);
        } else if (!initial.has(slotId)) {
          if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          playSoundEffect('tap', soundEnabled);
          const next = new Set(activeIds);
          next.delete(slotId);
          setHistory((prev) => [...prev, new Set(activeIds)]);
          setActiveIds(next);
        }
        return;
      }

      if (stage.type === 'remove') {
        if (isActive) {
          const used = getActionsUsed(stage, activeIds);
          if (used >= stage.actionLimit) return;
          if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          playSoundEffect('snap', soundEnabled);
          const next = new Set(activeIds);
          next.delete(slotId);
          setHistory((prev) => [...prev, new Set(activeIds)]);
          setActiveIds(next);
          if (hintSlotId === slotId) setHintSlotId(null);
          setHintActive(false);
          evaluateBoard(next);
        } else if (initial.has(slotId)) {
          if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          playSoundEffect('tap', soundEnabled);
          const next = new Set(activeIds);
          next.add(slotId);
          setHistory((prev) => [...prev, new Set(activeIds)]);
          setActiveIds(next);
        }
        return;
      }

      // Move mode
      if (isActive) {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        playSoundEffect('tap', soundEnabled);
        setSelectedSlotId((prev) => (prev === slotId ? null : slotId));
      } else if (selectedSlotId) {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        playSoundEffect('snap', soundEnabled);
        const next = new Set(activeIds);
        next.delete(selectedSlotId);
        next.add(slotId);
        setHistory((prev) => [...prev, new Set(activeIds)]);
        setActiveIds(next);
        setSelectedSlotId(null);
        setHintSlotId(null);
        setHintActive(false);
        evaluateBoard(next);
      }
    },
    [
      stage,
      isLockedBoard,
      isCleared,
      activeIds,
      selectedSlotId,
      hintSlotId,
      hapticsEnabled,
      soundEnabled,
      evaluateBoard,
    ]
  );

  const handleMoveSlot = useCallback(
    (fromSlotId: string, toSlotId: string) => {
      if (!stage || stage.type !== 'move' || isLockedBoard || isCleared) return;
      if (!activeIds.has(fromSlotId) || activeIds.has(toSlotId)) return;

      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      playSoundEffect('snap', soundEnabled);
      const next = new Set(activeIds);
      next.delete(fromSlotId);
      next.add(toSlotId);
      setHistory((prev) => [...prev, new Set(activeIds)]);
      setActiveIds(next);
      setSelectedSlotId(null);
      setHintSlotId(null);
      setHintActive(false);
      evaluateBoard(next);
    },
    [stage, isLockedBoard, isCleared, activeIds, hapticsEnabled, soundEnabled, evaluateBoard]
  );

  const handleUndo = useCallback(() => {
    if (isLockedBoard || isCleared || history.length === 0) return;
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    const prevSet = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setActiveIds(prevSet);
    setSelectedSlotId(null);
    setHintSlotId(null);
    setHintActive(false);
  }, [isLockedBoard, isCleared, history, hapticsEnabled, soundEnabled]);

  const handleUseHint = useCallback(() => {
    if (!stage || isLockedBoard || isCleared || hintsRemaining <= 0) return;
    const suggestion = getHintSuggestion(stage, activeIds);
    if (!suggestion) return;

    if (hintActive) {
      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      playSoundEffect('tap', soundEnabled);
      return;
    }

    const ok = consumeHint();
    if (!ok) return;

    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    setHintActive(true);
    if (stage.type === 'add' && suggestion.highlightSlotId) {
      setHintSlotId(suggestion.highlightSlotId);
    } else if (stage.type === 'remove' && suggestion.removeSlotId) {
      setHintSlotId(suggestion.removeSlotId);
    } else if (stage.type === 'move') {
      setHintSlotId(
        selectedSlotId
          ? (suggestion.highlightSlotId ?? suggestion.removeSlotId ?? null)
          : (suggestion.removeSlotId ?? suggestion.highlightSlotId ?? null)
      );
    }
  }, [
    stage,
    isLockedBoard,
    isCleared,
    hintsRemaining,
    hintActive,
    activeIds,
    selectedSlotId,
    hapticsEnabled,
    soundEnabled,
    consumeHint,
  ]);

  if (!stage) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyFallback}>
          <Text style={[styles.instructionText, isCompact && { fontSize: 15, lineHeight: 20 }]}>Stage not found.</Text>
          <Pressable onPress={() => navigation.navigate('MainTabs')} style={styles.modalBtn}>
            <Text style={styles.modalBtnText}>Home</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const actionsUsed = getActionsUsed(stage, activeIds);
  const actionsRemaining = Math.max(0, stage.actionLimit - actionsUsed);

  const tutorialArrow = (() => {
    if (level !== 1 || stage.id !== 1 || isCleared || failReason) return null;
    const suggestion = getHintSuggestion(stage, activeIds);
    if (!suggestion) return null;
    if (stage.type === 'add' && suggestion.highlightSlotId) {
      return {
        targetSlotId: suggestion.highlightSlotId,
        stepText:
          actionsUsed === 0
            ? 'STEP 1: Tap the glowing line at the arrow to place a matchstick!'
            : 'STEP 2: Tap the next arrow target to finish the shape!',
      };
    }
    if (stage.type === 'remove' && suggestion.removeSlotId) {
      return {
        targetSlotId: suggestion.removeSlotId,
        stepText: 'STEP 1: Tap the stick at the arrow to remove it!',
      };
    }
    if (stage.type === 'move' && suggestion.removeSlotId && suggestion.highlightSlotId) {
      if (!selectedSlotId) {
        return {
          targetSlotId: suggestion.removeSlotId,
          stepText: 'STEP 1: Tap or drag the stick at the arrow!',
        };
      }
      return {
        fromSlotId: selectedSlotId,
        targetSlotId: suggestion.highlightSlotId,
        stepText: 'STEP 2: Now tap the empty dashed slot!',
      };
    }
    return null;
  })();

  const hintArrow = (() => {
    if (!hintActive || isCleared || failReason) return null;
    const suggestion = getHintSuggestion(stage, activeIds);
    if (!suggestion) return null;
    if (stage.type === 'add' && suggestion.highlightSlotId) {
      return {
        targetSlotId: suggestion.highlightSlotId,
        stepText: 'HINT: Tap the glowing line to place a matchstick!',
      };
    }
    if (stage.type === 'remove' && suggestion.removeSlotId) {
      return {
        targetSlotId: suggestion.removeSlotId,
        stepText: 'HINT: Tap this glowing stick to remove it!',
      };
    }
    if (stage.type === 'move' && suggestion.removeSlotId && suggestion.highlightSlotId) {
      if (!selectedSlotId) {
        return {
          targetSlotId: suggestion.removeSlotId,
          stepText: 'HINT STEP 1: Tap or drag this glowing stick!',
        };
      }
      return {
        fromSlotId: selectedSlotId,
        targetSlotId: suggestion.highlightSlotId,
        stepText: 'HINT STEP 2: Tap this glowing line to drop it!',
      };
    }
    return null;
  })();

  const activeGuide = tutorialArrow ?? hintArrow;
  const difficultyBadge =
    level === 1
      ? stage.id <= 15
        ? { label: 'EASY', bg: '#10B981' }
        : stage.id <= 30
          ? { label: 'MEDIUM', bg: '#F59E0B' }
          : { label: 'HARD', bg: '#EF4444' }
      : level <= 15
        ? { label: 'EASY', bg: '#10B981' }
        : level <= 40
          ? { label: 'MEDIUM', bg: '#F59E0B' }
          : { label: 'HARD', bg: '#EF4444' };
  const localizedPrompt = localizeInstruction(
    language,
    stage.type,
    stage.actionLimit,
    stage.instruction
  );

  // Highlight numbers and key verbs/targets in the instruction
  const highlightWords = new Set([
    'add', 'move', 'remove', 'squares.', 'squares', 'triangles.', 'triangles', 'true.', 'true',
    'जोड़ें', 'हिलाएं', 'हटाएं', 'सही',
    'agrega', 'mueve', 'quita', 'verdadera',
    'ajoutez', 'déplacez', 'retirez', 'vraie.',
  ]);
  const promptTokens = localizedPrompt.split(' ');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AnimatedBackground />
      {/* Top HUD */}
      <TopHUD
        stageId={stage.id}
        level={stage.level}
        failedAttempts={failedAttempts}
        onBack={() => {
          if (hasStarted && !isCleared) {
            setExitConfirmOpen(true);
          } else {
            navigation.goBack();
          }
        }}
        onReset={handleReset}
        onPause={() => {
          playSoundEffect('tap', soundEnabled);
          setIsPaused(true);
        }}
      />

      {/* Highlighted Quest Instruction Card */}
      <View
        style={[
          styles.instructionCard,
          isCompact && { marginHorizontal: 12, paddingHorizontal: 12, paddingVertical: 8 },
        ]}
      >
        <View style={styles.instructionTopRow}>
          <View style={styles.modeTag}>
            <Text style={styles.modeTagText}>
              {stage.type.toUpperCase()} • {roundIndex + 1}/{ROUNDS_PER_STAGE}
            </Text>
          </View>
          <View style={styles.coinPill}>
            <Text style={styles.coinPillText}>★ {coins}  •  +25 ★</Text>
          </View>
        </View>
        <Text style={[styles.instructionText, isCompact && { fontSize: 15, lineHeight: 20 }]}>
          {promptTokens.map((word, idx) => {
            const isNumber = /^\d+$/.test(word);
            const isKey = highlightWords.has(word.toLowerCase());
            return (
              <Text
                key={idx}
                style={
                  isNumber
                    ? styles.highlightNumber
                    : isKey
                      ? styles.highlightWord
                      : undefined
                }
              >
                {word}
                {idx < promptTokens.length - 1 ? ' ' : ''}
              </Text>
            );
          })}
        </Text>

        <View style={styles.subInstructionRow}>
          <View
            style={{
              backgroundColor: difficultyBadge.bg,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
            }}
          >
            <Text style={{ fontSize: 10, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.7 }}>
              {difficultyBadge.label}
            </Text>
          </View>
          <View style={styles.remainingPill}>
            <Text style={styles.subInstructionText}>
              {stage.type === 'add' &&
                `${actionsRemaining} ${actionsRemaining === 1 ? t.matchstick : t.matchsticks} ${t.toAdd}`}
              {stage.type === 'move' && `${actionsRemaining} ${t.remaining}`}
              {stage.type === 'remove' &&
                `${actionsRemaining} ${actionsRemaining === 1 ? t.matchstick : t.matchsticks} ${t.toRemove}`}
            </Text>
          </View>
        </View>
      </View>

      {/* Interactive Tactile Puzzle Board Card */}
      <View style={styles.boardOuter}>
        <View style={styles.boardCard}>
          <Board
            key={resetTrigger}
            stage={stage}
            activeIds={activeIds}
            selectedSlotId={selectedSlotId}
            hintSlotId={activeGuide?.targetSlotId ?? hintSlotId}
            tutorialArrow={activeGuide}
            shakeTrigger={shakeTrigger}
            resetTrigger={resetTrigger}
            disabled={isLockedBoard || isCleared}
            hapticsEnabled={hapticsEnabled}
            onTapSlot={handleTapSlot}
            onMoveSlot={handleMoveSlot}
          />
          <ClearStamp
            visible={isCleared}
            coinsEarned={earnedCoinsCount}
            rewardText={rewardText}
            level={level}
            stageId={stage.id}
            onClaim={() => {
              const res = completeStage(level, stage.id, 'matchstick');
              if (res.earnedCoins > 0) {
                playSoundEffect('coin', soundEnabled);
              }
              setIsCleared(false);
              const goNext = () => {
                if (stage.id < STAGES_PER_LEVEL) {
                  navigation.replace('StageSelect', {
                    mode: 'matchstick',
                    level,
                    autoAdvance: { fromStage: stage.id, nextLevel: level, nextStage: stage.id + 1 },
                  });
                } else if (level < TOTAL_LEVELS) {
                  setCurrentLevel(level + 1);
                  navigation.replace('StageSelect', {
                    mode: 'matchstick',
                    level: level + 1,
                    autoAdvance: { fromStage: stage.id, nextLevel: level + 1, nextStage: 1 },
                  });
                } else {
                  navigation.navigate('MainTabs');
                }
              };
              if (adsEnabled && stage.id % interstitialEveryN === 0) {
                pendingAdvanceRef.current = goNext;
                setShowInterstitial(true);
              } else {
                goNext();
              }
            }}
            onBack={() => {
              setIsCleared(false);
              navigation.goBack();
            }}
          />
        </View>
      </View>

      {/* Bottom Tool Tray */}
      <View
        style={[
          styles.bottomDock,
          isCompact && { marginHorizontal: 12, paddingHorizontal: 10, paddingVertical: 8 },
        ]}
      >
        <View style={styles.inventoryDock}>
          {stage.type === 'add' ? (
            Array.from({ length: stage.actionLimit }).map((_, idx) => (
              <InventoryMatchstick key={idx} used={idx < actionsUsed} />
            ))
          ) : (
            <View style={styles.modeStatusBox}>
              <Text style={styles.modeStatusLabel} numberOfLines={2} adjustsFontSizeToFit>
                {stage.type === 'move' ? t.dragOrTapMove : t.tapToRemove}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.dockActions}>
          <Pressable
            onPress={handleUndo}
            disabled={isLockedBoard || isCleared || history.length === 0}
            style={({ pressed }) => [
              styles.undoBtn,
              (isLockedBoard || isCleared || history.length === 0) && styles.undoBtnDisabled,
              pressed && history.length > 0 && { opacity: 0.8, transform: [{ scale: 0.96 }] },
            ]}
          >
            <Ionicons name="arrow-undo" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.undoBtnText}>UNDO</Text>
          </Pressable>
          <HintButton
            hintsRemaining={hintsRemaining}
            onPress={handleUseHint}
            disabled={isLockedBoard || isCleared}
          />
        </View>
      </View>

      <AdBannerBar />

      <RoundCompleteOverlay
        visible={completedRoundOverlay !== null}
        completedRound={completedRoundOverlay ?? 1}
        totalRounds={ROUNDS_PER_STAGE}
      />

      <InterstitialAdModal
        visible={showInterstitial}
        onClose={() => {
          setShowInterstitial(false);
          const nextFn = pendingAdvanceRef.current;
          pendingAdvanceRef.current = null;
          if (nextFn) nextFn();
        }}
      />

      <ChallengeFailedModal
        visible={Boolean(failReason)}
        reason={failReason ?? 'OUT OF HEARTS!'}
        resourceType="hearts"
        resourceLeft={Math.max(0, MAX_ATTEMPTS - failedAttempts)}
        maxResource={MAX_ATTEMPTS}
        onRetry={handleReset}
        onWatchAdHeart={() => {
          setFailReason(null);
          setIsLockedBoard(false);
          setFailedAttempts((prev) => Math.max(0, prev - 1));
        }}
        onExit={() => {
          setFailReason(null);
          navigation.goBack();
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

      {/* Pause Modal */}
      <Modal
        visible={isPaused}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPaused(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t.paused}</Text>
            <Text style={styles.modalSubtitle}>
              {t.level} {level} • {t.stage} {stage.id}
            </Text>

            <Pressable
              onPress={() => setIsPaused(false)}
              style={({ pressed }) => [
                styles.modalBtn,
                styles.modalBtnPrimary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.modalBtnText}>{t.resume}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setIsPaused(false);
                handleReset();
              }}
              style={({ pressed }) => [styles.modalBtn, pressed && styles.pressed]}
            >
              <Text style={styles.modalBtnText}>{t.restart}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setIsPaused(false);
                navigation.goBack();
              }}
              style={({ pressed }) => [styles.modalBtn, pressed && styles.pressed]}
            >
              <Text style={styles.modalBtnText}>{t.stageSelect}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setIsPaused(false);
                navigation.navigate('MainTabs');
              }}
              style={({ pressed }) => [styles.modalBtn, pressed && styles.pressed]}
            >
              <Text style={styles.modalBtnText}>{t.home.toUpperCase()}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  instructionCard: {
    marginHorizontal: 18,
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  instructionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 6,
  },
  modeTag: {
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  coinPill: {
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1,
    borderColor: '#E8B838',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  coinPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#9A6300',
  },
  modeTagText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  instructionText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 24,
  },
  highlightNumber: {
    color: COLORS.accentRed,
    fontWeight: '900',
    fontSize: 20,
  },
  highlightWord: {
    color: COLORS.accentRed,
    fontWeight: '900',
  },
  subInstructionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  remainingPill: {
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1,
    borderColor: COLORS.hintYellow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  subInstructionText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  langQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  langQuickText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  boardOuter: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  boardCard: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: COLORS.unlockedBorder,
    borderBottomWidth: 5,
    padding: 8,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
  },
  dockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: COLORS.unlockedBorder,
  },
  undoBtnDisabled: {
    opacity: 0.4,
  },
  undoBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.4,
  },
  inventoryDock: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
  },
  modeStatusBox: {
    flexShrink: 1,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
  },
  modeStatusLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.6,
  },
  adBannerContainer: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  adBanner: {
    width: 320,
    height: 50,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 1,
  },
  emptyFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1.5,
  },
  modalSubtitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accentRed,
    letterSpacing: 1,
    marginTop: 2,
    marginBottom: 20,
  },
  modalBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    marginBottom: 10,
  },
  modalBtnPrimary: {
    backgroundColor: COLORS.hintYellow,
    borderColor: COLORS.hintYellowDark,
  },
  langModalLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 1,
    marginBottom: 6,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  langChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
  },
  langChipActive: {
    backgroundColor: COLORS.accentRed,
    borderColor: COLORS.accentRed,
  },
  langChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  langChipTextActive: {
    color: COLORS.white,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 1,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
