import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  GameAudioControls,
  GameStatsBar,
  RoundCompleteOverlay,
  StageStartModal,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { HintButton } from '../components/HintButton';
import { useGame } from '../context/GameContext';
import { STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';
import { getMatchstickTheme } from '../utils/playBilling';

type Props = NativeStackScreenProps<RootStackParamList, 'MemoryPuzzle'>;

const ICON_POOL: { icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { icon: 'flame', color: '#D93829' },
  { icon: 'bulb', color: '#E0B232' },
  { icon: 'star', color: '#D4A359' },
  { icon: 'trophy', color: '#B55400' },
  { icon: 'heart', color: '#C9184A' },
  { icon: 'planet', color: '#6A1B4D' },
  { icon: 'leaf', color: '#2E7D32' },
  { icon: 'diamond', color: '#0077B6' },
  { icon: 'rocket', color: '#D93829' },
  { icon: 'musical-notes', color: '#6A1B4D' },
  { icon: 'camera', color: '#1E3A5F' },
  { icon: 'compass', color: '#2E7D32' },
  { icon: 'gift', color: '#D93829' },
  { icon: 'bicycle', color: '#0077B6' },
  { icon: 'umbrella', color: '#6A1B4D' },
  { icon: 'prism', color: '#B55400' },
  { icon: 'paw', color: '#7A6F66' },
  { icon: 'sunny', color: '#E0B232' },
  { icon: 'moon', color: '#1E3A5F' },
  { icon: 'snow', color: '#0077B6' },
  { icon: 'thunderstorm', color: '#2C241E' },
  { icon: 'hourglass', color: '#B5843D' },
  { icon: 'key', color: '#D4A359' },
  { icon: 'medal', color: '#E0B232' },
  { icon: 'ribbon', color: '#C9184A' },
  { icon: 'rose', color: '#D93829' },
  { icon: 'telescope', color: '#1E3A5F' },
  { icon: 'watch', color: '#2C241E' },
  { icon: 'sparkles', color: '#6A1B4D' },
  { icon: 'airplane', color: '#0077B6' },
];

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildDeck(level: number, stageId: number, roundIndex = 0) {
  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  const isTriplet = globalStage >= 12 && globalStage % 3 === 0;
  const matchSize = isTriplet ? 3 : 2;

  let diffLabel = 'EASY';
  let diffColor = '#16A34A';
  let baseGroups = 3;

  if (globalStage <= 4) {
    diffLabel = 'EASY';
    diffColor = '#16A34A';
    baseGroups = 3 + Math.floor(roundIndex / 2); // 6 -> 8 -> 10 tiles
  } else if (globalStage <= 12) {
    diffLabel = 'MEDIUM';
    diffColor = '#D97706';
    baseGroups = 4 + Math.floor((roundIndex * 3) / 4); // 8 -> 14 tiles
  } else if (globalStage <= 25) {
    diffLabel = 'HARD';
    diffColor = '#1E3A5F';
    baseGroups = isTriplet ? 4 + Math.floor(roundIndex / 2) : 5 + roundIndex; // 10 -> 18 tiles
  } else if (globalStage <= 50) {
    diffLabel = 'EXPERT';
    diffColor = '#7C3AED';
    baseGroups = isTriplet ? 4 + Math.floor(roundIndex / 2) : 6 + roundIndex; // 12 -> 20 tiles
  } else {
    diffLabel = 'MASTER';
    diffColor = '#DC2626';
    baseGroups = isTriplet ? 5 + Math.floor(roundIndex / 2) : 7 + roundIndex; // 14 -> 22 tiles
  }

  const groupCount = Math.min(ICON_POOL.length, baseGroups);

  const globalRound = ((level - 1) * STAGES_PER_LEVEL + (stageId - 1)) * 5 + roundIndex + 1;
  const rng = seededRng((globalRound * 2654435761 + 13) >>> 0);
  const poolCopy = [...ICON_POOL];
  for (let i = poolCopy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [poolCopy[i], poolCopy[j]] = [poolCopy[j], poolCopy[i]];
  }

  const chosen = poolCopy.slice(0, Math.min(groupCount, poolCopy.length));
  const repeated = isTriplet ? [...chosen, ...chosen, ...chosen] : [...chosen, ...chosen];
  const cards = repeated.map((item, idx) => ({
    id: idx,
    icon: item.icon,
    accent: item.color,
  }));

  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return { cards, matchSize, groupCount, diffLabel, diffColor };
}

interface MemoryFlipCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  tileSize: number;
  isOpen: boolean;
  isDone: boolean;
  isHinted: boolean;
  customBackBg?: string;
  customBackBorder?: string;
  hasProBack: boolean;
  themeColors: ThemeColors;
  styles: ReturnType<typeof makeStyles>;
  onPress: () => void;
}

const MemoryFlipCard: React.FC<MemoryFlipCardProps> = ({
  icon,
  accent,
  tileSize,
  isOpen,
  isDone,
  isHinted,
  customBackBg,
  customBackBorder,
  hasProBack,
  themeColors,
  styles,
  onPress,
}) => {
  const flip = useSharedValue(isOpen ? 1 : 0);
  const pop = useSharedValue(1);

  useEffect(() => {
    flip.set(withTiming(isOpen ? 1 : 0, { duration: 240 }));
  }, [isOpen, flip]);

  useEffect(() => {
    if (isDone) {
      pop.set(
        withSequence(
          withTiming(1.08, { duration: 110 }),
          withSpring(1, { damping: 12, stiffness: 220 })
        )
      );
    }
  }, [isDone, pop]);

  const backStyle = useAnimatedStyle(() => {
    const deg = interpolate(flip.value, [0, 1], [0, 180]);
    return {
      opacity: flip.value < 0.5 ? 1 : 0,
      transform: [{ perspective: 800 }, { rotateY: `${deg}deg` }, { scale: pop.value }],
    };
  });

  const frontStyle = useAnimatedStyle(() => {
    const deg = interpolate(flip.value, [0, 1], [180, 360]);
    return {
      opacity: flip.value >= 0.5 ? 1 : 0,
      transform: [{ perspective: 800 }, { rotateY: `${deg}deg` }, { scale: pop.value }],
    };
  });

  return (
    <Pressable onPress={onPress} style={{ width: tileSize, height: tileSize }}>
      {/* Face-Down Card Back */}
      <Animated.View
        style={[
          styles.cardTile,
          styles.cardFace,
          { width: tileSize, height: tileSize },
          hasProBack && styles.cardBackPro,
          customBackBg && !hasProBack ? { backgroundColor: customBackBg, borderColor: customBackBorder } : null,
          isHinted && styles.cardTileHint,
          backStyle,
        ]}
      >
        <View
          style={[
            styles.cardBackInnerFrame,
            hasProBack && { borderColor: 'rgba(250, 204, 21, 0.55)' },
          ]}
        >
          <Ionicons
            name={hasProBack ? 'sparkles' : 'diamond'}
            size={Math.round(tileSize * 0.34)}
            color={
              hasProBack
                ? '#FACC15'
                : customBackBg
                  ? themeColors.white
                  : '#9A8772'
            }
          />
        </View>
      </Animated.View>

      {/* Face-Up Card Front */}
      <Animated.View
        style={[
          styles.cardTile,
          styles.cardFace,
          styles.cardTileOpen,
          { width: tileSize, height: tileSize, borderColor: accent },
          isDone && [styles.cardTileMatched, { backgroundColor: accent, borderColor: accent }],
          isHinted && !isDone && styles.cardTileHint,
          frontStyle,
        ]}
      >
        <Ionicons
          name={icon}
          size={Math.round(tileSize * 0.44)}
          color={isDone ? themeColors.white : accent}
        />
      </Animated.View>
    </Pressable>
  );
};

export const MemoryPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const {
    coins,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    activeThemeId,
    unlockedGameUpgrades,
    getLevelStats,
    completeStage,
    consumeHint,
  } = useGame();
  const gameTheme = getMatchstickTheme(activeThemeId);
  const hasMemoryPro = unlockedGameUpgrades.includes('memory');
  const { width, height } = useWindowDimensions();

  const ROUNDS_PER_STAGE = 5;
  const [roundIndex, setRoundIndex] = useState(0);
  const { cards, matchSize, groupCount, diffLabel, diffColor } = useMemo(
    () => buildDeck(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );
  const cols = cards.length <= 12 ? 4 : 5;
  const rows = Math.ceil(cards.length / cols);
  const maxByWidth = Math.floor((Math.min(width - 44, 660) - (cols - 1) * 8) / cols);
  const maxByHeight = Math.floor((Math.max(200, height - 320) - (rows - 1) * 8) / rows);
  const tileSize = Math.max(38, Math.min(92, maxByWidth, maxByHeight));
  const maxMoves =
    (matchSize === 3 ? cards.length + 3 : cards.length + 1) * ROUNDS_PER_STAGE +
    (hasMemoryPro ? 10 : 0);
  const flipBackMs = level >= 6 ? 420 : 620;
  const [hasStarted, setHasStarted] = useState(false);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [hintedIds, setHintedIds] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('STAGE CLEARED!');
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [completedRoundOverlay, setCompletedRoundOverlay] = useState<number | null>(null);
  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boardShakeX = useSharedValue(0);
  const boardPopScale = useSharedValue(1);
  const boardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: boardShakeX.value }, { scale: boardPopScale.value }],
  }));

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, []);

  const handleCardTap = (idx: number) => {
    if (isCleared || flipped.includes(idx) || matched.has(idx) || flipped.length >= matchSize) return;

    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);

    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === matchSize) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const firstIcon = cards[nextFlipped[0]].icon;
      const allSame = nextFlipped.every((cardIdx) => cards[cardIdx].icon === firstIcon);
      if (allSame) {
        const nextMatched = new Set(matched);
        nextFlipped.forEach((cardIdx) => nextMatched.add(cardIdx));
        setMatched(nextMatched);
        setFlipped([]);
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        playSoundEffect('snap', soundEnabled);

        if (nextMatched.size === cards.length) {
          if (roundIndex + 1 < ROUNDS_PER_STAGE) {
            playSoundEffect('coin', soundEnabled);
            boardPopScale.set(0.92);
            boardPopScale.set(withSpring(1, { damping: 11, stiffness: 180 }));
            setCompletedRoundOverlay(roundIndex + 1);
            setFlipped([]);
            setMatched(new Set());
            setHintedIds([]);
            setRoundIndex((r) => r + 1);
            setTimeout(() => {
              setCompletedRoundOverlay(null);
            }, 1400);
          } else {
            setIsCleared(true);
            const isFirstClear = !getLevelStats(level, 'memory').completedStages[stageId];
            setEarnedCoinsCount(isFirstClear ? 25 : 5);
            setRewardText('STAGE CLEARED!');
            if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            playSoundEffect('clear', soundEnabled);
          }
        }
      } else {
        playSoundEffect('error', soundEnabled);
        boardShakeX.set(
          withSequence(
            withTiming(-7, { duration: 45 }),
            withTiming(7, { duration: 45 }),
            withTiming(-5, { duration: 45 }),
            withTiming(0, { duration: 40 })
          )
        );
        if (nextMoves >= maxMoves) {
          setFailedReason('OUT OF MOVES!');
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
        flipTimerRef.current = setTimeout(() => {
          setFlipped([]);
        }, flipBackMs);
      }
    }
  };

  const handleHint = () => {
    if (isCleared || hintsRemaining <= 0) return;
    const unmatched = cards
      .map((c, idx) => ({ ...c, idx }))
      .filter((c) => !matched.has(c.idx));
    if (unmatched.length < matchSize) return;

    const first = unmatched[0];
    const matchingGroup = unmatched.filter((c) => c.icon === first.icon).slice(0, matchSize);
    if (matchingGroup.length < matchSize) return;
    if (!consumeHint()) return;

    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    setHintedIds(matchingGroup.map((c) => c.idx));
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setHintedIds([]), 1600);
  };

  const handleReset = () => {
    if (isCleared) return;
    if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    playSoundEffect('tap', soundEnabled);
    setRoundIndex(0);
    setFlipped([]);
    setMatched(new Set());
    setHintedIds([]);
    setMoves(0);
    setFailedReason(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AnimatedBackground />

      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (hasStarted && !isCleared) {
              setExitConfirmOpen(true);
            } else {
              navigation.goBack();
            }
          }}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={24} color={_themeColors.textPrimary} />
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
            MEMORY MATCH
          </Text>
          <Text style={styles.subTitle} numberOfLines={1} adjustsFontSizeToFit>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>
        <GameAudioControls />
      </View>

      <GameStatsBar
        items={[
          {
            label: 'ROUND',
            value: `${roundIndex + 1} / ${ROUNDS_PER_STAGE}`,
            tone: roundIndex > 0 ? 'success' : 'default',
          },
          {
            label: 'FLIPS LEFT',
            value: `${Math.max(0, maxMoves - moves)}`,
            tone: maxMoves - moves <= 3 ? 'urgent' : 'default',
          },
          {
            label: 'STARS',
            value: `★ ${coins} (+25)`,
            tone: 'gold',
          },
        ]}
      />

      <View style={styles.topInfoRow}>
        <View style={[styles.diffBadge, { backgroundColor: diffColor }]}>
          <Text style={styles.diffBadgeText}>{diffLabel}</Text>
        </View>
        <Text style={styles.helperText}>
          {matchSize === 3
            ? `Flip cards to match all ${groupCount} triplets (match 3)!`
            : `Flip cards to match all ${groupCount} pairs!`}
        </Text>
      </View>

      <Animated.View style={[styles.boardCard, boardAnimStyle]}>
        <View style={styles.cardsGrid}>
          {cards.map((card, idx) => {
            const isOpen = flipped.includes(idx) || matched.has(idx) || hintedIds.includes(idx);
            const isDone = matched.has(idx);
            return (
              <MemoryFlipCard
                key={`${roundIndex}_${card.id}`}
                icon={card.icon}
                accent={card.accent}
                tileSize={tileSize}
                isOpen={isOpen}
                isDone={isDone}
                isHinted={hintedIds.includes(idx)}
                customBackBg={activeThemeId !== 'classic' ? gameTheme.cardBack : undefined}
                customBackBorder={activeThemeId !== 'classic' ? gameTheme.cardBorder : undefined}
                hasProBack={hasMemoryPro}
                themeColors={_themeColors}
                styles={styles}
                onPress={() => handleCardTap(idx)}
              />
            );
          })}
        </View>
        <ClearStamp
          visible={isCleared}
          coinsEarned={earnedCoinsCount}
          rewardText={rewardText}
          level={level}
          stageId={stageId}
          onClaim={() => {
            const res = completeStage(level, stageId, 'memory');
            if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
            setIsCleared(false);
            if (stageId < STAGES_PER_LEVEL) {
              navigation.replace('StageSelect', {
                mode: 'memory',
                level,
                autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
              });
            } else if (level < TOTAL_LEVELS) {
              navigation.replace('StageSelect', {
                mode: 'memory',
                level: level + 1,
                autoAdvance: { fromStage: stageId, nextLevel: level + 1, nextStage: 1 },
              });
            } else {
              navigation.navigate('MainTabs');
            }
          }}
          onBack={() => {
            setIsCleared(false);
            navigation.goBack();
          }}
        />
      </Animated.View>

      <View style={styles.bottomDock}>
        <Text style={styles.dockInfo}>Hint briefly reveals 1 matching pair</Text>
        <HintButton hintsRemaining={hintsRemaining} onPress={handleHint} disabled={isCleared} />
      </View>

      <AdBannerBar />

      <ExitConfirmModal
        visible={exitConfirmOpen}
        onStay={() => setExitConfirmOpen(false)}
        onLeave={() => {
          setExitConfirmOpen(false);
          navigation.goBack();
        }}
      />

      <RoundCompleteOverlay
        visible={completedRoundOverlay !== null}
        completedRound={completedRoundOverlay ?? 1}
        totalRounds={ROUNDS_PER_STAGE}
      />

      <StageStartModal
        visible={!hasStarted}
        modeName="Memory Match"
        level={level}
        stageId={stageId}
        roundsLabel={`${ROUNDS_PER_STAGE} Rounds`}
        movesLabel={`${maxMoves} Flips`}
        rewardCoins={25}
        onStart={() => setHasStarted(true)}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failedReason)}
        reason={failedReason ?? 'OUT OF MOVES!'}
        resourceType="moves"
        resourceLeft={Math.max(0, maxMoves - moves)}
        maxResource={maxMoves}
        adRewardLabel="WATCH AD FOR +3 MOVES"
        onRetry={handleReset}
        onWatchAdHeart={() => {
          setFailedReason(null);
          setMoves((prev) => Math.max(0, prev - 3));
        }}
        onExit={() => {
          setFailedReason(null);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
    gap: 6,
  },
  backBtn: { width: 34, height: 40, justifyContent: 'center' },
  titleBlock: { alignItems: 'center', flex: 1 },
  title: { fontSize: 18, fontWeight: '900', color: '#0077B6', letterSpacing: 1.2 },
  subTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2 },
  resetIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 14,
  },
  diffBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  diffBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.7,
  },
  helperText: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  cardFace: {
    position: 'absolute',
    top: 0,
    left: 0,
    backfaceVisibility: 'hidden',
  },
  cardBackPro: {
    backgroundColor: '#1E3A5F',
    borderColor: '#D4A359',
  },
  cardBackInnerFrame: {
    width: '76%',
    height: '76%',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: 'rgba(154, 135, 114, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardCard: {
    flex: 1,
    marginHorizontal: 14,
    marginVertical: 8,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  cardsGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignContent: 'center',
    gap: 8,
  },
  cardTile: {
    width: 68,
    height: 76,
    borderRadius: 12,
    backgroundColor: COLORS.ghostSlot,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: COLORS.ghostSlotStroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTileOpen: {
    backgroundColor: COLORS.unlockedTile,
    borderColor: '#48CAE4',
  },
  cardTileMatched: {
    backgroundColor: '#0077B6',
    borderColor: '#023E8A',
  },
  cardTileHint: {
    borderColor: COLORS.hintYellow,
    backgroundColor: COLORS.tintYellow,
  },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  dockInfo: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
});
