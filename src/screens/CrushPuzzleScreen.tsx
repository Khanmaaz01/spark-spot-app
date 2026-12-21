import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Svg, { Circle, Path } from 'react-native-svg';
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
import { useGame } from '../context/GameContext';
import { STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';

type Props = NativeStackScreenProps<RootStackParamList, 'CrushPuzzle'>;

interface FlowBoardProps {
  boardPx: number;
  disabled: boolean;
  onGrant: (x: number, y: number) => void;
  onMove: (x: number, y: number) => void;
  onRelease: () => void;
  children: React.ReactNode;
}

const FlowBoard: React.FC<FlowBoardProps> = ({
  boardPx,
  disabled,
  onGrant,
  onMove,
  onRelease,
  children,
}) => {
  const boardGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(0)
        .runOnJS(true)
        .onBegin((e) => {
          onGrant(e.x, e.y);
        })
        .onUpdate((e) => {
          onMove(e.x, e.y);
        })
        .onFinalize(() => {
          onRelease();
        }),
    [disabled, onGrant, onMove, onRelease]
  );

  return (
    <GestureDetector gesture={boardGesture}>
      <View style={{ width: boardPx, height: boardPx, position: 'relative' }}>{children}</View>
    </GestureDetector>
  );
};

interface CellCoord {
  r: number;
  c: number;
}

interface FlowPair {
  id: number;
  color: string;
  glow: string;
  start: CellCoord;
  end: CellCoord;
  solution: CellCoord[];
}

const ROUNDS_PER_STAGE = 3;

interface FlowStageData {
  size: number;
  diffLabel: 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';
  diffColor: string;
  maxMoves: number;
  pairs: FlowPair[];
}

const FLOW_COLORS = [
  { color: '#E11D48', glow: 'rgba(225, 29, 72, 0.22)' }, // Crimson
  { color: '#2563EB', glow: 'rgba(37, 99, 235, 0.22)' }, // Royal Blue
  { color: '#16A34A', glow: 'rgba(22, 163, 74, 0.22)' }, // Emerald
  { color: '#D97706', glow: 'rgba(217, 119, 6, 0.22)' }, // Amber Gold
  { color: '#9333EA', glow: 'rgba(147, 51, 234, 0.22)' }, // Violet
  { color: '#0891B2', glow: 'rgba(8, 145, 178, 0.22)' }, // Teal
  { color: '#EA580C', glow: 'rgba(234, 88, 12, 0.22)' }, // Tangerine
  { color: '#DB2777', glow: 'rgba(219, 39, 119, 0.22)' }, // Pink
];

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sameCell(a: CellCoord, b: CellCoord): boolean {
  return a.r === b.r && a.c === b.c;
}

/**
 * Generates a guaranteed-solvable, organic Hamiltonian path on size x size
 * using snake initialization + randomized backbite mutations, then slices it into
 * non-overlapping colored flow pairs.
 */
function buildFlowStage(
  level: number,
  stageId: number,
  roundIndex = 0,
  completedInLevel = 0
): FlowStageData {
  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  const effectiveStage = Math.max(globalStage, completedInLevel + 1);
  const globalRound = (globalStage - 1) * 5 + roundIndex + 1;
  const rng = createRng((globalRound * 2654435761 + 101) >>> 0);

  let size = 5;
  let pairCount = 4;
  let diffLabel: FlowStageData['diffLabel'] = 'EASY';
  let diffColor = '#2E7D32';
  let maxMoves = 14;

  if (effectiveStage > 3 && effectiveStage <= 8) {
    size = 6;
    pairCount = 5 + ((globalStage + roundIndex) % 2);
    diffLabel = 'MEDIUM';
    diffColor = '#E65100';
    maxMoves = 16;
  } else if (effectiveStage > 8 && effectiveStage <= 14) {
    size = 7;
    pairCount = 5 + ((globalStage + roundIndex) % 2);
    diffLabel = 'MEDIUM';
    diffColor = '#E65100';
    maxMoves = 17;
  } else if (effectiveStage > 14 && effectiveStage <= 22) {
    size = 7;
    pairCount = 6 + ((globalStage + roundIndex) % 2);
    diffLabel = 'HARD';
    diffColor = '#C62828';
    maxMoves = 18;
  } else if (effectiveStage > 22 && effectiveStage <= 32) {
    size = 8;
    pairCount = 7 + ((globalStage + roundIndex) % 2);
    diffLabel = 'HARD';
    diffColor = '#C62828';
    maxMoves = 20;
  } else if (effectiveStage > 32) {
    size = effectiveStage >= 60 ? 9 : 8;
    pairCount = Math.min(size, 7 + Math.floor((effectiveStage - 30) / 15) + ((globalStage + roundIndex) % 2));
    diffLabel = 'EXPERT';
    diffColor = '#6A1B4D';
    maxMoves = size >= 9 ? 24 : 22;
  }

  // 1. Start with snake Hamiltonian path
  let path: CellCoord[] = [];
  for (let r = 0; r < size; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < size; c++) path.push({ r, c });
    } else {
      for (let c = size - 1; c >= 0; c--) path.push({ r, c });
    }
  }

  // 2. Apply backbite mutations to scramble into organic winding paths
  const dirs: CellCoord[] = [
    { r: -1, c: 0 },
    { r: 1, c: 0 },
    { r: 0, c: -1 },
    { r: 0, c: 1 },
  ];
  for (let step = 0; step < size * size * 12; step++) {
    const flipEnd = rng() < 0.5;
    if (flipEnd) path.reverse();
    const tip = path[path.length - 1];
    const neighbors = dirs
      .map((d) => ({ r: tip.r + d.r, c: tip.c + d.c }))
      .filter((n) => n.r >= 0 && n.r < size && n.c >= 0 && n.c < size);
    if (neighbors.length === 0) continue;
    const pick = neighbors[Math.floor(rng() * neighbors.length)];
    const idx = path.findIndex((p) => sameCell(p, pick));
    if (idx >= 0 && idx < path.length - 2) {
      const prefix = path.slice(0, idx + 1);
      const reversedSuffix = path.slice(idx + 1).reverse();
      path = [...prefix, ...reversedSuffix];
    }
  }

  // 3. Randomly rotate/mirror the board for extra variety
  const rot = Math.floor(rng() * 4);
  if (rot > 0) {
    path = path.map((p) => {
      let { r, c } = p;
      for (let k = 0; k < rot; k++) {
        const nr = c;
        const nc = size - 1 - r;
        r = nr;
        c = nc;
      }
      return { r, c };
    });
  }

  // 4. Slice into `pairCount` contiguous segments (each length >= 3)
  const totalCells = size * size;
  const minLen = 3;
  const extra = totalCells - pairCount * minLen;
  const weights = Array.from({ length: pairCount }, () => 0.4 + rng());
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const lengths = weights.map((w) => minLen + Math.floor((w / weightSum) * extra));
  let assigned = lengths.reduce((a, b) => a + b, 0);
  while (assigned < totalCells) {
    lengths[Math.floor(rng() * pairCount)]++;
    assigned++;
  }

  const colorOffset = Math.floor(rng() * FLOW_COLORS.length);
  const pairs: FlowPair[] = [];
  let cursor = 0;
  for (let i = 0; i < pairCount; i++) {
    const seg = path.slice(cursor, cursor + lengths[i]);
    cursor += lengths[i];
    const pal = FLOW_COLORS[(colorOffset + i) % FLOW_COLORS.length];
    pairs.push({
      id: i,
      color: pal.color,
      glow: pal.glow,
      start: seg[0],
      end: seg[seg.length - 1],
      solution: seg,
    });
  }

  return {
    size,
    diffLabel,
    diffColor,
    maxMoves,
    pairs,
  };
}

export const CrushPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const {
    coins,
    hintsRemaining,
    consumeHint,
    completeStage,
    getLevelStats,
    hapticsEnabled,
    soundEnabled,
    unlockedGameUpgrades,
    colors: _themeColors,
  } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width, height } = useWindowDimensions();

  const completedInLevel = getLevelStats(level, 'crush').completedCount;
  const [roundIndex, setRoundIndex] = useState(0);
  const stageData = useMemo(
    () => buildFlowStage(level, stageId, roundIndex, completedInLevel),
    [level, stageId, roundIndex, completedInLevel]
  );
  const [hasStarted, setHasStarted] = useState(false);
  const [paths, setPaths] = useState<Record<number, CellCoord[]>>({});
  const [undoStack, setUndoStack] = useState<Record<number, CellCoord[]>[]>([]);
  const [activePairId, setActivePairId] = useState<number | null>(null);
  const [movesUsed, setMovesUsed] = useState(0);
  const [extraMoves, setExtraMoves] = useState(0);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [confirmBackOpen, setConfirmBackOpen] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('FLOW COMPLETE!');
  const [completedRoundOverlay, setCompletedRoundOverlay] = useState<number | null>(null);
  const boardShakeX = useSharedValue(0);
  const boardPopScale = useSharedValue(1);
  const boardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: boardShakeX.value }, { scale: boardPopScale.value }],
  }));

  const activePairRef = useRef<number | null>(null);
  const pathsRef = useRef<Record<number, CellCoord[]>>({});

  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  const fireHaptic = useCallback(
    (kind: 'light' | 'medium' | 'success' | 'error') => {
      if (!hapticsEnabled) return;
      if (kind === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      else if (kind === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      else if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    },
    [hapticsEnabled]
  );

  // Full-screen responsive board size
  const availW = Math.min(width - 24, 640);
  const availH = Math.max(260, height - 310);
  const boardPx = Math.floor(Math.min(availW, availH));
  const cellPx = boardPx / stageData.size;

  const isPairComplete = useCallback(
    (pair: FlowPair, curPaths: Record<number, CellCoord[]>) => {
      const p = curPaths[pair.id];
      if (!p || p.length < 2) return false;
      const first = p[0];
      const last = p[p.length - 1];
      return (
        (sameCell(first, pair.start) && sameCell(last, pair.end)) ||
        (sameCell(first, pair.end) && sameCell(last, pair.start))
      );
    },
    []
  );

  const totalBoxes = stageData.size * stageData.size;
  const countCoveredBoxes = useCallback(
    (curPaths: Record<number, CellCoord[]>) => {
      const seen = new Set<string>();
      stageData.pairs.forEach((pair) => {
        seen.add(`${pair.start.r},${pair.start.c}`);
        seen.add(`${pair.end.r},${pair.end.c}`);
        const p = curPaths[pair.id];
        if (p) p.forEach((pt) => seen.add(`${pt.r},${pt.c}`));
      });
      return seen.size;
    },
    [stageData.pairs]
  );

  const coveredBoxes = useMemo(() => countCoveredBoxes(paths), [countCoveredBoxes, paths]);
  const connectedCount = useMemo(
    () => stageData.pairs.filter((pair) => isPairComplete(pair, paths)).length,
    [isPairComplete, paths, stageData.pairs]
  );
  const hasCrushPro = unlockedGameUpgrades.includes('crush');
  const totalMovesBudget = (stageData.maxMoves + (hasCrushPro ? 3 : 0)) * ROUNDS_PER_STAGE + extraMoves;
  const movesLeft = Math.max(0, totalMovesBudget - movesUsed);

  const checkAllConnected = useCallback(
    (nextPaths: Record<number, CellCoord[]>, nextMovesUsed: number) => {
      const allDone = stageData.pairs.every((pair) => isPairComplete(pair, nextPaths));
      const allBoxesCovered = countCoveredBoxes(nextPaths) >= totalBoxes;
      if (allDone && allBoxesCovered) {
        if (roundIndex + 1 < ROUNDS_PER_STAGE) {
          playSoundEffect('coin', soundEnabled);
          fireHaptic('success');
          boardPopScale.set(0.92);
          boardPopScale.set(withSpring(1, { damping: 11, stiffness: 180 }));
          setCompletedRoundOverlay(roundIndex + 1);
          pathsRef.current = {};
          activePairRef.current = null;
          setPaths({});
          setUndoStack([]);
          setActivePairId(null);
          setRoundIndex((r) => r + 1);
          setTimeout(() => {
            setCompletedRoundOverlay(null);
          }, 1400);
          return;
        }
        const isFirstClear = !getLevelStats(level, 'crush').completedStages[stageId];
        setEarnedCoinsCount(isFirstClear ? 25 : 8);
        setRewardText(isFirstClear ? 'ALL FLOWS & BOXES FILLED!' : 'REPLAY CLEAR!');
        playSoundEffect('clear', soundEnabled);
        fireHaptic('success');
        setIsCleared(true);
        return;
      }
      if (totalMovesBudget - nextMovesUsed <= 0) {
        playSoundEffect('error', soundEnabled);
        fireHaptic('error');
        boardShakeX.set(
          withSequence(
            withTiming(-9, { duration: 50 }),
            withTiming(9, { duration: 50 }),
            withTiming(0, { duration: 45 })
          )
        );
        setFailedReason('OUT OF MOVES!');
      }
    },
    [
      countCoveredBoxes,
      fireHaptic,
      getLevelStats,
      isPairComplete,
      level,
      roundIndex,
      soundEnabled,
      stageData.pairs,
      stageId,
      totalBoxes,
      totalMovesBudget,
    ]
  );

  const handleResetStage = useCallback(() => {
    pathsRef.current = {};
    activePairRef.current = null;
    setPaths({});
    setUndoStack([]);
    setActivePairId(null);
    setRoundIndex(0);
    setMovesUsed(0);
    setExtraMoves(0);
    setFailedReason(null);
    setIsCleared(false);
    playSoundEffect('tap', soundEnabled);
  }, [soundEnabled]);

  const handleRetryAfterFail = useCallback(() => {
    handleResetStage();
    setHasStarted(false);
  }, [handleResetStage]);

  const cellFromPoint = useCallback(
    (localX: number, localY: number, clamp = false): CellCoord | null => {
      let c = Math.floor(localX / cellPx);
      let r = Math.floor(localY / cellPx);
      if (clamp) {
        c = Math.max(0, Math.min(stageData.size - 1, c));
        r = Math.max(0, Math.min(stageData.size - 1, r));
        return { r, c };
      }
      if (r < 0 || r >= stageData.size || c < 0 || c >= stageData.size) return null;
      return { r, c };
    },
    [cellPx, stageData.size]
  );

  const getEndpointOwner = useCallback(
    (cell: CellCoord): FlowPair | undefined =>
      stageData.pairs.find((p) => sameCell(p.start, cell) || sameCell(p.end, cell)),
    [stageData.pairs]
  );

  const handleBoardGrant = useCallback(
    (localX: number, localY: number) => {
      if (isCleared) return;
      const cell = cellFromPoint(localX, localY);
      if (!cell) return;

      const curPaths = pathsRef.current;
      // 1. Check if user tapped an endpoint dot
      const endpointPair = getEndpointOwner(cell);
      if (endpointPair) {
        setUndoStack((prev) => [...prev.slice(-20), { ...curPaths }]);
        const nextPaths = { ...curPaths, [endpointPair.id]: [cell] };
        pathsRef.current = nextPaths;
        activePairRef.current = endpointPair.id;
        setPaths(nextPaths);
        setActivePairId(endpointPair.id);
        playSoundEffect('tap', soundEnabled);
        fireHaptic('light');
        return;
      }

      // 2. Check if user tapped onto an existing pipe to resume/trim from there
      for (const pair of stageData.pairs) {
        const p = curPaths[pair.id];
        if (!p) continue;
        const idx = p.findIndex((pt) => sameCell(pt, cell));
        if (idx >= 0) {
          setUndoStack((prev) => [...prev.slice(-20), { ...curPaths }]);
          const nextPaths = { ...curPaths, [pair.id]: p.slice(0, idx + 1) };
          pathsRef.current = nextPaths;
          activePairRef.current = pair.id;
          setPaths(nextPaths);
          setActivePairId(pair.id);
          playSoundEffect('tap', soundEnabled);
          fireHaptic('light');
          return;
        }
      }
    },
    [cellFromPoint, fireHaptic, getEndpointOwner, isCleared, soundEnabled, stageData.pairs]
  );

  const handleBoardMove = useCallback(
    (localX: number, localY: number) => {
      if (isCleared) return;
      const pairId = activePairRef.current;
      if (pairId === null) return;
      const targetCell = cellFromPoint(localX, localY, true);
      if (!targetCell) return;

      let curPaths = pathsRef.current;
      let activePath = curPaths[pairId] ?? [];
      if (activePath.length === 0) return;

      const pair = stageData.pairs[pairId];
      let moved = false;
      let completed = false;
      let guard = 0;

      while (guard++ < stageData.size * 2) {
        const tip = activePath[activePath.length - 1];
        if (sameCell(tip, targetCell)) break;

        // Prevent extending past the matching destination endpoint (unless backtracking)
        const atDestEndpoint =
          activePath.length >= 2 && (sameCell(tip, pair.start) || sameCell(tip, pair.end));

        const dr = targetCell.r - tip.r;
        const dc = targetCell.c - tip.c;
        const candidates: CellCoord[] = [];
        if (Math.abs(dr) >= Math.abs(dc)) {
          if (dr !== 0) candidates.push({ r: tip.r + Math.sign(dr), c: tip.c });
          if (dc !== 0) candidates.push({ r: tip.r, c: tip.c + Math.sign(dc) });
        } else {
          if (dc !== 0) candidates.push({ r: tip.r, c: tip.c + Math.sign(dc) });
          if (dr !== 0) candidates.push({ r: tip.r + Math.sign(dr), c: tip.c });
        }

        let stepped = false;
        for (const nextCell of candidates) {
          if (atDestEndpoint && !sameCell(nextCell, activePath[activePath.length - 2])) {
            continue;
          }

          // Backtracking on own pipe
          const selfIdx = activePath.findIndex((pt) => sameCell(pt, nextCell));
          if (selfIdx >= 0) {
            // Only allow backtracking to the immediately previous cell on diagonal/fast moves
            if (selfIdx === activePath.length - 2 || candidates.length === 1) {
              activePath = activePath.slice(0, selfIdx + 1);
              curPaths = { ...curPaths, [pairId]: activePath };
              moved = true;
              stepped = true;
              break;
            }
            continue;
          }

          // Cannot enter a different color's endpoint dot
          const otherEndpoint = getEndpointOwner(nextCell);
          if (otherEndpoint && otherEndpoint.id !== pairId) continue;

          // If stepping onto another color's pipe, trim that other pipe cleanly
          const nextPaths = { ...curPaths };
          for (const other of stageData.pairs) {
            if (other.id === pairId) continue;
            const op = nextPaths[other.id];
            if (!op) continue;
            const hitIdx = op.findIndex((pt) => sameCell(pt, nextCell));
            if (hitIdx >= 0) {
              nextPaths[other.id] = op.slice(0, hitIdx);
            }
          }

          activePath = [...activePath, nextCell];
          nextPaths[pairId] = activePath;
          curPaths = nextPaths;
          moved = true;
          stepped = true;

          if (isPairComplete(pair, curPaths)) {
            completed = true;
          }
          break;
        }

        if (!stepped || completed) break;
      }

      if (!moved) return;
      pathsRef.current = curPaths;
      setPaths(curPaths);

      if (completed) {
        playSoundEffect('snap', soundEnabled);
        fireHaptic('medium');
        const nextMoves = movesUsed + 1;
        setMovesUsed(nextMoves);
        activePairRef.current = null;
        setActivePairId(null);
        checkAllConnected(curPaths, nextMoves);
      }
    },
    [
      cellFromPoint,
      checkAllConnected,
      fireHaptic,
      getEndpointOwner,
      isCleared,
      isPairComplete,
      movesUsed,
      soundEnabled,
      stageData.pairs,
      stageData.size,
    ]
  );

  const handleBoardRelease = useCallback(() => {
    if (activePairRef.current !== null) {
      const nextMoves = movesUsed + 1;
      setMovesUsed(nextMoves);
      activePairRef.current = null;
      setActivePairId(null);
      checkAllConnected(pathsRef.current, nextMoves);
    }
  }, [checkAllConnected, movesUsed]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || isCleared) return;
    const prev = undoStack[undoStack.length - 1];
    pathsRef.current = prev;
    setPaths(prev);
    setUndoStack((s) => s.slice(0, -1));
    playSoundEffect('tap', soundEnabled);
    fireHaptic('light');
  }, [fireHaptic, isCleared, soundEnabled, undoStack]);

  const handleHint = useCallback(() => {
    if (isCleared) return;
    const unsolved = stageData.pairs.find((p) => !isPairComplete(p, pathsRef.current));
    if (!unsolved) return;
    if (!consumeHint()) {
      playSoundEffect('error', soundEnabled);
      return;
    }

    const nextPaths = { ...pathsRef.current };
    // Clear any partial pipes blocking this solution
    for (const other of stageData.pairs) {
      if (other.id === unsolved.id) continue;
      const op = nextPaths[other.id];
      if (!op) continue;
      if (op.some((pt) => unsolved.solution.some((sp) => sameCell(pt, sp)))) {
        delete nextPaths[other.id];
      }
    }
    nextPaths[unsolved.id] = [...unsolved.solution];
    pathsRef.current = nextPaths;
    setPaths(nextPaths);
    playSoundEffect('coin', soundEnabled);
    fireHaptic('success');
    checkAllConnected(nextPaths, movesUsed);
  }, [
    checkAllConnected,
    consumeHint,
    fireHaptic,
    isCleared,
    isPairComplete,
    movesUsed,
    soundEnabled,
    stageData.pairs,
  ]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <AnimatedBackground />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (hasStarted && !isCleared && Object.keys(paths).length > 0) {
              setConfirmBackOpen(true);
            } else {
              navigation.goBack();
            }
          }}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={28} color={_themeColors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>COLOR FLOW</Text>
          <Text style={styles.subTitle}>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <GameAudioControls />
          <TouchableOpacity onPress={handleResetStage} style={styles.resetIconBtn} accessibilityLabel="Reset stage">
            <Ionicons name="refresh" size={20} color={_themeColors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <GameStatsBar
        items={[
          { label: 'ROUND', value: `${roundIndex + 1}/${ROUNDS_PER_STAGE}` },
          { label: 'BOXES', value: `${coveredBoxes}/${totalBoxes}`, tone: 'success' },
          { label: 'MOVES', value: `${movesLeft}`, tone: movesLeft <= 4 ? 'urgent' : 'default' },
          { label: 'STARS', value: `★ ${coins}`, tone: 'gold' },
        ]}
      />

      <View style={styles.mainBody}>
        <View style={styles.topInfoRow}>
          <View style={[styles.diffBadge, { backgroundColor: stageData.diffColor }]}>
            <Text style={styles.diffBadgeText}>{stageData.diffLabel}</Text>
          </View>
          <Text
            style={[
              styles.helperText,
              connectedCount === stageData.pairs.length &&
                coveredBoxes < totalBoxes && { color: '#D97706', fontWeight: '900' },
            ]}
          >
            {connectedCount === stageData.pairs.length && coveredBoxes < totalBoxes
              ? `Cover every box (${coveredBoxes}/${totalBoxes}) to finish!`
              : 'Connect all dots & cover every box on the grid!'}
          </Text>
        </View>

        {/* Full-Screen Interactive Flow Grid */}
        <Animated.View style={[styles.boardCard, boardAnimStyle]}>
          <FlowBoard
            boardPx={boardPx}
            disabled={isCleared}
            onGrant={handleBoardGrant}
            onMove={handleBoardMove}
            onRelease={handleBoardRelease}
          >
            {/* Grid cells background */}
            {Array.from({ length: stageData.size }).map((_, r) => (
              <View key={r} pointerEvents="none" style={{ flexDirection: 'row' }}>
                {Array.from({ length: stageData.size }).map((__, c) => {
                  let cellGlow: string | null = null;
                  for (const pair of stageData.pairs) {
                    const p = paths[pair.id];
                    if (p && p.some((pt) => pt.r === r && pt.c === c)) {
                      cellGlow = pair.glow;
                      break;
                    }
                  }
                  return (
                    <View
                      key={c}
                      style={[
                        styles.gridCell,
                        {
                          width: cellPx,
                          height: cellPx,
                          backgroundColor: cellGlow ?? _themeColors.ghostSlot,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ))}

            {/* Glowing Pipes & Endpoint Dots */}
            <Svg width={boardPx} height={boardPx} pointerEvents="none" style={StyleSheet.absoluteFill}>
              {stageData.pairs.map((pair) => {
                const p = paths[pair.id];
                if (!p || p.length < 2) return null;
                const d = p
                  .map((pt, idx) => {
                    const x = (pt.c + 0.5) * cellPx;
                    const y = (pt.r + 0.5) * cellPx;
                    return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                  })
                  .join(' ');
                return (
                  <Path
                    key={`pipe-${pair.id}`}
                    d={d}
                    stroke={pair.color}
                    strokeWidth={cellPx * 0.34}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                );
              })}

              {stageData.pairs.map((pair) => {
                const done = isPairComplete(pair, paths);
                const isDragging = activePairId === pair.id;
                const r = cellPx * (isDragging ? 0.36 : 0.32);
                return [pair.start, pair.end].map((pt, idx) => {
                  const cx = (pt.c + 0.5) * cellPx;
                  const cy = (pt.r + 0.5) * cellPx;
                  return (
                    <React.Fragment key={`dot-${pair.id}-${idx}`}>
                      {(done || isDragging) && (
                        <Circle cx={cx} cy={cy} r={r * 1.28} fill={pair.glow} />
                      )}
                      <Circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={pair.color}
                        stroke="#FFFFFF"
                        strokeWidth={2.5}
                      />
                    </React.Fragment>
                  );
                });
              })}
            </Svg>
          </FlowBoard>

          <ClearStamp
            visible={isCleared}
            coinsEarned={earnedCoinsCount}
            rewardText={rewardText}
            level={level}
            stageId={stageId}
            onClaim={() => {
              const res = completeStage(level, stageId, 'crush');
              if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
              setIsCleared(false);
              if (stageId < STAGES_PER_LEVEL) {
                navigation.replace('StageSelect', {
                  mode: 'crush',
                  level,
                  autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
                });
              } else if (level < TOTAL_LEVELS) {
                navigation.replace('StageSelect', {
                  mode: 'crush',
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

        {/* Simple Undo & Hint Controls */}
        <View style={styles.boosterRow}>
          <TouchableOpacity
            style={[styles.boosterBtn, undoStack.length === 0 && { opacity: 0.5 }]}
            onPress={handleUndo}
            disabled={undoStack.length === 0}
          >
            <Ionicons name="arrow-undo" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.boosterText}>UNDO</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.boosterBtn, styles.hintBtn]} onPress={handleHint}>
            <Ionicons name="bulb" size={18} color="#FFFFFF" />
            <Text style={[styles.boosterText, { color: '#FFFFFF' }]}>
              HINT ({hintsRemaining})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.boosterBtn} onPress={handleResetStage}>
            <Ionicons name="refresh" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.boosterText}>CLEAR</Text>
          </TouchableOpacity>
        </View>
      </View>

      <AdBannerBar />

      <ExitConfirmModal
        visible={confirmBackOpen}
        onStay={() => setConfirmBackOpen(false)}
        onLeave={() => {
          setConfirmBackOpen(false);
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
        modeName="Color Flow"
        level={level}
        stageId={stageId}
        roundsLabel={`${ROUNDS_PER_STAGE} Rounds • ${stageData.size}×${stageData.size} (${stageData.diffLabel})`}
        movesLabel={`${totalMovesBudget} Moves`}
        rewardCoins={25}
        onStart={() => {
          playSoundEffect('tap', soundEnabled);
          setHasStarted(true);
        }}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failedReason)}
        reason={failedReason ?? 'OUT OF MOVES!'}
        resourceType="moves"
        resourceLeft={movesLeft}
        maxResource={totalMovesBudget}
        adRewardLabel="WATCH AD FOR +10 MOVES"
        onRetry={handleRetryAfterFail}
        onWatchAdHeart={() => {
          setFailedReason(null);
          setExtraMoves((prev) => prev + 10);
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
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
      gap: 6,
    },
    backBtn: { width: 34, height: 40, justifyContent: 'center' },
    resetIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleBlock: { alignItems: 'center', flex: 1 },
    title: { fontSize: 18, fontWeight: '900', color: '#E11D48', letterSpacing: 1.2 },
    subTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2 },
    mainBody: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'space-evenly',
      paddingHorizontal: 12,
      paddingBottom: 10,
    },
    topInfoRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 6,
    },
    diffBadge: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
      flexShrink: 0,
    },
    diffBadgeText: {
      fontSize: 10,
      fontWeight: '900',
      color: '#FFFFFF',
      letterSpacing: 0.7,
    },
    helperText: {
      fontSize: 12,
      fontWeight: '700',
      color: COLORS.textSecondary,
      flexShrink: 1,
      textAlign: 'center',
    },
    boardCard: {
      position: 'relative',
      borderRadius: 16,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      padding: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 3,
      overflow: 'hidden',
    },
    gridCell: {
      borderWidth: 0.75,
      borderColor: COLORS.ghostSlotStroke,
    },
    boosterRow: {
      flexDirection: 'row',
      width: '100%',
      maxWidth: 640,
      gap: 8,
    },
    boosterBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: COLORS.hintYellow,
      borderWidth: 1.5,
      borderBottomWidth: 3,
      borderColor: COLORS.hintYellowDark,
      borderRadius: 13,
      paddingVertical: 11,
      paddingHorizontal: 8,
    },
    hintBtn: {
      backgroundColor: '#E11D48',
      borderColor: '#9F1239',
    },
    boosterText: {
      fontSize: 11.5,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.4,
    },
  });
