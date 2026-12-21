import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ThemeColors } from '../theme';
import { useGame } from '../context/GameContext';
import { MatchstickSlot, StageConfig } from '../types/puzzle';
import { MatchstickSegment } from './MatchstickSVG';

interface TutorialArrow {
  targetSlotId: string;
  fromSlotId?: string;
  stepText: string;
}

interface BoardProps {
  stage: StageConfig;
  activeIds: Set<string>;
  selectedSlotId: string | null;
  hintSlotId: string | null;
  tutorialArrow?: TutorialArrow | null;
  shakeTrigger: number;
  resetTrigger?: number;
  disabled?: boolean;
  hapticsEnabled?: boolean;
  onTapSlot: (slotId: string) => void;
  onMoveSlot: (fromSlotId: string, toSlotId: string) => void;
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export const Board: React.FC<BoardProps> = ({
  stage,
  activeIds,
  selectedSlotId,
  hintSlotId,
  tutorialArrow = null,
  shakeTrigger,
  resetTrigger = 0,
  disabled = false,
  hapticsEnabled = true,
  onTapSlot,
  onMoveSlot,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const [layout, setLayout] = useState({ width: 320, height: 240 });
  const [draggingSlot, setDraggingSlot] = useState<MatchstickSlot | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);

  const shakeX = useSharedValue(0);
  const boardScale = useSharedValue(0.94);
  const boardOpacity = useSharedValue(0);

  // Touch Slide (Pan) & Pinch Zoom shared values
  const zoomScale = useSharedValue(1);
  const savedZoomScale = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const savedPanX = useSharedValue(0);
  const savedPanY = useSharedValue(0);

  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const isDraggingStick = useSharedValue(false);

  useEffect(() => {
    boardScale.value = 0.94;
    boardOpacity.value = 0;
    boardScale.value = withSpring(1, { damping: 14, stiffness: 160 });
    boardOpacity.value = withTiming(1, { duration: 220 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.id, stage.level, resetTrigger]);

  useEffect(() => {
    if (shakeTrigger > 0) {
      shakeX.value = withSequence(
        withTiming(-10, { duration: 55 }),
        withTiming(10, { duration: 55 }),
        withTiming(-8, { duration: 55 }),
        withTiming(8, { duration: 55 }),
        withTiming(0, { duration: 55 })
      );
    }
  }, [shakeTrigger, shakeX]);

  const boardAnimStyle = useAnimatedStyle(() => ({
    opacity: boardOpacity.value,
    transform: [
      { translateX: shakeX.value + panX.value },
      { translateY: panY.value },
      { scale: boardScale.value * zoomScale.value },
    ],
  }));

  const floatingStyle = useAnimatedStyle(() => ({
    opacity: isDraggingStick.value ? 1 : 0,
    transform: [
      { translateX: dragX.value - 45 },
      { translateY: dragY.value - 20 },
      { scale: 1.08 },
    ],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setLayout({ width, height });
    }
  };

  /**
   * Maps screen touch coordinates inside the board container back into SVG viewBox coordinates,
   * accounting for current pan (panX, panY) and zoom (zoomScale) centered on layout center.
   */
  const toSvgCoords = useCallback(
    (px: number, py: number) => {
      const cx = layout.width / 2;
      const cy = layout.height / 2;
      const z = zoomScale.get();
      const unpannedX = (px - cx - panX.get()) / z + cx;
      const unpannedY = (py - cy - panY.get()) / z + cy;

      const baseScale = Math.min(
        layout.width / stage.viewBox.width,
        layout.height / stage.viewBox.height
      );
      const offsetX = (layout.width - stage.viewBox.width * baseScale) / 2;
      const offsetY = (layout.height - stage.viewBox.height * baseScale) / 2;
      return {
        sx: (unpannedX - offsetX) / baseScale,
        sy: (unpannedY - offsetY) / baseScale,
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, stage.viewBox]
  );

  const findNearestSlot = useCallback(
    (sx: number, sy: number, filterActive?: boolean): MatchstickSlot | null => {
      let best: MatchstickSlot | null = null;
      let bestDist = 28;
      for (const slot of stage.slots) {
        const isActive = activeIds.has(slot.id);
        if (filterActive !== undefined && isActive !== filterActive) continue;
        const d = distToSegment(sx, sy, slot.x1, slot.y1, slot.x2, slot.y2);
        if (d < bestDist) {
          bestDist = d;
          best = slot;
        }
      }
      return best;
    },
    [stage.slots, activeIds]
  );

  const handleTapJS = useCallback(
    (px: number, py: number) => {
      if (disabled) return;
      const { sx, sy } = toSvgCoords(px, py);
      const slot = findNearestSlot(sx, sy);
      if (slot) {
        onTapSlot(slot.id);
      }
    },
    [disabled, toSvgCoords, findNearestSlot, onTapSlot]
  );

  const handleDragStartJS = useCallback(
    (px: number, py: number) => {
      if (disabled || stage.type !== 'move') return;
      const { sx, sy } = toSvgCoords(px, py);
      const slot = findNearestSlot(sx, sy, true);
      if (slot) {
        setDraggingSlot(slot);
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    },
    [disabled, hapticsEnabled, stage.type, toSvgCoords, findNearestSlot]
  );

  const handleDragUpdateJS = useCallback(
    (px: number, py: number) => {
      if (!draggingSlot) return;
      const { sx, sy } = toSvgCoords(px, py);
      const target = findNearestSlot(sx, sy, false);
      setHoverTargetId(target ? target.id : null);
    },
    [draggingSlot, toSvgCoords, findNearestSlot]
  );

  const handleDragEndJS = useCallback(
    (px: number, py: number) => {
      if (draggingSlot) {
        const { sx, sy } = toSvgCoords(px, py);
        const target = findNearestSlot(sx, sy, false);
        if (target) {
          onMoveSlot(draggingSlot.id, target.id);
        }
      }
      setDraggingSlot(null);
      setHoverTargetId(null);
    },
    [draggingSlot, toSvgCoords, findNearestSlot, onMoveSlot]
  );

  const tapGesture = Gesture.Tap().onEnd((e) => {
    runOnJS(handleTapJS)(e.x, e.y);
  });

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      const next = Math.max(0.75, Math.min(2.2, savedZoomScale.get() * e.scale));
      zoomScale.set(next);
    })
    .onEnd(() => {
      savedZoomScale.set(zoomScale.get());
    });

  const panGesture = Gesture.Pan()
    .minDistance(8)
    .onStart((e) => {
      if (stage.type === 'move' && !disabled) {
        isDraggingStick.value = true;
        dragX.value = e.x;
        dragY.value = e.y;
        runOnJS(handleDragStartJS)(e.x, e.y);
      }
    })
    .onUpdate((e) => {
      if (isDraggingStick.value) {
        dragX.value = e.x;
        dragY.value = e.y;
        runOnJS(handleDragUpdateJS)(e.x, e.y);
      } else {
        // Touch-slide / pan the board in Add & Remove modes
        panX.set(Math.max(-90, Math.min(90, savedPanX.get() + e.translationX)));
        panY.set(Math.max(-70, Math.min(70, savedPanY.get() + e.translationY)));
      }
    })
    .onEnd((e) => {
      if (isDraggingStick.value) {
        isDraggingStick.value = false;
        runOnJS(handleDragEndJS)(e.x, e.y);
      } else {
        savedPanX.set(panX.get());
        savedPanY.set(panY.get());
      }
    })
    .onFinalize(() => {
      isDraggingStick.value = false;
    });

  const composedGesture = Gesture.Simultaneous(
    pinchGesture,
    Gesture.Race(panGesture, tapGesture)
  );

  const handleZoomStep = (delta: number) => {
    const next = Math.max(0.75, Math.min(2.2, zoomScale.get() + delta));
    zoomScale.set(withSpring(next, { damping: 14 }));
    savedZoomScale.set(next);
  };

  const handleResetView = () => {
    zoomScale.set(withSpring(1, { damping: 14 }));
    savedZoomScale.set(1);
    panX.set(withSpring(0, { damping: 14 }));
    panY.set(withSpring(0, { damping: 14 }));
    savedPanX.set(0);
    savedPanY.set(0);
  };

  const emptySlots = stage.slots.filter((s) => !activeIds.has(s.id));
  const activeSlots = stage.slots.filter(
    (s) => activeIds.has(s.id) && s.id !== draggingSlot?.id
  );

  const renderTutorialArrow = () => {
    if (!tutorialArrow) return null;
    const targetSlot = stage.slots.find((s) => s.id === tutorialArrow.targetSlotId);
    if (!targetSlot) return null;
    const tx = (targetSlot.x1 + targetSlot.x2) / 2;
    const ty = (targetSlot.y1 + targetSlot.y2) / 2;

    const fromSlot = tutorialArrow.fromSlotId
      ? stage.slots.find((s) => s.id === tutorialArrow.fromSlotId)
      : undefined;

    if (fromSlot) {
      const fx = (fromSlot.x1 + fromSlot.x2) / 2;
      const fy = (fromSlot.y1 + fromSlot.y2) / 2;
      const angle = Math.atan2(ty - fy, tx - fx);
      const tipX = tx - Math.cos(angle) * 10;
      const tipY = ty - Math.sin(angle) * 10;
      const p1x = tipX - Math.cos(angle - 0.5) * 12;
      const p1y = tipY - Math.sin(angle - 0.5) * 12;
      const p2x = tipX - Math.cos(angle + 0.5) * 12;
      const p2y = tipY - Math.sin(angle + 0.5) * 12;
      const cx = (fx + tx) / 2;
      const cy = Math.min(fy, ty) - 24;

      return (
        <>
          <Circle cx={tx} cy={ty} r={14} fill="rgba(217, 56, 41, 0.16)" stroke={_themeColors.accentRed} strokeWidth={2.5} strokeDasharray="4,3" />
          <Path d={`M ${fx} ${fy} Q ${cx} ${cy}, ${tipX} ${tipY}`} stroke={_themeColors.accentRed} strokeWidth={3} strokeDasharray="5,4" fill="none" />
          <Polygon points={`${tipX},${tipY} ${p1x},${p1y} ${p2x},${p2y}`} fill={_themeColors.accentRed} />
        </>
      );
    }

    const startX = tx + 34 <= stage.viewBox.width - 10 ? tx + 34 : tx - 34;
    const startY = ty - 30 >= 12 ? ty - 30 : ty + 30;
    const angle = Math.atan2(ty - startY, tx - startX);
    const tipX = tx - Math.cos(angle) * 11;
    const tipY = ty - Math.sin(angle) * 11;
    const p1x = tipX - Math.cos(angle - 0.52) * 12;
    const p1y = tipY - Math.sin(angle - 0.52) * 12;
    const p2x = tipX - Math.cos(angle + 0.52) * 12;
    const p2y = tipY - Math.sin(angle + 0.52) * 12;

    return (
      <>
        <Circle cx={tx} cy={ty} r={14} fill="rgba(247, 201, 72, 0.35)" stroke={_themeColors.accentRed} strokeWidth={2.5} />
        <Line x1={startX} y1={startY} x2={tipX} y2={tipY} stroke={_themeColors.accentRed} strokeWidth={3.5} strokeLinecap="round" />
        <Polygon points={`${tipX},${tipY} ${p1x},${p1y} ${p2x},${p2y}`} fill={_themeColors.accentRed} />
      </>
    );
  };

  return (
    <View style={styles.outerClip} onLayout={onLayout}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.container, boardAnimStyle]}>
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${stage.viewBox.width} ${stage.viewBox.height}`}
            preserveAspectRatio="xMidYMid meet"
          >
            {emptySlots.map((slot) => (
              <MatchstickSegment
                key={slot.id}
                x1={slot.x1}
                y1={slot.y1}
                x2={slot.x2}
                y2={slot.y2}
                active={false}
                hinted={hintSlotId === slot.id || hoverTargetId === slot.id}
              />
            ))}
            {activeSlots.map((slot) => (
              <MatchstickSegment
                key={slot.id}
                x1={slot.x1}
                y1={slot.y1}
                x2={slot.x2}
                y2={slot.y2}
                active={true}
                selected={selectedSlotId === slot.id}
                hinted={hintSlotId === slot.id}
              />
            ))}
            {renderTutorialArrow()}
          </Svg>
        </Animated.View>
      </GestureDetector>

      {tutorialArrow && (
        <View pointerEvents="none" style={styles.tutorialPill}>
          <Ionicons name="arrow-forward-circle" size={14} color={_themeColors.white} />
          <Text style={styles.tutorialPillText}>{tutorialArrow.stepText}</Text>
        </View>
      )}

      {/* Zoom & Reset View Controls */}
      <View style={styles.zoomBar}>
        <Pressable onPress={() => handleZoomStep(0.2)} style={styles.zoomBtn}>
          <Ionicons name="add" size={16} color={_themeColors.textPrimary} />
        </Pressable>
        <Pressable onPress={() => handleZoomStep(-0.2)} style={styles.zoomBtn}>
          <Ionicons name="remove" size={16} color={_themeColors.textPrimary} />
        </Pressable>
        <Pressable onPress={handleResetView} style={styles.zoomBtn}>
          <Ionicons name="scan-outline" size={14} color={_themeColors.textPrimary} />
        </Pressable>
      </View>

      {draggingSlot && (
        <Animated.View pointerEvents="none" style={[styles.floatingStick, floatingStyle]}>
          <Svg width={90} height={40} viewBox="0 0 90 40">
            <MatchstickSegment x1={10} y1={20} x2={80} y2={20} active={true} selected={true} />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  outerClip: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
  },
  container: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomBar: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    gap: 4,
  },
  zoomBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingStick: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 90,
    height: 40,
  },
  tutorialPill: {
    position: 'absolute',
    top: 8,
    left: 10,
    right: 104,
    backgroundColor: 'rgba(217, 56, 41, 0.94)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 25,
  },
  tutorialPillText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
});
