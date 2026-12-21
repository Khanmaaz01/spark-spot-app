import React, { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar, RewardedAdModal } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  GameAudioControls,
  GameStatsBar,
  StageStartModal,
  TimerBadge,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { useGame } from '../context/GameContext';
import { STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';
import { getMatchstickTheme } from '../utils/playBilling';

type Props = NativeStackScreenProps<RootStackParamList, 'BlockPuzzle'>;

const GRID_SIZE = 8;

interface PieceShape {
  cells: [number, number][];
  color: string;
}

const EASY_SHAPES: PieceShape[] = [
  { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: '#FFCA3A' },
  { cells: [[0, 0], [0, 1], [0, 2]], color: '#FF595E' },
  { cells: [[0, 0], [1, 0], [2, 0]], color: '#FF924C' },
  { cells: [[0, 0], [1, 0], [1, 1]], color: '#9B5DE5' },
  { cells: [[0, 0], [0, 1]], color: '#00BBF9' },
  { cells: [[0, 0]], color: '#F15BB5' },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: '#8AC926' },
];

const MEDIUM_SHAPES: PieceShape[] = [
  { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], color: '#3A86FF' }, // T-shape
  { cells: [[0, 0], [0, 1], [1, 1], [1, 2]], color: '#2EC4B6' }, // Z-shape
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: '#FF595E' }, // 4x1 vertical
  { cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], color: '#FF9F1C' }, // 3x2
];

const HARD_SHAPES: PieceShape[] = [
  { cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], color: '#9B5DE5' }, // 3x3 L
  { cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]], color: '#00BBF9' }, // Plus
  {
    cells: [
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2],
    ],
    color: '#F15BB5',
  }, // 3x3 Mega
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], color: '#FFCA3A' }, // 2x3
];

function createSeededGrid(level: number, stageId: number): (string | null)[][] {
  const grid: (string | null)[][] = Array.from({ length: GRID_SIZE }, () =>
    Array(GRID_SIZE).fill(null)
  );
  const difficulty = (level - 1) * STAGES_PER_LEVEL + stageId;
  const obstacleCount = Math.min(28, 3 + Math.floor(difficulty * 0.45));
  const obstaclePalette = ['#64748B', '#60A5FA', '#A78BFA', '#34D399', '#F59E0B'];
  const obstacleColor = obstaclePalette[(level - 1) % obstaclePalette.length];

  // Structured obstacle patterns on harder stages for distinct tactical boards
  const patternType = level === 1 && stageId <= 15 ? 0 : (level + stageId) % 4;
  if (patternType === 1) {
    // Diagonal fortress corners
    const corners: [number, number][] = [[0, 0], [0, 7], [7, 0], [7, 7], [1, 1], [1, 6], [6, 1], [6, 6]];
    corners.forEach(([r, c]) => {
      grid[r][c] = obstacleColor;
    });
  } else if (patternType === 2) {
    // Center cross barrier
    const cross: [number, number][] = [[3, 3], [3, 4], [4, 3], [4, 4], [2, 3], [5, 4]];
    cross.forEach(([r, c]) => {
      grid[r][c] = obstacleColor;
    });
  } else if (patternType === 3) {
    // Twin pillars
    const pillars: [number, number][] = [[2, 2], [3, 2], [4, 2], [3, 5], [4, 5], [5, 5]];
    pillars.forEach(([r, c]) => {
      grid[r][c] = obstacleColor;
    });
  }

  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  let s = (globalStage * 2654435761 + 9) >>> 0;
  let placed = grid.flat().filter(Boolean).length;
  let attempts = 0;
  while (placed < obstacleCount && attempts < 140) {
    attempts++;
    s = (s * 1664525 + 1013904223) >>> 0;
    const r = s % GRID_SIZE;
    const c = (s >> 4) % GRID_SIZE;
    if (grid[r][c] !== null) continue;
    const rowFilled = grid[r].filter(Boolean).length;
    const colFilled = grid.filter((row) => row[c] !== null).length;
    if (rowFilled < GRID_SIZE - 2 && colFilled < GRID_SIZE - 2) {
      grid[r][c] = obstacleColor;
      placed++;
    }
  }
  return grid;
}

function randomTray(level: number, stageId: number, round = 0): (PieceShape | null)[] {
  const pool =
    level === 1 && stageId <= 5
      ? EASY_SHAPES
      : level === 1 && stageId <= 18
        ? [...EASY_SHAPES, ...MEDIUM_SHAPES]
        : [...EASY_SHAPES.slice(0, 5), ...MEDIUM_SHAPES, ...HARD_SHAPES];
  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  let s = (globalStage * 2654435761 + round * 31337 + 19) >>> 0;
  return [0, 1, 2].map(() => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return pool[s % pool.length];
  });
}

interface DraggableTraySlotProps {
  piece: PieceShape | null;
  idx: number;
  isSelected: boolean;
  isDraggingThis: boolean;
  disabled: boolean;
  traySize: number;
  onTap: (idx: number) => void;
  onDragStart: (idx: number, absX: number, absY: number) => void;
  onDragMove: (idx: number, absX: number, absY: number) => void;
  onDragEnd: (idx: number, absX: number, absY: number) => void;
  onDragCancel: () => void;
}

const DraggableTraySlot: React.FC<DraggableTraySlotProps> = ({
  piece,
  idx,
  isSelected,
  isDraggingThis,
  disabled,
  traySize,
  onTap,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const miniCellSize = Math.max(7, Math.floor((traySize - 18) / 4));
  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .enabled(!disabled && Boolean(piece))
      .onEnd(() => {
        runOnJS(onTap)(idx);
      });

    const pan = Gesture.Pan()
      .enabled(!disabled && Boolean(piece))
      .minDistance(3)
      .onStart((e) => {
        runOnJS(onDragStart)(idx, e.absoluteX, e.absoluteY);
      })
      .onUpdate((e) => {
        runOnJS(onDragMove)(idx, e.absoluteX, e.absoluteY);
      })
      .onEnd((e) => {
        runOnJS(onDragEnd)(idx, e.absoluteX, e.absoluteY);
      })
      .onFinalize((_e, success) => {
        if (!success) {
          runOnJS(onDragCancel)();
        }
      });

    return Gesture.Race(pan, tap);
  }, [disabled, piece, idx, onTap, onDragStart, onDragMove, onDragEnd, onDragCancel]);

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[
          styles.traySlot,
          { width: traySize, height: traySize },
          isSelected && styles.traySlotSelected,
          !piece && { opacity: 0.3 },
        ]}
      >
        {piece && !isDraggingThis && (
          <View style={styles.miniShape}>
            {[0, 1, 2, 3].map((mr) => (
              <View key={mr} style={styles.miniRow}>
                {[0, 1, 2, 3].map((mc) => {
                  const active = piece.cells.some(([r, c]) => r === mr && c === mc);
                  return (
                    <View
                      key={mc}
                      style={[
                        styles.miniCell,
                        { width: miniCellSize, height: miniCellSize },
                        active && { backgroundColor: piece.color },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        )}
      </View>
    </GestureDetector>
  );
};

interface DraggableHoldSlotProps {
  heldPiece: PieceShape | null;
  holdsLeft: number;
  isDraggingThis: boolean;
  isHoldHover: boolean;
  disabled: boolean;
  traySize: number;
  holdRef: React.RefObject<ComponentRef<typeof View> | null>;
  onLayoutMeasure: () => void;
  onTap: () => void;
  onDragStart: (idx: number, absX: number, absY: number) => void;
  onDragMove: (idx: number, absX: number, absY: number) => void;
  onDragEnd: (idx: number, absX: number, absY: number) => void;
  onDragCancel: () => void;
}

const DraggableHoldSlot: React.FC<DraggableHoldSlotProps> = ({
  heldPiece,
  holdsLeft,
  isDraggingThis,
  isHoldHover,
  disabled,
  traySize,
  holdRef,
  onLayoutMeasure,
  onTap,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const miniSize = Math.max(6, Math.floor((traySize - 24) / 4));

  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .enabled(!disabled)
      .runOnJS(true)
      .onEnd(() => {
        onTap();
      });

    const pan = Gesture.Pan()
      .enabled(!disabled && Boolean(heldPiece))
      .minDistance(4)
      .runOnJS(true)
      .onStart((e) => {
        onDragStart(-1, e.absoluteX, e.absoluteY);
      })
      .onUpdate((e) => {
        onDragMove(-1, e.absoluteX, e.absoluteY);
      })
      .onEnd((e) => {
        onDragEnd(-1, e.absoluteX, e.absoluteY);
      })
      .onFinalize((_e, success) => {
        if (!success) onDragCancel();
      });

    return Gesture.Race(pan, tap);
  }, [disabled, heldPiece, onTap, onDragStart, onDragMove, onDragEnd, onDragCancel]);

  const needsAdForHold = !heldPiece && holdsLeft <= 0;

  return (
    <GestureDetector gesture={gesture}>
      <View
        ref={holdRef}
        onLayout={onLayoutMeasure}
        style={[
          styles.holdSlot,
          { width: traySize, height: traySize },
          heldPiece && styles.holdSlotFilled,
          needsAdForHold && styles.holdSlotAd,
          isHoldHover &&
            (needsAdForHold
              ? { borderColor: '#1B5E20', backgroundColor: '#1B5E20' }
              : { borderColor: _themeColors.accentRed, backgroundColor: _themeColors.tintRed }),
        ]}
      >
        <Text style={[styles.holdLabel, needsAdForHold && styles.holdLabelAd]}>
          {holdsLeft > 0 ? `HOLD (${holdsLeft})` : heldPiece ? 'HOLD (0)' : 'WATCH AD'}
        </Text>
        {heldPiece && !isDraggingThis ? (
          <View style={styles.miniShape}>
            {[0, 1, 2, 3].map((mr) => (
              <View key={mr} style={styles.miniRow}>
                {[0, 1, 2, 3].map((mc) => {
                  const active = heldPiece.cells.some(([r, c]) => r === mr && c === mc);
                  return (
                    <View
                      key={mc}
                      style={[
                        styles.miniCell,
                        { width: miniSize, height: miniSize },
                        active && { backgroundColor: heldPiece.color },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        ) : !heldPiece ? (
          needsAdForHold ? (
            <View style={{ alignItems: 'center', gap: 1 }}>
              <Ionicons name="play-circle" size={20} color="#FFFFFF" />
              <Text style={styles.holdAdSub}>+HOLD</Text>
            </View>
          ) : (
            <Ionicons name="archive-outline" size={18} color={_themeColors.textSecondary} />
          )
        ) : null}
      </View>
    </GestureDetector>
  );
};

export const BlockPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  const targetShapes = Math.min(24, 8 + Math.floor((globalStage - 1) / 3));

  const {
    coins,
    hapticsEnabled,
    soundEnabled,
    activeThemeId,
    remoteConfig,
    getLevelStats,
    completeStage,
  } = useGame();
  const gameTheme = getMatchstickTheme(activeThemeId);
  const maxMoves = targetShapes;
  const timeLimitSec = Math.max(45, 72 - Math.floor((stageId - 1) / 3) * 2);
  const { width, height } = useWindowDimensions();
  const containerW = Math.min(width - 16, 720);
  const traySize = Math.max(
    50,
    Math.min(82, Math.floor((containerW - 24) / 4), Math.floor(height * 0.12))
  );
  const cellSize = Math.max(
    22,
    Math.min(54, Math.floor((Math.min(width - 28, height - 310, 680) - 40) / GRID_SIZE))
  );
  const [hasStarted, setHasStarted] = useState(false);
  const [grid, setGrid] = useState<(string | null)[][]>(() => createSeededGrid(level, stageId));
  const [trayRound, setTrayRound] = useState(0);
  const [tray, setTray] = useState<(PieceShape | null)[]>(() => randomTray(level, stageId, 0));
  const [heldPiece, setHeldPiece] = useState<PieceShape | null>(null);
  const [selectedTrayIdx, setSelectedTrayIdx] = useState<number>(0);
  const [shapesPlaced, setShapesPlaced] = useState(0);
  const [blastingKeys, setBlastingKeys] = useState<Set<string>>(() => new Set());
  const isBlasting = blastingKeys.size > 0;
  const [movesUsed, setMovesUsed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timeLimitSec);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('STAGE CLEARED!');
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  useEffect(() => {
    if (!hasStarted || isCleared || failedReason) return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setFailedReason("TIME'S UP!");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [hasStarted, isCleared, failedReason]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragTarget, setDragTarget] = useState<{ r0: number; c0: number } | null>(null);
  const [isHoldHover, setIsHoldHover] = useState(false);
  const [holdsUsed, setHoldsUsed] = useState(0);
  const [extraHolds, setExtraHolds] = useState(0);
  const [holdAdVisible, setHoldAdVisible] = useState(false);
  const [pendingHoldTrayIdx, setPendingHoldTrayIdx] = useState<number | null>(null);
  const holdEnabled = remoteConfig.blockHoldEnabled !== false;
  const freeHolds = Math.max(0, remoteConfig.blockFreeHolds ?? 2);
  const adHoldBonus = Math.max(1, remoteConfig.blockAdHoldBonus ?? 1);
  const holdsLeft = Math.max(0, freeHolds + extraHolds - holdsUsed);
  const lastTargetKeyRef = useRef<string>('');
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const rootBoundsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const holdRef = useRef<ComponentRef<typeof View>>(null);
  const boardBoundsRef = useRef<{ x: number; y: number; width: number; height: number } | null>(
    null
  );
  const holdBoundsRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const floatLeft = useSharedValue(0);
  const floatTop = useSharedValue(0);
  const boardShakeX = useSharedValue(0);
  const boardPopScale = useSharedValue(1);

  const floatingAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: floatLeft.value }, { translateY: floatTop.value }],
  }));
  const boardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: boardShakeX.value }, { scale: boardPopScale.value }],
  }));

  const canPlace = (shape: PieceShape, r0: number, c0: number, currentGrid: (string | null)[][]) => {
    return shape.cells.every(([dr, dc]) => {
      const r = r0 + dr;
      const c = c0 + dc;
      return r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && currentGrid[r][c] === null;
    });
  };

  const isGameOver =
    !isCleared &&
    tray.some((p) => p !== null) &&
    !tray.some((p) => {
      if (!p) return false;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (canPlace(p, r, c, grid)) return true;
        }
      }
      return false;
    });

  const placePieceAt = useCallback(
    (trayIdx: number, r0: number, c0: number) => {
      if (isCleared || isBlasting) return;
      const shape = trayIdx === -1 ? heldPiece : tray[trayIdx];
      if (!shape) return;
      if (!canPlace(shape, r0, c0, grid)) {
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        playSoundEffect('error', soundEnabled);
        boardShakeX.set(
          withSequence(
            withTiming(-9, { duration: 50 }),
            withTiming(9, { duration: 50 }),
            withTiming(-6, { duration: 50 }),
            withTiming(6, { duration: 50 }),
            withTiming(0, { duration: 45 })
          )
        );
        return;
      }

      const filledGrid = grid.map((row) => [...row]);
      shape.cells.forEach(([dr, dc]) => {
        filledGrid[r0 + dr][c0 + dc] = shape.color;
      });

      const fullRows: number[] = [];
      const fullCols: number[] = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        if (filledGrid[r].every((cell) => cell !== null)) fullRows.push(r);
      }
      for (let c = 0; c < GRID_SIZE; c++) {
        if (filledGrid.every((row) => row[c] !== null)) fullCols.push(c);
      }

      const clearedGrid = filledGrid.map((row) => [...row]);
      fullRows.forEach((r) => clearedGrid[r].fill(null));
      fullCols.forEach((c) => {
        for (let r = 0; r < GRID_SIZE; r++) clearedGrid[r][c] = null;
      });

      const linesCleared = fullRows.length + fullCols.length;
      const nextShapesPlaced = shapesPlaced + 1;
      const nextMoves = movesUsed + 1;
      setShapesPlaced(nextShapesPlaced);
      setMovesUsed(nextMoves);

      let resolvedTray = tray;
      let nextHeld = heldPiece;
      if (trayIdx === -1) {
        nextHeld = null;
        setHeldPiece(null);
      } else {
        const nextTray = [...tray];
        nextTray[trayIdx] = null;
        const isTrayEmpty = nextTray.every((p) => p === null);
        const nextRound = isTrayEmpty ? trayRound + 1 : trayRound;
        resolvedTray = isTrayEmpty ? randomTray(level, stageId, nextRound) : nextTray;
        if (isTrayEmpty) {
          setTrayRound(nextRound);
          setTray(resolvedTray);
          setSelectedTrayIdx(0);
        } else {
          setTray(resolvedTray);
          const nextAvail = resolvedTray.findIndex((p) => p !== null);
          if (nextAvail !== -1) setSelectedTrayIdx(nextAvail);
        }
      }

      const finalizeBoardState = (finalGrid: (string | null)[][]) => {
        if (nextShapesPlaced >= targetShapes) {
          setIsCleared(true);
          const isFirstClear = !getLevelStats(level, 'block').completedStages[stageId];
          setEarnedCoinsCount(isFirstClear ? 25 : 5);
          setRewardText('STAGE CLEARED!');
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          playSoundEffect('clear', soundEnabled);
          return;
        }
        const candidates = nextHeld ? [...resolvedTray, nextHeld] : resolvedTray;
        const hasAnyValidMove = candidates.some((p) => {
          if (!p) return false;
          for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
              if (canPlace(p, r, c, finalGrid)) return true;
            }
          }
          return false;
        });

        if (nextMoves >= maxMoves) {
          setFailedReason('OUT OF MOVES!');
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          playSoundEffect('error', soundEnabled);
        } else if (!hasAnyValidMove) {
          setFailedReason('NO VALID MOVES!');
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          playSoundEffect('error', soundEnabled);
        }
      };

      if (linesCleared > 0) {
        // Show full lines glowing & blasting slowly before clearing
        setGrid(filledGrid);
        const flashSet = new Set<string>();
        fullRows.forEach((r) => {
          for (let c = 0; c < GRID_SIZE; c++) flashSet.add(`${r}_${c}`);
        });
        fullCols.forEach((c) => {
          for (let r = 0; r < GRID_SIZE; r++) flashSet.add(`${r}_${c}`);
        });
        setBlastingKeys(flashSet);
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSoundEffect('blast', soundEnabled);
        boardPopScale.set(
          withSequence(
            withTiming(1.06, { duration: 220 }),
            withTiming(0.98, { duration: 200 }),
            withSpring(1, { damping: 10, stiffness: 160 })
          )
        );
        setTimeout(() => {
          setBlastingKeys(new Set());
          setGrid(clearedGrid);
          playSoundEffect('coin', soundEnabled);
          finalizeBoardState(clearedGrid);
        }, 720);
      } else {
        setGrid(clearedGrid);
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        playSoundEffect('snap', soundEnabled);
        boardPopScale.set(
          withSequence(
            withTiming(1.02, { duration: 60 }),
            withSpring(1, { damping: 12, stiffness: 220 })
          )
        );
        finalizeBoardState(clearedGrid);
      }
    },
    [
      isCleared,
      isBlasting,
      getLevelStats,
      tray,
      heldPiece,
      grid,
      hapticsEnabled,
      soundEnabled,
      shapesPlaced,
      movesUsed,
      targetShapes,
      level,
      stageId,
      maxMoves,
      trayRound,
      boardPopScale,
      boardShakeX,
    ]
  );

  const handleCellPress = (r0: number, c0: number) => {
    placePieceAt(selectedTrayIdx, r0, c0);
  };

  const measurePositions = useCallback(() => {
    rootRef.current?.measureInWindow((rx: number, ry: number) => {
      rootBoundsRef.current = { x: rx, y: ry };
    });
    boardRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      boardBoundsRef.current = { x, y, width: w, height: h };
    });
    holdRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      holdBoundsRef.current = { x, y, width: w, height: h };
    });
  }, []);

  const getPieceSpan = useCallback((piece: PieceShape | null) => {
    if (!piece) return { rows: 1, cols: 1 };
    let maxR = 0;
    let maxC = 0;
    piece.cells.forEach(([r, c]) => {
      if (r > maxR) maxR = r;
      if (c > maxC) maxC = c;
    });
    return { rows: maxR + 1, cols: maxC + 1 };
  }, []);

  const isPointInHold = useCallback((absX: number, absY: number) => {
    const hb = holdBoundsRef.current;
    if (!hb) return false;
    return absX >= hb.x - 10 && absX <= hb.x + hb.width + 10 && absY >= hb.y - 10 && absY <= hb.y + hb.height + 10;
  }, []);

  const computeDragPosition = useCallback(
    (idx: number, absX: number, absY: number) => {
      const piece = idx === -1 ? heldPiece : tray[idx];
      const { rows, cols } = getPieceSpan(piece);
      const step = cellSize + 3;
      const pieceW = cols * cellSize + (cols - 1) * 3;
      const pieceH = rows * cellSize + (rows - 1) * 3;
      const winLeft = absX - pieceW / 2;
      const winTop = absY - pieceH / 2 - Math.max(24, cellSize * 0.75);

      floatLeft.set(winLeft - rootBoundsRef.current.x);
      floatTop.set(winTop - rootBoundsRef.current.y);

      const b = boardBoundsRef.current;
      if (!b || !piece) return null;
      const innerPad = 10;
      const c0 = Math.round((winLeft - (b.x + innerPad)) / step);
      const r0 = Math.round((winTop - (b.y + innerPad)) / step);
      if (r0 < 0 || r0 >= GRID_SIZE || c0 < 0 || c0 >= GRID_SIZE) return null;
      return { r0, c0 };
    },
    [tray, heldPiece, getPieceSpan, cellSize, floatLeft, floatTop]
  );

  const handleTrayTap = useCallback(
    (idx: number) => {
      playSoundEffect('tap', soundEnabled);
      setSelectedTrayIdx(idx);
    },
    [soundEnabled]
  );

  const handleDragStart = useCallback(
    (idx: number, absX: number, absY: number) => {
      measurePositions();
      if (idx >= 0) setSelectedTrayIdx(idx);
      setDragIdx(idx);
      setIsHoldHover(false);
      const target = computeDragPosition(idx, absX, absY);
      lastTargetKeyRef.current = target ? `${target.r0}_${target.c0}` : '';
      setDragTarget(target);
    },
    [measurePositions, computeDragPosition]
  );

  const handleDragMove = useCallback(
    (idx: number, absX: number, absY: number) => {
      const overHold = idx >= 0 && isPointInHold(absX, absY);
      setIsHoldHover(overHold);
      const target = overHold ? null : computeDragPosition(idx, absX, absY);
      const key = target ? `${target.r0}_${target.c0}` : '';
      if (key !== lastTargetKeyRef.current) {
        lastTargetKeyRef.current = key;
        setDragTarget(target);
      }
    },
    [computeDragPosition, isPointInHold]
  );

  const executeHoldSwapAt = useCallback(
    (idx: number) => {
      const picked = tray[idx];
      if (!picked) return;
      setHoldsUsed((u) => u + 1);
      if (!heldPiece) {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        playSoundEffect('tap', soundEnabled);
        setHeldPiece(picked);
        const nextTray = [...tray];
        nextTray[idx] = null;
        if (nextTray.every((p) => p === null)) {
          const nextRound = trayRound + 1;
          setTrayRound(nextRound);
          setTray(randomTray(level, stageId, nextRound));
          setSelectedTrayIdx(0);
        } else {
          setTray(nextTray);
          const nextAvail = nextTray.findIndex((p) => p !== null);
          if (nextAvail !== -1) setSelectedTrayIdx(nextAvail);
        }
      } else {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        playSoundEffect('snap', soundEnabled);
        const nextTray = [...tray];
        nextTray[idx] = heldPiece;
        setHeldPiece(picked);
        setTray(nextTray);
        setSelectedTrayIdx(idx);
      }
    },
    [tray, heldPiece, hapticsEnabled, soundEnabled, trayRound, level, stageId]
  );

  const storeOrSwapTrayIdxWithHold = useCallback(
    (idx: number) => {
      if (!holdEnabled) return;
      if (!tray[idx]) return;
      if (holdsLeft <= 0) {
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setPendingHoldTrayIdx(idx);
        setHoldAdVisible(true);
        return;
      }
      executeHoldSwapAt(idx);
    },
    [holdEnabled, tray, holdsLeft, hapticsEnabled, executeHoldSwapAt]
  );

  const handleDragEnd = useCallback(
    (idx: number, absX: number, absY: number) => {
      if (idx >= 0 && isPointInHold(absX, absY)) {
        storeOrSwapTrayIdxWithHold(idx);
      } else if (absX >= 0 && absY >= 0) {
        const target = computeDragPosition(idx, absX, absY);
        if (target) {
          placePieceAt(idx, target.r0, target.c0);
        }
      }
      lastTargetKeyRef.current = '';
      setDragIdx(null);
      setDragTarget(null);
      setIsHoldHover(false);
    },
    [computeDragPosition, isPointInHold, placePieceAt, storeOrSwapTrayIdxWithHold]
  );

  const handleDragCancel = useCallback(() => {
    lastTargetKeyRef.current = '';
    setDragIdx(null);
    setDragTarget(null);
    setIsHoldHover(false);
  }, []);

  const performResetStage = useCallback(() => {
    playSoundEffect('tap', soundEnabled);
    setGrid(createSeededGrid(level, stageId));
    setTrayRound(0);
    setTray(randomTray(level, stageId, 0));
    setHeldPiece(null);
    setSelectedTrayIdx(0);
    setShapesPlaced(0);
    setBlastingKeys(new Set());
    setMovesUsed(0);
    setTimeLeft(timeLimitSec);
    setHoldsUsed(0);
    setExtraHolds(0);
    setFailedReason(null);
    lastTargetKeyRef.current = '';
    setDragIdx(null);
    setDragTarget(null);
  }, [soundEnabled, level, stageId, timeLimitSec]);

  const handleResetPress = useCallback(() => {
    if (isCleared) return;
    if (movesUsed > 0 && !failedReason) {
      Alert.alert('Reset Stage?', 'Restart this stage from the beginning?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: performResetStage },
      ]);
      return;
    }
    performResetStage();
  }, [isCleared, movesUsed, failedReason, performResetStage]);

  const handleHoldToggle = () => {
    if (isCleared || Boolean(failedReason) || !holdEnabled) return;
    storeOrSwapTrayIdxWithHold(selectedTrayIdx);
  };

  return (
    <SafeAreaView ref={rootRef} onLayout={measurePositions} style={styles.safeArea} edges={['top', 'bottom']}>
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
            BLOCK PUZZLE
          </Text>
          <Text style={styles.subTitle} numberOfLines={1} adjustsFontSizeToFit>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TimerBadge secondsLeft={timeLeft} />
          <GameAudioControls />
          <Pressable
            onPress={handleResetPress}
            style={styles.resetIconBtn}
            accessibilityLabel="Reset stage"
          >
            <Ionicons name="refresh" size={20} color={_themeColors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <GameStatsBar
        items={[
          {
            label: 'SHAPES',
            value: `${shapesPlaced} / ${targetShapes}`,
            tone: shapesPlaced > 0 ? 'success' : 'default',
          },
          {
            label: 'MOVES LEFT',
            value: `${Math.max(0, maxMoves - movesUsed)}`,
            tone: maxMoves - movesUsed <= 3 ? 'urgent' : 'default',
          },
          {
            label: 'STARS',
            value: `★ ${coins} (+25)`,
            tone: 'gold',
          },
        ]}
      />

      <View
        style={{
          flex: 1,
          justifyContent: 'space-evenly',
          paddingHorizontal: 10,
          paddingBottom: 6,
        }}
      >
      <Text style={[styles.helperText, isGameOver && { color: _themeColors.accentRed }]}>
        {isGameOver
          ? 'No moves left! Tap Reset above to try again.'
          : `Place ${Math.max(0, targetShapes - shapesPlaced)} more shape${targetShapes - shapesPlaced === 1 ? '' : 's'} on the board!`}
      </Text>

      {/* 8x8 Grid */}
      <Animated.View
        ref={boardRef}
        onLayout={measurePositions}
        style={[
          styles.boardCard,
          activeThemeId !== 'classic' && { borderColor: gameTheme.cardBorder },
          boardAnimStyle,
        ]}
      >
        {grid.map((row, r) => (
          <View key={r} style={styles.gridRow}>
            {row.map((cellColor, c) => {
              const draggedPiece = dragIdx === -1 ? heldPiece : dragIdx !== null ? tray[dragIdx] : null;
              const isGhostCell =
                Boolean(dragTarget && draggedPiece) &&
                draggedPiece!.cells.some(
                  ([dr, dc]) => dragTarget!.r0 + dr === r && dragTarget!.c0 + dc === c
                );
              const isValidDrop =
                Boolean(dragTarget && draggedPiece) &&
                canPlace(draggedPiece!, dragTarget!.r0, dragTarget!.c0, grid);

              const isBlasting = blastingKeys.has(`${r}_${c}`);
              return (
                <Pressable
                  key={c}
                  onPress={() => handleCellPress(r, c)}
                  style={[
                    styles.cell,
                    { width: cellSize, height: cellSize },
                    cellColor
                      ? {
                          backgroundColor: cellColor,
                          borderColor: 'rgba(255,255,255,0.42)',
                          borderBottomWidth: 3,
                        }
                      : null,
                    isBlasting && {
                      backgroundColor: '#FFE066',
                      borderColor: '#FFFFFF',
                      transform: [{ scale: 1.08 }],
                    },
                    isGhostCell &&
                      draggedPiece && {
                        backgroundColor: isValidDrop
                          ? `${draggedPiece.color}88`
                          : 'rgba(217, 56, 41, 0.35)',
                        borderColor: isValidDrop ? draggedPiece.color : _themeColors.accentRed,
                        borderWidth: 2,
                      },
                  ]}
                />
              );
            })}
          </View>
        ))}
        <ClearStamp
          visible={isCleared}
          coinsEarned={earnedCoinsCount}
          rewardText={rewardText}
          level={level}
          stageId={stageId}
          onClaim={() => {
            const res = completeStage(level, stageId, 'block');
            if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
            setIsCleared(false);
            setGrid(createSeededGrid(level, stageId));
            setTray(randomTray(level, stageId));
            setHeldPiece(null);
            setSelectedTrayIdx(0);
            setShapesPlaced(0);
            setBlastingKeys(new Set());
            if (stageId < STAGES_PER_LEVEL) {
              navigation.replace('StageSelect', {
                mode: 'block',
                level,
                autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
              });
            } else if (level < TOTAL_LEVELS) {
              navigation.replace('StageSelect', {
                mode: 'block',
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

      {/* Piece Tray */}
      <View style={styles.trayRow}>
        {tray.map((piece, idx) => (
          <DraggableTraySlot
            key={idx}
            piece={piece}
            idx={idx}
            isSelected={idx === selectedTrayIdx && piece !== null}
            isDraggingThis={dragIdx === idx}
            disabled={isCleared || Boolean(failedReason)}
            traySize={traySize}
            onTap={handleTrayTap}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          />
        ))}

        {/* Hold / Store Shape Box (supports tap to swap AND drag-in / drag-out) */}
        {holdEnabled && (
          <DraggableHoldSlot
            heldPiece={heldPiece}
            holdsLeft={holdsLeft}
            isDraggingThis={dragIdx === -1}
            isHoldHover={isHoldHover}
            disabled={isCleared || Boolean(failedReason)}
            traySize={traySize}
            holdRef={holdRef}
            onLayoutMeasure={measurePositions}
            onTap={handleHoldToggle}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          />
        )}
      </View>
      </View>

      <AdBannerBar />

      {/* Floating Drag Preview */}
      {(() => {
        const floatingPiece = dragIdx === -1 ? heldPiece : dragIdx !== null ? tray[dragIdx] : null;
        if (!floatingPiece) return null;
        return (
        <Animated.View pointerEvents="none" style={[styles.floatingPiece, floatingAnimStyle]}>
          {[0, 1, 2, 3].map((mr) => {
            const { rows, cols } = getPieceSpan(floatingPiece);
            if (mr >= rows) return null;
            return (
              <View key={mr} style={styles.gridRow}>
                {[0, 1, 2, 3].map((mc) => {
                  if (mc >= cols) return null;
                  const active = floatingPiece.cells.some(([r, c]) => r === mr && c === mc);
                  if (!active) {
                    return <View key={mc} style={{ width: cellSize, height: cellSize }} />;
                  }
                  return (
                    <View
                      key={mc}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        borderRadius: 5,
                        backgroundColor: floatingPiece.color,
                        borderWidth: 1.5,
                        borderColor: 'rgba(255,255,255,0.45)',
                      }}
                    />
                  );
                })}
              </View>
            );
          })}
        </Animated.View>
        );
      })()}

      <RewardedAdModal
        visible={holdAdVisible}
        onRewardEarned={() => {
          setHoldAdVisible(false);
          setExtraHolds((prev) => prev + adHoldBonus);
          if (pendingHoldTrayIdx !== null) {
            const idxToHold = pendingHoldTrayIdx;
            setPendingHoldTrayIdx(null);
            executeHoldSwapAt(idxToHold);
          }
        }}
        onCancel={() => {
          setHoldAdVisible(false);
          setPendingHoldTrayIdx(null);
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

      <StageStartModal
        visible={!hasStarted}
        modeName="Block 8×8"
        level={level}
        stageId={stageId}
        roundsLabel={`${targetShapes} Shapes`}
        movesLabel={`${maxMoves} Moves • ${timeLimitSec}s`}
        rewardCoins={25}
        onStart={() => setHasStarted(true)}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failedReason)}
        reason={failedReason ?? 'OUT OF MOVES!'}
        resourceType={failedReason === "TIME'S UP!" ? 'time' : 'moves'}
        resourceLeft={
          failedReason === "TIME'S UP!" ? timeLeft : Math.max(0, maxMoves - movesUsed)
        }
        maxResource={failedReason === "TIME'S UP!" ? timeLimitSec : maxMoves}
        adRewardLabel={
          failedReason === "TIME'S UP!"
            ? 'WATCH AD FOR +25s TIME'
            : failedReason === 'NO VALID MOVES!'
              ? 'WATCH AD TO BLAST + NEW TRAY'
              : 'WATCH AD FOR +5 MOVES'
        }
        onRetry={performResetStage}
        onWatchAdHeart={() => {
          if (failedReason === "TIME'S UP!") {
            setTimeLeft(25);
          } else if (failedReason === 'NO VALID MOVES!') {
            setGrid((prev) =>
              prev.map((row, r) =>
                row.map((cell, c) => (r >= 2 && r <= 5 && c >= 2 && c <= 5 ? null : cell))
              )
            );
            setTray(randomTray(level, stageId));
          } else {
            setMovesUsed((prev) => Math.max(0, prev - 5));
          }
          setFailedReason(null);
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
  title: { fontSize: 18, fontWeight: '900', color: COLORS.accentRed, letterSpacing: 1.2 },
  subTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2 },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.hintYellow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  coinText: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  helperText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 10,
  },
  boardCard: {
    alignSelf: 'center',
    marginVertical: 8,
    padding: 9,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: COLORS.unlockedBorder,
    gap: 3,
  },
  gridRow: { flexDirection: 'row', gap: 3 },
  cell: {
    width: 34,
    height: 34,
    borderRadius: 7,
    backgroundColor: COLORS.ghostSlot,
    borderWidth: 1.5,
    borderColor: COLORS.ghostSlotStroke,
  },
  trayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: 10,
  },
  floatingPiece: {
    position: 'absolute',
    top: 0,
    left: 0,
    gap: 3,
    zIndex: 60,
    opacity: 0.92,
  },
  traySlot: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  traySlotSelected: {
    borderColor: COLORS.accentRed,
    backgroundColor: COLORS.tintYellow,
    borderWidth: 2.5,
  },
  miniShape: { gap: 2 },
  miniRow: { flexDirection: 'row', gap: 2 },
  miniCell: { width: 11, height: 11, borderRadius: 2, backgroundColor: 'transparent' },
  holdSlot: {
    borderRadius: 12,
    backgroundColor: COLORS.tintWarm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.matchWoodShadow,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  holdSlotFilled: {
    backgroundColor: COLORS.tintYellow,
    borderStyle: 'solid',
    borderColor: '#E8B838',
    borderWidth: 2,
  },
  holdSlotAd: {
    backgroundColor: '#2E7D32',
    borderStyle: 'solid',
    borderColor: '#1B5E20',
    borderWidth: 2,
    borderBottomWidth: 3,
  },
  holdLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: COLORS.textSecondary,
    letterSpacing: 0.7,
  },
  holdLabelAd: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  holdAdSub: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#FFE066',
    letterSpacing: 0.5,
  },
});
