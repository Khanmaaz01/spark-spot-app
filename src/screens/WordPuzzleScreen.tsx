import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  GameAudioControls,
  GameStatsBar,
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

type Props = NativeStackScreenProps<RootStackParamList, 'WordPuzzle'>;

interface WordCategory {
  title: string;
  words: string[];
}

const WORD_CATEGORIES: WordCategory[] = [
  {
    title: 'Brain & Logic',
    words: ['BRAIN', 'LOGIC', 'SMART', 'THINK', 'FOCUS', 'SOLVE', 'CLUES', 'PRISM', 'CHESS', 'ENIGMA', 'PUZZLE', 'GENIUS', 'CLEVER', 'WISDOM'],
  },
  {
    title: 'Fire & Light',
    words: ['SPARK', 'FLAME', 'FLASH', 'LIGHT', 'BLAZE', 'EMBER', 'TORCH', 'GLOW', 'BRIGHT', 'SOLAR', 'BEACON', 'MATCH', 'SHINE', 'RADIANT'],
  },
  {
    title: 'Space & Sky',
    words: ['ORBIT', 'COMET', 'LUNAR', 'SPACE', 'STAR', 'CLOUD', 'GALAXY', 'PLANET', 'ROCKET', 'ZENITH', 'ATLAS', 'COSMOS', 'METEOR', 'NEBULA'],
  },
  {
    title: 'Earth & Nature',
    words: ['RIVER', 'OCEAN', 'PLANT', 'STONE', 'FOREST', 'ISLAND', 'DESERT', 'JUNGLE', 'RIDGE', 'CLIFF', 'SHORE', 'GROVE', 'VALLEY', 'MEADOW'],
  },
  {
    title: 'Royal & Gems',
    words: ['CROWN', 'PEARL', 'AMBER', 'CORAL', 'NOBLE', 'ROYAL', 'THRONE', 'SILVER', 'GOLDEN', 'VAULT', 'HONOR', 'GLORY', 'JEWEL', 'PALACE'],
  },
  {
    title: 'Math & Tech',
    words: ['ANGLE', 'GRAPH', 'INDEX', 'RATIO', 'PRIME', 'PIXEL', 'MATRIX', 'VECTOR', 'BINARY', 'RADIUS', 'FACTOR', 'SYNTAX', 'VERTEX', 'CIPHER'],
  },
  {
    title: 'Adventure',
    words: ['QUEST', 'TRAIL', 'ROUTE', 'TRACK', 'SCOUT', 'PILOT', 'GUARD', 'SWORD', 'BRIDGE', 'ANCHOR', 'HARBOR', 'TOWER', 'COMPASS', 'VOYAGE'],
  },
  {
    title: 'Music & Art',
    words: ['MUSIC', 'DANCE', 'CHORD', 'PAINT', 'BRUSH', 'FRAME', 'CANVAS', 'VIVID', 'DREAM', 'SMILE', 'PEACE', 'MIRTH', 'RHYTHM', 'MELODY'],
  },
  {
    title: 'Weather & Ice',
    words: ['FROST', 'STORM', 'WIND', 'RAIN', 'SNOW', 'MIST', 'SUNNY', 'BREEZE', 'THUNDER', 'BOLT', 'WINTER', 'SPRING', 'GLACIER', 'CLOUDY'],
  },
  {
    title: 'Arcade & Play',
    words: ['LEVEL', 'STAGE', 'ROUND', 'SCORE', 'BONUS', 'PRIZE', 'MEDAL', 'BOARD', 'TIMER', 'POWER', 'TRICK', 'ARCADE', 'TROPHY', 'WINNER'],
  },
];

const WORD_HIGHLIGHT_COLORS = [
  '#D93829',
  '#16A34A',
  '#2563EB',
  '#D97706',
  '#9333EA',
  '#0891B2',
  '#DB2777',
];

const MAX_TRIES = 5;

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface PlacedWord {
  word: string;
  r0: number;
  c0: number;
  r1: number;
  c1: number;
  dr: number;
  dc: number;
  color: string;
}

function getWordSearchConfig(level: number, stageId: number) {
  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  if (globalStage === 1) {
    return { size: 7, wordCount: 4, allowDiag: false, allowReverse: false, label: '7×7 • EASY' };
  }
  if (globalStage <= 4) {
    return { size: 7, wordCount: 5, allowDiag: false, allowReverse: false, label: '7×7 • EASY' };
  }
  if (globalStage <= 8) {
    return { size: 8, wordCount: 6, allowDiag: true, allowReverse: false, label: '8×8 • MEDIUM' };
  }
  if (globalStage <= 14) {
    return { size: 8, wordCount: 7, allowDiag: true, allowReverse: false, label: '8×8 • MEDIUM' };
  }
  if (globalStage <= 20) {
    return { size: 9, wordCount: 8, allowDiag: true, allowReverse: true, label: '9×9 • HARD' };
  }
  if (globalStage <= 28) {
    return { size: 9, wordCount: 9, allowDiag: true, allowReverse: true, label: '9×9 • HARD' };
  }
  if (globalStage <= 40) {
    return { size: 10, wordCount: 10, allowDiag: true, allowReverse: true, label: '10×10 • EXPERT' };
  }
  return { size: 10, wordCount: 11, allowDiag: true, allowReverse: true, label: '10×10 • MASTER' };
}

function buildWordSearchStage(level: number, stageId: number) {
  const cfg = getWordSearchConfig(level, stageId);
  const { size, wordCount, allowDiag, allowReverse, label } = cfg;
  const globalStage = (level - 1) * STAGES_PER_LEVEL + (stageId - 1);
  const cycle = Math.floor(globalStage / WORD_CATEGORIES.length);
  const cat = WORD_CATEGORIES[(globalStage + cycle * 3) % WORD_CATEGORIES.length];

  const rng = createRng((globalStage * 2654435761 + 97) >>> 0);

  // Filter words that fit inside grid size & shuffle
  const candidates = cat.words.filter((w) => w.length <= size);
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
  ];
  if (allowDiag) {
    dirs.push([1, 1], [1, -1]);
  }
  if (allowReverse) {
    dirs.push([0, -1], [-1, 0]);
    if (allowDiag) {
      dirs.push([-1, -1], [-1, 1]);
    }
  }

  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placed: PlacedWord[] = [];

  for (const word of shuffled) {
    if (placed.length >= wordCount) break;
    let didPlace = false;

    for (let attempt = 0; attempt < 90; attempt++) {
      const [dr, dc] = dirs[Math.floor(rng() * dirs.length)];
      const r0 = Math.floor(rng() * size);
      const c0 = Math.floor(rng() * size);
      const r1 = r0 + dr * (word.length - 1);
      const c1 = c0 + dc * (word.length - 1);

      if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;

      let canFit = true;
      for (let k = 0; k < word.length; k++) {
        const rr = r0 + dr * k;
        const cc = c0 + dc * k;
        const existing = grid[rr][cc];
        if (existing !== '' && existing !== word[k]) {
          canFit = false;
          break;
        }
      }
      if (!canFit) continue;

      for (let k = 0; k < word.length; k++) {
        grid[r0 + dr * k][c0 + dc * k] = word[k];
      }
      placed.push({
        word,
        r0,
        c0,
        r1,
        c1,
        dr,
        dc,
        color: WORD_HIGHLIGHT_COLORS[placed.length % WORD_HIGHLIGHT_COLORS.length],
      });
      didPlace = true;
      break;
    }

    if (!didPlace) continue;
  }

  // Fill remaining cells with uppercase letters
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = alphabet[Math.floor(rng() * alphabet.length)];
      }
    }
  }

  return {
    size,
    diffLabel: label,
    categoryTitle: cat.title,
    grid,
    placed,
  };
}

function snapLineTo8Directions(
  r0: number,
  c0: number,
  r1: number,
  c1: number,
  size: number
): { endR: number; endC: number; dr: number; dc: number; steps: number } {
  const drRaw = r1 - r0;
  const dcRaw = c1 - c0;
  if (drRaw === 0 && dcRaw === 0) {
    return { endR: r0, endC: c0, dr: 0, dc: 0, steps: 0 };
  }

  const angle = Math.atan2(drRaw, dcRaw);
  const octant = Math.round(angle / (Math.PI / 4));
  const unitMap: Record<number, [number, number]> = {
    0: [0, 1],
    1: [1, 1],
    2: [1, 0],
    3: [1, -1],
    4: [0, -1],
    [-4]: [0, -1],
    [-3]: [-1, -1],
    [-2]: [-1, 0],
    [-1]: [-1, 1],
  };
  const [dr, dc] = unitMap[octant] ?? [0, 1];
  const rawSteps = Math.max(Math.abs(drRaw), Math.abs(dcRaw));

  let clampedSteps = rawSteps;
  while (clampedSteps > 0) {
    const rr = r0 + dr * clampedSteps;
    const cc = c0 + dc * clampedSteps;
    if (rr >= 0 && rr < size && cc >= 0 && cc < size) break;
    clampedSteps -= 1;
  }

  return {
    endR: r0 + dr * clampedSteps,
    endC: c0 + dc * clampedSteps,
    dr,
    dc,
    steps: clampedSteps,
  };
}

export const WordPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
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
  const maxTries = unlockedGameUpgrades.includes('word') ? MAX_TRIES + 1 : MAX_TRIES;
  const { width, height } = useWindowDimensions();

  const [hasStarted, setHasStarted] = useState(false);
  const stageData = useMemo(
    () => buildWordSearchStage(level, stageId),
    [level, stageId]
  );

  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [wrongCount, setWrongCount] = useState(0);
  const [hintedWords, setHintedWords] = useState<string[]>([]);
  const [dragLine, setDragLine] = useState<{
    r0: number;
    c0: number;
    r1: number;
    c1: number;
    dr: number;
    dc: number;
    steps: number;
  } | null>(null);
  const [tapAnchor, setTapAnchor] = useState<{ r: number; c: number } | null>(null);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('STAGE CLEARED!');
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  const gridShakeX = useSharedValue(0);
  const gridPopScale = useSharedValue(1);
  const gridAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: gridShakeX.value }, { scale: gridPopScale.value }],
  }));

  const containerW = Math.min(width - 16, 680);
  const cellSize = Math.max(
    24,
    Math.min(48, Math.floor((Math.min(containerW - 32, Math.max(180, height - 375)) - 16) / stageData.size))
  );
  const boardPx = stageData.size * cellSize;

  const performReset = useCallback(() => {
    playSoundEffect('tap', soundEnabled);
    setFoundWords([]);
    setHintedWords([]);
    setDragLine(null);
    setTapAnchor(null);
    setWrongCount(0);
    setFailedReason(null);
  }, [soundEnabled]);

  const handleResetPress = () => {
    if (isCleared) return;
    if (foundWords.length > 0 && !failedReason) {
      Alert.alert('Reset Stage?', 'Restart this word search board?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: performReset },
      ]);
      return;
    }
    performReset();
  };

  const evaluateSelection = useCallback(
    (r0: number, c0: number, r1: number, c1: number) => {
      if (isCleared || failedReason) return;
      const snapped = snapLineTo8Directions(r0, c0, r1, c1, stageData.size);
      if (snapped.steps < 1) return;

      let letters = '';
      for (let k = 0; k <= snapped.steps; k++) {
        letters += stageData.grid[r0 + snapped.dr * k][c0 + snapped.dc * k];
      }
      const reversed = letters.split('').reverse().join('');

      const match = stageData.placed.find(
        (p) => !foundWords.includes(p.word) && (p.word === letters || p.word === reversed)
      );

      if (match) {
        const nextFound = [...foundWords, match.word];
        setFoundWords(nextFound);
        setHintedWords((curr) => curr.filter((w) => w !== match.word));
        gridPopScale.set(
          withSequence(
            withTiming(1.035, { duration: 85 }),
            withSpring(1, { damping: 11, stiffness: 200 })
          )
        );

        if (nextFound.length >= stageData.placed.length) {
          setIsCleared(true);
          const isFirstClear = !getLevelStats(level, 'word').completedStages[stageId];
          setEarnedCoinsCount(isFirstClear ? 25 : 5);
          setRewardText('STAGE CLEARED!');
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          playSoundEffect('clear', soundEnabled);
        } else {
          if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          playSoundEffect('blast', soundEnabled);
        }
      } else {
        const nextWrong = wrongCount + 1;
        setWrongCount(nextWrong);
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        playSoundEffect('error', soundEnabled);
        gridShakeX.set(
          withSequence(
            withTiming(-9, { duration: 50 }),
            withTiming(9, { duration: 50 }),
            withTiming(-7, { duration: 50 }),
            withTiming(7, { duration: 50 }),
            withTiming(0, { duration: 45 })
          )
        );
        if (nextWrong >= maxTries) {
          setFailedReason('OUT OF TRIES!');
        }
      }
    },
    [
      isCleared,
      failedReason,
      stageData.size,
      stageData.grid,
      stageData.placed,
      foundWords,
      hapticsEnabled,
      soundEnabled,
      getLevelStats,
      level,
      stageId,
      wrongCount,
      maxTries,
    ]
  );

  const handleDragStart = useCallback(
    (localX: number, localY: number) => {
      if (isCleared || failedReason) return;
      const c0 = Math.max(0, Math.min(stageData.size - 1, Math.floor(localX / cellSize)));
      const r0 = Math.max(0, Math.min(stageData.size - 1, Math.floor(localY / cellSize)));
      setTapAnchor(null);
      setDragLine({ r0, c0, r1: r0, c1: c0, dr: 0, dc: 0, steps: 0 });
    },
    [isCleared, failedReason, stageData.size, cellSize]
  );

  const handleDragUpdate = useCallback(
    (localX: number, localY: number) => {
      setDragLine((prev) => {
        if (!prev) return null;
        const rawC = Math.max(0, Math.min(stageData.size - 1, Math.floor(localX / cellSize)));
        const rawR = Math.max(0, Math.min(stageData.size - 1, Math.floor(localY / cellSize)));
        const snapped = snapLineTo8Directions(prev.r0, prev.c0, rawR, rawC, stageData.size);
        return {
          r0: prev.r0,
          c0: prev.c0,
          r1: snapped.endR,
          c1: snapped.endC,
          dr: snapped.dr,
          dc: snapped.dc,
          steps: snapped.steps,
        };
      });
    },
    [stageData.size, cellSize]
  );

  const handleDragEnd = useCallback(() => {
    setDragLine((prev) => {
      if (prev && prev.steps >= 1) {
        evaluateSelection(prev.r0, prev.c0, prev.r1, prev.c1);
      }
      return null;
    });
  }, [evaluateSelection]);

  const handleCellTap = useCallback(
    (r: number, c: number) => {
      if (isCleared || failedReason) return;
      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      playSoundEffect('tap', soundEnabled);

      if (!tapAnchor) {
        setTapAnchor({ r, c });
        return;
      }
      if (tapAnchor.r === r && tapAnchor.c === c) {
        setTapAnchor(null);
        return;
      }
      const start = tapAnchor;
      setTapAnchor(null);
      evaluateSelection(start.r, start.c, r, c);
    },
    [isCleared, failedReason, hapticsEnabled, soundEnabled, tapAnchor, evaluateSelection]
  );

  const gridGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(!isCleared && !failedReason)
      .minDistance(6)
      .onStart((e) => {
        runOnJS(handleDragStart)(e.x, e.y);
      })
      .onUpdate((e) => {
        runOnJS(handleDragUpdate)(e.x, e.y);
      })
      .onEnd(() => {
        runOnJS(handleDragEnd)();
      })
      .onFinalize((_e, success) => {
        if (!success) runOnJS(handleDragEnd)();
      });

    return pan;
  }, [isCleared, failedReason, handleDragStart, handleDragUpdate, handleDragEnd]);

  const handleHint = () => {
    if (isCleared || failedReason || hintsRemaining <= 0) return;
    // Prefer an unfound word not yet hinted; if all remaining are hinted, auto-solve one!
    const unhintedTarget = stageData.placed.find(
      (p) => !foundWords.includes(p.word) && !hintedWords.includes(p.word)
    );
    if (unhintedTarget) {
      if (!consumeHint()) return;
      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      playSoundEffect('snap', soundEnabled);
      setHintedWords((prev) => [...prev, unhintedTarget.word]);
      return;
    }

    // All remaining words already hinted -> auto-solve the first remaining word
    const remainingTarget = stageData.placed.find((p) => !foundWords.includes(p.word));
    if (!remainingTarget) return;
    if (!consumeHint()) return;
    const nextFound = [...foundWords, remainingTarget.word];
    setFoundWords(nextFound);
    setHintedWords((curr) => curr.filter((w) => w !== remainingTarget.word));
    if (nextFound.length >= stageData.placed.length) {
      setIsCleared(true);
      const isFirstClear = !getLevelStats(level, 'word').completedStages[stageId];
      setEarnedCoinsCount(isFirstClear ? 25 : 5);
      setRewardText('STAGE CLEARED!');
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSoundEffect('clear', soundEnabled);
    } else {
      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      playSoundEffect('blast', soundEnabled);
    }
  };

  const activeHighlightCells = useMemo(() => {
    const set = new Set<string>();
    if (dragLine) {
      for (let k = 0; k <= dragLine.steps; k++) {
        set.add(`${dragLine.r0 + dragLine.dr * k}_${dragLine.c0 + dragLine.dc * k}`);
      }
    }
    return set;
  }, [dragLine]);

  const hintedPlacedList = stageData.placed.filter(
    (p) => hintedWords.includes(p.word) && !foundWords.includes(p.word)
  );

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
          <Text style={styles.title}>WORD SEARCH</Text>
          <Text style={styles.subTitle}>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <GameAudioControls />
          <Pressable onPress={handleResetPress} style={styles.resetIconBtn} accessibilityLabel="Reset stage">
            <Ionicons name="refresh" size={20} color={_themeColors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <GameStatsBar
        items={[
          {
            label: 'WORDS',
            value: `${foundWords.length} / ${stageData.placed.length}`,
            tone: foundWords.length > 0 ? 'success' : 'default',
          },
          {
            label: 'GRID',
            value: `${stageData.size}×${stageData.size}`,
            tone: 'default',
          },
          {
            label: 'TRIES LEFT',
            value: `${Math.max(0, maxTries - wrongCount)} / ${maxTries}`,
            tone: maxTries - wrongCount <= 1 ? 'urgent' : 'default',
          },
          {
            label: 'STARS',
            value: `★ ${coins}`,
            tone: 'gold',
          },
        ]}
      />

      <View style={styles.scrollBody}>
        <View style={styles.topMetaRow}>
          <View style={styles.diffPill}>
            <Text style={styles.diffPillText}>{stageData.diffLabel}</Text>
          </View>
          <Text style={styles.categoryText}>{stageData.categoryTitle}</Text>
        </View>

        <Text style={styles.helperText}>
          Swipe across letters (or tap first &amp; last letter) to highlight each word!
        </Text>

        {/* Word Search Grid with SVG Pill Highlights */}
        <Animated.View
          style={[
            styles.gridCard,
            activeThemeId !== 'classic' && { borderColor: gameTheme.cardBorder },
            gridAnimStyle,
          ]}
        >
          <GestureDetector gesture={gridGesture}>
            <View style={{ width: boardPx, height: boardPx, position: 'relative' }}>
              {/* SVG Pill Overlay for Found Words, Hints & Active Drag */}
              <Svg
                width={boardPx}
                height={boardPx}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              >
                {/* Hinted words glowing line */}
                {hintedPlacedList.map((hp) => (
                  <Line
                    key={`hint_${hp.word}`}
                    x1={(hp.c0 + 0.5) * cellSize}
                    y1={(hp.r0 + 0.5) * cellSize}
                    x2={(hp.c1 + 0.5) * cellSize}
                    y2={(hp.r1 + 0.5) * cellSize}
                    stroke={_themeColors.hintYellowDark}
                    strokeWidth={cellSize * 0.72}
                    strokeLinecap="round"
                    strokeOpacity={0.42}
                  />
                ))}

                {/* Found words */}
                {stageData.placed
                  .filter((p) => foundWords.includes(p.word))
                  .map((p) => (
                    <Line
                      key={p.word}
                      x1={(p.c0 + 0.5) * cellSize}
                      y1={(p.r0 + 0.5) * cellSize}
                      x2={(p.c1 + 0.5) * cellSize}
                      y2={(p.r1 + 0.5) * cellSize}
                      stroke={p.color}
                      strokeWidth={cellSize * 0.72}
                      strokeLinecap="round"
                      strokeOpacity={0.28}
                    />
                  ))}

                {/* Active swipe highlight */}
                {dragLine && (
                  <Line
                    x1={(dragLine.c0 + 0.5) * cellSize}
                    y1={(dragLine.r0 + 0.5) * cellSize}
                    x2={(dragLine.c1 + 0.5) * cellSize}
                    y2={(dragLine.r1 + 0.5) * cellSize}
                    stroke={_themeColors.accentRed}
                    strokeWidth={cellSize * 0.72}
                    strokeLinecap="round"
                    strokeOpacity={0.35}
                  />
                )}

                {/* Tap-to-select anchor box */}
                {tapAnchor && (
                  <Rect
                    x={tapAnchor.c * cellSize + 3}
                    y={tapAnchor.r * cellSize + 3}
                    width={cellSize - 6}
                    height={cellSize - 6}
                    rx={8}
                    fill="none"
                    stroke={_themeColors.accentRed}
                    strokeWidth={2}
                  />
                )}
              </Svg>

              {/* Letter Cells */}
              {stageData.grid.map((row, r) => (
                <View key={r} style={styles.gridRow}>
                  {row.map((letter, c) => {
                    const isDragged = activeHighlightCells.has(`${r}_${c}`);
                    return (
                      <Pressable
                        key={c}
                        onPress={() => handleCellTap(r, c)}
                        style={{
                          width: cellSize,
                          height: cellSize,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={[
                            styles.cellLetter,
                            { fontSize: Math.round(cellSize * 0.48) },
                            isDragged && { color: _themeColors.accentRed },
                          ]}
                        >
                          {letter}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </GestureDetector>

          <ClearStamp
            visible={isCleared}
            coinsEarned={earnedCoinsCount}
            rewardText={rewardText}
            level={level}
            stageId={stageId}
            onClaim={() => {
              const res = completeStage(level, stageId, 'word');
              if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
              setIsCleared(false);
              if (stageId < STAGES_PER_LEVEL) {
                navigation.replace('StageSelect', {
                  mode: 'word',
                  level,
                  autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
                });
              } else if (level < TOTAL_LEVELS) {
                navigation.replace('StageSelect', {
                  mode: 'word',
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

        {/* Word Bank to Find + Hint */}
        <View style={styles.wordBankCard}>
          <View style={styles.wordBankHeader}>
            <Text style={styles.wordBankTitle}>
              WORDS TO FIND ({stageData.placed.length - foundWords.length} LEFT)
            </Text>
            <HintButton onPress={handleHint} hintsRemaining={hintsRemaining} />
          </View>
          <View style={styles.wordChipsWrap}>
            {stageData.placed.map((p) => {
              const isFound = foundWords.includes(p.word);
              const isHinted = hintedWords.includes(p.word) && !isFound;
              return (
                <View
                  key={p.word}
                  style={[
                    styles.wordChip,
                    isFound && { backgroundColor: p.color, borderColor: p.color },
                    isHinted && {
                      backgroundColor: _themeColors.tintYellow,
                      borderColor: _themeColors.hintYellowDark,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.wordChipText,
                      isFound && { color: _themeColors.white, textDecorationLine: 'line-through' },
                    ]}
                  >
                    {p.word}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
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

      <StageStartModal
        visible={!hasStarted}
        modeName="Word Scramble"
        level={level}
        stageId={stageId}
        roundsLabel={`${stageData.placed.length} Words`}
        movesLabel={`${maxTries} Tries`}
        rewardCoins={25}
        onStart={() => setHasStarted(true)}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failedReason)}
        reason={failedReason ?? 'OUT OF TRIES!'}
        resourceType="tries"
        resourceLeft={Math.max(0, maxTries - wrongCount)}
        maxResource={maxTries}
        adRewardLabel="WATCH AD FOR +1 TRY"
        onRetry={performReset}
        onWatchAdHeart={() => {
          setFailedReason(null);
          setWrongCount((prev) => Math.max(0, prev - 1));
        }}
        onExit={() => {
          setFailedReason(null);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resetIconBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleBlock: { alignItems: 'center', flex: 1 },
    title: { fontSize: 17, fontWeight: '900', color: '#B55400', letterSpacing: 1.2 },
    subTitle: { fontSize: 11, fontWeight: '800', color: COLORS.textSecondary, marginTop: 1 },
    scrollBody: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'space-evenly',
      paddingHorizontal: 14,
      paddingTop: 4,
      paddingBottom: 6,
      gap: 6,
    },
    topMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    diffPill: {
      backgroundColor: '#B55400',
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
    },
    diffPillText: {
      color: COLORS.white,
      fontSize: 10.5,
      fontWeight: '900',
      letterSpacing: 0.7,
    },
    categoryText: {
      fontSize: 13,
      fontWeight: '800',
      color: COLORS.textPrimary,
    },
    helperText: {
      fontSize: 12,
      fontWeight: '700',
      color: COLORS.textSecondary,
      textAlign: 'center',
    },
    gridCard: {
      backgroundColor: COLORS.cardBackground,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      borderRadius: 18,
      padding: 8,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    gridRow: {
      flexDirection: 'row',
    },
    cellLetter: {
      fontWeight: '900',
      color: COLORS.textPrimary,
      userSelect: 'none',
    },
    wordBankCard: {
      width: '100%',
      maxWidth: 680,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      borderRadius: 16,
      padding: 12,
      gap: 10,
    },
    wordBankHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    wordBankTitle: {
      fontSize: 11,
      fontWeight: '900',
      color: COLORS.textSecondary,
      letterSpacing: 0.8,
    },
    wordChipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    wordChip: {
      backgroundColor: COLORS.unlockedTile,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 10,
    },
    wordChipText: {
      fontSize: 13,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.7,
    },
  });
